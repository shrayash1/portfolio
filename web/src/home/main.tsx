import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../shared/motion"; // sets the "still" class before the first paint
import "./home.css";
import { Home } from "./Home";

// The Journey has no page fade: the browser skips it there, which is fine and not an error
addEventListener("pageswap", (e) => { const t = (e as Event & { viewTransition?: ViewTransition | null }).viewTransition; for (const p of [t?.ready, t?.finished, t?.updateCallbackDone]) p?.catch(() => {}); });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Home />
  </StrictMode>,
);
