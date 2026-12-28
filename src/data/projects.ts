import { SHOWREEL_CONFIG } from "./media";

export const projectCategories = [
  "Shorts",
  "Motion Graphics",
] as const;

export type ProjectCategory = (typeof projectCategories)[number];

export interface Project {
  id: string;
  title: string;
  category: ProjectCategory;
  videoSrc?: string;
  posterSrc: string;
  posterAlt: string;
  type: string;
  role: string;
  software: readonly string[];
  description: string;
  order: number;
  homeFeaturedOrder?: number;
}

// Add media to public/videos and public/images, then add an entry here.
export const projects: readonly Project[] = [
  {
    id: "short-01",
    title: "Understanding Autism",
    category: "Shorts",
    videoSrc: "/videos/short-01.mp4",
    posterSrc: "/images/short-01.webp",
    posterAlt: "The speaker looks into the camera in an outdoor setting.",
    type: "Personal Editing Project",
    role: "Short-Form Editing · Talking Head",
    software: [],
    description:
      "A talking-head edit focused on clear communication, readable captions, pacing, and storytelling.",
    order: 1,
    homeFeaturedOrder: 2,
  },
  {
    id: "short-02",
    title: "Adding Value — Talking Head",
    category: "Shorts",
    videoSrc: "/videos/short-02.mp4",
    posterSrc: "/images/short-02-poster.webp",
    posterAlt:
      "A speaker in sunglasses and a dark knit sweater sitting on a beach and talking to the camera.",
    type: "Talking Head Short",
    role: "Short-Form Editing · Talking Head",
    software: [],
    description:
      "A talking-head edit focused on growth mindset and problem solving, with kinetic captions, visual callouts, and clean pacing.",
    order: 2,
    homeFeaturedOrder: 3,
  },
  {
    id: "short-03",
    title: "Going All-In — Talking Head",
    category: "Shorts",
    videoSrc: "/videos/short-03.mp4",
    posterSrc: "/images/short-03-poster.webp",
    posterAlt:
      "A speaker in a camo cap speaking into a studio microphone with warm rim lighting.",
    type: "Talking Head Short",
    role: "Short-Form Editing · Talking Head",
    software: [],
    description:
      "A high-contrast studio talking-head edit built around a strong opening hook, bold captions, and punchy short-form pacing.",
    order: 3,
    homeFeaturedOrder: 4,
  },
  {
    id: "motion-01",
    title: "FLOW — SaaS Motion Design",
    category: "Motion Graphics",
    videoSrc: "/videos/motion-01.mp4",
    posterSrc: "/images/motion-01.webp",
    posterAlt: "A dark purple FLOW dashboard with a circular time tracker.",
    type: "Personal Concept Project",
    role: "Motion Design · Brand Animation",
    // Add software only after confirming it was used on this project.
    software: [],
    description:
      "A fictional SaaS brand exploring typography, fluid transitions, and product-focused motion.",
    order: 1,
    homeFeaturedOrder: 1,
  },
];

export type GalleryMedia = Pick<
  Project,
  "id" | "title" | "videoSrc" | "posterSrc" | "posterAlt" | "homeFeaturedOrder"
> &
  Partial<Pick<Project, "category" | "type" | "role" | "description">>;

export const featuredShowreel: GalleryMedia & { videoSrc: string } = {
  id: SHOWREEL_CONFIG.id,
  title: SHOWREEL_CONFIG.title,
  videoSrc: SHOWREEL_CONFIG.src,
  posterSrc: SHOWREEL_CONFIG.posterSrc,
  posterAlt: SHOWREEL_CONFIG.posterAlt,
};

// Each pair is one Work gallery row. homeFeaturedOrder separately controls Home.
export const motionGalleryProjects: readonly GalleryMedia[] = projects.filter(
  (project) => project.category === "Motion Graphics",
);

export const homeFeaturedProjects = [
  featuredShowreel,
  ...motionGalleryProjects,
  ...projects.filter((project) => project.category !== "Motion Graphics"),
]
  .filter((project) => project.homeFeaturedOrder !== undefined)
  .sort((a, b) => (a.homeFeaturedOrder ?? 0) - (b.homeFeaturedOrder ?? 0));
