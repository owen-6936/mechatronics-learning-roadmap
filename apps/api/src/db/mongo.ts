import { MongoClient, type Collection, type Db } from "mongodb";
import type {
  CurriculumNode,
  EngineeringLog,
  Profile,
  ReviewLog,
  TestAttempt,
  UserProgress,
} from "@mechatronics/domain";

export interface MongoCollections {
  profile: Collection<Profile>;
  curriculumNodes: Collection<CurriculumNode>;
  userProgress: Collection<UserProgress>;
  testAttempts: Collection<TestAttempt>;
  reviewLogs: Collection<ReviewLog>;
  engineeringLogs: Collection<EngineeringLog>;
}

export function getCollections(db: Db): MongoCollections {
  return {
    profile: db.collection<Profile>("profile"),
    curriculumNodes: db.collection<CurriculumNode>("curriculum_nodes"),
    userProgress: db.collection<UserProgress>("user_progress"),
    testAttempts: db.collection<TestAttempt>("test_attempts"),
    reviewLogs: db.collection<ReviewLog>("review_logs"),
    engineeringLogs: db.collection<EngineeringLog>("engineering_logs"),
  };
}

export async function connectMongo(
  uri: string,
  dbName: string
): Promise<{ client: MongoClient; db: Db }> {
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  await client.connect();
  const db = client.db(dbName);
  await db.admin().ping();
  return { client, db };
}

export async function ensureIndexes(db: Db): Promise<void> {
  const cols = getCollections(db);

  await Promise.all([
    cols.userProgress.createIndex({ "fsrsCard.nextReviewAt": 1 }),
    cols.userProgress.createIndex({ status: 1 }),
    cols.testAttempts.createIndex({ mistakeTags: 1, nodeId: 1 }),
    cols.testAttempts.createIndex({ nodeId: 1, createdAt: -1 }),
    cols.testAttempts.createIndex(
      { clientEventId: 1 },
      { unique: true, sparse: true }
    ),
    cols.reviewLogs.createIndex({ reviewedAt: -1, nodeId: 1 }),
    cols.reviewLogs.createIndex(
      { clientEventId: 1 },
      { unique: true, sparse: true }
    ),
    cols.engineeringLogs.createIndex({ nodeId: 1, createdAt: -1 }),
  ]);
}
