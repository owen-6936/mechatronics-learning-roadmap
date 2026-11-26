import { loadEnv } from "../config/env.js";
import { connectMongo, ensureIndexes } from "../db/mongo.js";
import { seedDatabase } from "../db/seed.js";

async function main(): Promise<void> {
  const env = loadEnv();
  const { client, db } = await connectMongo(
    env.MONGODB_URI,
    env.MONGODB_DB_NAME
  );

  try {
    await ensureIndexes(db);
    const result = await seedDatabase(db);
    console.log("Seed completed:", result);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
