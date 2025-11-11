# Prisma Migration with JSON Support

**Version:** 2.0  
**Date:** November 10, 2025  
**Strategy:** Drop-in replacement using JSON columns

---

## Overview

Migrate Gathio from Mongoose to Prisma ORM while maintaining identical functionality. Use JSON columns to store nested data (attendees, comments, followers) since Prisma supports JSON on PostgreSQL, MySQL, SQLite, and MongoDB.

---

## Database Support

| Database | Status | Use Case |
|----------|--------|----------|
| PostgreSQL | ✅ Primary | Production (recommended) |
| MySQL | ✅ Supported | Production (alternative) |
| SQLite | ✅ Supported | Local development, small instances |
| MongoDB | ✅ Supported | Backward compatibility |

All databases support `Json` type natively.

---

## Schema Design

### Core Principle

Store flat fields as columns, nested arrays as JSON. This:
- Keeps migration simple (1:1 mapping from MongoDB)
- Works on all target databases
- Maintains MongoDB-like flexibility
- Requires minimal code changes

### Prisma Schema

```prisma
datasource db {
  provider = env("DATABASE_PROVIDER") // "postgresql" | "mysql" | "sqlite" | "mongodb"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Event {
  dbId         Int      @id @default(autoincrement())
  id           String   @unique
  type         String
  name         String
  location     String
  start        DateTime
  end          DateTime
  timezone     String   @default("Etc/UTC")
  description  String   @db.Text
  image        String?
  url          String?
  creatorEmail String?
  hostName     String?
  viewPassword String?
  editPassword String?
  editToken    String?
  
  usersCanAttend   Boolean @default(false)
  showUsersList    Boolean @default(false)
  usersCanComment  Boolean @default(false)
  showOnPublicList Boolean @default(false)
  firstLoad        Boolean @default(true)
  maxAttendees     Int?
  
  activityPubActor    String? @db.Text
  activityPubEvent    String? @db.Text
  publicKey           String? @db.Text
  privateKey          String? @db.Text
  
  // Nested data as JSON
  attendees           Json @default("[]")
  comments            Json @default("[]")
  followers           Json @default("[]")
  activityPubMessages Json @default("[]")
  
  eventGroupId Int?
  eventGroup   EventGroup? @relation(fields: [eventGroupId], references: [dbId], onDelete: SetNull)
  
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@index([id])
  @@index([showOnPublicList])
  @@index([end])
  @@map("events")
}

model EventGroup {
  dbId         Int      @id @default(autoincrement())
  id           String   @unique
  name         String
  description  String   @db.Text
  image        String?
  url          String?
  creatorEmail String?
  hostName     String?
  editToken    String?
  firstLoad    Boolean  @default(true)
  showOnPublicList Boolean @default(false)
  
  // Nested data as JSON
  subscribers Json @default("[]")
  
  events Event[]
  
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@index([id])
  @@map("event_groups")
}

model MagicLink {
  dbId             Int      @id @default(autoincrement())
  email            String
  token            String
  expiryTime       DateTime
  permittedActions Json     @default("[]")
  createdAt        DateTime @default(now())
  
  @@index([token])
  @@index([expiryTime])
  @@map("magic_links")
}

model Log {
  dbId      Int      @id @default(autoincrement())
  status    String
  process   String
  message   String   @db.Text
  timestamp DateTime
  
  @@index([timestamp])
  @@index([status])
  @@map("logs")
}
```

### TypeScript Types for JSON Fields

```typescript
// src/lib/database/types.ts

export interface Attendee {
  name: string;
  status?: string;
  email?: string;
  removalPassword?: string;
  id?: string;
  number?: number;
  visibility?: 'public' | 'private';
  created?: string;
  _id?: string;
}

export interface Reply {
  id: string;
  author: string;
  content: string;
  timestamp: string;
}

export interface Comment {
  id: string;
  author: string;
  content: string;
  timestamp: string;
  activityJson?: string;
  actorJson?: string;
  activityId?: string;
  actorId?: string;
  replies?: Reply[];
}

export interface Follower {
  followId?: string;
  actorId?: string;
  actorJson?: string;
  name?: string;
}

export interface ActivityPubMessage {
  id: string;
  content: string;
}

export interface Subscriber {
  email?: string;
}
```

