import crypto from "crypto";
// @ts-expect-error - niceware doesn't have types
import niceware from "niceware";
import { addToLog } from "../helpers.js";
import Event, {
  IAttendee,
  IEvent,
  ReminderTiming,
  RSVPStatus,
} from "../models/Event.js";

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
  actorId?: string; // For ActivityPub RSVPs
}

export interface ProvisionedAttendee {
  removalPassword: string;
  freeSpots?: number;
}

export interface ConfirmAttendeeRequest {
  eventId: string;
  removalPassword: string;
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

export interface ConfirmAttendeeResult {
  attendee: IAttendee;
  eventName: string;
}

/**
 * Generate a removal password for an attendee (hex format)
 */
export function generateRemovalPassword(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Generate a human-readable removal password using niceware
 */
export function generateReadableRemovalPassword(): string {
  return niceware.generatePassphrase(6).join("-");
}

/**
 * Provision a placeholder attendee with a removal password.
 * This is the first step of the two-step RSVP flow.
 * @param eventId - The event ID
 * @returns The removal password and available spots
 */
export async function provisionAttendee(
  eventId: string,
): Promise<ProvisionedAttendee> {
  const event = await Event.findOne({ id: eventId });

  if (!event) {
    throw new Error("Event not found");
  }

  if (!event.usersCanAttend) {
    throw new Error("RSVPs not enabled for this event");
  }

  const removalPassword = generateReadableRemovalPassword();
  const newAttendee: Partial<IAttendee> = {
    status: "provisioned",
    removalPassword,
    created: new Date(),
  };

  if (!event.attendees) {
    event.attendees = [];
  }

  event.attendees.push(newAttendee as IAttendee);
  await event.save();

  addToLog(
    "provisionAttendee",
    "success",
    `Attendee provisioned for event ${eventId}`,
  );

  // Calculate free spots
  let freeSpots: number | undefined;
  if (event.maxAttendees !== null && event.maxAttendees !== undefined) {
    const currentAttending = event.attendees.reduce(
      (acc, a) => acc + (a.status === "attending" ? a.number || 1 : 0),
      0,
    );
    freeSpots = event.maxAttendees - currentAttending;
  }

  return { removalPassword, freeSpots };
}

/**
 * Confirm a provisioned attendee with full details.
 * This is the second step of the two-step RSVP flow.
 * @param request - The confirmation request data
 * @returns The confirmed attendee and event name
 */
export async function confirmAttendee(
  request: ConfirmAttendeeRequest,
): Promise<ConfirmAttendeeResult> {
  const event = await Event.findOne({
    id: request.eventId,
    "attendees.removalPassword": request.removalPassword,
  });

  if (!event) {
    throw new Error("Event not found or invalid removal password");
  }

  const attendee = event.attendees?.find(
    (a) => a.removalPassword === request.removalPassword,
  );

  if (!attendee) {
    throw new Error("Attendee not found");
  }

  // Validate status
  const validStatuses: RSVPStatus[] = ["attending", "maybe", "declined"];
  if (!validStatuses.includes(request.status)) {
    throw new Error(`Invalid RSVP status: ${request.status}`);
  }

  // Check capacity (only for "attending" status)
  if (request.status === "attending" && event.maxAttendees) {
    const currentAttending =
      event.attendees?.reduce(
        (acc, a) => acc + (a.status === "attending" ? a.number || 1 : 0),
        0,
      ) || 0;

    const requestedNumber = request.number || 1;
    if (currentAttending + requestedNumber > event.maxAttendees) {
      throw new Error("Event is at capacity");
    }
  }

  // Update attendee details
  attendee.name = request.name;
  attendee.status = request.status;
  attendee.email = request.email;
  attendee.number = request.number || 1;
  attendee.visibility = request.visibility || "public";

  if (request.reminders) {
    attendee.reminderPreferences = {
      enabled: request.reminders.enabled,
      timings: request.reminders.timings || [],
    };
  }

  await event.save();

  addToLog(
    "confirmAttendee",
    "success",
    `Attendee ${request.name} confirmed with status ${request.status} for event ${request.eventId}`,
  );

  return { attendee, eventName: event.name };
}

/**
 * Update an attendee's RSVP status using their removal password.
 * @param eventId - The event ID
 * @param removalPassword - The attendee's removal password
 * @param newStatus - The new RSVP status (or "remove" to delete)
 * @returns The updated attendee (or null if removed)
 */
export async function updateStatusByPassword(
  eventId: string,
  removalPassword: string,
  newStatus: RSVPStatus | "remove",
): Promise<IAttendee | null> {
  const event = await Event.findOne({
    id: eventId,
    "attendees.removalPassword": removalPassword,
  });

  if (!event) {
    throw new Error("Event not found or invalid removal password");
  }

  const attendee = event.attendees?.find(
    (a) => a.removalPassword === removalPassword,
  );

  if (!attendee) {
    throw new Error("Attendee not found");
  }

  // Handle removal
  if (newStatus === "remove") {
    event.attendees = event.attendees?.filter(
      (a) => a.removalPassword !== removalPassword,
    );
    await event.save();

    addToLog(
      "updateStatusByPassword",
      "success",
      `Attendee ${attendee.name} removed from event ${eventId}`,
    );

    return null;
  }

  // Validate new status
  const validStatuses: RSVPStatus[] = ["attending", "maybe", "declined"];
  if (!validStatuses.includes(newStatus)) {
    throw new Error(`Invalid RSVP status: ${newStatus}`);
  }

  // Check capacity if changing to "attending"
  if (newStatus === "attending" && event.maxAttendees) {
    const currentAttending =
      event.attendees
        ?.filter(
          (a) =>
            a.status === "attending" && a.removalPassword !== removalPassword,
        )
        .reduce((acc, a) => acc + (a.number || 1), 0) || 0;

    const requestedNumber = attendee.number || 1;
    if (currentAttending + requestedNumber > event.maxAttendees) {
      throw new Error("Event is at capacity");
    }
  }

  const oldStatus = attendee.status;
  attendee.status = newStatus;

  await event.save();

  addToLog(
    "updateStatusByPassword",
    "success",
    `Updated RSVP status for ${attendee.name} from ${oldStatus} to ${newStatus} for event ${eventId}`,
  );

  return attendee;
}

/**
 * Remove an attendee using only their removal password.
 * @param eventId - The event ID
 * @param removalPassword - The attendee's removal password
 * @returns The removed attendee's info
 */
export async function removeByPassword(
  eventId: string,
  removalPassword: string,
): Promise<IAttendee> {
  const event = await Event.findOne({
    id: eventId,
    "attendees.removalPassword": removalPassword,
  });

  if (!event) {
    throw new Error("Event not found or invalid removal password");
  }

  const attendee = event.attendees?.find(
    (a) => a.removalPassword === removalPassword,
  );

  if (!attendee) {
    throw new Error("Attendee not found");
  }

  // Store attendee info before removal (convert to plain object)
  // Use type assertion for Mongoose subdocument method
  const attendeeWithToObject = attendee as IAttendee & {
    toObject?: () => IAttendee;
  };
  const removedAttendee = attendeeWithToObject.toObject
    ? attendeeWithToObject.toObject()
    : { ...attendee };

  event.attendees = event.attendees?.filter(
    (a) => a.removalPassword !== removalPassword,
  );

  await event.save();

  addToLog(
    "removeByPassword",
    "success",
    `Removed attendee ${attendee.name} from event ${eventId}`,
  );

  return removedAttendee as IAttendee;
}

/**
 * Handle RSVP creation or update
 * @param request - The RSVP request data
 * @returns The created or updated attendee
 */
export async function handleRSVP(request: RSVPRequest): Promise<IAttendee> {
  const event = await Event.findOne({ id: request.eventId });

  if (!event) {
    throw new Error("Event not found");
  }

  if (!event.usersCanAttend) {
    throw new Error("RSVPs not enabled for this event");
  }

  // Validate status
  const validStatuses: RSVPStatus[] = ["attending", "maybe", "declined"];
  if (!validStatuses.includes(request.status)) {
    throw new Error(`Invalid RSVP status: ${request.status}`);
  }

  // Check capacity (only for "attending", not "maybe" or "declined")
  if (request.status === "attending" && event.maxAttendees) {
    const currentAttending =
      event.attendees?.filter((a) => a.status === "attending").length || 0;

    if (currentAttending >= event.maxAttendees) {
      throw new Error("Event is at capacity");
    }
  }

  // Check for existing RSVP by email or ActivityPub ID
  let attendee = event.attendees?.find((a) => {
    if (request.email && a.email === request.email) return true;
    if (request.actorId && a.id === request.actorId) return true;
    return false;
  });

  if (attendee) {
    // Update existing RSVP
    const oldStatus = attendee.status;
    attendee.status = request.status;

    // Update other fields
    if (request.number !== undefined) {
      attendee.number = request.number;
    }

    // Update reminder preferences if provided
    if (request.reminders) {
      attendee.reminderPreferences = {
        enabled: request.reminders.enabled,
        timings: request.reminders.timings || ["24h", "1h"],
      };
    }

    addToLog(
      "handleRSVP",
      "info",
      `Updated RSVP for ${attendee.name} from ${oldStatus} to ${request.status} for event ${request.eventId}`,
    );
  } else {
    // Create new attendee
    const removalPassword = generateRemovalPassword();
    const newAttendee: Partial<IAttendee> = {
      name: request.name,
      status: request.status,
      email: request.email,
      number: request.number || 1,
      visibility: request.visibility || "public",
      removalPassword,
      created: new Date(),
      reminderPreferences: {
        enabled: request.reminders?.enabled || false,
        timings: request.reminders?.timings || [],
      },
    };

    // Add ActivityPub ID if provided
    if (request.actorId) {
      newAttendee.id = request.actorId;
    }

    if (!event.attendees) {
      event.attendees = [];
    }

    event.attendees.push(newAttendee as IAttendee);
    attendee = event.attendees[event.attendees.length - 1];

    addToLog(
      "handleRSVP",
      "success",
      `Created new RSVP for ${request.name} with status ${request.status} for event ${request.eventId}`,
    );
  }

  await event.save();

  return attendee;
}

/**
 * Update an existing attendee's RSVP status
 * @param eventId - The event ID
 * @param attendeeId - The attendee's MongoDB _id
 * @param newStatus - The new RSVP status
 * @returns The updated attendee
 */
export async function updateRSVPStatus(
  eventId: string,
  attendeeId: string,
  newStatus: RSVPStatus,
): Promise<IAttendee> {
  const event = await Event.findOne({ id: eventId });

  if (!event) {
    throw new Error("Event not found");
  }

  const attendee = event.attendees?.find(
    (a) => a._id.toString() === attendeeId,
  );

  if (!attendee) {
    throw new Error("Attendee not found");
  }

  // Validate new status
  const validStatuses: RSVPStatus[] = ["attending", "maybe", "declined"];
  if (!validStatuses.includes(newStatus)) {
    throw new Error(`Invalid RSVP status: ${newStatus}`);
  }

  // Check capacity if changing to "attending"
  if (newStatus === "attending" && event.maxAttendees) {
    const currentAttending =
      event.attendees?.filter(
        (a) => a.status === "attending" && a._id.toString() !== attendeeId,
      ).length || 0;

    if (currentAttending >= event.maxAttendees) {
      throw new Error("Event is at capacity");
    }
  }

  const oldStatus = attendee.status;
  attendee.status = newStatus;

  await event.save();

  addToLog(
    "updateRSVPStatus",
    "success",
    `Updated RSVP status for ${attendee.name} from ${oldStatus} to ${newStatus} for event ${eventId}`,
  );

  return attendee;
}

/**
 * Get attendees grouped by their RSVP status
 * @param event - The event document
 * @param includePrivate - Whether to include private attendees
 * @returns Object with attendees grouped by status
 */
export function getAttendeesByStatus(
  event: IEvent,
  includePrivate: boolean = false,
): Record<RSVPStatus, IAttendee[]> {
  const byStatus: Record<RSVPStatus, IAttendee[]> = {
    attending: [],
    maybe: [],
    declined: [],
    provisioned: [],
  };

  event.attendees?.forEach((attendee) => {
    if (includePrivate || attendee.visibility === "public") {
      byStatus[attendee.status].push(attendee);
    }
  });

  return byStatus;
}

/**
 * Get RSVP counts by status
 * @param event - The event document
 * @returns Object with counts for each status
 */
export function getRSVPCounts(event: IEvent): Record<RSVPStatus, number> {
  const counts: Record<RSVPStatus, number> = {
    attending: 0,
    maybe: 0,
    declined: 0,
    provisioned: 0,
  };

  event.attendees?.forEach((attendee) => {
    counts[attendee.status]++;
  });

  return counts;
}

/**
 * Remove an attendee from an event
 * @param eventId - The event ID
 * @param attendeeId - The attendee's MongoDB _id
 * @param removalPassword - The removal password for verification
 */
export async function removeAttendee(
  eventId: string,
  attendeeId: string,
  removalPassword: string,
): Promise<void> {
  const event = await Event.findOne({ id: eventId });

  if (!event) {
    throw new Error("Event not found");
  }

  const attendeeIndex = event.attendees?.findIndex(
    (a) => a._id.toString() === attendeeId,
  );

  if (attendeeIndex === undefined || attendeeIndex === -1) {
    throw new Error("Attendee not found");
  }

  const attendee = event.attendees![attendeeIndex];

  // Verify removal password
  if (attendee.removalPassword !== removalPassword) {
    throw new Error("Invalid removal password");
  }

  event.attendees!.splice(attendeeIndex, 1);
  await event.save();

  addToLog(
    "removeAttendee",
    "success",
    `Removed attendee ${attendee.name} from event ${eventId}`,
  );
}
