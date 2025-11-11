#!/bin/bash
# Docker entrypoint script for database schema selection
# Reads DATABASE_PROVIDER from environment OR config.toml

set -e

PRISMA_DIR="prisma"
SCHEMA_FILE="$PRISMA_DIR/schema.prisma"
CONFIG_FILE="config/config.toml"

echo "🔧 Gathio Database Setup"
echo "========================"

# Check for DATABASE_PROVIDER env var, or read from config.toml
if [ -n "$DATABASE_PROVIDER" ]; then
  DB_PROVIDER="$DATABASE_PROVIDER"
  echo "Provider (from env): $DB_PROVIDER"
elif [ -f "$CONFIG_FILE" ]; then
  # Extract provider from config.toml using grep and sed
  DB_PROVIDER=$(grep -A 10 '^\[database\]' "$CONFIG_FILE" | grep '^provider' | sed 's/.*=\s*"\([^"]*\)".*/\1/' | tr -d ' ')
  if [ -z "$DB_PROVIDER" ]; then
    echo "⚠️  No provider in config.toml, defaulting to mongodb"
    DB_PROVIDER="mongodb"
  else
    echo "Provider (from config.toml): $DB_PROVIDER"
  fi
else
  echo "⚠️  No config.toml found, defaulting to mongodb"
  DB_PROVIDER="mongodb"
fi

TEMPLATE_FILE="$PRISMA_DIR/prisma.$DB_PROVIDER.schema"

if [ ! -f "$TEMPLATE_FILE" ]; then
  echo "❌ Error: Schema template not found: $TEMPLATE_FILE"
  echo "   Available schemas:"
  ls -1 $PRISMA_DIR/prisma.*.schema 2>/dev/null || echo "   (none found)"
  echo "   Defaulting to mongodb..."
  TEMPLATE_FILE="$PRISMA_DIR/prisma.mongodb.schema"
fi

if [ -f "$TEMPLATE_FILE" ]; then
  echo "✓ Copying schema: $TEMPLATE_FILE -> $SCHEMA_FILE"
  cp "$TEMPLATE_FILE" "$SCHEMA_FILE"
  
  # Set DATABASE_URL from config.toml if not already set in environment
  if [ -z "$DATABASE_URL" ] && [ -f "$CONFIG_FILE" ]; then
    CONFIG_URL=$(grep -A 10 '^\[database\]' "$CONFIG_FILE" | grep '^url' | sed 's/.*=\s*"\([^"]*\)".*/\1/' | tr -d ' ')
    if [ -n "$CONFIG_URL" ]; then
      export DATABASE_URL="$CONFIG_URL"
      echo "✓ Using DATABASE_URL from config.toml"
    fi
  fi
  
  echo "✓ Generating Prisma Client..."
  npx prisma generate
  
  # Run migrations for SQL databases
  if [ "$DB_PROVIDER" != "mongodb" ]; then
    echo "✓ Running database migrations..."
    npx prisma migrate deploy || echo "⚠️  Migration failed - database may need manual setup"
  fi
else
  echo "❌ No schema template found, cannot start!"
  exit 1
fi

echo "✓ Database setup complete!"
echo ""

# Execute the main application command
exec "$@"
