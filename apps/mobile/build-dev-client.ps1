# EXTROLY - Build Development Client
# This script builds the Expo Development Client with Mapbox native support

Write-Host "🚀 Building EXTROLY Development Client with Mapbox..." -ForegroundColor Cyan
Write-Host ""

# Check if .env exists
if (-not (Test-Path ".env")) {
    Write-Host "❌ Error: .env file not found!" -ForegroundColor Red
    Write-Host "Please copy .env.example to .env and add your Mapbox tokens:" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "  cp .env.example .env" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Then add your tokens:" -ForegroundColor Yellow
    Write-Host "  EXPO_PUBLIC_MAPBOX_TOKEN=pk.your_token" -ForegroundColor Gray
    Write-Host "  MAPBOX_DOWNLOADS_TOKEN=<set privately in .env>" -ForegroundColor Gray
    Write-Host ""
    exit 1
}

# Check for Mapbox tokens
Write-Host "🔍 Checking Mapbox configuration..." -ForegroundColor Yellow
$envContent = Get-Content ".env" -Raw

if ($envContent -match "pk\.your_mapbox" -or $envContent -notmatch "EXPO_PUBLIC_MAPBOX_TOKEN=pk\.") {
    Write-Host ""
    Write-Host "⚠️  Warning: Mapbox public token not configured!" -ForegroundColor Yellow
    Write-Host "The map will not work without a valid Mapbox token." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Get your free token at: https://account.mapbox.com/access-tokens/" -ForegroundColor Cyan
    Write-Host ""
    
    $continue = Read-Host "Continue anyway? (y/N)"
    if ($continue -ne "y" -and $continue -ne "Y") {
        Write-Host "Build cancelled." -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "📱 Building Android Development Client..." -ForegroundColor Green
Write-Host "This will take 5-10 minutes on first build." -ForegroundColor Gray
Write-Host ""

# Kill any existing Metro bundler
Write-Host "🧹 Cleaning up old processes..." -ForegroundColor Yellow
Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

# Check if Android device is connected
Write-Host "🔌 Checking for Android devices..." -ForegroundColor Yellow
$devices = & adb devices
if ($devices -match "device$") {
    Write-Host "✅ Android device found!" -ForegroundColor Green
} else {
    Write-Host "⚠️  No Android device detected." -ForegroundColor Yellow
    Write-Host "Please connect a device via USB or start an emulator." -ForegroundColor Gray
    Write-Host ""
    
    $continue = Read-Host "Continue anyway? (y/N)"
    if ($continue -ne "y" -and $continue -ne "Y") {
        Write-Host "Build cancelled." -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "🔨 Starting Expo build..." -ForegroundColor Cyan
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
Write-Host ""

# Run expo build
npx expo run:android

$buildResult = $LASTEXITCODE

Write-Host ""
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray

if ($buildResult -eq 0) {
    Write-Host ""
    Write-Host "✅ BUILD SUCCESSFUL!" -ForegroundColor Green
    Write-Host ""
    Write-Host "🎉 Development client installed on your device!" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Yellow
    Write-Host "  1. Open EXTROLY app on your device" -ForegroundColor Gray
    Write-Host "  2. Navigate to Explore tab" -ForegroundColor Gray
    Write-Host "  3. Tap 'Map' button" -ForegroundColor Gray
    Write-Host "  4. Enjoy the Snapchat-style map! 🗺️" -ForegroundColor Gray
    Write-Host ""
} else {
    Write-Host ""
    Write-Host "❌ BUILD FAILED" -ForegroundColor Red
    Write-Host ""
    Write-Host "Common fixes:" -ForegroundColor Yellow
    Write-Host "  1. Check Android SDK is installed" -ForegroundColor Gray
    Write-Host "  2. Set ANDROID_HOME environment variable" -ForegroundColor Gray
    Write-Host "  3. Ensure device has USB debugging enabled" -ForegroundColor Gray
    Write-Host "  4. Try: cd android && ./gradlew clean" -ForegroundColor Gray
    Write-Host ""
    Write-Host "See BUILD_DEV_CLIENT.md for detailed troubleshooting." -ForegroundColor Cyan
    Write-Host ""
    exit 1
}
