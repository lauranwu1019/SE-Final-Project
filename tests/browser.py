"""End-to-end checks and reproducible screenshots. Run from the project root."""

import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/evidence"


def run():
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH") or None, args=["--no-sandbox"]
        )
        page = b.new_page(viewport={"width": 1440, "height": 960}, locale="zh-TW")
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(os.getenv("TEST_URL", "http://localhost:3000"))
        cards = page.locator("article")
        expect(cards.first).to_be_visible()
        page.screenshot(path=OUT / "official.png")
        checks = {}

        def audit(key):
            page.add_script_tag(path=ROOT / "web/node_modules/axe-core/axe.min.js")
            checks[key] = page.evaluate(
                """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>({id:v.id,impact:v.impact,elements:v.nodes.map(n=>n.target)}))"""
            )

        audit("官方首頁")
        page.get_by_role("button", name="補助方案").click()
        expect(page.get_by_role("dialog")).to_contain_text(
            "15-45歲青壯世代心理健康支持方案"
        )
        expect(
            page.get_by_role("link", name="前往官方資訊")
        ).to_have_count(4)
        page.keyboard.press("Escape")
        page.get_by_role("button", name="課堂示範").click()
        page.get_by_label("縣市", exact=True).select_option("臺北市")
        page.get_by_role("button", name="兒童與青少年", exact=True).click()
        expect(cards).to_have_count(3)
        for article in cards.all()[:2]:
            article.get_by_role("button", name="查看詳情").click()
            expect(page.get_by_role("dialog")).to_contain_text("方案效期")
            page.get_by_role("button", name="加入收藏").click()
            page.keyboard.press("Escape")
        page.screenshot(path=OUT / "demo.png")
        page.reload()
        page.get_by_role("button", name="我的收藏").click()
        expect(page.locator(".compare section")).to_have_count(2)
        expect(page.locator(".compare")).to_contain_text("虛構心理師")
        page.screenshot(path=OUT / "compare.png")
        page.keyboard.press("Escape")
        expect(page.get_by_role("button", name="我的收藏")).to_be_focused()
        page.get_by_role("button", name="課堂示範").click()
        page.get_by_role("button", name="從我的情境開始").click()
        outbound = []
        page.on("request", lambda r: outbound.append((r.url, r.post_data)))
        for word in ("自殺", "自傷", "想死", "不想活", "結束生命", "傷害自己"):
            page.get_by_label("我的情境", exact=True).fill("測試：" + word)
            expect(page.get_by_role("alert")).to_contain_text("安心專線", timeout=1000)
        page.get_by_label("我的情境", exact=True).fill("未分類的內容")
        expect(page.get_by_text("目前沒有比對到標籤", exact=False)).to_be_visible()
        page.get_by_label("我的情境", exact=True).fill(
            "小孩平常都不太講話，都自己玩，很安靜"
        )
        expect(page.get_by_role("dialog")).to_contain_text("遊戲治療")
        expect(page.get_by_role("dialog")).to_contain_text("沙遊治療")
        page.get_by_label("我的情境", exact=True).fill("")
        page.get_by_role("button", name="孩子最近不想上學").click()
        expect(page.get_by_role("dialog")).to_contain_text(
            "依據「孩子、不想上學」"
        )
        page.screenshot(path=OUT / "guide.png")
        audit("本機情境引導")
        page.get_by_role("button", name="套用至搜尋").click()
        expect(cards).to_have_count(3)
        assert not any("自傷" in str(req) or "不想上學" in str(req) for req in outbound)
        page.get_by_label("縣市", exact=True).select_option("高雄市")
        expect(
            page.get_by_role("heading", name="目前沒有符合條件的資源")
        ).to_be_visible()
        page.get_by_role("button", name="移除議題與治療方式限制").click()
        expect(cards).to_have_count(1)
        expect(page.get_by_label("補助方案", exact=True)).to_have_count(0)
        expect(page.get_by_label("心理學派", exact=True)).to_have_count(0)
        expect(page.get_by_label("搜尋半徑", exact=True)).to_have_count(0)
        expect(page.get_by_role("button", name="查看地圖")).to_have_count(0)
        cards.first.get_by_role("button", name="查看詳情").click()
        page.get_by_role("button", name="資訊勘誤").click()
        page.get_by_label("說明（請勿填寫個人或病歷資料）").fill("課堂測試用資料勘誤")
        page.get_by_role("button", name="送出勘誤").click()
        expect(page.get_by_text("已收件。", exact=False)).to_be_visible()
        page.keyboard.press("Escape")
        page.set_viewport_size({"width": 390, "height": 844})
        page.reload()
        expect(cards.first).to_be_attached()
        page.screenshot(path=OUT / "mobile.png")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        (OUT / "accessibility.json").write_text(
            json.dumps(checks, ensure_ascii=False, indent=2)
        )
        assert not any(checks.values()), checks
        b.close()
        print(
            "PASS：搜尋、兩筆收藏與重整比較、鍵盤焦點、引導與危機分流、零結果、篩選器範圍、勘誤、手機版與 axe。"
        )


if __name__ == "__main__":
    run()
