# EXTROLY Testing Guide

## ✅ Current Status

**Mobile App:**
- ✅ Expo running on port 8081
- ✅ Connected to backend at `http://192.168.1.2:3000`
- ✅ All UI/UX complete (List | Map toggle)
- ✅ No crashes or errors

**Backend:**
- ⚠️ **NEEDS TO START MANUALLY**
- Database: Local PostgreSQL (Docker) ✅
- Redis: Running (Docker) ✅
- Port: 3000

---

## 🚀 Start Backend Manually

Open a **NEW PowerShell window** and run:

```powershell
cd C:\Users\onkar\extroly\apps\api
npm start
```

**Wait until you see:**
```
[Nest] Application is running on: http://localhost:3000
```

Then the backend is ready!

---

## 📱 Test the App

1. **Open Expo Go** on your phone
2. **Scan the QR code** from the Expo terminal
3. **Test features:**
   - Sign up / Sign in
   - Browse Explore → Activities
   - Tap **List | Map** toggle
   - Tap **Map** → Dialog appears (Mapbox requires Dev Build)
   - Create activity
   - "I'm Free Now"
   - Profile

---

## 🗺️ To Get Map Working

The interactive map requires a Development Build (not Expo Go).

**Your EAS build is running:**
```powershell
eas build:list --platform android --limit 1
```

Or check: https://expo.dev/accounts/onkar_lonkar9/projects/extroly/builds

Once the APK is ready (~25 min):
1. Download APK from EAS
2. Install on your phone
3. The map will work with:
   - Real Pune streets (Snapchat style)
   - 45° 3D perspective
   - Blue activity pins
   - Green spontaneous user markers
   - Real GPS locations

---

## 🏗️ Deploy Backend (Later)

**Option 1: Railway** (Recommended - $5/month)
- Push to GitHub
- Connect Railway to your repo
- Add `DATABASE_URL` environment variable (your Neon URL)
- Deploy

**Option 2: Use Neon Database**
Your Neon database is already set up:
```
postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb
```

To use it:
1. Run migrations on Neon (from your laptop)
2. Deploy backend to Railway/Render
3. Set `DATABASE_URL` to Neon connection string

---

## 📞 Current Configuration

**Mobile `.env`:**
- API: `http://192.168.1.2:3000/api/v1`
- WebSocket: `http://192.168.1.2:3000/realtime`

**Backend `.env`:**
- Database: Local Docker PostgreSQL
- Redis: Local Docker Redis
- Port: 3000

**Requirements:**
- Phone and laptop on same WiFi
- Backend running on port 3000
- Windows Firewall allows port 3000

---

## 🔥 Next Steps

1. **Start backend** (`npm start` in apps/api)
2. **Test app** in Expo Go
3. **Wait for EAS build** to get map working
4. **Deploy to Railway** when ready for production

---

## 🐛 Troubleshooting

**"Network request failed" in app:**
- Check backend is running: `curl http://localhost:3000/api/v1/health`
- Check firewall: `New-NetFirewallRule -DisplayName "Extroly API" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow`
- Verify IP address: `ipconfig` (use the IPv4 address)

**Backend won't start:**
- Check Docker containers: `docker ps`
- Check port 3000: `Get-NetTCPConnection -LocalPort 3000`
- Kill old process: `Stop-Process -Id <PID> -Force`

**Map doesn't work:**
- Expected! Map requires Development Build with Mapbox
- Use Expo Go for testing everything else
- Install EAS build APK when ready

---

Built with ❤️ for Pune
