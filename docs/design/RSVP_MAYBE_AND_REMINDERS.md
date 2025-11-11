# Design Document: RSVP Maybe Functionality and Automated Reminders

**Version:** 1.0  
**Status:** Proposed  
**Author:** Design Team  
**Date:** November 10, 2025  
**Related Issues:** N/A  
**Target Release:** 1.7.0

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Background & Motivation](#background--motivation)
3. [Goals & Non-Goals](#goals--non-goals)
4. [Design Overview](#design-overview)
5. [Detailed Design](#detailed-design)
6. [Data Model Changes](#data-model-changes)
7. [API Changes](#api-changes)
8. [UI/UX Changes](#uiux-changes)
9. [ActivityPub Federation Changes](#activitypub-federation-changes)
10. [Implementation Plan](#implementation-plan)
11. [Testing Strategy](#testing-strategy)
12. [Security & Privacy Considerations](#security--privacy-considerations)
13. [Migration Strategy](#migration-strategy)
14. [Performance Considerations](#performance-considerations)
15. [Open Questions](#open-questions)
16. [Alternatives Considered](#alternatives-considered)

---

## Executive Summary

This design document proposes adding two major enhancements to Gathio's RSVP system:

1. **"Maybe" RSVP Status**: Allow attendees to indicate tentative interest in events, providing organizers with better planning information and reducing commitment friction for potential attendees.

2. **Automated Reminders (Opt-in)**: Send scheduled email reminders to attendees before event start times, with user control over preferences and timing.

These features maintain Gathio's privacy-first philosophy while significantly improving the user experience for both organizers and attendees.

---

## Background & Motivation

### Current State

Currently, Gathio supports a binary RSVP system:
- **Attending** (status: "attending")
- **Not Attending** (implicit - users can remove themselves)

Attendees are stored in the Event model with the following structure:
```typescript
{
    name: string,
    status?: string,           // Currently only "attending"
    email?: string,
    removalPassword?: string,
    id?: string,              // ActivityPub actor ID
    number?: number,
    visibility?: "public" | "private",
    created?: Date
}
```

### Problems with Current System

1. **Limited Nuance**: Users cannot express tentative interest, leading to either:
   - Over-commitment (saying "yes" when uncertain)
   - Under-representation (not RSVPing at all)

2. **No Reminders**: Attendees who RSVP may forget about events, especially for:
   - Events scheduled far in advance
   - Recurring or multiple events
   - Users following many events

3. **Organizer Uncertainty**: Organizers can't gauge tentative interest for planning purposes (catering, venue size, etc.)

4. **Incomplete ActivityPub Support**: The ActivityPub specification supports `TentativeAccept` and `Reject` activities, but Gathio doesn't handle them.

### User Stories

**As an event attendee**, I want to:
- Mark myself as "Maybe" attending so I can express interest without full commitment
- Receive email reminders before events I've RSVP'd to so I don't forget
- Control when and how I receive reminders
- Easily change my RSVP status from Maybe to Yes or No

**As an event organizer**, I want to:
- See who is "Maybe" attending to estimate potential attendance
- Understand the difference between confirmed and tentative attendees
- Send targeted communications to different RSVP groups
- Have attendees show up because they received reminders

---

## Goals & Non-Goals

### Goals

1. ✅ Add "Maybe" as a third RSVP status alongside "Yes" and "No"
2. ✅ Support "Maybe" responses via both web interface and ActivityPub
3. ✅ Implement opt-in automated reminder system with configurable timing
4. ✅ Maintain privacy-first design (reminders only with email provided)
5. ✅ Support ActivityPub `TentativeAccept` and `Reject` activities
6. ✅ Provide clear UI distinction between RSVP statuses
7. ✅ Allow attendees to update their RSVP status easily
8. ✅ Maintain backward compatibility with existing events

### Non-Goals

1. ❌ SMS/push notification reminders (email only for v1)
2. ❌ Custom reminder schedules per attendee (global settings only)
3. ❌ Recurring reminder notifications
4. ❌ AI-based optimal reminder timing
5. ❌ Integration with calendar apps for native reminders
6. ❌ Reminder analytics or read receipts

---

## Design Overview

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend Updates                          │
│  - Three-button RSVP interface (Yes/Maybe/No)                │
│  - Reminder preferences in RSVP form                         │
│  - RSVP status badge display                                 │
│  - Separate attendee lists by status                         │
└───────────────────┬─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│                  API Route Changes                           │
│  - POST /event/:id/rsvp (add/update RSVP)                   │
│  - PUT /event/:id/rsvp/:attendeeId (update status)          │
│  - POST /event/:id/rsvp/:attendeeId/reminder (preferences)  │
└───────────────────┬─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│                 Business Logic Layer                         │
│  - RSVP status management                                    │
│  - Reminder scheduling (node-schedule)                       │
│  - Email notification service integration                    │
│  - ActivityPub message generation                            │
└───────────────────┬─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│              Database Updates (MongoDB)                      │
│  Events Collection:                                          │
│    - attendees.status: "attending" | "maybe" | "declined"   │
│    - attendees.reminderPreferences: {...}                    │
│  Reminders Collection (NEW):                                 │
│    - Scheduled reminder jobs                                 │
└─────────────────────────────────────────────────────────────┘
```

### Component Interaction Flow

#### RSVP Flow with Maybe Status
```
User Clicks "Maybe" Button
    ↓
POST /event/:id/rsvp
    ↓
Validate request (event exists, not at capacity)
    ↓
Check existing RSVP for user
    ↓
If exists: Update status to "maybe"
If not: Create new attendee with status "maybe"
    ↓
If email provided & reminders enabled:
    Schedule reminder job(s)
    ↓
Send confirmation email
    ↓
If ActivityPub RSVP: Send TentativeAccept activity
    ↓
Update event in database
    ↓
Return success with updated attendee count
```

#### Reminder Scheduling Flow
```
Event Saved/Updated
    ↓
For each attendee with status != "declined"
    ↓
Check reminder preferences
    ↓
If reminders enabled & email exists:
    Calculate reminder times
    (e.g., 24h before, 1h before)
    ↓
    Create/Update scheduled jobs
    (node-schedule cron jobs)
    ↓
    Store job references in database
```

#### Reminder Execution Flow
```
Scheduled Time Reached
    ↓
node-schedule triggers job
    ↓
Load event and attendee data
    ↓
Check event still exists & not past
    ↓
Check attendee still RSVP'd (not removed)
    ↓
Generate reminder email from template
    ↓
Send via email service
    ↓
Log reminder sent
    ↓
Remove job from schedule (one-time)
```

---

## Detailed Design

### 1. RSVP Status Types

Define three clear statuses:

```typescript
export type RSVPStatus = "attending" | "maybe" | "declined";

export interface IAttendee {
    name: string;
    status: RSVPStatus;              // Required, no longer optional
    email?: string;
    removalPassword?: string;
    id?: string;                     // ActivityPub actor ID
    number?: number;                 // Party size
    created?: Date;
    _id: string;
    visibility?: "public" | "private";
    reminderPreferences?: IReminderPreferences;
}

export interface IReminderPreferences {
    enabled: boolean;
    timings: ReminderTiming[];       // When to send reminders
    lastSent?: Date;                 // Track last reminder sent
}

export type ReminderTiming = "24h" | "12h" | "3h" | "1h";
```

### 2. Reminder Configuration

**Global Configuration** (`config.toml`):
```toml
[reminders]
enabled = true
default_timings = ["24h", "1h"]     # Default reminder schedule
max_reminders_per_event = 3
allow_user_override = true           # Let users customize timing
```

**Reminder Timing Options**:
- `24h` - 24 hours before event start
- `12h` - 12 hours before event start
- `3h` - 3 hours before event start
- `1h` - 1 hour before event start

### 3. Database Schema Changes

#### Event Model Updates

```typescript
// src/models/Event.ts

const AttendeeSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    status: { 
        type: String, 
        required: true,
        enum: ["attending", "maybe", "declined"],
        default: "attending"
    },
    email: { type: String, trim: true },
    removalPassword: { type: String, trim: true, unique: true, sparse: true },
    id: { type: String, trim: true },
    number: { type: Number, default: 1 },
    created: { type: Date, default: Date.now },
    visibility: { 
        type: String, 
        enum: ["public", "private"],
        default: "public"
    },
    reminderPreferences: {
        enabled: { type: Boolean, default: false },
        timings: [{ 
            type: String, 
            enum: ["24h", "12h", "3h", "1h"]
        }],
        lastSent: { type: Date }
    }
});

// Add to Event schema
EventSchema.add({
    reminderJobs: [{
        attendeeId: mongoose.Schema.Types.ObjectId,
        timing: String,
        scheduledFor: Date,
        jobId: String,
        sent: { type: Boolean, default: false }
    }]
});
```

### 4. Business Logic Changes

#### RSVP Handler

```typescript
// src/lib/rsvp.ts (NEW FILE)

import Event, { RSVPStatus, IAttendee } from "../models/Event.js";
import { scheduleReminders, cancelReminders } from "./reminder.js";

export interface RSVPRequest {
    eventId: string;
    name: string;
    email?: string;
    status: RSVPStatus;
    number?: number;
    visibility?: "public" | "private";
    reminders?: {
        enabled: boolean;
        timings?: ReminderTiming[];
    };
}

export async function handleRSVP(request: RSVPRequest): Promise<IAttendee> {
    const event = await Event.findOne({ id: request.eventId });
    
    if (!event) {
        throw new Error("Event not found");
    }
    
    if (!event.usersCanAttend) {
        throw new Error("RSVPs not enabled for this event");
    }
    
    // Check capacity (only for "attending", not "maybe" or "declined")
    if (request.status === "attending" && event.maxAttendees) {
        const currentAttending = event.attendees?.filter(
            a => a.status === "attending"
        ).length || 0;
        
        if (currentAttending >= event.maxAttendees) {
            throw new Error("Event is at capacity");
        }
    }
    
    // Check for existing RSVP
    let attendee = event.attendees?.find(a => 
        a.email === request.email || a.id === request.id
    );
    
    if (attendee) {
        // Update existing RSVP
        attendee.status = request.status;
        attendee.reminderPreferences = {
            enabled: request.reminders?.enabled || false,
            timings: request.reminders?.timings || ["24h", "1h"]
        };
        
        // Cancel old reminders
        await cancelReminders(event.id, attendee._id.toString());
    } else {
        // Create new attendee
        const removalPassword = generateRemovalPassword();
        attendee = {
            name: request.name,
            status: request.status,
            email: request.email,
            number: request.number || 1,
            visibility: request.visibility || "public",
            removalPassword,
            created: new Date(),
            reminderPreferences: {
                enabled: request.reminders?.enabled || false,
                timings: request.reminders?.timings || ["24h", "1h"]
            }
        };
        
        if (!event.attendees) event.attendees = [];
        event.attendees.push(attendee);
    }
    
    await event.save();
    
    // Schedule reminders if enabled and status is attending/maybe
    if (
        attendee.reminderPreferences?.enabled && 
        attendee.email &&
        (attendee.status === "attending" || attendee.status === "maybe")
    ) {
        await scheduleReminders(event, attendee);
    }
    
    return attendee;
}

export function getAttendeesByStatus(
    event: IEvent
): Record<RSVPStatus, IAttendee[]> {
    const byStatus = {
        attending: [],
        maybe: [],
        declined: []
    };
    
    event.attendees?.forEach(attendee => {
        if (attendee.visibility === "public" || includePrivate) {
            byStatus[attendee.status].push(attendee);
        }
    });
    
    return byStatus;
}
```

#### Reminder Scheduler

```typescript
// src/lib/reminder.ts (NEW FILE)

import schedule from "node-schedule";
import moment from "moment-timezone";
import Event, { IEvent, IAttendee } from "../models/Event.js";
import { EmailService } from "./email.js";
import { addToLog } from "../helpers.js";

interface ScheduledReminder {
    attendeeId: string;
    timing: ReminderTiming;
    scheduledFor: Date;
    jobId: string;
    sent: boolean;
}

const activeJobs = new Map<string, schedule.Job>();

export async function scheduleReminders(
    event: IEvent, 
    attendee: IAttendee
): Promise<void> {
    if (!attendee.reminderPreferences?.enabled || !attendee.email) {
        return;
    }
    
    const timings = attendee.reminderPreferences.timings || ["24h", "1h"];
    const eventStart = moment.tz(event.start, event.timezone);
    
    for (const timing of timings) {
        const reminderTime = calculateReminderTime(eventStart, timing);
        
        // Don't schedule if time has passed
        if (reminderTime.isBefore(moment())) {
            continue;
        }
        
        const jobId = `reminder_${event.id}_${attendee._id}_${timing}`;
        
        // Schedule the job
        const job = schedule.scheduleJob(
            reminderTime.toDate(),
            async () => {
                await sendReminder(event.id, attendee._id.toString(), timing);
            }
        );
        
        activeJobs.set(jobId, job);
        
        // Store in database
        if (!event.reminderJobs) event.reminderJobs = [];
        event.reminderJobs.push({
            attendeeId: attendee._id,
            timing,
            scheduledFor: reminderTime.toDate(),
            jobId,
            sent: false
        });
    }
    
    await event.save();
    
    addToLog(
        "scheduleReminders",
        "success",
        `Scheduled ${timings.length} reminders for attendee ${attendee.name} ` +
        `for event ${event.id}`
    );
}

export async function cancelReminders(
    eventId: string, 
    attendeeId: string
): Promise<void> {
    const event = await Event.findOne({ id: eventId });
    if (!event) return;
    
    // Find all jobs for this attendee
    const jobsToCancel = event.reminderJobs?.filter(
        job => job.attendeeId.toString() === attendeeId
    ) || [];
    
    // Cancel active jobs
    jobsToCancel.forEach(job => {
        const activeJob = activeJobs.get(job.jobId);
        if (activeJob) {
            activeJob.cancel();
            activeJobs.delete(job.jobId);
        }
    });
    
    // Remove from database
    event.reminderJobs = event.reminderJobs?.filter(
        job => job.attendeeId.toString() !== attendeeId
    );
    
    await event.save();
    
    addToLog(
        "cancelReminders",
        "success",
        `Cancelled ${jobsToCancel.length} reminders for attendee ${attendeeId}`
    );
}

async function sendReminder(
    eventId: string, 
    attendeeId: string, 
    timing: ReminderTiming
): Promise<void> {
    const event = await Event.findOne({ id: eventId });
    if (!event) return;
    
    const attendee = event.attendees?.find(
        a => a._id.toString() === attendeeId
    );
    
    if (!attendee || !attendee.email) return;
    
    // Check if attendee is still attending/maybe
    if (attendee.status === "declined") {
        addToLog(
            "sendReminder",
            "info",
            `Skipping reminder for declined attendee ${attendee.name}`
        );
        return;
    }
    
    // Check if event is in the past
    if (moment().isAfter(moment(event.start))) {
        addToLog(
            "sendReminder",
            "info",
            `Skipping reminder for past event ${event.id}`
        );
        return;
    }
    
    const emailService = new EmailService(getConfig());
    
    await emailService.sendEmailFromTemplate({
        to: attendee.email,
        templateName: "eventReminder",
        subject: i18next.t("email.reminder.subject", { eventName: event.name }),
        templateVariables: {
            eventName: event.name,
            eventStart: moment.tz(event.start, event.timezone).format("LLLL"),
            eventLocation: event.location,
            eventUrl: `https://${config.general.domain}/${event.id}`,
            timing: formatTiming(timing),
            attendeeName: attendee.name,
            rsvpStatus: attendee.status,
            unsubscribeUrl: generateUnsubscribeUrl(event.id, attendee._id)
        }
    });
    
    // Mark as sent
    const job = event.reminderJobs?.find(
        j => j.attendeeId.toString() === attendeeId && j.timing === timing
    );
    if (job) {
        job.sent = true;
        attendee.reminderPreferences!.lastSent = new Date();
    }
    
    await event.save();
    
    addToLog(
        "sendReminder",
        "success",
        `Sent ${timing} reminder to ${attendee.email} for event ${event.id}`
    );
}

function calculateReminderTime(
    eventStart: moment.Moment, 
    timing: ReminderTiming
): moment.Moment {
    const hours = {
        "24h": 24,
        "12h": 12,
        "3h": 3,
        "1h": 1
    };
    
    return eventStart.clone().subtract(hours[timing], "hours");
}

function formatTiming(timing: ReminderTiming): string {
    const formatted = {
        "24h": "24 hours",
        "12h": "12 hours",
        "3h": "3 hours",
        "1h": "1 hour"
    };
    
    return formatted[timing];
}

// Restore reminder jobs on server restart
export async function restoreReminderJobs(): Promise<void> {
    const events = await Event.find({
        "reminderJobs.sent": false,
        "reminderJobs.scheduledFor": { $gt: new Date() }
    });
    
    let restoredCount = 0;
    
    for (const event of events) {
        for (const job of event.reminderJobs || []) {
            if (!job.sent && moment(job.scheduledFor).isAfter(moment())) {
                const attendee = event.attendees?.find(
                    a => a._id.toString() === job.attendeeId.toString()
                );
                
                if (attendee && attendee.email) {
                    const scheduledJob = schedule.scheduleJob(
                        job.scheduledFor,
                        async () => {
                            await sendReminder(
                                event.id, 
                                job.attendeeId.toString(), 
                                job.timing as ReminderTiming
                            );
                        }
                    );
                    
                    activeJobs.set(job.jobId, scheduledJob);
                    restoredCount++;
                }
            }
        }
    }
    
    addToLog(
        "restoreReminderJobs",
        "success",
        `Restored ${restoredCount} reminder jobs on server start`
    );
}
```

---

## Data Model Changes

### Event Schema Migration

```typescript
// Migration script: migrations/001_add_rsvp_maybe_and_reminders.ts

import mongoose from "mongoose";
import Event from "../models/Event.js";

export async function up() {
    // Update all existing attendees to have status "attending"
    await Event.updateMany(
        { "attendees.status": { $exists: false } },
        { $set: { "attendees.$[].status": "attending" } }
    );
    
    // Add reminderJobs array to events
    await Event.updateMany(
        { reminderJobs: { $exists: false } },
        { $set: { reminderJobs: [] } }
    );
    
    // Add reminder preferences to attendees (disabled by default)
    await Event.updateMany(
        { "attendees.reminderPreferences": { $exists: false } },
        { 
            $set: { 
                "attendees.$[].reminderPreferences": {
                    enabled: false,
                    timings: []
                }
            } 
        }
    );
}

export async function down() {
    // Revert changes
    await Event.updateMany(
        {},
        { 
            $unset: { 
                "attendees.$[].reminderPreferences": "",
                "reminderJobs": ""
            }
        }
    );
}
```

---

## API Changes

### New Endpoints

#### 1. Update RSVP Status

```typescript
// PUT /event/:eventID/rsvp/:attendeeId
router.put(
    "/event/:eventID/rsvp/:attendeeId",
    async (req: Request, res: Response) => {
        const { eventID, attendeeId } = req.params;
        const { status, reminderPreferences } = req.body;
        
        // Validate status
        if (!["attending", "maybe", "declined"].includes(status)) {
            return res.status(400).json({
                errors: [{ message: "Invalid RSVP status" }]
            });
        }
        
        const event = await Event.findOne({ id: eventID });
        if (!event) {
            return res.status(404).json({
                errors: [{ message: "Event not found" }]
            });
        }
        
        const attendee = event.attendees?.find(
            a => a._id.toString() === attendeeId
        );
        
        if (!attendee) {
            return res.status(404).json({
                errors: [{ message: "Attendee not found" }]
            });
        }
        
        // Update status
        const oldStatus = attendee.status;
        attendee.status = status;
        
        // Update reminder preferences if provided
        if (reminderPreferences) {
            attendee.reminderPreferences = {
                enabled: reminderPreferences.enabled,
                timings: reminderPreferences.timings || ["24h", "1h"]
            };
            
            // Reschedule reminders
            await cancelReminders(eventID, attendeeId);
            if (
                reminderPreferences.enabled && 
                attendee.email &&
                (status === "attending" || status === "maybe")
            ) {
                await scheduleReminders(event, attendee);
            }
        }
        
        await event.save();
        
        // Send email notification
        if (attendee.email) {
            req.emailService.sendEmailFromTemplate({
                to: attendee.email,
                templateName: "rsvpUpdated",
                subject: i18next.t("email.rsvp.updated", { 
                    eventName: event.name 
                }),
                templateVariables: {
                    eventName: event.name,
                    oldStatus,
                    newStatus: status,
                    eventUrl: `https://${config.general.domain}/${event.id}`
                }
            });
        }
        
        return res.json({
            success: true,
            attendee: {
                id: attendee._id,
                name: attendee.name,
                status: attendee.status,
                reminderPreferences: attendee.reminderPreferences
            }
        });
    }
);
```

#### 2. Update Reminder Preferences

```typescript
// POST /event/:eventID/rsvp/:attendeeId/reminders
router.post(
    "/event/:eventID/rsvp/:attendeeId/reminders",
    async (req: Request, res: Response) => {
        const { eventID, attendeeId } = req.params;
        const { enabled, timings } = req.body;
        
        const event = await Event.findOne({ id: eventID });
        if (!event) {
            return res.status(404).json({
                errors: [{ message: "Event not found" }]
            });
        }
        
        const attendee = event.attendees?.find(
            a => a._id.toString() === attendeeId
        );
        
        if (!attendee || !attendee.email) {
            return res.status(404).json({
                errors: [{ message: "Attendee not found or no email" }]
            });
        }
        
        // Update preferences
        attendee.reminderPreferences = {
            enabled,
            timings: timings || ["24h", "1h"]
        };
        
        await event.save();
        
        // Reschedule reminders
        await cancelReminders(eventID, attendeeId);
        if (enabled && (attendee.status === "attending" || attendee.status === "maybe")) {
            await scheduleReminders(event, attendee);
        }
        
        return res.json({
            success: true,
            reminderPreferences: attendee.reminderPreferences
        });
    }
);
```

### Modified Endpoints

#### Update Event RSVP Handler

```typescript
// Modify existing POST /attendevent/:eventID
// Add support for status and reminder preferences in request body
```

---

## UI/UX Changes

### 1. RSVP Button Interface

**Current:**
```html
<!-- Single "Attend" button -->
<button class="btn btn-primary">I'm Going</button>
```

**Proposed:**
```html
<!-- Three-button interface -->
<div class="rsvp-buttons">
    <button 
        class="btn btn-rsvp btn-yes" 
        data-status="attending"
        :class="{ 'active': rsvpStatus === 'attending' }"
    >
        <i class="fas fa-check-circle"></i> Yes
    </button>
    
    <button 
        class="btn btn-rsvp btn-maybe" 
        data-status="maybe"
        :class="{ 'active': rsvpStatus === 'maybe' }"
    >
        <i class="fas fa-question-circle"></i> Maybe
    </button>
    
    <button 
        class="btn btn-rsvp btn-no" 
        data-status="declined"
        :class="{ 'active': rsvpStatus === 'declined' }"
    >
        <i class="fas fa-times-circle"></i> No
    </button>
</div>
```

**CSS Styling:**
```css
.rsvp-buttons {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 1rem;
}

.btn-rsvp {
    flex: 1;
    padding: 0.75rem 1rem;
    border: 2px solid var(--color-grey-80);
    background: white;
    color: var(--color-grey-60);
    transition: all 0.2s;
}

.btn-rsvp:hover {
    border-color: var(--color-purple);
    color: var(--color-purple);
}

.btn-yes.active {
    background: var(--color-purple);
    border-color: var(--color-purple);
    color: white;
}

.btn-maybe.active {
    background: var(--color-grey-90);
    border-color: var(--color-grey-70);
    color: var(--color-grey-60);
}

.btn-no.active {
    background: var(--color-red);
    border-color: var(--color-red);
    color: white;
}
```

### 2. Reminder Preferences Form

```html
<!-- Shown after RSVP or in attendee settings -->
<div class="reminder-preferences" x-show="rsvpStatus !== 'declined'">
    <div class="form-check">
        <input 
            type="checkbox" 
            id="enableReminders" 
            x-model="reminderPrefs.enabled"
            class="form-check-input"
        >
        <label for="enableReminders" class="form-check-label">
            <i class="fas fa-bell"></i> 
            {{t "views.event.reminders.enable"}}
        </label>
    </div>
    
    <div class="reminder-timings" x-show="reminderPrefs.enabled">
        <label class="form-label">
            {{t "views.event.reminders.when"}}
        </label>
        
        <div class="form-check">
            <input 
                type="checkbox" 
                value="24h" 
                x-model="reminderPrefs.timings"
                class="form-check-input"
            >
            <label class="form-check-label">
                {{t "views.event.reminders.24h"}}
            </label>
        </div>
        
        <div class="form-check">
            <input 
                type="checkbox" 
                value="1h" 
                x-model="reminderPrefs.timings"
                class="form-check-input"
            >
            <label class="form-check-label">
                {{t "views.event.reminders.1h"}}
            </label>
        </div>
        
        <small class="form-text text-muted">
            {{t "views.event.reminders.privacy"}}
        </small>
    </div>
</div>
```

### 3. Attendee List Display

```handlebars
{{! views/partials/attendeeList.handlebars }}

<div class="attendee-lists">
    {{#if attendees.attending.length}}
    <div class="attendee-section">
        <h6 class="attendee-section-title">
            <i class="fas fa-check-circle text-success"></i>
            {{t "views.event.attendees.going"}} ({{attendees.attending.length}})
        </h6>
        <ul class="attendee-list">
            {{#each attendees.attending}}
            <li class="attendee-item">
                <span class="attendee-name">{{this.name}}</span>
                {{#if this.number}}
                <span class="attendee-number">+{{this.number}}</span>
                {{/if}}
            </li>
            {{/each}}
        </ul>
    </div>
    {{/if}}
    
    {{#if attendees.maybe.length}}
    <div class="attendee-section">
        <h6 class="attendee-section-title">
            <i class="fas fa-question-circle text-muted"></i>
            {{t "views.event.attendees.maybe"}} ({{attendees.maybe.length}})
        </h6>
        <ul class="attendee-list">
            {{#each attendees.maybe}}
            <li class="attendee-item attendee-maybe">
                <span class="attendee-name">{{this.name}}</span>
            </li>
            {{/each}}
        </ul>
    </div>
    {{/if}}
</div>
```

### 4. Event Organizer Dashboard

Add summary statistics:
```handlebars
<div class="rsvp-summary">
    <div class="rsvp-stat">
        <div class="rsvp-stat-number">{{attendees.attending.length}}</div>
        <div class="rsvp-stat-label">{{t "views.event.stats.attending"}}</div>
    </div>
    <div class="rsvp-stat">
        <div class="rsvp-stat-number">{{attendees.maybe.length}}</div>
        <div class="rsvp-stat-label">{{t "views.event.stats.maybe"}}</div>
    </div>
    <div class="rsvp-stat">
        <div class="rsvp-stat-number">{{attendees.declined.length}}</div>
        <div class="rsvp-stat-label">{{t "views.event.stats.declined"}}</div>
    </div>
</div>
```

---

## ActivityPub Federation Changes

### 1. Support TentativeAccept Activity

**Incoming:**
```javascript
// In processInbox() - src/activitypub.js

if (req.body.type === "TentativeAccept") {
    _handleTentativeAcceptEvent(req, res);
}

function _handleTentativeAcceptEvent(req, res) {
    const { actor } = req.body;
    const recipient = getNoteRecipient(req.body);
    const eventID = getEventId(recipient);
    
    Event.findOne({ id: eventID }, function(_err, event) {
        if (!event) return res.sendStatus(404);
        
        // Verify this is for an event we sent
        const message = event.activityPubMessages.find(
            el => el.id === req.body.object
        );
        
        if (!message) return res.sendStatus(404);
        
        request({
            url: actor,
            headers: {
                Accept: activityPubContentType,
                "Content-Type": activityPubContentType,
                "User-Agent": `Gathio - ${domain}`
            }
        }, function(_error, _response, body) {
            body = JSON.parse(body);
            const attendeeName = body.preferredUsername || body.name || actor;
            
            // Check if already RSVP'd
            const existingAttendee = event.attendees.find(
                el => el.id === actor
            );
            
            if (existingAttendee) {
                existingAttendee.status = "maybe";
            } else {
                event.attendees.push({
                    name: attendeeName,
                    status: "maybe",
                    id: actor,
                    number: 1
                });
            }
            
            event.save().then(() => {
                // Send confirmation DM
                const jsonObject = {
                    "@context": "https://www.w3.org/ns/activitystreams",
                    type: "Note",
                    content: `Thanks for your tentative RSVP to ${event.name}! ` +
                             `You can change your status or remove yourself here: ` +
                             `https://${domain}/${event.id}`
                };
                
                sendDirectMessage(jsonObject, actor, event.id);
                return res.sendStatus(200);
            });
        });
    });
}
```

### 2. Support Reject Activity

```javascript
function _handleRejectEvent(req, res) {
    const { actor } = req.body;
    const recipient = getNoteRecipient(req.body);
    const eventID = getEventId(recipient);
    
    Event.findOne({ id: eventID }, function(_err, event) {
        if (!event) return res.sendStatus(404);
        
        // Similar to TentativeAccept, but set status to "declined"
        const existingAttendee = event.attendees.find(
            el => el.id === actor
        );
        
        if (existingAttendee) {
            existingAttendee.status = "declined";
            // Cancel any scheduled reminders
            cancelReminders(eventID, existingAttendee._id.toString());
        } else {
            event.attendees.push({
                name: attendeeName,
                status: "declined",
                id: actor,
                number: 1
            });
        }
        
        event.save().then(() => res.sendStatus(200));
    });
}
```

### 3. Update Question Poll

Modify the Question sent to new followers to include "Maybe" option:

```javascript
// In _handleFollow() - src/activitypub.js

const jsonObject = {
    "@context": "https://www.w3.org/ns/activitystreams",
    name: `RSVP to ${event.name}`,
    type: "Question",
    content: `Will you attend ${event.name}?`,
    oneOf: [
        {
            type: "Note",
            name: "Yes, and show me in the public list",
            replies: { type: "Collection", totalItems: 0 }
        },
        {
            type: "Note",
            name: "Maybe, and show me in the public list",  // NEW
            replies: { type: "Collection", totalItems: 0 }
        },
        {
            type: "Note",
            name: "Yes, but hide me from the public list",
            replies: { type: "Collection", totalItems: 0 }
        },
        {
            type: "Note",
            name: "Maybe, but hide me from the public list",  // NEW
            replies: { type: "Collection", totalItems: 0 }
        },
        {
            type: "Note",
            name: "No",  // NEW
            replies: { type: "Collection", totalItems: 0 }
        }
    ],
    endTime: event.start.toISOString()
};
```

### 4. Update Poll Response Handler

```javascript
// In handlePollResponse() - src/lib/activitypub.ts

export const handlePollResponse = async (req: Request, res: Response) => {
    const { name } = req.body.object as APObject;
    
    let status: RSVPStatus = "attending";
    let visibility: "public" | "private" = "public";
    
    if (name.includes("Maybe")) {
        status = "maybe";
    } else if (name.includes("No")) {
        status = "declined";
    }
    
    if (name.includes("hide me")) {
        visibility = "private";
    }
    
    // Create/update attendee with status
    const newAttendee = {
        name: attendeeName,
        status,
        id: attributedTo,
        number: 1,
        visibility
    };
    
    // ... rest of logic
};
```

---

## Implementation Plan

### Phase 1: Core RSVP Maybe (Week 1-2)

- [ ] Update Event model schema
- [ ] Create migration script
- [ ] Update RSVP handlers in routes/event.ts
- [ ] Add status parameter to RSVP endpoints
- [ ] Update ActivityPub handlers (TentativeAccept, Reject)
- [ ] Create unit tests for status logic

### Phase 2: UI Updates (Week 2-3)

- [ ] Design and implement three-button RSVP interface
- [ ] Update event page to show attendee sections
- [ ] Add status update modal/form
- [ ] Update translation strings
- [ ] Add CSS styling for status indicators
- [ ] Test responsive design

### Phase 3: Reminder System Core (Week 3-4)

- [ ] Create reminder.ts module
- [ ] Implement scheduling logic with node-schedule
- [ ] Add reminder preferences to schema
- [ ] Create reminder email template
- [ ] Implement job restoration on restart
- [ ] Add configuration options

### Phase 4: Reminder UI (Week 4-5)

- [ ] Create reminder preferences form
- [ ] Add to RSVP flow
- [ ] Create settings page for existing attendees
- [ ] Add unsubscribe functionality
- [ ] Test email delivery

### Phase 5: Testing & Polish (Week 5-6)

- [ ] Write comprehensive unit tests
- [ ] Create Cypress E2E tests
- [ ] Performance testing (large events)
- [ ] Load testing (many simultaneous reminders)
- [ ] Documentation updates
- [ ] User guide creation

### Phase 6: Deployment (Week 6)

- [ ] Database migration execution
- [ ] Production rollout
- [ ] Monitor error logs
- [ ] Gather user feedback
- [ ] Hotfix deployment as needed

---

## Testing Strategy

### Unit Tests

```typescript
// tests/unit/rsvp.test.ts

describe("RSVP Status Management", () => {
    test("should create attendee with attending status", async () => {
        const result = await handleRSVP({
            eventId: "test123",
            name: "John Doe",
            email: "john@example.com",
            status: "attending"
        });
        
        expect(result.status).toBe("attending");
    });
    
    test("should update existing RSVP from maybe to attending", async () => {
        // Create initial maybe RSVP
        await handleRSVP({
            eventId: "test123",
            name: "John Doe",
            email: "john@example.com",
            status: "maybe"
        });
        
        // Update to attending
        const result = await handleRSVP({
            eventId: "test123",
            name: "John Doe",
            email: "john@example.com",
            status: "attending"
        });
        
        expect(result.status).toBe("attending");
    });
    
    test("should not count maybe attendees toward capacity", async () => {
        // Event with capacity of 2
        const event = await Event.create({
            id: "test123",
            maxAttendees: 2,
            usersCanAttend: true
        });
        
        // Add 2 attending
        await handleRSVP({ eventId: "test123", status: "attending" });
        await handleRSVP({ eventId: "test123", status: "attending" });
        
        // Should allow maybe even at capacity
        const result = await handleRSVP({ 
            eventId: "test123", 
            status: "maybe" 
        });
        
        expect(result).toBeDefined();
    });
});

describe("Reminder Scheduling", () => {
    test("should schedule reminder 24h before event", async () => {
        const eventStart = moment().add(48, "hours");
        const event = await Event.create({
            id: "test123",
            start: eventStart.toDate(),
            timezone: "America/New_York"
        });
        
        const attendee = {
            name: "John",
            email: "john@example.com",
            reminderPreferences: {
                enabled: true,
                timings: ["24h"]
            }
        };
        
        await scheduleReminders(event, attendee);
        
        const jobs = event.reminderJobs.filter(
            j => j.attendeeId === attendee._id
        );
        
        expect(jobs).toHaveLength(1);
        expect(jobs[0].timing).toBe("24h");
        
        const expectedTime = eventStart.clone().subtract(24, "hours");
        expect(moment(jobs[0].scheduledFor).isSame(expectedTime, "minute")).toBe(true);
    });
    
    test("should not schedule reminder for declined attendees", async () => {
        const attendee = {
            status: "declined",
            reminderPreferences: { enabled: true, timings: ["24h"] }
        };
        
        await scheduleReminders(event, attendee);
        
        expect(event.reminderJobs).toHaveLength(0);
    });
});
```

### E2E Tests

```typescript
// cypress/e2e/rsvp-maybe.cy.ts

describe("RSVP Maybe Functionality", () => {
    beforeEach(() => {
        cy.visit("/test-event-id");
    });
    
    it("should allow user to RSVP as Maybe", () => {
        cy.get('[data-status="maybe"]').click();
        
        cy.get('input[name="attendeeName"]').type("Jane Doe");
        cy.get('input[name="attendeeEmail"]').type("jane@example.com");
        
        cy.get('button[type="submit"]').click();
        
        cy.contains("Thanks for your RSVP");
        cy.get(".attendee-section")
            .contains("Maybe")
            .parent()
            .should("contain", "Jane Doe");
    });
    
    it("should show reminder preferences form after RSVP", () => {
        cy.get('[data-status="attending"]').click();
        cy.get('input[name="attendeeName"]').type("John Doe");
        cy.get('input[name="attendeeEmail"]').type("john@example.com");
        cy.get('button[type="submit"]').click();
        
        cy.get("#enableReminders").should("be.visible");
        cy.get("#enableReminders").check();
        
        cy.get('input[value="24h"]').check();
        cy.get('input[value="1h"]').check();
        
        cy.contains("Save Preferences").click();
        cy.contains("Reminder preferences saved");
    });
    
    it("should allow changing RSVP status from Maybe to Yes", () => {
        // First RSVP as maybe
        cy.rsvp("maybe", "John Doe", "john@example.com");
        
        // Change to attending
        cy.get('[data-status="attending"]').click();
        cy.contains("RSVP updated");
        
        cy.get(".attendee-section")
            .contains("Going")
            .parent()
            .should("contain", "John Doe");
    });
});
```

---

## Security & Privacy Considerations

### 1. Email Privacy

- **Email Storage**: Emails only stored if user provides them
- **Reminder Opt-in**: Must explicitly enable reminders
- **Unsubscribe**: One-click unsubscribe in all reminder emails
- **Email Validation**: Validate email format before storage
- **No Sharing**: Emails never shared with other attendees or publicly

### 2. Reminder Security

- **Rate Limiting**: Limit reminder emails to prevent spam
- **Job Authentication**: Verify event/attendee still exist before sending
- **Token-based Unsubscribe**: Secure tokens for one-click unsubscribe
- **Past Event Check**: Don't send reminders for past events
- **Deleted Event Cleanup**: Cancel all reminders when event deleted

### 3. RSVP Status Privacy

- **Visibility Control**: Attendees can choose public/private visibility
- **"Declined" Hidden**: Declined RSVPs not shown publicly by default
- **Status Update Authentication**: Verify user owns RSVP before update
- **ActivityPub Privacy**: Respect visibility in federation

### 4. Data Retention

- **Reminder Jobs Cleanup**: Remove completed jobs after 7 days
- **Event Deletion**: Cancel all reminders when event auto-deletes
- **Failed Sends**: Log and cleanup failed reminder attempts

---

## Migration Strategy

### 1. Database Migration

```bash
# Run migration script
node migrations/001_add_rsvp_maybe_and_reminders.js

# Verify migration
# - All existing attendees have status = "attending"
# - reminderJobs array exists on all events
# - reminderPreferences exist on all attendees
```

### 2. Backward Compatibility

- Existing RSVP URLs continue to work
- Default status is "attending" if not specified
- Reminders disabled by default for existing attendees
- Old ActivityPub Accept messages still work

### 3. Rollout Strategy

1. **Beta Testing**: Deploy to staging environment
2. **Gradual Rollout**: Enable for new events first
3. **Migration Notice**: Email instance admins about changes
4. **Documentation**: Update user documentation
5. **Monitoring**: Track error rates and user feedback
6. **Full Rollout**: Enable for all events after 2 weeks

---

## Performance Considerations

### 1. Database Queries

**Optimization:**
- Index on `attendees.status` for faster filtering
- Index on `reminderJobs.scheduledFor` for job queries
- Use projection to limit data transfer

```typescript
// Efficient query for reminder jobs
const upcomingJobs = await Event.find(
    {
        "reminderJobs.sent": false,
        "reminderJobs.scheduledFor": { 
            $gte: new Date(),
            $lte: moment().add(1, "hour").toDate()
        }
    },
    {
        id: 1,
        name: 1,
        start: 1,
        location: 1,
        "attendees.name": 1,
        "attendees.email": 1,
        "attendees.status": 1,
        reminderJobs: 1
    }
);
```

### 2. Memory Management

**Scheduled Jobs:**
- Limit active jobs in memory (max 10,000)
- Paginate job restoration on startup
- Use job pooling for large batches

```typescript
// Restore jobs in batches
async function restoreReminderJobs() {
    const batchSize = 100;
    let skip = 0;
    let hasMore = true;
    
    while (hasMore) {
        const events = await Event.find(
            { "reminderJobs.sent": false },
            { id: 1, reminderJobs: 1, attendees: 1 }
        )
        .skip(skip)
        .limit(batchSize);
        
        for (const event of events) {
            // Restore jobs for this event
        }
        
        skip += batchSize;
        hasMore = events.length === batchSize;
    }
}
```

### 3. Email Sending

**Rate Limiting:**
- Batch reminder sends (100 emails per batch)
- Delay between batches (5 seconds)
- Retry failed sends with exponential backoff

```typescript
async function sendReminderBatch(reminders: Reminder[]) {
    const batchSize = 100;
    
    for (let i = 0; i < reminders.length; i += batchSize) {
        const batch = reminders.slice(i, i + batchSize);
        
        await Promise.all(
            batch.map(r => sendReminder(r).catch(err => {
                addToLog("sendReminder", "error", err.message);
            }))
        );
        
        // Wait 5 seconds between batches
        if (i + batchSize < reminders.length) {
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }
}
```

---

## Open Questions

1. **Should "Maybe" attendees count toward event capacity?**
   - **Proposed**: No, only "attending" counts
   - **Rationale**: Allows for oversubscription buffer

2. **Should reminder preferences be per-event or global?**
   - **Proposed**: Per-event for v1, global preferences in v2
   - **Rationale**: Simpler implementation, more flexibility

3. **What happens to reminders if event time changes?**
   - **Proposed**: Cancel and reschedule all reminders
   - **Alternative**: Send "event updated" email instead

4. **Should we send a "last chance" reminder?**
   - **Proposed**: Not in v1
   - **Consideration**: Add 15-minute reminder in v2

5. **How to handle timezone changes?**
   - **Proposed**: Recalculate all reminder times
   - **Implementation**: Trigger on event update

---

## Alternatives Considered

### Alternative 1: Simple Checkbox Instead of Three Buttons

**Rejected because:**
- Less clear user intent
- Harder to represent "declined"
- Less discoverable

### Alternative 2: SMS Reminders

**Deferred to v2 because:**
- Requires phone number storage (privacy concern)
- SMS service costs
- International complexity
- Email covers 90% of use cases

### Alternative 3: Calendar App Integration

**Deferred because:**
- Requires OAuth integration
- Platform-specific implementations
- ActivityPub already provides iCal export
- Out of scope for this feature

### Alternative 4: Push Notifications

**Deferred because:**
- Requires PWA implementation (see separate design doc)
- Service worker complexity
- Browser permission management
- Email is more universal

---

## Success Metrics

### Quantitative Metrics

1. **Adoption Rate**
   - Target: 40% of RSVPs use "maybe" or "declined" within 3 months
   - Target: 60% of attendees enable reminders within 3 months

2. **Reminder Effectiveness**
   - Target: <1% bounce rate for reminder emails
   - Target: >95% delivery rate
   - Target: <0.5% unsubscribe rate

3. **Performance**
   - Reminder sends: <2s average processing time
   - Database queries: <100ms for status filtering
   - Zero reminder job failures on restart

4. **User Experience**
   - Page load time impact: <50ms added latency
   - Mobile usability score: >90/100
   - Zero critical bugs within first month

### Qualitative Metrics

1. **User Feedback**
   - Survey organizers on planning confidence
   - Survey attendees on reminder usefulness
   - Monitor support tickets for confusion

2. **ActivityPub Compatibility**
   - Test with major platforms (Mastodon, Pleroma, Friendica)
   - Monitor federation errors
   - Track TentativeAccept/Reject activity adoption

---

## Appendix

### Translation Strings

```json
{
  "views.event.rsvp.yes": "I'm Going",
  "views.event.rsvp.maybe": "Maybe",
  "views.event.rsvp.no": "Can't Go",
  "views.event.attendees.going": "Going",
  "views.event.attendees.maybe": "Interested",
  "views.event.attendees.declined": "Can't Attend",
  "views.event.reminders.enable": "Send me email reminders",
  "views.event.reminders.when": "When should we remind you?",
  "views.event.reminders.24h": "24 hours before",
  "views.event.reminders.12h": "12 hours before",
  "views.event.reminders.3h": "3 hours before",
  "views.event.reminders.1h": "1 hour before",
  "views.event.reminders.privacy": "We'll only send reminders to the email you provided. Unsubscribe anytime.",
  "email.reminder.subject": "Reminder: {{eventName}} is coming up",
  "email.rsvp.updated": "Your RSVP for {{eventName}} has been updated"
}
```

### Email Templates

```handlebars
{{! views/emails/eventReminder/html.handlebars }}
<h2>{{t "email.reminder.heading" eventName=eventName}}</h2>

<p>{{t "email.reminder.intro" timing=timing}}</p>

<div class="event-details">
    <h3>{{eventName}}</h3>
    <p><strong>{{t "email.when"}}:</strong> {{eventStart}}</p>
    <p><strong>{{t "email.where"}}:</strong> {{eventLocation}}</p>
</div>

<p>{{t "email.reminder.status" rsvpStatus=rsvpStatus}}</p>

<a href="{{eventUrl}}" class="button">{{t "email.viewevent"}}</a>

<p class="small">
    {{t "email.reminder.unsubscribe"}} 
    <a href="{{unsubscribeUrl}}">{{t "email.unsubscribe"}}</a>
</p>
```

---

**End of Document**
