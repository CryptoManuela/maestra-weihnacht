// Goldene Mausfunken und vier kleine Weihnachtsgäste über der unveränderten SVG-Szene.
import {
  abs, buffer, clamp, composer, cos, dot, dt, exp, first, floor, int, length, max, min, mix, mod, normalize,
  picture, pointers, shader, shapes, sin, size, smoothstep, sqrt, step, still, table, time, unsigned, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const cellMix = (x: number, y: number) => {
  let h = int(x) * 0x181f02b7 + int(y) * 0x317adc0d + 53
  h = (h ^ (h >>> 11)) * 0x75ffbd1f
  return h ^ (h >>> 18)
}
const share = (h: number, shift: number) => unsigned(int((h >>> shift) & 1023)) / 1024

// Die Lesespalte steht über dem Composer; vor dessen Messung gilt die Referenzbreite.
const marginOf = (x: number) => {
  const known = step(0.001, composer.z - composer.x)
  const middle = mix(0.5, (composer.x + composer.z) * 0.5, known) * size.x
  const half = mix(392, (composer.z - composer.x) * 0.5 * size.x + 24, known)
  return smoothstep(half - 40, half + 60, abs(x - middle))
}
const hushAt = (x: number) => 0.35 + 0.65 * marginOf(x)

// Die ganze zurückgelegte Strecke stempeln, auch beim Schweben und schnellen Streichen.
const farFromStretch = (q: vec2, from: vec2, to: vec2) => {
  const run = vec2(to - from)
  const long = length(run)
  const heading = vec2(run / max(long, 0.001))
  const off = vec2(q - from)
  const along = dot(off, heading)
  const across = dot(off, vec2(-heading.y, heading.x))
  return max(length(vec2(along - clamp(along, 0, long), across)), length(off) - long)
}

// R/G: Lebensdauer der Funken / des sinkenden Staubs (Shader-y zeigt nach oben).
// B/A: dieselben Spuren mit App-Dämpfung, getrennt von den Leuchtschwellen.
// Nach 1–1,5 s liegt die exponentielle Spur unter der sichtbaren Schwelle.
const trail: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, (p): vec4 => {
  if (still > 0) return vec4(0)
  const kept = trail.sample(p.uv)
  const fallen = trail.sample(vec2(p.uv + vec2(0, 7 * dt) / size))
  let spark = kept.r * exp(-dt / 0.36)
  let dust = fallen.g * exp(-dt / 0.43)
  let sparkInk = kept.b * exp(-dt / 0.36)
  let dustInk = fallen.a * exp(-dt / 0.43)
  for (const finger of pointers) {
    const travel = length(vec2(finger.at - finger.was))
    const speed = travel / max(dt, 0.004)
    const moving = smoothstep(0.001, 0.05, travel) * (1 - step(0.0001, finger.gone))
    const power = mix(0.55, 1, smoothstep(15, 320, speed)) * moving
    const distance = farFromStretch(p.point, finger.was, finger.at)
    const stamp = power * (1 - smoothstep(3, mix(7, 11, min(speed / 500, 1)), distance))
    if (stamp > spark) {
      spark = stamp
      sparkInk = stamp * (1 - 0.65 * finger.over)
    }
    if (stamp * 0.65 > dust) {
      dust = stamp * 0.65
      dustInk = dust * (1 - 0.65 * finger.over)
    }
  }
  return vec4(spark, dust, sparkInk, dustInk)
})

const gold = vec3(232, 199, 122) / 255
const oldGold = vec3(201, 169, 95) / 255
const champagne = vec3(246, 236, 210) / 255
const berry = vec3(192, 69, 126) / 255

// Vier haarfeine Zacken wie die Nicks in sea-sparkle, ohne weichen Außenkreis.
const nick = (d: vec2, reach: number, px: number) => {
  const root = sqrt(abs(d.x)) + sqrt(abs(d.y))
  return clamp(0.5 + (reach - root * root) / max(px, 0.25), 0, 1)
}


// SVG: 1600 × 1000, xMidYMid slice; Shader-y zeigt nach oben, SVG-y nach unten.
const sceneZoom = () => max(size.x / 1600, size.y / 1000)
const scenePoint = (x: number, y: number) =>
  vec2(size * 0.5 + vec2(x - 800, 500 - y) * sceneZoom())

// Vorderer Schneehügel, dieselben zwei kubischen Béziers wie in scene.ts.
// Die x-Koordinate wird invertiert, statt die gekrümmte Hügellinie linear zu schätzen.
const snowY = (x: number) => {
  const second = step(800, x)
  const start = 800 * second
  const x1 = mix(300, 1080, second)
  const x2 = mix(520, 1300, second)
  let lo = 0
  let hi = 1
  for (let k = 0; k < 9; k++) {
    const t = (lo + hi) * 0.5
    const u = 1 - t
    const bx = u * u * u * start + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * (start + 800)
    if (bx < x) lo = t
    else hi = t
  }
  const t = (lo + hi) * 0.5
  const u = 1 - t
  return u * u * u * mix(960, 965, second) + 3 * u * u * t * mix(925, 985, second) +
    3 * u * t * t * mix(945, 940, second) + t * t * t * mix(965, 955, second)
}
const groundAt = (x: number) => {
  const sx = (x - size.x * 0.5) / sceneZoom() + 800
  return scenePoint(sx, snowY(clamp(sx, 0, 1600))).y - 1
}

