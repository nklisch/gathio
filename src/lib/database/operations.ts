import { EventGroupDocument, EventGroupModel } from './adapters/EventGroupModel.js';
import { EventDocument, EventModel } from './adapters/EventModel.js';
import { Attendee, Comment, Follower, Reply, Subscriber } from './types.js';

// ============================================================================
// JSON PARSERS - exported for compatibility
// ============================================================================

export function parseAttendees(json: any): Attendee[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

export function parseComments(json: any): Comment[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

export function parseFollowers(json: any): Follower[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

export function parseActivityPubMessages(json: any): any[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

export function parseSubscribers(json: any): Subscriber[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

// ============================================================================
// EVENT HELPERS - Attendees
// ============================================================================

export async function addAttendeeToEvent(eventId: string, attendee: Attendee): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const attendees = event.attendees ?? [];
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { attendees: [...attendees, attendee] },
    { new: true }
  ) as EventDocument;
}

export async function removeAttendeeFromEvent(eventId: string, removalPassword: string): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const attendees = event.attendees ?? [];
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { attendees: attendees.filter(a => a.removalPassword !== removalPassword) },
    { new: true }
  ) as EventDocument;
}

export async function removeAttendeeById(eventId: string, attendeeId: string): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const attendees = event.attendees ?? [];
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { attendees: attendees.filter(a => a._id !== attendeeId) },
    { new: true }
  ) as EventDocument;
}

// ============================================================================
// EVENT HELPERS - Comments
// ============================================================================

export async function addCommentToEvent(eventId: string, comment: Comment): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const comments = event.comments ?? [];
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { comments: [...comments, comment] },
    { new: true }
  ) as EventDocument;
}

export async function removeCommentFromEvent(eventId: string, commentId: string): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const comments = event.comments ?? [];
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { comments: comments.filter(c => c.id !== commentId) },
    { new: true }
  ) as EventDocument;
}

export async function addReplyToComment(eventId: string, commentId: string, reply: Reply): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const comments = event.comments ?? [];
  const updatedComments = comments.map(c => 
    c.id === commentId 
      ? { ...c, replies: [...(c.replies ?? []), reply] }
      : c
  );
  
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { comments: updatedComments },
    { new: true }
  ) as EventDocument;
}

export async function removeReplyFromComment(eventId: string, commentId: string, replyId: string): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const comments = event.comments ?? [];
  const updatedComments = comments.map(c => 
    c.id === commentId 
      ? { ...c, replies: (c.replies ?? []).filter(r => r.id !== replyId) }
      : c
  );
  
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { comments: updatedComments },
    { new: true }
  ) as EventDocument;
}

// ============================================================================
// EVENT HELPERS - Followers
// ============================================================================

export async function addFollowerToEvent(eventId: string, follower: Follower): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const followers = event.followers ?? [];
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { followers: [...followers, follower] },
    { new: true }
  ) as EventDocument;
}

export async function removeFollowerFromEvent(eventId: string, actorId: string): Promise<EventDocument> {
  const event = await EventModel.findOne({ id: eventId });
  if (!event) throw new Error(`Event ${eventId} not found`);
  
  const followers = event.followers ?? [];
  return await EventModel.findOneAndUpdate(
    { id: eventId },
    { followers: followers.filter(f => f.actorId !== actorId) },
    { new: true }
  ) as EventDocument;
}

// ============================================================================
// EVENT GROUP HELPERS - Subscribers
// ============================================================================

export async function addSubscriberToEventGroup(eventGroupId: string, subscriber: Subscriber): Promise<EventGroupDocument> {
  const eventGroup = await EventGroupModel.findOne({ id: eventGroupId });
  if (!eventGroup) throw new Error(`EventGroup ${eventGroupId} not found`);
  
  const subscribers = eventGroup.subscribers ?? [];
  return await EventGroupModel.findOneAndUpdate(
    { id: eventGroupId },
    { subscribers: [...subscribers, subscriber] },
    { new: true }
  ) as EventGroupDocument;
}

export async function removeSubscriberFromEventGroup(eventGroupId: string, email: string): Promise<EventGroupDocument> {
  const eventGroup = await EventGroupModel.findOne({ id: eventGroupId });
  if (!eventGroup) throw new Error(`EventGroup ${eventGroupId} not found`);
  
  const subscribers = eventGroup.subscribers ?? [];
  return await EventGroupModel.findOneAndUpdate(
    { id: eventGroupId },
    { subscribers: subscribers.filter(s => s.email !== email) },
    { new: true }
  ) as EventGroupDocument;
}

// ============================================================================
// SEARCH HELPERS
// ============================================================================

export async function findAttendeeByRemovalPassword(
  removalPassword: string
): Promise<{ event: EventDocument; attendee: Attendee } | null> {
  const events = await EventModel.find();
  
  for (const event of events) {
    const attendees = event.attendees ?? [];
    const attendee = attendees.find(a => a.removalPassword === removalPassword);
    if (attendee) {
      return { event, attendee };
    }
  }
  
  return null;
}

export async function findEventByAttendeeId(
  attendeeId: string
): Promise<{ event: EventDocument; attendee: Attendee } | null> {
  const events = await EventModel.find();
  
  for (const event of events) {
    const attendees = event.attendees ?? [];
    const attendee = attendees.find(a => a.id === attendeeId);
    if (attendee) {
      return { event, attendee };
    }
  }
  
  return null;
}

export async function findCommentById(
  commentId: string
): Promise<{ event: EventDocument; comment: Comment } | null> {
  const events = await EventModel.find();
  
  for (const event of events) {
    const comments = event.comments ?? [];
    const comment = comments.find(c => c.id === commentId);
    if (comment) {
      return { event, comment };
    }
  }
  
  return null;
}
