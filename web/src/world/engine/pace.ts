/** Keeps play smooth on a slower computer: when the middle frame of 90 takes over 26 ms, `ease(-1)` lowers the picture's sharpness a step
 *  (false: no step left). A step that doesn't help is taken back and it stops: then the pixels weren't the trouble.
 *  ponytail: it never climbs back up by itself; picking a quality in the menu starts it afresh. */
export function pacer(ease: (step: 1 | -1) => boolean) {
  let ms: number[] = [], was = 0, done = false;
  return (frame: number) => {
    if (done || frame > 200) return; // a hitch (loading, another tab) says nothing about the pace
    if (ms.push(frame) < 90) return;
    const mid = ms.sort((a, b) => a - b)[45]; ms = [];
    if (was && mid > was * 0.95) { ease(1); done = true; return; }
    was = 0; if (mid > 26) { was = mid; if (!ease(-1)) done = true; }
  };
}
