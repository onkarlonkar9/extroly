# CI/CD Setup Guide for EXTROLY

Complete Continuous Integration and Continuous Deployment pipeline using GitHub Actions.

---

## 🎯 Overview

**Automated Workflows:**
1. **PR Checks** - Lint, typecheck, test on every pull request
2. **API Deploy** - Build, test, deploy backend to Railway on merge to main
3. **Mobile Build** - Build Android/iOS apps with EAS on merge to main
4. **Database Backup** - Daily automated backups of Neon database
5. **Security Scan** - Weekly dependency audits and secret scanning

---

## 🔐 Required GitHub Secrets

Go to: **GitHub Repo → Settings → Secrets and variables → Actions → New repository secret**

### Railway Deployment:
```
RAILWAY_TOKEN=<your-railway-api-token>
RAILWAY_DOMAIN=your-app.up.railway.app
```

**Get Railway Token:**
1. Go to https://railway.app/account/tokens
2. Create new token
3. Copy and paste into GitHub secret

### Expo/EAS Build:
```
EXPO_TOKEN=<your-expo-access-token>
```

**Get Expo Token:**
```bash
npx eas login
npx eas whoami
npx eas build:configure
# Token is in ~/.expo/state.json
```

### Mobile App Environment:
```
EXPO_PUBLIC_API_URL=https://your-app.up.railway.app/api/v1
EXPO_PUBLIC_WS_URL=https://your-app.up.railway.app/realtime
EXPO_PUBLIC_MAPBOX_TOKEN=pk.your_mapbox_public_token
```

### Database Backup:
```
DATABASE_URL=postgresql://neondb_owner:npg_dQWbTXB8I6Ak@ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require
```

---

## 📋 Workflow Details

### 1. **PR Checks** (`.github/workflows/pr-checks.yml`)

**Triggers:** Every pull request to `main` or `develop`

**Jobs:**
- ✅ Lint all code (ESLint + Prettier)
- ✅ TypeScript type checking
- ✅ Run API unit & integration tests with PostgreSQL + Redis
- ✅ Build all packages
- ✅ Upload code coverage to Codecov

**Status Checks:** PR cannot be merged unless all checks pass

---

### 2. **API Deploy** (`.github/workflows/api-deploy.yml`)

**Triggers:** Push to `main` branch (apps/api or packages/contracts changed)

**Jobs:**

**Lint & Test:**
- Lint API code
- Type check
- Run unit tests
- Run integration tests

**Build:**
- Build contracts package
- Build API (TypeScript → JavaScript)
- Upload build artifacts

**Deploy:**
- Deploy to Railway using Railway CLI
- Run database migrations automatically
- Health check deployed API

**Deployment Flow:**
```
Code Push → Lint/Test → Build → Deploy to Railway → Migrate DB → Health Check
```

---

### 3. **Mobile Build** (`.github/workflows/mobile-build.yml`)

**Triggers:**
- Automatic: Push to `main` (apps/mobile or packages/contracts changed)
- Manual: `workflow_dispatch` with profile selection

**Jobs:**

**Lint & Type Check:**
- Lint mobile code
- TypeScript type checking

**Build Android:**
- Build with EAS (Expo Application Services)
- Profiles: `development`, `preview`, or `production`
- Output: APK or AAB file

**Build iOS** (manual only):
- Build with EAS
- Output: IPA file for TestFlight/App Store

**Manual Trigger:**
```bash
# In GitHub UI: Actions → Mobile Build → Run workflow
# Select profile: development/preview/production
```

---

### 4. **Database Backup** (`.github/workflows/database-backup.yml`)

**Triggers:**
- Daily at 2 AM UTC (7:30 AM IST)
- Manual via `workflow_dispatch`

**Jobs:**
- Connect to Neon database
- Create full SQL dump with `pg_dump`
- Compress with gzip
- Upload to GitHub Artifacts (retained for 30 days)

**Manual Backup:**
```bash
# In GitHub UI: Actions → Database Backup → Run workflow
```

**Restore from Backup:**
```bash
# Download artifact from GitHub Actions
gunzip extroly_backup_*.sql.gz
psql $DATABASE_URL < extroly_backup_*.sql
```

---

### 5. **Security Scan** (`.github/workflows/security-scan.yml`)

**Triggers:**
- Push to `main`
- Pull requests
- Weekly on Mondays at 3 AM UTC

**Jobs:**

**Dependency Audit:**
- `npm audit` for known vulnerabilities
- Fails on high/critical vulnerabilities