// Freier rechter Rand; vor der Composer-Messung gilt dieselbe Referenz wie bisher.
const rightMargin = () => {
  const known = step(0.001, composer.z - composer.x)
  return max(8, mix(size.x * 0.5 + 392, composer.z * size.x, known) + 16)
}
// Nur bei einem ungewöhnlich engen Rand unter 106 pt proportional kleiner.
const santaScale = () => clamp((size.x - rightMargin()) / 106, 0.05, 1)
// Baum-Fuß samt SVG-Media-Queries. Auf breiten Rändern links neben dem Baum,
// auf Laptops vor dem Fuß, mit 30 pt Luft rechts (auch für Hand und Laterne).
const santaHome = () => {
  let treeLeft = mix(1230, 1351, step(size.x, 1700))
  if (size.x / size.y <= 1.2) treeLeft = 1080
  if (size.x / size.y <= 0.8) treeLeft = 919.5
  const beside = scenePoint(treeLeft, 955).x - 37
  const scale = santaScale()
  const lo = rightMargin() + 38 * scale
  const hi = size.x - 62 * scale
  const wide = smoothstep(410, 510, size.x - rightMargin())
  // Bei extrem schmalem Rand hat der Abstand zum Composer Vorrang.
  const x = max(lo, mix(hi, clamp(beside, lo, max(lo, hi)), wide))
  // slice kann die Schneelinie unter den sichtbaren Fensterrand schneiden.
  return vec2(x, clamp(groundAt(x), 2, max(2, size.y - 74 * scale)))
}
// Das Paar bleibt auf der Seite mit mehr Platz, 12 pt vor dem Nikolaus-Rechteck.
// Die bisherigen 65 pt umfassen beide Tiere in beiden Laufrichtungen.
// Reicht der Teilweg nicht zum Gehen, fällt er auf genau einen Äseplatz zusammen.
const deerLane = () => {
  // Der ganze rechte Rand plus ein Stück jenseits der Fensterkante: Die Rehe ziehen
  // am Nikolaus vorbei aus dem Bild und kommen wieder, so legen sie echte Strecke zurück.
  const lo = rightMargin() + 65
  const hi = size.x + 90
  return vec2(lo, max(lo, hi))
}

// Ein RGBA-Texel: Winken, Zuwendung, Verbeugung, Geschenk-Sichtbarkeit.
// Zwei Grüße je 44 s (21 / 23 s Abstand), Geschenk alle 58 s.
const santaState: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, (): vec4 => {
  if (still > 0) return vec4(0)
  const kept = santaState.at(vec2(0))
  const home = santaHome()
  let near = 0
  let turn = 0
  for (const finger of pointers) {
    const offset = vec2(finger.at - home - vec2(0, 35 * santaScale()))
    const greeting = (1 - smoothstep(140, 170, length(offset))) * (1 - smoothstep(0, 0.7, finger.gone))
    if (greeting > near) {
      near = greeting
      turn = clamp(offset.x / 85, -1, 1) * greeting
    }
  }
  const cycle = mod(time, 44)
  const age = cycle - 21 * step(21, cycle)
  const wave = max(near, smoothstep(0, 0.8, age) * (1 - smoothstep(4.5, 6, age)))
  const giftAge = mod(time + 12, 58)
  const bend = smoothstep(0, 1.8, giftAge) * (1 - smoothstep(3, 5.2, giftAge)) * (1 - near)
  const gift = smoothstep(2.5, 2.9, giftAge) * (1 - smoothstep(12, 17, giftAge))
  return vec4(mix(kept.x, wave, 1 - exp(-dt / 0.45)), mix(kept.y, turn, 1 - exp(-dt / 0.55)),
    mix(kept.z, bend, 1 - exp(-dt / 0.35)), mix(kept.w, gift, 1 - exp(-dt / 0.25)))
})

// 104 s pro Achterschleife, langsame Kurven in den Rändern, schnelle Mitte.
const owlHome = (at: number) => {
  const phase = 0.8 + at * (6.283185 / 104)
  const a = phase + 0.22 * sin(2 * phase)
  // Sichtbarer Himmelsausschnitt, ohne bei slice-Cropping hinter dem Rand zu kreisen.
  const x = size.x * 0.5 + max(0, size.x * 0.5 - 66) * sin(a)
  const high = clamp(scenePoint(800, 195).y, size.y * 0.55, size.y - 65)
  const low = clamp(scenePoint(800, 390).y, size.y * 0.4, high - 60)
  const pos = vec2(x, (high + low) * 0.5 + (high - low) * 0.5 * sin(2 * a))
  const dir = normalize(vec2(max(1, size.x * 0.5 - 66) * cos(a), (high - low) * cos(2 * a)))
  return { pos, dir }
}

// Integral der weichen Gangbremse: konstante Position in allen Äse-/Lauschpausen.
const deerTravel = (clock: number) => {
  const beat = mod(clock, 46)
  const t = clamp((beat - 20) / 3, 0, 1)
  return floor(clock / 46) * 21.5 + min(beat, 20) + 3 * (t - t * t * t + 0.5 * t * t * t * t)
}
const deerCenter = (clock: number, lane: vec2) =>
  mix(lane.x, max(lane.x, lane.y), 0.5 + 0.5 * sin(deerTravel(clock) * (6.283185 / max(30, (lane.y - lane.x) * 0.12))))

