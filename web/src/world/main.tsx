import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../shared/motion"; // sets the "still" class when the visitor has switched motion off
import { WorldApp } from "./WorldApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WorldApp />
  </StrictMode>,
);
