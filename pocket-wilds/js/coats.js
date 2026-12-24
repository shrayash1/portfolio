// =====================================================================
// What a pet looks like: its form (evolution stage 0-2, or a final path) in the colour it wears.
// Colours are bought in the Store or the Wild Dex and are only for show. Prices are in BAL.coats.
// PROG.coats[pet] = the colours it owns, PROG.coat[pet] = the one it wears. Wild monsters never change colour.
// =====================================================================
// look is a restyle(): every hue lands close to h and pale stone gets some colour too (sa), so a colour looks the same on any pet.
// skip = types or pets that already have about this colour.
const COATS = {
  rose: { name: 'Rose', c: '#f07aa8', look: { h: .93, s: .5, sa: .3, l: 1.1, la: .03 } },
  honey: { name: 'Honey', c: '#f0bc34', look: { h: .125, s: .5, sa: .38, l: 1.08, la: .02 }, skip: ['fire'] },
  mint: { name: 'Mint', c: '#58d0a4', look: { h: .45, s: .4, sa: .22, l: 1.12, la: .04 }, skip: ['tidehorn'] },
  sky: { name: 'Sky', c: '#5cb4f0', look: { h: .56, s: .5, sa: .32, l: 1.1, la: .04 }, skip: ['water'] },
  violet: { name: 'Violet', c: '#a070e0', look: { h: .74, s: .45, sa: .24, l: 1.05, la: .03 }, skip: ['gloomhog'] },
  snow: { name: 'Snow', c: '#e4eaf4', look: { h: .6, s: .1, sa: .1, l: .75, la: .3 } },
  midnight: { name: 'Midnight', c: '#3c4874', look: { h: .64, s: .3, sa: .16, l: .55, la: .04 } },
};
for (const k in COATS) Object.assign(COATS[k].look, { base: COATS[k].look.h, k: .06 });
const coatsFor = pid => Object.keys(COATS).filter(k => !COATS[k].skip?.some(t => t === pid || t === PARTNERS[pid].type));
const coatOf = pid => COATS[PROG.coat[pid]] ? PROG.coat[pid] : '';

// A final form: the last stage with a crest and a coloured rim. Without a colour (T) it takes its path's own shades.
function pathCanvas(src, P, T) {
  const c = restyle(src, T || { base: 0, h: P.look.h, k: 1, s: P.look.s, l: P.look.l }), x = c.getContext('2d'), A = silhouette(c), k = c.width / 40, L = rgb2hsl(...hexRgb(P.c));
  const C = [hsl2rgb(L[0], L[1], L[2] * .45), hexRgb(P.c), hsl2rgb(L[0], L[1], Math.min(.95, L[2] * 1.35))].map(rgbHex);
  for (const [at, shape, s] of P.look.crest) { const [X, Y] = A[at]; if (X >= 0) SHAPES[shape](x, X, Math.max(Y, s * k * (shape === 'flame' ? 1.5 : 1.3) + 1), s * k, C); }
  finish(c, { edge: [30, 22, 30] });
  const d = x.getImageData(0, 0, c.width, c.height); outline(d.data, c.width, c.height, hexRgb(P.c)); x.putImageData(d, 0, 0);
  return c;
}
// Built when first needed. cv: a starter's [front, back] or a recruit's four walking frames. img is for menus;
// mats (for the 3D scene) take room on the sprite sheet, so looking at a colour in a menu does not make them.
const PET_LOOKS = {};
function petLook(pid, form, coat = coatOf(pid)) {
  const T = COATS[coat]?.look, P = PATHS[PARTNERS[pid].type][form];
  return PET_LOOKS[`${pid} ${form} ${coat}`] ||= (() => {
    const cv = BODY[pid][P ? 2 : form].map(c => P ? pathCanvas(c, P, T) : T ? restyle(c, T) : c); let mats;
    return { cv, img: { src: cv[0].toDataURL(), px: cv[0].width }, get mats() { return mats ||= cv.map(c => matSet(c)); } };
  })();
}
const petImg = (pid, form, coat) => petLook(pid, form, coat).img;

// The colour shelf, in the Store and on a pet's Wild Dex card.
function renderCoats(box, pid, again) {
  renderShelf(box, 'coat', coatsFor(pid).map(k => ({
    id: k, name: COATS[k].name, price: BAL.coats[k], own: PROG.coats[pid]?.[k], on: coatOf(pid) === k, words: ['Worn', 'Wear'],
    img: petImg(pid, 0, k).src, note: `${PARTNERS[pid].names[0]} and all its forms`,
    get: () => { (PROG.coats[pid] ||= {})[k] = 1; }, set: on => { PROG.coat[pid] = on ? k : ''; if (S?.pid === pid) setPortrait(); },
  })), again);
}
// In the Store you first pick which of your pets to dress.
let coatPet = null;
function renderCoatShop() {
  const mine = dexOrder().filter(isUnlocked); if (!mine.includes(coatPet)) coatPet = mine.includes(S?.pid) ? S.pid : mine[0];
  $('#coatpets').innerHTML = mine.map(k => `<button data-cp="${k}" class="${k === coatPet ? 'on' : ''}" aria-pressed="${k === coatPet}" aria-label="${PARTNERS[k].names[0]}" title="${PARTNERS[k].names[0]}"><img class="px" alt="" src="${petImg(k, 0).src}"></button>`).join('');
  $('#coatpets').querySelectorAll('button').forEach(b => b.onclick = () => { coatPet = b.dataset.cp; renderCoatShop(); $(`[data-cp="${coatPet}"]`).focus(); });
  $('#coatforms').innerHTML = [0, 1, ...Object.keys(PATHS[PARTNERS[coatPet].type])].map(f => `<img class="px" alt="" src="${petImg(coatPet, f).src}">`).join('');
  renderCoats($('#storecoats'), coatPet, renderStore);
}