// Sechs RGBA-Texel: Eule mit zweistufig geglättetem Ausweichen wie school.
// Rehe: echte Laufuhr + Alarm + Gangstärke + Kopfhaltung, bei Nähe bleibt die
// Laufuhr stehen. Kein zeitabhängiger Positionsversatz, kein Nachholen nach Alarm.
// Spalte 0: Eulenposition/Richtung, 1: Ausweichstufen; 2: Rehuhr/Alarm/Gang/Kopf,
// 3: weiches Wenden und Kitz-Nachlauf, 4: zwei Richtungsstufen, 5: Gangphasen/Kitzhaltung.
// Die Tiere tauschen am Wegende nicht ihre Plätze.
const guests: Buffer = buffer({ size: [6, 1], float: 32, filter: 'nearest' }, (p): vec4 => {
  if (still > 0) return vec4(0)
  if (p.cell.x > 4.5) {
    const kept = guests.at(vec2(5, 0))
    const state = guests.at(vec2(2, 0))
    // Die Laufphasen laufen beim Bremsen weiter, die Hufe landen mit der Ganghülle.
    return vec4(mod(kept.x + dt * 1.7, 6.283185), mod(kept.y + dt * 2.15, 6.283185),
      mix(kept.z, state.z, 1 - exp(-dt / 0.35)), mix(kept.w, state.w, 1 - exp(-dt / 0.25)))
  }
  if (p.cell.x > 3.5) {
    const home = owlHome(time)
    const shy = guests.at(vec2(1, 0))
    const target = normalize(home.dir + (shy.xy - shy.zw) * 0.025)
    const kept = guests.at(vec2(4, 0))
    const gain = 1 - exp(-min(dt, 0.1) / 0.7)
    const early = first ? target : normalize(vec2(mix(kept.xy, target, gain)))
    const next = first ? target : normalize(vec2(mix(kept.zw, early, gain)))
    return vec4(early, next)
  }
  if (p.cell.x > 2.5) {
    const kept = guests.at(vec2(3, 0))
    const clock = guests.at(vec2(2, 0)).x
    const direction = mix(-1, 1, step(0, cos(deerTravel(clock) * (6.283185 / 210))))
    const turned = mix(kept.x, direction, 1 - exp(-min(dt, 0.1) / 0.55))
    // Das Kitz folgt derselben Bahn mit einem kleinen, weich auslaufenden Abstand.
    return vec4(first ? direction : turned, mix(kept.y, clock, 1 - exp(-dt / 0.6)), 0, 0)
  }
  if (p.cell.x > 1.5) {
    const kept = guests.at(vec2(2, 0))
    const lane = deerLane()
    const center = deerCenter(kept.x, lane)
    let alert = 0
    for (const finger of pointers) {
      const d = length(vec2(finger.at - vec2(center, groundAt(center) + 28)))
      alert = max(alert, (1 - smoothstep(85, 145, d)) * (1 - smoothstep(0, 0.7, finger.gone)))
    }
    const alarm = mix(kept.y, alert, 1 - exp(-dt / mix(1.8, 0.18, step(kept.y, alert))))
    const beat = mod(kept.x, 46)
    const walkingRoom = smoothstep(60, 140, lane.y - lane.x)
    const walk = walkingRoom * (1 - smoothstep(20, 23, beat)) * (1 - smoothstep(0.02, 0.2, alarm))
    const grazing = max(1 - walkingRoom, smoothstep(24, 25.2, beat) * (1 - smoothstep(38.8, 40, beat))) * (1 - alarm)
    const gait = mix(kept.z, walk, 1 - exp(-dt / 0.35))
    const head = mix(kept.w, grazing, 1 - exp(-dt / 0.3))
    // Normale Pausen laufen auf der Verhaltensuhr weiter; Zeigernähe hält sie an.
    return vec4(kept.x + min(dt, 0.1) * walkingRoom * (1 - smoothstep(0.02, 0.2, alarm)), alarm, gait, head)
  }
  const home = owlHome(time)
  const kept = guests.at(vec2(1, 0))
  let push = vec2(0)
  for (const finger of pointers) {
    const away = vec2(home.pos + kept.zw - finger.at)
    const d = length(away)
    push = vec2(push + (away + vec2(0, 0.01)) / max(d, 1) * 78 *
      exp(-d * d / 15000) * (1 - smoothstep(0, 0.8, finger.gone)))
  }
  push = vec2(push * min(1, 90 / max(length(push), 1)))
  const gain = 1 - exp(-min(dt, 0.1) / 0.85)
  const early = vec2(mix(kept.xy, push, gain))
  const next = vec2(mix(kept.zw, early, gain))
  if (p.cell.x > 0.5) return vec4(early, next)
  const pos = vec2(clamp(home.pos + next, vec2(56, 48), size - vec2(56, 48)))
  return vec4(pos, first ? home.dir : guests.at(vec2(4, 0)).zw)
})

const CORNERS = table([[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]])
// Transparentes Ziel: shapes zeichnen nur ihre kleinen Rechtecke hinein. Das
// einzige picture legt die unveränderten Sternchen vorgemultipliziert darüber.
const visitors = buffer({ scale: 1, filter: 'linear' })
const cream = vec3(246, 241, 232) / 255
const blueShade = vec3(155, 172, 197) / 255
const eyeGold = vec3(232, 180, 74) / 255
const animalDark = vec3(58, 53, 80) / 255
const fur = vec3(168, 104, 58) / 255
const paleFur = vec3(241, 220, 192) / 255
const hoofInk = vec3(57, 37, 39) / 255
const cut = (inside: number, edge: number) => clamp(0.5 + inside * edge, 0, 1)
const oval = (q: vec2, center: vec2, radii: vec2) =>
  (1 - length(vec2((q - center) / radii))) * min(radii.x, radii.y)
const capsule = (q: vec2, a: vec2, b: vec2, radius: number) => {
  const ba = vec2(b - a)
  const h = clamp(dot(vec2(q - a), ba) / max(dot(ba, ba), 0.001), 0, 1)
  return radius - length(vec2(q - a - ba * h))
}

