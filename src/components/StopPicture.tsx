import type { CSSProperties } from "react";
import type { StopId } from "../data/routeStops";

interface StopPictureProps {
  stopId: StopId;
  fallbackSrc: string;
  alt: string;
  className?: string;
  pictureClassName?: string;
  style?: CSSProperties;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  ariaHidden?: boolean;
  sizes?: string;
  imgDataAttr?: "hero-bg" | "stop-parallax";
}

export function StopPicture({
  stopId,
  fallbackSrc,
  alt,
  className,
  pictureClassName,
  style,
  loading = "lazy",
  fetchPriority = "auto",
  ariaHidden,
  sizes = "(min-width: 1024px) 58vw, 100vw",
  imgDataAttr,
}: StopPictureProps) {
  const base = `/images/stops/${stopId}`;
  const dataProps =
    imgDataAttr === "hero-bg"
      ? { "data-hero-bg": "" }
      : imgDataAttr === "stop-parallax"
        ? { "data-stop-parallax": "" }
        : {};

  return (
    <picture className={pictureClassName}>
      <source
        type="image/avif"
        srcSet={`${base}-800.avif 800w, ${base}.avif 1440w`}
        sizes={sizes}
      />
      <source
        type="image/webp"
        srcSet={`${base}-800.webp 800w, ${base}.webp 1440w`}
        sizes={sizes}
      />
      <img
        {...dataProps}
        src={fallbackSrc}
        alt={alt}
        width={1440}
        height={810}
        decoding="async"
        loading={loading}
        fetchPriority={fetchPriority}
        aria-hidden={ariaHidden}
        className={className}
        style={style}
      />
    </picture>
  );
}
