// Baut die Weihnachtsszene als ein SVG und schreibt sie als TS-Konstante.
import { writeFileSync } from 'node:fs'

const out = process.argv[2]
let seed = 12
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const r1 = v => Math.round(v * 10) / 10

const W = 1600
const H = 1000

// Schnee: Inhalt von y 0..1000, doppelt bei y -1000..0, die Gruppe wandert um 1000 nach unten.
function snowLayer(n, rMin, rMax) {
  let s = ''
  for (let i = 0; i < n; i++) {
    const x = r1(rnd() * W)
    const y = r1(rnd() * H)
    const r = r1(rMin + rnd() * (rMax - rMin))
    const o = r1(0.45 + rnd() * 0.5)
    s += `<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}"/><circle cx="${x}" cy="${r1(y - H)}" r="${r}" opacity="${o}"/>`
  }
  return s
}

// Funkelsterne, je mit eigenem Takt.
function sparkles(n) {
  let s = ''
  for (let i = 0; i < n; i++) {
    let x = 0
    let y = 0
    do {
      x = 120 + rnd() * 1360
      y = 40 + rnd() * 520
    } while (x > 470 && x < 1130 && y > 160) // Mitte frei lassen, da steht der Text
    const k = r1(0.5 + rnd() * 0.9)
    const d = r1(4 + rnd() * 5)
    const dl = r1(rnd() * 6)
    s += `<use href="#w-spark" class="tw" transform="translate(${r1(x)} ${r1(y)}) scale(${k})" style="animation-duration:${d}s;animation-delay:-${dl}s"/>`
  }
  return s
}

// Eine Kugel am Faden, die leicht schwingt.
function bauble(x, len, r, fill, dur, delay, cap = 'gold') {
  const y = len
  return `<g class="sw" style="animation-duration:${dur}s;animation-delay:-${delay}s">` +
    `<line x1="${x}" y1="-10" x2="${x}" y2="${y - r - 6}" class="thread"/>` +
    `<rect x="${x - 6}" y="${y - r - 8}" width="12" height="9" rx="2" class="cap-${cap}"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#g-${fill})"/>` +
    `<path d="M${x - r * 0.62} ${y - r * 0.08}Q${x} ${y + r * 0.28} ${x + r * 0.62} ${y - r * 0.08}" class="band"/>` +
    `<ellipse cx="${r1(x - r * 0.35)}" cy="${r1(y - r * 0.4)}" rx="${r1(r * 0.22)}" ry="${r1(r * 0.13)}" transform="rotate(-35 ${r1(x - r * 0.35)} ${r1(y - r * 0.4)})" class="shine"/>` +
    `</g>`
}

// Ein hängender Stern.
function hangStar(x, len, k, dur, delay) {
  return `<g class="sw" style="animation-duration:${dur}s;animation-delay:-${delay}s">` +
    `<line x1="${x}" y1="-10" x2="${x}" y2="${len - 20 * k}" class="thread"/>` +
    `<use href="#w-star" transform="translate(${x} ${len}) scale(${k})"/>` +
    `</g>`
}

// Tannenzweig als Nadelbüschel entlang einer Linie.
function branch(x0, y0, x1, y1, needles, len, cls) {
  let s = `<path d="M${x0} ${y0}L${x1} ${y1}" class="twig"/>`
  const dx = x1 - x0
  const dy = y1 - y0
  const L = Math.hypot(dx, dy)
  const ux = dx / L
  const uy = dy / L
  let d = ''
  for (let i = 1; i <= needles; i++) {
    const t = i / (needles + 1)
    const px = x0 + dx * t
    const py = y0 + dy * t
    const l = len * (1 - t * 0.45)
    for (const side of [-1, 1]) {
      const nx = -uy * side
      const ny = ux * side
      const ex = px + (nx * 0.85 + ux * 0.5) * l
      const ey = py + (ny * 0.85 + uy * 0.5) * l
      d += `M${r1(px)} ${r1(py)}L${r1(ex)} ${r1(ey)}`
    }
  }
  return s + `<path d="${d}" class="${cls}"/>`
}

function berries(list) {
  return list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#g-berry)"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r1(r * 0.28)}" class="shine"/>`).join('')
}

// Girlande oben: durchhängende Bögen aus Nadeln.
function garland() {
  let s = ''
  const swags = [[-40, 520], [520, 1080], [1080, 1640]]
  for (const [a, b] of swags) {
    const mid = (a + b) / 2
    const sag = 70
    let d = ''
    let d2 = ''
    const N = 46
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const x = a + (b - a) * t
      const y = 18 + sag * 4 * t * (1 - t)
      for (let k = 0; k < 5; k++) {
        const ang = rnd() * Math.PI * 2
        const l = 14 + rnd() * 14
        const seg = `M${r1(x)} ${r1(y)}l${r1(Math.cos(ang) * l)} ${r1(Math.sin(ang) * l * 0.8)}`
        if (k < 3) d += seg
        else d2 += seg
      }
    }
    s += `<path d="${d}" class="ndl-a"/><path d="${d2}" class="ndl-b"/>`
    void mid
  }
  return s
}

