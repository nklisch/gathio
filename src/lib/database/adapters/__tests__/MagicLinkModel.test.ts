import { afterEach, describe, expect, it } from 'vitest';
import { getPrismaClient } from '../../client.js';
import { MagicLinkModel } from '../MagicLinkModel.js';

const prisma = getPrismaClient();

describe('MagicLinkModel', () => {
  afterEach(async () => {
    await prisma.magicLink.deleteMany({ where: { email: { startsWith: 'test-' } } });
  });

  describe('create and save', () => {
    it('should create and save a new magic link', async () => {
      const magicLink = MagicLinkModel.create({
        email: 'test-user@example.com',
        token: 'test-token-123',
        expiryTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
        permittedActions: ['createEvent'],
      });

      const saved = await magicLink.save();
      
      expect(saved.email).toBe('test-user@example.com');
      expect(saved.token).toBe('test-token-123');
      expect(saved.permittedActions).toEqual(['createEvent']);
      expect(saved.dbId).toBeDefined();
    });
  });

  describe('findOne', () => {
    it('should find a magic link by token', async () => {
      await MagicLinkModel.create({
        email: 'test-find@example.com',
        token: 'find-token',
        expiryTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
        permittedActions: ['createEvent'],
      }).save();

      const found = await MagicLinkModel.findOne({ token: 'find-token' });
      
      expect(found).not.toBeNull();
      expect(found?.email).toBe('test-find@example.com');
    });

    it('should support $gt operator for expiryTime', async () => {
      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
      
      await MagicLinkModel.create({
        email: 'test-valid@example.com',
        token: 'valid-token',
        expiryTime: futureDate,
        permittedActions: ['createEvent'],
      }).save();

      const found = await MagicLinkModel.findOne({
        token: 'valid-token',
        expiryTime: { $gt: new Date() }
      });
      
      expect(found).not.toBeNull();
    });

    it('should not find expired links with $gt', async () => {
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      await MagicLinkModel.create({
        email: 'test-expired@example.com',
        token: 'expired-token',
        expiryTime: pastDate,
        permittedActions: ['createEvent'],
      }).save();

      const found = await MagicLinkModel.findOne({
        token: 'expired-token',
        expiryTime: { $gt: new Date() }
      });
      
      expect(found).toBeNull();
    });
  });

  describe('deleteMany', () => {
    it('should delete expired magic links', async () => {
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      await MagicLinkModel.create({
        email: 'test-delete-1@example.com',
        token: 'delete-token-1',
        expiryTime: pastDate,
        permittedActions: ['createEvent'],
      }).save();

      await MagicLinkModel.create({
        email: 'test-delete-2@example.com',
        token: 'delete-token-2',
        expiryTime: pastDate,
        permittedActions: ['createEvent'],
      }).save();

      const result = await MagicLinkModel.deleteMany({
        expiryTime: { $lt: new Date() }
      });

      expect(result.deletedCount).toBeGreaterThanOrEqual(2);
    });
  });

  describe('JSON fields - permittedActions', () => {
    it('should handle permittedActions array', async () => {
      await MagicLinkModel.create({
        email: 'test-actions@example.com',
        token: 'actions-token',
        expiryTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
        permittedActions: ['createEvent'],
      }).save();

      const found = await MagicLinkModel.findOne({ token: 'actions-token' });
      expect(found?.permittedActions).toEqual(['createEvent']);
    });
  });
});
