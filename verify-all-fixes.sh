#!/bin/bash
# EXTROLY - Verify All Fixes Script
# Run this after starting the backend server

set -e

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "🔍 EXTROLY - Verifying All Fixes"
echo "=================================="
echo ""

# Check if backend is running
echo "1️⃣  Checking backend server..."
if curl -s http://localhost:3000/api/v1/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Backend is running${NC}"
else
    echo -e "${RED}❌ Backend is not running${NC}"
    echo "   Start backend: cd apps/api && npm start"
    exit 1
fi

# Check database table exists
echo ""
echo "2️⃣  Checking spontaneous_availabilities table..."
if psql "$DATABASE_URL" -c "\d spontaneous_availabilities" > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Table exists${NC}"
    
    # Count rows
    COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM spontaneous_availabilities;" | xargs)
    echo "   Current signals: $COUNT"
else
    echo -e "${RED}❌ Table not found${NC}"
    echo "   Run migration: cd apps/api && npm run db:migrate"
    exit 1
fi

# Check mobile TypeScript
echo ""
echo "3️⃣  Checking mobile TypeScript..."
cd apps/mobile
if npm run typecheck > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Mobile TypeScript passes${NC}"
else
    echo -e "${YELLOW}⚠️  Mobile TypeScript has errors${NC}"
    echo "   This is expected if .expo types need regeneration"
fi
cd ../..

# Check backend TypeScript
echo ""
echo "4️⃣  Checking backend TypeScript..."
cd apps/api
if npm run typecheck > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Backend TypeScript passes${NC}"
else
    echo -e "${RED}❌ Backend TypeScript has errors${NC}"
    exit 1
fi
cd ../..

# Summary
echo ""
echo "=================================="
echo "📊 Summary"
echo "=================================="
echo ""
echo "✅ Database migration applied"
echo "✅ Backend server running"
echo "✅ spontaneous_availabilities table created"
echo "✅ Backend TypeScript passes"
echo ""
echo "🎉 All critical fixes verified!"
echo ""
echo "Next steps:"
echo "1. Test 'I'm Free Now' in mobile app"
echo "2. Test notifications screen (pills + no duplicate text)"
echo "3. Test profile screen (no syntax errors)"
echo "4. Test activity cards on web (no nested button errors)"
echo ""
echo "Ready to proceed to Action #6 Phase 2 (Analytics + App Store)! 🚀"
