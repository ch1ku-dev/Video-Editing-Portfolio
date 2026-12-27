import type { BeforeAfterCrop } from "@/components/before-after-slider";

export interface ColorGradeComparison {
  id: string;
  title: string;
  caption?: string;
  rawSrc: string;
  gradedSrc: string;
  rawAlt: string;
  gradedAlt: string;
  beforeLabel?: string;
  afterLabel?: string;
  aspectRatio?: string;
  rawCrop?: BeforeAfterCrop;
}

export const colorGradeComparisons: ColorGradeComparison[] = [
  {
    id: "grade-01",
    title: "Woodland Study",
    caption: "Before / After Grade",
    rawSrc: "/images/before-after/raw-01.jpg",
    gradedSrc: "/images/before-after/graded-01.jpg",
    rawAlt: "Ungraded raw footage of a tabby cat standing on a forest path beside a tree trunk",
    gradedAlt: "Color-graded frame of the same tabby cat with deep shadows, richer greens, and warm tonal contrast",
    beforeLabel: "BEFORE",
    afterLabel: "AFTER",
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
    caption: "Before / After Grade",
    rawSrc: "/images/before-after/raw-02.jpg",
    gradedSrc: "/images/before-after/graded-02.jpg",
    rawAlt: "Ungraded raw backlit portrait of a woman in a sunlit forest wearing a white shirt and light trousers",
    gradedAlt: "Color-graded frame of the same backlit forest portrait with warm golden highlights, richer skin tones, and cinematic contrast",
    beforeLabel: "BEFORE",
    afterLabel: "AFTER",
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
];
