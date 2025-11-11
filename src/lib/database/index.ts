/**
 * Database Module - Clean Adapter Layer
 * 
 * This module provides a Mongoose-like interface over Prisma, allowing for
 * minimal code changes during migration while maintaining strong typing.
 * 
 * Usage:
 * ```typescript
 * import { EventModel, EventGroupModel, MagicLinkModel, LogModel } from './lib/database';
 * 
 * // Mongoose-like API:
 * const event = await EventModel.findOne({ id: eventId });
 * const events = await EventModel.find({ showOnPublicList: true });
 * 
 * // Create with save pattern:
 * const newEvent = EventModel.create({ id: 'abc', name: 'Test', ... });
 * await newEvent.save();
 * 
 * // Update:
 * await EventModel.findOneAndUpdate({ id: eventId }, { name: 'Updated' });
 * 
 * // Delete:
 * await EventModel.deleteOne({ id: eventId });
 * ```
 */

// Models
export { EventGroupDocument, EventGroupModel } from './adapters/EventGroupModel.js';
export { EventDocument, EventModel } from './adapters/EventModel.js';
export { LogDocument, LogModel } from './adapters/LogModel.js';
export { MagicLinkAction, MagicLinkDocument, MagicLinkModel } from './adapters/MagicLinkModel.js';

// Types
export type {
    ActivityPubMessage, Attendee,
    Comment, Follower, Reply, Subscriber
} from './types.js';

// Helper Operations
export {

    // Event - Attendees
    addAttendeeToEvent,
    // Event - Comments
    addCommentToEvent,
    // Event - Followers
    addFollowerToEvent, addReplyToComment,
    // EventGroup - Subscribers
    addSubscriberToEventGroup,
    // Search
    findAttendeeByRemovalPassword, findCommentById, findEventByAttendeeId, parseActivityPubMessages,
    // Parsers
    parseAttendees,
    parseComments,
    parseFollowers, parseSubscribers, removeAttendeeById, removeAttendeeFromEvent, removeCommentFromEvent, removeFollowerFromEvent, removeReplyFromComment, removeSubscriberFromEventGroup
} from './operations.js';

// Client (for advanced usage)
export { getPrismaClient } from './client.js';
