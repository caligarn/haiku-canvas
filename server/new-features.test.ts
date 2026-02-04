import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { getActiveCanvas, getAllCanvasCollections, getImagesByCanvas } from "./db";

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

describe("New Features: Art Styles, Canvas Reset, Time-lapse", () => {
  it("should return all available art styles", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const styles = await caller.haiku.getStyles();

    expect(styles).toBeDefined();
    expect(styles.length).toBe(4);
    expect(styles.map(s => s.id)).toContain("watercolor");
    expect(styles.map(s => s.id)).toContain("oil_painting");
    expect(styles.map(s => s.id)).toContain("ink_wash");
    expect(styles.map(s => s.id)).toContain("digital_art");
  });

  it("should submit haiku with selected art style", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.haiku.submit({
      authorName: "Oil Painting Test",
      line1: "Bold strokes of color",
      line2: "Rich textures bring life to art",
      line3: "Canvas comes alive",
      artStyle: "oil_painting",
    });

    expect(result.success).toBe(true);
    expect(result.imageUrl).toBeDefined();

    // Verify the image was created with the correct style
    const gallery = await caller.haiku.gallery();
    const latestImage = gallery[0];
    expect(latestImage?.artStyle).toBe("oil_painting");
  }, 120000);

  it("should submit haiku with ink wash style", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.haiku.submit({
      authorName: "Ink Wash Test",
      line1: "Black ink flows gently",
      line2: "Minimalist brush captures peace",
      line3: "Zen in each stroke",
      artStyle: "ink_wash",
    });

    expect(result.success).toBe(true);

    const gallery = await caller.haiku.gallery();
    const latestImage = gallery[0];
    expect(latestImage?.artStyle).toBe("ink_wash");
  }, 120000);

  it("should reset canvas and start new collection", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Get current canvas before reset
    const beforeCanvas = await getActiveCanvas();
    expect(beforeCanvas).toBeDefined();

    // Get images before reset
    const beforeImages = await caller.haiku.gallery();
    const beforeCount = beforeImages.length;

    // Reset canvas
    const resetResult = await caller.haiku.resetCanvas({
      name: "Test Canvas 2",
      description: "Second test canvas",
    });

    expect(resetResult.success).toBe(true);
    expect(resetResult.canvasId).toBeDefined();

    // Verify new canvas is active
    const afterCanvas = await getActiveCanvas();
    expect(afterCanvas).toBeDefined();
    expect(afterCanvas!.name).toBe("Test Canvas 2");
    expect(afterCanvas!.isActive).toBe(1);

    // Verify old canvas is archived
    const allCanvases = await getAllCanvasCollections();
    const oldCanvas = allCanvases.find(c => c.id === beforeCanvas!.id);
    expect(oldCanvas?.isActive).toBe(0);

    // Verify gallery is empty for new canvas
    const afterImages = await caller.haiku.gallery();
    expect(afterImages.length).toBe(0);

    // Verify old images are still in database but not in active gallery
    const oldCanvasImages = await getImagesByCanvas(beforeCanvas!.id);
    expect(oldCanvasImages.length).toBe(beforeCount);
  });

  it("should return time-lapse data in chronological order", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Submit multiple haikus to create time-lapse data
    await caller.haiku.submit({
      authorName: "Time-lapse Test 1",
      line1: "First haiku begins",
      line2: "Setting the stage for the rest",
      line3: "Journey starts today",
      artStyle: "watercolor",
    });

    await caller.haiku.submit({
      authorName: "Time-lapse Test 2",
      line1: "Second builds upon",
      line2: "The foundation of the first",
      line3: "Growing more complex",
      artStyle: "digital_art",
    });

    // Get time-lapse data
    const timeLapse = await caller.haiku.getTimeLapse();

    expect(timeLapse.length).toBeGreaterThanOrEqual(2);

    // Verify chronological order (oldest first)
    for (let i = 0; i < timeLapse.length - 1; i++) {
      const current = timeLapse[i]!;
      const next = timeLapse[i + 1]!;
      expect(current.sequence).toBeLessThan(next.sequence);
      expect(new Date(current.createdAt).getTime()).toBeLessThanOrEqual(
        new Date(next.createdAt).getTime()
      );
    }

    // Verify sequence numbers start from 1
    expect(timeLapse[0]?.sequence).toBe(1);
  }, 240000);

  it("should maintain different art styles across submissions", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const styles: Array<"watercolor" | "oil_painting" | "ink_wash" | "digital_art"> = [
      "watercolor",
      "oil_painting",
      "ink_wash",
      "digital_art",
    ];

    const beforeCount = (await caller.haiku.gallery()).length;

    // Submit one haiku with each style
    for (const style of styles) {
      await caller.haiku.submit({
        authorName: `Style Mix Test - ${style}`,
        line1: "Different styles mix",
        line2: "Each one brings unique beauty",
        line3: "Variety blooms",
        artStyle: style,
      });
    }

    const gallery = await caller.haiku.gallery();
    expect(gallery.length).toBe(beforeCount + 4);

    // Verify all styles are present
    const usedStyles = gallery.slice(0, 4).map(img => img.artStyle);
    expect(usedStyles).toContain("watercolor");
    expect(usedStyles).toContain("oil_painting");
    expect(usedStyles).toContain("ink_wash");
    expect(usedStyles).toContain("digital_art");
  }, 480000);
});
