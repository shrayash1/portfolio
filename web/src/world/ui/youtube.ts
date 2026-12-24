const YT = "https://www.youtube-nocookie.com";
const send = (f: HTMLIFrameElement | null, m: object) => f?.contentWindow?.postMessage(JSON.stringify(m), YT);
/** Tells a YouTube player (enablejsapi=1) to do something: "playVideo", "mute", "seekTo"… */
export const tell = (f: HTMLIFrameElement | null, func: string, ...args: unknown[]) => send(f, { event: "command", func, args });

/** Hears a YouTube player change state: 1 it plays, 2 paused, 5 waiting for a tap. Returns how to stop listening. */
export function hearPlayer(frame: () => HTMLIFrameElement | null, on: (state: number) => void): () => void {
  let last: number | undefined;
  const ask = window.setInterval(() => send(frame(), { event: "listening", id: 1, channel: "widget" }), 250); // (it reports its state once asked)
  const hear = (e: MessageEvent) => {
    if (!e.source || e.source !== frame()?.contentWindow) return;
    let s: unknown; try { s = JSON.parse(e.data).info?.playerState; } catch { return; }
    if (typeof s !== "number" || s === last) return;
    last = s; if (s === 1) clearInterval(ask); on(s);
  };
  addEventListener("message", hear);
  return () => { clearInterval(ask); removeEventListener("message", hear); };
}
