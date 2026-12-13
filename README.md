# 心徑｜心理諮商資源圖鑑

繁體中文民眾端網站，提供官方名冊查詢、情境詞彙引導、特定對象方案資訊、收藏比較與勘誤收件。資源依縣市、行政區、議題與治療方式篩選；不收集或保留詳細地址、座標，也不提供距離或地圖查詢。2026-12-08 的官方快照收錄臺北市、新北市、苗栗縣及高雄市共 167 筆，課堂示範另有 8 筆虛構資料。使用者可免登入操作。

## 啟動

安裝分成兩步：**第一步安裝 Docker Desktop，第二步啟動心徑專案**。Docker 安裝程序會從 Docker 官方最新版下載網址取得安裝檔並開啟安裝畫面；安裝及首次啟動仍需依作業系統提示由使用者確認。安裝完成並等 Docker 顯示執行中後，再執行心徑專案啟動器。

### 第一步：安裝 Docker Desktop

#### macOS

1. 在心徑專案資料夾雙擊 `install-docker-mac.command`。
2. 程序會依 Apple Silicon 或 Intel 自動選擇 Docker 官方最新版下載，下載到「下載項目」並開啟安裝磁碟映像。
3. 在開啟的視窗將 Docker 拖曳到 Applications，從 Applications 開啟 Docker Desktop，完成首次啟動設定並等它顯示執行中。

此程序不會略過 macOS 的安全性或安裝確認，也不會在背景靜默安裝 Docker。

若 macOS 不允許直接開啟 `.command`，可在 Terminal 執行 `bash install-docker-mac.command`。

#### Windows

1. 在心徑專案資料夾雙擊 `install-docker-windows.cmd`。
2. 程序會依 x64 或 ARM64 自動從 Docker 官方最新版下載網址取得安裝檔、驗證 Docker 數位簽章，再開啟官方安裝程序。
3. 依安裝畫面完成安裝與 Windows 權限確認；如安裝程式要求重新啟動，請先重新啟動。再開啟 Docker Desktop，等它顯示執行中。

安裝檔下載到 Windows「下載」資料夾。安裝程序只會啟動官方安裝程式，不會略過 UAC 或其他確認。Docker 官方目前將 Windows ARM64 下載列為 Early Access，請先確認裝置及 Docker 官方支援狀態。

官方安裝說明：[macOS](https://docs.docker.com/desktop/setup/install/mac-install/) · [Windows](https://docs.docker.com/desktop/setup/install/windows-install/)。

### 第二步：啟動心徑專案

#### macOS 一鍵啟動

解壓或 clone 完整專案，在 Finder 雙擊最上層的 `start-mac.command`。它會檢查 Docker，必要時開啟 Docker Desktop、建立並啟動專案服務，網站準備好後自動開啟 **http://localhost:3000**。

第一次啟動需連網下載專案映像及依賴，可能要幾分鐘。若 Docker 尚未安裝，先完成上述第一步。缺少 Docker、3000 埠被占用或網站無回應時，視窗會說明處理方式。關掉終端機不會停止網站；要停止時在專案資料夾執行 `docker compose down`。

第一次雙擊若 macOS 顯示「無法打開」或「無法確認開發者」，到「系統設定 → 隱私權與安全性」，在下方按「強制打開」或「仍要打開」。若顯示沒有執行權限（例如從其他壓縮工具解壓），可在終端機進入專案資料夾後改執行：

```sh
bash start-mac.command
```

#### Windows 一鍵啟動

Docker Desktop 顯示執行中後，在專案資料夾雙擊 `start-windows.cmd`。啟動器會建立並啟動服務，網站準備好後自動開啟 **http://localhost:3000**。第一次啟動需連網下載專案映像及依賴，可能要幾分鐘。要停止網站，在專案資料夾以 PowerShell 執行 `docker compose down`。

#### Linux 或手動啟動

安裝並開啟 Docker Engine 與 Compose v2，解壓完整專案後，在含有 `compose.yaml` 的目錄執行：

```sh
docker compose up --build -d
docker compose ps
```

第一次需連網下載映像及依賴。瀏覽器開啟 **http://localhost:3000**，API 互動規格在 **http://localhost:3000/docs**。

### 共同說明

初次啟動自動建立 PostgreSQL 表格與兩份快照。建立映像後，即使沒有外網也能重啟並展示清單、引導、收藏及勘誤。執行 `docker compose down` 可停止服務，命名資料卷會保存勘誤。

## 上台與驗收

- 開啟「課堂示範」，選「臺北市」與「兒童與青少年」得到三筆資源。特定對象方案由導覽列獨立查看，不參與機構篩選。詳細順序與追問見 [Demo 腳本](docs/DEMO.md)。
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

已有 Chromium 時可設定 `CHROMIUM_PATH` 指向其執行檔。瀏覽器測試寫入示範勘誤並更新截圖與稽核 JSON。壓測可用 `TEST_URL` 指定本機測試服務。官方快照中的機構服務與標籤可能缺漏；地區資訊僅到縣市及行政區。平台無須模型或 API 金鑰。機構後台、平台審核、實際預約及線上發布皆為後續範圍。
