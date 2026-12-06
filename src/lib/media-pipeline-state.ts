/** One generated image variant card in the media-pipeline workflow UI
 * (image-workflow.tsx). NOTE: distinct from `ImageVariant` above — that is a
 * string union naming asset stages; this is the full record the UI tracks. */
export type GeneratedVariantStatus = 'REVIEW' | 'APPROVED' | 'REJECTED';
export interface GeneratedVariant {
  id: string;
  sourceUrl: string;
  generatedUrl: string;
  stage: string;   // pipeline stage label, e.g. 'JUST_LISTED'
  ratio: string;   // output aspect ratio, e.g. '16:9'
  style: string;   // render style, e.g. 'DAY' | 'NIGHT'
  status: GeneratedVariantStatus;
  prompt: string;
  caption: string;
}

export type ImageVariant = 'ORIGINAL' | 'ENHANCED' | 'WATERMARKED' | 'SOCIAL_SQUARE' | 'VIRTUAL_STAGED';

export interface ProcessedImage {
  id: string;
  url: string;
  variant: ImageVariant;
  createdAt: Date;
}
