import axios from "axios";

const FAL_API_KEY = process.env.FAL_API_KEY;
const FAL_API_URL = "https://queue.fal.run/fal-ai/flux/schnell";

export interface FluxSchnellRequest {
  prompt: string;
  image_size?: "square_hd" | "square" | "portrait_4_3" | "portrait_16_9" | "landscape_4_3" | "landscape_16_9";
  num_inference_steps?: number;
  num_images?: number;
  enable_safety_checker?: boolean;
}

export interface FluxSchnellQueueResponse {
  status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED";
  request_id: string;
  response_url: string;
  status_url: string;
  cancel_url: string;
  logs: any;
  metrics: Record<string, any>;
  queue_position?: number;
}

export interface FluxSchnellResponse {
  images: Array<{
    url: string;
    width: number;
    height: number;
    content_type: string;
  }>;
  timings: {
    inference: number;
  };
  seed: number;
  has_nsfw_concepts: boolean[];
  prompt: string;
}

/**
 * Generate an image using Flux Schnell via FAL API
 */
export async function generateImageWithFluxSchnell(
  prompt: string,
  options?: Partial<FluxSchnellRequest>
): Promise<FluxSchnellResponse> {
  if (!FAL_API_KEY) {
    throw new Error("FAL_API_KEY is not configured");
  }

  const requestBody: FluxSchnellRequest = {
    prompt,
    image_size: options?.image_size || "landscape_16_9",
    num_inference_steps: options?.num_inference_steps || 4,
    num_images: options?.num_images || 1,
    enable_safety_checker: options?.enable_safety_checker ?? true,
  };

  try {
    // Submit the request to the queue
    const queueResponse = await axios.post<FluxSchnellQueueResponse>(FAL_API_URL, requestBody, {
      headers: {
        Authorization: `Key ${FAL_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeout: 60000,
    });

    // Poll the status URL until the image is ready
    const statusUrl = queueResponse.data.status_url;
    let attempts = 0;
    const maxAttempts = 60; // 60 attempts with 2 second intervals = 2 minutes max

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds between polls
      
      const statusResponse = await axios.get<FluxSchnellQueueResponse | FluxSchnellResponse>(statusUrl, {
        headers: {
          Authorization: `Key ${FAL_API_KEY}`,
        },
        timeout: 10000,
      });

      const status = statusResponse.data;
      
      // Check if the response has images (completed)
      if ('images' in status && status.images) {
        return status as FluxSchnellResponse;
      }

      // Check status field
      if ('status' in status) {
        if (status.status === 'COMPLETED') {
          // Fetch the final result from response_url
          const resultResponse = await axios.get<FluxSchnellResponse>(queueResponse.data.response_url, {
            headers: {
              Authorization: `Key ${FAL_API_KEY}`,
            },
            timeout: 10000,
          });
          return resultResponse.data;
        }
      }

      attempts++;
    }

    throw new Error("Image generation timed out after 2 minutes");
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error("[FAL API] Error:", error.response?.data || error.message);
      throw new Error(
        `FAL API error: ${error.response?.data?.detail || error.message}`
      );
    }
    throw error;
  }
}

/**
 * Download image from URL and return as Buffer
 */
export async function downloadImage(url: string): Promise<Buffer> {
  try {
    const response = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 30000,
    });
    return Buffer.from(response.data);
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(`Failed to download image: ${error.message}`);
    }
    throw error;
  }
}
