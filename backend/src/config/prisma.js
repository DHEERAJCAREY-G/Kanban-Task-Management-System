import './env.js';
import { PrismaClient } from '@prisma/client';
import ApiError from '../utils/ApiError.js';

let prismaInstance = null;
let testClientOverride = null;

export function setPrismaClientForTest(client) {
  testClientOverride = client;
}

export function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

export function getPrismaClient() {
  if (testClientOverride) {
    return testClientOverride;
  }
  if (!hasDatabaseUrl()) {
    throw new ApiError(
      503,
      'PostgreSQL is not configured. Set DATABASE_URL in backend/.env and run Prisma migrations.'
    );
  }
  if (!prismaInstance) {
    prismaInstance = new PrismaClient();
  }
  return prismaInstance;
}

export async function checkDatabaseHealth() {
  if (testClientOverride) {
    return { connected: true, database: 'connected' };
  }
  if (!hasDatabaseUrl()) {
    return {
      connected: false,
      database: 'disconnected',
      reason: 'DATABASE_URL is not configured in backend/.env',
    };
  }
  try {
    const client = getPrismaClient();
    await client.$queryRaw`SELECT 1`;
    return { connected: true, database: 'connected' };
  } catch (err) {
    return {
      connected: false,
      database: 'disconnected',
      reason: err.message || 'Unable to reach PostgreSQL database',
    };
  }
}

export async function disconnectPrisma() {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
