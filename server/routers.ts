import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { createHaiku, getAllHaikus, createGeneratedImage, getAllImagesWithHaikus, getActiveCanvas, createCanvasCollection, resetCanvas, getImagesByCanvas, getAllCanvasCollections, getHaikusByCanvas } from "./db";
import { canvasCollections } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import { getStylePromptSuffix, getAllStyles, type ArtStyleType } from "./artStyles";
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
          artStyle: z.enum(["watercolor", "oil_painting", "ink_wash", "digital_art"]).default("watercolor"),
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

        // Get or create active canvas
        let activeCanvas = await getActiveCanvas();
        if (!activeCanvas) {
          const newCanvasResult = await createCanvasCollection({
            name: "Main Canvas",
            description: "The original collaborative haiku canvas",
            artStyle: input.artStyle, // Set art style on first submission
            isActive: 1,
          });
          activeCanvas = { 
            id: Number((newCanvasResult as any).insertId), 
            name: "Main Canvas", 
            description: "The original collaborative haiku canvas", 
            artStyle: input.artStyle,
            isActive: 1, 
            createdAt: new Date() 
          };
        }

        // Determine the art style to use
        let effectiveArtStyle: ArtStyleType;
        if (activeCanvas.artStyle) {
          // Canvas already has a style - use it (ignore user's selection)
          effectiveArtStyle = activeCanvas.artStyle as ArtStyleType;
        } else {
          // First submission to this canvas - set the style
          effectiveArtStyle = input.artStyle;
          // Update canvas with the chosen art style
          const db = await import("./db").then(m => m.getDb());
          if (db) {
            await db.update(canvasCollections)
              .set({ artStyle: effectiveArtStyle })
              .where(eq(canvasCollections.id, activeCanvas.id));
          }
        }

        // Get all haikus for this canvas to build cumulative prompt
        const canvasHaikus = await getHaikusByCanvas(activeCanvas.id);
        const allHaikus = [...canvasHaikus, { id: haikuId, ...input, createdAt: new Date() }];
        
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
        
        // Get style-specific prompt suffix using the effective art style
        const stylePrompt = getStylePromptSuffix(effectiveArtStyle);
        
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

        // Save generated image to database with the effective art style
        await createGeneratedImage({
          imageUrl,
          artStyle: effectiveArtStyle,
          canvasId: activeCanvas.id,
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
     * Also returns canvas info including locked art style
     */
    gallery: publicProcedure.query(async () => {
      const activeCanvas = await getActiveCanvas();
      if (!activeCanvas) {
        return { images: [], canvas: null };
      }
      
      const imagesWithHaikus = await getImagesByCanvas(activeCanvas.id);
      const images = imagesWithHaikus.map((item) => ({
        id: item.image.id,
        imageUrl: item.image.imageUrl,
        artStyle: item.image.artStyle,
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

      return {
        images,
        canvas: {
          id: activeCanvas.id,
          name: activeCanvas.name,
          artStyle: activeCanvas.artStyle, // null if no submissions yet
          isEmpty: images.length === 0,
        },
      };
    }),

    /**
     * Get available art styles
     */
    getStyles: publicProcedure.query(() => {
      return getAllStyles();
    }),

    /**
     * Reset canvas - archive current and start fresh
     */
    resetCanvas: publicProcedure
      .input(
        z.object({
          name: z.string().min(1).max(255),
          description: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const result = await resetCanvas(input.name, input.description);
        return {
          success: true,
          canvasId: Number((result as any).insertId),
        };
      }),

    /**
     * Get all canvas collections
     */
    getAllCanvases: publicProcedure.query(async () => {
      return await getAllCanvasCollections();
    }),

    /**
     * Get time-lapse data for current canvas
     */
    getTimeLapse: publicProcedure.query(async () => {
      const activeCanvas = await getActiveCanvas();
      if (!activeCanvas) {
        return [];
      }
      
      const imagesWithHaikus = await getImagesByCanvas(activeCanvas.id);
      // Return in chronological order (oldest first) for time-lapse
      return imagesWithHaikus.reverse().map((item, index) => ({
        id: item.image.id,
        imageUrl: item.image.imageUrl,
        artStyle: item.image.artStyle,
        sequence: index + 1,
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