// Ruhige Schläge, dann kurzes Gleiten mit flachen Schlägen. Die Hülle ist an beiden Nahtstellen C1-stetig.
const owlMotion = (at: number) => {
  // Längere Schlagphase, kurzes Gleiten; auch im Gleiten bleiben weiche, flache Schläge.
  const beat = mod(at + 7, 19)
  const power = mix(0.3, 1, smoothstep(0, 1.8, beat) * (1 - smoothstep(11.5, 13.5, beat)))
  const phase = at * 1.9
  const bob = -0.85 * cos(phase - 0.45) * power + 0.35 * sin(at * 0.6)
  return vec3(phase, power, bob)
}
// Flügelkoordinaten folgen Arm, verzögerter Hand und leicht eingezogenem Aufschlag.
// Die Federkante und alle drei Federreihen laufen in denselben verformten Koordinaten.
const owlWing = (q: vec2, phase: number, power: number, bank: number) => {
  const side = mix(-1, 1, step(0, q.x))
  const up = sin(phase)
  const span = (40 - 5 * power * smoothstep(-0.2, 0.9, up)) * (1 + side * bank * 0.3)
  const s = abs(q.x) * 40 / span
  const tip = smoothstep(7, 40, s)
  const hand = sin(phase - 0.65)
  const bend = power * (up * 0.38 * s + (hand - up) * 0.32 * s * tip * tip)
  const drift = (1 - power) * 0.018 * s * sin(phase * 0.32 - tip * 0.7)
  const chord = 1 + 0.1 * power * cos(phase - 0.4) * tip
  const y = (q.y - bend - drift - side * bank * s * 0.6 - power * cos(phase) * tip * 1.5) / chord
  const top = 10 + 0.1 * s - 0.005 * s * s
  const bottom = -9 + 0.27 * s + 0.65 * sin(s * 2.35) * smoothstep(10, 34, s)
  return vec4(s, y, top, bottom)
}
const owlShape = (q: vec2, phase: number, power: number, bank: number, bob: number) => {
  const wingQ = owlWing(q, phase, power, bank)
  const wing = min(min(wingQ.z - wingQ.y, wingQ.y - wingQ.w), 41 - wingQ.x - 0.25 * abs(wingQ.y - 4)) * 0.85
  const bodyQ = vec2(q.x, q.y - bob)
  const body = oval(bodyQ, vec2(0, -1), vec2(7.5, 13))
  const fan = 3.2 + (-bodyQ.y - 9) * 0.28 - abs(bodyQ.x)
  const tail = min(fan, min(-9 - bodyQ.y, bodyQ.y + 20 - 0.06 * bodyQ.x * bodyQ.x + 0.35 * cos(bodyQ.x * 2)))
  // Kopf und Gesicht bleiben gegenüber dem Flügelhub und der Kurvenneigung stabil.
  const head = oval(q, vec2(0, 9), vec2(9.5, 8))
  return max(max(wing, body), max(tail, head))
}
const owlDraw = shapes(
  { count: 6, cover: 0.008, into: visitors, clear: true },
  vertex => {
    const owl = guests.at(vec2(0, 0))
    const q = vec2(CORNERS.at(vertex) * vec2(54, 34))
    const heading = guests.at(vec2(4, 0))
    const bank = clamp((heading.x * heading.w - heading.y * heading.z) * 5, -0.22, 0.22)
    const motion = owlMotion(time)
    const world = vec2(owl.xy + q)
    return { at: vec2(world / size * 2 - 1), a: vec4(q, motion.x, motion.y), b: vec2(bank, motion.z), hide: still > 0 }
  },
  spot => {
    const q = vec2(spot.a.xy)
    const edge = 1 / spot.px
    const inside = owlShape(q, spot.a.z, spot.a.w, spot.b.x, spot.b.y)
    const body = cut(inside, edge)
    const moonlight = 0.09 * smoothstep(-10, 1, inside)
    const wingQ = owlWing(q, spot.a.z, spot.a.w, spot.b.x)
    const s = wingQ.x
    const wy = wingQ.y
    const across = (wy - wingQ.w) / max(wingQ.z - wingQ.w, 1)
    const shade = 0.58 * (1 - smoothstep(0, 1, across))
    let color = mix(cream, blueShade, shade)
    const bands = max(0.55 - abs(across - 0.28) * 10, max(0.42 - abs(across - 0.52) * 12, 0.32 - abs(across - 0.76) * 14))
    color = mix(color, blueShade, clamp(bands, 0, 1) * smoothstep(9, 15, s) * 0.55)
    const speck = oval(vec2(mod(s - 12, 7) - 3.5, across * 12), vec2(0, 4), vec2(0.7, 0.9))
    color = mix(color, animalDark, cut(speck, edge) * smoothstep(12, 17, s) * (1 - smoothstep(33, 39, s)) * 0.65)
    const face = oval(vec2(abs(q.x), q.y), vec2(4, 9), vec2(4.6, 5.3))
    color = mix(color, cream, cut(face, edge))
    const eyes = oval(vec2(abs(q.x), q.y), vec2(4, 10), vec2(2.15, 2.3))
    color = mix(color, eyeGold, cut(eyes, edge))
    color = mix(color, animalDark, cut(0.98 - length(vec2(abs(q.x) - 4, q.y - 10)), edge))
    color = mix(color, vec3(1), cut(0.4 - length(vec2(abs(q.x) - 3.65, q.y - 10.65)), edge))
    const beak = min(7.5 - q.y, min(q.y - 4.7, 0.65 * (q.y - 4.7) - abs(q.x)))
    color = mix(color, animalDark, cut(beak, edge))
    const alpha = body + moonlight * (1 - body)
    return vec4(color * body + vec3(0.78, 0.86, 1) * moonlight * (1 - body), alpha)
  },
)

