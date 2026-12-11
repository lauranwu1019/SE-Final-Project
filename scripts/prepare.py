"""Convert the bundled government files to a reproducible public snapshot."""

import csv
import hashlib
import json
import re
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from app.lexicon import classify_public_text

ROOT = PROJECT_ROOT / "data"
rows = {}
DATE = "2026-12-08"


def add(dataset, name, area, phone, **extra):
    if not re.search("心理(諮商|治療)所", name):
        return
    area = area.replace("台", "臺")
    m = re.match(r"(.{2}[縣市])(.{1,4}?[區鄉鎮市])", area)
    if not m:
        return
    city, district = m.groups()
    key = (city, name.strip())
    source = f"https://data.gov.tw/dataset/{dataset}"
    if key in rows:
        rows[key]["sources"].append(source)
        rows[key].update(extra)
        return
    ident = hashlib.sha256("|".join(key).encode()).hexdigest()[:16]
    rows[key] = dict(
        id=f"official-{ident}",
        name=name.strip(),
        city=city,
        district=district,
        phone=phone.strip(),
        sources=[source],
        snapshot=DATE,
        topics=[],
        schools=[],
        **extra,
    )


for r in csv.DictReader((ROOT / "raw/miaoli.csv").open(encoding="utf-8-sig")):
    add(
        173118,
        r["機構名稱"],
        r["街道項弄號"],
        r["電話"] or r["行動電話"],
    )
for r in csv.DictReader((ROOT / "raw/taipei.csv").open(encoding="cp950")):
    add(160596, r["機構名稱"], r["地址"], r["電話"] or r["手機"], remote=True)
for r in csv.DictReader((ROOT / "raw/newtaipei.csv").open(encoding="utf-8-sig")):
    add(
        123914,
        r["hosp_name"],
        "新北市" + r["district"],
        r["tel"] or r["mobiletelephone"],
    )
kaohsiung_districts = {
    "64000020": "鼓山區",
    "64000030": "左營區",
    "64000050": "三民區",
    "64000060": "新興區",
    "64000080": "苓雅區",
    "64000120": "鳳山區",
}
for r in json.loads((ROOT / "raw/kaohsiung.json").read_text())["data"]:
    district = kaohsiung_districts.get(r["行政區"])
    if district is None:
        raise ValueError(f"未設定高雄行政區代碼：{r['行政區']}")
    add(
        43827,
        r["機構名稱"],
        "高雄市" + district,
        r["市話"],
        service=r["服務內容"],
    )
# Index only explicit service descriptions; these tags describe the institution.
for row in rows.values():
    description = row.get("service", "")
    row["topics"], row["methods"] = classify_public_text(description)
    if "認知行為治療" in description:
        row["schools"] = ["認知行為"]
out = sorted(rows.values(), key=lambda r: (r["city"], r["district"], r["name"]))
(ROOT / "official.json").write_text(json.dumps(out, ensure_ascii=False, indent=2))
print(len(out), "筆", sorted({r["city"] for r in out}))
