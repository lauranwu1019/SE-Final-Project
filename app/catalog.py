"""Public snapshot validation and transactional replacement."""

import argparse
import json
import os
from datetime import date
from pathlib import Path
from typing import Literal
from uuid import uuid4

import psycopg
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, model_validator

ROOT = Path(__file__).resolve().parents[1]
DSN = os.getenv("DATABASE_URL", "postgresql://atlas:atlas@localhost:55432/atlas")
Dataset = Literal["official", "demo"]


class Program(BaseModel):
    name: str
    level: Literal["中央", "地方"]
    eligibility: str
    start: date
    end: date
    remaining: int | None = Field(default=None, ge=0, le=999, strict=True)
    paused: bool = False

    @model_validator(mode="after")
    def dates(self):
        if self.start > self.end:
            raise ValueError("方案起訖日期錯置")
        return self


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: str
    name: str = Field(min_length=1)
    city: str = Field(min_length=1)
    district: str = Field(min_length=1)
    address: str
    phone: str
    practitioner: str = ""
    topics: list[str]
    schools: list[str]
    sources: list[str]
    snapshot: date
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    service: str = ""
    remote: bool | None = None
    program: Program | None = None


def quota(p, today):
    if not p:
        return "待確認"
    if p["end"] < today:
        return "已過期"
    if p["start"] > today:
        return "未開始"
    if p["paused"]:
        return "暫停受理"
    n = p["remaining"]
    if n is None:
        return "待確認"
    if n == 0:
        return "已額滿"
    return "即將額滿" if n <= 3 else "尚有名額"


def replace(conn, dataset: Dataset, path: Path):
    entries = [Entry.model_validate(r) for r in json.loads(path.read_text())]
    ids = {r.id for r in entries}
    if not entries or len(ids) != len(entries):
        raise ValueError("快照為空或識別碼重複")
    for r in entries:
        if not r.id.startswith(dataset + "-") or (r.lat is None) != (r.lng is None):
            raise ValueError("資料區或座標不符")
        if dataset == "official" and (
            not r.sources
            or any(not s.startswith("https://data.gov.tw/dataset/") for s in r.sources)
        ):
            raise ValueError("缺少官方來源")
    with conn.transaction():
        conn.execute(
            "INSERT INTO snapshots VALUES (%s,%s) ON CONFLICT(dataset) DO UPDATE SET revision=excluded.revision",
            (dataset, uuid4()),
        )
        conn.execute("DELETE FROM resources WHERE dataset=%s", (dataset,))
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO resources VALUES (%s,%s,%s,ST_SetSRID(ST_MakePoint(%s,%s),4326)::geography)",
                [
                    (r.id, dataset, Jsonb(r.model_dump(mode="json")), r.lng, r.lat)
                    for r in entries
                ],
            )


def initialize(conn):
    conn.execute((ROOT / "app/schema.sql").read_text())
    for dataset in ("official", "demo"):
        if not conn.execute(
            "SELECT 1 FROM snapshots WHERE dataset=%s", (dataset,)
        ).fetchone():
            replace(conn, dataset, ROOT / f"data/{dataset}.json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("dataset", choices=["demo", "official"])
    parser.add_argument("path", nargs="?", type=Path)
    args = parser.parse_args()
    with psycopg.connect(DSN) as conn:
        replace(conn, args.dataset, args.path or ROOT / f"data/{args.dataset}.json")
