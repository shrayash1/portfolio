// Every chapter's sound: its ambience beds and spots, its music, what the feet walk on, and the sequences' own soundscapes.
// Levels are relative (the buses and master set the mix); `level` functions place a sound in the map.
import type { AmbienceSpec, Here } from "../engine/ambience";
import { ROAD, TEA_Z, CAFE_Z } from "./ch1-street";
import { LAB, GATE_Z, COURT, CANTEEN, LIBRARY, EXPO, SCREEN } from "./ch2-scene";
import { MATES } from "./ch4-scene";
import { ROOM_ZONE, RIVER_Z, BRIDGE, TEAHOUSE, CAMP, campY, snowAt, nearest, TRAIL, SNOW_START, SNOW_FULL } from "./ch-break-scene";
import type { Surface } from "../engine/sfx";
import * as THREE from "three";

/** 1 within r0 of (x, z), fading to 0 at r1. */
const near = (x: number, z: number, r0: number, r1: number) => (h: Here) => 1 - THREE.MathUtils.smoothstep(Math.hypot(h.x - x, h.z - z), r0, r1);

// ---------- Ch.1 · Gyaneshwor street, a golden morning ----------
export const AMB1: AmbienceSpec = {
  beds: [
    { noise: "brown", freq: 220, gain: 0.32, wobble: 0.35 }, // the city's traffic hum, a few streets away
    { noise: "pink", freq: 1400, gain: 0.05, wobble: 0.5 }, // open air
  ],
  spots: [
    { sfx: "horn", every: [7, 16] },
    { sfx: "bell", every: [14, 28], level: (h) => Math.max(near(0, TEA_Z, 6, 18)(h), near(0, CAFE_Z, 6, 18)(h)) }, // the shopkeepers' bells
    { sfx: "flag", every: [5, 11] },
    { sfx: "bird", every: [3, 8] },
  ],
  music: { root: 146.83, mode: "bhupali" }, // D
  surface: (x) => (Math.abs(x) < ROAD ? "road" : "stone"),
};

// ---------- Ch.2 · NCIT campus; the lab; the ride; Pokhara ----------
const inLab = (h: Here) => (h.x > LAB.x - LAB.w / 2 && h.x < LAB.x + LAB.w / 2 && h.z > LAB.z - LAB.d / 2 && h.z < LAB.z + LAB.d / 2 ? 1 : 0);
const outdoors = (h: Here) => 1 - 0.8 * inLab(h);
export const AMB2: AmbienceSpec = {
  beds: [
    { noise: "pink", filter: "bandpass", freq: 650, q: 0.5, gain: 0.16, wobble: 0.7, level: outdoors }, // wind in the trees
    { noise: "brown", freq: 160, gain: 0.12, level: inLab }, // the lab: warm computers
    { tone: { type: "sine", freq: 120 }, freq: 400, gain: 0.012, level: inLab }, // and their hum
  ],
  spots: [
    { sfx: "bird", every: [2, 6], level: outdoors },
    { sfx: "keys", every: [1.5, 4], level: inLab },
  ],
  music: { root: 164.81, mode: "durga" }, // E
  surface: (x, z) => ch2Ground(x, z), room: (x, z) => 0.14 * inLab({ x, z, y: 0, seq: -1 }),
};
/** NCIT's paving (as ch2-scene lays it): the main path, the lab path and floor, the gate path, the court and the sheds' floors;
 *  the bike parking is asphalt; the expo has its carpet; the rest is lawn. */
