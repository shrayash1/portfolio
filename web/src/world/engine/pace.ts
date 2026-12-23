/** Keeps play smooth: while frames take over 17.6 ms on average (a 60 Hz screen, 16.7, that keeps missing its beat), `ease(-1)` lowers the
 *  picture's sharpness a step, two when it is far off (false: no step left). A step that doesn't help is taken back and it rests a
 *  while: the pixels weren't the trouble. After a long smooth stretch it tries a step sharper again, each time less eagerly. */
export function pacer(ease: (step: 1 | -1) => boolean) {
  let f: number[] = [], wait = 3000, rest = 15000, calm = 0, climb = 20000, was = 0, took = 0; // ms (wait: the first seconds are loading, not play)
  return (frame: number) => {
    if (wait > 0) { wait -= Math.min(frame, 100); return; }
    if (frame > 200) return; // a hitch (another tab) says nothing about the pace
    f.push(frame); if (f.length < 45) return;
    const kept = f.sort((a, b) => a - b).slice(0, 42), mean = kept.reduce((a, b) => a + b) / 42; f = []; // (without the three worst: a stutter isn't the pace)
    if (took && mean > was * 0.97) { while (took) { took--; ease(1); } wait = rest; rest *= 4; return; }
    took = 0;
    if (mean > 17.6) { calm = 0; was = mean; for (let k = mean > 26 ? 2 : 1; k--;) if (ease(-1)) took++; }
    else if ((calm += mean * 45) > climb) { calm = 0; if (ease(1)) climb *= 2; }
  };
}
