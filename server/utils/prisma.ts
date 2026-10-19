import { PrismaClient } from '@prisma/client'

/**
 * A single PrismaClient for the whole process.
 *
 * The instance is cached on `globalThis` so that Vite's server-side HMR does not
 * open a new connection pool on every reload.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'production' ? ['error'] : ['warn', 'error'],
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
