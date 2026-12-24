// =====================================================================
// Your camp: things to put on the title-screen meadow. Only for show. Prices are in BAL.camp.
// PROG.camp[item] = 1 while it stands there, 0 while it is put away; missing = not bought.
// =====================================================================
// at: [x, z, size] of each piece. The title camera looks towards +z, and smaller x is further right on the screen.
const CAMP = {
  flowers: { name: 'Flower beds', art: 'flowerbed', w: 2.2, h: 1.3, at: [[-3.2, .7, 1], [1.2, 2.6, 1.1], [-6.2, 3.4, 1.15], [-1.9, 7.6, 1.2]] },
  logs: { name: 'Log seats', art: 'log', w: 2, h: 1, at: [[-3.9, 3.1, 1], [-.9, 3.3, 1]] },
  flags: { name: 'Flag line', art: 'flags', w: 6.4, h: 3.2, at: [[-2.6, 8.8, 1.15]] },
  lanterns: { name: 'Lanterns', art: 'lantern', w: 1.1, h: 2.2, at: [[1.6, 4.6, 1], [-5, 1.6, 1], [-7, 6.6, 1.1]] },
  fire: { name: 'Campfire', art: 'firepit', w: 1.8, h: .9, at: [[-2.4, 3.6, 1]] },
  crystals: { name: 'Glow crystals', art: 'glowcrystal', w: 1.8, h: 2.1, at: [[-7.2, 4.8, 1], [2.9, 6.2, 1.1]] },
  blossom: { name: 'Blossom tree', art: 'blossom', w: 6, h: 8, at: [[-8.3, 8.4, 1]], shade: 2 },
  tent: { name: 'Tent', art: 'tent', w: 4.4, h: 3.3, at: [[.6, 6.6, 1.05]], shade: 1.9 },
  pond: { name: 'Little pond', art: 'pond', at: [[-5.4, 5.6, 4.2]] },
  statue: { name: 'Golden statue', art: 'statue', w: 2.6, h: 3.6, at: [[-3.4, 6.7, 1]], shade: 1 },
};
const CAMP_SPOTS = Object.values(CAMP).flatMap(C => C.at); // buildWorld keeps wild plants off these
Object.assign(DECOR, {
  flowerbed: [36, 20, x => { e(x, 18, 17, 16, 3, '#3f8a3e'); ['#ffe36e', '#ffffff', '#ef6f94', '#9fb6ff', '#ffe36e', '#ef6f94', '#ffffff'].forEach((c, i) => { const X = 4 + i * 4.6, Y = 5 + (i * 5) % 7; r(x, X, Y + 2, 1, 15 - Y, '#357a2e'); e(x, X + .5, Y + 1, 2.4, 2.4, c); r(x, X, Y, 1, 1, '#e8a23a'); }); }],
  log: [32, 16, x => { r(x, 5, 5, 23, 9, '#6b4429'); r(x, 5, 5, 23, 3, '#8a5a36'); r(x, 11, 10, 6, 1, '#4f3220'); r(x, 20, 8, 5, 1, '#4f3220'); e(x, 5.5, 9.5, 4, 4.7, '#b58a5a'); e(x, 5.5, 9.5, 2.2, 2.7, '#8a6a46'); r(x, 14, 4, 5, 1, '#5aa64a'); }],
  flags: [96, 48, x => {
    for (const X of [3, 89]) { r(x, X, 6, 4, 41, '#8a5a36'); r(x, X, 6, 1, 41, '#b58a5a'); e(x, X + 2, 5, 3, 3, '#f6c445'); }
    ['#e8483a', '#f6c445', '#4ccf5c', '#4a9be8', '#b070e0', '#f08030', '#8fe6f4'].forEach((c, i) => { const a = i / 7, b = (i + 1) / 7, Y = t => 8 + Math.sin(t * Math.PI) * 9, X = t => 7 + t * 82; x.strokeStyle = '#5a3a24'; x.lineWidth = 2; x.beginPath(); x.moveTo(X(a), Y(a)); x.lineTo(X(b), Y(b)); x.stroke(); poly(x, c, X(a) + 1, Y(a) + 1, X(b) - 1, Y(b) + 1, (X(a) + X(b)) / 2, Y((a + b) / 2) + 12); });
  }],
  lantern: [18, 36, x => { r(x, 8, 14, 3, 21, '#5a3a24'); r(x, 8, 14, 1, 21, '#8a5a36'); r(x, 5, 33, 9, 2, '#6f6a72'); r(x, 4, 4, 11, 12, '#3a3236'); r(x, 6, 6, 7, 8, '#ffcf3a'); r(x, 8, 7, 3, 6, '#fff7c8'); poly(x, '#3a3236', 2, 5, 9, 0, 17, 5); }],
  firepit: [32, 16, x => { poly(x, '#6b4429', 6, 12, 9, 6, 26, 11, 24, 14); poly(x, '#8a5a36', 26, 12, 23, 6, 6, 11, 8, 14); for (const [a, b] of [[4, 12], [10, 14], [16, 14.5], [22, 14], [28, 12]]) { e(x, a, b, 3.2, 2.4, '#6f6a72'); e(x, a - .6, b - .7, 2, 1.3, '#a8a4ae'); } }],
  glowcrystal: [28, 32, x => { for (const [a, b, h] of [[3, 11, 17], [16, 25, 20], [8, 20, 30]]) { const m = (a + b) / 2; poly(x, '#7a4ad0', a, 31, a + 1, 31 - h * .6, m, 31 - h, b - 1, 31 - h * .6, b, 31); poly(x, '#b48cff', a + 2, 30, a + 2.5, 31 - h * .55, m, 33 - h, m, 30); r(x, m - 1, 35 - h, 1, h * .4, '#f0e4ff'); } }],
  tent: [64, 48, x => { poly(x, '#b5402e', 2, 46, 30, 5, 62, 46); poly(x, '#e0604a', 2, 46, 30, 5, 40, 46); poly(x, '#f6e3b8', 9, 46, 30, 5, 17, 46); poly(x, '#f6e3b8', 46, 46, 30, 5, 54, 46); poly(x, '#3a2430', 23, 46, 30, 20, 38, 46); poly(x, '#ffcf7a', 27, 46, 30, 32, 34, 46); r(x, 29, 1, 2, 7, '#5a3a24'); poly(x, '#f6c445', 31, 1, 38, 3, 31, 6); }],
  pond: [64, 48, x => { e(x, 32, 24, 30, 22, '#8a8690'); e(x, 32, 24, 27, 19, '#3f9ad8'); e(x, 31, 23, 23, 15, '#5fc0f0'); for (let i = 0; i < 6; i++) r(x, 15 + i * 6, 16 + (i % 3) * 6, 4, 1, '#d6f4ff'); for (const [a, b] of [[17, 28], [42, 31], [45, 17]]) { e(x, a, b, 4, 2.6, '#3f8a3e'); e(x, a, b - 1, 1.6, 1.4, '#ffc4dc'); } }],
});
// Statues show your partner in gold on a stone base, one picture per pet.
const STATUES = {};
const statueCv = pid => STATUES[pid] ||= draw(52, 72, x => {
  const g = restyle(BODY[pid][2][0], { base: .12, h: .12, k: .08, s: .3, sa: .6, l: .95, la: .04 }), w = g.width;
  r(x, 8, 58, 36, 13, '#7c7884'); r(x, 8, 58, 36, 3, '#b8b4be'); r(x, 12, 52, 28, 7, '#9a96a0'); r(x, 12, 52, 28, 2, '#c4c0c8'); r(x, 22, 62, 8, 4, '#f6c445'); x.drawImage(g, (52 - w) / 2, 54 - w);
});
const campImg = k => k === 'statue' ? statueCv(chosen) : DECOR_CV[CAMP[k].art];

