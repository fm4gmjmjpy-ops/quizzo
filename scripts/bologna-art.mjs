import { chromium } from "playwright";
import { writeFileSync, readFileSync } from "node:fs";
const b64 = (f) => "data:font/woff2;base64," + readFileSync(f).toString("base64");
const NM = "/home/user/quizzo/node_modules";
const C = { t: "#B83B2D", a: "#FF681F", c: "#FFF1D6", b: "#471522", g: "#18764A", y: "#FFD166", m: "#10152D" };
const css = `
@font-face{font-family:Bodoni;src:url(${b64(NM + "/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-opsz-italic.woff2")}) format("woff2");font-style:italic;font-weight:400 900}
@font-face{font-family:Bodoni;src:url(${b64(NM + "/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-opsz-normal.woff2")}) format("woff2");font-weight:400 900}
@font-face{font-family:Pacifico;src:url(${b64(NM + "/@fontsource/pacifico/files/pacifico-latin-400-normal.woff2")}) format("woff2")}
html,body{margin:0;width:1600px;height:900px;overflow:hidden;background:${C.m}}
svg{display:block}
.bod{font-family:Bodoni,serif;font-variation-settings:"opsz" 6}.pac{font-family:Pacifico,cursive}`;
const grain = `<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/></filter>
<radialGradient id="sky" cx="70%" cy="0%" r="110%"><stop offset="0" stop-color="${C.a}"/><stop offset=".35" stop-color="${C.t}"/><stop offset=".75" stop-color="${C.b}"/><stop offset="1" stop-color="${C.m}"/></radialGradient>
<radialGradient id="night" cx="50%" cy="0%" r="100%"><stop offset="0" stop-color="#2B2F5C"/><stop offset="1" stop-color="${C.m}"/></radialGradient>`;
const frame = (inner, bg = "url(#sky)") => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><defs>${grain}</defs>
<rect width="1600" height="900" fill="${bg}"/>${inner}
<rect x="22" y="22" width="1556" height="856" fill="none" stroke="${C.c}" stroke-opacity=".55" stroke-width="3" stroke-dasharray="14 10" rx="18"/>
<rect width="1600" height="900" filter="url(#grain)"/></svg>`;
const q = (x, y, s = 1, col = C.y) => `<text x="${x}" y="${y}" font-size="${220 * s}" class="bod" font-style="italic" font-weight="900" fill="${col}" text-anchor="middle" stroke="${C.b}" stroke-width="${6 * s}" paint-order="stroke">?</text>`;
const towers = (x, base, h1, h2, col) => `<g fill="${col}"><rect x="${x}" y="${base - h1}" width="70" height="${h1}"/><rect x="${x + 6}" y="${base - h1 - 26}" width="58" height="26"/><rect x="${x + 22}" y="${base - h1 - 54}" width="26" height="30"/>
<g transform="rotate(4 ${x + 150} ${base})"><rect x="${x + 120}" y="${base - h2}" width="62" height="${h2}"/></g></g>`;
const arches = (n, x0, y, w, h, col, op = 1) => Array.from({ length: n }, (_, i) => `<path d="M${x0 + i * w} ${y} v-${h * 0.55} a${w / 2 - 6} ${w / 2 - 6} 0 0 1 ${w - 12} 0 v${h * 0.55}" fill="none" stroke="${col}" stroke-width="${Math.max(2, w / 9)}" stroke-opacity="${op}"/>`).join("");
const fireworks = (cx, cy, r, col) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<line x1="${cx + Math.cos(a) * r * 0.25}" y1="${cy + Math.sin(a) * r * 0.25}" x2="${cx + Math.cos(a) * r}" y2="${cy + Math.sin(a) * r}" stroke="${col}" stroke-width="5" stroke-linecap="round"/><circle cx="${cx + Math.cos(a) * r * 1.08}" cy="${cy + Math.sin(a) * r * 1.08}" r="5" fill="${col}"/>`; }).join("");
const skyline = (col, op = 1) => `<g fill="${col}" opacity="${op}"><path d="M0 900 V760 h120 v-40 h60 v40 h90 v-70 h40 v70 h140 v-30 h80 v30 h120 V900Z"/>${towers(820, 900, 380, 200, col)}<path d="M1040 900 V770 h90 v-50 h50 v50 h160 v-30 h120 v30 h140 V900Z"/></g>`;
const scenes = {
  // 1 bijnamen: drie lege lintjes op een ansichtkaart
  "b2-1": frame(`${skyline(C.b, 0.75)}
  <text x="800" y="170" text-anchor="middle" class="pac" font-size="92" fill="${C.c}">Saluti da Bologna</text>
  ${[0, 1, 2].map((i) => `<g transform="translate(${330 + i * 470} ${330 + (i % 2) * 40}) rotate(${[-6, 4, -3][i]})"><path d="M-190 0 h380 l-40 55 l40 55 h-380 l40 -55z" fill="${[C.t, C.y, C.g][i]}" stroke="${C.c}" stroke-width="5"/><text y="78" text-anchor="middle" class="bod" font-style="italic" font-weight="800" font-size="64" fill="${C.c}">La …</text></g>`).join("")}
  ${q(800, 700, 1.1)}`),
  // 2 portico San Luca: zigzag-portici de heuvel op
  "b2-2": frame(`<path d="M0 900 C 400 650 700 520 1100 380 S 1500 250 1600 230 V900Z" fill="${C.g}" opacity=".85"/>
  <g transform="translate(1260 120)"><rect x="-80" y="40" width="160" height="90" fill="${C.c}"/><circle cy="40" r="62" fill="${C.c}"/><rect x="-10" y="-60" width="20" height="50" fill="${C.c}"/><rect x="-28" y="-46" width="56" height="12" fill="${C.c}"/></g>
  ${Array.from({ length: 18 }, (_, i) => { const t = i / 17; const x = 80 + t * 1120; const y = 860 - t * 560 + Math.sin(t * 9) * 30; const s = 1 - t * 0.7; return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-6" y="-120" width="104" height="14" fill="${C.t}"/>${arches(2, -6, 0, 54, 200, C.c)}</g>`; }).join("")}
  <text x="120" y="150" class="bod" font-style="italic" font-weight="900" font-size="88" fill="${C.c}">How many arches?</text>
  ${q(560, 330, 0.8)}`),
  // 3 torens: toppen in de wolken, niet op schaal
  "b2-3": frame(`<g fill="${C.b}">${[0, 1].map((i) => `<g transform="translate(${560 + i * 360} 0)"><rect x="0" y="260" width="${i ? 120 : 130}" height="640"/>${Array.from({ length: 7 }, (_, k) => `<rect x="${i ? 44 : 48}" y="${340 + k * 80}" width="32" height="44" fill="${C.y}" opacity=".55"/>`).join("")}</g>`).join("")}</g>
  ${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="${380 + i * 230}" cy="${250 + (i % 2) * 30}" rx="230" ry="80" fill="${C.c}" opacity=".96"/>`).join("")}
  <text x="800" y="140" text-anchor="middle" class="bod" font-style="italic" font-weight="900" font-size="90" fill="${C.c}">Le Due Torri</text>
  ${q(800, 640, 1)}`),
  // 4 cocktail: drie lege flessen + leeg glas
  "b2-4": frame(`<rect x="0" y="690" width="1600" height="210" fill="${C.b}"/>
  ${[0, 1, 2].map((i) => `<g transform="translate(${360 + i * 260} 690)"><path d="M-55 0 v-300 q0 -60 40 -80 v-110 h30 v110 q40 20 40 80 v300z" fill="${["#2E6B8F", C.t, "#6B1E2E"][i]}" stroke="${C.c}" stroke-width="5"/><rect x="-45" y="-230" width="90" height="110" rx="10" fill="${C.c}"/><text y="-160" text-anchor="middle" class="bod" font-weight="900" font-size="56" fill="${C.b}">${["1", "1", "1"][i]}</text><text y="-128" text-anchor="middle" class="bod" font-size="22" fill="${C.b}">part</text></g>`).join("")}
  <g transform="translate(1180 690)"><path d="M-90 -260 h180 l-20 220 h-140z" fill="none" stroke="${C.c}" stroke-width="8"/><rect x="-110" y="-40" width="220" height="40" rx="8" fill="${C.c}" opacity=".85"/></g>
  ${q(1180, 560, 0.75)}
  <text x="800" y="170" text-anchor="middle" class="pac" font-size="86" fill="${C.c}">Aperitivo time</text>`),
  // 5 universiteit: zegel met lege jaartallen
  "b2-5": frame(`<g transform="translate(800 470)"><circle r="300" fill="${C.c}"/><circle r="270" fill="none" stroke="${C.t}" stroke-width="10"/><circle r="230" fill="none" stroke="${C.t}" stroke-width="3" stroke-dasharray="6 10"/>
  <path d="M-120 -40 l120 -70 l120 70 v20 h-240z M-110 -10 h220 v120 h-220z" fill="${C.b}"/><g fill="${C.c}">${[-80, -27, 27, 80].map((x) => `<rect x="${x - 12}" y="0" width="24" height="100"/>`).join("")}</g>
  <text y="190" text-anchor="middle" class="bod" font-weight="900" font-size="58" fill="${C.t}" letter-spacing="6">EST. ????</text>
  <text y="-150" text-anchor="middle" class="bod" font-style="italic" font-weight="700" font-size="38" fill="${C.b}">Alma Mater Studiorum</text></g>`),
  // 6 oudejaarseten: vier gesloten cloches
  "b2-6": frame(`<rect x="0" y="560" width="1600" height="340" fill="${C.c}"/><path d="M0 560 h1600" stroke="${C.t}" stroke-width="14"/>
  ${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 100}" y="574" width="50" height="326" fill="${C.t}" opacity=".18"/>`).join("")}
  ${[0, 1, 2, 3].map((i) => `<g transform="translate(${290 + i * 340} 600)"><ellipse rx="140" ry="24" fill="${C.b}" opacity=".35"/><path d="M-120 -8 a120 120 0 0 1 240 0z" fill="#D9D3C8" stroke="${C.b}" stroke-width="5"/><circle cy="-130" r="14" fill="${C.b}"/>
  <text y="-40" text-anchor="middle" class="bod" font-weight="900" font-size="60" fill="${C.b}">?</text></g>`).join("")}
  <text x="800" y="200" text-anchor="middle" class="pac" font-size="96" fill="${C.c}">Cenone di Capodanno</text>`),
  // 7 finestrella: luikje in een muur met leeg straatbord
  "b2-7": frame(`<rect x="200" y="120" width="1200" height="780" fill="#C9653E"/>${Array.from({ length: 12 }, (_, r) => Array.from({ length: 10 }, (_, k) => `<rect x="${200 + k * 120 + (r % 2) * 60}" y="${120 + r * 66}" width="116" height="62" fill="none" stroke="${C.b}" stroke-opacity=".25" stroke-width="3"/>`).join("")).join("")}
  <g transform="translate(800 520)"><rect x="-150" y="-110" width="300" height="220" fill="${C.m}" stroke="${C.c}" stroke-width="12"/><rect x="-150" y="-110" width="150" height="220" fill="#6E3B1E" transform="skewY(-8) translate(-30 -18)" stroke="${C.c}" stroke-width="6"/>${q(60, 70, 0.55, C.y)}</g>
  <g transform="translate(800 220)"><rect x="-260" y="-60" width="520" height="120" rx="10" fill="${C.c}" stroke="${C.b}" stroke-width="6"/><text y="22" text-anchor="middle" class="bod" font-weight="900" font-size="64" fill="${C.b}" letter-spacing="4">VIA  · · · · ·</text></g>`),
  // 8 ondergoed: waslijn in zwart-wit (geen kleur verraden)
  "b2-8": frame(`<path d="M80 260 Q 800 420 1520 260" fill="none" stroke="${C.c}" stroke-width="6"/>
  ${[0, 1, 2, 3].map((i) => { const x = 330 + i * 320; const y = 300 + Math.sin((i + 0.5) / 4 * Math.PI) * 70; return `<g transform="translate(${x} ${y}) rotate(${[-5, 3, -2, 6][i]})"><rect x="-12" y="-16" width="10" height="34" fill="${C.y}"/><rect x="4" y="-16" width="10" height="34" fill="${C.y}"/><path d="M-110 0 h220 l-20 150 q-80 -10 -90 -90 q-10 80 -90 90z" fill="#E8E2D6" stroke="#8C877E" stroke-width="5"/>${q(0, 120, 0.4, "#8C877E")}</g>`; }).join("")}
  <text x="800" y="760" text-anchor="middle" class="pac" font-size="90" fill="${C.c}">Buona fortuna!</text>`, "url(#night)"),
  // 9 un caffè: schoolbord-menu
  "b2-9": frame(`<rect x="300" y="110" width="1000" height="640" rx="20" fill="#1F2B25" stroke="#7A4A2A" stroke-width="30"/>
  <text x="800" y="250" text-anchor="middle" class="pac" font-size="96" fill="${C.c}">Bar Centrale</text>
  <path d="M480 300 h640" stroke="${C.c}" stroke-opacity=".5" stroke-width="4" stroke-dasharray="12 10"/>
  <text x="800" y="460" text-anchor="middle" class="bod" font-style="italic" font-weight="800" font-size="120" fill="${C.c}">“un caffè”</text>
  <text x="800" y="640" text-anchor="middle" class="bod" font-weight="900" font-size="130" fill="${C.y}">= ?</text>
  <rect x="0" y="790" width="1600" height="110" fill="${C.b}"/>`),
  // 10 Piazza Maggiore om middernacht: vuurwerk en een groot vraagteken
  "b2-10": frame(`${fireworks(400, 230, 130, C.y)}${fireworks(1220, 200, 110, C.a)}${fireworks(820, 120, 70, C.c)}
  <g fill="${C.b}"><path d="M0 900 V560 h260 v-60 h40 v60 h300 V900Z"/><path d="M1000 900 V520 l60 -60 h180 l60 60 h300 V900Z"/><rect x="1150" y="300" width="70" height="200"/><path d="M1130 300 l55 -60 l55 60z"/></g>
  <rect x="0" y="820" width="1600" height="80" fill="${C.m}"/>
  ${q(800, 760, 1.5, C.a)}
  <text x="800" y="420" text-anchor="middle" class="bod" font-style="italic" font-weight="900" font-size="80" fill="${C.c}">Piazza Maggiore · 00:00</text>`, "url(#night)"),
};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
for (const [k, svg] of Object.entries(scenes)) {
  await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body>${svg}</body></html>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `assets/bologna/${k}.png` });
}
await browser.close();
console.log("ok");