// Reh im Profil, Hufe bei y=0. Kopf/Hals schwenken um die Schulter zum Schnee.
// Geometrie und Farbe bleiben gemeinsam in deerInk, auch für die Canvas-Sichtprobe.
const deerInk = (q: vec2, edge: number, phase: number, walk: number, graze: number, fawn: number) => {
  const rest = 1 - walk
  const breath = 0.18 * sin(time * 1.8 + fawn * 1.7)
  const bob = 0.38 * cos(phase * 4) * walk + breath * rest
  const bodyQ = vec2(q.x, q.y - bob)
  let legs = -100
  let hooves = -100
  let farLegs = -100
  // Abheben im Viertakt: hinten links, vorne links, hinten rechts, vorne rechts.
  // 28 % Schwung, 72 % Bodenkontakt; Nullgeschwindigkeit an beiden Aufsetzpunkten.
  for (let k = 0; k < 4; k++) {
    const rear = 1 - mod(k, 2)
    const far = step(1.5, k)
    const root = vec2(mix(12, -14, rear) + 2.2 * far, 25 + bob)
    const cycle = mod(phase / 6.283185 - k * 0.25, 1)
    const swing = clamp(cycle / 0.28, 0, 1)
    const stance = smoothstep(0.28, 1, cycle)
    const reach = mix(5.2, 4.2, fawn)
    const stride = mix(-reach + 2 * reach * smoothstep(0, 1, swing), reach - 2 * reach * stance, step(0.28, cycle))
    const arch = sin(swing * 3.141593)
    const lift = arch * arch * mix(4, 3.3, fawn) * (1 - step(0.28, cycle))
    const settle = rest * 0.45 * sin(time * 0.7 + fawn) * (1 - step(0.5, k))
    const foot = vec2(root.x + stride * walk + settle, 1.5 + lift * walk)
    const down = vec2(foot - root)
    const legLength = max(length(down), 0.01)
    const bend = sqrt(max(0.1, 144 - legLength * legLength * 0.25))
    const knee = vec2((root + foot) * 0.5 + vec2(-down.y, down.x) / legLength * bend * mix(1, -1, rear))
    const leg = max(capsule(q, root, knee, 1.65), capsule(q, knee, foot, 1.1))
    if (far > 0.5) farLegs = max(farLegs, leg)
    else legs = max(legs, leg)
    hooves = max(hooves, oval(q, vec2(foot.x + 0.4, foot.y), vec2(2, 1.45)))
  }
  const body = oval(bodyQ, vec2(-3, 29), vec2(22, 10.5 + breath))
  const rump = oval(bodyQ, vec2(-19, 30), vec2(6.5, 9))
  const tailBeat = mod(time + fawn * 4.7, 13) - 2
  const tailWag = rest * exp(-tailBeat * tailBeat * 3) * sin(tailBeat * 13)
  const tail = oval(bodyQ, vec2(-24 - tailWag * 1.1, 34 + tailWag * 1.5), vec2(4.3, 2.6))
  const angle = graze * 1.85 + walk * 0.035 * sin(phase - 0.4)
  const c = cos(angle)
  const s = sin(angle)
  const h = vec2(q - vec2(12, 32 + bob - 6 * graze))
  const headQ = vec2(c * h.x - s * h.y, s * h.x + c * h.y)
  const neck = max(capsule(headQ, vec2(0, -2), vec2(1, 5), 4.8), max(capsule(headQ, vec2(1, 5), vec2(3, 11), 4.2), capsule(headQ, vec2(3, 11), vec2(6, 15), 3.8)))
  const head = oval(headQ, vec2(9, 18), vec2(7.5, 5.1))
  const muzzle = oval(headQ, vec2(15, 15.8), vec2(6, 3.1))
  const earBeat = mod(time + fawn * 3.1, 11) - 3
  const twitch = rest * exp(-earBeat * earBeat * 10) * sin(earBeat * 22)
  const ear1Q = vec2(headQ.x - 4.5 + (headQ.y - 25) * (0.42 + 0.18 * twitch), headQ.y - 25)
  const ear2Q = vec2(headQ.x - 10 - (headQ.y - 25) * (0.43 - 0.12 * twitch), headQ.y - 25)
  const ears = max(oval(ear1Q, vec2(0), vec2(2.5, 6)), oval(ear2Q, vec2(0), vec2(2.3, 5.5)))
  const bell = (1 - fawn) * 2 - length(vec2(headQ - vec2(7, 6)))
  const silhouette = max(max(max(body, rump), tail), max(max(neck, head), max(max(muzzle, ears), bell)))
  const shape = cut(max(silhouette, max(max(legs, farLegs), hooves)), edge)
  // Weiches Oberlicht, warmer Bauchschatten, dunklere hintere Beine.
  let color = mix(vec3(0.39, 0.22, 0.13), fur, smoothstep(0, 34, q.y))
  color = mix(color, vec3(0.79, 0.55, 0.32), smoothstep(29, 42, q.y) * 0.55)
  const belly = oval(bodyQ, vec2(-3, 24.5), vec2(17, 5))
  const bib = oval(headQ, vec2(3.2, 5), vec2(2.4, 10))
  color = mix(color, paleFur, cut(max(max(belly, bib), max(tail, oval(bodyQ, vec2(-21, 28), vec2(3.2, 5.4)))), edge))
  color = mix(color, vec3(0.39, 0.23, 0.16), cut(farLegs, edge) * (1 - cut(silhouette, edge)))
  const innerEar = max(oval(ear1Q, vec2(0, 0.7), vec2(1.2, 3.8)), oval(ear2Q, vec2(0, 0.5), vec2(1.1, 3.6)))
  color = mix(color, vec3(0.87, 0.61, 0.51), cut(innerEar, edge))
  const spots = oval(vec2(mod(q.x + 21, 8) - 4, bodyQ.y), vec2(0, 32 + 2 * sin(q.x * 0.5)), vec2(1.3, 1.65))
  color = mix(color, paleFur, cut(spots, edge) * step(-20, q.x) * (1 - step(10, q.x)) * fawn)
  const nose = oval(headQ, vec2(19.2, 16.3), vec2(2, 1.7))
  const eye = 1.15 - length(vec2(headQ - vec2(10.5, 19.7)))
  color = mix(color, hoofInk, cut(max(max(nose, eye), hooves), edge))
  color = mix(color, cream, cut(0.38 - length(vec2(headQ - vec2(10.2, 20.1))), edge))
  // Ein Berry-Samtband mit winzigem goldenen Glöckchen an der Ricke.
  const collar = min(1.25 - abs(headQ.y - 8.5), neck)
  color = mix(color, vec3(0.7, 0.12, 0.33), cut(collar, edge) * (1 - fawn))
  color = mix(color, gold, cut(bell, edge) * (1 - fawn))
  color = mix(color, cream, cut(0.55 - length(vec2(headQ - vec2(6.5, 6.8))), edge) * (1 - fawn))
  return vec4(color * shape, shape)
}
const deerDraw = shapes(
  { count: 6, instances: 2, cover: 0.012, into: visitors },
  (vertex, instance) => {
    const lane = deerLane()
    const state = guests.at(vec2(2, 0))
    // Der Weg hat 210 s reine Gehzeit; mit Äsen/Pausen deutlich mehr.
    // Nur beim Gehen wandern: integrierter Weg wird aus den 46-s-Abschnitten gebildet.
    const gait = guests.at(vec2(5, 0))
    const follow = guests.at(vec2(3, 0)).y
    const direction = guests.at(vec2(3, 0)).x
    const center = deerCenter(mix(state.x, follow, instance), lane)
    const big = mix(1, 0.7, instance)
    const x = center + mix(20, -32, instance)
    const local = vec2(CORNERS.at(vertex) * vec2(34, 35) + vec2(0, 30))
    const world = vec2(x + direction * local.x * big, groundAt(x) + local.y * big)
    return {
      at: vec2(world / size * 2 - 1), a: vec4(local, big, instance),
      b: vec4(mix(gait.x, gait.y + 1.6, instance), mix(state.z, gait.z, instance), mix(state.w, gait.w, instance), state.y),
      hide: still > 0 || lane.y < lane.x - 0.5 || groundAt(x) < 0 || groundAt(x) > size.y - 65,
    }
  },
  spot => deerInk(vec2(spot.a.xy), spot.a.z / spot.px, spot.b.x, spot.b.y, spot.b.z, spot.a.w),
)

