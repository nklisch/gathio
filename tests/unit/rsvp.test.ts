import mongoose from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getAttendeesByStatus,
  getRSVPCounts,
  handleRSVP,
  removeAttendee,
  updateRSVPStatus,
  provisionAttendee,
  confirmAttendee,
  updateStatusByPassword,
  removeByPassword,
} from "../../src/lib/rsvp.js";
import Event from "../../src/models/Event.js";

// Mock helpers
vi.mock("../../src/helpers.js", () => ({
  addToLog: vi.fn(),
}));

describe("RSVP Status Management", () => {
  let testEvent: InstanceType<typeof Event>;
  const testEventId = "test-event-123";

  beforeEach(async () => {
    // Connect to test database
    await mongoose.connect(
      process.env.MONGODB_TEST_URL || "mongodb://localhost:27017/gathio-test",
    );

    // Create a test event
    testEvent = await Event.create({
      id: testEventId,
      type: "public",
      name: "Test Event",
      location: "Test Location",
      start: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
      end: new Date(Date.now() + 25 * 60 * 60 * 1000),
      timezone: "America/New_York",
      description: "Test Description",
      usersCanAttend: true,
      showUsersList: true,
      attendees: [],
    });
  });

  afterEach(async () => {
    // Clean up test data
    await Event.deleteMany({});
    await mongoose.connection.close();
  });

  describe("handleRSVP", () => {
    it("should create attendee with attending status", async () => {
      const result = await handleRSVP({
        eventId: testEventId,
        name: "John Doe",
        email: "john@example.com",
        status: "attending",
      });

      expect(result.status).toBe("attending");
      expect(result.name).toBe("John Doe");
      expect(result.email).toBe("john@example.com");
    });

    it("should create attendee with maybe status", async () => {
      const result = await handleRSVP({
        eventId: testEventId,
        name: "Jane Doe",
        email: "jane@example.com",
        status: "maybe",
      });

      expect(result.status).toBe("maybe");
      expect(result.name).toBe("Jane Doe");
    });

    it("should create attendee with declined status", async () => {
      const result = await handleRSVP({
        eventId: testEventId,
        name: "Bob Smith",
        email: "bob@example.com",
        status: "declined",
      });

      expect(result.status).toBe("declined");
      expect(result.name).toBe("Bob Smith");
    });

    it("should update existing RSVP from maybe to attending", async () => {
      // Create initial maybe RSVP
      const initial = await handleRSVP({
        eventId: testEventId,
        name: "John Doe",
        email: "john@example.com",
        status: "maybe",
      });

      expect(initial.status).toBe("maybe");

      // Update to attending
      const updated = await handleRSVP({
        eventId: testEventId,
        name: "John Doe",
        email: "john@example.com",
        status: "attending",
      });

      expect(updated.status).toBe("attending");
      expect(updated._id.toString()).toBe(initial._id.toString());
    });

    it("should throw error for invalid status", async () => {
      await expect(
        handleRSVP({
          eventId: testEventId,
          name: "John Doe",
          email: "john@example.com",
          // @ts-expect-error - Testing invalid status value
          status: "invalid",
        }),
      ).rejects.toThrow("Invalid RSVP status");
    });

    it("should throw error if event not found", async () => {
      await expect(
        handleRSVP({
          eventId: "nonexistent",
          name: "John Doe",
          status: "attending",
        }),
      ).rejects.toThrow("Event not found");
    });

    it("should throw error if RSVPs not enabled", async () => {
      // Create event with RSVPs disabled
      const _noRsvpEvent = await Event.create({
        id: "no-rsvp-event",
        type: "public",
        name: "No RSVP Event",
        location: "Test Location",
        start: new Date(),
        end: new Date(),
        timezone: "UTC",
        description: "Test",
        usersCanAttend: false,
      });

      await expect(
        handleRSVP({
          eventId: "no-rsvp-event",
          name: "John Doe",
          status: "attending",
        }),
      ).rejects.toThrow("RSVPs not enabled");
    });
  });

  describe("Capacity Management", () => {
    beforeEach(async () => {
      // Update event to have max attendees
      testEvent.maxAttendees = 2;
      await testEvent.save();
    });

    it("should not count maybe attendees toward capacity", async () => {
      // Add 2 attending
      await handleRSVP({
        eventId: testEventId,
        name: "Person 1",
        email: "p1@example.com",
        status: "attending",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "Person 2",
        email: "p2@example.com",
        status: "attending",
      });

      // Should allow maybe even at capacity
      const maybeRsvp = await handleRSVP({
        eventId: testEventId,
        name: "Person 3",
        email: "p3@example.com",
        status: "maybe",
      });

      expect(maybeRsvp).toBeDefined();
      expect(maybeRsvp.status).toBe("maybe");
    });

    it("should throw error when at capacity for attending", async () => {
      // Fill capacity
      await handleRSVP({
        eventId: testEventId,
        name: "Person 1",
        status: "attending",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "Person 2",
        status: "attending",
      });

      // Should reject new attending RSVP
      await expect(
        handleRSVP({
          eventId: testEventId,
          name: "Person 3",
          status: "attending",
        }),
      ).rejects.toThrow("Event is at capacity");
    });

    it("should not count declined attendees toward capacity", async () => {
      // Add 2 declined
      await handleRSVP({
        eventId: testEventId,
        name: "Person 1",
        status: "declined",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "Person 2",
        status: "declined",
      });

      // Should allow attending since declined don't count
      const attendingRsvp = await handleRSVP({
        eventId: testEventId,
        name: "Person 3",
        status: "attending",
      });

      expect(attendingRsvp).toBeDefined();
    });
  });

  describe("updateRSVPStatus", () => {
    it("should update status from attending to maybe", async () => {
      const attendee = await handleRSVP({
        eventId: testEventId,
        name: "John Doe",
        status: "attending",
      });

      const updated = await updateRSVPStatus(
        testEventId,
        attendee._id.toString(),
        "maybe",
      );

      expect(updated.status).toBe("maybe");
    });

    it("should update status from maybe to declined", async () => {
      const attendee = await handleRSVP({
        eventId: testEventId,
        name: "Jane Doe",
        status: "maybe",
      });

      const updated = await updateRSVPStatus(
        testEventId,
        attendee._id.toString(),
        "declined",
      );

      expect(updated.status).toBe("declined");
    });

    it("should throw error for invalid attendee", async () => {
      const fakeId = new mongoose.Types.ObjectId().toString();

      await expect(
        updateRSVPStatus(testEventId, fakeId, "attending"),
      ).rejects.toThrow("Attendee not found");
    });

    it("should check capacity when changing to attending", async () => {
      testEvent.maxAttendees = 1;
      await testEvent.save();

      // Fill capacity
      await handleRSVP({
        eventId: testEventId,
        name: "Person 1",
        status: "attending",
      });

      // Create maybe attendee
      const maybeAttendee = await handleRSVP({
        eventId: testEventId,
        name: "Person 2",
        status: "maybe",
      });

      // Should fail to change to attending
      await expect(
        updateRSVPStatus(
          testEventId,
          maybeAttendee._id.toString(),
          "attending",
        ),
      ).rejects.toThrow("Event is at capacity");
    });
  });

  describe("getAttendeesByStatus", () => {
    beforeEach(async () => {
      // Create attendees with different statuses
      await handleRSVP({
        eventId: testEventId,
        name: "Attending 1",
        status: "attending",
        visibility: "public",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "Attending 2",
        status: "attending",
        visibility: "public",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "Maybe 1",
        status: "maybe",
        visibility: "public",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "Declined 1",
        status: "declined",
        visibility: "public",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "Private Attending",
        status: "attending",
        visibility: "private",
      });
    });

    it("should group attendees by status (public only)", async () => {
      const event = await Event.findOne({ id: testEventId });
      const byStatus = getAttendeesByStatus(event!, false);

      expect(byStatus.attending).toHaveLength(2);
      expect(byStatus.maybe).toHaveLength(1);
      expect(byStatus.declined).toHaveLength(1);
    });

    it("should include private attendees when requested", async () => {
      const event = await Event.findOne({ id: testEventId });
      const byStatus = getAttendeesByStatus(event!, true);

      expect(byStatus.attending).toHaveLength(3); // 2 public + 1 private
    });
  });

  describe("getRSVPCounts", () => {
    it("should return correct counts for each status", async () => {
      await handleRSVP({
        eventId: testEventId,
        name: "A1",
        status: "attending",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "A2",
        status: "attending",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "M1",
        status: "maybe",
      });
      await handleRSVP({
        eventId: testEventId,
        name: "D1",
        status: "declined",
      });

      const event = await Event.findOne({ id: testEventId });
      const counts = getRSVPCounts(event!);

      expect(counts.attending).toBe(2);
      expect(counts.maybe).toBe(1);
      expect(counts.declined).toBe(1);
    });
  });

  describe("removeAttendee", () => {
    it("should remove attendee with correct password", async () => {
      const attendee = await handleRSVP({
        eventId: testEventId,
        name: "John Doe",
        status: "attending",
      });

      await removeAttendee(
        testEventId,
        attendee._id.toString(),
        attendee.removalPassword!,
      );

      const event = await Event.findOne({ id: testEventId });
      expect(event!.attendees).toHaveLength(0);
    });

    it("should throw error with incorrect password", async () => {
      const attendee = await handleRSVP({
        eventId: testEventId,
        name: "John Doe",
        status: "attending",
      });

      await expect(
        removeAttendee(testEventId, attendee._id.toString(), "wrong-password"),
      ).rejects.toThrow("Invalid removal password");
    });
  });

  describe("provisionAttendee", () => {
    it("should create a provisioned attendee with removal password", async () => {
      const result = await provisionAttendee(testEventId);

      expect(result.removalPassword).toBeDefined();
      expect(result.removalPassword.length).toBeGreaterThan(0);

      const event = await Event.findOne({ id: testEventId });
      expect(event!.attendees).toHaveLength(1);
      expect(event!.attendees![0].status).toBe("provisioned");
    });

    it("should return free spots when event has max attendees", async () => {
      await Event.updateOne({ id: testEventId }, { maxAttendees: 10 });

      const result = await provisionAttendee(testEventId);
      expect(result.freeSpots).toBe(10);
    });

    it("should throw error if event not found", async () => {
      await expect(provisionAttendee("nonexistent")).rejects.toThrow(
        "Event not found",
      );
    });
  });

  describe("confirmAttendee", () => {
    it("should confirm a provisioned attendee with full details", async () => {
      const { removalPassword } = await provisionAttendee(testEventId);

      const { attendee, eventName } = await confirmAttendee({
        eventId: testEventId,
        removalPassword,
        name: "John Doe",
        email: "john@example.com",
        status: "attending",
        number: 2,
      });

      expect(attendee.name).toBe("John Doe");
      expect(attendee.status).toBe("attending");
      expect(attendee.email).toBe("john@example.com");
      expect(attendee.number).toBe(2);
      expect(eventName).toBe("Test Event");
    });

    it("should throw error with invalid removal password", async () => {
      await provisionAttendee(testEventId);

      await expect(
        confirmAttendee({
          eventId: testEventId,
          removalPassword: "wrong-password",
          name: "John Doe",
          status: "attending",
        }),
      ).rejects.toThrow("Event not found or invalid removal password");
    });

    it("should throw error if event at capacity", async () => {
      await Event.updateOne({ id: testEventId }, { maxAttendees: 1 });

      // Add one attending person
      await handleRSVP({
        eventId: testEventId,
        name: "Existing",
        status: "attending",
      });

      const { removalPassword } = await provisionAttendee(testEventId);

      await expect(
        confirmAttendee({
          eventId: testEventId,
          removalPassword,
          name: "John Doe",
          status: "attending",
        }),
      ).rejects.toThrow("Event is at capacity");
    });
  });

  describe("updateStatusByPassword", () => {
    it("should update status from attending to maybe", async () => {
      const { removalPassword } = await provisionAttendee(testEventId);
      await confirmAttendee({
        eventId: testEventId,
        removalPassword,
        name: "John Doe",
        status: "attending",
      });

      const result = await updateStatusByPassword(
        testEventId,
        removalPassword,
        "maybe",
      );

      expect(result).not.toBeNull();
      expect(result!.status).toBe("maybe");
    });

    it("should remove attendee when status is 'remove'", async () => {
      const { removalPassword } = await provisionAttendee(testEventId);
      await confirmAttendee({
        eventId: testEventId,
        removalPassword,
        name: "John Doe",
        status: "attending",
      });

      const result = await updateStatusByPassword(
        testEventId,
        removalPassword,
        "remove",
      );

      expect(result).toBeNull();

      const event = await Event.findOne({ id: testEventId });
      expect(event!.attendees).toHaveLength(0);
    });

    it("should throw error with invalid password", async () => {
      await expect(
        updateStatusByPassword(testEventId, "wrong-password", "maybe"),
      ).rejects.toThrow("Event not found or invalid removal password");
    });
  });

  describe("removeByPassword", () => {
    it("should remove attendee and return their info", async () => {
      const { removalPassword } = await provisionAttendee(testEventId);
      await confirmAttendee({
        eventId: testEventId,
        removalPassword,
        name: "John Doe",
        email: "john@example.com",
        status: "attending",
      });

      const removed = await removeByPassword(testEventId, removalPassword);

      expect(removed!.name).toBe("John Doe");
      expect(removed!.email).toBe("john@example.com");

      const event = await Event.findOne({ id: testEventId });
      expect(event!.attendees).toHaveLength(0);
    });

    it("should throw error with invalid password", async () => {
      await expect(
        removeByPassword(testEventId, "wrong-password"),
      ).rejects.toThrow("Event not found or invalid removal password");
    });
  });
});