// Lichterkette in der Girlande, Lichter glimmen langsam.
function lights() {
  let s = ''
  const swags = [[-40, 520], [520, 1080], [1080, 1640]]
  const cols = ['gold', 'rose', 'gold', 'berry']
  let i = 0
  for (const [a, b] of swags) {
    for (let k = 1; k < 8; k++) {
      const t = k / 8
      const x = a + (b - a) * t
      const y = 24 + 70 * 4 * t * (1 - t)
      const c = cols[i % cols.length]
      s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="5" class="lt lt-${c}" style="animation-delay:-${r1((i * 1.3) % 7)}s"/>`
      i++
    }
  }
  return s
}

const style = `
svg{--sky-a:#fdf7f1;--sky-b:#f6e9e6;--sky-c:#eef0f6;--snow:#a9b8cf;--hill-a:#ffffff;--hill-b:#f1f3f8;--needle-a:#2f6b4f;--needle-b:#4c8a63;--twig:#5a3f2c;--thread:#b89a5a;--glow:#f6c76b;--spark:#d4a64a;--house:#8b3a5c;--roof:#ffffff;--win:#f7c45c;--moon:#efd9a6}
@media (prefers-color-scheme: dark){svg{--sky-a:#0f1530;--sky-b:#1d1838;--sky-c:#2d1a36;--snow:#ffffff;--hill-a:#dfe6f2;--hill-b:#b9c4d8;--needle-a:#24573f;--needle-b:#3d7a55;--twig:#3b2a20;--thread:#c9a95f;--glow:#ffcf73;--spark:#f3d58c;--house:#6e2a48;--roof:#e9eef7;--win:#ffc95a;--moon:#f4e2b4}}
.s-a{stop-color:var(--sky-a)}.s-b{stop-color:var(--sky-b)}.s-c{stop-color:var(--sky-c)}
.snow{fill:var(--snow)}.fn-a{fill:var(--needle-a)}.fn-b{fill:var(--needle-b)}
.h-a{fill:var(--hill-a)}.h-b{fill:var(--hill-b)}
.ndl-a{stroke:var(--needle-a);stroke-width:3;stroke-linecap:round;fill:none}
.ndl-b{stroke:var(--needle-b);stroke-width:2.5;stroke-linecap:round;fill:none}
.twig{stroke:var(--twig);stroke-width:4;stroke-linecap:round;fill:none}
.thread{stroke:var(--thread);stroke-width:1.4}
.cap-gold{fill:#c9a24e}.cap-silver{fill:#b8bcc6}
.band{fill:none;stroke:#f3dc9a;stroke-width:2.2;opacity:.75}
.shine{fill:#ffffff;opacity:.55}
.spark{fill:var(--spark)}
.moon{fill:var(--moon)}
.house{fill:var(--house)}.roof{fill:var(--roof)}.win{fill:var(--win)}
.lt{opacity:.9;animation:glim 7s ease-in-out infinite alternate}
.lt-gold{fill:#f4c35a}.lt-rose{fill:#ef8fae}.lt-berry{fill:#c8336e}
.sw{transform-box:fill-box;transform-origin:50% 0;animation:swing 6s ease-in-out infinite alternate}
.tw{animation:twinkle 6s ease-in-out infinite alternate}
.fall-far{animation:fall 70s linear infinite}
.fall-near{animation:fall 42s linear infinite}
.drift{animation:drift 13s ease-in-out infinite alternate}
.glowpulse{animation:glow 5s ease-in-out infinite alternate}
@keyframes swing{from{transform:rotate(-2.6deg)}to{transform:rotate(2.6deg)}}
@keyframes twinkle{from{opacity:.25}to{opacity:1}}
@keyframes glim{from{opacity:.45}to{opacity:1}}
@keyframes glow{from{opacity:.55}to{opacity:.95}}
@keyframes fall{from{transform:translateY(0)}to{transform:translateY(1000px)}}
@keyframes drift{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
`.replace(/\n/g, '')

const defs =
  `<linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-a"/><stop offset=".6" class="s-b"/><stop offset="1" class="s-c"/></linearGradient>` +
  `<radialGradient id="g-berry" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#e0558e"/><stop offset=".6" stop-color="#b3245f"/><stop offset="1" stop-color="#7d1440"/></radialGradient>` +
  `<radialGradient id="g-gold" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fbe7a6"/><stop offset=".55" stop-color="#d9ac4f"/><stop offset="1" stop-color="#9c7326"/></radialGradient>` +
  `<radialGradient id="g-rose" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fbd3df"/><stop offset=".55" stop-color="#e88aa9"/><stop offset="1" stop-color="#b85277"/></radialGradient>` +
  `<radialGradient id="g-pine" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#8fd0aa"/><stop offset=".55" stop-color="#3f8a62"/><stop offset="1" stop-color="#1f5139"/></radialGradient>` +
  `<radialGradient id="g-halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>` +
  `<path id="w-spark" class="spark" d="M0 -10C1 -3 3 -1 10 0C3 1 1 3 0 10C-1 3 -3 1 -10 0C-3 -1 -1 -3 0 -10Z"/>` +
  `<path id="w-star" d="M0 -20L5.9 -8.1L19 -6.2L9.5 3.1L11.8 16.2L0 10L-11.8 16.2L-9.5 3.1L-19 -6.2L-5.9 -8.1Z" fill="url(#g-gold)" stroke="#f6e2a2" stroke-width="1.2"/>`

// Kleines verschneites Dorf unten rechts.
const village =
  `<g transform="translate(1180 820)">` +
  `<circle cx="150" cy="40" r="120" fill="url(#g-halo)" class="glowpulse"/>` +
  // Tannen
  `<path d="M20 120L55 30L90 120Z" class="fn-a"/><path d="M33 80L55 30L77 80Z" class="roof" opacity=".85"/>` +
  `<path d="M300 130L330 50L360 130Z" class="fn-b"/><path d="M312 92L330 50L348 92Z" class="roof" opacity=".85"/>` +
  // Haus
  `<rect x="110" y="60" width="110" height="80" class="house"/>` +
  `<path d="M98 66L165 12L232 66Z" class="roof"/>` +
  `<rect x="128" y="82" width="24" height="24" rx="2" class="win glowpulse"/>` +
  `<rect x="178" y="82" width="24" height="24" rx="2" class="win glowpulse" style="animation-delay:-2s"/>` +
  `<rect x="192" y="22" width="14" height="26" class="house"/><rect x="189" y="18" width="20" height="6" class="roof"/>` +
  `<rect x="236" y="90" width="58" height="50" class="house" opacity=".9"/><path d="M228 94L265 62L302 94Z" class="roof"/>` +
  `<rect x="255" y="108" width="18" height="18" rx="2" class="win glowpulse" style="animation-delay:-3.5s"/>` +
  `</g>`

// Tannenzweige mit Beeren unten links.
const sprig =
  `<g transform="translate(150 830)">` +
  branch(0, 150, 230, 10, 24, 36, 'ndl-a') + branch(0, 150, 230, 10, 18, 26, 'ndl-b') +
  branch(40, 160, 300, 70, 22, 32, 'ndl-b') + branch(40, 160, 300, 70, 16, 22, 'ndl-a') +
  branch(-20, 120, 120, -40, 16, 30, 'ndl-a') +
  berries([[188, 54, 11], [205, 66, 9], [176, 72, 10], [118, 98, 9], [132, 112, 8]]) +
  `</g>`

// Mond oben rechts, sanft leuchtend.
const moon =
  `<g transform="translate(1475 330)"><circle r="80" fill="url(#g-halo)" class="glowpulse"/><circle r="34" class="moon"/></g>`

const hills =
  `<path d="M0 930C220 880 420 900 640 925C900 955 1150 890 1600 915V1000H0Z" class="h-b"/>` +
  `<path d="M0 960C300 925 520 945 800 965C1080 985 1300 940 1600 955V1000H0Z" class="h-a"/>`

const ornaments =
  // links oben
  bauble(230, 190, 28, 'berry', 6.5, 0) +
  bauble(300, 135, 22, 'gold', 7.2, 2) +
  hangStar(365, 230, 1.1, 8, 1) +
  bauble(420, 165, 19, 'rose', 5.8, 3, 'silver') +
  // rechts oben
  bauble(1180, 170, 20, 'pine', 6.2, 1.5, 'silver') +
  hangStar(1240, 120, 0.9, 7.5, 3) +
  bauble(1300, 215, 30, 'gold', 6.9, 0.5) +
  bauble(1380, 150, 23, 'berry', 5.9, 2.5)

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">` +
  `<style>${style}</style><defs>${defs}</defs>` +
  `<rect width="${W}" height="${H}" fill="url(#g-sky)"/>` +
  moon +
  `<g>${sparkles(26)}</g>` +
  `<g class="drift"><g class="fall-far snow">${snowLayer(70, 1.2, 2.4)}</g></g>` +
  hills +
  village +
  sprig +
  `<g>${garland()}${lights()}</g>` +
  `<g>${ornaments}</g>` +
  `<g class="drift" style="animation-duration:17s"><g class="fall-near snow">${snowLayer(36, 2.6, 4.2)}</g></g>` +
  `</svg>`

writeFileSync(out, `// Erzeugt von gen-scene.mjs. Nicht von Hand bearbeiten.\nexport const WEIHNACHT_SCENE = ${JSON.stringify(svg)}\n`)
console.log('Zeichen:', svg.length)
