import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getPrismaClient } from '../../client.js';
import type { Attendee, Comment, Follower } from '../../types.js';
import { EventModel } from '../EventModel.js';

const prisma = getPrismaClient();

describe('EventModel', () => {
  const testEventId = 'test-event-' + Date.now();
  
  afterEach(async () => {
    await prisma.event.deleteMany({ where: { id: { startsWith: 'test-event-' } } });
  });

  describe('create and save', () => {
    it('should create and save a new event', async () => {
      const event = EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Test Event',
        location: 'Test Location',
        start: new Date('2025-12-01T18:00:00Z'),
        end: new Date('2025-12-01T20:00:00Z'),
        timezone: 'UTC',
        description: 'Test Description',
      });

      const saved = await event.save();
      
      expect(saved.id).toBe(testEventId);
      expect(saved.name).toBe('Test Event');
      expect(saved.dbId).toBeDefined();
      expect(saved.attendees).toEqual([]);
      expect(saved.comments).toEqual([]);
    });

    it('should set default values', async () => {
      const event = EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Test Event',
        location: 'Test Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
      });

      const saved = await event.save();
      
      expect(saved.usersCanAttend).toBe(false);
      expect(saved.showUsersList).toBe(false);
      expect(saved.usersCanComment).toBe(false);
      expect(saved.firstLoad).toBe(true);
      expect(saved.showOnPublicList).toBe(false);
    });
  });

  describe('findOne', () => {
    it('should find an event by id', async () => {
      const event = EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Test Event',
        location: 'Test Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
      });
      await event.save();

      const found = await EventModel.findOne({ id: testEventId });
      
      expect(found).not.toBeNull();
      expect(found?.id).toBe(testEventId);
      expect(found?.name).toBe('Test Event');
    });

    it('should return null for non-existent event', async () => {
      const found = await EventModel.findOne({ id: 'non-existent' });
      expect(found).toBeNull();
    });
  });

  describe('find', () => {
    beforeEach(async () => {
      await EventModel.create({
        id: testEventId + '-1',
        type: 'event',
        name: 'Event 1',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
        showOnPublicList: true,
      }).save();

      await EventModel.create({
        id: testEventId + '-2',
        type: 'event',
        name: 'Event 2',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
        showOnPublicList: false,
      }).save();
    });

    it('should find all events', async () => {
      const events = await EventModel.find({});
      expect(events.length).toBeGreaterThanOrEqual(2);
    });

    it('should filter by field', async () => {
      const events = await EventModel.find({ showOnPublicList: true });
      expect(events.length).toBeGreaterThanOrEqual(1);
      expect(events.every(e => e.showOnPublicList)).toBe(true);
    });

    it('should support $lte operator', async () => {
      const futureDate = new Date('2026-01-01');
      const events = await EventModel.find({ 
        end: { $lte: futureDate } 
      });
      expect(events.length).toBeGreaterThanOrEqual(2);
    });

    it('should support $gte operator', async () => {
      const pastDate = new Date('2020-01-01');
      const events = await EventModel.find({ 
        start: { $gte: pastDate } 
      });
      expect(events.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('findWithSort', () => {
    beforeEach(async () => {
      await EventModel.create({
        id: testEventId + '-a',
        type: 'event',
        name: 'AAA Event',
        location: 'Location',
        start: new Date('2025-12-01'),
        end: new Date('2025-12-01'),
        timezone: 'UTC',
        description: 'Test',
      }).save();

      await EventModel.create({
        id: testEventId + '-b',
        type: 'event',
        name: 'ZZZ Event',
        location: 'Location',
        start: new Date('2025-11-01'),
        end: new Date('2025-11-01'),
        timezone: 'UTC',
        description: 'Test',
      }).save();
    });

    it('should sort ascending', async () => {
      const events = await EventModel.findWithSort({}, { start: 1 });
      const startDates = events.map(e => e.start.getTime());
      const sorted = [...startDates].sort((a, b) => a - b);
      expect(startDates).toEqual(sorted);
    });

    it('should sort descending', async () => {
      const events = await EventModel.findWithSort({}, { start: -1 });
      const startDates = events.map(e => e.start.getTime());
      const sorted = [...startDates].sort((a, b) => b - a);
      expect(startDates).toEqual(sorted);
    });

    it('should apply limit', async () => {
      const events = await EventModel.findWithSort({}, { start: 1 }, 1);
      expect(events.length).toBe(1);
    });
  });

  describe('findOneAndUpdate', () => {
    it('should update and return updated document', async () => {
      await EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Original Name',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
      }).save();

      const updated = await EventModel.findOneAndUpdate(
        { id: testEventId },
        { name: 'Updated Name', firstLoad: false }
      );

      expect(updated).not.toBeNull();
      expect(updated?.name).toBe('Updated Name');
      expect(updated?.firstLoad).toBe(false);
    });

    it('should return null for non-existent event', async () => {
      const updated = await EventModel.findOneAndUpdate(
        { id: 'non-existent' },
        { name: 'Updated' }
      );
      expect(updated).toBeNull();
    });
  });

  describe('updateOne', () => {
    it('should update event', async () => {
      await EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Original',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
      }).save();

      const result = await EventModel.updateOne(
        { id: testEventId },
        { name: 'Updated' }
      );

      expect(result.modifiedCount).toBe(1);
      
      const updated = await EventModel.findOne({ id: testEventId });
      expect(updated?.name).toBe('Updated');
    });

    it('should return 0 for non-existent event', async () => {
      const result = await EventModel.updateOne(
        { id: 'non-existent' },
        { name: 'Updated' }
      );
      expect(result.modifiedCount).toBe(0);
    });
  });

  describe('deleteOne', () => {
    it('should delete event', async () => {
      await EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'To Delete',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
      }).save();

      const result = await EventModel.deleteOne({ id: testEventId });
      expect(result.deletedCount).toBe(1);

      const found = await EventModel.findOne({ id: testEventId });
      expect(found).toBeNull();
    });

    it('should return 0 for non-existent event', async () => {
      const result = await EventModel.deleteOne({ id: 'non-existent' });
      expect(result.deletedCount).toBe(0);
    });
  });

  describe('deleteMany', () => {
    beforeEach(async () => {
      await EventModel.create({
        id: testEventId + '-old-1',
        type: 'event',
        name: 'Old Event 1',
        location: 'Location',
        start: new Date('2020-01-01'),
        end: new Date('2020-01-01'),
        timezone: 'UTC',
        description: 'Test',
      }).save();

      await EventModel.create({
        id: testEventId + '-old-2',
        type: 'event',
        name: 'Old Event 2',
        location: 'Location',
        start: new Date('2020-02-01'),
        end: new Date('2020-02-01'),
        timezone: 'UTC',
        description: 'Test',
      }).save();
    });

    it('should delete multiple events', async () => {
      const result = await EventModel.deleteMany({
        end: { $lte: new Date('2021-01-01') }
      });
      expect(result.deletedCount).toBeGreaterThanOrEqual(2);
    });
  });

  describe('JSON fields - attendees', () => {
    it('should handle attendees array', async () => {
      const attendee: Attendee = {
        _id: 'attendee-1',
        name: 'John Doe',
        email: 'john@example.com',
        removalPassword: 'secret',
        status: 'attending',
        visibility: 'public',
      };

      await EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Event',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
        attendees: [attendee],
      }).save();

      const found = await EventModel.findOne({ id: testEventId });
      expect(found?.attendees).toHaveLength(1);
      expect(found?.attendees?.[0].name).toBe('John Doe');
      expect(found?.attendees?.[0].email).toBe('john@example.com');
    });

    it('should update attendees array', async () => {
      await EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Event',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
        attendees: [],
      }).save();

      const newAttendee: Attendee = {
        _id: 'attendee-2',
        name: 'Jane Smith',
        email: 'jane@example.com',
      };

      await EventModel.findOneAndUpdate(
        { id: testEventId },
        { attendees: [newAttendee] }
      );

      const updated = await EventModel.findOne({ id: testEventId });
      expect(updated?.attendees).toHaveLength(1);
      expect(updated?.attendees?.[0].name).toBe('Jane Smith');
    });
  });

  describe('JSON fields - comments', () => {
    it('should handle comments array', async () => {
      const comment: Comment = {
        id: 'comment-1',
        author: 'Bob',
        content: 'Great event!',
        timestamp: new Date().toISOString(),
        replies: [],
      };

      await EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Event',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
        comments: [comment],
      }).save();

      const found = await EventModel.findOne({ id: testEventId });
      expect(found?.comments).toHaveLength(1);
      expect(found?.comments?.[0].author).toBe('Bob');
      expect(found?.comments?.[0].content).toBe('Great event!');
    });
  });

  describe('JSON fields - followers', () => {
    it('should handle followers array', async () => {
      const follower: Follower = {
        actorId: 'actor-1',
        name: 'Follower Name',
      };

      await EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Event',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
        followers: [follower],
      }).save();

      const found = await EventModel.findOne({ id: testEventId });
      expect(found?.followers).toHaveLength(1);
      expect(found?.followers?.[0].actorId).toBe('actor-1');
    });
  });

  describe('findWithEventGroup', () => {
    it('should include event group relation', async () => {
      const groupId = 'test-group-' + Date.now();
      
      const group = await prisma.eventGroup.create({
        data: {
          id: groupId,
          name: 'Test Group',
          description: 'Test Description',
        }
      });

      await EventModel.create({
        id: testEventId,
        type: 'event',
        name: 'Event',
        location: 'Location',
        start: new Date(),
        end: new Date(),
        timezone: 'UTC',
        description: 'Test',
        eventGroupId: group.dbId,
      }).save();

      const events = await EventModel.findWithEventGroup({ id: testEventId });
      
      expect(events).toHaveLength(1);
      expect(events[0].eventGroup).toBeDefined();
      expect(events[0].eventGroup?.name).toBe('Test Group');

      await prisma.eventGroup.delete({ where: { id: groupId } });
    });
  });
});
