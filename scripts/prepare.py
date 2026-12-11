"""Convert the bundled government files to a reproducible public snapshot."""

import csv
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "data"
rows = {}
DATE = "2026-12-08"


def add(dataset, name, area, address, phone, **extra):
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
        address=address,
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
        r["街道項弄號"],
        r["電話"] or r["行動電話"],
    )
for r in csv.DictReader((ROOT / "raw/taipei.csv").open(encoding="cp950")):
    add(
        160596, r["機構名稱"], r["地址"], r["地址"], r["電話"] or r["手機"], remote=True
    )
for r in csv.DictReader((ROOT / "raw/newtaipei.csv").open(encoding="utf-8-sig")):
    add(
        123914,
        r["hosp_name"],
        "新北市" + r["district"],
        r["hosp_addr"],
        r["tel"] or r["mobiletelephone"],
    )
for r in json.loads((ROOT / "raw/kaohsiung.json").read_text())["data"]:
    add(
        43827,
        r["機構名稱"],
        r["地址"],
        r["地址"],
        r["市話"],
        lat=float(r["緯度Lat"]),
        lng=float(r["經度Lng"]),
        service=r["服務內容"],
    )
# Index only explicit service descriptions; these tags describe the institution.
words = {
    "兒童與青少年": ("兒童", "青少年"),
    "家庭與伴侶": ("家庭", "伴侶", "婚姻"),
    "情緒與壓力": ("情緒", "壓力", "焦慮"),
    "創傷與復原": ("創傷", "復原"),
    "成癮與身心": ("成癮", "戒癮"),
}
for row in rows.values():
    description = row.get("service", "")
    row["topics"] = [
        tag for tag, keys in words.items() if any(k in description for k in keys)
    ]
    if "認知行為治療" in description:
        row["schools"] = ["認知行為"]
out = sorted(rows.values(), key=lambda r: (r["city"], r["district"], r["name"]))
(ROOT / "official.json").write_text(json.dumps(out, ensure_ascii=False, indent=2))
print(len(out), "筆", sorted({r["city"] for r in out}))
