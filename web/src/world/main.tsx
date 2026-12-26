import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../shared/motion"; // sets the "still" class when the visitor has switched motion off
import { WorldApp } from "./WorldApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WorldApp />
  </StrictMode>,
);

// While developing: a hot update would run a second copy of a chapter that takes over its cutscenes without having built their sets (Pokhara with no lake). Start afresh instead.
import.meta.hot?.on("vite:beforeUpdate", () => location.reload());
