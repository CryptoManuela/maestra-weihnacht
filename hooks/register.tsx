import type { EngineInterface, Register, ThemeSetArgs, ThemeSound } from 'claude-code'

import { makeColors } from './make-colors.js'
import { WEIHNACHT_SCENE } from './scene'
import { MAGNIFIC_SCENE } from './scene-magnific'

// Weihnachtsnacht: tiefes Mitternachtsblau, Akzent Berry, Grün und Gold.
const { theme, problems } = makeColors({
  label: 'Maestra Weihnacht',
  roles: { accent: '#b3245f', danger: '#c0392b', success: '#2f7a52', warning: '#c9932e', pro: '#7a4fa0' },
  only: 'dark',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#141629',
        'surface-1': '#1b1d33',
        'surface-2': '#22233b',
        'surface-3': '#272841',
        'text-primary': '#f3ece4',
        'text-secondary': '#d3c8c4',
        'text-muted': '#ada2a6',
      },
    },
  },
})

// Variante B: Weihnachten nur in Chats, in denen /weihnacht getippt wurde. Wahl je Chat im Store.
// Zwei Fassungen: gezeichnet (eigene Szene) und magnific (Magnific-Vektorbild).
type Fassung = 'gezeichnet' | 'magnific'
const CHAT_PREFIX = 'chat:'
const CHATS_KEPT = 200
const SCENES: Record<Fassung, { scene: string; source: string; alt: string }> = {
  gezeichnet: {
    scene: 'weihnacht',
    source: WEIHNACHT_SCENE,
    alt: 'Weihnachtsnacht: Girlande mit Lichtern, Christbaumkugeln, brennende Kerzen, ein geschmückter Baum und Schneefall',
  },
  magnific: {
    scene: 'weihnacht-magnific',
    source: MAGNIFIC_SCENE,
    alt: 'Weihnachtsnacht nach einem Magnific-Bild: Kugeln, Lichterkette, Kerzen, Haus und Tannenbaum im Schnee',
  },
}

const look = (f: Fassung): ThemeSetArgs => ({
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: SCENES[f].scene, glass: { blur: 14, tint: '#141629', opacity: 0.5 } },
})

const asFassung = (v: unknown): Fassung => (v === 'magnific' ? 'magnific' : 'gezeichnet')

async function orNothing(ask: () => Promise<string | undefined>): Promise<string | undefined> {
  try {
    return await ask()
  } catch {
    return undefined
  }
}

// Schlüssel je Chat: die Zeilen-ID der Desktop-App (überlebt /clear und Archiv), sonst die Session-ID.
async function chatKey($: EngineInterface): Promise<string | undefined> {
  const id =
    (await orNothing(() => $.env.get('CLAUDE_CODE_HOST_SESSION_ID'))) || (await orNothing(() => $.session.id()))
  return id === undefined || id === '' ? undefined : `${CHAT_PREFIX}${id}`
}

// Hält nur die letzten Chats im Store.
async function trim($: EngineInterface) {
  const keys = (await $.store.keys()).filter(k => k.startsWith(CHAT_PREFIX))
  for (const old of keys.slice(0, Math.max(0, keys.length - CHATS_KEPT))) {
    await $.store.delete(old)
  }
}

// Leise Glöckchen, selten, dazu ein Hauch Kaminknistern.
const SOUND: ThemeSound = {
  ambience: {
    layers: [
      { wave: 'bell', notes: ['G6', 'B6', 'D7', 'E7', 'A6'], scatter: 0.08, gain: 0.12, release: 2.5 },
      { wave: 'crackle', drone: true, gain: 0.05, filter: { type: 'lowpass', hz: 1800 } },
    ],
    reverb: 0.4,
  },
  cues: {
    send: { layers: [{ wave: 'bell', notes: ['E6'], gain: 0.18, release: 1.2 }] },
    done: { layers: [{ wave: 'bell', notes: ['G5', 'B5', 'D6'], step: 0.12, gain: 0.22, release: 1.8 }], reverb: 0.4 },
    ask: { layers: [{ wave: 'bell', notes: ['D6', 'A5'], step: 0.15, gain: 0.2, release: 1.4 }] },
    error: { layers: [{ wave: 'triangle', notes: ['A4', 'F4'], step: 0.18, gain: 0.15, release: 0.6 }] },
  },
}

