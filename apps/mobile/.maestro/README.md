# EXTROLY Mobile E2E Tests

End-to-end tests for the EXTROLY mobile app using [Maestro](https://maestro.mobile.dev).

## Prerequisites

### Install Maestro

**macOS/Linux**:
```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
```

**Windows**:
```bash
# Install via PowerShell (requires admin)
iwr -useb https://get.maestro.mobile.dev | iex
```

**Verify installation**:
```bash
maestro --version
# Should show: maestro X.Y.Z
```

---

## Test Flows

| Flow | File | Description | Duration |
|------|------|-------------|----------|
| **Authentication** | `auth-flow.yaml` | Sign up → OTP → Profile creation | ~2 min |
| **Create Activity** | `create-activity-flow.yaml` | Create → Fill form → Publish | ~3 min |
| **Join Activity** | `join-activity-flow.yaml` | Browse → Detail → Join | ~1 min |
| **Safety Features** | `safety-flow.yaml` | Block, Report, Safety Center | ~2 min |
| **Discovery** | `discover-flow.yaml` | Map view → Filters → Share | ~2 min |

**Total test time**: ~10 minutes (all flows)

---

## Running Tests

### Local Development (iOS Simulator / Android Emulator)

```bash
# 1. Start mobile app in development mode
cd apps/mobile
npx expo start --dev-client

# 2. Open iOS Simulator or Android Emulator
npx expo run:ios   # iOS
# OR
npx expo run:android  # Android

# 3. Run all tests
maestro test .maestro/

# 4. Run specific test
maestro test .maestro/auth-flow.yaml

# 5. Run with video recording
maestro test --record .maestro/auth-flow.yaml
```

---

### Test on Real Device

```bash
# iOS (requires Xcode + provisioning profile)
maestro test --device <device-id> .maestro/auth-flow.yaml

# Android (requires USB debugging enabled)
maestro test --device <device-id> .maestro/auth-flow.yaml

# List connected devices
maestro test --list-devices
```

---

### Maestro Cloud (CI/CD)

**Run tests on real devices in the cloud**:

```bash
# 1. Sign up at maestro.mobile.dev

# 2. Upload app build
maestro cloud upload \
  --app-file android/app/build/outputs/apk/release/app-release.apk \
  --flows .maestro/

# 3. View results at maestro.mobile.dev
```

---

## Test Flow Details

### 1. Authentication Flow (`auth-flow.yaml`)

**Purpose**: Verify user can sign up and complete onboarding

**Steps**:
1. Launch app → Get Started
2. Enter email
3. Receive OTP (test mode: any 6-digit code works)
4. Verify OTP
5. Welcome screen
6. Complete profile:
   - Name
   - Bio (optional)
   - Interests (3 selected)
   - Neighborhood
7. Land on Home screen

**Success Criteria**:
- All screens render
- Form validation works
- Profile created successfully
- Home tab shows activities

---

### 2. Create Activity Flow (`create-activity-flow.yaml`)

**Purpose**: Verify host can create and publish an activity

**Steps**:
1. Navigate to Create tab
2. Fill activity form:
   - Title: "Morning Hike at Sinhagad Fort"
   - Description
   - Category: Outdoor & Adventure
   - Date/Time: Tomorrow 10 AM
   - Duration: 3 hours
   - Location: Sinhagad Fort
   - Group size: 15
   - Price: Free
   - Guidelines
3. Review & Publish
4. View published activity

**Success Criteria**:
- Form validation works
- Activity published
- Detail screen shows correct data
- Edit button visible (host owns activity)

---

### 3. Join Activity Flow (`join-activity-flow.yaml`)

**Purpose**: Verify user can join an activity

**Steps**:
1. Navigate to Explore
2. Browse activities
3. Tap activity card
4. View detail
5. Join activity
6. (If paid) Complete payment
7. Verify "Joined" status

**Success Criteria**:
- Can browse activities
- Detail screen loads
- Join button works
- Payment flow works (if paid)
- Joined status shows
- Chat button appears

---

### 4. Safety Features Flow (`safety-flow.yaml`)

**Purpose**: Verify safety features work correctly

**Steps**:
1. Navigate to Safety Center
2. View Meet Safely Guide
3. View Emergency Helplines
4. View Blocked Users list
5. Block a user (from activity detail)
6. Report an activity with reason

**Success Criteria**:
- Safety Center accessible
- Guides display correctly
- Helplines show (112, 100, 1091, 108)
- Block flow works
- Report flow works
- Confirmation messages show

---

### 5. Discovery Flow (`discover-flow.yaml`)

**Purpose**: Verify map and discovery features

**Steps**:
1. Navigate to Explore
2. Switch to Map view
3. Tap cluster marker
4. Tap activity marker
5. View activity preview
6. Open filters
7. Apply filters (This Weekend, Free, Hiking)
8. Switch back to List view
9. Share an activity

**Success Criteria**:
- Map renders with markers
- Clusters work
- Activity preview shows
- Filters apply correctly
- Share sheet opens

---

## CI/CD Integration

### GitHub Actions

```yaml
# .github/workflows/mobile-e2e.yml
name: Mobile E2E Tests

on:
  pull_request:
    paths:
      - 'apps/mobile/**'
  workflow_dispatch:

jobs:
  maestro-cloud:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      
      - name: Install dependencies
        run: |
          cd apps/mobile
          npm ci
      
      - name: Build Android APK
        run: |
          cd apps/mobile
          npx expo build:android --type apk --no-publish
      
      - name: Run Maestro Cloud tests
        uses: mobile-dev-inc/action-maestro-cloud@v1
        with:
          api-key: ${{ secrets.MAESTRO_CLOUD_API_KEY }}
          app-file: apps/mobile/build/app-release.apk
          flows: apps/mobile/.maestro/
      
      - name: Upload test results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: maestro-results
          path: maestro-results/
```

---

## Troubleshooting

### "App not found"

Ensure app is built and running:

```bash
cd apps/mobile
npx expo run:android  # Builds and launches
```

### "Element not found"

- Check if selector is correct (`id:`, `text:`, or visual selector)
- Add `waitForAnimationToEnd` before assertions
- Increase implicit wait time:

```yaml
- waitForAnimationToEnd
- waitUntil:
    visible: "Button Text"
    timeout: 5000  # 5 seconds
```

### "Slow test execution"

- Use `id:` selectors (fastest)
- Avoid `text:` selectors when possible
- Skip optional animations:

```yaml
- tapOn: "Button"
  skipAnimations: true
```

### "Test fails on CI but passes locally"

- Use stable selectors (`id:` not `text:`)
- Add explicit waits for async operations
- Seed test data before running tests

---

## Best Practices

1. **Use test accounts**: `maestro.test@extroly.com` (not real users)
2. **Idempotent tests**: Each test should work independently
3. **Clean state**: Reset app state before each test
4. **Explicit waits**: Don't rely on implicit timing
5. **Descriptive assertions**: Use clear element selectors
6. **Take screenshots**: Document test flows
7. **Mock external services**: OTP, payments, notifications
8. **Test on multiple devices**: iOS + Android, different screen sizes

---

## Mock Data Setup

### Test Mode Configuration

```typescript
// apps/mobile/src/config/test-mode.ts

export const IS_TEST_MODE = __DEV__ && process.env.EXPO_PUBLIC_TEST_MODE === 'true';

// Mock OTP in test mode
if (IS_TEST_MODE) {
  // Any 6-digit code works
  validateOTP = (otp: string) => otp.length === 6;
}

// Mock payment in test mode
if (IS_TEST_MODE) {
  handlePayment = async () => ({
    success: true,
    transactionId: 'test_txn_123',
  });
}
```

**Enable test mode**:

```bash
# .env.test
EXPO_PUBLIC_TEST_MODE=true
EXPO_PUBLIC_API_URL=http://localhost:3000
```

---

## Writing New Tests

### Template

```yaml
appId: com.extroly.app
---
# Test: [Feature Name]
# [Brief description]

- launchApp

# Step 1: [Description]
- assertVisible: "Screen Title"
- tapOn: "Button"

# Step 2: [Description]
- inputText: "Some text"
- tapOn: "Submit"

# Step 3: Verify result
- assertVisible: "Success message"
- takeScreenshot
```

### Common Commands

```yaml
# Navigation
- launchApp
- tapOn: "Button Text"
- tapOn:
    id: "button-id"
- scroll
- swipe:
    direction: "UP"
- back

# Assertions
- assertVisible: "Text"
- assertNotVisible: "Text"
- assertTrue: ${condition}

# Input
- inputText: "Text to type"
- tapOn:
    point: "50%,50%"  # Tap center

# Waiting
- waitForAnimationToEnd
- waitUntil:
    visible: "Element"
    timeout: 5000

# Utilities
- takeScreenshot
- evalScript: ${script}
```

---

## Next Steps

1. ✅ Install Maestro CLI
2. ✅ Read test flow docs
3. ⏭️ Build mobile app (`.apk` or `.ipa`)
4. ⏭️ Run auth flow: `maestro test .maestro/auth-flow.yaml`
5. ⏭️ Run all flows: `maestro test .maestro/`
6. ⏭️ Fix any failures
7. ⏭️ Integrate with GitHub Actions
8. ⏭️ Run on Maestro Cloud (optional)

---

For more details, see:
- [Maestro Documentation](https://maestro.mobile.dev/docs)
- [Maestro Cloud](https://cloud.mobile.dev)
- [Action #5 Proposal](../../../docs/operations/ACTION_5_PROPOSAL.md)
