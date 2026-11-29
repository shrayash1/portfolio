// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { MiniGame } from "./MiniGame";

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.replaceChildren(); });
const mount = async (el: React.ReactElement) => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  await act(async () => { root!.render(el); });
};

it("the lab's square that jumps by default; the court's free throws by kind; Quit closes either", async () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  const quit = vi.fn();
  await mount(<MiniGame onWin={() => {}} onQuit={quit} />);
  expect(document.querySelector("[role=dialog]")!.getAttribute("aria-label")).toBe("The square that jumps");
  act(() => root!.unmount());
  await mount(<MiniGame kind="hoops" onWin={() => {}} onQuit={quit} />);
  const dlg = document.querySelector("[role=dialog]")!;
  expect(dlg.getAttribute("aria-label")).toBe("Free throws");
  expect(dlg.textContent).toMatch(/drag/i);
  await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === "Quit")!.click(); });
  expect(quit).toHaveBeenCalledTimes(1);
});