// Setzt den Look samt Klang; ältere App ohne Klang bekommt den Look allein.
async function apply($: EngineInterface, f: Fassung) {
  try {
    return await $.theme.set({ ...look(f), sound: SOUND })
  } catch (error) {
    $.ui.log(`maestra-weihnacht: ohne Klang gesetzt (${String(error)})`)
    return await $.theme.set(look(f))
  }
}

// Ein Feuerwerk aus theme-examples räumt am Ende den Hintergrund leer. Danach die Weihnachtsnacht wieder setzen.
const NACH_FEUERWERK_MS = 11000
const MERGED = /\bmerged\b/i

async function nachsetzen($: EngineInterface) {
  const key = await chatKey($)
  const gewaehlt = key === undefined ? undefined : await $.store.get(key)
  if (gewaehlt !== undefined && gewaehlt !== null) {
    await apply($, asFassung(gewaehlt))
  }
}

function spaeterNachsetzen($: EngineInterface) {
  $.clock.after(NACH_FEUERWERK_MS, () => {
    nachsetzen($).catch(error => $.ui.log(`maestra-weihnacht: nachsetzen fehlgeschlagen (${String(error)})`))
  })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    await $.command.register({
      name: 'weihnacht',
      description: 'Weihnachts-Theme für diesen Chat: /weihnacht, /weihnacht magnific, /weihnacht gezeichnet, /weihnacht aus',
    })

    // Nur Chats, die Weihnachten gewählt haben, bekommen es wieder.
    const key = await chatKey($)
    const gewaehlt = key === undefined ? undefined : await $.store.get(key)
    if (gewaehlt !== undefined && gewaehlt !== null) {
      const set = await apply($, asFassung(gewaehlt))
      if (!set.isDrawn) {
        $.ui.status(set.reason)
      }
    }

    return next(e)
  })

  on('command.run', { command: 'weihnacht' }, async ($, e) => {
    const wunsch = e.args.trim().toLowerCase()
    const key = await chatKey($)

    if (wunsch === 'aus') {
      if (key !== undefined) {
        await $.store.delete(key)
      }
      await $.theme.clear()
      return { text: 'Weihnachts-Theme in diesem Chat aus. Andere Chats behalten ihr Theme.' }
    }
    if (wunsch !== '' && wunsch !== 'gezeichnet' && wunsch !== 'magnific') {
      return { text: 'So geht es: /weihnacht, /weihnacht gezeichnet, /weihnacht magnific oder /weihnacht aus.' }
    }

    const alt = key === undefined ? undefined : await $.store.get(key)
    const fassung: Fassung = wunsch === '' ? asFassung(alt) : wunsch
    if (key !== undefined) {
      await $.store.set(key, fassung)
      await trim($)
    }
    await apply($, fassung)
    return { text: `Weihnachts-Theme (${fassung}) für diesen Chat gesetzt. Es erscheint mit deiner nächsten Nachricht.` }
  })

  // Nach /fireworks: warten, bis die Show vorbei ist, dann nachsetzen.
  on('command.run', { command: 'fireworks' }, async ($, e, next) => {
    const answer = await next(e)
    if (e.args.trim() === '') {
      spaeterNachsetzen($)
    }
    return answer
  })

  // Das automatische Feuerwerk geht los, wenn Claude „merged“ schreibt.
  on('session.append', { door: 'response' }, async ($, e, next) => {
    const answer = await next(e)
    const said = e.message.content.some(
      block => block.type === 'text' && typeof block.text === 'string' && MERGED.test(block.text),
    )
    if (said) {
      spaeterNachsetzen($)
    }
    return answer
  })

  // Rückfall: Mit jeder Nachricht steht die gewählte Weihnachtsnacht wieder da.
  on('prompt.submit', async ($, e, next) => {
    if (e.command === undefined) {
      await nachsetzen($).catch(error => $.ui.log(`maestra-weihnacht: nachsetzen fehlgeschlagen (${String(error)})`))
    }
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const hit = Object.values(SCENES).find(x => x.scene === e.props.scene)
    if (hit === undefined) {
      return next(e)
    }

    const { Svg, Shader } = $.ui.resolve(e)

    const still = <Svg source={hit.source} alt={hit.alt} />
    if (Shader === undefined) return still
    return <Shader module="./sterne.ts">{still}</Shader>
  })
}