---

## File Structure

```
prisma/
  schema.prisma           # Main schema file
  seed.ts                 # Optional seeding for development
  migrations/             # Generated migrations (SQL only)
    
src/
  lib/
    database/
      client.ts           # Prisma client singleton
      types.ts            # TypeScript types for JSON fields
      helpers.ts          # JSON array helper functions
      
scripts/
  migrate-from-mongodb.ts # One-time migration script
```

---

## Configuration

### Database URL Format

```bash
# PostgreSQL (recommended for production)
provider = "postgresql"
url = "postgresql://user:password@localhost:5432/gathio"

# MySQL
provider = "mysql"
url = "mysql://user:password@localhost:3306/gathio"

# SQLite (local development/small instances)
provider = "sqlite"
url = "file:./data/gathio.db"

# MongoDB (backward compatibility)
provider = "mongodb"
url = "mongodb://localhost:27017/gathio"
# OR use legacy: mongodb_url = "mongodb://localhost:27017/gathio"
```

**Note for Docker:** All database drivers (pg, mysql2, better-sqlite3) are included in the Docker image. Users only need to update their config.toml - no rebuild required.

### Config File Updates

```toml
# config/config.toml

[database]
provider = "postgresql"  # or "mysql", "sqlite", "mongodb"
url = "postgresql://user:password@localhost:5432/gathio"

# Legacy - still supported for backward compatibility
# mongodb_url = "mongodb://localhost:27017/gathio"
```

---

## Implementation Requirements

### 1. Prisma Client Setup

**File:** `src/lib/database/client.ts`

- Singleton pattern for Prisma client
- Connection management
- Graceful shutdown handling

### 2. JSON Helper Functions

**File:** `src/lib/database/helpers.ts`

Functions needed:
- `getAttendees(event)` - Parse JSON to typed array
- `addAttendee(event, attendee)` - Append to array
- `removeAttendee(event, removalPassword)` - Filter array
- `findAttendeeByRemovalPassword(password)` - Search across events
- Similar helpers for comments, followers, messages

### 3. Query Updates

Replace Mongoose queries with Prisma equivalents:

**Find operations:**
- `Event.findOne({ id })` → `prisma.event.findUnique({ where: { id } })`
- `Event.find({ showOnPublicList: true })` → `prisma.event.findMany({ where: { showOnPublicList: true } })`

**Create operations:**
- `new Event(data).save()` → `prisma.event.create({ data })`

**Update operations:**
- `event.attendees.push(newAttendee); event.save()` → `prisma.event.update({ where: { id }, data: { attendees: [...current, newAttendee] } })`

**Delete operations:**
- `Event.remove({ _id: id })` → `prisma.event.delete({ where: { dbId: id } })`

### 4. Files Requiring Updates

- `src/start.ts` - Database connection
- `src/routes/event.ts` - Event CRUD operations
- `src/routes/group.ts` - Group CRUD operations  
- `src/routes/frontend.ts` - Event listing queries
- `src/routes/activitypub.ts` - ActivityPub inbox processing
- `src/activitypub.js` - Federation logic
- `src/routes.js` - Scheduled cleanup job
- All files importing from `src/models/*`

---

## Migration from MongoDB

### For New Installations

1. Choose database provider (PostgreSQL recommended)
2. Set `DATABASE_PROVIDER` and `DATABASE_URL`
3. Run `npx prisma migrate deploy`
4. Start application

### For Existing MongoDB Deployments

**One-time migration script:** `scripts/migrate-from-mongodb.ts`

Steps:
1. Backup MongoDB database
2. Install Prisma and target database
3. Run migration script:
   ```bash
   # Set both database URLs
   export MONGODB_URL="mongodb://localhost:27017/gathio"
   export DATABASE_URL="postgresql://localhost:5432/gathio"
   
   # Run migration
   pnpm tsx scripts/migrate-from-mongodb.ts
   ```
4. Verify data integrity
5. Update config to use new database
6. Restart application
7. Remove MongoDB when confirmed working

