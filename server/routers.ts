import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { createHaiku, getAllHaikus, createGeneratedImage, getAllImagesWithHaikus } from "./db";
import { generateImageWithFluxSchnell, downloadImage } from "./falApi";
import { storagePut } from "./storage";
import { nanoid } from "nanoid";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  haiku: router({
    /**
     * Submit a new haiku and generate cumulative artwork
     */
    submit: publicProcedure
      .input(
        z.object({
          authorName: z.string().min(1).max(255),
          line1: z.string().min(1).max(255),
          line2: z.string().min(1).max(255),
          line3: z.string().min(1).max(255),
        })
      )
      .mutation(async ({ input }) => {
        // Save the haiku to database
        const haikuResult = await createHaiku(input);
        const insertId = (haikuResult as any).insertId;
        
        if (!insertId || insertId === undefined || insertId === null) {
          throw new Error('Failed to get insertId from haiku creation');
        }
        
        const haikuId = typeof insertId === 'bigint' ? Number(insertId) : Number(insertId);

        // Get all haikus to build cumulative prompt
        const allHaikus = await getAllHaikus();
        
        // Build enhanced cumulative prompt that integrates all previous haikus
        // Each haiku contributes to the evolving visual narrative
        let visualDescription = "";
        
        if (allHaikus.length === 1) {
          // First haiku - establish the base scene
          const h = allHaikus[0]!;
          visualDescription = `${h.line1}, ${h.line2}, ${h.line3}`;
        } else {
          // Multiple haikus - build upon previous imagery
          const haikuDescriptions = allHaikus.map((h, index) => {
            if (index === 0) {
              return `In the scene: ${h.line1}, ${h.line2}, ${h.line3}`;
            } else {
              return `with ${h.line1}, ${h.line2}, ${h.line3}`;
            }
          });
          visualDescription = haikuDescriptions.join(", ");
        }
        
        // Add artistic style direction for beautiful watercolor/painting aesthetic
        const stylePrompt = "Beautiful watercolor painting with soft brushstrokes and flowing colors, mixed with impressionist painting techniques, delicate details, artistic composition, dreamy atmosphere";
        
        // Combine visual description with style
        const cumulativePrompt = `${visualDescription}. ${stylePrompt}`;

        // Generate image using Flux Schnell
        const imageResult = await generateImageWithFluxSchnell(cumulativePrompt, {
          image_size: "landscape_16_9",
          num_inference_steps: 4,
        });

        // Download the generated image
        const imageBuffer = await downloadImage(imageResult.images[0]!.url);

        // Upload to S3
        const fileKey = `haiku-images/${nanoid()}.jpg`;
        const { url: imageUrl } = await storagePut(fileKey, imageBuffer, "image/jpeg");

        // Save generated image to database
        await createGeneratedImage({
          imageUrl,
          fileKey,
          cumulativePrompt,
          haikuId,
        });

        return {
          success: true,
          haikuId,
          imageUrl,
        };
      }),

    /**
     * Get all generated images with their haikus for the gallery
     */
    gallery: publicProcedure.query(async () => {
      const imagesWithHaikus = await getAllImagesWithHaikus();
      return imagesWithHaikus.map((item) => ({
        id: item.image.id,
        imageUrl: item.image.imageUrl,
        createdAt: item.image.createdAt,
        haiku: item.haiku
          ? {
              authorName: item.haiku.authorName,
              line1: item.haiku.line1,
              line2: item.haiku.line2,
              line3: item.haiku.line3,
            }
          : null,
      }));
    }),
  }),
});

export type AppRouter = typeof appRouter;
