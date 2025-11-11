# Gathio Architecture Document

## Executive Summary

Gathio is a federated, privacy-first event hosting platform built on Node.js and the ActivityPub protocol. It enables users to create and manage events that can be discovered and interacted with across the Fediverse (Mastodon, Pleroma, Friendica, etc.). The platform prioritizes privacy by automatically deleting event data 7 days after event completion and operates on a unique model where **events are first-class ActivityPub actors** rather than users.

**Version:** 1.6.0  
**Primary Language:** TypeScript/JavaScript (migrating to TypeScript)  
**License:** GPL-3.0-or-later

---

## Table of Contents

1. [Core Concept & Philosophy](#core-concept--philosophy)
2. [Technology Stack](#technology-stack)
3. [System Architecture](#system-architecture)
4. [Entry Points & Application Flow](#entry-points--application-flow)
5. [Key Components & Modules](#key-components--modules)
6. [Data Models](#data-models)
7. [ActivityPub Federation](#activitypub-federation)
8. [Security & Privacy](#security--privacy)
9. [Internationalization](#internationalization)
10. [Deployment Architecture](#deployment-architecture)
11. [Testing Strategy](#testing-strategy)
12. [Opportunities for Expansion](#opportunities-for-expansion)

---

## Core Concept & Philosophy

### Event-Centric Federation Model

Gathio diverges from traditional ActivityPub implementations by treating **events as first-class actors** rather than users. This philosophical choice means:

- Each event gets its own ActivityPub Actor with a unique profile
- Users follow events directly to receive updates
- Events can be discovered, followed, and interacted with from any Fediverse client
- Event organizers don't need accounts on Gathio itself

### Privacy-First Design

- **Automatic Deletion**: All event data is deleted 7 days after event completion (configurable)
- **No Persistent User Accounts**: Organizers use magic links and edit tokens, not persistent logins
- **Minimal Data Collection**: Only essential information for event organization is stored
- **RSVP Privacy Options**: Attendees can choose public or private visibility

---

## Technology Stack

### Backend Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| **Node.js** | >=22 | Runtime environment |
| **TypeScript** | 5.4.5 | Type-safe development (migration in progress) |
| **Express.js** | 4.19.2 | Web application framework |
| **MongoDB** | Latest (via Mongoose 5.13.22) | Primary database |
| **Mongoose** | 5.13.22 | MongoDB ODM |

### Frontend Technologies

| Technology | Purpose |
|------------|---------|
| **Handlebars** | Server-side templating (express-handlebars 6.0.7) |
| **Bootstrap 5** | CSS framework |
| **Alpine.js** | Lightweight reactive JavaScript (via CDN) |
| **jQuery** | DOM manipulation and AJAX |
| **Moment.js** | Date/time manipulation |
| **Marked.js** | Markdown parsing |

### Key Libraries & Integrations

**ActivityPub & Federation:**
- `activitypub-types` - TypeScript types for ActivityPub
- Custom HTTP signature implementation for signed requests
- RSA key pair generation for each event actor

**Email Services (Pluggable):**
- SendGrid (`@sendgrid/mail`)
- Mailgun (`mailgun.js`)
- Nodemailer (SMTP)

**Image Processing:**
- Jimp - Image resizing and optimization
- Multer - File upload handling

**Security:**
- DOMPurify - HTML sanitization
- sanitize-html - Comment/content sanitization
- express-validator - Input validation

**Calendar/iCal:**
- ical-generator - Generate iCalendar files
- ical - Parse iCalendar imports

**Internationalization:**
- i18next - Translation framework
- i18next-fs-backend - File system backend
- i18next-http-middleware - Express integration
- handlebars-i18next - Template integration

**Other:**
- nanoid - Unique ID generation
- niceware - Human-readable passphrases
- node-schedule - Cron-like scheduling
- toml - Configuration file parsing

### Build & Development Tools

- **TypeScript Compiler** - Compilation to JavaScript
- **ESLint** - Code linting
- **Prettier** - Code formatting
- **Cypress** - End-to-end testing
- **Nodemon** - Development auto-reload
- **pnpm** - Package manager

---

## System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Layer                             │
│  (Web Browsers, Fediverse Clients via ActivityPub)          │
└───────────────────┬─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│                 Express.js Application                       │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Middleware Layer                                    │   │
│  │  - i18next (i18n)                                    │   │
│  │  - Cookie Parser                                     │   │
│  │  - Body Parser (JSON/form-data)                      │   │
│  │  - Config Injection                                  │   │
│  │  - Magic Link Verification                           │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Route Handlers                                      │   │
│  │  - Frontend Routes (pages)                           │   │
│  │  - Event Routes (CRUD)                               │   │
│  │  - Group Routes (CRUD)                               │   │
│  │  - ActivityPub Routes (federation)                   │   │
│  │  - Magic Link Routes (authentication)                │   │
│  │  - Static Page Routes                                │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Business Logic Layer                                │   │
│  │  - Event Management                                  │   │
│  │  - Group Management                                  │   │
│  │  - ActivityPub Processing                            │   │
│  │  - Email Service                                     │   │
│  │  - Image Processing                                  │   │
│  │  - Validation & Sanitization                         │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────┬─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│                  MongoDB Database                            │
│  Collections:                                                │
│  - events (Event schema)                                     │
│  - eventgroups (EventGroup schema)                           │
│  - magicllinks (MagicLink schema)                            │
│  - logs (Log schema)                                         │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│              External Services (Optional)                    │
│  - SendGrid / Mailgun / SMTP (Email)                        │
│  - Fediverse Servers (ActivityPub Federation)               │
└─────────────────────────────────────────────────────────────┘
```

### Directory Structure Analysis

```
gathio/
├── src/                          # TypeScript/JavaScript source
│   ├── start.ts                  # Application entry point
│   ├── app.ts                    # Express app configuration
│   ├── routes.js                 # Legacy routes (being migrated)
│   ├── activitypub.js            # ActivityPub core logic
│   ├── helpers.ts                # Utility functions
│   │
│   ├── routes/                   # Route handlers
│   │   ├── frontend.ts           # Public pages (home, events list)
│   │   ├── event.ts              # Event CRUD operations
│   │   ├── group.ts              # Event group operations
│   │   ├── activitypub.ts        # Federation endpoints
│   │   ├── magicLink.ts          # Authentication links
│   │   └── static.ts             # Static page routing
│   │
│   ├── models/                   # Mongoose schemas
│   │   ├── Event.ts              # Event data model
│   │   ├── EventGroup.ts         # Event group model
│   │   ├── MagicLink.ts          # Magic link tokens
│   │   └── Log.ts                # System logs
│   │
│   ├── lib/                      # Core libraries
│   │   ├── config.ts             # Configuration management
│   │   ├── email.ts              # Email service abstraction
│   │   ├── event.ts              # Event business logic
│   │   ├── middleware.ts         # Express middleware
│   │   ├── process.ts            # Process utilities
│   │   └── activitypub/          # ActivityPub helpers
│   │
│   ├── util/                     # Utility modules
│   │   ├── generator.ts          # ID/token generation
│   │   ├── validation.ts         # Input validation
│   │   ├── markdown.ts           # Markdown processing
│   │   └── messages.ts           # User messages
│   │
│   └── types/                    # TypeScript type definitions
│
├── views/                        # Handlebars templates
│   ├── layouts/                  # Page layouts
│   ├── partials/                 # Reusable components
│   └── emails/                   # Email templates
│
├── public/                       # Static assets
│   ├── css/                      # Stylesheets
│   ├── js/                       # Client-side JavaScript
│   ├── images/                   # Static images
│   ├── fonts/                    # Web fonts
│   └── events/                   # User-uploaded event images
│
├── locales/                      # Translation files
│   ├── en.json                   # English
│   ├── ja.json                   # Japanese
│   └── de.json                   # German
│
├── config/                       # Configuration
│   └── config.example.toml       # Example config
│
├── static/                       # Instance-specific pages
│   ├── instance-description-*.md # Instance info
│   └── privacy-policy.md         # Privacy policy
│
├── cypress/                      # E2E tests
│   ├── e2e/                      # Test specs
│   ├── fixtures/                 # Test data
│   └── support/                  # Test helpers
│
└── dist/                         # Compiled JavaScript (generated)
```

---

## Entry Points & Application Flow

### 1. Application Startup (`src/start.ts`)

```typescript
// Initialization sequence:
1. Load configuration from config.toml
2. Connect to MongoDB
3. Set Mongoose options
4. Start Express app on configured port
```

**Key startup tasks:**
- Database connection establishment
- Promise library configuration
- Error event handlers

### 2. Express App Configuration (`src/app.ts`)

```typescript
// Configuration sequence:
1. Initialize i18next with language detection
2. Configure Handlebars view engine
3. Initialize EmailService
4. Set up body parsers (JSON, URL-encoded, multipart)
5. Register route handlers
6. Start listening on configured port
```

**Middleware stack (in order):**
1. Cookie parser
2. i18next language detection
3. Handlebars instance injection
4. Email service injection
5. Static file serving
6. JSON/form body parsing
7. Route-specific middleware (config injection, magic link verification)

### 3. Request Flow

#### Standard Web Request
```
User Request
    ↓
Cookie Parser → Language Detection → i18next
    ↓
Config Middleware (inject config into res.locals)
    ↓
Route Handler (frontend/event/group)
    ↓
Business Logic + Database Query
    ↓
Handlebars Rendering
    ↓
Response to Client
```

#### ActivityPub Federation Request
```
Fediverse Server Request
    ↓
Accept Header Check (application/activity+json)
    ↓
ActivityPub Inbox Endpoint (/activitypub/inbox)
    ↓
processInbox() function
    ↓
Activity Type Router (Follow/Create/Delete/Accept/Undo)
    ↓
Activity-specific Handler
    ↓
Database Update
    ↓
Send Accept/Response (with HTTP signatures)
    ↓
Response to Fediverse Server
```

### 4. Scheduled Tasks

**Daily Cleanup Job** (`src/routes.js`)
```javascript
// Runs at 23:59 every day
schedule.scheduleJob('59 23 * * *', function() {
    // Delete events older than delete_after_days
    // Broadcast Delete messages to followers
    // Remove event images
});
```

---

## Key Components & Modules

### Configuration System (`src/lib/config.ts`)

**Features:**
- TOML-based configuration file
- Environment-based overrides (for Cypress testing)
- Default configuration fallback
- Type-safe configuration interface

**Configuration sections:**
```toml
[general]
domain, port, email, site_name, is_federated, delete_after_days,
email_logo_url, show_kofi, show_public_event_list, mail_service,
creator_email_addresses

[database]
mongodb_url

[nodemailer] / [sendgrid] / [mailgun]
# Email service credentials

[[static_pages]]
# Custom static pages
```

### Email Service (`src/lib/email.ts`)

**Abstraction Layer:** Supports multiple email providers through a unified interface.

**Providers:**
- `none` - No email (default)
- `nodemailer` - SMTP server
- `sendgrid` - SendGrid API
- `mailgun` - Mailgun API

**Email Templates:**
- `addEventAttendee` - Attendee confirmation
- `addEventComment` - Comment notification
- `createEvent` - Event creation confirmation
- `createEventGroup` - Group creation
- `createEventMagicLink` - Magic link email
- `deleteEvent` - Deletion notification
- `editEvent` - Edit confirmation
- `eventGroupUpdated` - Group update notification
- `removeEventAttendee` - Un-RSVP confirmation
- `subscribed` - Subscription confirmation
- `unattendEvent` - Un-attendance notice

**Template Rendering:**
Uses Handlebars to render HTML email templates with i18n support.

### Magic Link Authentication (`src/routes/magicLink.ts`, `src/lib/middleware.ts`)

**Purpose:** Restrict event creation to approved email addresses without requiring user accounts.

**Flow:**
1. User enters email on `/new`
2. If email is in `creator_email_addresses` list, generate magic link
3. Email contains unique token valid for 24 hours
4. Token verified on event creation
5. Expired tokens cleaned up automatically

**Schema:**
```typescript
{
    email: string,
    token: string,
    expiryTime: Date,
    permittedActions: ["createEvent"]
}
```

### Image Processing (`src/routes/event.ts`, `src/routes/group.ts`)

**Upload Pipeline:**
1. Multer accepts files (10MB max, JPEG/PNG/GIF only)
2. Jimp resizes to max width 920px
3. JPEG quality set to 80%
4. Saved to `/public/events/{eventID}.jpg`

**Features:**
- Automatic format conversion to JPEG
- Aspect ratio preservation
- Error handling and logging

### Validation System (`src/util/validation.ts`)

**Input Validation:**
- Email format validation
- URL validation (http/https only)
- Date/time validation (start before end, not in past)
- Required field checking
- Type coercion and sanitization

**Returns:**
```typescript
{
    data?: ValidatedEventData,
    errors?: Array<{ message: string, field?: string }>
}
```

### Markdown Processing (`src/util/markdown.ts`)

**Features:**
- Markdown to HTML conversion (Marked.js)
- HTML sanitization (DOMPurify + JSDOM)
- Plain text rendering (for metadata)
- XSS protection

---

## Data Models

### Event Schema (`src/models/Event.ts`)

**Core Fields:**
```typescript
{
    id: string,                    // Unique nanoid (21 chars)
    type: string,                  // Event type
    name: string,                  // Event name
    location: string,              // Location/venue
    start: Date,                   // Start time (UTC)
    end: Date,                     // End time (UTC)
    timezone: string,              // IANA timezone
    description: string,           // Markdown description
    image?: string,                // Filename
    url?: string,                  // External URL
    creatorEmail?: string,         // Organizer email
    hostName?: string,             // Organizer name
    editToken: string,             // 32-char access token
    viewPassword?: string,         // Optional view password
    editPassword?: string,         // Optional edit password
    eventGroup?: ObjectId,         // Link to EventGroup
    
    // Feature flags
    usersCanAttend: boolean,       // Enable RSVPs
    showUsersList: boolean,        // Show attendee list
    usersCanComment: boolean,      // Enable comments
    maxAttendees?: number,         // Capacity limit
    showOnPublicList: boolean,     // Public visibility
    
    // ActivityPub fields
    activityPubActor?: string,     // Actor JSON
    activityPubEvent?: string,     // Event object JSON
    publicKey?: string,            // RSA public key
    privateKey?: string,           // RSA private key
    
    // Relational data
    attendees?: IAttendee[],
    comments?: IComment[],
    followers?: IFollower[],
    activityPubMessages?: IActivityPubMessage[]
}
```

**Sub-schemas:**

**Attendee:**
```typescript
{
    name: string,
    status?: string,               // "attending"
    email?: string,
    removalPassword?: string,      // For one-click un-RSVP
    id?: string,                   // ActivityPub actor ID
    number?: number,               // Party size
    visibility?: "public" | "private",
    created?: Date
}
```

**Comment:**
```typescript
{
    id: string,
    author: string,
    content: string,               // Sanitized HTML
    timestamp: Date,
    activityJson?: string,         // Original AP activity
    actorJson?: string,            // Commenter's AP actor
    activityId?: string,
    actorId?: string,
    replies?: IReply[]             // Nested replies
}
```

**Follower:**
```typescript
{
    followId?: string,             // Follow activity ID
    actorId?: string,              // Follower's AP actor URL
    actorJson?: string,            // Full actor object
    name?: string                  // Display name
}
```

### EventGroup Schema (`src/models/EventGroup.ts`)

**Purpose:** Group multiple related events together (e.g., recurring meetups, conference tracks).

```typescript
{
    id: string,
    name: string,
    description: string,
    image?: string,
    url?: string,
    creatorEmail?: string,
    hostName?: string,
    editToken: string,
    events?: ObjectId[],           // Array of Event references
    subscribers?: ISubscriber[],   // Email notification list
    showOnPublicList: boolean
}
```

**Features:**
- Events can belong to one group
- Subscribers get email updates
- Groups have their own edit tokens
- Groups can be displayed on public list

### MagicLink Schema (`src/models/MagicLink.ts`)

```typescript
{
    email: string,
    token: string,                 // 32-char random string
    expiryTime: Date,              // 24 hours from creation
    permittedActions: MagicLinkAction[] // Currently only "createEvent"
}
```

### Log Schema (`src/models/Log.ts`)

```typescript
{
    status: string,                // "success" | "error"
    process: string,               // Function/operation name
    message: string,               // Log message
    timestamp: Date
}
```

---

## ActivityPub Federation

### Core Philosophy

Gathio implements ActivityPub with a unique approach:
- **Events are Actors**, not users
- Each event has its own inbox, outbox, followers collection
- Events can be followed from any Fediverse client
- Interactions (RSVP, comments) work via standard AP activities

### Actor Profile (Event as Person)

Each event exposes an Actor at `https://{domain}/{eventID}`:

```json
{
    "@context": ["https://www.w3.org/ns/activitystreams", "https://w3id.org/security/v1"],
    "id": "https://{domain}/{eventID}",
    "type": "Person",              // Events are "Person" actors
    "preferredUsername": "{eventID}",
    "inbox": "https://{domain}/activitypub/inbox",
    "outbox": "https://{domain}/{eventID}/outbox",
    "followers": "https://{domain}/{eventID}/followers",
    "summary": "<p>{description}</p><p>Location: {location}</p><p>Starting {date} {timezone}</p>",
    "name": "{eventName}",
    "featured": "https://{domain}/{eventID}/featured",
    "publicKey": {
        "id": "https://{domain}/{eventID}#main-key",
        "owner": "https://{domain}/{eventID}",
        "publicKeyPem": "-----BEGIN PUBLIC KEY-----..."
    },
    "icon": {
        "type": "Image",
        "mediaType": "image/jpg",
        "url": "https://{domain}/events/{eventID}.jpg"
    }
}
```

### Webfinger Discovery

**Endpoint:** `/.well-known/webfinger?resource=acct:{eventID}@{domain}`

Returns:
```json
{
    "subject": "acct:{eventID}@{domain}",
    "links": [{
        "rel": "self",
        "type": "application/activity+json",
        "href": "https://{domain}/{eventID}"
    }]
}
```

### HTTP Signature Authentication

All outgoing ActivityPub messages are signed using RSA signatures:

```typescript
// Signature generation
const digest = crypto.createHash("sha256").update(JSON.stringify(message)).digest("base64");
const stringToSign = `(request-target): post {inboxPath}\nhost: {domain}\ndate: {date}\ndigest: SHA-256=${digest}`;
const signature = crypto.createSign("sha256").update(stringToSign).sign(privateKey, "base64");

// Headers
{
    "Host": targetDomain,
    "Date": utcDate,
    "Signature": `keyId="https://{domain}/{eventID}",algorithm="rsa-sha256",headers="(request-target) host date digest",signature="{signature}"`,
    "Digest": `SHA-256=${digest}`,
    "Content-Type": "application/ld+json; profile=\"https://www.w3.org/ns/activitystreams\"",
    "User-Agent": "Gathio - {domain}"
}
```

### Supported Activities

#### Incoming (Inbox Processing)

**1. Follow Activity**
- Fediverse user follows event
- Server responds with `Accept` activity
- Sends direct message with Event object
- Optionally sends RSVP Question (poll)

**2. Undo/Follow (Unfollow)**
- Removes follower from database
- No response sent

**3. Create/Note (Comment or Poll Response)**
- If public/unlisted and addresses event: adds as comment
- If in reply to Question: processes as RSVP
- Broadcasts Announce of comment to followers

**4. Accept/Event (RSVP)**
- Adds user to attendees list
- Sends DM with un-RSVP link

**5. Undo/Accept/Event (Un-RSVP)**
- Removes user from attendees

**6. Delete/Note**
- Deletes comment if author matches

#### Outgoing (Broadcasting)

**1. Create/Note** - Broadcast to followers
- Event updates
- Comment announcements

**2. Create/Question** - Direct message
- RSVP poll sent to new followers

**3. Create/Event** - Direct message
- Event details sent to followers

**4. Update/Event** - Broadcast
- Event details changed

**5. Update/Actor** - Broadcast
- Event metadata updated

**6. Delete/Event & Delete/Actor** - Broadcast
- Event deletion (7 days after end)

**7. Announce/Note** - Broadcast
- Re-share comments to followers

### Featured Post (Pinned Post)

Each event has a featured post at `/{eventID}/featured`:
- Explains how to interact with the event
- Always visible in Mastodon timeline
- Provides tutorial for first-time users

### Message Storage

All sent ActivityPub messages are stored in `activityPubMessages` array for:
- Verification of incoming replies/accepts
- Serving message content at `/{eventID}/m/{hash}`
- Maintaining activity history

---

## Security & Privacy

### Authentication & Authorization

**No User Accounts:**
- Events use edit tokens (32-char random strings)
- Tokens stored in cookies or used as URL parameters
- No passwords for basic usage

**Magic Link System:**
- Optional email-based access control
- 24-hour token validity
- Automatic cleanup of expired tokens

**Edit Protection:**
- Events can have optional edit passwords
- View passwords for private events
- Token-based access for modifications

### Input Validation & Sanitization

**Multiple Layers:**
1. **express-validator** - Route-level validation
2. **Custom validators** - Business logic validation (`src/util/validation.ts`)
3. **DOMPurify** - HTML sanitization (JSDOM context)
4. **sanitize-html** - Comment content filtering
5. **Markdown** - Safe HTML generation from markdown

**Protected Fields:**
- Email addresses
- URLs (protocol validation)
- Dates (logical validation)
- File uploads (type/size limits)

### XSS Protection

- All user-generated content sanitized
- Markdown rendered through DOMPurify
- Comments stripped of dangerous HTML
- Handlebars auto-escaping (use `{{{ }}}` for trusted HTML)

### CSRF Protection

- Not currently implemented (opportunity for improvement)
- Relies on unique edit tokens

### Privacy Features

**Data Minimization:**
- Only essential event data collected
- No tracking or analytics
- Optional RSVP visibility (public/private)

**Automatic Deletion:**
- Configurable deletion after N days post-event
- Broadcast Delete messages to federation
- Image files removed from filesystem
- Complete database record removal

**Email Privacy:**
- Organizer emails never displayed publicly
- Attendee emails never shared
- Email used only for notifications

### ActivityPub Security

**HTTP Signatures:**
- All outgoing messages signed with RSA keys
- 4096-bit RSA key pairs per event
- Verification of message authenticity

**Domain Validation:**
- Actor URLs validated before requests
- Inbox URLs verified before sending

---

## Internationalization

### i18next Framework

**Supported Languages:**
- English (en) - default
- Japanese (ja)
- German (de)

**Detection Strategy (in order):**
1. HTTP Accept-Language header
2. i18next cookie
3. Fallback to English

**Translation Storage:**
- JSON files in `/locales/{lang}.json`
- Hierarchical key structure (e.g., `views.newevent.pagetitle`)

### Integration Points

**Server-Side:**
- Handlebars templates via `handlebars-i18next`
- Email templates
- Error messages
- Server-generated content

**Template Helpers:**
```handlebars
{{t "translation.key"}}                    <!-- Simple translation -->
{{plural "items.count" count=5}}           <!-- Pluralization -->
```

**TypeScript/JavaScript:**
```typescript
i18next.t('key', { context: 'value' });
```

**Moment.js Integration:**
- Automatic locale switching
- Date/time formatted per language

### Adding New Languages

1. Create `/locales/{code}.json`
2. Add to `preload` and `supportedLngs` in `app.ts`
3. Create instance description in `/static/instance-description-{code}.md`

---

## Deployment Architecture

### Docker Deployment

**docker-compose.yml:**
```yaml
services:
    gathio:
        image: ghcr.io/lowercasename/gathio:latest
        ports: ["3000:3000"]
        volumes:
            - ./config:/app/config
            - ./static:/app/static
            - ./images:/app/public/events
        links: [mongo]
    
    mongo:
        image: mongo:latest
        volumes: [mongodb_data_db:/data/db]
```

**Multi-stage Dockerfile:**
1. Build stage: Install deps, compile TypeScript
2. Runtime stage: Copy artifacts, run with Node.js 22

### Environment Variables

- `DEBUG_I18N` - Enable i18n debugging
- `CYPRESS` - Enable Cypress test mode
- `CI` - CI environment detection
- `NODE_ENV` - Production/development mode

### Port Configuration

- Default: 3000
- Configurable via `config.toml`
- Should be reverse-proxied (nginx, Caddy) in production

### File System Requirements

**Persistent Storage:**
- `/app/config` - Configuration files
- `/app/static` - Instance-specific pages
- `/app/public/events` - User-uploaded images

**Temporary:**
- `/app/dist` - Compiled JavaScript (can be rebuilt)

### Database

**MongoDB:**
- URL format: `mongodb://host:port/gathio`
- Docker: `mongodb://mongo:27017/gathio`
- Local: `mongodb://localhost:27017/gathio`

**Indexes:**
- Event.id (unique)
- EventGroup.id (unique)
- Attendee.removalPassword (sparse, unique)

### Process Management

**PM2 Ecosystem:**
```javascript
{
    name: "gathio-prod",
    script: "pnpm start",
    instances: 1,
    autorestart: true,
    max_restarts: 10,
    max_memory_restart: "512M"
}
```

**SystemD Service:**
See `gathio.service` for systemd unit file example.

---

## Testing Strategy

### End-to-End Testing (Cypress)

**Test Suites:**
- `event.cy.ts` - Event creation/editing/deletion
- `group.cy.ts` - Event group operations
- `magicLink.cy.ts` - Magic link authentication
- `publicEvent.cy.ts` - Public event list
- `publicGroup.cy.ts` - Public group list

**Test Environment:**
- `CYPRESS=true` environment variable
- Config override via cookies
- Test data in `cypress/fixtures/`

**Commands:**
```bash
pnpm test:dev      # Open Cypress GUI with dev server
pnpm test          # Run tests headless in Chrome
```

### Manual Testing

**No Unit Tests Currently** - Opportunity for expansion!

### CI/CD

**GitHub Actions:**
- Build and test on push
- Docker image build and push
- Deployment automation (see `ecosystem.config.cjs`)

---

## Opportunities for Expansion

### 1. Enhanced Security

**CSRF Protection:**
- Implement CSRF tokens for state-changing operations
- Use libraries like `csurf` or built-in Express middleware

**Rate Limiting:**
- Prevent spam event creation
- Limit ActivityPub inbox requests
- Use `express-rate-limit`

**Content Security Policy:**
- Add CSP headers
- Prevent inline script execution
- Use nonces for inline scripts

**Authentication Improvements:**
- Optional OAuth2 integration
- Fediverse-based authentication (Sign in with Mastodon)
- Two-factor authentication for protected events

### 2. Feature Enhancements

**Calendar Features:**
- Recurring events support
- Calendar view (month/week/day)
- Event series management
- iCal feed subscriptions

**RSVP Improvements:**
- "Maybe" and "Not Attending" options
- Waitlist functionality when capacity reached
- Plus-one/guest management
- Automated reminder emails

**Event Discovery:**
- Search functionality
- Category/tag system
- Geographic filtering
- Related events suggestions

**Social Features:**
- Event sharing via social media
- QR code generation for events
- Event check-in system
- Photo galleries

**Group Enhancements:**
- Group admins/moderators
- Member management
- Group discussions
- Sub-groups

### 3. ActivityPub Improvements

**Additional Activity Support:**
- `TentativeAccept` for "Maybe" RSVPs
- `Reject/Event` for "Not Attending"
- `Like` activities for events
- `Share` activities for event promotion

**Better Federation:**
- Support for `Move` activities (event transfers)
- Implement `followers` collection pagination
- Support for `as:Public` and unlisted visibility
- Handle `Update/Actor` from followers

**Event Object Proper:**
- Use ActivityStreams `Event` type as primary
- Better calendar app integration
- Support `ical` property
- Location with coordinates

### 4. User Experience

**Progressive Web App:**
- Service worker for offline support
- Add to home screen functionality
- Push notifications for event updates
- Background sync

**Accessibility:**
- ARIA labels and roles
- Keyboard navigation improvements
- Screen reader optimization
- High contrast mode

**Mobile Optimization:**
- Responsive design improvements
- Touch-friendly interfaces
- Native app (React Native/Flutter)

**Real-time Updates:**
- WebSocket integration for live comments
- Live attendee count updates
- Event update notifications

### 5. Technical Improvements

**TypeScript Migration:**
- Complete migration from JS to TS
- Full type coverage
- Strict mode enablement
- Better IDE support

**Testing:**
- Unit tests with Jest/Vitest
- Integration tests
- API endpoint testing
- ActivityPub protocol testing
- Load testing

**Performance:**
- Redis caching layer
- Database query optimization
- Image CDN integration
- Lazy loading for images
- Server-side rendering optimization

**Monitoring:**
- Application performance monitoring (APM)
- Error tracking (Sentry)
- Analytics (privacy-respecting)
- Health check endpoints

**Database:**
- MongoDB upgrade to latest
- Database migrations system
- Backup automation
- Data export functionality

### 6. Administrative Features

**Admin Panel:**
- Event moderation dashboard
- User management (if accounts added)
- Analytics and statistics
- Log viewer
- Configuration UI

**Content Moderation:**
- Report system for events/comments
- Blocklist for domains/users
- Automated spam detection
- Content flagging

**Instance Management:**
- Federation blocklist
- Allowlist mode
- Custom themes
- Branding customization

### 7. API Development

**RESTful API:**
- Public API for event listing
- Event creation API
- Webhook support
- API key management

**GraphQL:**
- Alternative query interface
- Real-time subscriptions
- Better client integration

**Widgets:**
- Embeddable event calendar
- Event list widget
- Countdown timer widget
- Registration form widget

### 8. Integrations

**External Services:**
- Zoom/Jitsi integration for virtual events
- Stripe/PayPal for paid events
- Eventbrite import/export
- Google Calendar sync
- Meetup.com import

**Mapping:**
- OpenStreetMap integration
- Venue suggestions
- Driving directions
- Location autocomplete

**Media:**
- Video streaming integration
- Live streaming support
- YouTube/Vimeo embeds
- Photo upload gallery

### 9. Data & Privacy

**GDPR Compliance:**
- Data export functionality
- Right to be forgotten
- Consent management
- Privacy policy generator

**Analytics:**
- Privacy-friendly analytics (Plausible, Matomo)
- Event attendance statistics
- Engagement metrics
- Geographic distribution

### 10. Community Features

**Multi-language Content:**
- Event descriptions in multiple languages
- Automatic translation suggestions
- Language-specific event filtering

**Accessibility Features:**
- Screen reader descriptions
- Sign language interpretation info
- Accessibility information for venues
- Sensory-friendly event marking

### 11. Developer Experience

**Documentation:**
- API documentation (OpenAPI/Swagger)
- Developer guides
- Plugin/extension system
- Webhook documentation

**Extensibility:**
- Plugin architecture
- Custom field support
- Theme system
- Middleware hooks

---

## Conclusion

Gathio is a well-architected, privacy-focused platform that innovatively applies ActivityPub federation to event management. Its event-centric approach differentiates it from traditional social platforms while maintaining compatibility with the Fediverse ecosystem.

**Key Strengths:**
- ✅ Unique federation model (events as actors)
- ✅ Privacy-first design with automatic deletion
- ✅ No user account requirement
- ✅ Multi-language support
- ✅ Flexible email service integration
- ✅ Active TypeScript migration

**Areas for Growth:**
- Testing coverage (unit and integration tests)
- Security hardening (CSRF, rate limiting)
- Performance optimization (caching, CDN)
- API development for third-party integrations
- Enhanced ActivityPub support (more activity types)

The codebase is well-organized with clear separation of concerns, making it relatively easy to extend and maintain. The ongoing TypeScript migration will further improve code quality and developer experience.

---

**Document Version:** 1.0  
**Last Updated:** November 10, 2025  
**Project Version:** 1.6.0
