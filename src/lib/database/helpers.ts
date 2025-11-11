/**
 * @deprecated This file is deprecated. Use the new adapter layer instead.
 * 
 * Import from './lib/database' or './lib/database/operations' instead:
 * 
 * OLD:
 *   import { addAttendeeToEvent } from './lib/database/helpers';
 * 
 * NEW:
 *   import { addAttendeeToEvent } from './lib/database';
 *   // or
 *   import { addAttendeeToEvent } from './lib/database/operations';
 * 
 * See ./lib/database/README.md for full documentation.
 */

// Re-export from the new location for backwards compatibility
export {
  addAttendeeToEvent, addCommentToEvent, addFollowerToEvent, addReplyToComment, addSubscriberToEventGroup, findAttendeeByRemovalPassword, findCommentById, findEventByAttendeeId, parseActivityPubMessages, parseAttendees,
  parseComments,
  parseFollowers, parseSubscribers, removeAttendeeById, removeAttendeeFromEvent, removeCommentFromEvent, removeFollowerFromEvent, removeReplyFromComment, removeSubscriberFromEventGroup
} from './operations.js';

