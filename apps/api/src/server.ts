import { loadEnv } from "./config/env.js";
import { connectMongo, ensureIndexes, getCollections } from "./db/mongo.js";
import { seedDatabase } from "./db/seed.js";
import { buildApp } from "./app.js";

async function main(): Promise<void> {
  const env = loadEnv();
  const { client, db } = await connectMongo(
    env.MONGODB_URI,
    env.MONGODB_DB_NAME
  );

  await ensureIndexes(db);

  const cols = getCollections(db);
  const [existingNodes, existingPhases, existingParts] = await Promise.all([
    cols.curriculumNodes.countDocuments(),
    cols.curriculumPhases.countDocuments(),
    cols.partsCatalog.countDocuments(),
  ]);
  if (existingNodes === 0 || existingPhases === 0 || existingParts === 0) {
    const res = await seedDatabase(db);
    console.log("Auto-seeded database:", res);
  }

  const app = await buildApp({ env, db, logger: true });

  const shutdown = async () => {
    await app.close();
    await client.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ port: env.PORT, host: env.HOST });
}

main().catch((err) => {
  console.error("Failed to start API server:", err);
  process.exit(1);
});
