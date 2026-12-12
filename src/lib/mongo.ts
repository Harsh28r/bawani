import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/bawaii";

const globalMongo = globalThis as unknown as { sutraMongo?: Promise<MongoClient> };

function client() {
  if (!globalMongo.sutraMongo) {
    const mongo = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
    globalMongo.sutraMongo = mongo.connect().catch((error: unknown) => {
      globalMongo.sutraMongo = undefined;
      throw error;
    });
  }
  return globalMongo.sutraMongo;
}

export async function houseDb(): Promise<Db> {
  try {
    return (await client()).db("bawaii");
  } catch {
    throw new Error("Could not reach MongoDB.");
  }
}
