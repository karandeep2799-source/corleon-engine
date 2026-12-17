import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  cloudCommercePrisma?: PrismaClient;
};

export const cloudCommercePrisma =
  globalForPrisma.cloudCommercePrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.cloudCommercePrisma = cloudCommercePrisma;
}
