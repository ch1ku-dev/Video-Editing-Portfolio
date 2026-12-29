import type { BeforeAfterCrop } from "@/components/before-after-slider";

export interface ColorGradeComparison {
  id: string;
  title: string;
  caption?: string;
  /** Path under /public (supports both images like .jpg/.webp and videos like .mp4/.webm). */
  rawSrc: string;
  /** Path under /public (supports both images like .jpg/.webp and videos like .mp4/.webm). */
  gradedSrc: string;
  rawAlt: string;
  gradedAlt: string;
  beforeLabel?: string;
  afterLabel?: string;
  aspectRatio?: string;
  orientation?: "landscape" | "portrait";
  rawCrop?: BeforeAfterCrop;
}

/**
 * Flagship breakdown comparisons wired into the Selected Work showcase.
 * Swap `rawSrc` and `gradedSrc` with any matching image or MP4/WebM clip pair under `public/`.
 */
export const colorGradeComparisons: ColorGradeComparison[] = [
  {
    id: "grade-01",
    title: "Woodland Study",
    caption: "Raw / Layers → Final Grade",
    rawSrc: "/images/before-after/raw-01.jpg",
    gradedSrc: "/images/before-after/graded-01.jpg",
    rawAlt:
      "Ungraded raw footage of a tabby cat standing on a forest path beside a tree trunk",
    gradedAlt:
      "Color-graded frame of the same tabby cat with deep shadows, richer greens, and warm tonal contrast",
    beforeLabel: "RAW / LAYERS",
    afterLabel: "FINAL GRADE",
    aspectRatio: "4058 / 2283",
    // raw-01.jpg is 4948x3280; graded-01.jpg is a 1:1 native 4058x2283 crop from (833, 614).
    rawCrop: {
      sourceWidth: 4948,
      sourceHeight: 3280,
      x: 833,
      y: 614,
      width: 4058,
      height: 2283,
    },
  },
  {
    id: "grade-02",
    title: "Golden Canopy",
    caption: "Raw / Layers → Final Grade",
    rawSrc: "/images/before-after/raw-02.jpg",
    gradedSrc: "/images/before-after/graded-02.jpg",
    rawAlt:
      "Ungraded raw backlit portrait of a woman in a sunlit forest wearing a white shirt and light trousers",
    gradedAlt:
      "Color-graded frame of the same backlit forest portrait with warm golden highlights, richer skin tones, and cinematic contrast",
    beforeLabel: "RAW / LAYERS",
    afterLabel: "FINAL GRADE",
    aspectRatio: "5472 / 3648",
    // raw-02.jpg is 5496x3670; graded-02.jpg is a 1:1 native 5472x3648 crop from (12, 12).
    rawCrop: {
      sourceWidth: 5496,
      sourceHeight: 3670,
      x: 12,
      y: 12,
      width: 5472,
      height: 3648,
    },
  },
  {
    id: "grade-03",
    title: "Golden Canopy",
    caption: "RAW Color Grade",
    rawSrc: "/images/before-after/raw-03.jpg",
    gradedSrc: "/images/before-after/graded-03.jpg",
    rawAlt:
      "Ungraded raw vertical frame of a woman in a flowing yellow dress twirling down a stone path beneath a green tree canopy",
    gradedAlt:
      "Color-graded vertical frame of the same woman in a golden dress with deep moody canopy shadows and warm dappled sunlight across the stone path",
    beforeLabel: "RAW / LAYERS",
    afterLabel: "FINAL GRADE",
    aspectRatio: "2 / 3",
    orientation: "portrait",
  },
  {
    id: "grade-04",
    title: "Golden Nostalgia",
    caption: "RAW Color Grade",
    rawSrc: "/images/before-after/raw-04.jpg",
    gradedSrc: "/images/before-after/graded-04.jpg",
    rawAlt:
      "Ungraded raw landscape frame of two children playing on a banyan tree root swing beside a tiled-roof village house in tall grass",
    gradedAlt:
      "Color-graded landscape frame of the same village scene with warm golden-hour sunlight, amber tall grass, and nostalgic cinematic contrast",
    beforeLabel: "RAW / LAYERS",
    afterLabel: "FINAL GRADE",
    aspectRatio: "3 / 2",
    orientation: "landscape",
  },
];