export function ch2Ground(x: number, z: number): Surface {
  const inBox = (cx: number, cz: number, w: number, d: number) => Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2;
  if (inBox(11.6, 9.1, 4.8, 2.8)) return "road";
  const inArea = (a: { x0: number; x1: number; z0: number; z1: number }) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1;
  if (inLab({ x, z, y: 0, seq: -1 }) || inBox(0, 11.75, 3.2, 57.5) || inBox(-2.6, LAB.z, 2.4, 2.4) || inBox(8.1, GATE_Z, 13.2, 2.6)) return "stone";
  if (inArea(COURT) || inArea(CANTEEN) || inArea(LIBRARY) || inBox(2.25, 26.5, 1.6, 2.5) || inBox(-2.45, 30, 2.0, 2.5)) return "stone"; // concrete: the court, the sheds' floors, the paths off the main one
  if (inBox(SCREEN[0], (EXPO.z0 + SCREEN[2]) / 2, 4.2, SCREEN[2] - EXPO.z0)) return "carpet"; // the expo's red carpet
  return "grass";
}
export const AMB_RIDE: AmbienceSpec = {
  beds: [
    { tone: { type: "sawtooth", freq: 52 }, freq: 260, q: 1.2, gain: 0.05, wobble: 0.25 }, // the bike's engine
    { noise: "pink", filter: "highpass", freq: 700, gain: 0.12, wobble: 0.6 }, // wind past the helmet
  ],
  spots: [{ sfx: "bird", every: [3, 6], gain: 0.7 }],
};
export const AMB_POKHARA: AmbienceSpec = {
  beds: [
    { noise: "pink", filter: "bandpass", freq: 1100, q: 0.7, gain: 0.12, level: (h) => THREE.MathUtils.smoothstep(h.seq, 0, 0.35) * (1 - 0.5 * THREE.MathUtils.smoothstep(h.seq, 0.6, 1)) }, // the crowd, swelling
    { noise: "pink", freq: 900, gain: 0.04, wobble: 0.5 }, // lake air
  ],
  spots: [{ sfx: "lap", every: [1.1, 2.4] }, { sfx: "bird", every: [4, 8], gain: 0.6 }],
  cues: [{ at: 0.12, sfx: "cheer" }, { at: 0.55, sfx: "cheer", gain: 0.7 }],
};

// ---------- Ch.3 · Neo Digital; the street at dusk ----------
export const AMB3: AmbienceSpec = {
  beds: [
    { noise: "brown", freq: 320, gain: 0.14 }, // HVAC
    { noise: "pink", freq: 2600, gain: 0.015, wobble: 0.2 }, // its air
  ],
  spots: [{ sfx: "keys", every: [2, 5] }, { sfx: "keys", every: [3, 7], gain: 0.6 }],
  music: { root: 174.61, mode: "bhupali" }, // F
  surface: "wood", room: 0.12,
};
export const AMB_DUSK: AmbienceSpec = {
  beds: [
    { noise: "brown", freq: 260, gain: 0.3, wobble: 0.4 }, // evening traffic
    { noise: "pink", freq: 1200, gain: 0.06, wobble: 0.5 },
  ],
  spots: [{ sfx: "horn", every: [3, 7], gain: 1.2 }],
  cues: [{ at: 0.2, sfx: "horn", gain: 1.3 }],
};

// ---------- Ch.4 · ChimpVine's team office ----------
export const AMB4: AmbienceSpec = {
  beds: [{ noise: "brown", freq: 300, gain: 0.12 }, { noise: "pink", freq: 2200, gain: 0.012 }],
  spots: [
    { sfx: "murmur", every: [3, 7] },
    { sfx: "keys", every: [2.5, 6] },
    { sfx: "kettle", every: [28, 50], level: near(MATES.kettle[0], MATES.kettle[1], 2, 9) },
  ],
  music: { root: 146.83, mode: "durga" }, // D
  surface: "wood", room: 0.12, // the warm timber-toned floor
};

