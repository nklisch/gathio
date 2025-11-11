# Prisma Multi-Database Support

Gathio supports multiple database backends through Prisma. All schemas use UUID-based IDs for maximum portability.

## Supported Databases

- **MongoDB** (`prisma.mongodb.schema`) - Legacy NoSQL database, currently used
- **PostgreSQL** (`prisma.postgresql.schema`) - Recommended for production
- **SQLite** (`prisma.sqlite.schema`) - Great for development and testing

## Schema File Naming

Schema templates use `prisma.*.schema` naming to avoid VSCode lint conflicts while staying descriptive. Only the active `schema.prisma` is used by Prisma CLI.

## Quick Start

### Local Development

#### 1. Switch Database

```bash
# Make the script executable (one time only)
chmod +x scripts/switch-db.sh

# Switch to your preferred database
./scripts/switch-db.sh mongodb
# or
./scripts/switch-db.sh postgresql
# or
./scripts/switch-db.sh sqlite
```

#### 2. Configure Database URL

Update your `.env` file with the appropriate connection string:

**MongoDB:**
```env
DATABASE_URL="mongodb://localhost:27017/gathio"
```

**PostgreSQL:**
```env
DATABASE_URL="postgresql://user:password@localhost:5432/gathio"
```

**SQLite:**
```env
DATABASE_URL="file:./dev.db"
```

#### 3. Generate Prisma Client

```bash
pnpm prisma generate
```

#### 4. Run Migrations (PostgreSQL/SQLite only)

```bash
pnpm prisma migrate dev
```

MongoDB doesn't require migrations - Prisma will create collections automatically.

### Docker Deployment

#### MongoDB (Default)

```bash
docker-compose up -d
```

#### PostgreSQL

```bash
docker-compose -f docker-compose.postgresql.yml up -d
```

#### SQLite

```bash
docker-compose -f docker-compose.sqlite.yml up -d
```

#### Custom Configuration

You can override the database provider via environment variable:

```yaml
# In your docker-compose.yml
services:
  gathio:
    environment:
      - DATABASE_PROVIDER=postgresql  # mongodb, postgresql, or sqlite
      - DATABASE_URL=postgresql://user:pass@host:5432/db
```

The Docker entrypoint script (`scripts/docker-entrypoint.sh`) automatically:
1. Selects the correct schema based on `DATABASE_PROVIDER`
2. Generates Prisma Client
3. Runs migrations (for SQL databases)
4. Starts the application

## Adding a New Database

Want to add support for MySQL, CockroachDB, or another database? Here's how:

### 1. Create Schema File

Create a new schema file: `prisma/prisma.<database>.schema`

**Important:** Use `prisma.*.schema` naming pattern

```prisma
// Example: MySQL - save as prisma.mysql.schema
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Event {
  id           String   @id @default(uuid())
  type         String
  name         String
  // ... copy fields from another schema
  
  eventGroupId String?
  eventGroup   EventGroup? @relation(fields: [eventGroupId], references: [id], onDelete: SetNull)
  
  @@index([id])
  @@map("events")
}

// ... other models
```

### 2. Create Docker Compose File (Optional)

```yaml
# docker-compose.mysql.yml
volumes:
    mysql_data:

services:
    gathio:
        environment:
            - DATABASE_PROVIDER=mysql
            - DATABASE_URL=mysql://user:pass@mysql:3306/gathio
    
    mysql:
        image: mysql:8
        environment:
            - MYSQL_DATABASE=gathio
            - MYSQL_USER=gathio
            - MYSQL_PASSWORD=gathio
        volumes:
            - mysql_data:/var/lib/mysql
```

### 3. Test It

```bash
# Local
./scripts/switch-db.sh mysql
pnpm prisma generate
pnpm test:unit

# Docker
docker-compose -f docker-compose.mysql.yml up -d
```

The scripts automatically detect all `prisma.*.schema` files!

## Key Design Principles

### UUID Primary Keys

All schemas use UUID-based primary keys (`@id @default(uuid())`), making data portable between databases. This means:

- ✅ No database-specific ID generation
- ✅ Can migrate data between databases easily
- ✅ Consistent ID format across all databases
- ✅ Works with distributed systems

### JSON Fields

PostgreSQL and MongoDB support native JSON. SQLite stores JSON as TEXT:

- **PostgreSQL/MongoDB**: `Json` type
- **SQLite**: `String` type (automatically parsed by adapter layer)

### Adapter Layer Compatibility

Your adapter layer (`src/lib/database/adapters/`) is **database-agnostic**:

- Same API works with all databases
- No code changes needed when switching databases
- Tests work identically across all databases

## Testing with Different Databases

Run your test suite against any database:

```bash
# Test with MongoDB
./scripts/switch-db.sh mongodb
pnpm prisma generate
pnpm test:unit

# Test with PostgreSQL
./scripts/switch-db.sh postgresql
pnpm prisma generate
pnpm prisma migrate dev
pnpm test:unit

# Test with SQLite
./scripts/switch-db.sh sqlite
pnpm prisma generate
pnpm prisma migrate dev
pnpm test:unit
```

## Migration Between Databases

To migrate from one database to another:

1. Export data from current database
2. Switch schema to new database
3. Run migrations (if needed)
4. Import data to new database

Example migration script could use:

```typescript
import { PrismaClient as OldDB } from '@prisma/client';
// Switch schema
import { PrismaClient as NewDB } from '@prisma/client';

// Copy data between databases
// UUIDs make this seamless!
```

## Current Active Database

Check which schema is currently active:

```bash
head -n 5 prisma/schema.prisma
```

Look for the `provider` field in the datasource.

## Troubleshooting

**Error: "Can't reach database server"**
- Make sure your database is running
- Check DATABASE_URL in .env matches your database type

**Error: "Migration required"**
- Run `pnpm prisma migrate dev` for PostgreSQL/SQLite
- MongoDB doesn't need migrations

**Schema conflicts**
- Only one schema.prisma should exist at a time
- Use the switch-db.sh script to safely switch between schemas