**Migration script structure:**
- Connect to both MongoDB and target database
- For each collection (events, eventGroups, magicLinks, logs):
  - Fetch all documents
  - Convert ObjectId references to proper foreign keys
  - Insert into Prisma with JSON fields as-is
- Link events to event groups (foreign key resolution)
- Verify counts match
- Report any errors

**MongoDB → Prisma field mapping:**
- `_id` (ObjectId) → Auto-increment `dbId`
- Custom `id` field → `id` (unique)
- Embedded arrays → JSON columns (no conversion needed)
- ObjectId references → Integer foreign keys

---

## Testing Strategy

### Unit Tests

Test JSON helper functions with various inputs:
- Empty arrays
- Single items
- Multiple items
- Edge cases (undefined, null)

### Integration Tests

Test database operations:
- Create event with attendees
- Add/remove attendees
- Query events with filters
- Update nested data

### Database-Specific Tests

Run test suite against each provider:
```bash
DATABASE_PROVIDER=postgresql pnpm test
DATABASE_PROVIDER=mysql pnpm test
DATABASE_PROVIDER=sqlite pnpm test
```

### Migration Validation

After migrating from MongoDB:
- Compare record counts
- Spot-check critical events
- Verify ActivityPub federation still works
- Test RSVP functionality
- Confirm scheduled cleanup runs

---

## Deployment

### Docker Compose Example

**PostgreSQL (recommended for production):**
```yaml
# config.toml: provider = "postgresql", url = "postgresql://gathio:PASSWORD@postgres:5432/gathio"
services:
  gathio:
    image: gathio:latest
    volumes:
      - ./gathio-config:/app/config
    depends_on:
      postgres:
        condition: service_healthy
  
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: gathio
      POSTGRES_USER: gathio
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U gathio"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
```

**SQLite (simplest for home users):**
```yaml
# config.toml: provider = "sqlite", url = "file:/app/data/gathio.db"
services:
  gathio:
    image: gathio:latest
    volumes:
      - ./gathio-config:/app/config
      - ./gathio-data:/app/data
```

**MongoDB (backward compatible):**
```yaml
# config.toml: mongodb_url = "mongodb://mongo:27017/gathio"
services:
  gathio:
    image: gathio:latest
    volumes:
      - ./gathio-config:/app/config
    depends_on:
      - mongo
  
  mongo:
    image: mongo:latest
    volumes:
      - mongodb_data:/data/db

volumes:
  mongodb_data:
```

**Upgrade path when ready:**
1. Backup data: `mongodump --db gathio --out backup/`
2. Add PostgreSQL to docker-compose
3. Run migration script
4. Switch config
5. Restart

---

## Rollback Plan

If migration fails:
1. Stop application
2. Restore MongoDB from backup: `mongorestore backup/gathio/`
3. Revert config to MongoDB settings
4. Restart with Mongoose code (keep old version tagged)

---

## Dependencies

### New Dependencies
```json
{
  "dependencies": {
    "prisma": "^5.x",
    "@prisma/client": "^5.x"
  }
}
```

### Database Drivers (install based on choice)
```bash
# PostgreSQL
pnpm add pg

# MySQL
pnpm add mysql2

# SQLite
pnpm add better-sqlite3
```

### Remove After Migration Complete
```bash
pnpm remove mongoose
```

---

## Key Decisions

1. **JSON for nested data** - Simplifies migration, works on all databases
2. **Drop-in replacement** - No dual-write complexity
3. **Keep MongoDB support** - Don't force users to migrate
4. **One-time migration script** - For those who want to switch
5. **SQLite for simplicity** - Good option for small instances

---

## Success Criteria

- ✅ All existing features work identically
- ✅ ActivityPub federation unchanged
- ✅ MongoDB still supported (no forced migration)
- ✅ Migration script works reliably
- ✅ Tests pass on all database providers
- ✅ Documentation updated

---

## Non-Goals

- ❌ Normalized relational schema (use JSON instead)
- ❌ Gradual/phased migration (drop-in replacement)
- ❌ Breaking changes to existing MongoDB users
- ❌ Complex database abstraction layers
- ❌ Supporting old database versions

---

**Document Version:** 2.0  
**Status:** Ready for Implementation
