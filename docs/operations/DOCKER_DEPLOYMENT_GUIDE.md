# Docker & Deployment Guide

**Status**: ✅ Complete  
**Action**: #4 - Docker & DevOps Setup  
**Last Updated**: January 2025

## Overview

EXTROLY API is containerized using Docker with multi-stage builds for production optimization. This guide covers:

1. **Local Development** with docker-compose
2. **Production Docker Build**
3. **CI/CD with GitHub Actions**
4. **Deployment Options** (AWS ECS, Railway, Render, Fly.io)

---

## 1. Local Development with Docker Compose

### Quick Start

```bash
# 1. Copy environment template
cp .env.docker.example .env

# 2. Edit .env with your credentials (R2, JWT secrets, etc.)
nano .env

# 3. Start all services
docker compose up -d

# 4. Check service health
docker compose ps

# 5. View API logs
docker compose logs -f api

# 6. Run database migrations
docker compose exec api npm run db:migrate

# 7. Seed initial data
docker compose exec api npm run db:seed
```

### Services Included

| Service | Port | Purpose |
|---------|------|---------|
| **api** | 3000 | NestJS API server |
| **postgres** | 5432 | PostgreSQL 16 + PostGIS 3.4 |
| **redis** | 6379 | Cache, sessions, Socket.IO pub/sub |
| **pgAdmin** | 5050 | Database UI (admin@extroly.local) |
| **redis-insight** | 5540 | Redis UI |

### Common Commands

```bash
# Stop all services
docker compose down

# Stop and remove volumes (⚠️ deletes database data)
docker compose down -v

# Rebuild API after code changes
docker compose up -d --build api

# View logs for all services
docker compose logs -f

# Access PostgreSQL CLI
docker compose exec postgres psql -U extroly -d extroly_docker

# Access Redis CLI
docker compose exec redis redis-cli

# Run tests inside container
docker compose exec api npm run test

# Clean up everything
docker compose down -v --rmi all
```

---

## 2. Production Docker Build

### Multi-Stage Dockerfile

Located at `apps/api/Dockerfile`:

1. **deps** stage: Install production dependencies only
2. **builder** stage: Build TypeScript + contracts
3. **runtime** stage: Slim production image with Node 20 Alpine

### Build Locally

```bash
# Build production image
docker build -t extroly-api:latest -f apps/api/Dockerfile .

# Run production container
docker run -d \
  --name extroly-api \
  -p 3000:3000 \
  --env-file apps/api/.env \
  extroly-api:latest

# Check logs
docker logs -f extroly-api

# Health check
curl http://localhost:3000/health
```

### Environment Variables

Production containers require these environment variables (inject via secrets management):

```bash
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:pass@host:5432/extroly_prod
REDIS_URL=redis://host:6379
JWT_ACCESS_SECRET=<64-char-random-string>
JWT_REFRESH_SECRET=<64-char-random-string>
R2_ACCOUNT_ID=<cloudflare-r2-account>
R2_BUCKET_NAME=extroly-prod-media
R2_ACCESS_KEY_ID=<r2-key>
R2_SECRET_ACCESS_KEY=<r2-secret>
R2_PUBLIC_BASE_URL=https://cdn.extroly.com
EMAIL_PROVIDER=resend
EMAIL_API_KEY=<resend-api-key>
EMAIL_FROM=noreply@extroly.com
EXPO_ACCESS_TOKEN=<expo-push-token>
```

---

## 3. CI/CD with GitHub Actions

### Workflow: `.github/workflows/api-ci-cd.yml`

**Triggers**:
- Push to `main` or `develop`
- Pull requests to `main` or `develop`
- Changes in `apps/api/**` or `packages/contracts/**`

**Jobs**:

#### Job 1: Test & Lint
- Spins up PostgreSQL + Redis services
- Runs `typecheck`, `lint`, `test:unit`, `test:integration`, `test:e2e`
- Blocks merge if any test fails

#### Job 2: Build Docker Image
- Builds multi-stage Docker image
- Pushes to GitHub Container Registry (ghcr.io)
- Tags: `main-<sha>`, `develop-<sha>`, `latest` (main only)
- Uses GitHub Actions cache for faster builds

