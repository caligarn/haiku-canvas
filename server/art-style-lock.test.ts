import { describe, expect, it, beforeAll } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { getActiveCanvas } from "./db";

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

describe("Art Style Locking per Canvas", () => {
  it("should allow first submission to set canvas art style", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Reset to a fresh canvas
    await caller.haiku.resetCanvas({
      name: "Style Lock Test Canvas",
      description: "Testing art style locking",
    });

    // First submission chooses watercolor
    const result = await caller.haiku.submit({
      authorName: "First Contributor",
      line1: "Gentle brush strokes flow",
      line2: "Watercolor dreams take shape",
      line3: "Soft hues blend as one",
      artStyle: "watercolor",
    });

    expect(result.success).toBe(true);

    // Verify canvas now has watercolor style locked
    const activeCanvas = await getActiveCanvas();
    expect(activeCanvas).toBeDefined();
    expect(activeCanvas!.artStyle).toBe("watercolor");
  }, 120000);

  it("should enforce canvas art style for subsequent submissions", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Get current canvas (should have watercolor from previous test)
    const canvasBefore = await getActiveCanvas();
    expect(canvasBefore?.artStyle).toBe("watercolor");

    // Second submission tries to use oil_painting but should be overridden
    const result = await caller.haiku.submit({
      authorName: "Second Contributor",
      line1: "Bold colors emerge",
      line2: "Thick paint layers build texture",
      line3: "Canvas comes alive",
      artStyle: "oil_painting", // This should be ignored
    });

    expect(result.success).toBe(true);

    // Verify the generated image uses watercolor, not oil_painting
    const gallery = await caller.haiku.gallery();
    const latestImage = gallery.images[0];
    expect(latestImage?.artStyle).toBe("watercolor"); // Should be watercolor, not oil_painting
  }, 120000);

  it("should maintain consistent art style across multiple submissions", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Submit multiple haikus with different requested styles
    const submissions = [
      {
        authorName: "Third Contributor",
        line1: "Ink flows like water",
        line2: "Minimalist strokes capture zen",
        line3: "Simplicity speaks",
        artStyle: "ink_wash" as const,
      },
      {
        authorName: "Fourth Contributor",
        line1: "Digital pixels",
        line2: "Modern art meets tradition",
        line3: "Technology blooms",
        artStyle: "digital_art" as const,
      },
    ];

    for (const submission of submissions) {
      await caller.haiku.submit(submission);
    }

    // Verify all images in gallery use watercolor
    const gallery = await caller.haiku.gallery();
    expect(gallery.images.length).toBeGreaterThanOrEqual(4);

    // Check that all images use watercolor style
    const allWatercolor = gallery.images.every(img => img.artStyle === "watercolor");
    expect(allWatercolor).toBe(true);
  }, 240000);

  it("should allow new canvas to choose different art style", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Reset to a new canvas
    await caller.haiku.resetCanvas({
      name: "New Style Canvas",
      description: "Testing new canvas with different style",
    });

    // First submission to new canvas chooses ink_wash
    const result = await caller.haiku.submit({
      authorName: "New Canvas First",
      line1: "Black ink on white",
      line2: "Traditional brush captures peace",
      line3: "Zen in each stroke",
      artStyle: "ink_wash",
    });

    expect(result.success).toBe(true);

    // Verify new canvas has ink_wash style
    const activeCanvas = await getActiveCanvas();
    expect(activeCanvas?.artStyle).toBe("ink_wash");

    // Verify gallery reflects new style
    const gallery = await caller.haiku.gallery();
    expect(gallery.canvas?.artStyle).toBe("ink_wash");
    expect(gallery.images[0]?.artStyle).toBe("ink_wash");
  }, 120000);

  it("should return canvas info with art style in gallery endpoint", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const gallery = await caller.haiku.gallery();

    expect(gallery.canvas).toBeDefined();
    expect(gallery.canvas?.artStyle).toBeDefined();
    expect(gallery.canvas?.isEmpty).toBe(false);
    expect(gallery.images).toBeDefined();
    expect(Array.isArray(gallery.images)).toBe(true);
  });
});
