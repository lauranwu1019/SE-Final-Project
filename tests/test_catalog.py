import json
from datetime import date
from pathlib import Path
from uuid import uuid4

import httpx
import psycopg
import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from pydantic import ValidationError

from app.catalog import DSN, ROOT, Program, quota, replace
from app.main import Criteria, query_resources, select_page

URL = __import__("os").environ.get("TEST_URL", "http://localhost:3000") + "/api/v1"
DAY = date.today().isoformat()
P = json.loads((ROOT / "data/demo.json").read_text())[0]["program"]


@pytest.mark.parametrize(
    "n,status",
    [
        (0, "已額滿"),
        (1, "即將額滿"),
        (3, "即將額滿"),
        (4, "尚有名額"),
        (999, "尚有名額"),
        (None, "待確認"),
    ],
)
def test_quota(n, status):
    assert quota(dict(P, remaining=n), DAY) == status


@pytest.mark.parametrize("n", [-1, 1000, 2.5])
def test_quota_invalid(n):
    with pytest.raises(ValidationError):
        Program.model_validate(dict(P, remaining=n))


@pytest.mark.parametrize(
    "changes,status",
    [
        ({"paused": True}, "暫停受理"),
        ({"end": "2020-01-01"}, "已過期"),
        ({"start": "2099-01-01"}, "未開始"),
    ],
)
def test_dates(changes, status):
    assert quota(P | changes, DAY) == status


@pytest.mark.parametrize("field,value", [
    ("school", "人本取向"),
    ("subsidy", "尚有名額"),
    ("lat", "25.026"),
    ("lng", "121.544"),
    ("radiusKm", "5"),
])
def test_removed_filters(field, value):
    with httpx.Client(trust_env=False) as client:
        res = client.get(
            URL + "/resources/search",
            params={field: value},
        )
    assert res.status_code == 400


def test_contract():
    with httpx.Client(base_url=URL, trust_env=False) as client:
        for bad in [
            {"page": 0},
            {"pageSize": 51},
            {"dataset": "invented"},
        ]:
            assert client.get("resources/search", params=bad).status_code == 400
        assert client.get("resources/missing").status_code == 404
        assert client.post(
            "resources/demo-1/corrections",
            json={"field": "電話", "description": " "},
        ).status_code == 400
        assert client.post(
            "resources/demo-1/corrections",
            json={"field": "地址", "description": "請修正地址欄位"},
        ).status_code == 400
        for dataset in ("official", "demo"):
            res = client.get("resources/search", params={"dataset": dataset}).json()
            assert res["totalCount"] and all(
                x["id"].startswith(dataset + "-") for x in res["items"]
            )
            assert all(
                not {"address", "lat", "lng", "km"} & item.keys()
                for item in res["items"]
            )


@pytest.fixture(scope="module")
def db():
    with psycopg.connect(DSN) as conn:
        yield conn


def test_location_data_removed(db):
    columns = {
        row[0]
        for row in db.execute(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name='resources'"
        )
    }
    assert columns == {"id", "dataset", "payload"}
    assert not db.execute(
        "SELECT 1 FROM pg_extension WHERE extname='postgis'"
    ).fetchone()
    assert all(
        not {"address", "lat", "lng"} & payload.keys()
        for (payload,) in db.execute("SELECT payload FROM resources")
    )


@given(
    city=st.sampled_from(["", "臺北市", "新北市", "臺中市", "高雄市"]),
    topic=st.sampled_from(["", "家庭與伴侶", "兒童與青少年", "情緒與壓力"]),
    method=st.sampled_from(["", "遊戲治療", "沙遊治療", "伴侶／婚姻諮商"]),
    size=st.integers(1, 8),
)
@settings(max_examples=1000, deadline=None, derandomize=True)
def test_search_invariants(db, city, topic, method, size):
    c = Criteria(
        dataset="demo",
        city=city,
        pageSize=size,
        methods=[method] if method else [],
    )
    base = query_resources(db, c)
    strict = c.model_copy(update={"topics": [topic] if topic else []})
    narrow = query_resources(db, strict)

    def all_items(rows, criteria):
        return select_page(rows, criteria.model_copy(update={"pageSize": 50}), DAY)[
            "items"
        ]

    full = all_items(narrow, strict)
    assert {r["id"] for r in full} <= {r["id"] for r in all_items(base, c)}
    assert all(
        (not city or r["city"] == city)
        and (not topic or topic in r["topics"])
        and (not method or method in r["methods"])
        for r in full
    )
    pages = []
    for page in range(1, (len(full) + size - 1) // size + 1):
        chunk = select_page(narrow, strict.model_copy(update={"page": page}), DAY)
        assert chunk["totalCount"] == len(full)
        pages.extend(x["id"] for x in chunk["items"])
    assert len(pages) == len(set(pages)) == len(full)


def test_failed_import_keeps_catalog(db, tmp_path: Path):
    current = db.execute(
        "SELECT revision FROM snapshots WHERE dataset='demo'"
    ).fetchone()
    bad = tmp_path / "bad.json"
    bad.write_text('[{"id":"demo-invalid"}]')
    with pytest.raises(ValidationError):
        replace(db, "demo", bad)
    assert (
        db.execute("SELECT revision FROM snapshots WHERE dataset='demo'").fetchone()
        == current
    )
    assert len(query_resources(db, Criteria(dataset="demo"))) == 8


def test_correction_receipt(db):
    ident = str(uuid4())
    with httpx.Client(base_url=URL, trust_env=False) as client:
        response = client.post(
            "resources/demo-1/corrections",
            json={"field": "電話", "description": "自動測試 " + ident},
        )
        assert response.status_code == 201
        row = db.execute(
            "DELETE FROM corrections WHERE receipt=%s RETURNING resource_id,description",
            (response.json()["receipt"],),
        ).fetchone()
        assert row == ("demo-1", "自動測試 " + ident)