#### Job 3: Deploy (Production)
- Runs only on `main` branch pushes
- **Currently a placeholder** - configure based on hosting provider

### Setup GitHub Container Registry

```bash
# 1. Enable GitHub Container Registry in repo settings
# Settings > Actions > General > Workflow permissions > Read and write

# 2. Pull image locally
echo $GITHUB_TOKEN | docker login ghcr.io -u USERNAME --password-stdin
docker pull ghcr.io/<org>/<repo>/extroly-api:latest

# 3. Run image
docker run -d \
  -p 3000:3000 \
  --env-file .env.production \
  ghcr.io/<org>/<repo>/extroly-api:latest
```

---

## 4. Deployment Options

### Option A: AWS ECS/Fargate (Recommended for India)

**Pros**: Closest data centers (Mumbai ap-south-1), auto-scaling, AWS ecosystem integration

**Services**:
- **ECS Cluster**: Container orchestration
- **RDS PostgreSQL**: Managed Postgres with PostGIS
- **ElastiCache Redis**: Managed Redis cluster
- **Application Load Balancer**: HTTPS termination, health checks
- **CloudWatch**: Logs and metrics
- **Secrets Manager**: Environment variables

**Setup Steps**:

```bash
# 1. Create ECR repository
aws ecr create-repository --repository-name extroly-api --region ap-south-1

# 2. Push image to ECR
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin <account>.dkr.ecr.ap-south-1.amazonaws.com
docker tag extroly-api:latest <account>.dkr.ecr.ap-south-1.amazonaws.com/extroly-api:latest
docker push <account>.dkr.ecr.ap-south-1.amazonaws.com/extroly-api:latest

# 3. Create ECS task definition (see ecs-task-definition.json below)
aws ecs register-task-definition --cli-input-json file://ecs-task-definition.json

# 4. Create ECS service
aws ecs create-service \
  --cluster extroly-prod \
  --service-name extroly-api \
  --task-definition extroly-api:1 \
  --desired-count 2 \
  --launch-type FARGATE \
  --load-balancers targetGroupArn=<target-group-arn>,containerName=extroly-api,containerPort=3000
```

**Cost Estimate** (Mumbai region):
- ECS Fargate (2 tasks, 0.5 vCPU, 1GB RAM): ~$25/month
- RDS PostgreSQL (db.t4g.micro): ~$15/month
- ElastiCache Redis (cache.t4g.micro): ~$12/month
- ALB: ~$18/month
- **Total**: ~$70/month (MVP phase)

---

### Option B: Railway (Fastest Setup)

**Pros**: 1-click deploy, automatic HTTPS, built-in secrets, $5 starter credit

**Setup**:

```bash
# 1. Install Railway CLI
npm install -g @railway/cli

# 2. Login
railway login

# 3. Create project
railway init

# 4. Add PostgreSQL + Redis
railway add --plugin postgresql
railway add --plugin redis

# 5. Deploy API
railway up

# 6. Set environment variables
railway variables set NODE_ENV=production
railway variables set JWT_ACCESS_SECRET=<secret>
railway variables set R2_ACCOUNT_ID=<id>
# ... (set all required env vars)

# 7. Get deployment URL
railway domain
```

**Cost**: ~$10-20/month (scales with usage)

---

### Option C: Render

**Pros**: Free PostgreSQL, automatic deploys from GitHub, managed services

**Setup**:

1. Create `render.yaml` blueprint:

```yaml
services:
  - type: web
    name: extroly-api
    env: docker
    dockerfilePath: apps/api/Dockerfile
    plan: starter
    region: singapore
    envVars:
      - key: NODE_ENV
        value: production
      - key: DATABASE_URL
        fromDatabase:
          name: extroly-db
          property: connectionString
      - key: REDIS_URL
        fromService:
          name: extroly-redis
          type: redis
          property: connectionString
      - key: JWT_ACCESS_SECRET
        generateValue: true
      - key: JWT_REFRESH_SECRET
        generateValue: true
    healthCheckPath: /health

databases:
  - name: extroly-db
    databaseName: extroly_prod
    plan: free
    postgresMajorVersion: 16

  - name: extroly-redis
    plan: free
    type: redis
```

