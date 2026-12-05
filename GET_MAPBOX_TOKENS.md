# Get Mapbox Tokens for EXTROLY

## 🗺️ Why You Need Mapbox Tokens

EXTROLY uses Mapbox for the interactive Pune map with:
- Real street maps and 3D buildings
- Activity pins with clustering
- Smooth zoom and pan
- Snapchat-style visual experience

## 📝 Get Your Free Mapbox Tokens (5 minutes)

### Step 1: Create Mapbox Account

1. Go to: **https://account.mapbox.com/auth/signup/**
2. Sign up with email or GitHub
3. Confirm your email

### Step 2: Get Public Token

1. After login, you'll see your **default public token**
2. It starts with `pk.` (e.g., `pk.eyJ1Ijoi...`)
3. Copy this token

**Or create a new one:**
1. Go to: **https://account.mapbox.com/access-tokens/**
2. Click "Create a token"
3. Name: "EXTROLY Public Token"
4. Scopes: Keep default (all public scopes checked)
5. Click "Create token"
6. Copy the token (starts with `pk.`)

### Step 3: Get Secret Downloads Token

1. Go to: **https://account.mapbox.com/access-tokens/**
2. Click "Create a token"
3. Name: "EXTROLY Downloads Token"
4. **Important:** Check "DOWNLOADS:READ" scope
5. Click "Create token"
6. Copy the token (starts with `sk.`)
7. **Save it now!** You can't see it again.

## 🔑 Add Tokens to EXTROLY

### Option 1: Edit .env File Manually

```bash
cd apps/mobile
notepad .env
```

Replace the placeholder tokens:

```env
# Replace this:
EXPO_PUBLIC_MAPBOX_TOKEN=pk.your_mapbox_public_token_here

# With your actual token:
EXPO_PUBLIC_MAPBOX_TOKEN=pk.eyJ1IjoiZXh0cm9seSIsImEiOiJjbHh4eHh4In0.xxxxx

# Replace this:
MAPBOX_DOWNLOADS_TOKEN=sk.your_mapbox_secret_downloads_token_here

# With your actual token:
MAPBOX_DOWNLOADS_TOKEN=sk.eyJ1IjoiZXh0cm9seSIsImEiOiJjbHl5eXl5In0.yyyyy
```

Save and close.

### Option 2: Use PowerShell Script

```powershell
cd apps/mobile

# Set public token (replace with your actual token)
(Get-Content .env) -replace 'EXPO_PUBLIC_MAPBOX_TOKEN=.*', 'EXPO_PUBLIC_MAPBOX_TOKEN=pk.YOUR_TOKEN_HERE' | Set-Content .env

# Set downloads token (replace with your actual token)
(Get-Content .env) -replace 'MAPBOX_DOWNLOADS_TOKEN=.*', 'MAPBOX_DOWNLOADS_TOKEN=sk.YOUR_TOKEN_HERE' | Set-Content .env
```

## ✅ Verify Tokens

```bash
cd apps/mobile
cat .env | grep MAPBOX
```

You should see:
```
EXPO_PUBLIC_MAPBOX_TOKEN=pk.eyJ... (your actual token)
MAPBOX_DOWNLOADS_TOKEN=sk.eyJ... (your actual token)
```

## 🚀 Now Build the Development Client

```bash
cd apps/mobile
.\build-dev-client.ps1
```

Or directly:
```bash
npx expo run:android
```

## 💰 Mapbox Free Tier

Mapbox is **FREE** for development and small apps:
- ✅ **50,000 free map loads per month**
- ✅ Unlimited map views after initial load
- ✅ No credit card required for free tier
- ✅ Perfect for EXTROLY MVP in Pune

For reference:
- 1 user opening map 10 times/day = 300 loads/month
- 50,000 loads = ~165 active daily users
- More than enough for MVP launch!

## 🔒 Security Note

**Public Token (`pk.`):**
- ✅ Safe to include in client app
- ✅ Can be in version control
- ✅ Restricted to your app domain (after setup)

**Secret Downloads Token (`sk.`):**
- ⚠️ Used ONLY during build time
- ⚠️ Never included in client bundle
- ⚠️ Should be in .env (which is .gitignored)
- ⚠️ Not exposed to users

Both tokens are already gitignored in EXTROLY.

## 🛠️ Token Scopes Needed

### Public Token (pk.)
- ✅ styles:tiles
- ✅ styles:read
- ✅ fonts:read
- ✅ datasets:read

### Downloads Token (sk.)
- ✅ **DOWNLOADS:READ** (most important!)

## 📱 Test Your Tokens

After adding tokens, verify they work:

```bash
# Test public token
curl "https://api.mapbox.com/styles/v1/mapbox/streets-v12?access_token=YOUR_PUBLIC_TOKEN"

# Should return JSON (not error)
```

## ❓ Troubleshooting

### "Invalid token" error during build

**Solution:**
- Ensure downloads token has `DOWNLOADS:READ` scope
- Recreate the token if needed
- Check for extra spaces in .env file

### "Failed to download Mapbox SDK"

**Solution:**
```bash
cd apps/mobile/android
./gradlew clean
cd ..
npx expo run:android
```

### "Map tiles not loading" in app

**Solution:**
- Check public token is correct
- Verify token hasn't expired
- Check internet connection on device

## 🔗 Useful Links

- **Mapbox Account**: https://account.mapbox.com/
- **Access Tokens**: https://account.mapbox.com/access-tokens/
- **Pricing**: https://www.mapbox.com/pricing/
- **Documentation**: https://docs.mapbox.com/

## ✅ Checklist

- [ ] Created Mapbox account
- [ ] Got public token (pk.)
- [ ] Got secret downloads token (sk.)
- [ ] Added both tokens to apps/mobile/.env
- [ ] Verified tokens in .env file
- [ ] Ready to build development client!

---

**Next:** Run `.\build-dev-client.ps1` to build EXTROLY with Mapbox! 🗺️
