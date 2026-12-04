#!/bin/bash
# Run spontaneous_availabilities migration
# Usage: ./run-spontaneous-migration.sh

set -e

echo "🗄️  Running spontaneous_availabilities migration..."
echo ""

# Check if psql is available
if ! command -v psql &> /dev/null; then
    echo "❌ psql command not found. Please install PostgreSQL client."
    exit 1
fi

# Get database URL from environment or use default
DATABASE_URL="${DATABASE_URL:-postgres://postgres:postgres@localhost:5432/extroly_dev}"

echo "Database: $DATABASE_URL"
echo ""

# Run the migration
psql "$DATABASE_URL" -f apps/api/src/infrastructure/database/migrations/010_spontaneous_availabilities.sql

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Migration completed successfully!"
    echo ""
    echo "Verifying table..."
    psql "$DATABASE_URL" -c "\d spontaneous_availabilities"
    echo ""
    echo "✅ spontaneous_availabilities table created!"
    echo ""
    echo "Next steps:"
    echo "1. Restart your backend server: cd apps/api && npm run start:dev"
    echo "2. Test the 'I'm Free Now' feature in the mobile app"
else
    echo ""
    echo "❌ Migration failed. Check the error message above."
    exit 1
fi
