# Render Quick Start Checklist

Follow these steps to deploy EXTROLY backend to Render in under 10 minutes.

## ✅ Pre-Deployment Checklist

- [x] Code compiled to ES modules successfully
- [x] Redis adapter fixed (waits for connection)
- [x] Database migrations 0001-0013 applied to Neon Postgres
- [x] JWT secrets generated
- [ ] Render account created
- [ ] GitHub repository connected to Render

## 🚀 Deployment Steps (5 minutes)

### 1. Create Render Account (1 min)
```
1. Go to: https://render.com
2. Click "Get Started"
3. Sign up with GitHub
4. Authorize Render to access repositories
```

### 2. Create Blueprint (2 min)
```
1. Render Dashboard → "New +" → "Blueprint"
2. Connect repository: onkarlonkar9/extroly
3. Render detects render.yaml automatically
4. Click "Apply"
```

**Result:** Render creates:
- Web Service: `extroly-api`
- Redis Database: `extroly-redis` (auto-connected)

### 3. Add Environment Variables (2 min)
```
1. Go to: extroly-api → Environment tab
2. Add these 2 required variables:

DATABASE_URL=postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require

JWT_ACCESS_SECRET=3hTvt34pgDI6PKdsQvn1azTrvkKgucSllR0ILOoZw3c=

JWT_REFRESH_SECRET=zd064OTdNNBxIC1/mOqE4IKXRFbK/fyuJq7HGkaaLzI=

3. Click "Save Changes"
```

**Note:** All other variables are set automatically from `render.yaml`

### 4. Deploy (Auto-starts)

After saving environment variables, Render automatically:
1. Installs dependencies
2. Builds TypeScript to ES modules
3. Runs ESM import fixer
4. Starts with `node apps/api/dist/main.js`

Watch logs: `extroly-api → Logs`

Expected success message:
```
Nest application successfully started
```

Your API is live at: `https://extroly-api.onrender.com`

## ✅ Post-Deployment (Optional)

### Test API Health
```bash
curl https://extroly-api.onrender.com/api/v1/health
```

Expected response:
```json
{"status":"ok","info":{"database":{"status":"up"},"redis":{"status":"up"}}}
```

### Update Mobile App
```bash
# apps/mobile/.env
EXPO_PUBLIC_API_URL=https://extroly-api.onrender.com/api/v1
```

### Set Up GitHub Actions CI/CD
```
1. GitHub → Settings → Secrets and variables → Actions
2. Add:
   - RENDER_DEPLOY_HOOK (from Render → Settings → Deploy Hook)
   - RENDER_API_URL=https://extroly-api.onrender.com
3. Push to main branch → auto-deploy!
```

## 🔧 Troubleshooting

### "Service failed to start"
**Check:** Logs tab for errors
**Common issues:**
- Missing DATABASE_URL or JWT secrets
- Redis connection timeout (wait 30 seconds)

### "Cannot find module" error
**Solution:** Already fixed! ES modules compile correctly now.

### "Cold start" delay (15-30 seconds)
**Expected:** Free tier auto-sleeps after 15 min inactivity
**Solution:** Upgrade to paid ($7/month) or use keep-alive cron

## 📊 Render vs Railway

| Feature | Render Free | Railway $5 |
|---------|-------------|------------|
| Setup | Easier (render.yaml) | Manual config |
| Redis | ✅ Free 25MB | ❌ $1 extra |
| Auto-sleep | Yes (15 min) | No |
| Credit card | ❌ Not required | ✅ Required |
| Build time | Faster | Slower |

## 🎯 Next Steps

1. ✅ Backend deployed to Render
2. ⬜ Test all API endpoints
3. ⬜ Update mobile app API URL
4. ⬜ Set up Cloudflare R2 for media uploads
5. ⬜ Configure custom domain (api.extroly.app)
6. ⬜ Enable Sentry error tracking

## 📚 Full Documentation

See `docs/RENDER_DEPLOYMENT.md` for:
- Custom domains
- Cloudflare R2 setup
- Expo push notifications
- Production hardening
- Cost optimization

---

**Deployment Time:** ~5 minutes  
**Monthly Cost:** $0 (free tier)  
**Upgrade Cost:** $7/month (no auto-sleep, 2GB RAM)
