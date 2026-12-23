import * as THREE from "three";
import { type Preset } from "../engine/sky";
import { SUN8 } from "./ch8-scene";

// Chapter 8's moving day. It starts where the chapter does (a warm autumn afternoon, SUN8) and runs through golden hour,
// sunset, dusk, night and morning back to it. p: where in the day (0..1); the sun's azimuth only ever grows, so it never
// turns back. At night `sun`/`si` are the moon's: the light changes hands while both are too weak to see (engine/sky.ts).

type Key = Required<Omit<Preset, "amb" | "blue" | "dome">> & { p: number; amb: number; blue: number; dome: number };
/** The chapter's own afternoon light: what the day starts and ends on. */
export const AFTERNOON = { ...SUN8, sun: 0xffc790, si: 4.3, fog: 0xe2ccb2, dens: 0.0016, exp: 0.6, hemi: 0.75, clouds: 0.7, lamps: 0 };
const rest = { amb: 1, blue: 0, dome: 1, night: 0 };
const NIGHT = { ...rest, elev: -20, sun: 0xb4c8f4, si: 1.0, fog: 0x18222f, dens: 0.0022, exp: 1.35, hemi: 0.42, clouds: 0.45, lamps: 1, night: 1 };
export const DAY: Key[] = [
  { ...rest, p: 0, ...AFTERNOON },
  { ...rest, p: 0.13, az: 340, elev: 9, sun: 0xffab66, si: 4.6, fog: 0xe6b48c, dens: 0.0018, exp: 0.64, hemi: 0.65, clouds: 0.72, lamps: 0.1 },
  { ...rest, p: 0.19, az: 349, elev: 1.5, sun: 0xff8a52, si: 2.6, fog: 0xc98d80, dens: 0.002, exp: 0.82, hemi: 0.5, clouds: 0.75, lamps: 0.75 },
  { ...rest, p: 0.24, az: 356, elev: -3, sun: 0x9a8ac8, si: 0.6, fog: 0x565274, dens: 0.0021, exp: 1.3, hemi: 0.7, clouds: 0.65, lamps: 1, night: 0.55 },
  { ...NIGHT, p: 0.31, az: 366 },
  { ...NIGHT, p: 0.58, az: 500 },
  { ...rest, p: 0.65, az: 512, elev: -3, sun: 0x9a9ac8, si: 0.6, fog: 0x5e6080, dens: 0.0022, exp: 1.3, hemi: 0.7, clouds: 0.6, lamps: 1, night: 0.55 },
  { ...rest, p: 0.7, az: 520, elev: 2, sun: 0xffa070, si: 2.6, fog: 0xd8a894, dens: 0.0021, exp: 0.8, hemi: 0.5, clouds: 0.6, lamps: 0.55 },
  { ...rest, p: 0.77, az: 535, elev: 14, sun: 0xffd2a4, si: 4.2, fog: 0xe0cdb8, dens: 0.0017, exp: 0.62, hemi: 0.7, clouds: 0.6, lamps: 0 },
  { ...rest, p: 0.89, az: 600, elev: 44, sun: 0xfff0dc, si: 5, fog: 0xbccbd8, dens: 0.0009, exp: 0.5, hemi: 0.5, clouds: 0.6, lamps: 0, blue: 0.75, amb: 0.6 },
  { ...rest, p: 1, ...AFTERNOON, az: SUN8.az + 360 },
];

const a = new THREE.Color(), b = new THREE.Color();
/** The light at p (0..1, wrapped): between the two keys round it. Pure. */
export function dayAt(p: number): Key {
  p = ((p % 1) + 1) % 1;
  const i = Math.max(1, DAY.findIndex((k) => k.p >= p)), k0 = DAY[i - 1], k1 = DAY[i], t = (p - k0.p) / (k1.p - k0.p), out = { ...k0 };
  for (const k of Object.keys(k0) as (keyof Key)[]) out[k] = k === "sun" || k === "fog" ? a.setHex(k0[k]).lerp(b.setHex(k1[k]), t).getHex() : k0[k] + (k1[k] - k0[k]) * t;
  return out;
}
