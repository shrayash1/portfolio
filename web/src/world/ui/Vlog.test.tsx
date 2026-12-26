// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { Moment } from "./Moment";
import { VlogPlayer, vlogHooksFor } from "./VlogPlayer";
import { ClipPip } from "./ClipPip";
import { store } from "../store";
import { VLOGS, CLIPS, embedUrl, clipUrl, localThumb } from "../story/vlogs";

let root: Root | null = null;
const mount = async (el: React.ReactElement) => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  await act(async () => { root!.render(el); });
};
afterEach(() => { act(() => root?.unmount()); root = null; document.body.replaceChildren(); store.set({ moment: null }); vi.useRealTimers(); });
const hooks = () => ({ pause: vi.fn(), resume: vi.fn(), duck: vi.fn() });
const key = async (k: string, opts: KeyboardEventInit = {}) => { await act(async () => { document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...opts })); dispatchEvent(new KeyboardEvent("keydown", { key: k, ...opts })); }); };

describe("the registry (story/vlogs.ts)", () => {
  it("holds only the owner-approved ids, and builds youtube-nocookie URLs", () => {
    expect(Object.values(VLOGS).map((v) => v.id).sort()).toEqual([
      "5RQ5dm7t3mI", "C8r1ldQQn-Y", "Gup68VCRwNI", "LQ-QJ7D0bXA", "kP0V7U4ckZY",
      "bNaUX5a9Pbc", "AFmX0wocC6A", "ZUJj8L_EAZs", "n6MHwRq30s0", // NEXT, parts 1-4 (Ch.2's expo)
      "UAntZSK2ueo", "I3sNA0ox85M", "Ch8In2ohxdc", "g41ejjG5YFE", // Sikkim and Darjeeling (registered for Task 14)
    ].sort());
    expect([VLOGS.next1, VLOGS.next2, VLOGS.next3, VLOGS.next4].map((v) => v.title)).toEqual([1, 2, 3, 4].map((n) => `What's NEXT for NCIT?? Part ${n}`));
    expect(localThumb("bNaUX5a9Pbc")).toBe("img/journey/vlogs/bNaUX5a9Pbc.jpg");
    expect(CLIPS.next.id).toBe("bNaUX5a9Pbc");
    expect(embedUrl(VLOGS.simbaFalls)).toBe("https://www.youtube-nocookie.com/embed/LQ-QJ7D0bXA?autoplay=1&mute=1&start=337&rel=0&modestbranding=1&playsinline=1&enablejsapi=1");
    expect(CLIPS.ride).toEqual({ id: "LQ-QJ7D0bXA", start: 256 });
    expect(CLIPS.falls).toEqual({ id: "LQ-QJ7D0bXA", start: 740 });
    expect(clipUrl(CLIPS.ride)).toBe("https://www.youtube-nocookie.com/embed/LQ-QJ7D0bXA?autoplay=1&mute=1&controls=0&start=256&playsinline=1&rel=0&enablejsapi=1");
  });
});

describe("the moment card's vlog buttons", () => {
  it("no button without a vlog", async () => {
    store.set({ moment: { title: "Shipped" } });
    await mount(<Moment onContinue={() => {}} vlogHooks={hooks()} />);
    expect(document.body.textContent).not.toContain("Watch the real vlog");
  });

  it("buttons for each vlog; no iframe until one is clicked; then the player: paused and ducked; Esc closes it and restores both", async () => {
    store.set({ moment: { title: "Graduation day", vlog: [VLOGS.simbaFalls, VLOGS.pokharaCycling] } });
    const hk = hooks(), cont = vi.fn();
    await mount(<Moment onContinue={cont} vlogHooks={hk} />);
    const buttons = [...document.querySelectorAll("button")].filter((b) => b.textContent?.includes("Watch the real vlog"));
    expect(buttons).toHaveLength(2);
    expect(document.querySelector("iframe")).toBeNull(); // privacy: nothing from YouTube yet
    await act(async () => { buttons[1].click(); });
    const f = document.querySelector("iframe")!;
    expect(f.src).toBe(embedUrl(VLOGS.pokharaCycling));
    expect(f.getAttribute("allow")).toBe("autoplay; encrypted-media; picture-in-picture");
    expect(f.hasAttribute("allowfullscreen")).toBe(true);
    expect(f.title).toContain("Cycling in Pokhara");
    expect(hk.pause).toHaveBeenCalled(); expect(hk.duck).toHaveBeenLastCalledWith(true);
    await key("Enter"); // the card's Enter doesn't fire under the player
    expect(cont).not.toHaveBeenCalled();
    await key("Escape");
    expect(document.querySelector("iframe")).toBeNull();
    expect(hk.resume).toHaveBeenCalled(); expect(hk.duck).toHaveBeenLastCalledWith(false);
    expect(document.body.textContent).toContain("Graduation day"); // back on the card
  });
});

