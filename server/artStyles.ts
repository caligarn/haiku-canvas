/**
 * Art style configurations for image generation
 */

export type ArtStyleType = "watercolor" | "oil_painting" | "ink_wash" | "digital_art";

export interface ArtStyle {
  id: ArtStyleType;
  name: string;
  description: string;
  promptSuffix: string;
}

export const ART_STYLES: Record<ArtStyleType, ArtStyle> = {
  watercolor: {
    id: "watercolor",
    name: "Watercolor",
    description: "Soft, flowing watercolor with delicate brushstrokes",
    promptSuffix: "Beautiful watercolor painting with soft brushstrokes and flowing colors, mixed with impressionist painting techniques, delicate details, artistic composition, dreamy atmosphere",
  },
  oil_painting: {
    id: "oil_painting",
    name: "Oil Painting",
    description: "Rich, textured oil painting with bold colors",
    promptSuffix: "Masterful oil painting with rich textures and bold brushwork, classical painting techniques, vibrant colors, dramatic lighting, museum-quality artwork, thick impasto technique",
  },
  ink_wash: {
    id: "ink_wash",
    name: "Ink Wash",
    description: "Traditional East Asian ink wash with minimalist elegance",
    promptSuffix: "Traditional sumi-e ink wash painting, minimalist East Asian brush painting, flowing black ink on rice paper, elegant simplicity, zen aesthetic, subtle gradations, masterful brushwork",
  },
  digital_art: {
    id: "digital_art",
    name: "Digital Art",
    description: "Modern digital illustration with vibrant details",
    promptSuffix: "Stunning digital art illustration, modern digital painting, vibrant colors, detailed rendering, professional concept art, cinematic composition, high-quality digital artwork",
  },
};

export function getStylePromptSuffix(styleId: ArtStyleType): string {
  return ART_STYLES[styleId]?.promptSuffix || ART_STYLES.watercolor.promptSuffix;
}

export function getStyleName(styleId: ArtStyleType): string {
  return ART_STYLES[styleId]?.name || "Watercolor";
}

export function getAllStyles(): ArtStyle[] {
  return Object.values(ART_STYLES);
}
