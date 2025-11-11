#!/bin/bash
# Database Schema Switcher for Gathio
# Usage: ./scripts/switch-db.sh [mongodb|postgresql|sqlite]

set -e

DB_TYPE=$1
PRISMA_DIR="prisma"
SCHEMA_FILE="$PRISMA_DIR/schema.prisma"

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

if [ -z "$DB_TYPE" ]; then
  echo -e "${RED}Error: Database type not specified${NC}"
  echo "Usage: ./scripts/switch-db.sh [mongodb|postgresql|sqlite]"
  echo ""
  echo "Available databases:"
  echo "  - mongodb     (NoSQL, current legacy database)"
  echo "  - postgresql  (SQL, recommended for production)"
  echo "  - sqlite      (SQL, good for development/testing)"
  exit 1
fi

TEMPLATE_FILE="$PRISMA_DIR/prisma.$DB_TYPE.schema"

if [ ! -f "$TEMPLATE_FILE" ]; then
  echo -e "${RED}Error: Schema template not found: $TEMPLATE_FILE${NC}"
  echo ""
  echo "Available schema templates:"
  ls -1 $PRISMA_DIR/prisma.*.schema 2>/dev/null || echo "  (none found)"
  exit 1
fi

echo -e "${YELLOW}Switching to $DB_TYPE database...${NC}"

# Backup current schema if it exists
if [ -f "$SCHEMA_FILE" ]; then
  BACKUP_FILE="$SCHEMA_FILE.backup.$(date +%Y%m%d_%H%M%S)"
  echo "Backing up current schema to: $BACKUP_FILE"
  cp "$SCHEMA_FILE" "$BACKUP_FILE"
fi

# Copy the template
echo "Copying schema template: $TEMPLATE_FILE -> $SCHEMA_FILE"
cp "$TEMPLATE_FILE" "$SCHEMA_FILE"

echo -e "${GREEN}✓ Schema switched to $DB_TYPE${NC}"
echo ""
echo "Next steps:"
echo "  1. Update your DATABASE_URL in .env file"

case $DB_TYPE in
  mongodb)
    echo "     Example: DATABASE_URL=\"mongodb://localhost:27017/gathio\""
    ;;
  postgresql)
    echo "     Example: DATABASE_URL=\"postgresql://user:password@localhost:5432/gathio\""
    echo "  2. Run migrations: pnpm prisma migrate dev"
    ;;
  sqlite)
    echo "     Example: DATABASE_URL=\"file:./dev.db\""
    echo "  2. Run migrations: pnpm prisma migrate dev"
    ;;
esac

echo "  3. Generate Prisma client: pnpm prisma generate"
echo ""
echo -e "${YELLOW}Important: Your adapter layer will work with any database!${NC}"
