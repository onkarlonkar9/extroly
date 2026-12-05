# Render Environment Variables Setup

## 🔐 Add These to Render Dashboard

Go to: **Render Dashboard** → **extroly-api** → **Environment** tab

Add these variables:

### Required Variables

```bash
# Database (Neon Postgres)
DATABASE_URL=postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require

# Redis (Upstash)
REDIS_URL=https://useful-wallaby-247888.upstash.io
UPSTASH_REDIS_REST_URL=https://useful-wallaby-247888.upstash.io
UPSTASH_REDIS_REST_TOKEN=gQAAAAAAA8hQAAIgcDEyZGUzNDEyZDc5ZjE0MjY3YWZkZTMyYjU0YjlkYmYxMA

# JWT Secrets (generate new ones for production!)
JWT_ACCESS_SECRET=your_32_char_secret_for_access_tokens_here
JWT_REFRESH_SECRET=your_32_char_secret_for_refresh_tokens_here

# Cloudflare R2 Storage
R2_ACCOUNT_ID=b5391422e18cba2d5322c710e020b2c2
R2_BUCKET_NAME=extroly-prod-media
R2_ACCESS_KEY_ID=a1460838d5fabc9ae57ae15f77f654e0
R2_SECRET_ACCESS_KEY=e1a45f84900812448603382557bf1529ac59f25bf7a4ace61b3645a16496cf59
R2_PUBLIC_BASE_URL=https://pub-8dc638a3b4f9471a81bb30df6c663dd8.r2.dev
```

### Auto-configured by render.yaml

These are already set in render.yaml, don't add them manually:
- NODE_ENV=production
- PORT=10000
- DEFAULT_LAUNCH_CITY=pune
- LOG_LEVEL=info
- EMAIL_PROVIDER=console
- EMAIL_FROM=noreply@extroly.app
- JWT_ACCESS_TTL_SEC=900
- JWT_REFRESH_TTL_DAYS=30

## 📋 Step-by-Step

1. **Go to Render**: https://dashboard.render.com
2. **Select**: extroly-api service
3. **Click**: Environment tab
4. **Add each variable** above
5. **Click**: Save Changes
6. **Wait**: Render will auto-redeploy

## ✅ After Deployment

Test your API:
```bash
curl https://extroly-api.onrender.com/api/v1/health
```

Expected response:
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "extroly-api"
  }
}
```

## 🔄 Run Migrations

After first deployment, run migrations:

1. Go to: **extroly-api** → **Shell** tab
2. Run:
```bash
cd apps/api
npm run db:migrate
```

## 🎯 Update Mobile App

After deployment, update mobile .env:

```env
# apps/mobile/.env
EXPO_PUBLIC_API_URL=https://extroly-api.onrender.com/api/v1
```

Then rebuild mobile app to connect to production backend.
