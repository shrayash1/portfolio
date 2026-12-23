// The owner's own YouTube vlogs (owner-approved; family videos are excluded). The one place for video ids and for the
// clip timestamps used during cutscenes: edit here when the owner sends new ones. Everything plays from youtube-nocookie.
/** `from`: where it starts (s), about 40 to 45 % in, or the nearest moment that shows the place. */
export type Vlog = { id: string; title: string; label: string; from: number };
export type Clip = { id: string; start: number } | { photo: string };

export const VLOGS = {
  simbaFalls: { id: "LQ-QJ7D0bXA", title: "Way To Simba Falls ‖ Vlog 20 ‖ MOTOVLOG", label: "Simba Falls ride", from: 337 },
  ncitWelcome: { id: "kP0V7U4ckZY", title: "Welcome Vlog ‖ NCIT", label: "NCIT welcome", from: 393 },
  pokharaCycling: { id: "Gup68VCRwNI", title: "Cycling in Pokhara ‖ Vlog 18", label: "Cycling in Pokhara", from: 278 },
  nepalToUsa: { id: "5RQ5dm7t3mI", title: "Crossing Continents: Nepal to USA Trip Vlog", label: "Nepal to USA", from: 348 }, // Ch.7
  nycCelebrities: { id: "C8r1ldQQn-Y", title: "How Many 'Celebrities' Can You Meet in NYC?", label: "Celebrities in NYC", from: 983 }, // for Ch.8
  // NEXT, NCIT's IT expo (Ch.2's expo hall)
  next1: { id: "bNaUX5a9Pbc", title: "What's NEXT for NCIT?? Part 1", label: "NEXT · Part 1", from: 283 },
  next2: { id: "AFmX0wocC6A", title: "What's NEXT for NCIT?? Part 2", label: "NEXT · Part 2", from: 293 },
  next3: { id: "ZUJj8L_EAZs", title: "What's NEXT for NCIT?? Part 3", label: "NEXT · Part 3", from: 351 },
  next4: { id: "n6MHwRq30s0", title: "What's NEXT for NCIT?? Part 4", label: "NEXT · Part 4", from: 475 },
  // Sikkim and Darjeeling, April-May 2023 (the trip at the end of Ch.2)
  tsomgoLake: { id: "UAntZSK2ueo", title: "Tsomgo Lake | Changu Lake | Sikkim | Changu Ropeway", label: "Tsomgo Lake · Sikkim", from: 606 },
  gangtokNight: { id: "I3sNA0ox85M", title: "Food hunt at MG Road · Hanuman Tok · Gangtok at Night", label: "Gangtok at night", from: 312 },
  darjeelingZoo: { id: "Ch8In2ohxdc", title: "Darjeeling Zoo · Padmaja Naidu Himalayan Zoological Park", label: "Darjeeling Zoo", from: 795 },
  darjeelingViews: { id: "g41ejjG5YFE", title: "Food Hunt at Chowrasta · Tiger Hill · Batasia Loop · Peace Pagoda", label: "Tiger Hill & Batasia Loop", from: 1014 },
} satisfies Record<string, Vlog>;

/** What plays in the corner during a cutscene, muted: the same moment of the real video, from there on for as long as the scene lasts
 *  (no loop: YouTube would go back to 0:00). Chosen by eye, so the two match. */
const clip = (v: Vlog, start: number) => ({ id: v.id, start });
export const CLIPS = {
  ride: clip(VLOGS.simbaFalls, 256), // the hill road, his friends' bikes ahead
  falls: clip(VLOGS.simbaFalls, 740), // under the falls
  graduation: { photo: "img/journey/graduation.jpg" }, // (no video of that day: his own photo)
  next: clip(VLOGS.next1, 283), // on the expo's big screen, near it
  goodbye: clip(VLOGS.nepalToUsa, 49), // Ch.7: the gate at Kathmandu, then across the apron to the plane
  takeoff: clip(VLOGS.nepalToUsa, 120), // the take-off, Kathmandu's lights under the wing
  tsomgo: clip(VLOGS.tsomgoLake, 838), // out on the ice
  gangtok: clip(VLOGS.gangtokNight, 308), // MG Marg at night
  batasia: clip(VLOGS.darjeelingViews, 1520), // the track round the garden, the memorial
  tigerHill: clip(VLOGS.darjeelingViews, 1014), // the sunrise
} satisfies Record<string, Clip>;

const NOCOOKIE = "https://www.youtube-nocookie.com/embed/";
const e = encodeURIComponent;
export const embedUrl = (v: Pick<Vlog, "id" | "from">) => `${NOCOOKIE}${e(v.id)}?autoplay=1&start=${v.from}&rel=0&modestbranding=1&playsinline=1`;
export const clipUrl = (c: Exclude<Clip, { photo: string }>) => `${NOCOOKIE}${e(c.id)}?autoplay=1&mute=1&controls=0&start=${Math.max(0, c.start - 3)}&playsinline=1&rel=0&enablejsapi=1`; // (3 s early: it is shown 3 s after it starts)
export const thumbUrl = (id: string) => `https://i.ytimg.com/vi/${e(id)}/hqdefault.jpg`;
/** The owner's own copy of a thumbnail (public/img/journey/vlogs/): no request to YouTube before a video is opened.
 *  The NEXT ones are 4:3 with letterbox bars: crop them to 16:9 (object-fit: cover, or the source rect on a canvas). */
export const localThumb = (id: string) => `img/journey/vlogs/${e(id)}.jpg`;
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${e(id)}`;
