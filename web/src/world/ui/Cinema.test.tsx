import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Cinema } from "./Cinema";
import { store } from "../store";
import { LECTURE, WALK_OUT } from "../chapters/ch8";

const shown = (seqGroup: string | null, seqSkip: string | null) => { store.set({ cinema: true, seqGroup, seqSkip }); return renderToStaticMarkup(<Cinema onSkip={() => {}} onSkipGroup={() => {}} />); };

it("the group-skip button and hint use the group's own label; 'Skip' when it has none", () => {
  const plain = shown("goodbye", null);
  expect(plain).toContain(">Skip</button>"); expect(plain).toContain("hold Esc: skip<"); expect(plain).not.toMatch(/skip trip/i);
  const intro = shown("intro", LECTURE.groupLabel!);
  expect(intro).toContain(">Skip intro</button>"); expect(intro).toContain("hold Esc: skip intro");
  expect(WALK_OUT.groupLabel).toBe("Skip intro");
  expect(shown("trip", "Skip trip")).toContain(">Skip trip</button>");
  expect(shown(null, null)).toContain("Esc or tap to skip");
  store.set({ cinema: false, seqGroup: null, seqSkip: null });
});

it("a scene that can't be skipped yet shows only the picture", () => {
  store.set({ cinema: true, seqGroup: "trip", seqSkip: "Skip trip", seqLocked: true });
  const h = renderToStaticMarkup(<Cinema onSkip={() => {}} onSkipGroup={() => {}} />);
  expect(h).toContain("cinema locked"); expect(h).not.toMatch(/skip/i);
  store.set({ cinema: false, seqGroup: null, seqSkip: null, seqLocked: false });
});
