# Database Adapter Layer - Implementation Summary

## Overview

I've created a **clean adapter layer** that provides a Mongoose-like interface over Prisma. This allows for minimal code changes during migration while maintaining strong typing and avoiding loose type casts.

## What Was Created

### Core Adapter Files

1. **`src/lib/database/adapters/BaseModel.ts`**
   - Abstract base class with common CRUD operations
   - Handles MongoDB-style query operators (`$gt`, `$lt`, `$lte`, `$gte`, `$ne`)
   - Strongly typed - no `any` casts needed in consuming code

2. **`src/lib/database/adapters/EventModel.ts`**
   - Event-specific model adapter
   - Mongoose-like `create()` with `save()` method
   - Special methods: `findWithSort()`, `findWithEventGroup()`
   - Automatic JSON field parsing (attendees, comments, followers, etc.)

3. **`src/lib/database/adapters/EventGroupModel.ts`**
   - EventGroup model adapter
   - Handles subscriber JSON array

4. **`src/lib/database/adapters/MagicLinkModel.ts`**
   - MagicLink model adapter
   - Handles permittedActions JSON array

5. **`src/lib/database/adapters/LogModel.ts`**
   - Log model adapter
   - Simple CRUD operations

6. **`src/lib/database/adapters/index.ts`**
   - Exports all models and types

### Helper Operations

7. **`src/lib/database/operations.ts`**
   - High-level helper functions for common operations
   - Functions like `addAttendeeToEvent`, `removeCommentFromEvent`, etc.
   - All strongly typed, no casts needed

### Main Entry Point

8. **`src/lib/database/index.ts`**
   - Main entry point for all database operations
   - Exports models, types, and helper functions

### Documentation

9. **`src/lib/database/README.md`**
   - Comprehensive documentation
   - Usage examples
   - Migration guide from Mongoose

10. **`src/examples/database-usage.ts`**
    - 10 complete usage examples
    - Demonstrates all common patterns

### Updated Files

11. **`src/lib/database/helpers.ts`**
    - Marked as deprecated
    - Re-exports from new location for backwards compatibility

12. **`src/helpers.ts`**
    - Updated to use new `LogModel` adapter

## Key Features

### ✅ Strongly Typed
- No `any`, `unknown`, or loose type casts
- Full TypeScript support with proper inference
- All return types are concrete document interfaces

### ✅ Mongoose-like API
```typescript
// Find
const event = await EventModel.findOne({ id: eventId });
const events = await EventModel.find({ showOnPublicList: true });

// Create
const newEvent = EventModel.create({ ...data });
await newEvent.save();

// Update
await EventModel.findOneAndUpdate({ id }, { name: 'New Name' });

// Delete
await EventModel.deleteOne({ id: eventId });
```

### ✅ MongoDB-Style Operators
```typescript
// Works with proper typing:
await EventModel.find({ end: { $lte: new Date() } });
await MagicLinkModel.find({ expiryTime: { $gt: new Date() } });
```

### ✅ Clean Separation
- Routes import from `./lib/database` only
- No direct Prisma usage in routes
- Easy to test and mock

### ✅ JSON Field Handling
```typescript
// Automatic parsing of attendees, comments, followers, etc.
const event = await EventModel.findOne({ id: eventId });
const attendees = event.attendees ?? []; // Attendee[] - fully typed
```

## Usage in Routes

### Before (Direct Prisma)
```typescript
import { getPrismaClient } from './lib/database/client';
const prisma = getPrismaClient();

const event = await prisma.event.findUnique({ where: { id: eventId } });
const attendees = parseAttendees(event.attendees);
await prisma.event.update({
  where: { id: eventId },
  data: { attendees: [...attendees, newAttendee] as any } // ❌ Cast needed
});
```

### After (Adapter Layer)
```typescript
import { addAttendeeToEvent } from './lib/database';

await addAttendeeToEvent(eventId, newAttendee); // ✅ No casts
```

### Or Using Model Directly
```typescript
import { EventModel } from './lib/database';

const event = await EventModel.findOne({ id: eventId });
const attendees = event.attendees ?? [];
await EventModel.findOneAndUpdate(
  { id: eventId },
  { attendees: [...attendees, newAttendee] } // ✅ No casts
);
```

## Document Interfaces

All models return strongly typed documents:

```typescript
interface EventDocument {
  id: string;
  name: string;
  attendees?: Attendee[];  // Fully typed array
  comments?: Comment[];    // Fully typed array
  followers?: Follower[];  // Fully typed array
  // ... all fields properly typed
}
```

## Migration Path

1. **Import from new location:**
   ```typescript
   import { EventModel, addAttendeeToEvent } from './lib/database';
   ```

2. **Replace Mongoose/Prisma calls:**
   - `Event.findOne()` → `EventModel.findOne()`
   - `Event.find()` → `EventModel.find()`
   - Direct Prisma → Use adapter layer

3. **Use helper functions for JSON arrays:**
   - Instead of manual array manipulation
   - Functions like `addAttendeeToEvent`, `removeCommentFromEvent`

## Files to Update Next

Based on the migration map, the following route files need updating:
- `src/routes/event.ts` - Main event routes
- `src/routes/group.ts` - Event group routes
- `src/routes/frontend.ts` - Frontend routes
- `src/routes/magicLink.ts` - Magic link routes
- `src/routes/activitypub.ts` - ActivityPub routes
- `src/routes.js` - Legacy routes file
- `src/lib/activitypub.ts` - ActivityPub library
- `src/lib/middleware.ts` - Middleware

Each can be updated gradually, file by file.

## Testing

All type checking passes without errors. The adapter layer is fully functional and ready to use.

## Benefits

1. **Type Safety** - Everything is properly typed
2. **Maintainability** - Clean separation of concerns
3. **Testability** - Easy to mock the adapter layer
4. **Gradual Migration** - Can migrate file by file
5. **Developer Experience** - Familiar Mongoose-like API
6. **Future Proof** - Easy to change underlying implementation

## Next Steps

1. Start migrating route files one at a time
2. Use the examples in `src/examples/database-usage.ts` as reference
3. Run tests after each file migration
4. Eventually remove old Mongoose models once fully migrated
