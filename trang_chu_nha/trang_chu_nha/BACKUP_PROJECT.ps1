# ==========================================================
# Script PowerShell để backup project
# ==========================================================

$sourcePath = "E:\new_thoitrang\trang_chu_nha"
$backupPath = "E:\new_thoitrang\trang_chu_nha_backup_$(Get-Date -Format 'yyyyMMdd_HHmmss')"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "BẮT ĐẦU BACKUP PROJECT" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# Tạo folder backup
New-Item -ItemType Directory -Path $backupPath -Force | Out-Null
Write-Host "✓ Đã tạo folder backup: $backupPath" -ForegroundColor Green

# Copy các folder và file quan trọng
$foldersToCopy = @(
    "Controllers",
    "Views",
    "Scripts",
    "Content",
    "Areas",
    "App_Start",
    "Utils",
    "Models"
)

$filesToCopy = @(
    "Web.config",
    "Web.Debug.config",
    "Web.Release.config",
    "Global.asax",
    "Global.asax.cs",
    "trang_chu_nha.csproj",
    "trang_chu_nha.csproj.user",
    "packages.config",
    "trang_chu_nha.sln"
)

$sqlFilesToCopy = @(
    "AddIsActiveColumn.sql",
    "AddShipperAndOrderStatus.sql",
    "CreateShipperAreasTable.sql"
)

Write-Host ""
Write-Host "Đang copy các folder..." -ForegroundColor Yellow
foreach ($folder in $foldersToCopy) {
    $sourceFolder = Join-Path $sourcePath "trang_chu_nha\$folder"
    $destFolder = Join-Path $backupPath $folder
    
    if (Test-Path $sourceFolder) {
        Copy-Item -Path $sourceFolder -Destination $destFolder -Recurse -Force
        Write-Host "  ✓ Đã copy folder: $folder" -ForegroundColor Green
    } else {
        Write-Host "  ✗ Không tìm thấy folder: $folder" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "Đang copy các file quan trọng..." -ForegroundColor Yellow
foreach ($file in $filesToCopy) {
    $sourceFile = Join-Path $sourcePath "trang_chu_nha\$file"
    $destFile = Join-Path $backupPath $file
    
    if (Test-Path $sourceFile) {
        Copy-Item -Path $sourceFile -Destination $destFile -Force
        Write-Host "  ✓ Đã copy file: $file" -ForegroundColor Green
    } else {
        Write-Host "  ✗ Không tìm thấy file: $file" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "Đang copy các file SQL..." -ForegroundColor Yellow
foreach ($sqlFile in $sqlFilesToCopy) {
    $sourceFile = Join-Path $sourcePath "trang_chu_nha\$sqlFile"
    $destFile = Join-Path $backupPath $sqlFile
    
    if (Test-Path $sourceFile) {
        Copy-Item -Path $sourceFile -Destination $destFile -Force
        Write-Host "  ✓ Đã copy file SQL: $sqlFile" -ForegroundColor Green
    } else {
        Write-Host "  ✗ Không tìm thấy file SQL: $sqlFile" -ForegroundColor Red
    }
}

# Copy file hướng dẫn
$guideFile = Join-Path $sourcePath "trang_chu_nha\DANH_SACH_FILE_CAN_LUU.txt"
if (Test-Path $guideFile) {
    Copy-Item -Path $guideFile -Destination (Join-Path $backupPath "DANH_SACH_FILE_CAN_LUU.txt") -Force
    Write-Host "  ✓ Đã copy file hướng dẫn" -ForegroundColor Green
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "KIỂM TRA CÁC FILE QUAN TRỌNG" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

$importantFiles = @(
    "Controllers\ShipperController.cs",
    "Views\Shipper\Index.cshtml",
    "Scripts\shipper.js",
    "AddShipperAndOrderStatus.sql",
    "CreateShipperAreasTable.sql"
)

$allExists = $true
foreach ($file in $importantFiles) {
    $filePath = Join-Path $backupPath $file
    if (Test-Path $filePath) {
        Write-Host "  ✓ $file" -ForegroundColor Green
    } else {
        Write-Host "  ✗ $file - KHÔNG TÌM THẤY!" -ForegroundColor Red
        $allExists = $false
    }
}

Write-Host ""
if ($allExists) {
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host "✓ BACKUP THÀNH CÔNG!" -ForegroundColor Green
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Folder backup: $backupPath" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Bước tiếp theo:" -ForegroundColor Yellow
    Write-Host "1. Nén folder backup thành file ZIP" -ForegroundColor White
    Write-Host "2. Gửi file ZIP cho bạn" -ForegroundColor White
    Write-Host ""
} else {
    Write-Host "==========================================================" -ForegroundColor Red
    Write-Host "⚠ CÓ MỘT SỐ FILE BỊ THIẾU!" -ForegroundColor Red
    Write-Host "==========================================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "Vui lòng kiểm tra lại và copy thủ công các file còn thiếu." -ForegroundColor Yellow
    Write-Host ""
}

# Mở folder backup
Write-Host "Đang mở folder backup..." -ForegroundColor Yellow
Start-Process explorer.exe -ArgumentList $backupPath

