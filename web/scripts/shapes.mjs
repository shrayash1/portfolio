// The game's eleven facial shapes (engine/face.ts), each mixed from the usual 52 (ARKit names): left and right joined, near ones together.
const both = (n, k = 1) => [[`${n}Left`, k], [`${n}Right`, k]];
export const SHAPES = {
  blink: both("eyeBlink"), squint: [...both("eyeSquint"), ...both("cheekSquint", 0.5)], wide: both("eyeWide"),
  browUp: [["browInnerUp", 1], ...both("browOuterUp", 0.5)], browDown: both("browDown"),
  open: [["jawOpen", 1]], smile: [...both("mouthSmile"), ...both("cheekSquint", 0.35)], sad: both("mouthFrown"),
  round: [["mouthFunnel", 0.7], ["mouthPucker", 0.5]], press: [...both("mouthPress"), ["mouthRollLower", 0.3]], stretch: both("mouthStretch"),
};