// The pieces are made on the first look at the meadow, after the world has been baked, and only shown on the title screens.
let campParts = null;
function tickCamp(show) {
  campParts ||= Object.entries(CAMP).flatMap(([k, C]) => C.at.flatMap(([x, z, s]) => {
    if (k === 'pond') { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * .75).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(DECOR_CV.pond), alphaTest: .5 })); m.position.set(x, .05, z); scene.add(m); return [{ k, o: m }]; }
    const o = sprite(k === 'statue' ? null : DECOR_MATS[C.art], C.w * s, C.h * s, .04), out = [{ k, o }]; o.position.set(x, 0, z);
    if (C.shade) { const sh = shadow(C.shade * s); sh.position.set(x, .03, z); out.push({ k, o: sh }); }
    if (k === 'fire') { const f = sprite(VFX.flame.mats[0], 1.5, 2, .06); f.position.set(x, .25, z - .05); out.push({ k, o: f, flame: true }); }
    return out;
  }));
  for (const p of campParts) {
    p.o.visible = show && !!PROG.camp[p.k]; if (!p.o.visible) continue;
    if (p.flame) p.o.material = VFX.flame.mats[1 + Math.floor(menuT * 8) % 4];
    if (p.k === 'statue' && p.o.isSprite) p.o.material = STATUES[chosen + '-m'] ||= smat(statueCv(chosen));
  }
}
// The camp shelf, on the camp screen and in the Store.
function renderCampShelf(box, again) {
  renderShelf(box, 'camp', Object.entries(CAMP).map(([k, C]) => ({
    id: k, name: C.name, price: BAL.camp[k], own: k in PROG.camp, on: !!PROG.camp[k], words: ['In your camp', 'Put out'], img: campImg(k).toDataURL(),
    note: k === 'statue' ? 'Your partner in gold' : '', get: () => { PROG.camp[k] = 0; }, set: on => { PROG.camp[k] = +on; },
  })), again);
}
function renderCamp() {
  $('#campcoins').textContent = PROG.bank; $('#campimg').src = SRC.sm.wcoin.toDataURL();
  const box = $('#campitems'), at = box.scrollLeft; renderCampShelf(box, renderCamp); box.scrollLeft = at;
}
// A mouse wheel moves the shelf sideways.
$('#campitems').addEventListener('wheel', e => { if (!e.deltaX) $('#campitems').scrollLeft += e.deltaY; }, { passive: true });
