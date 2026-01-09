import { describe, expect, it } from "vitest";
import { generateImageWithFluxSchnell } from "./falApi";

describe("FAL API Integration", () => {
  it("validates FAL API key by generating a simple test image", async () => {
    // Use a simple, safe prompt to test the API
    const testPrompt = "A peaceful zen garden with cherry blossoms";

    const result = await generateImageWithFluxSchnell(testPrompt, {
      num_inference_steps: 4, // Minimum steps for faster test
      num_images: 1,
    });

    // Verify the response structure
    console.log("FAL API Response:", JSON.stringify(result, null, 2));
    expect(result).toBeDefined();
    expect(result.images).toBeDefined();
    expect(Array.isArray(result.images)).toBe(true);
    expect(result.images.length).toBeGreaterThan(0);
    expect(result.images[0]?.url).toBeDefined();
    expect(result.images[0]?.url).toMatch(/^https?:\/\//);
    expect(result.prompt).toBe(testPrompt);
  }, 60000); // 60 second timeout for image generation
});
