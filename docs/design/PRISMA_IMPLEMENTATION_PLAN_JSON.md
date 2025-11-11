# Prisma Implementation Plan

**Version:** 2.0  
**Date:** November 10, 2025  
**Approach:** Drop-in replacement with JSON support

---

## Phase 1: Setup (Day 1)

### 1.1 Install Dependencies

**Note:** All database drivers are installed for Docker deployment flexibility. Users can switch databases via environment variable without rebuilding.

```bash
pnpm add @prisma/client
pnpm add -D prisma

# Install all database drivers (packaged in Docker)
pnpm add pg mysql2 better-sqlite3
```

### 1.2 Initialize Prisma

```bash
npx prisma init --datasource-provider postgresql
```

Creates:
- `prisma/schema.prisma`
- `.env` file

### 1.3 Create Schema

Copy schema from `PRISMA_MIGRATION_JSON_SUPPORT.md` into `prisma/schema.prisma`

### 1.4 Set Environment Variables

```bash
# .env
DATABASE_PROVIDER="postgresql"
DATABASE_URL="postgresql://user:password@localhost:5432/gathio"
```

### 1.5 Generate Migration

```bash
# For SQL databases
npx prisma migrate dev --name initial_schema

# For MongoDB (no migrations needed)
npx prisma db push
```

### 1.6 Generate Client

```bash
npx prisma generate
```

---

## Phase 2: Core Implementation (Day 2-3)

### 2.1 Create Database Client

**File:** `src/lib/database/client.ts`

Requirements:
- Export `getPrismaClient()` function
- Export `connectDatabase()` function  
- Export `disconnectDatabase()` function
- Singleton pattern
- Error handling

### 2.2 Create Type Definitions

**File:** `src/lib/database/types.ts`

Copy interfaces from design doc:
- `Attendee`
- `Comment`
- `Reply`
- `Follower`
- `ActivityPubMessage`
- `Subscriber`

### 2.3 Create JSON Helpers

**File:** `src/lib/database/helpers.ts`

Implement:
- `parseAttendees(json: Json): Attendee[]`
- `addAttendee(attendees: Attendee[], newAttendee: Attendee): Attendee[]`
- `removeAttendee(attendees: Attendee[], removalPassword: string): Attendee[]`
- `findAttendeeByPassword(events: Event[], password: string): { event: Event; attendee: Attendee } | null`
- Similar for comments, followers, messages

---

## Phase 3: Update Application Code (Day 3-5)

### 3.1 Update Startup

**File:** `src/start.ts`

Replace:
```typescript
import mongoose from "mongoose";
mongoose.connect(config.database.mongodb_url);
```

With:
```typescript
import { connectDatabase } from "./lib/database/client.js";
await connectDatabase();
```

### 3.2 Update Event Routes

**File:** `src/routes/event.ts`

For each Mongoose operation:

**Create:**
```typescript
// OLD: new Event(data).save()
// NEW: prisma.event.create({ data })
```

**Find:**
```typescript
// OLD: Event.findOne({ id })
// NEW: prisma.event.findUnique({ where: { id } })
```

**Update:**
```typescript
// OLD: event.attendees.push(newAttendee); event.save()
// NEW: 
const attendees = event.attendees as Attendee[];
prisma.event.update({
  where: { id: event.id },
  data: { attendees: [...attendees, newAttendee] }
})
```

**Delete:**
```typescript
// OLD: Event.remove({ _id: id })
// NEW: prisma.event.delete({ where: { id } })
```

### 3.3 Update Other Route Files

Apply same patterns to:
- `src/routes/group.ts`
- `src/routes/frontend.ts`
- `src/routes/activitypub.ts`
- `src/routes/magicLink.ts`
- `src/activitypub.js`
- `src/routes.js`

### 3.4 Remove Mongoose Imports

Search and replace:
```typescript
// Remove
import Event from "./models/Event.js";
import EventGroup from "./models/EventGroup.js";

// Add
import { getPrismaClient } from "./lib/database/client.js";
const prisma = getPrismaClient();
```

---

## Phase 4: Migration Script (Day 5)

### 4.1 Create Migration Script

**File:** `scripts/migrate-from-mongodb.ts`

Structure:
1. Connect to MongoDB (mongoose)
2. Connect to target DB (prisma)
3. Migrate EventGroups (no dependencies)
4. Migrate Events
5. Link Events → EventGroups (resolve foreign keys)
6. Migrate MagicLinks
7. Migrate Logs
8. Verify counts
9. Report results

### 4.2 Foreign Key Resolution

When migrating events with eventGroup references:
1. Get MongoDB eventGroup ObjectId
2. Find corresponding EventGroup in Prisma by `id` field
3. Use Prisma EventGroup's `dbId` for foreign key

### 4.3 Test Migration

```bash
# Test with test database first
export MONGODB_URL="mongodb://localhost/gathio_test"
export DATABASE_URL="postgresql://localhost/gathio_test"
pnpm tsx scripts/migrate-from-mongodb.ts
```

---

