import { Pic } from "./Pic";

// One place, seen at four hours. The ridge is from Shrayash's own trek photo:
//   trek   the ridge over its pine forest (Home, the menu, Skills); with `town`, the valley's roofs and lit windows below it
//   snow   Kanchenjunga from Tiger Hill, the 3D mountain of The Journey, behind the 3D pagoda (his choice: keep it there)
//   gold   the ridge in evening light, with the two elephants from his painted plate (Contact)
//   paint  his painted sun on planks, with the birds from the same plate (the portfolio's first screen)
// The town is one drawing (public/img/scene-town.svg). Its colours are CSS variables with a night palette as default, so a page can set
// its own hour: --wall, --wall-d, --roof, --roof-d, --win, --floor, --fg, --white, --white-d.
// Each page places the pieces with its own CSS (.sky, .glow, .sun, .mtn, .town, .birds, .herd, .ground, .haze). On the portfolio the scroll
// moves them, far ones slowly and near ones faster (theme.css, "one day"): the resting place is always the plain CSS one.
export function NepalScene({ art, town = false, eager = false }: { art: "trek" | "snow" | "paint" | "gold"; town?: boolean; eager?: boolean }) {
  const load = eager ? undefined : ("lazy" as const);
  return (
    <>
      <div className="sky" />
      <div className="glow" />
      {art === "paint" ? <Pic className="sun" src="img/scene-sun.webp" width="1400" height="1400" alt="" /> : <div className="sun" />}
      {art === "paint" ? <Pic className="birds" src="img/scene-birds.webp" width="480" height="265" alt="" /> : <Pic className="mtn" src={`img/scene-${art}.webp`} width={art === "snow" ? 1488 : 1800} height={art === "snow" ? 689 : 510} alt="" loading={load} />}
      {town && <svg className="town" viewBox="0 280 1600 320"><use href="img/scene-town.svg#town" x="0" y="280" width="1600" height="320" /></svg>}
      {art === "gold" && <Pic className="herd" src="img/scene-herd.webp" width="1568" height="988" alt="" loading={load} />}
      {art !== "trek" && <img className="ground" src="img/scene-ground.svg" width="1440" height="120" alt="" loading={load} />}
      <div className="haze" />
    </>
  );
}
