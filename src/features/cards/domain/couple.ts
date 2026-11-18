/*
 * Original, faceless bride-and-groom illustration in the premium South Asian
 * invitation style. The groom wears a sherwani with a bandhgala collar,
 * zari cuffs and a stole; the bride a pleated lehenga covered in zari
 * motifs with a heavy scalloped border, a sheer net dupatta with an
 * embroidered edge that trails across the floor, jewellery, bangles and a
 * gajra in her bun. Two poses: "front" (holding hands, facing the guest)
 * and "back" (walking away, his hand at her waist, her veil trailing).
 *
 * Shading uses gradients, pattern fills and soft blurred shadows, so it
 * reads as rich and dimensional while staying crisp, original vector art.
 * Pure SVG strings, deterministic, coloured from the card palette.
 */

const n = (v: number) => Math.round(v * 100) / 100;

export type CouplePose = "front" | "back";

export interface CoupleColors {
  /** Lehenga / dupatta light and deep tones. */
  brideLight: string;
  brideDeep: string;
  /** Zari / embroidery and jewellery. */
  gold: string;
  /** Sherwani fabric and the groom's stole. */
  sherwani: string;
  stole: string;
  skin: string;
  hair: string;
}

export const DEFAULT_COUPLE: CoupleColors = {
  brideLight: "#f3c4cf",
  brideDeep: "#b4495f",
  gold: "#c9a35a",
  sherwani: "#f2e8d5",
  stole: "#b4495f",
  skin: "#dca582",
  hair: "#2a1b14",
};

