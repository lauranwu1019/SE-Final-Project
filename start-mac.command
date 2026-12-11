#!/bin/bash
# 心徑｜Mac 一鍵啟動
# 在 Finder 雙擊這個檔案：檢查 Docker、建立並啟動服務，完成後自動開啟瀏覽器。
# 這個腳本不會替電腦安裝任何軟體；缺少什麼會告訴你要裝什麼。

URL="http://localhost:3000"
WAIT_DOCKER=${WAIT_DOCKER:-180}  # 等 Docker 啟動的秒數
WAIT_WEB=${WAIT_WEB:-180}   # 等網站回應的秒數

# Finder 開啟 .command 時工作目錄是家目錄，先切到專案資料夾。
cd "$(dirname "$0")" || exit 1

# Docker Desktop 的指令可能裝在這些地方，Finder 開的視窗不一定找得到。
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin"
export PATH

pause_and_exit() {
  echo
  read -r -p "按 Enter 關閉這個視窗…" _
  exit "${1:-0}"
}

fail() {
  echo
  echo "✗ $1"
  shift
  for line in "$@"; do echo "  $line"; done
  pause_and_exit 1
}

echo "=== 心徑｜一鍵啟動 ==="
echo "專案資料夾：$(pwd)"
echo

if [ "$(uname)" != "Darwin" ]; then
  fail "這個檔案是給 macOS 用的。" "其他系統請照 README 的「手動啟動」執行 docker compose up --build -d。"
fi

if [ ! -f compose.yaml ]; then
  fail "找不到 compose.yaml。" "請確認這個檔案放在心徑專案的最上層資料夾，沒有被單獨搬出來。"
fi

# 1. Docker 指令
echo "[1/4] 檢查 Docker…"
if ! command -v docker >/dev/null 2>&1; then
  fail "這台 Mac 還沒有安裝 Docker。" \
    "請到 https://www.docker.com/products/docker-desktop/ 下載 Docker Desktop for Mac" \
    "（M 系列晶片選 Apple Silicon 版），安裝並開啟一次後，再雙擊這個檔案。"
fi
if ! docker compose version >/dev/null 2>&1; then
  fail "找到 docker 指令，但沒有 Docker Compose v2（docker compose）。" \
    "請更新 Docker Desktop 到最新版後再試一次。"
fi

# 2. Docker 是否在執行，沒有就幫忙打開 Docker Desktop（只開啟，不安裝）
echo "[2/4] 確認 Docker 正在執行…"
if ! docker info >/dev/null 2>&1; then
  if open -a Docker >/dev/null 2>&1; then
    echo "      Docker 還沒開，已經幫你開啟 Docker Desktop，等它準備好（最多 ${WAIT_DOCKER} 秒）。"
    echo "      第一次開啟時若跳出設定或條款畫面，請在 Docker 視窗完成後再回來。"
  else
    fail "Docker 沒有在執行，也找不到 Docker Desktop 這個 App。" \
      "請先手動開啟你的 Docker（Docker Desktop 或 OrbStack），等它顯示執行中再雙擊這個檔案。"
  fi
  waited=0
  until docker info >/dev/null 2>&1; do
    if [ "$waited" -ge "$WAIT_DOCKER" ]; then
      fail "等了 ${WAIT_DOCKER} 秒，Docker 還沒準備好。" \
        "請看 Docker Desktop 視窗是否在等你操作，或顯示錯誤；準備好後再雙擊這個檔案。"
    fi
    sleep 3
    waited=$((waited + 3))
    printf "."
  done
  echo
fi

# 3. 建立並啟動服務
echo "[3/4] 建立並啟動服務（第一次需要連網下載，可能要幾分鐘）…"
if ! docker compose up --build -d; then
  busy=""
  if command -v lsof >/dev/null 2>&1; then
    busy=$(lsof -nP -iTCP:3000 -sTCP:LISTEN 2>/dev/null | awk 'NR>1 {print $1" (PID "$2")"}' | sort -u)
  fi
  if [ -n "$busy" ]; then
    fail "啟動失敗：3000 埠已經被其他程式占用：" "$busy" \
      "請先關掉那個程式（或其他正在跑的網站專案），再雙擊這個檔案。"
  fi
  fail "啟動失敗，錯誤訊息在上面。" \
    "常見原因：第一次啟動時網路不通、Docker 磁碟空間不足。" \
    "處理後再雙擊這個檔案即可，已下載的部分不會重來。"
fi

# 4. 等網站可以連線再開瀏覽器
echo "[4/4] 等網站準備好（最多 ${WAIT_WEB} 秒）…"
waited=0
until curl -fsS -o /dev/null "$URL/"; do
  if [ "$waited" -ge "$WAIT_WEB" ]; then
    echo
    docker compose ps
    fail "服務已啟動，但 ${WAIT_WEB} 秒內網站沒有回應。" \
      "可在這個資料夾執行 docker compose logs web 查看原因。"
  fi
  sleep 2
  waited=$((waited + 2))
  printf "."
done
echo

open "$URL"
echo
echo "✓ 心徑已啟動：$URL"
echo "  API 規格：$URL/docs"
echo "  關掉這個視窗不會停止網站，網站會在背景繼續執行。"
echo "  要停止時，在這個資料夾執行 docker compose down（勘誤資料會保留）。"
pause_and_exit 0
