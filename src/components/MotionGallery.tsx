"use client";

import Image from "next/image";
import { Play, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import type { GalleryMedia, Project } from "@/src/data/projects";
import { formatTimecode, NLE_FPS } from "@/src/data/media";
import { VideoPlayer } from "./VideoPlayer";
import { formatTime, setGalleryPlaying } from "./work-media";
import "./motion-gallery.css";

const hoverQuery =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export type GalleryItem = GalleryMedia & {
  videoAvailable: boolean;
  posterAvailable: boolean;
  duration?: number;
};

type PlayableGalleryItem = GalleryItem & { videoSrc: string };

type ShortFormDetails = Pick<Project, "category" | "description" | "type"> & {
  role?: Project["role"];
};

type MotionGalleryProps =
  | {
      showreel?: GalleryItem;
      projects: readonly GalleryItem[];
      variant?: "hero" | "showreel" | "motion";
    }
  | {
      showreel?: never;
      projects: readonly (GalleryItem & ShortFormDetails)[];
      variant: "short-form";
    };

function MotionDialog({
  item,
  onClose,
}: {
  item: PlayableGalleryItem;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="motion-dialog"
      aria-labelledby={titleId}
      onClose={(event) => {
        if (!event.currentTarget.open) {
          event.currentTarget.querySelector("video")?.pause();
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="motion-dialog-panel" ref={panel}>
        <header className="motion-dialog-header">
          <h2 id={titleId}>{item.title}</h2>
          <button
            type="button"
            className="work-controlButton"
            aria-label="Close video"
            onClick={() => dialog.current?.close()}
            autoFocus
          >
            <X size={21} aria-hidden="true" />
          </button>
        </header>
        <VideoPlayer
          title={item.title}
          videoSrc={item.videoSrc}
          posterSrc={item.posterAvailable ? item.posterSrc : undefined}
          videoAvailable={item.videoAvailable}
          fullscreenTarget={panel}
        />
      </div>
    </dialog>
  );
}

function MotionCard({
  id,
  item,
  sizes,
  featured = false,
  showcase = false,
  shortForm,
  onScrubStart,
  onScrubMove,
  onScrubEnd,
  onTouchScrubDown,
  onTouchScrubEnd,
  onOpen,
  onError,
}: {
  id: string;
  item: GalleryItem;
  sizes?: string;
  featured?: boolean;
  showcase?: boolean;
  shortForm?: ShortFormDetails & { featured: boolean };
  onScrubStart: (event: PointerEvent<HTMLButtonElement>, src: string) => void;
  onScrubMove: (event: PointerEvent<HTMLButtonElement>) => void;
  onScrubEnd: (button?: HTMLButtonElement) => void;
  onTouchScrubDown: (event: PointerEvent<HTMLButtonElement>, src: string) => void;
  onTouchScrubEnd: (event: PointerEvent<HTMLButtonElement>) => void;
  onOpen: (button: HTMLButtonElement, item: GalleryItem) => void;
  onError: (video: HTMLVideoElement) => void;
}) {
  if (!item.videoSrc) return null;

  const previewSrc = item.videoAvailable ? item.videoSrc : undefined;
  const descriptionId = shortForm || showcase ? `${id}-description` : undefined;
  const cardProps = {
    className: "motion-card",
    "data-no-poster": !item.posterAvailable || undefined,
  };
  const content = (
    <>
      {item.posterAvailable && (
        <Image
          className="motion-poster"
          src={item.posterSrc}
          alt={item.posterAlt}
          sizes={
            sizes ??
            (featured
              ? "(max-width: 640px) 100vw, 1280px"
              : "(max-width: 640px) 100vw, 55vw")
          }
          fill
          preload={featured}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
      {previewSrc && (
        <>
          <video
            className={
              item.posterAvailable
                ? "motion-preview"
                : "motion-preview motion-preview-still"
            }
            src={item.posterAvailable ? undefined : `${previewSrc}#t=0.5`}
            preload="metadata"
            muted
            loop
            playsInline
            aria-hidden="true"
            onError={(event) => onError(event.currentTarget)}
          />
          <span className="motion-scrub-tc" data-scrub-tc aria-hidden="true">
            00:00:00:00
          </span>
          <span className="motion-scrub-track" aria-hidden="true">
            <span className="motion-scrub-fill" data-scrub-fill />
          </span>
        </>
      )}
      {!showcase && item.featured && (
        <span className="motion-badge motion-badge-flagship">
          <svg
            className="motion-badge-star"
            width="11"
            height="11"
            viewBox="0 0 12 12"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M6 0.5C6.45 3.65 8.35 5.55 11.5 6C8.35 6.45 6.45 8.35 6 11.5C5.55 8.35 3.65 6.45 0.5 6C3.65 5.55 5.55 3.65 6 0.5Z" />
          </svg>
          <span>FEATURED</span>
        </span>
      )}
      {!showcase && !item.featured && shortForm?.featured && (
        <span className="motion-badge">
          <svg
            className="motion-badge-star"
            width="11"
            height="11"
            viewBox="0 0 12 12"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M6 0.5C6.45 3.65 8.35 5.55 11.5 6C8.35 6.45 6.45 8.35 6 11.5C5.55 8.35 3.65 6.45 0.5 6C3.65 5.55 5.55 3.65 6 0.5Z" />
          </svg>
          <span>FEATURED</span>
        </span>
      )}
      {featured && <span className="motion-badge">★ FEATURED SHOWREEL</span>}
      {item.videoAvailable && (
        <span className="motion-play" aria-hidden="true">
          <Play
            size={featured || shortForm?.featured || showcase ? 24 : 17}
            fill="currentColor"
            strokeWidth={0}
          />
        </span>
      )}
      {showcase ? (
        item.videoAvailable &&
        item.duration !== undefined && (
          <span className="motion-duration motion-showcase-duration">
            {formatTime(item.duration)}
          </span>
        )
      ) : shortForm ? (
        <>
          {item.videoAvailable && item.duration !== undefined && (
            <span className="motion-duration">{formatTime(item.duration)}</span>
          )}
          {!item.videoAvailable && (
            <span className="motion-duration">Unavailable</span>
          )}
          <span className="motion-caption short-form-caption">
            <span className="motion-label">{shortForm.category}</span>
            <span className="motion-title">{item.title}</span>
            <span id={descriptionId} className="short-form-description">
              {shortForm.description}
            </span>
            {shortForm.type && (
              <span className="short-form-type">{shortForm.type}</span>
            )}
          </span>
        </>
      ) : (
        <span className="motion-caption">
          <span>
            <span className="motion-label">
              {featured
                ? "Showreel"
                : (item.type ?? item.category ?? "Motion Graphics")}
            </span>
            <span className="motion-title">{item.title}</span>
            {item.featured && item.software && item.software.length > 0 && (
              <span className="motion-tools">
                {item.software.join(" · ")}
              </span>
            )}
          </span>
          {item.duration !== undefined && (
            <span className="motion-duration">{formatTime(item.duration)}</span>
          )}
          {!item.videoAvailable && (
            <span className="motion-duration">Unavailable</span>
          )}
        </span>
      )}
    </>
  );

  return (
    <article
      id={id}
      className={
        featured
          ? "motion-tile motion-tile-featured"
          : showcase
            ? "motion-tile motion-tile-showcase"
            : shortForm?.featured
              ? "motion-tile short-form-featured"
              : "motion-tile"
      }
      data-scroll-reveal
    >
      <button
        type="button"
        {...cardProps}
        data-cursor={item.videoAvailable ? "SCRUB" : undefined}
        aria-label={
          item.videoAvailable
            ? `Play ${item.title}`
            : `${item.title} — video unavailable`
        }
        aria-haspopup={item.videoAvailable ? "dialog" : undefined}
        aria-describedby={item.description ? descriptionId : undefined}
        disabled={!item.videoAvailable}
        onPointerEnter={
          previewSrc ? (event) => onScrubStart(event, previewSrc) : undefined
        }
        onPointerDown={
          previewSrc
            ? (event) => onTouchScrubDown(event, previewSrc)
            : undefined
        }
        onPointerMove={previewSrc ? onScrubMove : undefined}
        onPointerUp={previewSrc ? onTouchScrubEnd : undefined}
        onPointerLeave={
          previewSrc ? (event) => onScrubEnd(event.currentTarget) : undefined
        }
        onPointerCancel={
          previewSrc
            ? (event) => {
                onTouchScrubEnd(event);
                onScrubEnd(event.currentTarget);
              }
            : undefined
        }
        onClick={(event) => onOpen(event.currentTarget, item)}
      >
        {content}
      </button>
    </article>
  );
}

export function MotionGallery({ showreel, projects, variant }: MotionGalleryProps) {
  const [selected, setSelected] = useState<PlayableGalleryItem | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const modalOpen = useRef(false);
  const touchTrack = useRef<{
    id: number;
    button: HTMLButtonElement;
    src: string;
    startX: number;
    startY: number;
    scrubbing: boolean;
    cancelled: boolean;
  } | null>(null);
  const suppressNextClick = useRef(false);
  const activeScrub = useRef<{
    button: HTMLButtonElement;
    video: HTMLVideoElement;
    tc: HTMLElement | null;
    fill: HTMLElement | null;
    ratio: number;
    pendingSeek: number | null;
    rafId: number;
    onSeeked: () => void;
    onLoaded: () => void;
  } | null>(null);

  const applyScrubFrame = useCallback(() => {
    const scrub = activeScrub.current;
    if (!scrub) return;
    scrub.rafId = 0;

    const { video, tc, fill, ratio } = scrub;
    if (fill) {
      fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    if (video.readyState < 1 || !Number.isFinite(video.duration) || video.duration <= 0) {
      return;
    }

    const targetTime = Math.min(
      Math.max(0, ratio * video.duration),
      Math.max(0, video.duration - 0.04),
    );
    if (tc) {
      tc.textContent = formatTimecode(targetTime, NLE_FPS);
    }
    video.setAttribute("data-scrubbing", "");

    if (video.seeking) {
      scrub.pendingSeek = targetTime;
      return;
    }
    if (Math.abs(video.currentTime - targetTime) > 0.025) {
      video.currentTime = targetTime;
    }
  }, []);

  const stopScrub = useCallback((button?: HTMLButtonElement) => {
    const scrub = activeScrub.current;
    if (!scrub) return;
    if (button && scrub.button !== button) return;
    activeScrub.current = null;
    if (scrub.rafId) window.cancelAnimationFrame(scrub.rafId);
    scrub.video.removeEventListener("seeked", scrub.onSeeked);
    scrub.video.removeEventListener("loadedmetadata", scrub.onLoaded);
    scrub.video.removeAttribute("data-scrubbing");
    scrub.video.removeAttribute("data-playing");
    scrub.button.removeAttribute("data-scrubbing");
    scrub.video.pause();
    if (scrub.fill) scrub.fill.style.transform = "scaleX(0)";
    if (!modalOpen.current) setGalleryPlaying(false);
  }, []);

  useEffect(() => {
    const preference = window.matchMedia(hoverQuery);
    const onPreferenceChange = () => {
      if (!preference.matches) stopScrub();
    };
    const onVisibilityChange = () => {
      if (document.hidden) stopScrub();
    };
    preference.addEventListener("change", onPreferenceChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      preference.removeEventListener("change", onPreferenceChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      modalOpen.current = false;
      stopScrub();
    };
  }, [stopScrub]);

  const beginScrubOnButton = useCallback(
    (button: HTMLButtonElement, src: string, clientX: number) => {
      const video = button.querySelector<HTMLVideoElement>("video");
      if (!video) return false;

      if (activeScrub.current?.button !== button) {
        stopScrub();
      } else {
        return true;
      }

      const tc = button.querySelector<HTMLElement>("[data-scrub-tc]");
      const fill = button.querySelector<HTMLElement>("[data-scrub-fill]");
      const rect = button.getBoundingClientRect();
      const initialRatio = Math.max(
        0,
        Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)),
      );

      button.setAttribute("data-scrubbing", "");
      video.muted = true;
      video.preload = "metadata";
      const nextSrc = video.getAttribute("src");
      if (!nextSrc || (nextSrc !== src && nextSrc !== `${src}#t=0.5`)) {
        video.src = src;
        video.load();
      }

      const onSeeked = () => {
        const current = activeScrub.current;
        if (!current || current.video !== video) return;
        if (current.pendingSeek !== null) {
          const next = current.pendingSeek;
          current.pendingSeek = null;
          video.currentTime = next;
        }
      };

      const onLoaded = () => {
        const current = activeScrub.current;
        if (!current || current.video !== video) return;
        applyScrubFrame();
      };

      video.addEventListener("seeked", onSeeked);
      video.addEventListener("loadedmetadata", onLoaded);

      activeScrub.current = {
        button,
        video,
        tc,
        fill,
        ratio: initialRatio,
        pendingSeek: null,
        rafId: 0,
        onSeeked,
        onLoaded,
      };
      setGalleryPlaying(true);
      applyScrubFrame();
      return true;
    },
    [applyScrubFrame, stopScrub],
  );

  const startScrub = useCallback(
    (event: PointerEvent<HTMLButtonElement>, src: string) => {
      if (
        modalOpen.current ||
        event.pointerType !== "mouse" ||
        !window.matchMedia(hoverQuery).matches
      ) {
        return;
      }
      beginScrubOnButton(event.currentTarget, src, event.clientX);
    },
    [beginScrubOnButton],
  );

  const handleTouchScrubDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>, src: string) => {
      if (event.pointerType !== "touch" || modalOpen.current) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      suppressNextClick.current = false;
      touchTrack.current = {
        id: event.pointerId,
        button: event.currentTarget,
        src,
        startX: event.clientX,
        startY: event.clientY,
        scrubbing: false,
        cancelled: false,
      };
    },
    [],
  );

  const handleTouchScrubEnd = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType !== "touch") return;
      const track = touchTrack.current;
      if (!track || track.id !== event.pointerId) return;
      touchTrack.current = null;
      if (track.scrubbing) {
        stopScrub(track.button);
      }
    },
    [stopScrub],
  );

  const moveScrub = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === "touch") {
        const track = touchTrack.current;
        if (
          !track ||
          track.cancelled ||
          track.id !== event.pointerId ||
          track.button !== event.currentTarget
        ) {
          return;
        }
        const dx = Math.abs(event.clientX - track.startX);
        const dy = Math.abs(event.clientY - track.startY);
        if (!track.scrubbing) {
          if (dy > 12 && dy > dx) {
            track.cancelled = true;
            return;
          }
          if (dx > 8 && dx > dy) {
            track.scrubbing = true;
            suppressNextClick.current = true;
            if (!beginScrubOnButton(track.button, track.src, event.clientX)) {
              track.cancelled = true;
              return;
            }
          } else {
            return;
          }
        }
        const scrub = activeScrub.current;
        if (!scrub || scrub.button !== track.button) return;
        const rect = scrub.button.getBoundingClientRect();
        scrub.ratio = Math.max(
          0,
          Math.min(1, (event.clientX - rect.left) / Math.max(rect.width, 1)),
        );
        if (!scrub.rafId) {
          scrub.rafId = window.requestAnimationFrame(applyScrubFrame);
        }
        return;
      }

      const scrub = activeScrub.current;
      if (!scrub || scrub.button !== event.currentTarget) return;
      if (event.pointerType !== "mouse") return;
      const rect = scrub.button.getBoundingClientRect();
      scrub.ratio = Math.max(
        0,
        Math.min(1, (event.clientX - rect.left) / Math.max(rect.width, 1)),
      );
      if (!scrub.rafId) {
        scrub.rafId = window.requestAnimationFrame(applyScrubFrame);
      }
    },
    [applyScrubFrame, beginScrubOnButton],
  );

  const cardHandlers = {
    onScrubStart: startScrub,
    onScrubMove: moveScrub,
    onScrubEnd: stopScrub,
    onTouchScrubDown: handleTouchScrubDown,
    onTouchScrubEnd: handleTouchScrubEnd,
    onOpen: (button: HTMLButtonElement, item: GalleryItem) => {
      if (suppressNextClick.current) {
        suppressNextClick.current = false;
        return;
      }
      const { videoSrc } = item;
      if (!item.videoAvailable || !videoSrc) return;
      opener.current = button;
      modalOpen.current = true;
      stopScrub();
      setGalleryPlaying(true);
      setSelected({ ...item, videoSrc });
    },
    onError: (video: HTMLVideoElement) => {
      if (activeScrub.current?.video === video) stopScrub();
    },
  };

  const singleItem =
    (variant === "short-form" || variant === "motion") &&
    projects.length === 1
      ? projects[0]
      : null;

  const rows = singleItem ? (
    <div
      className={
        variant === "short-form"
          ? "work-showcase work-showcase-portrait"
          : "work-showcase work-showcase-landscape"
      }
    >
      <MotionCard
        id={singleItem.id}
        item={singleItem}
        showcase
        sizes={
          variant === "short-form"
            ? "(max-width: 640px) 92vw, 380px"
            : "(max-width: 820px) 92vw, 760px"
        }
        {...cardHandlers}
      />
      <div className="work-showcase-meta" data-scroll-reveal>
        {singleItem.type && (
          <p className="editorial-label work-showcase-type">
            {singleItem.type}
          </p>
        )}
        <h3 className="work-showcase-title">{singleItem.title}</h3>
        {singleItem.role && (
          <p className="work-showcase-role">{singleItem.role}</p>
        )}
        {singleItem.description && (
          <p
            id={`${singleItem.id}-description`}
            className="work-showcase-description"
          >
            {singleItem.description}
          </p>
        )}
        {singleItem.videoAvailable && singleItem.duration !== undefined && (
          <p className="work-showcase-duration">
            Duration · {formatTime(singleItem.duration)}
          </p>
        )}
      </div>
    </div>
  ) : variant === "short-form" ? (
    <div className="short-form-grid">
      {projects.map((item, index) => (
        <MotionCard
          key={item.id}
          id={item.id}
          item={item}
          sizes={
            index === 0
              ? "(max-width: 640px) 90vw, (max-width: 1099px) 34vw, 530px"
              : "(max-width: 640px) 90vw, (max-width: 1099px) 34vw, 380px"
          }
          shortForm={{ ...item, featured: index === 0 }}
          {...cardHandlers}
        />
      ))}
    </div>
  ) : (
    <div
      className={
        variant === "motion" ? "motion-rows" : "motion-rows featured-grid"
      }
    >
      {Array.from({ length: Math.ceil(projects.length / 2) }, (_, row) => {
        const rowItems = projects.slice(row * 2, row * 2 + 2);
        return (
          <div
            className={
              rowItems.length === 1 ? "motion-row motion-row-single" : "motion-row"
            }
            key={row}
          >
            {rowItems.map((item) => (
              <div className="motion-cell" key={item.id}>
                <MotionCard
                  id={variant === "motion" ? item.id : `featured-${item.id}`}
                  item={item}
                  {...cardHandlers}
                />
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className={
        variant ? `motion-gallery motion-gallery-${variant}` : "motion-gallery"
      }
    >
      {showreel && variant === "hero" ? (
        <MotionCard
          id={`hero-${showreel.id}`}
          item={showreel}
          sizes="(max-width: 660px) 95vw, (max-width: 900px) 56vw, 60vw"
          featured
          {...cardHandlers}
        />
      ) : showreel && variant === "showreel" ? (
        <MotionCard
          id={showreel.id}
          item={showreel}
          featured
          {...cardHandlers}
        />
      ) : showreel ? (
        <>
          <MotionCard
            id={showreel.id}
            item={showreel}
            featured
            {...cardHandlers}
          />
          <section className="motion-projects" aria-labelledby="category-1">
            <header className="work-categoryHeader">
              <span className="work-categoryIndex" aria-hidden="true">
                02
              </span>
              <h2 id="category-1">Motion Graphics</h2>
              <span className="work-categoryCount">
                {String(projects.length).padStart(2, "0")}{" "}
                {projects.length === 1 ? "PROJECT" : "PROJECTS"}
              </span>
            </header>
            {rows}
          </section>
        </>
      ) : (
        rows
      )}
      {selected && (
        <MotionDialog
          item={selected}
          onClose={() => {
            modalOpen.current = false;
            setSelected(null);
            setGalleryPlaying(false);
            opener.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}
