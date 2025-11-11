# Database Adapter Layer

This directory provides a **clean adapter layer** that mimics Mongoose's API while using Prisma under the hood. This design allows for minimal code changes during migration while maintaining strong typing and avoiding type casts.

## Architecture

```
src/lib/database/
├── adapters/              # Mongoose-like model classes
│   ├── BaseModel.ts       # Abstract base with common CRUD operations
│   ├── EventModel.ts      # Event model with typed operations
│   ├── EventGroupModel.ts # EventGroup model
│   ├── MagicLinkModel.ts  # MagicLink model
│   ├── LogModel.ts        # Log model
│   └── index.ts           # Exports all models
├── operations.ts          # High-level helper operations
├── types.ts               # TypeScript interfaces for JSON fields
├── client.ts              # Prisma client singleton
└── index.ts               # Main entry point
```

## Key Features

✅ **Strongly Typed** - No `any`, `unknown`, or loose type casts  
✅ **Mongoose-like API** - Familiar methods: `findOne`, `find`, `findOneAndUpdate`, `deleteOne`, etc.  
✅ **Prisma Under the Hood** - All database operations use Prisma  
✅ **Clean Interface** - Routes don't need to know about Prisma  
✅ **JSON Field Handling** - Automatic parsing of attendees, comments, followers, etc.  

## Usage Examples

### Basic CRUD Operations

```typescript
import { EventModel, EventGroupModel, MagicLinkModel, LogModel } from './lib/database';

// FIND ONE
const event = await EventModel.findOne({ id: eventId });
if (!event) throw new Error('Not found');

// FIND MANY
const events = await EventModel.find({ showOnPublicList: true });

// FIND WITH OPERATORS
const oldEvents = await EventModel.find({ 
  end: { $lte: new Date() } 
});

// CREATE WITH SAVE PATTERN (Mongoose-like)
const newEvent = EventModel.create({
  id: generateId(),
  name: 'My Event',
  type: 'event',
  location: 'Online',
  start: new Date(),
  end: new Date(),
  timezone: 'UTC',
  description: 'Test event',
  attendees: [],
  comments: []
});
await newEvent.save();

// UPDATE
const updated = await EventModel.findOneAndUpdate(
  { id: eventId },
  { name: 'Updated Name', firstLoad: false },
  { new: true }
);

// DELETE
await EventModel.deleteOne({ id: eventId });
await EventModel.deleteMany({ end: { $lte: tooOld } });
```

### Working with JSON Fields

```typescript
import { 
  addAttendeeToEvent, 
  removeAttendeeFromEvent,
  addCommentToEvent,
  removeCommentFromEvent
} from './lib/database';

// Add attendee (automatically handles JSON array)
await addAttendeeToEvent(eventId, {
  name: 'John Doe',
  email: 'john@example.com',
  removalPassword: 'secret123',
  _id: generateId()
});

// Remove attendee by password
await removeAttendeeFromEvent(eventId, removalPassword);

// Add comment
await addCommentToEvent(eventId, {
  id: commentId,
  author: 'Jane',
  content: 'Great event!',
  timestamp: new Date().toISOString()
});
```

### Advanced Queries

```typescript
// Find with sorting and limit
const recentEvents = await EventModel.findWithSort(
  { showOnPublicList: true },
  { start: 1 },  // 1 = ascending, -1 = descending
  50
);

// Find events with their event group included
const eventsWithGroup = await EventModel.findWithEventGroup({
  eventGroupId: groupDbId
});
```

## Type Safety

All operations return properly typed documents:

```typescript
interface EventDocument {
  id: string;
  name: string;
  attendees?: Attendee[];
  comments?: Comment[];
  followers?: Follower[];
  // ... all fields strongly typed
}

interface Attendee {
  name: string;
  email?: string;
  removalPassword?: string;
  _id?: string;
  // ... no loose typing
}
```

## Migration from Mongoose

### Before (Mongoose)
```typescript
import Event from '../models/Event.js';

const event = await Event.findOne({ id: eventID });
event.attendees.push(newAttendee);
await event.save();
```

### After (Adapter Layer)
```typescript
import { addAttendeeToEvent } from './lib/database';

await addAttendeeToEvent(eventID, newAttendee);
```

### Or Using Model Directly
```typescript
import { EventModel } from './lib/database';

const event = await EventModel.findOne({ id: eventID });
const attendees = event.attendees ?? [];
await EventModel.findOneAndUpdate(
  { id: eventID },
  { attendees: [...attendees, newAttendee] }
);
```

## Supported Operations

### All Models

- `findOne(filter)` - Find single document
- `find(filter)` - Find multiple documents
- `findOneAndUpdate(filter, update, options)` - Find and update
- `updateOne(filter, update)` - Update without returning
- `deleteOne(filter)` - Delete single document
- `deleteMany(filter)` - Delete multiple documents
- `create(data)` - Create new document (returns object with `save()` method)

### EventModel Specific

- `findWithSort(filter, sort, limit)` - Find with ordering
- `findWithEventGroup(filter)` - Find with eventGroup relation included

### Query Operators

Supports MongoDB-style operators:
- `$gt`, `$gte` - Greater than (or equal)
- `$lt`, `$lte` - Less than (or equal)
- `$ne` - Not equal

```typescript
// Example
const expiredLinks = await MagicLinkModel.find({
  expiryTime: { $lt: new Date() }
});
```

## Why This Approach?

1. **Minimal Code Changes** - Routes can largely stay the same
2. **Type Safety** - Everything is strongly typed, no casting needed
3. **Clean Separation** - Routes don't need to know about Prisma
4. **Testable** - Can easily mock the adapter layer
5. **Gradual Migration** - Can migrate file by file
6. **Future Proof** - Easy to switch underlying implementation if needed

## No Direct Prisma in Routes

Routes should import from `./lib/database` only:

```typescript
// ✅ GOOD
import { EventModel, addAttendeeToEvent } from './lib/database';

// ❌ AVOID
import { getPrismaClient } from './lib/database/client';
const prisma = getPrismaClient();
```

The adapter layer handles all Prisma interactions internally.
