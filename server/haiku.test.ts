import { describe, expect, it, beforeAll } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { getAllHaikus, getAllImagesWithHaikus } from "./db";

// Mock context for testing
function createMockContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

describe("Haiku Canvas Workflow", () => {
  it("should submit a haiku and generate an image", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Test haiku submission
    const result = await caller.haiku.submit({
      authorName: "Test User",
      line1: "Cherry blossoms fall",
      line2: "Soft petals dance in the wind",
      line3: "Spring's gentle whisper",
    });

    // Verify submission result
    expect(result.success).toBe(true);
    expect(result.haikuId).toBeDefined();
    expect(result.imageUrl).toBeDefined();
    expect(result.imageUrl).toMatch(/^https?:\/\//);

    // Verify haiku was saved to database
    const haikus = await getAllHaikus();
    expect(haikus.length).toBeGreaterThan(0);
    
    const savedHaiku = haikus.find(h => h.id === result.haikuId);
    expect(savedHaiku).toBeDefined();
    expect(savedHaiku?.authorName).toBe("Test User");
    expect(savedHaiku?.line1).toBe("Cherry blossoms fall");

    // Verify image was saved to database
    const images = await getAllImagesWithHaikus();
    expect(images.length).toBeGreaterThan(0);
    
    const savedImage = images.find(img => img.image.haikuId === result.haikuId);
    expect(savedImage).toBeDefined();
    expect(savedImage?.image.imageUrl).toBe(result.imageUrl);
    expect(savedImage?.image.cumulativePrompt).toContain("Cherry blossoms fall");
  }, 120000); // 2 minute timeout for image generation

  it("should fetch gallery with haikus and images", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const gallery = await caller.haiku.gallery();

    expect(Array.isArray(gallery)).toBe(true);
    
    // If there are items in the gallery, verify structure
    if (gallery.length > 0) {
      const item = gallery[0]!;
      expect(item.id).toBeDefined();
      expect(item.imageUrl).toBeDefined();
      expect(item.createdAt).toBeDefined();
      
      if (item.haiku) {
        expect(item.haiku.authorName).toBeDefined();
        expect(item.haiku.line1).toBeDefined();
        expect(item.haiku.line2).toBeDefined();
        expect(item.haiku.line3).toBeDefined();
      }
    }
  });

  it("should build cumulative prompts correctly", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Get initial haiku count
    const initialHaikus = await getAllHaikus();
    const initialCount = initialHaikus.length;

    // Submit first haiku
    const result1 = await caller.haiku.submit({
      authorName: "User One",
      line1: "Mountains touch the sky",
      line2: "Silent peaks in morning light",
      line3: "Peace fills the valley",
    });

    // Submit second haiku
    const result2 = await caller.haiku.submit({
      authorName: "User Two",
      line1: "Rivers flow below",
      line2: "Carving paths through ancient stone",
      line3: "Time's endless journey",
    });

    // Verify both submissions succeeded
    expect(result1.success).toBe(true);
    expect(result2.success).toBe(true);

    // Verify cumulative prompt building
    const allImages = await getAllImagesWithHaikus();
    const latestImage = allImages[0];

    expect(latestImage).toBeDefined();
    expect(latestImage!.image.cumulativePrompt).toContain("Mountains touch the sky");
    expect(latestImage!.image.cumulativePrompt).toContain("Rivers flow below");

    // Verify haiku count increased
    const finalHaikus = await getAllHaikus();
    expect(finalHaikus.length).toBe(initialCount + 2);
  }, 240000); // 4 minute timeout for two image generations
});
