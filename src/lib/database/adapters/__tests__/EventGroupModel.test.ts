import { afterEach, describe, expect, it } from 'vitest';
import { getPrismaClient } from '../../client.js';
import type { Subscriber } from '../../types.js';
import { EventGroupModel } from '../EventGroupModel.js';

const prisma = getPrismaClient();

describe('EventGroupModel', () => {
  const testGroupId = 'test-group-' + Date.now();
  
  afterEach(async () => {
    await prisma.eventGroup.deleteMany({ where: { id: { startsWith: 'test-group-' } } });
  });

  describe('create and save', () => {
    it('should create and save a new event group', async () => {
      const group = EventGroupModel.create({
        id: testGroupId,
        name: 'Test Group',
        description: 'Test Description',
      });

      const saved = await group.save();
      
      expect(saved.id).toBe(testGroupId);
      expect(saved.name).toBe('Test Group');
      expect(saved.dbId).toBeDefined();
      expect(saved.subscribers).toEqual([]);
    });

    it('should set default values', async () => {
      const group = EventGroupModel.create({
        id: testGroupId,
        name: 'Test Group',
        description: 'Test',
      });

      const saved = await group.save();
      
      expect(saved.firstLoad).toBe(true);
      expect(saved.showOnPublicList).toBe(false);
    });
  });

  describe('findOne', () => {
    it('should find a group by id', async () => {
      const group = EventGroupModel.create({
        id: testGroupId,
        name: 'Test Group',
        description: 'Test',
      });
      await group.save();

      const found = await EventGroupModel.findOne({ id: testGroupId });
      
      expect(found).not.toBeNull();
      expect(found?.id).toBe(testGroupId);
      expect(found?.name).toBe('Test Group');
    });

    it('should return null for non-existent group', async () => {
      const found = await EventGroupModel.findOne({ id: 'non-existent' });
      expect(found).toBeNull();
    });
  });

  describe('find', () => {
    it('should find all groups', async () => {
      await EventGroupModel.create({
        id: testGroupId + '-1',
        name: 'Group 1',
        description: 'Test',
        showOnPublicList: true,
      }).save();

      await EventGroupModel.create({
        id: testGroupId + '-2',
        name: 'Group 2',
        description: 'Test',
        showOnPublicList: false,
      }).save();

      const groups = await EventGroupModel.find({});
      expect(groups.length).toBeGreaterThanOrEqual(2);
    });

    it('should filter by showOnPublicList', async () => {
      await EventGroupModel.create({
        id: testGroupId + '-public',
        name: 'Public Group',
        description: 'Test',
        showOnPublicList: true,
      }).save();

      const groups = await EventGroupModel.find({ showOnPublicList: true });
      expect(groups.length).toBeGreaterThanOrEqual(1);
      expect(groups.every(g => g.showOnPublicList)).toBe(true);
    });
  });

  describe('findOneAndUpdate', () => {
    it('should update and return updated document', async () => {
      await EventGroupModel.create({
        id: testGroupId,
        name: 'Original Name',
        description: 'Test',
      }).save();

      const updated = await EventGroupModel.findOneAndUpdate(
        { id: testGroupId },
        { name: 'Updated Name', firstLoad: false }
      );

      expect(updated).not.toBeNull();
      expect(updated?.name).toBe('Updated Name');
      expect(updated?.firstLoad).toBe(false);
    });

    it('should return null for non-existent group', async () => {
      const updated = await EventGroupModel.findOneAndUpdate(
        { id: 'non-existent' },
        { name: 'Updated' }
      );
      expect(updated).toBeNull();
    });
  });

  describe('deleteOne', () => {
    it('should delete group', async () => {
      await EventGroupModel.create({
        id: testGroupId,
        name: 'To Delete',
        description: 'Test',
      }).save();

      const result = await EventGroupModel.deleteOne({ id: testGroupId });
      expect(result.deletedCount).toBe(1);

      const found = await EventGroupModel.findOne({ id: testGroupId });
      expect(found).toBeNull();
    });
  });

  describe('JSON fields - subscribers', () => {
    it('should handle subscribers array', async () => {
      const subscriber: Subscriber = {
        email: 'test@example.com',
      };

      await EventGroupModel.create({
        id: testGroupId,
        name: 'Group',
        description: 'Test',
        subscribers: [subscriber],
      }).save();

      const found = await EventGroupModel.findOne({ id: testGroupId });
      expect(found?.subscribers).toHaveLength(1);
      expect(found?.subscribers?.[0].email).toBe('test@example.com');
    });

    it('should update subscribers array', async () => {
      await EventGroupModel.create({
        id: testGroupId,
        name: 'Group',
        description: 'Test',
        subscribers: [],
      }).save();

      const newSubscriber: Subscriber = {
        email: 'new@example.com',
      };

      await EventGroupModel.findOneAndUpdate(
        { id: testGroupId },
        { subscribers: [newSubscriber] }
      );

      const updated = await EventGroupModel.findOne({ id: testGroupId });
      expect(updated?.subscribers).toHaveLength(1);
      expect(updated?.subscribers?.[0].email).toBe('new@example.com');
    });
  });
});
