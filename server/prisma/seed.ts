import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  PrismaClient,
} from "../src/generated/prisma/client";
import "dotenv/config";

if (!process.env.DATABASE_URL) {
  throw new Error("Missing required environment variable: DATABASE_URL");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const { syncExerciseCatalog } = await import("../src/features/exercises/exercise-catalog.service.js");
  const result = await syncExerciseCatalog(prisma);
  console.log(`Exercise catalog ready: ${result.total} shared exercises; ${result.repaired} existing exercise classifications repaired.`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