// Nikolaus: gefüllte SDF-Schichten, vorgemultipliziert wie die Tiere.
const santaRed = vec3(192, 40, 58) / 255
const santaShade = vec3(142, 27, 43) / 255
const lanternGold = vec3(217, 178, 95) / 255
const lanternLight = vec3(255, 210, 122) / 255
const santaLayer = (base: vec4, color: vec3, inside: number, edge: number) => {
  const a = cut(inside, edge)
  return vec4(color * a + base.rgb * (1 - a), a + base.a * (1 - a))
}
// y=0 ist der Schnee, Mützenspitze/Bommel bei 70 pt. Die Sichtprobe extrahiert
// exakt diese Funktion, einschließlich Winken, Bauch und Geschenk-Hand.
const santaInk = (q: vec2, edge: number, wave: number, turn: number, bend: number, gift: number) => {
  const breath = 0.4 * sin(time * 1.65)
  const swing = sin(time * 2.9)
  // Leichte Vorbeuge um die Hüfte; Schuhe bleiben auf dem Schnee.
  const lean = smoothstep(12, 48, q.y) * bend
  const b = vec2(q.x - 6 * lean - turn * smoothstep(15, 50, q.y) * 1.3, q.y + 8 * lean)
  const flicker = 0.88 + 0.07 * sin(time * 7.3) + 0.05 * sin(time * 11.7 + 1.4)
  const lamp = vec2(-25, 19 + 0.25 * breath)
  const glowQ = vec2((q - lamp) / vec2(13, 16))
  const glow = 0.19 * flicker * exp(-dot(glowQ, glowQ) * 2)
  const shadow = oval(q, vec2(0, 0.7), vec2(20, 2.1))
  let ink = vec4(lanternLight * glow, glow)
  ink = santaLayer(ink, vec3(blueShade), shadow, edge * 0.14)
  // Dunkle runde Stiefel und ein birnenförmiger, leicht atmender Mantel.
  const boots = max(oval(q, vec2(-7.8, 3.2), vec2(6.7, 3.2)), oval(q, vec2(7.5, 3.2), vec2(6.7, 3.2)))
  ink = santaLayer(ink, vec3(hoofInk * 0.65), boots, edge)
  ink = santaLayer(ink, vec3(vec3(0.36, 0.31, 0.34)), max(capsule(q, vec2(-11, 4), vec2(-6, 4.5), 0.65), capsule(q, vec2(5, 4), vec2(10, 4.5), 0.65)), edge)
  const coat = oval(b, vec2(0, 24 + breath * 0.25), vec2(16.2 + breath, 19.2))
  const coatColor = mix(santaShade, santaRed, smoothstep(-16, 5, b.x) * (0.72 + 0.28 * smoothstep(8, 40, b.y)))
  ink = santaLayer(ink, vec3(coatColor), coat, edge)
  ink = santaLayer(ink, vec3(vec3(0.9, 0.29, 0.32)), oval(b, vec2(-5.4, 29), vec2(5, 10)), edge * 0.25)
  const hem = min(coat + 0.6, 2.8 - abs(b.y - 9))
  const trim = min(coat, 1.65 - abs(b.x + 0.6))
  ink = santaLayer(ink, vec3(mix(cream, blueShade, 0.13)), max(hem, trim), edge)
  const belt = min(coat, 2.5 - abs(b.y - 20))
  ink = santaLayer(ink, vec3(hoofInk * 0.65), belt, edge)
  const buckle = min(3.6 - abs(b.x), 3.2 - abs(b.y - 20))
  ink = santaLayer(ink, vec3(lanternGold), buckle, edge)
  ink = santaLayer(ink, vec3(hoofInk * 0.65), min(2.1 - abs(b.x), 1.7 - abs(b.y - 20)), edge)
  // Linke Hand hält den goldenen Laternenbügel dauerhaft.
  const leftArm = capsule(b, vec2(-11, 37), vec2(-21, 31), 4.3)
  ink = santaLayer(ink, vec3(santaShade), leftArm, edge)
  ink = santaLayer(ink, vec3(cream), capsule(b, vec2(-21, 30), vec2(-20, 33), 3.3), edge)
  ink = santaLayer(ink, vec3(vec3(0.96, 0.73, 0.61)), oval(b, vec2(-23, 30), vec2(3.2, 3)), edge)
  const handle = min(0.7 - abs(length(vec2((q - lamp - vec2(0, 8)) / vec2(3.5, 4))) - 1) * 3.5, q.y - lamp.y - 6)
  ink = santaLayer(ink, vec3(lanternGold), handle, edge)
  const lampBox = min(4.7 - abs(q.x - lamp.x), 6.1 - abs(q.y - lamp.y))
  ink = santaLayer(ink, vec3(lanternGold), lampBox, edge)
  ink = santaLayer(ink, vec3(lanternLight * flicker), min(3.1 - abs(q.x - lamp.x), 4.5 - abs(q.y - lamp.y)), edge)
  const flame = oval(q, vec2(lamp + vec2(0, -0.5)), vec2(1.25, 2.6 * flicker))
  ink = santaLayer(ink, vec3(cream), flame, edge)
  const bars = min(lampBox, 0.55 - abs(q.x - lamp.x))
  const roof = min(3.3 - (q.y - lamp.y - 6), min(q.y - lamp.y - 5.5, 5.8 - abs(q.x - lamp.x) - (q.y - lamp.y - 5.5)))
  ink = santaLayer(ink, vec3(lanternGold), max(bars, roof), edge)
  // Ein langer Ärmel, ein runder Fäustling: 2–3 gemütliche Schwünge pro Gruß.
  const shoulder = vec2(12, 37)
  const elbow = vec2(18 + wave * 3, 29 + wave * 12)
  const hand = vec2(17 + wave * (8 + 3.2 * swing) + bend * 8, 24 + wave * (27 + 1.8 * cos(time * 2.9)) - bend * 19)
  const sleeve = max(capsule(b, shoulder, elbow, 4.5), capsule(b, elbow, hand, 3.7))
  ink = santaLayer(ink, vec3(santaRed), sleeve, edge)
  ink = santaLayer(ink, vec3(cream), oval(b, hand, vec2(4, 3.3)), edge)
  ink = santaLayer(ink, vec3(vec3(0.96, 0.73, 0.61)), oval(b, vec2(hand + vec2(0.5, 2)), vec2(3.1, 3.4)), edge)
  // Rauschebart, runde Wangen, winzige glänzende Augen und eine Knubbelnase.
  const faceQ = vec2(b.x - turn * 1.6, b.y)
  ink = santaLayer(ink, vec3(mix(cream, blueShade, 0.22)), oval(faceQ, vec2(0, 40), vec2(11.9, 14)), edge)
  ink = santaLayer(ink, vec3(vec3(0.98, 0.79, 0.67)), oval(faceQ, vec2(0, 49.5), vec2(10.3, 9.5)), edge)
  ink = santaLayer(ink, vec3(vec3(0.91, 0.47, 0.45)), oval(vec2(abs(faceQ.x), faceQ.y), vec2(6.3, 47.1), vec2(2.8, 2)), edge * 0.6)
  const beard = max(oval(faceQ, vec2(0, 38.5), vec2(9.9, 10.8)), max(oval(faceQ, vec2(-7, 42), vec2(4.4, 7)), oval(faceQ, vec2(7, 42), vec2(4.4, 7))))
  ink = santaLayer(ink, vec3(cream), beard, edge)
  ink = santaLayer(ink, vec3(mix(cream, blueShade, 0.14)), oval(faceQ, vec2(5, 37), vec2(2.2, 6.2)), edge * 0.4)
  ink = santaLayer(ink, vec3(vec3(0.58, 0.22, 0.24)), oval(faceQ, vec2(0, 42.8), vec2(2.2, 1.2)), edge)
  const moustache = oval(vec2(abs(faceQ.x), faceQ.y), vec2(3, 45), vec2(4.1, 2.1))
  ink = santaLayer(ink, vec3(cream), moustache, edge)
  const eyes = oval(vec2(abs(faceQ.x), faceQ.y), vec2(4.3, 50.8), vec2(1, 1.3))
  ink = santaLayer(ink, vec3(animalDark), eyes, edge)
  ink = santaLayer(ink, vec3(cream), oval(vec2(abs(faceQ.x + 0.3), faceQ.y), vec2(4.3, 51.3), vec2(0.36, 0.4)), edge)
  ink = santaLayer(ink, vec3(cream), capsule(vec2(abs(faceQ.x), faceQ.y), vec2(2.6, 53.8), vec2(6, 54.1), 0.85), edge)
  ink = santaLayer(ink, vec3(vec3(0.94, 0.55, 0.49)), oval(faceQ, vec2(0, 47.7), vec2(3, 2.4)), edge)
  ink = santaLayer(ink, vec3(vec3(1, 0.84, 0.73)), oval(faceQ, vec2(-0.75, 48.5), vec2(0.9, 0.65)), edge)
  // Samtmütze mit geknicktem Zipfel; Bommel folgt der winkenden Hand verzögert.
  const hat = min(b.y - 55, (69 - b.y) * 0.86 - abs(b.x + (b.y - 55) * 0.4))
  const droop = capsule(b, vec2(-5, 65), vec2(7, 63), 3.2)
  ink = santaLayer(ink, vec3(mix(santaShade, santaRed, smoothstep(-12, 3, b.x))), max(hat, droop), edge)
  ink = santaLayer(ink, vec3(cream), oval(b, vec2(0, 56.3), vec2(12, 3)), edge)
  const pom = vec2(9 + wave * 1.7 * sin(time * 2.9 - 0.7), 62 + wave * 1.2 * cos(time * 2.9 - 0.7))
  ink = santaLayer(ink, vec3(cream), oval(b, pom, vec2(4.1, 4.4)), edge)
  // Ein kleines Päckchen bleibt rund zehn Sekunden und verschwindet weich.
  const parcel = vec2(q - vec2(23, 5.2))
  const box = min(5.2 - abs(parcel.x), 4.5 - abs(parcel.y))
  const ribbon = min(box, max(0.8 - abs(parcel.x), 0.65 - abs(parcel.y - 1.6)))
  let giftInk = vec4(0)
  giftInk = santaLayer(giftInk, vec3(mix(santaShade, santaRed, smoothstep(-5, 3, parcel.x))), box, edge)
  giftInk = santaLayer(giftInk, vec3(lanternGold), ribbon, edge)
  giftInk = santaLayer(giftInk, vec3(lanternGold), max(oval(parcel, vec2(-1.9, 5), vec2(2, 1.1)), oval(parcel, vec2(1.9, 5), vec2(2, 1.1))), edge)
  giftInk = vec4(giftInk * gift)
  return vec4(giftInk.rgb + ink.rgb * (1 - giftInk.a), giftInk.a + ink.a * (1 - giftInk.a))
}
const santaDraw = shapes(
  { count: 6, cover: 0.006, into: visitors },
  vertex => {
    const home = santaHome()
    const q = vec2(CORNERS.at(vertex) * vec2(38, 40) + vec2(0, 34))
    const state = santaState.at(vec2(0))
    const scale = santaScale()
    const world = vec2(home + q * scale)
    return { at: vec2(world / size * 2 - 1), a: vec4(q, scale, 0), b: state, hide: still > 0 }
  },
  spot => santaInk(vec2(spot.a.xy), spot.a.z / spot.px, spot.b.x, spot.b.y, spot.b.z, spot.b.w),
)

