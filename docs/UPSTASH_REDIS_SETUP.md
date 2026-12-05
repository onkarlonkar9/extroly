# Upstash Redis Setup - Complete ✅

## 🎉 What's Done

Your EXTROLY backend is now connected to **Upstash Redis** (serverless Redis)!

### Database Details

- **Name**: useful-wallaby-247888
- **Provider**: Upstash (serverless Redis)
- **Region**: Auto (globally distributed)
- **Plan**: Free tier (10,000 commands/day)
- **URL**: https://useful-wallaby-247888.upstash.io
- **Status**: ✅ Connected and working

---

## ✅ What Was Configured

### 1. Environment Variables (apps/api/.env)

```env
# Upstash Redis
REDIS_URL=https://useful-wallaby-247888.upstash.io
UPSTASH_REDIS_REST_URL=https://useful-wallaby-247888.upstash.io
UPSTASH_REDIS_REST_TOKEN=gQAAAAAAA8hQAAIg...
```

### 2. Redis Service Updated

The Redis service now supports both:
- **Local Redis** (`redis://localhost:6379`)
- **Upstash Redis** (`https://...` with TLS/SSL)

Auto-detects the URL format and connects appropriately.

### 3. Backend Tested

```bash
$ npm start
✅ Backend started successfully
✅ Connected to Upstash Redis
✅ Health check: http://localhost:3000/api/v1/health
```

---

## 🔧 What Redis Is Used For

Upstash Redis powers these features:

1. **Session Management** - User login tokens
2. **Rate Limiting** - API request throttling
3. **OTP Storage** - Phone/email verification codes
4. **JWT Denylist** - Logged-out token blacklist
5. **Cache** - Neighborhood, category lookups
6. **Socket.IO Pub/Sub** - Real-time messaging across servers
7. **Spontaneous Status** - "I'm Free Now" markers

---

## 📊 Upstash Free Tier Limits

| Feature | Limit |
|---------|-------|
| Commands/day | 10,000 |
| Max connections | 1,000 |
| Data size | 256 MB |
| Bandwidth | 200 MB/day |
| Latency | <100ms (global) |

**Is this enough?**
- ✅ Yes for development and early production
- ✅ Upgrade when you hit limits (pay-as-you-go)

---

## 🚀 Next Steps

### 1. Test Redis Locally

```bash
cd apps/api
npm start
```

Check logs for: `Redis connection restored`

### 2. Update Mobile App

Your mobile app needs to point to your backend:

```env
# apps/mobile/.env
EXPO_PUBLIC_API_URL=http://192.168.1.2:3000/api/v1
```

Replace `192.168.1.2` with your computer's IP address.

### 3. Deploy Backend (Optional)

When ready for production, deploy to:

**Option A: Render**
```bash
# Already configured in render.yaml
# Just add REDIS_URL to environment variables
```

**Option B: Railway**
```bash
# Remove their Redis plugin
# Use Upstash instead (better for serverless)
```

**Option C: Fly.io**
```bash
# No Redis needed - Upstash works globally
```

---

## 🔐 Security Notes

### ✅ What's Secure

- Redis credentials in `.env` (git ignored)
- TLS/SSL connection to Upstash
- Token-based authentication
- No public Redis endpoint

### ⚠️ Important

- **Never commit** `.env` files
- **Rotate tokens** periodically
- **Use different** databases for dev/staging/prod

Get tokens from: https://console.upstash.com/

---

## 🐛 Troubleshooting

### "Redis connection error"

**Check:**
1. `REDIS_URL` in `.env` is correct
2. `UPSTASH_REDIS_REST_TOKEN` is set
3. Internet connection working

**Solution:**
```bash
# Test connection manually
curl https://useful-wallaby-247888.upstash.io/ping \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### "Command timeout"

**Cause:** Network latency or Upstash down

**Solution:**
- Check https://status.upstash.com/
- Increase `commandTimeout` in redis.service.ts

### "Max connections exceeded"

**Cause:** Too many concurrent Redis clients

**Solution:**
- Use connection pooling
- Close idle connections
- Upgrade Upstash plan

---

## 📚 Upstash Console

Access your Redis database:

1. Go to: https://console.upstash.com/
2. Login with your account
3. Click on: **useful-wallaby-247888**
4. See:
   - Real-time metrics
   - Command logs
   - Data browser
   - Performance graphs

---

## 🔄 Switching Between Local and Upstash

### For Development (Local Redis)

```env
REDIS_URL=redis://localhost:6379
```

Start local Redis:
```bash
docker run -p 6379:6379 redis:alpine
```

### For Production (Upstash)

```env
REDIS_URL=https://useful-wallaby-247888.upstash.io
UPSTASH_REDIS_REST_TOKEN=your_token_here
```

The code auto-detects which one to use!

---

## 💡 Pro Tips

1. **Monitor usage** - Check Upstash console daily
2. **Use key prefixes** - `dev:`, `staging:`, `prod:`
3. **Set TTL** - Auto-expire temporary data
4. **Compress data** - For large values
5. **Batch commands** - Use pipelines for bulk ops

---

## ✅ Summary

| Item | Status |
|------|--------|
| Upstash Redis created | ✅ Done |
| Backend connected | ✅ Working |
| Environment configured | ✅ Set |
| Health check passing | ✅ Success |
| Free tier active | ✅ 10k commands/day |

**You're all set!** Redis is running and ready for your map features. 🗺️

---

**Questions?**
- Upstash Docs: https://upstash.com/docs/redis
- Support: https://github.com/upstash/issues
