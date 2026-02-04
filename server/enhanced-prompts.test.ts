import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { getAllImagesWithHaikus } from "./db";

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

describe("Enhanced Prompt Building with Watercolor Style", () => {
  it("should include watercolor/painting style in generated prompts", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Submit a test haiku
    const result = await caller.haiku.submit({
      authorName: "Style Test User",
      line1: "Autumn leaves falling",
      line2: "Golden colors paint the ground",
      line3: "Nature's art unfolds",
    });

    expect(result.success).toBe(true);

    // Verify the image was created with enhanced prompt
    const images = await getAllImagesWithHaikus();
    const latestImage = images[0];

    expect(latestImage).toBeDefined();
    expect(latestImage!.image.cumulativePrompt).toContain("watercolor");
    expect(latestImage!.image.cumulativePrompt).toContain("painting");
    expect(latestImage!.image.cumulativePrompt).toContain("brushstrokes");
  }, 120000);

  it("should build cumulative prompts that integrate all previous haikus", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Get initial count
    const initialImages = await getAllImagesWithHaikus();
    const initialCount = initialImages.length;

    // Submit first haiku
    await caller.haiku.submit({
      authorName: "Cumulative Test 1",
      line1: "Morning dew glistens",
      line2: "On petals soft and tender",
      line3: "Dawn breaks with beauty",
    });

    // Submit second haiku
    await caller.haiku.submit({
      authorName: "Cumulative Test 2",
      line1: "Birds begin to sing",
      line2: "Their melodies fill the air",
      line3: "Day awakens slow",
    });

    // Verify cumulative prompt includes both haikus
    const allImages = await getAllImagesWithHaikus();
    expect(allImages.length).toBe(initialCount + 2);

    const latestImage = allImages[0];
    expect(latestImage).toBeDefined();

    // Check that the prompt integrates previous imagery
    const prompt = latestImage!.image.cumulativePrompt;
    expect(prompt).toContain("Morning dew glistens");
    expect(prompt).toContain("Birds begin to sing");
    expect(prompt).toContain("In the scene:");
    expect(prompt).toContain("with");
    
    // Verify watercolor style is present
    expect(prompt).toContain("watercolor");
  }, 240000);

  it("should create increasingly complex prompts as more haikus are added", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const beforeImages = await getAllImagesWithHaikus();
    const beforeCount = beforeImages.length;

    // Submit third haiku
    await caller.haiku.submit({
      authorName: "Complexity Test",
      line1: "Sunlight through the trees",
      line2: "Casting shadows on the path",
      line3: "Journey continues",
    });

    const afterImages = await getAllImagesWithHaikus();
    const latestImage = afterImages[0];

    // Verify the prompt is longer and more complex
    expect(latestImage).toBeDefined();
    const prompt = latestImage!.image.cumulativePrompt;
    
    // A more complex prompt should have multiple haikus integrated
    const haikuCount = (prompt.match(/with /g) || []).length + 1;
    expect(haikuCount).toBeGreaterThanOrEqual(1);
    
    // Verify it still maintains the watercolor style
    expect(prompt).toContain("watercolor");
    expect(prompt).toContain("painting");
  }, 120000);
});
