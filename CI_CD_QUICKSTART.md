# CI/CD Quick Start - 10 Minute Setup

Get your complete CI/CD pipeline running in 10 minutes.

---

## ✅ Step 1: Add GitHub Secrets (5 minutes)

Go to: **https://github.com/onkarlonkar9/extroly/settings/secrets/actions**

Click **"New repository secret"** for each:

### Railway Deployment:
```
Name: RAILWAY_TOKEN
Value: <get from https://railway.app/account/tokens>

Name: RAILWAY_DOMAIN  
Value: your-app-name.up.railway.app
```

### Expo Mobile Builds:
```
Name: EXPO_TOKEN
Value: <get from: npx eas whoami → show token>

Name: EXPO_PUBLIC_API_URL
Value: https://your-app-name.up.railway.app/api/v1

Name: EXPO_PUBLIC_WS_URL
Value: https://your-app-name.up.railway.app/realtime

Name: EXPO_PUBLIC_MAPBOX_TOKEN
Value: pk.your_mapbox_public_token
```

### Database Backup:
```
Name: DATABASE_URL
Value: postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require
```

---

## ✅ Step 2: Get Railway Token (1 minute)

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Get project token
railway service
# Copy the token shown
```

Or get from web: https://railway.app/account/tokens → Create Token

---

## ✅ Step 3: Get Expo Token (1 minute)

```bash
cd apps/mobile

# Login to Expo
npx eas login

# Get token
npx eas whoami
# Shows your username and token location

# View token
cat ~/.expo/state.json
# Copy the "auth.sessionSecret" value
```

---

## ✅ Step 4: Test CI/CD (3 minutes)

### Test PR Checks:
```bash
# Create a test branch
git checkout -b test/ci-cd

# Make a small change
echo "# CI/CD Test" >> README.md

# Push
git add .
git commit -m "Test CI/CD pipeline"
git push origin test/ci-cd

# Go to GitHub → Pull Requests → Create PR
# Watch the checks run! ✅
```

### Test API Deployment:
```bash
# After PR is approved, merge to main
git checkout main
git merge test/ci-cd
git push origin main

# Go to: https://github.com/onkarlonkar9/extroly/actions
# Watch "API - Deploy to Railway" workflow
# It will: Lint → Test → Build → Deploy → Migrate → Health Check
```

### Test Mobile Build:
```bash
# Manual trigger:
# 1. Go to: https://github.com/onkarlonkar9/extroly/actions
# 2. Click "Mobile - Build & Deploy"
# 3. Click "Run workflow"
# 4. Select profile: "preview"
# 5. Click "Run workflow"

# Wait 20 minutes for EAS build
# Download APK from: https://expo.dev
```

---

## 🎯 What Happens Now

### Every Pull Request:
- ✅ Lints all code
- ✅ Runs TypeScript checks
- ✅ Runs all tests
- ✅ Builds packages
- ⛔ PR can't merge if checks fail

### Every Merge to Main:
- ✅ **Backend:** Auto-deploys to Railway
- ✅ **Mobile:** Auto-builds preview APK
- ✅ Database migrations run automatically
- ✅ Health checks verify deployment

### Every Day at 2 AM UTC:
- ✅ Automatic database backup
- ✅ Saved to GitHub Artifacts (30 days)

### Every Monday at 3 AM UTC:
- ✅ Security scan (dependency audit)
- ✅ Secret scanning (TruffleHog)
- ✅ Code analysis (CodeQL)

---

## 🔥 Common Commands

### Trigger Manual Builds:
```bash
# Mobile build (Android preview)
gh workflow run mobile-build.yml

# Mobile build (Android production)
gh workflow run mobile-build.yml -f profile=production

# Database backup (manual)
gh workflow run database-backup.yml
```

### View Workflow Status:
```bash
# List recent runs
gh run list

# View specific run
gh run view RUN_ID

# Watch logs in real-time
gh run watch
```

### Railway CLI:
```bash
# View logs
railway logs

# Run migrations manually
railway run npm run db:migrate --workspace=@extroly/api

# Open dashboard
railway open
```

---

## 📊 Dashboards

**GitHub Actions:**
- https://github.com/onkarlonkar9/extroly/actions

**Railway:**
- https://railway.app/project/YOUR_PROJECT

**Expo/EAS:**
- https://expo.dev/accounts/onkar_lonkar9/projects/extroly

**Neon Database:**
- https://console.neon.tech

---

## ✅ Verification Checklist

After setup, verify:

- [ ] GitHub secrets are added (8 total)
- [ ] Railway token works (`railway whoami`)
- [ ] Expo token works (`npx eas whoami`)
- [ ] PR checks run on new PR
- [ ] API deploys on merge to main
- [ ] Railway shows successful deployment
- [ ] Health endpoint returns 200: `curl https://your-app.railway.app/api/v1/health`
- [ ] Database backups are scheduled

---

## 🚨 Troubleshooting

**"Railway token invalid":**
- Regenerate token: https://railway.app/account/tokens
- Update GitHub secret: `RAILWAY_TOKEN`

**"Expo build fails":**
- Check EAS config: `cd apps/mobile && eas build:configure`
- Verify token: `npx eas whoami`
- Check logs: `eas build:list`

**"Tests fail in CI but pass locally":**
- PostgreSQL/Redis services might not be ready
- Check workflow logs for connection errors
- Verify test timeouts

**"Deployment succeeds but app crashes":**
- Check Railway logs: `railway logs`
- Verify environment variables in Railway dashboard
- Check database connection: `DATABASE_URL` correct?

---

## 🎉 You're Done!

Your complete CI/CD pipeline is now live:

✅ Automated testing on every PR  
✅ Automated deployment to Railway  
✅ Automated mobile builds with EAS  
✅ Daily database backups  
✅ Weekly security scans  

**Next push to `main` will trigger automatic deployment!** 🚀

---

Need help? Check the full guide: `CI_CD_SETUP.md`