/** What YouTube's player would say: its state (1 playing, 2 paused). And what we told it since. */
const says = async (f: HTMLIFrameElement, playerState: number) => { await act(async () => { dispatchEvent(new MessageEvent("message", { source: f.contentWindow, data: JSON.stringify({ event: "infoDelivery", info: { playerState } }) })); }); };
const told = (f: HTMLIFrameElement) => { const s = vi.spyOn(f.contentWindow!, "postMessage"); return () => { const c = s.mock.calls.map((a) => JSON.parse(a[0] as string).func as string).filter(Boolean); s.mockClear(); return c; }; };

describe("the vlog player", () => {
  it("starts by itself, muted; asks for sound once it plays; goes on without where the browser refuses", async () => {
    await mount(<VlogPlayer vlog={VLOGS.simbaFalls} hooks={hooks()} onClose={() => {}} />);
    const f = document.querySelector("iframe")!, sent = told(f);
    expect(document.querySelector("img")).toBeNull(); // no still
    await says(f, 1); expect(sent()).toEqual(["unloadModule", "unMute"]);
    await says(f, 2); expect(sent()).toEqual(["mute", "playVideo"]); // refused: it had paused
    await says(f, 1); expect(sent()).toEqual([]); // no second try
  });

  it("traps focus, closes with its button, and offers YouTube if it fails", async () => {
    vi.useFakeTimers();
    const hk = hooks(), close = vi.fn();
    await mount(<VlogPlayer vlog={VLOGS.simbaFalls} hooks={hk} onClose={close} />);
    const dlg = document.querySelector("[role=dialog]")!;
    expect(dlg.getAttribute("aria-modal")).toBe("true");
    const focusables = [...dlg.querySelectorAll<HTMLElement>("button, a, iframe")];
    expect(document.activeElement).toBe(dlg.querySelector("button")); // Close has the focus
    focusables.at(-1)!.focus();
    await key("Tab");
    expect(document.activeElement).toBe(focusables[0]); // wraps round inside
    await key("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(focusables.at(-1));
    expect(document.body.textContent).not.toContain("Open on YouTube");
    await act(async () => { vi.advanceTimersByTime(9000); }); // never played
    const a = [...document.querySelectorAll("a")].find((x) => x.textContent?.includes("Open on YouTube"))!;
    expect(a.href).toBe("https://www.youtube.com/watch?v=" + VLOGS.simbaFalls.id);
    expect(a.target).toBe("_blank"); expect(a.rel).toContain("noopener");
    await says(document.querySelector("iframe")!, 1);
    expect(document.body.textContent).not.toContain("Open on YouTube"); // it plays after all
    await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Close"))!.click(); });
    expect(close).toHaveBeenCalled();
  });
});

describe("the in-sequence clip (picture-in-picture)", () => {
  it("renders the muted clip only when given one, never blocking taps", async () => {
    await mount(<ClipPip clip={null} />);
    expect(document.querySelector("iframe")).toBeNull();
    act(() => root?.unmount());
    await mount(<ClipPip clip={CLIPS.ride} />);
    const f = document.querySelector("iframe")!;
    expect(f.src).toBe(clipUrl(CLIPS.ride));
    expect(f.src).toContain("mute=1"); expect(f.src).toContain("start=256"); expect(f.src).not.toContain("loop"); // (a loop goes back to 0:00)
    const card = f.closest(".clippip") as HTMLElement; expect(card.getAttribute("aria-hidden")).toBe("true");
    expect(card.style.opacity).toBe("0.01"); expect(card.style.visibility).toBe(""); // no still, no black box: the card comes with the video. Never visibility hidden: an iPhone only starts a visible video
    await says(f, 1); expect(card.style.opacity).toBe("");
    act(() => root?.unmount());
    await mount(<ClipPip clip={CLIPS.graduation} />); // no video of that day: the photo
    expect(document.querySelector("iframe")).toBeNull();
    expect(document.querySelector(".clippip img")!.getAttribute("src")).toBe("img/journey/graduation.jpg");
  });
});

describe("fix round", () => {
  it("no vlog buttons at all when the card has no player hooks", async () => {
    store.set({ moment: { title: "Graduation day", vlog: [VLOGS.simbaFalls] } });
    await mount(<Moment onContinue={() => {}} />);
    expect(document.body.textContent).not.toContain("Watch the real vlog");
  });

  it("closing the player puts the focus back on the button that opened it", async () => {
    store.set({ moment: { title: "Graduation day", vlog: [VLOGS.simbaFalls, VLOGS.pokharaCycling] } });
    await mount(<Moment onContinue={() => {}} vlogHooks={hooks()} />);
    const b = [...document.querySelectorAll("button")].filter((x) => x.textContent?.includes("Watch the real vlog"))[1];
    await act(async () => { b.focus(); b.click(); });
    await key("Escape");
    expect(document.activeElement).toBe(b);
  });

  it("the hooks only resume the game that was paused, and not under the pause menu", () => {
    const g1 = { pause: vi.fn(), resume: vi.fn() }, g2 = { pause: vi.fn(), resume: vi.fn() };
    let cur: typeof g1 | null = g1, menu = false;
    const duck = vi.fn(), h = vlogHooksFor(() => cur, () => menu, duck);
    h.pause(); h.duck(true); h.resume();
    expect(g1.pause).toHaveBeenCalledTimes(1); expect(g1.resume).toHaveBeenCalledTimes(1); expect(duck).toHaveBeenCalledWith(true);
    h.pause(); cur = g2; h.resume(); // the chapter changed while it was open
    expect(g1.resume).toHaveBeenCalledTimes(1); expect(g2.resume).not.toHaveBeenCalled();
    cur = g1; h.pause(); menu = true; h.resume();
    expect(g1.resume).toHaveBeenCalledTimes(1);
    cur = null; h.pause(); h.resume(); // no game: nothing to do
  });

  it("M3: pausing hides the clip without unmounting it (so it doesn't restart from its start)", async () => {
    await mount(<ClipPip clip={CLIPS.ride} hidden />);
    const pip = document.querySelector(".clippip") as HTMLElement;
    expect(pip.querySelector("iframe")).not.toBeNull();
    expect(pip.style.opacity).toBe("0.01");
  });

  it.each([["says no", [-1]], ["keeps bouncing", [-1, 3, -1, 3]], ["hangs loading", [3]], ["says nothing", []]])("a phone where the clip doesn't start (%s): the card shows and takes a tap", async (_, states) => {
    vi.useFakeTimers();
    try {
      await mount(<ClipPip clip={CLIPS.ride} />);
      const f = document.querySelector("iframe")!, card = f.closest(".clippip") as HTMLElement;
      for (const s of states) { await says(f, s); await act(async () => { vi.advanceTimersByTime(1000); }); }
      expect(card.className).toBe("clippip"); expect(card.style.opacity).toBe("0.01"); // it still may start
      await act(async () => { vi.advanceTimersByTime(6000); });
      expect(card.className).toBe("clippip tap"); expect(card.style.opacity).toBe("");
      await says(f, 1); expect(card.className).toBe("clippip"); expect(card.style.opacity).toBe("");
    } finally { vi.useRealTimers(); }
  });

  it("ids are URL-encoded", () => {
    expect(embedUrl({ id: "a b/c", from: 1 })).toContain("/embed/a%20b%2Fc?");
    expect(localThumb("a/b")).toBe("img/journey/vlogs/a%2Fb.jpg");
    expect(clipUrl({ id: "a&b", start: 1 })).toContain("/embed/a%26b?");
  });

});

describe("the owner's photos on the card (polaroids)", () => {
  it("no photos unless the card has them", async () => {
    store.set({ moment: { title: "Shipped" } });
    await mount(<Moment onContinue={() => {}} vlogHooks={hooks()} />);
    expect(document.querySelector(".polaroid")).toBeNull();
    expect(document.querySelector(".moment-body.has-photos")).toBeNull();
  });

  it("each photo is a captioned polaroid, alt = caption, lazy; alongside the title and the three vlog buttons", async () => {
    store.set({ moment: { title: "Graduation day", sub: "x", vlog: [VLOGS.simbaFalls, VLOGS.pokharaCycling, VLOGS.ncitWelcome], photos: [{ src: "img/journey/graduation.jpg", caption: "Convocation · Pokhara, 2023" }, { src: "img/journey/simba-falls.jpg", caption: "Simba Falls" }] } });
    await mount(<Moment onContinue={() => {}} vlogHooks={hooks()} />);
    const figs = [...document.querySelectorAll("figure.polaroid")];
    expect(figs).toHaveLength(2);
    const img = figs[0].querySelector("img")!;
    expect(img.getAttribute("src")).toBe("img/journey/graduation.jpg");
    expect(img.alt).toBe("Convocation · Pokhara, 2023");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(figs[0].querySelector("figcaption")!.textContent).toBe("Convocation · Pokhara, 2023");
    expect(figs[1].querySelector("img")!.alt).toBe("Simba Falls");
    const body = document.querySelector(".moment-body.has-photos")!;
    expect(body.querySelector(".polaroids")).not.toBeNull();
    expect(body.querySelector(".moment-text h2")!.textContent).toBe("Graduation day");
    expect(body.querySelectorAll(".moment-text .vlogbtn")).toHaveLength(3);
  });

  it("three photos: three polaroids in a fan, alt = caption; a landscape photo gets a 4:3 frame", async () => {
    const photos = [{ src: "img/journey/api-trail.jpg", caption: "On the trail" }, { src: "img/journey/api-himal.jpg", caption: "Api Himal" }, { src: "img/journey/api-team.jpg", caption: "The team · Api Himal" }];
    store.set({ moment: { title: "Api Base Camp", photos } });
    await mount(<Moment onContinue={() => {}} vlogHooks={hooks()} />);
    const figs = [...document.querySelectorAll("figure.polaroid")];
    expect(figs).toHaveLength(3);
    expect(figs.map((f) => f.querySelector("img")!.alt)).toEqual(photos.map((p) => p.caption));
    expect(figs.map((f) => f.querySelector("figcaption")!.textContent)).toEqual(photos.map((p) => p.caption));
    expect(document.querySelector(".polaroids.three")).not.toBeNull();
    const team = figs[2].querySelector("img")!;
    Object.defineProperty(team, "naturalWidth", { value: 1000 }); Object.defineProperty(team, "naturalHeight", { value: 750 });
    await act(async () => { team.dispatchEvent(new Event("load")); });
    expect(figs[2].classList.contains("wide")).toBe(true);
    const trail = figs[0].querySelector("img")!;
    Object.defineProperty(trail, "naturalWidth", { value: 800 }); Object.defineProperty(trail, "naturalHeight", { value: 1000 });
    await act(async () => { trail.dispatchEvent(new Event("load")); });
    expect(figs[0].classList.contains("wide")).toBe(false);
  });
});
