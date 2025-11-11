import { afterEach, describe, expect, it } from 'vitest';
import { getPrismaClient } from '../../client.js';
import { LogModel } from '../LogModel.js';

const prisma = getPrismaClient();

describe('LogModel', () => {
  afterEach(async () => {
    await prisma.log.deleteMany({ where: { process: { startsWith: 'test-' } } });
  });

  describe('create and save', () => {
    it('should create and save a new log entry', async () => {
      const log = LogModel.create({
        status: 'success',
        process: 'test-process',
        message: 'Test log message',
        timestamp: new Date(),
      });

      const saved = await log.save();
      
      expect(saved.status).toBe('success');
      expect(saved.process).toBe('test-process');
      expect(saved.message).toBe('Test log message');
      expect(saved.dbId).toBeDefined();
    });
  });

  describe('find', () => {
    it('should find logs by status', async () => {
      await LogModel.create({
        status: 'error',
        process: 'test-error-process',
        message: 'Error occurred',
        timestamp: new Date(),
      }).save();

      await LogModel.create({
        status: 'success',
        process: 'test-success-process',
        message: 'Success message',
        timestamp: new Date(),
      }).save();

      const errorLogs = await LogModel.find({ status: 'error' });
      expect(errorLogs.length).toBeGreaterThanOrEqual(1);
      expect(errorLogs.every(log => log.status === 'error')).toBe(true);
    });

    it('should find logs by timestamp range', async () => {
      const now = new Date();
      const past = new Date(now.getTime() - 60 * 60 * 1000); // 1 hour ago

      await LogModel.create({
        status: 'info',
        process: 'test-recent',
        message: 'Recent log',
        timestamp: now,
      }).save();

      const recentLogs = await LogModel.find({
        timestamp: { $gte: past }
      });

      expect(recentLogs.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('deleteMany', () => {
    it('should delete old logs', async () => {
      const oldDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago

      await LogModel.create({
        status: 'info',
        process: 'test-old-1',
        message: 'Old log 1',
        timestamp: oldDate,
      }).save();

      await LogModel.create({
        status: 'info',
        process: 'test-old-2',
        message: 'Old log 2',
        timestamp: oldDate,
      }).save();

      const cutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
      const result = await LogModel.deleteMany({
        timestamp: { $lt: cutoffDate }
      });

      expect(result.deletedCount).toBeGreaterThanOrEqual(2);
    });
  });
});