2. Connect GitHub repo in Render dashboard
3. Deploy automatically on git push

**Cost**: Free tier available, $7/month for starter (India traffic routes via Singapore)

---

### Option D: Fly.io

**Pros**: Global edge deployment, free allowances, low latency

**Setup**:

```bash
# 1. Install flyctl
curl -L https://fly.io/install.sh | sh

# 2. Login
fly auth login

# 3. Launch app
fly launch --dockerfile apps/api/Dockerfile

# 4. Set secrets
fly secrets set NODE_ENV=production
fly secrets set DATABASE_URL=<postgres-url>
fly secrets set JWT_ACCESS_SECRET=<secret>

# 5. Deploy
fly deploy

# 6. Scale to multiple regions
fly scale count 2 --region sin,bom
```

**Cost**: ~$5-15/month (free tier covers basic usage)

---

## 5. Database Migrations in Production

### Safe Migration Strategy

```bash
# 1. Backup production database
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# 2. Test migration on staging
docker compose exec api npm run db:migrate

# 3. Run migration on production (zero-downtime pattern)
# Option A: ECS exec
aws ecs execute-command \
  --cluster extroly-prod \
  --task <task-id> \
  --container extroly-api \
  --interactive \
  --command "npm run db:migrate"

# Option B: Railway CLI
railway run npm run db:migrate

# Option C: Render shell
# Use Render dashboard > Shell > npm run db:migrate
```

---

## 6. Monitoring & Health Checks

### Health Endpoint

```typescript
// Already implemented in apps/api/src/main.ts
GET /health
{
  "status": "ok",
  "timestamp": "2025-01-27T10:30:00.000Z",
  "uptime": 3600
}
```

### Recommended Monitoring

- **Uptime**: UptimeRobot (free, 5-min checks)
- **Logs**: CloudWatch (AWS), Railway logs, Render logs
- **Errors**: Sentry (10K events/month free)
- **Performance**: New Relic, Datadog (consider post-launch)

---

## 7. Security Checklist

Before deploying to production:

- [ ] Rotate all JWT secrets (64+ character random strings)
- [ ] Rotate R2 credentials (see R2_CREDENTIAL_ROTATION_GUIDE.md)
- [ ] Enable HTTPS only (ALB/Railway/Render handle this automatically)
- [ ] Set `NODE_ENV=production`
- [ ] Configure CORS_ORIGINS with your mobile app domains
- [ ] Enable rate limiting (already configured in API)
- [ ] Set up database backups (RDS auto-backups, Railway daily snapshots)
- [ ] Configure log retention (30 days minimum)
- [ ] Set up alerts for 5xx errors and high latency

---

## 8. Troubleshooting

### Container won't start

```bash
# Check logs
docker logs <container-id>

# Common issues:
# - Missing DATABASE_URL: Check .env file
# - PostgreSQL connection refused: Ensure postgres container is healthy
# - PostGIS extension missing: Use postgis/postgis image, not plain postgres
```

### Database migrations fail

```bash
# Ensure PostGIS extension
docker compose exec postgres psql -U extroly -d extroly_docker -c "CREATE EXTENSION IF NOT EXISTS postgis;"

# Manual migration rollback
docker compose exec api npm run db:migrate -- --rollback
```

### Socket.IO not connecting

```bash
# Ensure Redis is running
docker compose exec redis redis-cli ping
# Should return: PONG

# Check Redis URL in API logs
docker compose logs api | grep REDIS
```

---

## Next Steps

After completing Action #4:

1. **Action #5**: Testing Infrastructure
   - Setup Jest coverage reports
   - E2E test automation
   - Load testing with k6

2. **Action #6**: Polish & Launch Prep
   - Performance monitoring
   - Error tracking (Sentry)
   - User analytics (PostHog)

3. **Production Deployment** (pre-launch):
   - Choose hosting provider (AWS ECS recommended for India)
   - Set up staging environment
   - Configure CI/CD auto-deploy
   - Run load tests (target: 1000 concurrent users)

---

**Questions or issues?** Check existing containers: `docker ps -a`, logs: `docker compose logs -f`, or rebuild: `docker compose up -d --build`
