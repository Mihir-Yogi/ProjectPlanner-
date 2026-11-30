import "server-only";

import { MongoClient, type Db } from "mongodb";

type MongoGlobal = typeof globalThis & {
  __projectPlannerMongoClientPromise?: Promise<MongoClient>;
};

const globalForMongo = globalThis as MongoGlobal;

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  let clientPromise = globalForMongo.__projectPlannerMongoClientPromise;

  try {
    if (!clientPromise) {
      clientPromise = new MongoClient(uri, {
        serverSelectionTimeoutMS: 8000,
      }).connect();
      globalForMongo.__projectPlannerMongoClientPromise = clientPromise;
    }

    return await clientPromise;
  } catch (cause) {
    if (globalForMongo.__projectPlannerMongoClientPromise === clientPromise) {
      delete globalForMongo.__projectPlannerMongoClientPromise;
    }

    throw new Error(
      "Could not connect to MongoDB Atlas. Check MONGODB_URI and Atlas network access.",
      { cause },
    );
  }
}

export async function getProjectPlannerDatabase(): Promise<Db> {
  const client = await getMongoClient();
  const databaseName =
    process.env.MONGODB_DATABASE?.trim() || "projectplanner";

  return client.db(databaseName);
}

export async function pingMongoDatabase(): Promise<void> {
  const database = await getProjectPlannerDatabase();
  await database.command({ ping: 1 });
}
