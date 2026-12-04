# EXTROLY Backend Deployment on Render

This guide walks you through deploying the EXTROLY NestJS backend API to Render.

## Why Render?

- **Free Tier**: 750 hours/month (enough for 1 service 24/7)
- **Auto-deploy from Git**: Pushes to `main` trigger automatic deployments
- **Free Redis**: 25MB Redis instance included
- **Simple setup**: One `render.yaml` file for entire infrastructure
- **Better than Railway**: No credit card required for free tier

## Prerequisites

1. GitHub account with EXTROLY repository
2. Render account (sign up at https://render.com)
3. Existing Neon Postgres database (already set up)

## Step 1: Create Render Account

1. Go to https://render.com
2. Click "Get Started" or "Sign Up"
3. Sign up with GitHub (recommended for auto-deploy)
4. Authorize Render to access your repositories

## Step 2: Create New Blueprint

1. From Render Dashboard, click **"New +"** → **"Blueprint"**
2. Connect your GitHub repository: `onkarlonkar9/extroly`
3. Render will detect `render.yaml` automatically
4. Click **"Apply"**

Render will create:
- ✅ Web Service: `extroly-api`
- ✅ Redis Database: `extroly-redis`

## Step 3: Configure Environment Variables

After the blueprint is created, you need to add secret environment variables:

### 3.1 Go to your `extroly-api` service

1. Click on **"extroly-api"** service
2. Go to **"Environment"** tab
3. Add the following variables:

### Required Variables

```bash
# Database (your existing Neon Postgres)
DATABASE_URL=postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require

# JWT Secrets (from RAILWAY_ENV_VARS.txt)
JWT_ACCESS_SECRET=3hTvt34pgDI6PKdsQvn1azTrvkKgucSllR0ILOoZw3c=
JWT_REFRESH_SECRET=zd064OTdNNBxIC1/mOqE4IKXRFbK/fyuJq7HGkaaLzI=
```

### Optional Variables (add later)

```bash
# Cloudflare R2 for media storage
R2_ACCOUNT_ID=your_r2_account_id
R2_BUCKET_NAME=extroly-prod-media
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_PUBLIC_BASE_URL=https://pub-xxxx.r2.dev

# Expo Push Notifications
EXPO_ACCESS_TOKEN=your_expo_token

# Sentry Error Tracking
SENTRY_DSN=https://xxxx@sentry.io/xxxx
SENTRY_ENABLED=true
```

**Note**: `REDIS_URL` is automatically populated from the `extroly-redis` database.

## Step 4: Trigger Deployment

After adding environment variables:

1. Click **"Manual Deploy"** → **"Deploy latest commit"**
2. Or push a new commit to `main` branch to trigger auto-deploy

## Step 5: Monitor Deployment

Watch the logs in real-time:

1. Go to **"Logs"** tab in your service
2. Wait for: `Nest application successfully started`
3. Check health: `https://extroly-api.onrender.com/api/v1/health`

## Step 6: Run Database Migrations

After successful deployment, run migrations:

### Option A: Using Render Shell (Recommended)

1. Go to **"Shell"** tab in your service
2. Run:
   ```bash
   cd apps/api
   npm run db:migrate
   ```

### Option B: Using Render Deploy Hook

Create a one-off job:
1. Go to **"Settings"** → **"Build & Deploy"**
2. Add custom build command:
   ```bash
   npm install && npm run build --workspace=@extroly/api && npm run db:migrate --workspace=@extroly/api
   ```

## Step 7: Update Mobile App

Update your mobile app to use the Render API URL:

**apps/mobile/.env**
```bash
EXPO_PUBLIC_API_URL=https://extroly-api.onrender.com/api/v1
```

Rebuild your mobile app:
```bash
cd apps/mobile
npx expo start
```

## Render Service Configuration

### Free Tier Limits

- **750 hours/month** (1 service running 24/7)
- **512 MB RAM**
- **0.1 CPU**
- **Redis**: 25 MB storage
- **Auto-sleep**: After 15 minutes of inactivity (spins up in ~30 seconds on first request)

### Paid Tier ($7/month per service)

- **No auto-sleep**
- **More RAM and CPU**
- **Better for production**

## Health Check

Render automatically monitors: `https://extroly-api.onrender.com/api/v1/health`

Expected response:
```json
{
  "status": "ok",
  "info": {
    "database": { "status": "up" },
    "redis": { "status": "up" }
  }
}
```

## Custom Domain (Optional)

Add your own domain:

1. Go to **"Settings"** → **"Custom Domain"**
2. Add domain: `api.extroly.app`
3. Update DNS records as instructed
4. Render provides free SSL certificate

## Troubleshooting

### Service won't start

**Check logs for errors:**
1. Missing environment variables
2. Database connection issues
3. Redis connection timeout

**Solutions:**
- Verify all required env vars are set
- Check Neon Postgres is accessible
- Ensure Redis instance is running

### Out of Memory Error

**Free tier has 512MB RAM limit.**

Solutions:
- Reduce concurrent requests
- Optimize memory usage
- Upgrade to paid tier

### Connection Timeout

**Free services auto-sleep after 15 minutes.**

Solutions:
- First request will take ~30 seconds (cold start)
- Use a cron job to ping every 10 minutes
- Upgrade to paid tier (no sleep)

## CI/CD with GitHub Actions

The existing GitHub Actions workflows will work with Render:

**`.github/workflows/api-deploy.yml`** needs update:

Replace Railway deployment with Render:
```yaml
- name: Trigger Render Deploy
  run: |
    curl -X POST "https://api.render.com/deploy/${{ secrets.RENDER_DEPLOY_HOOK }}"
```

Get your deploy hook from:
1. Render Dashboard → **extroly-api** → **"Settings"**
2. Copy **"Deploy Hook"** URL
3. Add to GitHub Secrets as `RENDER_DEPLOY_HOOK`

## Cost Comparison

| Feature | Render Free | Railway ($5) | Render Paid ($7) |
|---------|-------------|--------------|------------------|
| RAM | 512 MB | 512 MB | 2 GB |
| Auto-sleep | Yes (15 min) | No | No |
| Redis | 25 MB free | $1 extra | 25 MB free |
| Build minutes | 500/month | Unlimited | Unlimited |
| Bandwidth | 100 GB/month | 100 GB/month | 100 GB/month |

## Next Steps

1. ✅ Deploy backend to Render
2. ⬜ Run database migrations
3. ⬜ Update mobile app API URL
4. ⬜ Test all API endpoints
5. ⬜ Set up Cloudflare R2 for media uploads
6. ⬜ Configure custom domain
7. ⬜ Enable Sentry for error tracking
8. ⬜ Add cron job to prevent auto-sleep (optional)

## Support

- Render Docs: https://render.com/docs
- Render Community: https://community.render.com
- EXTROLY Issues: https://github.com/onkarlonkar9/extroly/issues
