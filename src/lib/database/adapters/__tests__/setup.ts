import { afterAll, beforeAll } from 'vitest';
import { getPrismaClient } from '../../client.js';

const prisma = getPrismaClient();

beforeAll(async () => {
  try {
    await prisma.$connect();
  } catch (error) {
    console.warn('Database not available for tests. Tests will be skipped.');
  }
});

afterAll(async () => {
  try {
    await prisma.event.deleteMany({ where: { id: { startsWith: 'test-' } } });
    await prisma.eventGroup.deleteMany({ where: { id: { startsWith: 'test-' } } });
    await prisma.magicLink.deleteMany({ where: { email: { startsWith: 'test-' } } });
    await prisma.log.deleteMany({ where: { process: { startsWith: 'test-' } } });
    await prisma.$disconnect();
  } catch (error) {
    // Ignore cleanup errors
  }
});
