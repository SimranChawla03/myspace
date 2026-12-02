import { PrismaClient } from '@prisma/myspace-client';

declare global {
  // eslint-disable-next-line no-var
  var __myspacePrisma: PrismaClient | undefined;
}

export const prisma =
  globalThis.__myspacePrisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.__myspacePrisma = prisma;
}
