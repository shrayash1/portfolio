import { Pic } from "./Pic";

// Five scenes, one for each prayer-flag colour. They share one set of plum shadows and one gold light, so they read as one place:
//   trek (blue)   the ridge from Shrayash's own trek photo, over its pine forest
//   paint (red)   the brushed sun from his painting on planks, with the birds from his painted plate
//   snow (white)  Kanchenjunga at dawn, as it looks in The Journey
//   scroll (green) rocks, snow and curled clouds, built the way old Nepali scroll paintings build them
//   gold (yellow) the same ridge in evening light, with the two elephants from his painted plate
// Each page places the pieces with its own CSS (.sky, .glow, .sun, .mtn, .birds, .herd, .ground, .haze). On the portfolio the scroll
// moves them, far ones slowly and near ones faster (theme.css, "one day"): the resting place is always the plain CSS one.
const RIDGE = { trek: [1800, 510], gold: [1800, 510], snow: [1488, 689] } as const;

export function NepalScene({ art, eager = false }: { art: "trek" | "paint" | "snow" | "scroll" | "gold"; eager?: boolean }) {
  const load = eager ? undefined : ("lazy" as const);
  return (
    <>
      <div className="sky" />
      <div className="glow" />
      {art === "paint" ? <Pic className="sun" src="img/scene-sun.webp" width="1400" height="1400" alt="" /> : <div className="sun" />}
      {art === "paint" && <Pic className="birds" src="img/scene-birds.webp" width="480" height="265" alt="" />}
      {art === "scroll" && <img className="mtn" src="img/scene-scroll.svg" width="1600" height="620" alt="" loading={load} />}
      {art in RIDGE && <Pic className="mtn" src={`img/scene-${art}.webp`} width={RIDGE[art as "trek"][0]} height={RIDGE[art as "trek"][1]} alt="" loading={load} />}
      {art === "gold" && <Pic className="herd" src="img/scene-herd.webp" width="1568" height="988" alt="" loading={load} />}
      {(art === "gold" || art === "paint") && <img className="ground" src="img/scene-ground.svg" width="1440" height="120" alt="" loading={load} />}
      <div className="haze" />
    </>
  );
}
