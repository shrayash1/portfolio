// The owner's own YouTube vlogs (owner-approved; family videos are excluded). The one place for video ids and for the
// clip timestamps used during cutscenes: edit here when the owner sends new ones. Everything plays from youtube-nocookie.
export type Vlog = { id: string; title: string; label: string };
export type Clip = { id: string; start: number; end: number };

export const VLOGS = {
  simbaFalls: { id: "LQ-QJ7D0bXA", title: "Way To Simba Falls ‖ Vlog 20 ‖ MOTOVLOG", label: "Simba Falls ride" },
  ncitWelcome: { id: "kP0V7U4ckZY", title: "Welcome Vlog ‖ NCIT", label: "NCIT welcome" },
  pokharaCycling: { id: "Gup68VCRwNI", title: "Cycling in Pokhara ‖ Vlog 18", label: "Cycling in Pokhara" },
  nepalToUsa: { id: "5RQ5dm7t3mI", title: "Crossing Continents: Nepal to USA Trip Vlog", label: "Nepal to USA" }, // for Ch.7, when it is built
  nycCelebrities: { id: "C8r1ldQQn-Y", title: "How Many 'Celebrities' Can You Meet in NYC?", label: "Celebrities in NYC" }, // for Ch.8
} satisfies Record<string, Vlog>;

/** The muted picture-in-picture clips shown during cutscenes (seconds into the video). */
export const CLIPS = {
  ride: { id: VLOGS.simbaFalls.id, start: 30, end: 45 },
  pokhara: { id: VLOGS.pokharaCycling.id, start: 30, end: 45 },
} satisfies Record<string, Clip>;

const NOCOOKIE = "https://www.youtube-nocookie.com/embed/";
const e = encodeURIComponent;
export const embedUrl = (id: string) => `${NOCOOKIE}${e(id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
export const clipUrl = (c: Clip) => `${NOCOOKIE}${e(c.id)}?autoplay=1&mute=1&controls=0&start=${Math.floor(c.start)}&end=${Math.floor(c.end)}&playsinline=1&loop=1&playlist=${e(c.id)}&rel=0`;
export const thumbUrl = (id: string) => `https://i.ytimg.com/vi/${e(id)}/hqdefault.jpg`;
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${e(id)}`;
