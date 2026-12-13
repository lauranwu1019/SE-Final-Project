$ErrorActionPreference = "Stop"

function Stop-WithMessage {
    param([string]$Message)
    Write-Host ""
    Write-Host "錯誤：$Message" -ForegroundColor Red
    Read-Host "按 Enter 關閉這個視窗"
    exit 1
}

if (-not $IsWindows -and $env:OS -ne "Windows_NT") {
    Stop-WithMessage "這個安裝程序只適用於 Windows。"
}

switch ([System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()) {
    "X64" {
        $downloadUrl = "https://desktop.docker.com/win/main/amd64/Docker%20Desktop%20Installer.exe"
    }
    "Arm64" {
        $downloadUrl = "https://desktop.docker.com/win/main/arm64/Docker%20Desktop%20Installer.exe"
    }
    default {
        Stop-WithMessage "目前不支援這台電腦的處理器架構。請參閱 Docker 官方安裝說明。"
    }
}

$downloads = Join-Path ([Environment]::GetFolderPath("UserProfile")) "Downloads"
New-Item -ItemType Directory -Force -Path $downloads | Out-Null
$installer = Join-Path $downloads "Docker-Desktop-latest-Installer.exe"
$temporary = "$installer.part"

Write-Host "=== 下載最新版 Docker Desktop for Windows ==="
Write-Host "官方下載來源：$downloadUrl"
Write-Host "下載位置：$installer"
Write-Host "檔案較大，下載時間會依網路速度而異。"

try {
    Invoke-WebRequest -UseBasicParsing -Uri $downloadUrl -OutFile $temporary
    $signature = Get-AuthenticodeSignature -FilePath $temporary
    if ($signature.Status -ne "Valid" -or $signature.SignerCertificate.Subject -notmatch "Docker") {
        Stop-WithMessage "下載檔案的 Docker 數位簽章驗證失敗，已停止安裝。"
    }
    Move-Item -Force -Path $temporary -Destination $installer
}
catch {
    Remove-Item -Force -ErrorAction SilentlyContinue $temporary
    Stop-WithMessage "下載或驗證 Docker Desktop 失敗：$($_.Exception.Message)"
}

Write-Host ""
Write-Host "下載及簽章驗證完成，現在開啟 Docker 官方安裝程序。"
Write-Host "請依安裝畫面操作並同意 Windows 權限提示；完成後啟動 Docker Desktop。"
try {
    $process = Start-Process -FilePath $installer -Wait -PassThru
    if ($process.ExitCode -notin @(0, 3010, 1641)) {
        Stop-WithMessage "Docker 安裝程序結束，代碼：$($process.ExitCode)。請查看安裝畫面或重開機後再試。"
    }
    if ($process.ExitCode -in @(3010, 1641)) {
        Write-Host "Docker 安裝程序要求重新啟動電腦；請先重新啟動，再開啟 Docker Desktop。"
    }
}
catch {
    Stop-WithMessage "無法啟動 Docker 官方安裝程序：$($_.Exception.Message)"
}

Write-Host ""
Write-Host "第一步完成後，請開啟 Docker Desktop 並等待它顯示執行中。"
Write-Host "接著解壓心徑專案，在專案資料夾雙擊 start-windows.cmd。"
Read-Host "按 Enter 關閉這個視窗"