// ---------- Ch.5 · The break: the study room, the trail, Api Base Camp ----------
const inRoom = (h: Here) => h.x < ROOM_ZONE;
const atCamp = (h: Here) => near(CAMP.x, CAMP.z, CAMP.r, CAMP.r + 20)(h);
const height = (h: Here) => (inRoom(h) ? 0 : THREE.MathUtils.smoothstep(h.y, 2, campY));
const below = (h: Here) => (inRoom(h) ? 0 : 1 - THREE.MathUtils.smoothstep(h.y, 15, 36)); // the forest, under the snowline
export const AMB5: AmbienceSpec = {
  beds: [
    { noise: "brown", freq: 260, gain: 0.08, level: (h) => (inRoom(h) ? 1 : 0) }, // the study room
    { noise: "brown", freq: 900, gain: 0.5, wobble: 0.15, level: (h) => (inRoom(h) ? 0 : 1 - THREE.MathUtils.smoothstep(Math.abs(h.z - RIVER_Z), 6, 75)) }, // the river in its gorge
    { noise: "pink", freq: 1600, gain: 0.08, level: (h) => (inRoom(h) ? 0 : 0.6 * (1 - THREE.MathUtils.smoothstep(Math.abs(h.z - RIVER_Z), 6, 75))) }, // its spray
    { noise: "brown", freq: 420, gain: 0.12, wobble: 0.6, level: (h) => (inRoom(h) ? 0 : 0.35 + 0.65 * height(h)) }, // wind, growing with height
    { noise: "pink", filter: "bandpass", freq: 1300, q: 0.6, gain: 0.07, wobble: 0.8, level: (h) => height(h) * height(h) }, // the high, cold edge of it
  ],
  spots: [
    { sfx: "bird", every: [3, 8], level: below },
    { sfx: "flag", every: [3, 7], gain: 1.3, level: (h) => (inRoom(h) ? 0 : Math.max(near(TEAHOUSE.x, TEAHOUSE.z, 6, 20)(h), 1 - THREE.MathUtils.smoothstep(Math.abs(h.z - RIVER_Z), 4, 22), atCamp(h))) }, // prayer flags
  ],
  music: { root: 130.81, mode: "durga", level: 0.85 }, // C
  surface: (x, z, y) => breakGround(x, z, y), room: (x) => (x < ROOM_ZONE ? 0.14 : 0),
};
/** The break's ground, as ch-break-scene lays it: the room's floor, the bridge deck, the teahouse yard, the stone steps where the
 *  trail climbs (snowed over high up), the worn earth-and-gravel trail between (trodden snow higher), snow or scree off it. */
export function breakGround(x: number, z: number, y: number): Surface {
  if (x < ROOM_ZONE) return "wood";
  const t = nearest(x, z, 1.6);
  if (t?.p.bridge || (z < BRIDGE.z0 && z > BRIDGE.z1 && Math.abs(x) < 1.5)) return "wood"; // the bridge deck
  if (Math.hypot(x - TEAHOUSE.x, z - TEAHOUSE.z) < TEAHOUSE.r) return "stone";
  if (t) {
    const a = TRAIL[Math.max(0, t.i - 2)], b = TRAIL[Math.min(TRAIL.length - 1, t.i + 2)];
    const grade = Math.abs(b.y - a.y) / Math.max(0.1, Math.hypot(b.x - a.x, b.z - a.z));
    if (grade > 0.1) return THREE.MathUtils.smoothstep(t.p.y, SNOW_START + 4, SNOW_FULL - 4) > 0.6 ? "snow" : "stone"; // a step
    return snowAt(t.p.y, x, z) * 0.6 + THREE.MathUtils.smoothstep(t.p.y, SNOW_START + 6, SNOW_FULL) * 0.4 > 0.5 ? "snow" : "scree";
  }
  return snowAt(y, x, z) > 0.5 ? "snow" : "scree";
}
export const AMB_SUNRISE: AmbienceSpec = {
  beds: [{ noise: "pink", filter: "bandpass", freq: 1100, q: 0.6, gain: 0.05, wobble: 0.6 }], // the cold wind, and then near silence
};

// ---------- Ch.7 ----------
export const AMB_HUSH: AmbienceSpec = { beds: [{ noise: "brown", freq: 120, gain: 0.05 }], room: 0.35 }; // the visa hall holds its breath
export const AMB_FLIGHT: AmbienceSpec = { beds: [{ noise: "brown", freq: 170, gain: 0.2 }, { noise: "pink", freq: 900, gain: 0.018 }], music: { root: 174.61, mode: "durga", level: 0.9 } }; // the engines, all night

// ---------- Ch.6 · DarkMatter, the grey studio ----------
export const AMB6: AmbienceSpec = {
  beds: [{ noise: "brown", freq: 190, gain: 0.12 }], // a muffled, grey room
  spots: [{ sfx: "keys", every: [4, 9], gain: 0.6 }],
  music: { root: 196, mode: "malkauns", level: 0.8 }, // G, and minor: the studio has lost its colour
  surface: "carpet", room: 0.1,
};
export const AMB_LAUNCH: AmbienceSpec = {
  beds: [{ noise: "pink", freq: 3000, gain: 0.03, level: (h) => THREE.MathUtils.smoothstep(h.seq, 0.36, 0.6) }], // the room opens up as the colour floods in (ch6-film's LAUNCH: the dark beat ends at 0.37)
  cues: [{ at: 0.38, sfx: "cascade" }, { at: 0.69, sfx: "chime", gain: 0.8 }],
};
