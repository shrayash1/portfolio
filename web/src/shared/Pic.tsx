import type { ImgHTMLAttributes } from "react";

/** An <img> that offers the smaller AVIF copy first (public/img/name.avif). With `sizes`, `width` is the file's real width and phones may take name-768.avif. */
export function Pic({ src, sizes, ...img }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const base = src.replace(/\.\w+$/, "");
  return (
    <picture style={{ display: "contents" }}>
      <source type="image/avif" srcSet={sizes ? `${base}-768.avif 768w, ${base}.avif ${img.width}w` : base + ".avif"} sizes={sizes} />
      <img {...img} src={src} />
    </picture>
  );
}