**Secret Scanning:**
- TruffleHog scans for accidentally committed secrets
- Checks entire git history

**CodeQL Analysis:**
- GitHub's semantic code analysis
- Detects security vulnerabilities
- JavaScript/TypeScript scanning

---

## 🚀 How to Use

### For Developers:

**1. Create a Feature Branch:**
```bash
git checkout -b feature/your-feature-name
```

**2. Make Changes & Commit:**
```bash
git add .
git commit -m "Add feature: description"
git push origin feature/your-feature-name
```

**3. Create Pull Request:**
- Go to GitHub → Pull Requests → New
- PR Checks workflow runs automatically
- Wait for all checks to pass ✅

**4. Merge to Main:**
- After PR approval and passing checks
- Merge → Automatic deployment to Railway
- Mobile build triggers if mobile code changed

---

### For Production Deployment:

**Backend API:**
```bash
# Just merge to main - CI/CD handles everything
git checkout main
git merge feature/your-feature
git push origin main

# Workflow automatically:
# 1. Runs tests
# 2. Builds code
# 3. Deploys to Railway
# 4. Runs migrations
# 5. Health checks
```

**Mobile App (Android):**
```bash
# Option A: Automatic (on merge to main)
# - Builds preview profile automatically
# - Download APK from EAS dashboard

# Option B: Manual production build
# 1. Go to GitHub Actions → Mobile Build
# 2. Click "Run workflow"
# 3. Select "production" profile
# 4. Wait for EAS build (~20 mins)
# 5. Download from https://expo.dev
```

---

## 📊 Monitoring

**GitHub Actions Dashboard:**
- See all workflow runs: `https://github.com/YOUR_USERNAME/extroly/actions`
- Check build status, logs, artifacts

**Railway Dashboard:**
- Deployment logs: https://railway.app/project/YOUR_PROJECT
- Health metrics, usage, errors

**EAS Build Dashboard:**
- Mobile builds: https://expo.dev/accounts/YOUR_ACCOUNT/projects/extroly/builds
- Download APKs/IPAs

---

## 🔧 Troubleshooting

### API Deployment Fails:

**Check Railway logs:**
```bash
# Install Railway CLI
npm install -g @railway/cli

# View logs
railway logs
```

**Common issues:**
- Missing environment variables
- Database migration errors
- Redis connection failed

### Mobile Build Fails:

**Check EAS logs:**
```bash
cd apps/mobile
eas build:list
eas build:view BUILD_ID
```

**Common issues:**
- Expo token expired
- Missing Mapbox credentials
- Native dependencies not installed

### Tests Fail in CI:

**Run locally first:**
```bash
# API tests
cd apps/api
npm run test

# With PostgreSQL & Redis
docker-compose up -d postgres redis
npm run test:integration
```

---

## 🎛️ Configuration Files

**GitHub Actions Workflows:**
- `.github/workflows/pr-checks.yml` - PR validation
- `.github/workflows/api-deploy.yml` - Backend deployment
- `.github/workflows/mobile-build.yml` - Mobile builds
- `.github/workflows/database-backup.yml` - DB backups
- `.github/workflows/security-scan.yml` - Security checks

**Railway:**
- `railway.json` - Deployment config
- `nixpacks.toml` - Build instructions
- `Procfile` - Start command

**Expo:**
- `apps/mobile/eas.json` - Build profiles
- `apps/mobile/app.config.ts` - App configuration

---

## ✅ Checklist

Before pushing to main:

- [ ] All tests pass locally
- [ ] Code is linted (`npm run lint`)
- [ ] TypeScript compiles (`npm run typecheck`)
- [ ] Database migrations tested
- [ ] Environment variables documented
- [ ] PR approved by code owner
- [ ] CI checks pass on PR

---

## 🔄 Rollback Plan

**If deployment breaks production:**

**1. Rollback Railway Deployment:**
```bash
# In Railway dashboard:
# Deployments → Select previous working deployment → Redeploy
```

**2. Rollback Database Migration:**
```bash
# If migration caused issues, manually revert:
psql $DATABASE_URL < backup.sql
```

**3. Rollback Git:**
```bash
git revert <commit-hash>
git push origin main
# CI/CD will auto-deploy the reverted version
```

---

## 📈 Future Improvements

**Planned:**
- [ ] Staging environment (separate Railway project)
- [ ] Load testing in CI (k6 integration)
- [ ] Automated E2E tests (Maestro)
- [ ] Performance budgets
- [ ] Slack/Discord notifications
- [ ] Blue-green deployments
- [ ] Canary releases

---

Built with ❤️ for Pune
