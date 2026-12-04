# EXTROLY Backend Deployment on Render

## Quick Fix for Current Issue

You created the Render service manually, and it's trying to use Docker auto-detection. Here's how to fix it:

### Step 1: Configure Build Settings

1. Go to your Render service: https://dashboard.render.com
2. Click on **"extroly-api"** service
3. Go to **"Settings"** tab
4. Scroll to **"Build & Deploy"** section
5. Update these settings:

```
Build Command:
npm install && npm run build --workspace=@extroly/api

Start Command:
node apps/api/dist/main.js

Environment:
Node
```

6. Click **"Save Changes"**

### Step 2: Add Environment Variables

Go to **"Environment"** tab and add:

```bash
NODE_ENV=production
PORT=10000
API_VERSION=v1
API_PREFIX=api
DEFAULT_LAUNCH_CITY=pune
LOG_LEVEL=info
EMAIL_PROVIDER=console
EMAIL_FROM=noreply@extroly.app
JWT_ACCESS_TTL_SEC=900
JWT_REFRESH_TTL_DAYS=30

# Required secrets
DATABASE_URL=postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require
JWT_ACCESS_SECRET=3hTvt34pgDI6PKdsQvn1azTrvkKgucSllR0ILOoZw3c=
JWT_REFRESH_SECRET=zd064OTdNNBxIC1/mOqE4IKXRFbK/fyuJq7HGkaaLzI=
```

### Step 3: Create Redis Database

1. From Render Dashboard, click **"New +"** → **"Redis"**
2. Name: `extroly-redis`
3. Plan: **Free**
4. Click **"Create Redis"**
5. Copy the **Connection String** (Internal or External)
6. Add to your service environment variables:
   ```
   REDIS_URL=redis://red-xxxxx:6379
   ```

### Step 4: Manual Deploy

1. Click **"Manual Deploy"** → **"Clear build cache & deploy"**
2. Watch the logs - should show:
   ```
   npm install
   npm run build --workspace=@extroly/api
   node apps/api/dist/main.js
   ```

---

## Alternative: Fresh Start with render.yaml (Recommended)

If manual configuration keeps failing, delete the service and use Blueprint:

### Step 1: Delete Existing Service

1. Go to **extroly-api** → **Settings** → **Delete Web Service**
2. Confirm deletion

### Step 2: Create from Blueprint

1. Dashboard → **"New +"** → **"Blueprint"**
2. Connect repository: **onkarlonkar9/extroly**
3. Render will detect `render.yaml`
4. Click **"Apply"**

This creates everything automatically:
- ✅ Web service with correct build commands
- ✅ Redis database
- ✅ All environment variables (except secrets)

### Step 3: Add Secret Variables

After blueprint creates the service, add only these 3 secrets:

```bash
DATABASE_URL=postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require
JWT_ACCESS_SECRET=3hTvt34pgDI6PKdsQvn1azTrvkKgucSllR0ILOoZw3c=
JWT_REFRESH_SECRET=zd064OTdNNBxIC1/mOqE4IKXRFbK/fyuJq7HGkaaLzI=
```

Everything else is configured from `render.yaml`.

---

## Why the Docker Error Happened

Render tried to auto-detect your build method and found some Docker-related files in your project history or from Railway config. When you don't specify `env: node` in render.yaml or manual settings, it defaults to Docker.

The fix is explicitly telling Render: **"This is a Node.js project, not Docker"**.

---
