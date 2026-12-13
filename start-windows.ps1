$ErrorActionPreference = "Stop"
$url = "http://localhost:3000"
$waitDockerSeconds = 180
$waitWebSeconds = 180
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

function Stop-WithMessage {
    param([string[]]$Lines)
    Write-Host ""
    Write-Host "✗ $($Lines[0])" -ForegroundColor Red
    foreach ($line in $Lines | Select-Object -Skip 1) {
        Write-Host "  $line"
    }
    Read-Host "按 Enter 關閉這個視窗"
    exit 1
}

Set-Location $projectRoot
Write-Host "=== 心徑｜Windows 專案啟動 ==="
Write-Host "專案資料夾：$projectRoot"

if (-not (Test-Path (Join-Path $projectRoot "compose.yaml"))) {
    Stop-WithMessage @("找不到 compose.yaml。", "請確認完整專案已解壓，並從專案最上層執行。")
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Stop-WithMessage @(
        "找不到 Docker 指令。",
        "請先雙擊 install-docker-windows.cmd 安裝 Docker Desktop，完成後重新開啟本程式。"
    )
}
if (-not (docker compose version 2>$null)) {
    Stop-WithMessage @("Docker Compose v2 無法使用。", "請完成 Docker Desktop 安裝或更新後再試。")
}

if (-not (docker info 2>$null)) {
    $desktopPaths = @(
        (Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"),
        (Join-Path $env:LOCALAPPDATA "Programs\DockerDesktop\Docker Desktop.exe")
    )
    $desktop = $desktopPaths | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $desktop) {
        Stop-WithMessage @(
            "Docker 引擎尚未啟動，且找不到 Docker Desktop。",
            "請從開始功能表開啟 Docker Desktop，等待它顯示執行中，再重新雙擊 start-windows.cmd。"
        )
    }

    Start-Process -FilePath $desktop
    Write-Host "Docker Desktop 正在啟動，最多等待 $waitDockerSeconds 秒…"
    $elapsed = 0
    while ($elapsed -lt $waitDockerSeconds -and -not (docker info 2>$null)) {
        Start-Sleep -Seconds 3
        $elapsed += 3
        Write-Host -NoNewline "."
    }
    Write-Host ""
    if (-not (docker info 2>$null)) {
        Stop-WithMessage @(
            "等待 $waitDockerSeconds 秒後 Docker 仍未就緒。",
            "請查看 Docker Desktop 是否需要首次設定、同意條款或重新啟動電腦。"
        )
    }
}

Write-Host "正在建立並啟動心徑服務（第一次需要連網下載映像及依賴）…"
docker compose up --build -d
if ($LASTEXITCODE -ne 0) {
    Stop-WithMessage @(
        "專案服務啟動失敗。",
        "請檢查 Docker Desktop 是否正在執行及網路連線，再於 PowerShell 執行 docker compose logs。"
    )
}

Write-Host "等待網站回應，最多 $waitWebSeconds 秒…"
$elapsed = 0
$ready = $false
while ($elapsed -lt $waitWebSeconds) {
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3
        if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) {
            $ready = $true
            break
        }
    }
    catch [System.Net.WebException] {
    }
    Start-Sleep -Seconds 2
    $elapsed += 2
    Write-Host -NoNewline "."
}
Write-Host ""
if (-not $ready) {
    docker compose ps
    Stop-WithMessage @(
        "服務已啟動，但網站在等待時間內沒有回應。",
        "請在專案資料夾執行 docker compose logs web 查看原因。"
    )
}

Start-Process $url
Write-Host "✓ 心徑已啟動：$url"
Write-Host "  API 規格：$url/docs"
Write-Host "  關閉此視窗不會停止網站；停止服務請執行 docker compose down。"
Read-Host "按 Enter 關閉這個視窗"