const sparks = picture(p => {
  if (still > 0) return vec4(0)
  const q = p.point
  // Ein gedrehtes, gejittertes Sternraster, plus ein einziges feines Staubraster.
  const turned = vec2(q.x * 0.8 + q.y * 0.6, q.y * 0.8 - q.x * 0.6)
  const cell = floor(vec2(turned / 18))
  const h = cellMix(cell.x, cell.y)
  const center = vec2((cell + 0.5) * 18 + (vec2(share(h, 0), share(h, 10)) - 0.5) * 9)
  const world = vec2(center.x * 0.8 - center.y * 0.6, center.y * 0.8 + center.x * 0.6)
  const wake = trail.sample(vec2(world / size))
  const field = wake.r
  const life = smoothstep(0.025, 0.45, field)
  const reach = 1 + 2 * share(h, 20) * smoothstep(0.4, 0.95, field)
  const flash = 0.75 + 0.25 * sin(time * 16 + share(h, 10) * 6.283)
  let alpha = nick(vec2(turned - center), reach, p.px) * life * flash * min(1, wake.b / max(field, 0.001))
  const tint = share(h, 20)
  let color = mix(oldGold, gold, share(h, 10))
  color = mix(color, champagne, step(0.95, tint))
  color = mix(color, berry, 1 - step(0.015, tint))

  const drift = vec2(q.x, q.y + 7 * time)
  const dc = floor(vec2(drift / 9))
  const dh = cellMix(dc.x, dc.y)
  const dotAt = vec2((dc + 0.5) * 9 + (vec2(share(dh, 0), share(dh, 10)) - 0.5) * 5)
  const grains = trail.sample(p.uv)
  const dust = grains.g
  const grain = clamp(0.5 + (0.32 - length(vec2(drift - dotAt))) / p.px, 0, 1) *
    smoothstep(0.025, 0.3, dust) * 0.38 * step(0.65, share(dh, 20)) * min(1, grains.a / max(dust, 0.001))
  color = mix(color, gold, grain / max(alpha + grain, 0.001))
  alpha = max(alpha, grain)

  // Ein einmaliger Kranz mit exakt sieben Nicks je Druck; keine Schleife pro Stern.
  for (const finger of pointers) {
    const age = finger.age
    const rel = vec2(q - finger.at)
    // Nur innerhalb des kleinen, gerade aktiven Kranzes rechnen.
    if (finger.down > 0 && age < 1.3 && abs(rel.x) < 23 && abs(rel.y) < 23) {
      const alive = (1 - smoothstep(0.15, 1.3, age)) * smoothstep(0, 0.05, age)
      const radius = 6 + 13 * smoothstep(0, 0.35, age)
      // Nächste von sieben Richtungen über drei Halbebenen, ohne atan/sin/cos.
      const y = abs(rel.y)
      const first = step(0, y * 0.900969 - rel.x * 0.433884)
      const second = step(0, y * 0.222521 - rel.x * 0.974928)
      const third = step(0, -y * 0.62349 - rel.x * 0.781831)
      const xdir = 1 - 0.37651 * first - 0.846011 * second - 0.678448 * third
      const ydir = (0.781831 * first + 0.193097 * second - 0.541044 * third) * (2 * step(0, rel.y) - 1)
      const offset = vec2(rel - vec2(xdir, ydir) * radius)
      const ring = nick(offset, 2.4, p.px) * alive * (1 - 0.65 * finger.over)
      color = mix(color, gold, ring / max(alpha + ring, 0.001))
      alpha = max(alpha, ring)
    }
  }
  alpha = min(alpha * hushAt(q.x), 1)
  // picture() liegt ÜBER dem SVG und verlangt vorgemultipliziertes RGBA.
  const guestsHere = visitors.sample(p.uv)
  return vec4(color * alpha + guestsHere.rgb * (1 - alpha), alpha + guestsHere.a * (1 - alpha))
})

export default shader({ fps: 30, passes: [trail, guests, santaState, visitors, owlDraw, deerDraw, santaDraw, sparks] })
