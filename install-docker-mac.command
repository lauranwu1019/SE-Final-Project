#!/bin/bash

set -u

pause_and_exit() {
  local status="${1:-0}"
  echo
  read -r -p "按 Enter 關閉這個視窗…" _
  exit "$status"
}

fail() {
  echo
  echo "✗ $1"
  shift
  for line in "$@"; do echo "  $line"; done
  pause_and_exit 1
}

if [ "$(uname)" != "Darwin" ]; then
  fail "這個安裝程序只適用於 macOS。"
fi

case "$(uname -m)" in
  arm64)
    url="https://desktop.docker.com/mac/main/arm64/Docker.dmg"
    ;;
  x86_64)
    url="https://desktop.docker.com/mac/main/amd64/Docker.dmg"
    ;;
  *)
    fail "無法辨識這台 Mac 的處理器架構：" "$(uname -m)"
    ;;
esac

downloads="$HOME/Downloads"
mkdir -p "$downloads" || fail "無法建立下載資料夾。" "$downloads"
target="$downloads/Docker-Desktop-latest.dmg"
temporary="$target.part"
trap 'rm -f "$temporary"' EXIT

echo "=== 下載最新版 Docker Desktop for Mac ==="
echo "官方下載來源：$url"
echo "下載位置：$target"
echo "檔案較大，下載時間會依網路速度而異。"

if ! curl --fail --location --show-error --retry 2 --output "$temporary" "$url"; then
  fail "Docker Desktop 下載失敗。" \
    "請確認網路連線後重試，或從 https://docs.docker.com/desktop/setup/install/mac-install/ 下載。"
fi

if ! hdiutil imageinfo "$temporary" >/dev/null 2>&1; then
  fail "下載檔案不是有效的 macOS 磁碟映像。" \
    "請刪除 $temporary 後重試，或從 Docker 官方安裝說明下載。"
fi

mv "$temporary" "$target" || fail "無法保存安裝檔。" "$target"
trap - EXIT

echo
echo "下載完成，現在開啟 Docker Desktop 安裝磁碟映像。"
if ! open "$target"; then
  fail "無法開啟安裝磁碟映像。" "請到「下載項目」資料夾雙擊 Docker-Desktop-latest.dmg。"
fi

echo
echo "第一步：在開啟的視窗中將 Docker 拖曳到 Applications，"
echo "再從 Applications 開啟 Docker Desktop，並完成首次啟動設定。"
echo "Docker 顯示已啟動後，回到心徑專案資料夾，雙擊 start-mac.command。"
pause_and_exit 0
