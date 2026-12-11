import asyncio
import json
import os
from collections import OrderedDict
from contextlib import asynccontextmanager
from datetime import datetime
from hashlib import sha256
from time import monotonic
from typing import Annotated, Literal
from uuid import uuid4
from zoneinfo import ZoneInfo

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from psycopg import OperationalError
from psycopg_pool import ConnectionPool, PoolTimeout
from pydantic import BaseModel, ConfigDict, Field
from redis import Redis, RedisError
from starlette.concurrency import run_in_threadpool

from .catalog import DSN, ROOT, Dataset, initialize, quota

pool = ConnectionPool(DSN, min_size=1, max_size=20, open=False)
cache = Redis.from_url(
    os.getenv("REDIS_URL", "redis://localhost:56379/0"),
    socket_timeout=0.15,
    socket_connect_timeout=0.15,
)


@asynccontextmanager
async def lifespan(app):
    pool.open(wait=True)
    with pool.connection() as conn:
        initialize(conn)
    yield
    pool.close()
    cache.close()


app = FastAPI(title="心徑｜心理諮商資源圖鑑", version="1.0", lifespan=lifespan)
API = "/api/v1"


@app.exception_handler(RequestValidationError)
async def invalid(request: Request, exc):
    return JSONResponse(
        status_code=400,
        content={
            "detail": [
                {"field": e["loc"][-1], "message": e["msg"]} for e in exc.errors()
            ]
        },
    )


@app.exception_handler(OperationalError)
@app.exception_handler(PoolTimeout)
async def unavailable(request: Request, exc):
    return JSONResponse(
        status_code=503, content={"detail": "資料庫暫時無法連線，請稍後重試。"}
    )


def today():
    return datetime.now(ZoneInfo("Asia/Taipei")).date().isoformat()


class Criteria(BaseModel):
    model_config = ConfigDict(extra="forbid")
    dataset: Dataset = "official"
    city: str = ""
    district: str = ""
    topics: list[str] = Field(default_factory=list, max_length=10)
    page: int = Field(default=1, ge=1)
    pageSize: int = Field(default=8, ge=1, le=50)
    methods: list[str] = Field(default_factory=list, max_length=20)


def query_resources(conn, c):
    conditions = ["dataset=%s"]
    params = [c.dataset]
    for field, value in [
        ("city", c.city.replace("台", "臺")),
        ("district", c.district),
    ]:
        if value:
            conditions.append("payload->>%s=%s")
            params.extend([field, value])
    for field, tags in [
        ("topics", c.topics),
        ("methods", c.methods),
    ]:
        if tags:
            conditions.append("(payload->%s) ?& %s::text[]")
            params.extend([field, tags])
    sql = (
        "SELECT payload FROM resources WHERE "
        + " AND ".join(conditions)
        + " ORDER BY id"
    )
    return conn.execute(sql, params).fetchall()


def select_page(rows, c, day):
    items = []
    for (item,) in rows:
        p = item["program"]
        status = quota(p, day)
        items.append(
            dict(
                item,
                methods=item.get("methods", []),
                quota=status,
            )
        )
    start = (c.page - 1) * c.pageSize
    return {"totalCount": len(items), "items": items[start : start + c.pageSize]}


def read_search(c: Criteria, day: str):
    with pool.connection() as conn:
        revision = conn.execute(
            "SELECT revision FROM snapshots WHERE dataset=%s", (c.dataset,)
        ).fetchone()[0]
        key = sha256((str(revision) + day + c.model_dump_json()).encode()).hexdigest()
        try:
            hit = cache.get(key)
            if hit:
                return json.loads(hit)
        except RedisError:
            pass
        result = select_page(query_resources(conn, c), c, day)
    try:
        cache.setex(key, 300, json.dumps(result, ensure_ascii=False))
    except RedisError:
        pass
    return result


# Bound staleness after a snapshot swap.
hot: OrderedDict[str, tuple[float, bytes]] = OrderedDict()
locks = [asyncio.Lock() for _ in range(32)]


@app.get(API + "/resources/search")
async def search(c: Annotated[Criteria, Query()]):
    day = today()
    key = day + c.model_dump_json()
    async with locks[hash(key) % len(locks)]:
        item = hot.get(key)
        if item is None or item[0] <= monotonic():
            result = await run_in_threadpool(read_search, c, day)
            content = json.dumps(
                result, ensure_ascii=False, separators=(",", ":")
            ).encode()
            hot[key] = (monotonic() + 2, content)
            if len(hot) > 256:
                hot.popitem(last=False)
        hot.move_to_end(key)
        return Response(hot[key][1], media_type="application/json")


@app.get(API + "/catalog/{dataset}")
def catalog(dataset: Dataset):
    with pool.connection() as conn:
        rows = conn.execute(
            "SELECT payload->>'city',payload->>'district',count(*),max(payload->>'snapshot') FROM resources WHERE dataset=%s GROUP BY 1,2 ORDER BY 1,2",
            (dataset,),
        ).fetchall()
    cities = {}
    for city, district, _, _ in rows:
        cities.setdefault(city, []).append(district)
    return {
        "cities": cities,
        "count": sum(r[2] for r in rows),
        "snapshot": max((r[3] for r in rows), default=None),
    }


@app.get(API + "/resources/{ident}")
def detail(ident: str):
    with pool.connection() as conn:
        row = conn.execute(
            "SELECT payload FROM resources WHERE id=%s", (ident,)
        ).fetchone()
    if not row:
        raise HTTPException(404, "找不到這筆資源")
    return dict(
        row[0],
        methods=row[0].get("methods", []),
        quota=quota(row[0]["program"], today()),
    )


class Correction(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    field: Literal["電話", "專長", "補助", "其他"]
    description: str = Field(min_length=2, max_length=600)


@app.post(API + "/resources/{ident}/corrections", status_code=201)
def correction(ident: str, body: Correction):
    receipt = uuid4()
    with pool.connection() as conn:
        row = conn.execute(
            "INSERT INTO corrections SELECT %s,id,dataset,payload->>'name',%s,%s,now() FROM resources WHERE id=%s RETURNING receipt",
            (receipt, body.field, body.description, ident),
        ).fetchone()
    if not row:
        raise HTTPException(404, "找不到這筆資源")
    return {"receipt": str(receipt)}


if (ROOT / "web/dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "web/dist", html=True), name="web")
