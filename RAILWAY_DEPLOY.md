# Railway Deployment Guide for EXTROLY

## ✅ Configuration Added

Railway-specific files have been created:
- `nixpacks.toml` - Build configuration
- `railway.json` - Deploy settings
- `Procfile` - Start command
- `package.json` - Root build/start scripts

---

## 🚀 Deploy to Railway

### 1. Add Environment Variables in Railway

In your Railway project dashboard, add these variables:

#### **Required:**
```bash
NODE_ENV=production
PORT=3000
DEFAULT_LAUNCH_CITY=pune
LOG_LEVEL=info

# Your Neon Postgres database
DATABASE_URL=postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require

# Redis (use Railway Redis addon or Upstash)
REDIS_URL=redis://your-redis-url-here

# JWT Secrets (generate 32+ character random strings)
JWT_ACCESS_SECRET=your-32-char-access-secret-here
JWT_ACCESS_TTL_SEC=900
JWT_REFRESH_SECRET=your-32-char-refresh-secret-here
JWT_REFRESH_TTL_DAYS=30

# Email (Resend)
EMAIL_PROVIDER=resend
EMAIL_FROM=auth@yourdomain.com
EMAIL_API_KEY=re_your_resend_api_key_here

# Cloudflare R2 Storage
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_BUCKET_NAME=extroly-prod-media
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_PUBLIC_BASE_URL=https://your-bucket-url.r2.dev

# Expo Push Notifications (optional)
EXPO_ACCESS_TOKEN=your-expo-token-here
```

#### **Optional for Production:**
```bash
SENTRY_DSN=your-sentry-dsn-here
```

---

### 2. Run Database Migrations

After deployment, run migrations on your Neon database:

**Option A: From your laptop** (recommended for first time):
```powershell
cd C:\Users\onkar\extroly\apps\api
$env:DATABASE_URL='postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require'
npm run db:migrate
```

**Option B: From Railway CLI**:
```bash
railway run npm run db:migrate --workspace=@extroly/api
```

---

### 3. Add Redis

Railway needs Redis for OTP, rate limiting, and WebSockets.

**Option A: Railway Redis Plugin** (Recommended):
1. In Railway dashboard → Add Plugin → Redis
2. Copy the `REDIS_URL` from the plugin
3. Set it in your environment variables

**Option B: Upstash Redis** (Free tier):
1. Go to https://upstash.com
2. Create a Redis database
3. Copy the connection string
4. Set as `REDIS_URL` environment variable

---

### 4. Update Mobile App

After Railway deployment, update the mobile app to use the production URL:

**Edit `apps/mobile/.env`:**
```bash
# Replace with your Railway app URL
EXPO_PUBLIC_API_URL=https://your-app.up.railway.app/api/v1
EXPO_PUBLIC_WS_URL=https://your-app.up.railway.app/realtime
```

Then rebuild with EAS:
```powershell
cd apps/mobile
eas build --platform android --profile production
```

---

## 🔧 Troubleshooting

### Build fails with "No start command"
✅ **Fixed!** The `nixpacks.toml` and `Procfile` tell Railway how to start

### App crashes on startup
Check Railway logs for errors:
- **Missing environment variable?** Add it in Railway dashboard
- **Database connection failed?** Verify `DATABASE_URL` is correct
- **Redis connection failed?** Add Redis plugin or Upstash URL

### Migrations fail
Neon requires `sslmode=require`:
```bash
DATABASE_URL=postgresql://user:pass@host/db?sslmode=require
```

---

## 📊 Cost Estimate

**Railway + Neon + Redis:**
- **Railway app:** $5-10/month (Hobby plan)
- **Neon Postgres:** Free tier (up to 3GB, 10GB transfer)
- **Railway Redis:** $5/month OR Upstash free tier

**Total:** ~$5-15/month for MVP

---

## 🚀 After Deployment

1. **Test the API:**
   ```bash
   curl https://your-app.up.railway.app/api/v1/health
   ```

2. **Update mobile app** with production URL

3. **Build production APK:**
   ```powershell
   eas build --platform android --profile production
   ```

4. **Submit to Google Play** (follow EAS Submit guide)

---

## 🔐 Security Checklist

Before launching:
- ✅ All secrets are environment variables (not in code)
- ✅ JWT secrets are 32+ random characters
- ✅ Database has SSL enabled (`sslmode=require`)
- ✅ CORS is configured for your domain only
- ✅ Rate limiting is enabled (via Redis)
- ✅ Sentry is configured for error tracking

---

Built with ❤️ for Pune
