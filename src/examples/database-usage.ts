/**
 * Example Usage of Database Adapter Layer
 * 
 * This file demonstrates how to use the new Mongoose-like adapter layer
 * for database operations.
 */

import {
    EventGroupModel,
    EventModel,
    LogModel,
    MagicLinkModel,
    addAttendeeToEvent,
    addCommentToEvent,
    removeAttendeeFromEvent,
    type Attendee,
    type Comment
} from '../lib/database/index.js';

// ============================================================================
// EXAMPLE 1: Finding Events
// ============================================================================

async function exampleFindEvents() {
  // Find a single event by ID
  const event = await EventModel.findOne({ id: 'abc123' });
  if (!event) {
    console.log('Event not found');
    return;
  }
  
  // Find all public events
  const publicEvents = await EventModel.find({ showOnPublicList: true });
  console.log(`Found ${publicEvents.length} public events`);
  
  // Find events ending before a certain date
  const oldDate = new Date('2024-01-01');
  const oldEvents = await EventModel.find({ 
    end: { $lte: oldDate } 
  });
  
  // Find with sorting and limit
  const recentEvents = await EventModel.findWithSort(
    { showOnPublicList: true },
    { start: 1 },  // Sort by start date ascending
    50  // Limit to 50 results
  );
  
  return event;
}

// ============================================================================
// EXAMPLE 2: Creating Events (Mongoose-like pattern)
// ============================================================================

async function exampleCreateEvent() {
  const eventData = {
    id: 'new-event-123',
    type: 'event',
    name: 'Community Meetup',
    location: '123 Main St',
    start: new Date('2025-12-01T18:00:00Z'),
    end: new Date('2025-12-01T20:00:00Z'),
    timezone: 'America/New_York',
    description: 'A community gathering',
    creatorEmail: 'organizer@example.com',
    hostName: 'John Organizer',
    editToken: 'secret-edit-token-32-chars-long',
    usersCanAttend: true,
    showUsersList: true,
    usersCanComment: true,
    showOnPublicList: true,
  };
  
  // Mongoose-like create with save
  const newEvent = EventModel.create(eventData);
  await newEvent.save();
  
  console.log('Event created!');
  return newEvent;
}

// ============================================================================
// EXAMPLE 3: Updating Events
// ============================================================================

async function exampleUpdateEvent(eventId: string) {
  // Update and get the updated document back
  const updated = await EventModel.findOneAndUpdate(
    { id: eventId },
    { 
      name: 'Updated Event Name',
      firstLoad: false 
    },
    { new: true }  // Return updated document
  );
  
  if (!updated) {
    console.log('Event not found');
    return;
  }
  
  console.log('Event updated:', updated.name);
  return updated;
}

// ============================================================================
// EXAMPLE 4: Working with Attendees
// ============================================================================

async function exampleManageAttendees(eventId: string) {
  // Add an attendee using helper function
  const attendee: Attendee = {
    _id: 'attendee-123',
    name: 'Jane Smith',
    email: 'jane@example.com',
    removalPassword: 'secret-removal-password',
    status: 'attending',
    visibility: 'public',
    created: new Date().toISOString(),
  };
  
  await addAttendeeToEvent(eventId, attendee);
  console.log('Attendee added');
  
  // Remove an attendee by removal password
  await removeAttendeeFromEvent(eventId, 'secret-removal-password');
  console.log('Attendee removed');
  
  // Or manually update attendees array
  const event = await EventModel.findOne({ id: eventId });
  if (event) {
    const attendees = event.attendees ?? [];
    const updated = await EventModel.findOneAndUpdate(
      { id: eventId },
      { attendees: [...attendees, attendee] }
    );
  }
}

// ============================================================================
// EXAMPLE 5: Working with Comments
// ============================================================================

async function exampleManageComments(eventId: string) {
  const comment: Comment = {
    id: 'comment-123',
    author: 'Bob User',
    content: 'Looking forward to this event!',
    timestamp: new Date().toISOString(),
    replies: [],
  };
  
  await addCommentToEvent(eventId, comment);
  console.log('Comment added');
}

// ============================================================================
// EXAMPLE 6: Event Groups
// ============================================================================

async function exampleEventGroups() {
  // Create an event group
  const group = EventGroupModel.create({
    id: 'group-123',
    name: 'Monthly Meetups',
    description: 'Our regular monthly community meetups',
    creatorEmail: 'organizer@example.com',
    hostName: 'Community Organizers',
    editToken: 'group-edit-token-32-chars-here',
    showOnPublicList: true,
  });
  
  await group.save();
  
  // Find event group
  const foundGroup = await EventGroupModel.findOne({ id: 'group-123' });
  
  // Find all public groups
  const publicGroups = await EventGroupModel.find({ 
    showOnPublicList: true 
  });
  
  return foundGroup;
}

// ============================================================================
// EXAMPLE 7: Magic Links
// ============================================================================

async function exampleMagicLinks() {
  // Create a magic link
  const magicLink = MagicLinkModel.create({
    email: 'user@example.com',
    token: 'unique-token-here',
    expiryTime: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    permittedActions: ['createEvent'],
  });
  
  await magicLink.save();
  
  // Find valid magic links
  const validLink = await MagicLinkModel.findOne({
    token: 'unique-token-here',
    expiryTime: { $gt: new Date() }
  });
  
  // Delete expired magic links
  await MagicLinkModel.deleteMany({
    expiryTime: { $lt: new Date() }
  });
}

// ============================================================================
// EXAMPLE 8: Logging
// ============================================================================

async function exampleLogging() {
  const log = LogModel.create({
    status: 'success',
    process: 'event-creation',
    message: 'Event created successfully',
    timestamp: new Date(),
  });
  
  await log.save();
}

// ============================================================================
// EXAMPLE 9: Deleting
// ============================================================================

async function exampleDelete(eventId: string) {
  // Delete a single event
  const result = await EventModel.deleteOne({ id: eventId });
  console.log(`Deleted ${result.deletedCount} event(s)`);
  
  // Delete multiple old events
  const oldDate = new Date('2023-01-01');
  const bulkResult = await EventModel.deleteMany({
    end: { $lte: oldDate }
  });
  console.log(`Deleted ${bulkResult.deletedCount} old events`);
}

// ============================================================================
// EXAMPLE 10: Complex Queries with Relations
// ============================================================================

async function exampleRelations(groupDbId: number) {
  // Find events with their event group included
  const eventsWithGroup = await EventModel.findWithEventGroup({
    eventGroupId: groupDbId
  });
  
  for (const event of eventsWithGroup) {
    console.log(`Event: ${event.name}`);
    if (event.eventGroup) {
      console.log(`  Group: ${event.eventGroup.name}`);
    }
  }
}

// Export examples
export {
    exampleCreateEvent, exampleDelete, exampleEventGroups, exampleFindEvents, exampleLogging, exampleMagicLinks, exampleManageAttendees,
    exampleManageComments, exampleRelations, exampleUpdateEvent
};

