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
  featured?: boolean;
  order: number;
  homeFeaturedOrder?: number;
}

// Add media to public/videos and public/images, then add an entry here.
export const projects: readonly Project[] = [
  {
    id: "parle-g",
    title: "Parle-G — Not Just a Biscuit",
    category: "Motion Graphics",
    videoSrc: "/videos/parle-g.mp4",
    posterSrc: "/thumbnails/parle-g.jpg",
    posterAlt: "Parle-G — Not Just a Biscuit 16:9 brand documentary preview frame.",
    type: "2.5D Documentary · Motion & Sound Design",
    role: "2.5D Documentary · Motion & Sound Design",
    software: ["After Effects", "Premiere Pro"],
    description:
      "16:9 brand documentary tracing Parle-G's journey from 1939 Vile Parle to Indian tea stalls—crafted with 2.5D parallax depth, textured kinetic typography, and custom Foley sound design.",
    featured: true,
    order: 1,
    homeFeaturedOrder: 1,
  },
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
    order: 3,
    homeFeaturedOrder: 4,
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
    order: 1,
    homeFeaturedOrder: 2,
  },
];

export type GalleryMedia = Pick<
  Project,
  "id" | "title" | "videoSrc" | "posterSrc" | "posterAlt" | "homeFeaturedOrder"
> &
  Partial<
    Pick<
      Project,
      "category" | "type" | "role" | "description" | "software" | "featured"
    >
  >;

export const featuredShowreel: GalleryMedia & { videoSrc: string } = {
  id: SHOWREEL_CONFIG.id,
  title: SHOWREEL_CONFIG.title,
  videoSrc: SHOWREEL_CONFIG.src,
  posterSrc: SHOWREEL_CONFIG.posterSrc,
  posterAlt: SHOWREEL_CONFIG.posterAlt,
};

// Each pair is one Work gallery row. homeFeaturedOrder separately controls Home.
export const motionGalleryProjects: readonly GalleryMedia[] = projects
  .filter((project) => project.category === "Motion Graphics")
  .sort((a, b) => a.order - b.order);

export const homeFeaturedProjects = [
  featuredShowreel,
  ...motionGalleryProjects,
  ...projects.filter((project) => project.category !== "Motion Graphics"),
]
  .filter((project) => project.homeFeaturedOrder !== undefined)
  .sort((a, b) => (a.homeFeaturedOrder ?? 0) - (b.homeFeaturedOrder ?? 0));