## Phase 5: Testing (Day 6-7)

### 5.1 Unit Tests

Test JSON helpers:
- Empty arrays
- Adding items
- Removing items
- Finding items

### 5.2 Integration Tests

Test each route:
- Create event
- Update event
- Add attendee
- Remove attendee
- Add comment
- List public events
- Event group operations

### 5.3 Database Provider Tests

Run tests against each database:
```bash
# Test PostgreSQL
DATABASE_PROVIDER=postgresql pnpm test

# Test MySQL
DATABASE_PROVIDER=mysql pnpm test

# Test SQLite
DATABASE_PROVIDER=sqlite pnpm test
```

### 5.4 ActivityPub Tests

Verify federation still works:
- Follow event from Mastodon
- Comment from Fediverse
- RSVP via ActivityPub
- Event updates broadcast correctly

---

## Phase 6: Deployment (Day 8)

### 6.1 Update Configuration

Update `config.example.toml`:
```toml
[database]
provider = "postgresql"
url = "postgresql://user:password@localhost:5432/gathio"
```

### 6.2 Update Docker Configuration

Docker image includes all database drivers. Update `docker-compose.yml` examples:
- PostgreSQL service (production)
- SQLite configuration (simplest for home users)
- MongoDB service (backward compatible)

### 6.3 Update Documentation

Update:
- README.md - installation instructions
- Installation docs - database setup
- Configuration docs - new database options

### 6.4 Create Release

Tag release with migration instructions:
1. Backup MongoDB
2. Run migration script (if switching databases)
3. Update config
4. Restart

---

## Phase 7: Cleanup (Day 9)

### 7.1 Remove Mongoose

```bash
pnpm remove mongoose
```

### 7.2 Delete Old Models

```bash
rm -rf src/models/
```

### 7.3 Update package.json

Remove mongoose from dependencies

### 7.4 Final Testing

Run full test suite one more time

---

## File Checklist

### New Files
- [ ] `prisma/schema.prisma`
- [ ] `src/lib/database/client.ts`
- [ ] `src/lib/database/types.ts`
- [ ] `src/lib/database/helpers.ts`
- [ ] `scripts/migrate-from-mongodb.ts`

### Modified Files
- [ ] `src/start.ts`
- [ ] `src/routes/event.ts`
- [ ] `src/routes/group.ts`
- [ ] `src/routes/frontend.ts`
- [ ] `src/routes/activitypub.ts`
- [ ] `src/routes/magicLink.ts`
- [ ] `src/routes/static.ts`
- [ ] `src/activitypub.js`
- [ ] `src/routes.js`
- [ ] `src/helpers.ts`
- [ ] `package.json`
- [ ] `docker-compose.yml`
- [ ] `config/config.example.toml`

### Deleted Files
- [ ] `src/models/Event.ts`
- [ ] `src/models/EventGroup.ts`
- [ ] `src/models/MagicLink.ts`
- [ ] `src/models/Log.ts`

---

## Common Patterns

### Array Operations in JSON

**Add item:**
```typescript
const current = event.attendees as Attendee[];
await prisma.event.update({
  where: { id },
  data: { attendees: [...current, newItem] }
});
```

**Remove item:**
```typescript
const current = event.attendees as Attendee[];
await prisma.event.update({
  where: { id },
  data: { attendees: current.filter(a => a.id !== removeId) }
});
```

**Update item:**
```typescript
const current = event.attendees as Attendee[];
await prisma.event.update({
  where: { id },
  data: {
    attendees: current.map(a => 
      a.id === updateId ? { ...a, ...updates } : a
    )
  }
});
```

### Finding Across Events

```typescript
// Old: Search embedded documents
const event = await Event.findOne({ "attendees.removalPassword": password });

// New: Load events and search JSON
const events = await prisma.event.findMany();
for (const event of events) {
  const attendees = event.attendees as Attendee[];
  const attendee = attendees.find(a => a.removalPassword === password);
  if (attendee) return { event, attendee };
}
```

Note: For frequently searched fields, consider adding to separate table or using database JSON query features.

---

## Validation Checklist

Before deploying:
- [ ] All tests pass
- [ ] Migration script tested with real data
- [ ] Backup procedures documented
- [ ] Rollback plan documented
- [ ] Performance acceptable
- [ ] ActivityPub federation works
- [ ] All database providers tested
- [ ] Documentation updated

---

## Troubleshooting

**Issue: JSON parsing errors**
- Always cast: `event.attendees as Attendee[]`
- Check for null: `(event.attendees as Attendee[]) || []`

**Issue: Foreign key errors during migration**
- Migrate EventGroups before Events
- Use `dbId` not `id` for foreign keys

**Issue: Slow queries on JSON**
- Consider extracting frequently-queried fields
- Use database JSON query features if needed

**Issue: Type errors**
- Run `npx prisma generate` after schema changes
- Restart TypeScript server in IDE

---

**Estimated Timeline:** 7-9 days  
**Complexity:** Medium  
**Risk Level:** Low (backward compatible)
