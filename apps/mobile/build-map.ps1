# EXTROLY - Build Development Client with Real Mapbox Map
# This creates a custom APK that includes native Mapbox modules

Write-Host "🗺️  Building EXTROLY with Real Mapbox Map..." -ForegroundColor Cyan
Write-Host ""

# Check if EAS CLI is installed
$easInstalled = Get-Command eas -ErrorAction SilentlyContinue

if (-not $easInstalled) {
    Write-Host "📦 Installing EAS CLI..." -ForegroundColor Yellow
    npm install -g eas-cli
}

Write-Host "🔐 Please login to your Expo account..." -ForegroundColor Yellow
eas login

Write-Host ""
Write-Host "🏗️  Starting build process..." -ForegroundColor Green
Write-Host "    - Platform: Android" -ForegroundColor Gray
Write-Host "    - Profile: development" -ForegroundColor Gray
Write-Host "    - Includes: Mapbox native modules" -ForegroundColor Gray
Write-Host ""
Write-Host "⏱️  This will take 15-20 minutes..." -ForegroundColor Yellow
Write-Host ""

# Build for Android
eas build --profile development --platform android

Write-Host ""
Write-Host "✅ Build complete!" -ForegroundColor Green
Write-Host ""
Write-Host "📱 Next steps:" -ForegroundColor Cyan
Write-Host "   1. Download the APK from the link above" -ForegroundColor White
Write-Host "   2. Install it on your Android phone" -ForegroundColor White
Write-Host "   3. Run: npx expo start --dev-client" -ForegroundColor White
Write-Host "   4. Open the EXTROLY app (not Expo Go)" -ForegroundColor White
Write-Host "   5. Navigate to Explore → Map" -ForegroundColor White
Write-Host "   6. See the real Mapbox map! 🎉" -ForegroundColor White
Write-Host ""
