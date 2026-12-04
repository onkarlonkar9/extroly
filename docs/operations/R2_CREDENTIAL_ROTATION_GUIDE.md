# R2 Credential Rotation Guide

> **Priority:** 🔴 CRITICAL - Security Vulnerability  
> **Time Required:** 30 minutes  
> **Last Updated:** December 3, 2026

---

## ⚠️ Why This Is Urgent

Your Cloudflare R2 credentials were exposed in a previous terminal output. This means:

- ❌ Anyone with access to that output can upload/delete files in your bucket
- ❌ Potential data breach or media storage abuse
- ❌ Could result in unexpected R2 charges

**You must rotate these credentials immediately.**

---

## 🔐 Step-by-Step Rotation Process

### Step 1: Access Cloudflare Dashboard

1. Open your browser and go to: https://dash.cloudflare.com/
2. Log in with your Cloudflare account
3. Navigate to **R2** from the left sidebar
4. Click on **Manage R2 API Tokens**

---

### Step 2: Delete Old Compromised Token

1. Find the token with Access Key ID: `a1460838d5fabc9ae57ae15f77f654e0`
2. Click the **three dots (⋮)** next to the token
3. Select **Delete**
4. Confirm deletion

**✅ The old compromised token is now invalid**

---

### Step 3: Create New R2 API Token

1. Click **Create API Token** button
2. Configure the new token:

```
Token Name:          extroly-api-production-2026-12
Permissions:         ☑ Object Read & Write
TTL (Expiry):        Never (or 1 year if you prefer rotation)
Bucket Scope:        ☑ Apply to specific buckets only
  Selected Buckets:  ☑ extroly-dev-media
```

3. Click **Create API Token**

4. **⚠️ IMPORTANT:** Cloudflare will show you the credentials **ONLY ONCE**
   - Copy both values immediately:
     - Access Key ID (looks like: `a1b2c3d4...`)
     - Secret Access Key (looks like: `e5f6g7h8...`)

---

### Step 4: Update Your Local Environment

1. Open your local project: `c:\Users\onkar\extroly\apps\api\.env`

2. Update the R2 credentials:

```bash
# OLD (COMPROMISED - DELETE THESE LINES)
# R2_ACCESS_KEY_ID=a1460838d5fabc9ae57ae15f77f654e0
# R2_SECRET_ACCESS_KEY=e1a45f84900812448603382557bf1529ac59f25bf7a4ace61b3645a16496cf59

# NEW (PASTE YOUR NEW VALUES HERE)
R2_ACCOUNT_ID=b5391422e18cba2d5322c710e020b2c2
R2_BUCKET_NAME=extroly-dev-media
R2_ACCESS_KEY_ID=YOUR_NEW_ACCESS_KEY_ID_HERE
R2_SECRET_ACCESS_KEY=YOUR_NEW_SECRET_ACCESS_KEY_HERE
R2_PUBLIC_BASE_URL=https://pub-8dc638a3b4f9471a81bb30df6c663dd8.r2.dev
```

3. **Save the file**

---

### Step 5: Restart API Server

```bash
# Stop the current API server (Ctrl+C if running)

# Navigate to API directory
cd c:\Users\onkar\extroly\apps\api

# Start the server with new credentials
npm run start:dev
```

**Expected output:**
```
[Nest] INFO [NestApplication] Nest application successfully started
[Nest] INFO [DatabaseModule] PostgreSQL connected
[Nest] INFO [RedisModule] Redis connected
[Nest] INFO [MediaModule] R2 storage configured ✅
```

---

### Step 6: Test R2 Connection

#### Option A: Using Postman/Bruno

1. First, get an authentication token:

```bash
POST http://localhost:3000/api/v1/auth/login
Content-Type: application/json

{
  "email": "aarav.mehta@extroly.local",
  "password": "password123"
}
```

2. Copy the `accessToken` from response

3. Test media presign endpoint:

```bash
POST http://localhost:3000/api/v1/media/presign
Authorization: Bearer YOUR_ACCESS_TOKEN
Content-Type: application/json

{
  "fileName": "test-avatar.jpg",
  "fileType": "image/jpeg",
  "fileSize": 500000,
  "purpose": "AVATAR"
}
```

**Expected response (200 OK):**
```json
{
  "success": true,
  "data": {
    "assetId": "uuid-here",
    "uploadUrl": "https://extroly-dev-media.r2.cloudflarestorage.com/...",
    "expiresAt": "2026-12-03T12:30:00Z"
  }
}
```

#### Option B: Using cURL

```bash
# Get auth token
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aarav.mehta@extroly.local","password":"password123"}'

# Test presign (replace YOUR_TOKEN)
curl -X POST http://localhost:3000/api/v1/media/presign \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"fileName":"test.jpg","fileType":"image/jpeg","fileSize":500000,"purpose":"AVATAR"}'
```

---

### Step 7: Verify CORS Configuration

Since you're rotating credentials, verify R2 CORS is still configured:

1. Go to Cloudflare Dashboard → R2 → `extroly-dev-media` bucket
2. Click **Settings** tab
3. Scroll to **CORS Policy**
4. Ensure this configuration exists:

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:8081",
      "http://localhost:3000",
      "exp://192.168.*.*:8081"
    ],
    "AllowedMethods": [
      "GET",
      "PUT",
      "POST"
    ],
    "AllowedHeaders": [
      "*"
    ],
    "ExposeHeaders": [
      "ETag"
    ],
    "MaxAgeSeconds": 3600
  }
]
```

If missing, click **Add CORS Policy** and paste the above configuration.

---

## ✅ Verification Checklist

After completing all steps, verify:

- [ ] Old R2 token deleted from Cloudflare
- [ ] New token created with correct permissions
- [ ] `apps/api/.env` updated with new credentials
- [ ] API server restarted successfully
- [ ] Media presign endpoint returns 200 OK
- [ ] Upload URL contains new access key (not the old one)
- [ ] CORS policy configured correctly
- [ ] No errors in API server logs

---

## 🔒 Security Best Practices Going Forward

### 1. Never Commit `.env` Files

Your `.gitignore` should include:
```
.env
.env.local
.env.*.local
*.env
```

✅ Already configured in your project

### 2. Use `.env.example` for Documentation

Keep sensitive values as placeholders:
```bash
# ✅ GOOD - In .env.example
R2_ACCESS_KEY_ID=replace_with_r2_access_key_id

# ❌ BAD - Never put real values in .env.example
R2_ACCESS_KEY_ID=a1460838d5fabc9ae57ae15f77f654e0
```

### 3. Rotate Credentials Periodically

- Development: Every 3-6 months
- Production: Every 1-3 months or after any security incident

### 4. Use Environment-Specific Tokens

```
Development:   extroly-dev-media    (separate token)
Staging:       extroly-staging-media (separate token)
Production:    extroly-prod-media    (separate token)
```

Never use the same credentials across environments.

### 5. Limit Token Permissions

Only grant necessary permissions:
- ✅ Object Read & Write (for media uploads)
- ❌ Avoid Admin permissions (can delete buckets)

### 6. Monitor R2 Usage

Set up Cloudflare alerts for:
- Unusual storage growth
- High bandwidth usage
- Failed authentication attempts

---

## 🚨 If You Suspect a Breach

If you believe your R2 storage has been compromised:

1. **Immediately rotate credentials** (follow this guide)
2. **Review R2 access logs** (Cloudflare → R2 → Logs)
3. **Check for unauthorized files:**
   ```bash
   # List all files in bucket
   aws s3 ls s3://extroly-dev-media --recursive \
     --endpoint-url https://<account-id>.r2.cloudflarestorage.com
   ```
4. **Delete any suspicious files**
5. **Review billing** for unexpected charges
6. **Consider moving to new bucket** if severely compromised

---

## 📝 Credential Storage Best Practices

### For Local Development

**Option 1: Use `.env` file (current approach)**
```bash
# apps/api/.env
R2_ACCESS_KEY_ID=new_key_here
R2_SECRET_ACCESS_KEY=new_secret_here
```

**Option 2: Use system environment variables**
```powershell
# Windows PowerShell (persistent)
[System.Environment]::SetEnvironmentVariable('R2_ACCESS_KEY_ID', 'new_key_here', 'User')
[System.Environment]::SetEnvironmentVariable('R2_SECRET_ACCESS_KEY', 'new_secret_here', 'User')
```

### For Production

**Use secrets management:**
- AWS Secrets Manager
- HashiCorp Vault
- Render Environment Variables (encrypted)
- Docker secrets

**Never:**
- ❌ Hardcode in source code
- ❌ Commit to Git
- ❌ Share in Slack/Discord
- ❌ Include in screenshots
- ❌ Log in plain text

---

## 🆘 Troubleshooting

### Issue: "Invalid credentials" after rotation

**Check:**
1. Copied credentials correctly (no extra spaces)
2. API server restarted
3. New token has correct permissions
4. Token not expired

**Fix:**
```bash
# Verify credentials in .env
cat apps/api/.env | grep R2_

# Restart API
cd apps/api
npm run start:dev
```

### Issue: CORS errors after rotation

**Fix:**
R2 CORS is per-bucket, not per-token. If CORS was working before, it should still work.

Verify CORS in Cloudflare Dashboard (see Step 7).

### Issue: "Access Denied" on upload

**Check:**
- Token has "Object Write" permission
- Bucket name is correct (`extroly-dev-media`)
- Token is scoped to the correct bucket

**Fix:**
Delete token and create a new one with correct permissions.

---

## 📞 Need Help?

If you encounter issues:

1. **Check API logs:**
   ```bash
   cd apps/api
   npm run start:dev
   # Look for R2/MediaModule errors
   ```

2. **Verify token in Cloudflare:**
   - Dashboard → R2 → Manage R2 API Tokens
   - Ensure new token shows "Active" status

3. **Test with AWS CLI:**
   ```bash
   # Install AWS CLI
   # Configure with R2 credentials
   aws configure --profile r2

   # Test connection
   aws s3 ls --profile r2 \
     --endpoint-url https://b5391422e18cba2d5322c710e020b2c2.r2.cloudflarestorage.com
   ```

---

## ✅ Completion Confirmation

Once you've completed all steps, confirm by:

1. Successfully uploading a test avatar via API
2. No errors in API server logs
3. Old token deleted from Cloudflare
4. New credentials saved securely

**Update `docs/planning/PROGRESS_LOG.md`:**
```markdown
| Security | R2 Credential Rotation | COMPLETED | 2026-12-03 | apps/api/.env | Manual rotation | New token created, old token revoked, upload tested successfully | None | Action #2: Safety Features |
```

---

## 🎉 Success!

Your R2 credentials are now secured. The old compromised token is invalid, and your media storage is protected.

**Next Step:** Move to Action #2 (Complete Safety Features)

---

**Document Owner:** Security/DevOps  
**Review Frequency:** After any credential exposure  
**Related Docs:** `apps/api/.env.example`, `SECURITY_CHECKLIST.md`
