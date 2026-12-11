# 心徑｜心理諮商資源圖鑑

繁體中文民眾端網站，提供官方名冊查詢、情境詞彙引導、補助篩選、收藏比較與勘誤收件。2026-12-08 的官方快照收錄臺北市、新北市、苗栗縣及高雄市共 167 筆，課堂示範另有 8 筆虛構資料。使用者可免登入操作。

## 啟動

### Mac 一鍵啟動

1. 安裝 [Docker Desktop for Mac](https://www.docker.com/products/docker-desktop/)（M 系列晶片選 Apple Silicon 版），第一次開啟時完成它的設定畫面。
2. 解壓或 clone 完整專案，在 Finder 雙擊專案最上層的 `start-mac.command`。
3. 終端機視窗會依序檢查 Docker、在 Docker 沒開時幫你開啟 Docker Desktop、建立並啟動服務，網站準備好後自動用瀏覽器開啟 **http://localhost:3000**。

腳本不會替電腦安裝任何軟體。缺少 Docker、Docker 沒在執行、3000 埠被其他程式占用或網站沒有回應時，視窗會停下來說明原因與處理方式。第一次啟動需連網下載映像及依賴，可能要幾分鐘。關掉終端機視窗不會停止網站；要停止時在專案資料夾執行 `docker compose down`。

第一次雙擊若 macOS 顯示「無法打開」或「無法確認開發者」，到「系統設定 → 隱私權與安全性」，在下方按「強制打開」或「仍要打開」。若顯示沒有執行權限（例如從其他壓縮工具解壓），可在終端機進入專案資料夾後改執行：

```sh
bash start-mac.command
```

PostGIS 映像只提供 amd64 版，`compose.yaml` 已指定 `platform: linux/amd64`，在 Apple 晶片的 Mac 上由 Docker Desktop 模擬執行，資料庫第一次啟動會稍慢。

### 手動啟動（macOS、Linux、Windows）

安裝並開啟 Docker Desktop（Linux 可使用 Docker Engine 與 Compose v2），解壓完整專案後，在含有 `compose.yaml` 的目錄執行：

```sh
docker compose up --build -d
docker compose ps
```

第一次需連網下載映像及依賴。瀏覽器開啟 **http://localhost:3000**，API 互動規格在 **http://localhost:3000/docs**。

### 共同說明

初次啟動自動建立 PostGIS 表格與兩份快照。建立映像後，即使沒有外網也能重啟並展示清單、引導、收藏及勘誤。地圖底圖需要網路。執行 `docker compose down` 可停止服務，命名資料卷會保存勘誤。

## 上台與驗收

- 開啟「課堂示範」，選「臺北市」「兒童與青少年」「尚有名額」得到兩筆資源。詳細順序與追問見 [Demo 腳本](docs/DEMO.md)。
- [六章期末報告](docs/REPORT.md) 含設計圖、RTM 與實測限制。[evidence](docs/evidence/) 提供原始數據和備援截圖。[資料清單](data/SOURCES.md) 說明來源與欄位限制。
- 只重設課堂資料並清除該區的測試收件，可執行 `docker compose exec web python -m app.reset_demo`。瀏覽器收藏由使用者在「我的收藏」移除，或使用新的無痕視窗重新展示。
- 官方清單匯入採整批驗證與交易。可用標準 Python 3 在專案根目錄執行 `python scripts/prepare.py`，依隨附原始檔重建官方 JSON。接著執行下列兩行。快照日期對應隨附的原始檔；換新版名冊時應同步更新來源紀錄及擷取日期。

```sh
docker compose cp data/official.json web:/tmp/official.json
docker compose exec web python -m app.catalog official /tmp/official.json
```

## 重跑測試

測試使用 Python 3.12、Node 22 以上與 Chromium。以下為 macOS／Linux shell；Windows 可在 WSL 執行。測試時加載的 Compose 檔將 Postgres 綁定在本機 55433，供白箱測試連線。請在展示用資料庫執行。

```sh
docker compose -f compose.yaml -f compose.test.yaml up -d --build
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements-test.txt
npm --prefix web ci
python -m playwright install chromium
export DATABASE_URL=postgresql://atlas:atlas@localhost:55433/atlas
python -m pytest -q tests/test_catalog.py
python tests/browser.py
ruff check app scripts tests
npm --prefix web run build
node scripts/load.mjs
```

已有 Chromium 時可設定 `CHROMIUM_PATH` 指向其執行檔。瀏覽器測試寫入示範勘誤並更新截圖與稽核 JSON。壓測可用 `TEST_URL` 指定本機測試服務。地理查詢只使用有座標的資源；官方快照中的機構專長可能缺漏。平台無須模型或 API 金鑰。機構後台、平台審核、實際預約及線上發布皆為後續範圍。
