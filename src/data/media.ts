/**
 * Centralized media configuration.
 * Replace `public/videos/showreel.mp4` (or update this path) to update both
 * the hero preview stage and the full-screen lightbox modal automatically.
 */
export const SHOWREEL_CONFIG = {
  id: "showreel",
  title: "Showreel",
  src: "/videos/showreel.mp4",
  posterSrc: "/images/showreel.webp",
  posterAlt: "Featured showreel preview frame",
  fps: 24,
} as const;

export const NLE_FPS = 24;

/**
 * Formats seconds into a Premiere Pro / After Effects style HH:MM:SS:FF timecode.
 */
export function formatTimecode(seconds: number, fps = NLE_FPS): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00:00:00";
  const totalFrames = Math.floor(seconds * fps + 1e-6);
  const frames = totalFrames % fps;
  const totalSeconds = Math.floor(totalFrames / fps);
  const secs = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const mins = totalMinutes % 60;
  const hrs = Math.floor(totalMinutes / 60);

  return [hrs, mins, secs, frames]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}
