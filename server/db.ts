import { eq, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, haikus, InsertHaiku, generatedImages, InsertGeneratedImage, canvasCollections, InsertCanvasCollection } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/**
 * Insert a new haiku into the database
 */
export async function createHaiku(haiku: InsertHaiku) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const [result] = await db.insert(haikus).values(haiku);
  return result;
}

/**
 * Get all haikus ordered by creation time (oldest first)
 */
export async function getAllHaikus() {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  return await db.select().from(haikus).orderBy(haikus.createdAt);
}

/**
 * Insert a new generated image into the database
 */
export async function createGeneratedImage(image: InsertGeneratedImage) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const result = await db.insert(generatedImages).values(image);
  return result;
}

/**
 * Get all generated images with their associated haikus, ordered by creation time (newest first)
 */
export async function getAllGeneratedImages() {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  return await db.select().from(generatedImages).orderBy(desc(generatedImages.createdAt));
}

/**
 * Get a generated image with its associated haiku
 */
export async function getGeneratedImageWithHaiku(imageId: number) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const result = await db
    .select({
      image: generatedImages,
      haiku: haikus,
    })
    .from(generatedImages)
    .leftJoin(haikus, eq(generatedImages.haikuId, haikus.id))
    .where(eq(generatedImages.id, imageId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/**
 * Get all generated images with their associated haikus
 */
export async function getAllImagesWithHaikus() {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  return await db
    .select({
      image: generatedImages,
      haiku: haikus,
    })
    .from(generatedImages)
    .leftJoin(haikus, eq(generatedImages.haikuId, haikus.id))
    .orderBy(desc(generatedImages.createdAt));
}

/**
 * Create a new canvas collection
 */
export async function createCanvasCollection(collection: InsertCanvasCollection) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const [result] = await db.insert(canvasCollections).values(collection);
  return result;
}

/**
 * Get the active canvas collection
 */
export async function getActiveCanvas() {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const result = await db
    .select()
    .from(canvasCollections)
    .where(eq(canvasCollections.isActive, 1))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

/**
 * Get all canvas collections (active and archived)
 */
export async function getAllCanvasCollections() {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  return await db
    .select()
    .from(canvasCollections)
    .orderBy(desc(canvasCollections.createdAt));
}

/**
 * Archive the current active canvas and create a new one
 */
export async function resetCanvas(newCanvasName: string, newCanvasDescription?: string) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  // Archive all active canvases
  await db
    .update(canvasCollections)
    .set({ isActive: 0 })
    .where(eq(canvasCollections.isActive, 1));

  // Create new active canvas
  const [result] = await db.insert(canvasCollections).values({
    name: newCanvasName,
    description: newCanvasDescription,
    isActive: 1,
  });

  return result;
}

/**
 * Get all images for a specific canvas
 */
export async function getImagesByCanvas(canvasId: number) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  return await db
    .select({
      image: generatedImages,
      haiku: haikus,
    })
    .from(generatedImages)
    .leftJoin(haikus, eq(generatedImages.haikuId, haikus.id))
    .where(eq(generatedImages.canvasId, canvasId))
    .orderBy(desc(generatedImages.createdAt));
}

/**
 * Get all haikus for a specific canvas (for cumulative prompt building)
 */
export async function getHaikusByCanvas(canvasId: number) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  const images = await db
    .select({
      haikuId: generatedImages.haikuId,
    })
    .from(generatedImages)
    .where(eq(generatedImages.canvasId, canvasId))
    .orderBy(generatedImages.createdAt);

  if (images.length === 0) {
    return [];
  }

  const haikuIds = images.map(img => img.haikuId);
  
  // Get haikus in the order they were added to the canvas
  const allHaikus = await db.select().from(haikus);
  return allHaikus.filter(h => haikuIds.includes(h.id))
    .sort((a, b) => haikuIds.indexOf(a.id) - haikuIds.indexOf(b.id));
}
