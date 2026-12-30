import type { ImgHTMLAttributes } from "react";

/** (The <source> is display: none because it would otherwise take a cell of its own in a grid.) An <img> that offers the smaller AVIF copy first (public/img/name.avif). With `sizes`, `width` is the file's real width and phones may take name-768.avif. */
export function Pic({ src, sizes, ...img }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const base = src.replace(/\.\w+$/, "");
  return (
    <picture style={{ display: "contents" }}>
      <source style={{ display: "none" }} type="image/avif" srcSet={sizes ? `${base}-768.avif 768w, ${base}.avif ${img.width}w` : base + ".avif"} sizes={sizes} />
      <img {...img} src={src} />
    </picture>
  );
}