function rng(seed: number) {
  let s = Math.abs(Math.round(seed)) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function defs(c: CoupleColors): string {
  // Pleats: alternating light and deep bands across the skirt.
  const pleats = Array.from({ length: 13 }, (_, i) => `<stop offset="${n(i / 12)}" stop-color="${i % 2 ? c.brideDeep : c.brideLight}" stop-opacity="${i % 2 ? 0.95 : 1}"/>`).join("");
  return `
<linearGradient id="pleats" x1="0" y1="0" x2="1" y2="0">${pleats}</linearGradient>
<linearGradient id="skirtShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.brideDeep}" stop-opacity="0.55"/><stop offset="0.45" stop-color="${c.brideDeep}" stop-opacity="0"/><stop offset="1" stop-color="${c.brideDeep}" stop-opacity="0.35"/></linearGradient>
<linearGradient id="sher" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.1"/><stop offset="0.25" stop-color="#fff" stop-opacity="0.25"/><stop offset="0.6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.16"/></linearGradient>
<linearGradient id="veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.brideDeep}" stop-opacity="0.55"/><stop offset="0.5" stop-color="${c.brideLight}" stop-opacity="0.42"/><stop offset="1" stop-color="${c.brideLight}" stop-opacity="0.6"/></linearGradient>
<radialGradient id="hair" cx="40%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity="0.18"/><stop offset="0.4" stop-color="${c.hair}" stop-opacity="0"/></radialGradient>
<radialGradient id="skinShade" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity="0.18"/><stop offset="1" stop-color="#000" stop-opacity="0.14"/></radialGradient>
<radialGradient id="floor" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity="0.22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<pattern id="zari" width="16" height="16" patternUnits="userSpaceOnUse"><g fill="${c.gold}"><circle cx="8" cy="8" r="1.7"/><circle cx="8" cy="3.6" r="0.9"/><circle cx="8" cy="12.4" r="0.9"/><circle cx="3.6" cy="8" r="0.9"/><circle cx="12.4" cy="8" r="0.9"/><circle cx="0" cy="0" r="0.8"/><circle cx="16" cy="0" r="0.8"/><circle cx="0" cy="16" r="0.8"/><circle cx="16" cy="16" r="0.8"/></g></pattern>
<pattern id="net" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="0.6" fill="${c.gold}" opacity="0.7"/></pattern>
<pattern id="band" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${c.brideDeep}"/><path d="M11 3 L16 11 L11 19 L6 11 Z" fill="${c.gold}" opacity="0.9"/><circle cx="0" cy="11" r="2" fill="${c.gold}"/><circle cx="22" cy="11" r="2" fill="${c.gold}"/></pattern>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="3"/><feOffset dx="2" dy="3" result="b"/><feComponentTransfer><feFuncA type="linear" slope="0.25"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}

/** Scalloped, beaded edge following a quadratic curve from (x0,y) to (x1,y) with sag `sag`. */
function scallops(x0: number, x1: number, y: number, sag: number, c: CoupleColors, size = 9): string {
  const count = Math.max(4, Math.round((x1 - x0) / size));
  const parts: string[] = [];
  const yy = (t: number) => y + sag * 4 * t * (1 - t);
  for (let i = 0; i < count; i++) {
    const t0 = i / count;
    const t1 = (i + 1) / count;
    const ax = x0 + (x1 - x0) * t0;
    const bx = x0 + (x1 - x0) * t1;
    const my = (yy(t0) + yy(t1)) / 2;
    parts.push(`<path d="M${n(ax)} ${n(yy(t0))} Q${n((ax + bx) / 2)} ${n(my + size * 0.55)} ${n(bx)} ${n(yy(t1))}" fill="none" stroke="${c.gold}" stroke-width="1.6"/>`);
    parts.push(`<circle cx="${n((ax + bx) / 2)}" cy="${n(my + size * 0.42)}" r="1.4" fill="${c.gold}"/>`);
  }
  return parts.join("");
}

/** Small paisley-like buttis scattered over a skirt. */
function buttis(c: CoupleColors, seed: number, top: number, bottom: number, topL: number, topR: number, botL: number, botR: number, count = 46): string {
  const r = rng(seed);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = 0.06 + r() * 0.78;
    const y = top + (bottom - top) * t;
    const l = topL + (botL - topL) * t;
    const rr = topR + (botR - topR) * t;
    const x = l + (rr - l) * (0.08 + r() * 0.84);
    const s = 2.2 + r() * 2.2;
    out.push(`<path d="M${n(x)} ${n(y - s)} C${n(x + s)} ${n(y - s)} ${n(x + s)} ${n(y + s * 0.6)} ${n(x)} ${n(y + s)} C${n(x - s * 0.6)} ${n(y + s * 0.4)} ${n(x - s * 0.2)} ${n(y - s * 0.2)} ${n(x)} ${n(y - s)}Z" fill="${c.gold}" opacity="${n(0.55 + r() * 0.35)}"/>`);
  }
  return out.join("");
}

function mojri(x: number, y: number, c: CoupleColors, flip = false): string {
  const d = flip ? -1 : 1;
  return `<path d="M${n(x - 12 * d)} ${n(y)} Q${n(x)} ${n(y - 8)} ${n(x + 12 * d)} ${n(y - 2)} Q${n(x + 18 * d)} ${n(y - 6)} ${n(x + 16 * d)} ${n(y + 1)} Q${n(x)} ${n(y + 6)} ${n(x - 12 * d)} ${n(y)} Z" fill="${c.gold}" stroke="#7a5a22" stroke-width="0.8"/>`;
}

/* --------------------------------- Front pose -------------------------------- */

function groomFront(c: CoupleColors): string {
  const coat = "M112 150 Q150 132 188 150 L196 300 L205 432 Q150 446 95 432 L104 300 Z";
  const legs = "M131 436 L132 536 L149 536 L150 438 Z M151 438 L152 536 L169 536 L170 436 Z";
  const leftSleeve = "M112 152 C100 200 97 262 103 330 L118 330 C116 262 120 210 126 166 Z";
  const rightSleeve = "M186 152 C200 200 206 258 205 318 L193 322 C192 262 186 212 176 168 Z";
  const stole = "M114 152 L190 318 L199 309 L126 148 Z";
  const hair = "M125 100 C121 70 138 59 151 59 C166 59 180 70 175 100 C171 84 163 77 150 77 C138 77 130 84 125 100 Z";
  return `<g filter="url(#soft)">
<path d="${legs}" fill="${c.sherwani}"/><path d="${legs}" fill="url(#sher)"/>
${[452, 470, 488, 506, 522].map((y) => `<path d="M133 ${y} q8 4 16 0 M153 ${y} q8 4 16 0" stroke="#000" stroke-opacity="0.08" fill="none"/>`).join("")}
${mojri(140, 540, c, true)}${mojri(161, 540, c)}
<path d="${coat}" fill="${c.sherwani}"/><path d="${coat}" fill="url(#sher)"/>
${[118, 132, 168, 182].map((x) => `<path d="M${x} 300 Q${x + 2} 370 ${x - 3} 436" stroke="#000" stroke-opacity="0.07" stroke-width="2" fill="none"/>`).join("")}
<path d="M95 432 Q150 446 205 432 L203 416 Q150 430 97 416 Z" fill="url(#zari)" opacity="0.9"/>
<path d="M97 416 Q150 430 203 416" fill="none" stroke="${c.gold}" stroke-width="2"/><path d="M95 432 Q150 446 205 432" fill="none" stroke="${c.gold}" stroke-width="2"/>
<path d="M150 142 L150 432" stroke="${c.gold}" stroke-width="1.4"/>
<path d="M146 142 L146 300 M154 142 L154 300" stroke="${c.gold}" stroke-width="0.8" opacity="0.7"/>
${[162, 182, 202, 222, 242, 262, 282].map((y) => `<circle cx="150" cy="${y}" r="2.8" fill="${c.gold}" stroke="#7a5a22" stroke-width="0.6"/>`).join("")}
<path d="M171 188 h12 v9 h-12 Z" fill="${c.stole}" opacity="0.85"/>
<path d="${stole}" fill="${c.stole}"/><path d="${stole}" fill="url(#zari)" opacity="0.45"/>
<path d="M114 152 L190 318 M126 148 L199 309" stroke="${c.gold}" stroke-width="1.4"/>
<path d="${leftSleeve}" fill="${c.sherwani}"/><path d="${leftSleeve}" fill="url(#sher)"/>
<path d="M103 322 L118 322 L118 330 L103 330 Z" fill="${c.gold}"/>
<ellipse cx="110" cy="338" rx="7.5" ry="10" fill="${c.skin}"/><ellipse cx="110" cy="338" rx="7.5" ry="10" fill="url(#skinShade)"/>
<path d="${rightSleeve}" fill="${c.sherwani}"/><path d="${rightSleeve}" fill="url(#sher)"/>
<path d="M193 314 L205 310 L206 318 L193 322 Z" fill="${c.gold}"/>
<ellipse cx="205" cy="326" rx="8" ry="9" fill="${c.skin}"/>
<rect x="141" y="116" width="18" height="22" rx="6" fill="${c.skin}"/><rect x="141" y="116" width="18" height="22" rx="6" fill="#000" opacity="0.08"/>
<path d="M135 132 Q150 128 165 132 L165 146 Q150 142 135 146 Z" fill="${c.sherwani}" stroke="${c.gold}" stroke-width="1.6"/>
<path d="M135 136 Q150 132 165 136" stroke="${c.gold}" stroke-width="0.8" fill="none"/>
<ellipse cx="126" cy="98" rx="3.5" ry="6" fill="${c.skin}"/><ellipse cx="174" cy="98" rx="3.5" ry="6" fill="${c.skin}"/>
<ellipse cx="150" cy="96" rx="24" ry="29" fill="${c.skin}"/><ellipse cx="150" cy="96" rx="24" ry="29" fill="url(#skinShade)"/>
<path d="${hair}" fill="${c.hair}"/><path d="${hair}" fill="url(#hair)"/>
<path d="M134 68 Q150 62 166 70" stroke="#fff" stroke-opacity="0.12" stroke-width="2" fill="none"/>
</g>`;
}

function brideFront(c: CoupleColors, seed: number): string {
  const skirt = "M220 236 Q252 228 284 236 C301 330 331 450 352 548 Q252 564 152 548 C173 450 203 330 220 236 Z";
  const veil = "M252 78 C232 78 224 102 222 132 C209 222 190 382 172 548 L338 548 C322 382 297 222 284 132 C282 102 272 78 252 78 Z";
  const choli = "M226 150 Q252 138 278 150 L284 236 Q252 244 220 236 Z";
  const leftArm = "M226 152 C214 210 208 270 206 322 L216 324 C220 270 226 214 236 168 Z";
  const rightArm = "M278 152 C292 210 296 270 292 326 L282 326 C284 270 280 214 270 168 Z";
  const hair = "M230 110 C228 84 242 76 252 76 C263 76 276 84 274 110 C269 94 261 89 252 89 C243 89 235 94 230 110 Z";
  return `<g filter="url(#soft)">
<path d="${veil}" fill="url(#veil)"/><path d="${veil}" fill="url(#net)" opacity="0.6"/>
<path d="${veil}" fill="none" stroke="${c.gold}" stroke-width="3"/>
<path d="${skirt}" fill="url(#pleats)"/><path d="${skirt}" fill="url(#skirtShade)"/>
<path d="${skirt}" fill="url(#zari)" opacity="0.35"/>
${buttis(c, seed, 244, 500, 220, 284, 160, 344)}
<path d="M160 512 Q252 528 344 512 L352 548 Q252 564 152 548 Z" fill="url(#band)"/>
<path d="M160 512 Q252 528 344 512" fill="none" stroke="${c.gold}" stroke-width="2.4"/>
${scallops(160, 344, 512, 8, c)}
<path d="M168 486 Q252 500 336 486" fill="none" stroke="${c.gold}" stroke-width="2"/>
<path d="${choli}" fill="${c.brideDeep}"/><path d="${choli}" fill="url(#zari)" opacity="0.6"/>
<path d="M220 232 Q252 242 284 232 L284 240 Q252 250 220 240 Z" fill="url(#band)"/>
<path d="${leftArm}" fill="${c.skin}"/><path d="${leftArm}" fill="url(#skinShade)"/>
<path d="M226 152 C221 172 218 186 217 196 L229 198 C231 186 233 172 236 166 Z" fill="${c.brideDeep}"/>
${[296, 300, 304, 308, 312].map((y, i) => `<ellipse cx="211" cy="${y}" rx="7" ry="1.8" fill="${i % 2 ? c.brideDeep : c.gold}"/>`).join("")}
<path d="${rightArm}" fill="${c.skin}"/><path d="${rightArm}" fill="url(#skinShade)"/>
<path d="M278 152 C284 172 287 186 288 196 L276 198 C274 186 272 172 270 166 Z" fill="${c.brideDeep}"/>
${[300, 304, 308, 312, 316].map((y, i) => `<ellipse cx="287" cy="${y}" rx="7" ry="1.8" fill="${i % 2 ? c.brideDeep : c.gold}"/>`).join("")}
<ellipse cx="288" cy="334" rx="7" ry="9" fill="${c.skin}"/>
<rect x="246" y="126" width="12" height="18" rx="5" fill="${c.skin}"/>
<path d="M236 140 Q252 176 268 140" fill="none" stroke="${c.gold}" stroke-width="4"/>
<path d="M240 146 Q252 168 264 146" fill="none" stroke="${c.gold}" stroke-width="1.6"/>
${[-10, -5, 0, 5, 10].map((dx) => `<circle cx="${252 + dx}" cy="${n(165 - Math.abs(dx) * 1.6)}" r="2" fill="${c.brideDeep}" stroke="${c.gold}" stroke-width="0.8"/>`).join("")}
<circle cx="269" cy="100" r="12.5" fill="${c.hair}"/>
${Array.from({ length: 10 }, (_, i) => `<circle cx="${n(269 + Math.cos((i / 10) * Math.PI * 2) * 13)}" cy="${n(100 + Math.sin((i / 10) * Math.PI * 2) * 13)}" r="2.1" fill="#fffaf0"/>`).join("")}
<ellipse cx="231" cy="110" rx="3" ry="5" fill="${c.skin}"/><ellipse cx="273" cy="110" rx="3" ry="5" fill="${c.skin}"/>
<circle cx="231" cy="118" r="2.6" fill="${c.gold}"/><circle cx="273" cy="118" r="2.6" fill="${c.gold}"/>
<ellipse cx="252" cy="106" rx="21" ry="26" fill="${c.skin}"/><ellipse cx="252" cy="106" rx="21" ry="26" fill="url(#skinShade)"/>
<path d="${hair}" fill="${c.hair}"/><path d="${hair}" fill="url(#hair)"/>
<line x1="252" y1="77" x2="252" y2="88" stroke="${c.gold}" stroke-width="1.4"/>
<path d="M252 87 l3.5 4 l-3.5 4 l-3.5 -4 Z" fill="${c.gold}"/>
<path d="M231 84 C237 69 267 69 273 84 C266 75 238 75 231 84 Z" fill="${c.brideDeep}" opacity="0.9"/>
<path d="M231 84 C237 69 267 69 273 84" fill="none" stroke="${c.gold}" stroke-width="1.6"/>
</g>`;
}

/* ---------------------------------- Back pose -------------------------------- */

function groomBack(c: CoupleColors): string {
  const coat = "M124 156 C132 141 150 137 166 137 C182 137 200 141 208 156 L216 300 L225 434 Q166 448 107 434 L116 300 Z";
  const legs = "M146 438 L147 536 L164 536 L165 440 Z M167 440 L168 536 L185 536 L186 438 Z";
  const sleeve = "M124 158 C110 206 104 264 107 332 L122 334 C122 266 128 212 137 172 Z";
  return `<g filter="url(#soft)">
<path d="${legs}" fill="${c.sherwani}"/><path d="${legs}" fill="url(#sher)"/>
${mojri(155, 540, c, true)}${mojri(177, 540, c)}
<path d="${coat}" fill="${c.sherwani}"/><path d="${coat}" fill="url(#sher)"/>
<path d="M166 160 L166 434" stroke="#000" stroke-opacity="0.08" stroke-width="2"/>
${[130, 146, 186, 202].map((x) => `<path d="M${x} 300 Q${x + 2} 370 ${x - 3} 436" stroke="#000" stroke-opacity="0.07" stroke-width="2" fill="none"/>`).join("")}
<path d="M140 156 Q166 176 192 156" stroke="#000" stroke-opacity="0.06" stroke-width="3" fill="none"/>
<path d="M107 434 Q166 448 225 434 L223 418 Q166 432 109 418 Z" fill="url(#zari)" opacity="0.9"/>
<path d="M109 418 Q166 432 223 418" fill="none" stroke="${c.gold}" stroke-width="2"/><path d="M107 434 Q166 448 225 434" fill="none" stroke="${c.gold}" stroke-width="2"/>
<path d="${sleeve}" fill="${c.sherwani}"/><path d="${sleeve}" fill="url(#sher)"/>
<path d="M107 324 L122 326 L122 334 L107 332 Z" fill="${c.gold}"/>
<ellipse cx="114" cy="343" rx="7.5" ry="10" fill="${c.skin}"/>
<path d="M156 118 h20 v24 h-20 Z" fill="${c.skin}"/><path d="M156 118 h20 v24 h-20 Z" fill="#000" opacity="0.1"/>
<path d="M150 134 Q166 129 182 134 L182 148 Q166 143 150 148 Z" fill="${c.sherwani}" stroke="${c.gold}" stroke-width="1.6"/>
<ellipse cx="141" cy="100" rx="3.5" ry="6" fill="${c.skin}"/><ellipse cx="191" cy="100" rx="3.5" ry="6" fill="${c.skin}"/>
<ellipse cx="166" cy="96" rx="25" ry="30" fill="${c.hair}"/><ellipse cx="166" cy="96" rx="25" ry="30" fill="url(#hair)"/>
<path d="M146 110 Q166 128 186 110 L184 118 Q166 132 148 118 Z" fill="${c.hair}"/>
${[150, 158, 166, 174, 182].map((x) => `<path d="M${x} 74 Q${x + 4} 92 ${x} 112" stroke="#fff" stroke-opacity="0.07" stroke-width="1.5" fill="none"/>`).join("")}
</g>`;
}

/** The groom's arm across her back, hand resting at her waist (drawn above the veil). */
function groomArm(c: CoupleColors): string {
  const arm = "M200 156 C222 170 240 200 252 236 L242 244 C232 212 216 186 194 172 Z";
  return `<g filter="url(#soft)">
<path d="${arm}" fill="${c.sherwani}"/><path d="${arm}" fill="url(#sher)"/>
<path d="M243 236 L252 230 L256 238 L246 245 Z" fill="${c.gold}"/>
<path d="M250 240 C258 238 266 242 268 248 C266 252 258 254 250 250 Z" fill="${c.skin}"/>
<path d="M255 241 l10 3 M254 245 l11 2" stroke="#000" stroke-opacity="0.12" stroke-width="0.8"/>
</g>`;
}

function brideBack(c: CoupleColors, seed: number): string {
  const skirt = "M234 238 Q262 230 290 238 C314 330 352 432 404 540 Q290 560 176 548 C196 450 216 330 234 238 Z";
  const veil = "M262 80 C242 82 234 110 232 150 C220 262 206 400 194 548 L404 548 C384 470 340 384 310 304 C296 222 285 100 262 80 Z";
  const choli = "M232 152 Q262 140 292 152 L296 238 Q262 246 228 238 Z";
  return `<g filter="url(#soft)">
<path d="${skirt}" fill="url(#pleats)"/><path d="${skirt}" fill="url(#skirtShade)"/>
<path d="${skirt}" fill="url(#zari)" opacity="0.35"/>
${buttis(c, seed, 246, 500, 234, 290, 182, 392)}
<path d="M182 512 Q290 532 396 516 L404 540 Q290 560 176 548 Z" fill="url(#band)"/>
<path d="M182 512 Q290 532 396 516" fill="none" stroke="${c.gold}" stroke-width="2.4"/>
${scallops(182, 396, 514, 10, c)}
<path d="${choli}" fill="${c.brideDeep}"/><path d="${choli}" fill="url(#zari)" opacity="0.6"/>
<path d="M234 186 Q262 196 290 186 L290 204 Q262 212 234 204 Z" fill="${c.skin}" opacity="0.95"/>
<path d="M262 188 L262 228" stroke="${c.gold}" stroke-width="1"/>
<circle cx="262" cy="230" r="3" fill="${c.gold}"/><path d="M262 233 l-2 9 h4 Z" fill="${c.gold}"/>
<path d="M234 154 C222 212 218 268 218 316 L228 318 C230 268 236 214 244 170 Z" fill="${c.skin}"/>
${[294, 298, 302, 306, 310].map((y, i) => `<ellipse cx="223" cy="${y}" rx="7" ry="1.8" fill="${i % 2 ? c.brideDeep : c.gold}"/>`).join("")}
<rect x="256" y="126" width="12" height="18" rx="5" fill="${c.skin}"/>
<ellipse cx="262" cy="106" rx="21" ry="26" fill="${c.hair}"/><ellipse cx="262" cy="106" rx="21" ry="26" fill="url(#hair)"/>
<circle cx="262" cy="130" r="12.5" fill="${c.hair}"/>
${Array.from({ length: 11 }, (_, i) => `<circle cx="${n(262 + Math.cos((i / 11) * Math.PI * 2) * 13.5)}" cy="${n(130 + Math.sin((i / 11) * Math.PI * 2) * 13.5)}" r="2.2" fill="#fffaf0"/>`).join("")}
<path d="${veil}" fill="url(#veil)"/><path d="${veil}" fill="url(#net)" opacity="0.65"/>
${buttis(c, seed + 3, 160, 520, 240, 300, 210, 392, 38)}
<path d="${veil}" fill="none" stroke="${c.gold}" stroke-width="3.2"/>
<path d="M200 534 Q300 552 402 536" fill="none" stroke="${c.gold}" stroke-width="5"/>
${scallops(200, 402, 536, 6, c, 11)}
</g>`;
}

/**
 * The couple drawn in a 400 × 560 artboard and fitted (bottom-centred) into
 * a w × h image, so it always stands on the bottom edge of its slot.
 */
export function coupleSvg(w: number, h: number, pose: CouplePose = "front", colors: Partial<CoupleColors> = {}, seed = 3): string {
  const c = { ...DEFAULT_COUPLE, ...colors };
  const body = pose === "back" ? groomBack(c) + brideBack(c, seed) + groomArm(c) : brideFront(c, seed) + groomFront(c);
  const shadow = `<ellipse cx="${pose === "back" ? 270 : 222}" cy="548" rx="${pose === "back" ? 175 : 150}" ry="14" fill="url(#floor)"/>`;
  // Crop the artboard to the figures so they fill the slot (bottom-centred).
  const viewBox = pose === "back" ? "96 54 314 506" : "84 50 280 508";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="${viewBox}" preserveAspectRatio="xMidYMax meet"><defs>${defs(c)}</defs>${shadow}${body}</svg>`;
}
