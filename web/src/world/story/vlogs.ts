// The owner's own YouTube vlogs (owner-approved; family videos are excluded). The one place for video ids and for the
// clip timestamps used during cutscenes: edit here when the owner sends new ones. Everything plays from youtube-nocookie.
export type Vlog = { id: string; title: string; label: string };
export type Clip = { id: string; start: number; end: number };

export const VLOGS = {
  simbaFalls: { id: "LQ-QJ7D0bXA", title: "Way To Simba Falls ‖ Vlog 20 ‖ MOTOVLOG", label: "Simba Falls ride" },
  ncitWelcome: { id: "kP0V7U4ckZY", title: "Welcome Vlog ‖ NCIT", label: "NCIT welcome" },
  pokharaCycling: { id: "Gup68VCRwNI", title: "Cycling in Pokhara ‖ Vlog 18", label: "Cycling in Pokhara" },
  nepalToUsa: { id: "5RQ5dm7t3mI", title: "Crossing Continents: Nepal to USA Trip Vlog", label: "Nepal to USA" }, // Ch.7
  nycCelebrities: { id: "C8r1ldQQn-Y", title: "How Many 'Celebrities' Can You Meet in NYC?", label: "Celebrities in NYC" }, // for Ch.8
  // NEXT, NCIT's IT expo (Ch.2's expo hall)
  next1: { id: "bNaUX5a9Pbc", title: "What's NEXT for NCIT?? Part 1", label: "NEXT · Part 1" },
  next2: { id: "AFmX0wocC6A", title: "What's NEXT for NCIT?? Part 2", label: "NEXT · Part 2" },
  next3: { id: "ZUJj8L_EAZs", title: "What's NEXT for NCIT?? Part 3", label: "NEXT · Part 3" },
  next4: { id: "n6MHwRq30s0", title: "What's NEXT for NCIT?? Part 4", label: "NEXT · Part 4" },
  // Sikkim and Darjeeling, April-May 2023 (the trip at the end of Ch.2)
  tsomgoLake: { id: "UAntZSK2ueo", title: "Tsomgo Lake | Changu Lake | Sikkim | Changu Ropeway", label: "Tsomgo Lake · Sikkim" },
  gangtokNight: { id: "I3sNA0ox85M", title: "Food hunt at MG Road · Hanuman Tok · Gangtok at Night", label: "Gangtok at night" },
  darjeelingZoo: { id: "Ch8In2ohxdc", title: "Darjeeling Zoo · Padmaja Naidu Himalayan Zoological Park", label: "Darjeeling Zoo" },
  darjeelingViews: { id: "g41ejjG5YFE", title: "Food Hunt at Chowrasta · Tiger Hill · Batasia Loop · Peace Pagoda", label: "Tiger Hill & Batasia Loop" },
} satisfies Record<string, Vlog>;

/** The muted picture-in-picture clips shown during cutscenes (seconds into the video). */
export const CLIPS = {
  ride: { id: VLOGS.simbaFalls.id, start: 30, end: 45 },
  pokhara: { id: VLOGS.pokharaCycling.id, start: 30, end: 45 },
  next: { id: VLOGS.next1.id, start: 20, end: 50 }, // on the expo's big screen, near it
  usa: { id: VLOGS.nepalToUsa.id, start: 30, end: 45 }, // Ch.7: the flight
  tsomgo: { id: VLOGS.tsomgoLake.id, start: 30, end: 45 },
  gangtok: { id: VLOGS.gangtokNight.id, start: 30, end: 45 },
  batasia: { id: VLOGS.darjeelingViews.id, start: 30, end: 45 },
  tigerHill: { id: VLOGS.darjeelingViews.id, start: 60, end: 75 }, // the same vlog: a later window, so the two shots differ
} satisfies Record<string, Clip>;

const NOCOOKIE = "https://www.youtube-nocookie.com/embed/";
const e = encodeURIComponent;
export const embedUrl = (id: string) => `${NOCOOKIE}${e(id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
export const clipUrl = (c: Clip) => `${NOCOOKIE}${e(c.id)}?autoplay=1&mute=1&controls=0&start=${Math.floor(c.start)}&end=${Math.floor(c.end)}&playsinline=1&loop=1&playlist=${e(c.id)}&rel=0`;
export const thumbUrl = (id: string) => `https://i.ytimg.com/vi/${e(id)}/hqdefault.jpg`;
/** The owner's own copy of a thumbnail (public/img/journey/vlogs/): no request to YouTube before a video is opened.
 *  The NEXT ones are 4:3 with letterbox bars: crop them to 16:9 (object-fit: cover, or the source rect on a canvas). */
export const localThumb = (id: string) => `img/journey/vlogs/${e(id)}.jpg`;
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${e(id)}`;
