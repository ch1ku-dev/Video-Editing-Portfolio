"use client";

import { Play } from "lucide-react";
import { useRef, useState, type MouseEvent } from "react";

interface FlagshipVideoPlayerProps {
  title: string;
  src: string;
  posterSrc?: string;
}

export function FlagshipVideoPlayer({
  title,
  src,
  posterSrc,
}: FlagshipVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const handlePlayClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    void video.play().catch(() => {
      // If a browser policy blocks unmuted playback, keep controls available.
    });
  };

  return (
    <div className="flagship-player">
      <video
        ref={videoRef}
        className="flagship-video"
        src={src}
        poster={posterSrc}
        preload="metadata"
        playsInline
        controls
        aria-label={title}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      />
      {!isPlaying && (
        <button
          type="button"
          className="flagship-play-overlay"
          data-cursor="play"
          aria-label={`Play ${title} with sound`}
          onClick={handlePlayClick}
        >
          <span className="flagship-play-circle" aria-hidden="true">
            <Play size={26} fill="currentColor" strokeWidth={0} />
          </span>
        </button>
      )}
    </div>
  );
}
