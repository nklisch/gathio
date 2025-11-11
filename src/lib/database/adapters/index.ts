/**
 * Database Adapters - Mongoose-like interface over Prisma
 * 
 * This module provides a clean adapter layer that mimics Mongoose's API
 * while using Prisma under the hood. This allows for minimal code changes
 * during migration while maintaining strong typing.
 */

export { EventGroupDocument, EventGroupModel } from './EventGroupModel.js';
export { EventDocument, EventModel } from './EventModel.js';
export { LogDocument, LogModel } from './LogModel.js';
export { MagicLinkAction, MagicLinkDocument, MagicLinkModel } from './MagicLinkModel.js';

// Re-export types for convenience
export type {
    ActivityPubMessage, Attendee,
    Comment, Follower, Reply, Subscriber
} from '../types.js';

