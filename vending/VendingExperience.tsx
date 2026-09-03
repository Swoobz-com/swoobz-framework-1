/**
 * AUTOMAT — Experience (React UI/skin). Zero props; the harness is the mount.
 *
 * Layout family: Swoobz Originals gutter-card system (dark room, machine as
 * the hero, ~320px control column). Look derived from Tim's reference set
 * (`input/vending/`): porcelain gacha cabinet + cyan neon; packs slate-teal
 * with a gold hex emblem; GOLD packs gold-wrapped (outcome class).
 *
 * Accent economy (rule of three): cyan = player/interactive, gold = value,
 * neutral slate for everything else. No red needed (a dud pays 0; it is not
 * "danger", just an empty wrap).
 *
 * RG-C5: the settled panel is byte-identical in structure regardless of the
 * total (only the numbers differ); win/loss CTA treatment is symmetric; no
 * auto-repeat (every vend is an explicit press). No em-dashes in copy.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SHELF_LETTERS, SLOT_COLUMNS, slotCode, VendingMachineCanvas } from './VendingMachineCanvas'
import {
  playBuildTick,
  playDudSettle,
  playGoldPack,
  playLossClose,
  playRipOpen,
  playStandardSettle,
} from './vendingAudio'
import { derivePackRoll, TIER_DISPLAY_LABEL, useVendingController, VEND_STEP_MS } from './vendingProvider'
import type { PackResult, VendingOutcome } from './vendingProvider'
import {
  formatMultiplier,
  formatUsdc,
  GOLD_ONE_IN_BY_TIER,
  MAX_PACKS,
  MIN_PACKS,
  ONE_X_BPS,
  PACK_MAX_MULTIPLIER_BPS_BY_TIER,
  settlePackPayout,
  TIER_ORDER,
} from './vendingMath'
import type { VendingTierId } from './vendingMath'

// ── Skin tokens ─────────────────────────────────────────────────────────────
const T = {
  room: '#07090d',
  // Machine-plaque material (the cabinet's dark marquee islands): every panel
  // and key shares it so the UI reads as part of the machine, not a web page.
  plaque: '#14171d',
  ink: 'rgba(13, 15, 21, 0.95)',
  keyFace: '#232830',
  card: 'rgba(16, 20, 27, 0.86)',
  cardEdge: 'rgba(122, 134, 152, 0.22)',
  text: '#e8ecf1',
  dim: '#9aa3b2',
  // WCAG-safe dim: small always-on labels over the dark rail backplates. T.dim
  // measures 4.38-4.63:1 there (straddles AA 4.5) and T.faint fails outright —
  // use dimLift for any <=13px label that must stay readable (a11y QA 2026-07-22).
  dimLift: '#b7c1d0',
  faint: '#5c6675',
  cyan: '#00F0FF',
  cyanDim: 'rgba(0, 240, 255, 0.14)',
  gold: '#f0b542',
  goldDim: 'rgba(240, 181, 66, 0.14)',
  mono: '"Geist Mono", ui-monospace, monospace',
  sans: '"Geist", system-ui, sans-serif',
  // ── INK HARDWARE (SPEC-INKHW-0901 B, Tim's ruling: option-2) ──────────────
  // The console is now the SAME FACTORY as the cabinet: cream enamel plate,
  // ink line, mechanical keys, and every money digit an amber LED in a dark
  // recessed well. Cream is CONSTANT across the three machines — the reactive
  // channel is the LED seam / ring / room glow only, so the skeleton stays
  // pixel-fixed when the turntable turns (product-reactive law 1).
  cream: '#EAE3D0', // enamel face (sampled from the cabinet's cream body)
  creamHi: '#F6F1E2', // top bevel highlight
  creamLo: '#CFC5A9', // bottom bevel / key underside
  creamDeep: '#B9AE92', // screw slot + deep edge
  inkLine: '#17191c', // the 2px ink border, the machine's own line weight
  inkText: '#1a1d21', // labels on cream — 13.20:1
  inkSoft: '#4a4f57', // secondary text on cream — 6.44:1
  well: '#0E1116', // recessed LED well
  amber: '#FFB63A', // LED digits — 10.81:1 on the well
  amberGlow: 'rgba(255, 182, 58, 0.40)',
} as const

/** Price ladder: the dropdown presets; − / + walk this list. */
const PRICE_LADDER: readonly bigint[] = [
  100_000n,
  250_000n,
  500_000n,
  1_000_000n,
  2_000_000n,
  5_000_000n,
  10_000_000n,
]

/** R18 · TYPED PRICE (Tim: "zou je ook kunnen toevoegen dat mensen een pack
 *  price kunnen intypen?"). The ladder's two ends are also the TYPED bounds.
 *
 *  The floor is free: the provider already clamps to MIN_WAGER (0.10), which is
 *  the ladder's first rung, so the UI and the money agree without being told.
 *
 *  THE CEILING IS THE PROVIDER'S, AND ONLY THE PROVIDER'S. R20 (Tim: "remove
 *  the cap price"): r18 capped the typed value at the ladder's top rung
 *  (10.00) because the totals row was laid out on a constant worst case
 *  ("200000.00", 9 characters) and a typed 1000.00 painted MAX WIN
 *  "20000000.00" 21.6px over the well's rim at 1024x600. That cap is gone.
 *  wagerReducer's clamp (MIN_WAGER .. balance) is the one bound left, the
 *  money files are untouched, and the wells stop PROMISING a width: every
 *  money readout on the console is a MoneyLed, which measures its string
 *  against the well it sits in and steps the type down to the largest size
 *  that fits (floor 11px, the census floor); where even 11px cannot hold the
 *  string it falls back to the compact money form ("20.0M"). See MoneyLed. */
const PRICE_TYPED_MIN = PRICE_LADDER[0]
/** USDC is 6-decimal; a cent is 10_000 lamports. */
const USDC_CENT_LAMPORTS = 10_000n

/** Parse a typed price into lamports, or null if it says nothing.
 *
 *  Accepts "1", "1.5", "2,50", "0.25", " 3.00 " and a leading "$"/"USDC" is NOT
 *  accepted — the label above the box already says USDC and a parser that
 *  guesses is a parser that mis-guesses. The comma IS accepted because half the
 *  world types it as the decimal mark and the box only ever holds one number.
 *  Rounds DOWN to the cent (the display has two decimals; committing a value
 *  the readout cannot show is how a control starts lying), then clamps to the
 *  ladder's two ends. */
function parseTypedPrice(raw: string): bigint | null {
  const t = raw.trim().replace(',', '.')
  if (t === '' || !/^\d*\.?\d*$/.test(t) || !/\d/.test(t)) return null
  const [whole, frac = ''] = t.split('.')
  // Six decimals of USDC, built as an integer so no float ever touches money.
  const micros = `${whole || '0'}${(frac + '000000').slice(0, 6)}`
  let v: bigint
  try {
    v = BigInt(micros)
  } catch {
    return null
  }
  v = (v / USDC_CENT_LAMPORTS) * USDC_CENT_LAMPORTS
  if (v < PRICE_TYPED_MIN) v = PRICE_TYPED_MIN
  return v
}

/** The value readouts between the − / + keys are MONEY, so they are LED wells,
 *  not keys: amber Geist Mono on the recessed dark face (SPEC-INKHW B). */
const selectStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 44,
  fontFamily: '"Geist Mono", ui-monospace, monospace',
  fontWeight: 700,
  fontSize: 15,
  letterSpacing: '0.06em',
  textAlign: 'center',
  // NB the well material is NOT set here: it lives in the .vend-select rule
  // together with the chevron and the pressed state. An inline `background`
  // shorthand outranks any class rule, so declaring it here silently erased
  // the drawn chevron (R3 — caught on the render, not in review).
  color: T.amber,
  textShadow: `0 0 7px ${T.amberGlow}`,
  border: '1.5px solid var(--sk-line)',
  borderRadius: 8,
  boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.75), inset 0 -1px 0 rgba(255,255,255,0.05), 0 0 0 1px var(--sk-deep)',
  padding: '0 10px',
  cursor: 'pointer',
  touchAction: 'manipulation',
  // The native option popup follows the page's color-scheme; without this it
  // renders a white list whose options inherit light text = white on white.
  colorScheme: 'dark',
}

/** Options render in the browser's native popup, outside our DOM skin — give
 *  them the machine-plaque material explicitly so the list reads as the game. */
const selectOptionStyle: React.CSSProperties = {
  background: T.well,
  color: T.amber,
  fontFamily: T.mono,
  fontWeight: 600,
}

/** Per-machine rooms (Tim: elke difficulty zijn eigen achtergrond + gloed-
 *  markering — groen voor easy, ember-rood voor hard). The room crossfades
 *  WITH the turntable; the glow is the instant difficulty read. Provenance in
 *  used-assets/room-templates/MANIFEST.md. */
/** F9 — ONE backdrop geometry for all three rooms. The tester read the three
 *  machines as three different spaces (side borders on TIDE and STORM, a
 *  full-bleed OBSIDIAN, a floor line that jumped on rotate), so the sizing mode
 *  and the anchor are module consts applied to every room from one place: a
 *  future room cannot be added with its own framing. `center bottom` is the
 *  anchor that pins the floor line while the viewport height changes.
 *  NOTE: the three source PNGs are all 1376x768 and already render identically
 *  under these rules — the remaining difference is BAKED INTO THE ART (TIDE
 *  carries a lit cream wall at both frame edges, OBSIDIAN runs dark to the
 *  edge). That is an art-regeneration item, out of scope for this round. */
const ROOM_SIZE = 'cover'
const ROOM_ANCHOR = 'center bottom'

/** The scrim's falloff (ROUND-2 D2). Module consts, pure ambient, never keyed
 *  to a value: the room holds its niche-centre brightness out to SCRIM_FLAT of
 *  the radius and then loses SCRIM_EDGE_ADD of light by the plate edge, so
 *  painted furniture far from the machine (the canteen clock, the MENU board,
 *  the hatch) stops competing with the console without the niche changing.
 *  The radii are measured in NICHE widths, not plate widths — the plate is
 *  2.00x the viewport on a 1440x900 desk, so a plate-relative radius puts the
 *  whole visible frame inside the flat zone and does nothing at all (measured:
 *  the clock sits at 34% of a 0.72-plate-width radius). */
const SCRIM_FALLOFF_X = 1.05 // x niche width
const SCRIM_FALLOFF_Y = 1.0 // x niche height
const SCRIM_FLAT = 0.42
const SCRIM_EDGE_ADD = 0.26

/** R4 · how far the room plate is grown PAST the viewport by the min-cover
 *  rule, so sub-pixel rounding on the plate's own edge can never paint a
 *  one-pixel seam at a screen edge. Module const, purely geometric. */
const ROOM_COVER_BLEED = 2

/** The letterbox feather (R2): the outer band of the plate bleeds into the
 *  room colour on all four sides so the frame ENDS instead of being CUT during
 *  the zoomed-out beats. It is declared HERE, as one number, because the
 *  min-cover rule has to know about it: a plate that covers the viewport to
 *  the pixel puts its own feather ON SCREEN, which is how the first cut of the
 *  R4 cover fix traded a hard black seam for a soft black rim (measured: the
 *  right 52px of an 852x393 fold sampled rgb(7,9,13) — T.room exactly). The
 *  cover therefore sizes the plate so its INNER (100 - 2*feather)% covers the
 *  screen, and the feathered band stays off it. */
const ROOM_FEATHER_PCT = 4
const ROOM_FEATHER = ROOM_FEATHER_PCT / 100

/** SPEC-OPENING-0901 / SPEC-INKHW-0901 A — THE CANTEEN. One room skeleton for
 *  all three tiers (t12 replaces t7/t8/t9, which stay on disk unwired); the
 *  per-tier channel is only glow / LED / spill, so the space never changes when
 *  the turntable turns. Wide plate on desktop + landscape, portrait plate on
 *  the portrait query — the SAME query the layout uses, so plate and layout can
 *  never disagree.
 *
 *  `alcove` is the niche rect as a FRACTION of the plate, MEASURED by
 *  pixel-sampling the ink lines on the real PNGs (`_orch-alcove-measure.mjs`:
 *  darkest vertical lines on a mid-height scanline = the inner back-wall edges,
 *  darkest horizontal lines on a mid-width column = the frame top and the
 *  floor/baseboard line). The spec's own estimate is NOT used.
 *  `fill` = the share of the niche height the cabinet BODY takes: below 1 the
 *  lit soffit stays visible above the machine, which is what makes the cabinet
 *  read as STANDING IN the niche instead of pasted over it. */
const ROOM_PLATE = {
  wide: {
    src: '/room-templates/t12-ink-canteen-wide.png',
    aspect: 2752 / 1536,
    // R3 RE-MEASURE (2026-09-02): the wide plate was regenerated CLOCK-FREE
    // (same composition) that morning, so the four ink lines were sampled
    // again on the new PNG with `_orch-r3-alcove.mjs` (a per-pixel luminance
    // profile, not the top-8 minima list — the alcove's frame draws TWO
    // horizontal lines near the top and the coarse probe can return either).
    // Line centres on t12-ink-canteen-wide.png 2752x1536:
    //   left  x=885  -> .3216 (lum 36)   was .3201
    //   right x=1657 -> .6021 (lum 36)   was .5999
    //   top   y=391  -> .2546 (lum 77, the OUTER frame line; the inner soffit
    //                  line sits at y=418 / .2721 and is NOT the alcove mouth)
    //   floor y=1112 -> .7240 (lum 41)   was .7214
    // All four moved by <=.0026 of the plate (4-7px) — regeneration noise, not
    // a new composition, which is why the framing is visually unchanged.
    alcove: { left: 0.3216, right: 0.6021, top: 0.2546, floor: 0.724 },
    fill: 0.94,
  },
  portrait: {
    src: '/room-templates/t12-ink-canteen-portrait.png',
    aspect: 1536 / 2752,
    alcove: { left: 0.2441, right: 0.7969, top: 0.2769, floor: 0.6973 },
    fill: 0.95,
  },
} as const

/** The cabinet BODY inside the logical 520x760 machine canvas, as fractions of
 *  it — mirrored from VendingMachineCanvas' `BODY = {x:42,y:18,w:436,h:700}`.
 *  That file OWNS the geometry; this only reads it, because the room has to be
 *  framed against the painted cabinet, not against the canvas box (whose
 *  margins are empty). Machine geometry is never touched to fit the room. */
const MACHINE_BODY = { left: 42 / 520, top: 18 / 760, width: 436 / 520, height: 700 / 760 } as const

// ── The opening (SPEC-OPENING-0901) ─────────────────────────────────────────
// Every timing here is a MODULE CONST (RG-C5): pure ambient, never keyed to
// tier, outcome, balance, streak or session. The whole sequence runs on ONE
// camera over ONE canvas source, so the machine cannot pop: at the last frame
// the camera is the identity transform, which IS the normal game layout.
const OPEN_FADE_MS = 500
const OPEN_LIGHT_END_MS = 1700
const OPEN_DOLLY_MS = 1200
const OPEN_TOTAL_MS = OPEN_LIGHT_END_MS + OPEN_DOLLY_MS
/** The dashboard + money strip fade in over the LAST slice of the dolly. */
const OPEN_UI_FADE_MS = 400
/** R15 · F5. How long the stage takes to give its hero offset back, inside the
 *  OPEN_UI_FADE_MS window the console's wipe runs in. It is deliberately SHORT
 *  of the wipe: the opening's clock advances by at most OPEN_MAX_FRAME_MS per
 *  frame, so a slide that finished exactly with the wipe could have its last
 *  step painted on the same frame that hands over to the rest layout — and the
 *  no-pop gate would (correctly) read that step as a hand-over delta. The tail
 *  is longer than one clamped frame, so at least one opening frame is painted
 *  with the pair already home and the hand-over is a true zero. It also reads
 *  better: the machine settles, THEN the console finishes arriving. */
const OPEN_SLIDE_MS = 340
/** R14 · B3. How far OUTSIDE its border box the console's opening wipe is cut,
 *  so the clip never touches the plate's own bevel shadow and the hand-over
 *  frame (where the clip-path stops existing) renders zero changed pixels. */
const CONSOLE_WIPE_BLEED_PX = 40
/** Darkness of the room while the light is still off. */
const OPEN_SCRIM_MAX = 0.62
/** The TL striking. Every number below is the number the code actually runs —
 *  the previous comment quoted a ".62 -> .18" pair that was not in the array
 *  (documentation drift, caught by the RG-C5/a11y audit 2026-09-02).
 *
 *  The a11y flicker law this curve has to hold, restated as arithmetic:
 *    · no SEGMENT delta above OPEN_TL_MAX_STEP (.45) — the previous curve ran
 *      +.71 / -.44 / +.57 and broke its own spec on the first segment;
 *    · brightness REVERSALS at least OPEN_TL_MIN_REVERSAL_MS (300ms) apart, so
 *      no one-second window can hold more than two;
 *    · only two reversals in the whole strike (peak at 800, trough at 1100).
 *
 *  Stops (t ms -> value) and the deltas they produce:
 *      0    0.00
 *    500    0.00   (hold: beat 0 is the black fade)
 *    800    0.40   +.40   <- reversal 1 (up -> down) at t=800
 *   1100    0.15   -.25   <- reversal 2 (down -> up) at t=1100, 300ms later
 *   1400    0.55   +.40
 *   1550    0.85   +.30
 *   1700    1.00   +.15
 *  Largest segment delta .40, largest slope .40/300ms = .00133 per ms, so a
 *  50ms frame can only move .067. Soft ramps between the stops, never a hard
 *  on/off. */
const OPEN_TL_CURVE: readonly { t: number; v: number }[] = [
  { t: 0, v: 0 },
  { t: OPEN_FADE_MS, v: 0 },
  { t: 800, v: 0.4 },
  { t: 1100, v: 0.15 },
  { t: 1400, v: 0.55 },
  { t: 1550, v: 0.85 },
  { t: OPEN_LIGHT_END_MS, v: 1 },
]
/** The authored per-segment amplitude ceiling (a11y flicker law). Also the
 *  RUNTIME clamp: `sampleCurve` is a wall-clock sampler, so on a stalled frame
 *  it would happily hand the compositor a step far larger than any segment the
 *  curve authorises. Measured on portrait during the audit: a 458ms rAF gap in
 *  the flicker beat, which under the old curve rendered as one .71 jump — a
 *  hard on/off, exactly what the law forbids. */
const OPEN_TL_MAX_STEP = 0.45
/** Reversal spacing the curve is authored against (see the table above). */
const OPEN_TL_MIN_REVERSAL_MS = 300
/** LOAD-TIME CHECK, the same idiom vendingMath uses on the tier tables: the
 *  flicker law is arithmetic, so it is asserted rather than commented. The
 *  previous curve shipped violating the very limit its own comment claimed,
 *  and no gate could see it because nothing compared the two. Now the curve
 *  cannot be edited into an epilepsy hazard without failing at import. */
;((): void => {
  let lastDir = 0
  let lastReversalAt = -Infinity
  for (let i = 1; i < OPEN_TL_CURVE.length; i++) {
    const a = OPEN_TL_CURVE[i - 1]!
    const b = OPEN_TL_CURVE[i]!
    const d = b.v - a.v
    if (Math.abs(d) > OPEN_TL_MAX_STEP + 1e-9) {
      throw new Error(
        `OPEN_TL_CURVE: segment ${a.t}->${b.t}ms moves ${d.toFixed(2)}, over the ${OPEN_TL_MAX_STEP} flicker ceiling`,
      )
    }
    const dir = Math.sign(d)
    if (dir !== 0 && lastDir !== 0 && dir !== lastDir) {
      if (a.t - lastReversalAt < OPEN_TL_MIN_REVERSAL_MS) {
        throw new Error(
          `OPEN_TL_CURVE: brightness reversals at ${lastReversalAt}ms and ${a.t}ms are under ${OPEN_TL_MIN_REVERSAL_MS}ms apart`,
        )
      }
      lastReversalAt = a.t
    }
    if (dir !== 0) lastDir = dir
  }
})()
/** The virtual-clock cap. A frame longer than this advances the opening's own
 *  clock by only this much, so a stall STRETCHES the sequence instead of
 *  skipping through it: the player sees every beat, just slightly later, and
 *  no single painted frame can exceed the authored step. 50ms is the same
 *  budget the perf gate holds the opening to. */
const OPEN_MAX_FRAME_MS = 50
/** Both room plates are decoded BEFORE the clock starts (the beat-0 black is
 *  already covering the screen), so the first dolly frame is never the frame
 *  that also has to rasterise a 5MB PNG. Bounded: if decoding is slow or the
 *  browser has no `decode()`, the opening starts anyway after this long. */
const OPEN_PLATE_DECODE_MAX_MS = 1200
/** ── R4 · COLD-LOAD JANK (autisk blind re-verify) ────────────────────────────
 *  The round-3 gate decoded the two ROOM PLATES and nothing else, and the
 *  measured stalls were never the plates. Profiled cold on the preview build
 *  (`_orch-r4-cold.mjs`, 393x852, cache cleared): every byte was on disk by
 *  344ms, yet rAF gaps of 375ms at t=687 and 750ms at t=1500 still landed
 *  mid-opening. They are DECODE stalls, and they belong to the cabinet, not
 *  the room: VendingMachineCanvas mounts three machines, each of which builds
 *  its own Image for three murals (1.4-1.9MB), three per-tier pack cuts (up to
 *  4.1MB), the gold pack and the logo — and it hot-swaps a mural into its
 *  baked skin on the very frame its `onload` fires, which is a synchronous
 *  main-thread decode of a multi-megabyte PNG in the middle of the flicker.
 *
 *  So the gate now covers the WHOLE cold set. Two independent mechanisms,
 *  because they fail differently:
 *    · module scope kicks the fetch AND `decode()` off at script-eval time,
 *      before a single component mounts, so the decode is already in flight
 *      (off the main thread) when the canvas's own Image reaches onload;
 *    · the opening clock then WAITS on that same promise behind the beat-0
 *      black, bounded, so anything still decoding does it against a black
 *      screen rather than against the dolly.
 *
 *  NB this list DUPLICATES paths owned by VendingMachineCanvas (TIER_SKINS /
 *  PACK_STD_SRC). That file owns the geometry and the art; this is a preload
 *  hint and nothing reads back from it, so a drifted path degrades to "not
 *  preloaded", never to a wrong render. */
const OPEN_PRELOAD_SRCS: readonly string[] = [
  '/skin/mural.png',
  '/skin/mural-storm.png',
  '/skin/mural-obsidian.png',
  '/skin/pack-standard-cut.png',
  '/skin/pack-storm-cut.png',
  '/skin/pack-obsidian-cut.png',
  '/skin/pack-gold-cut.png',
  '/skin/swoobz-logo.svg',
]
/** Fire-and-forget decode of one source. Never rejects: a missing asset must
 *  degrade to "the opening starts anyway", never to a hung screen. */
function decodeSrc(src: string): Promise<unknown> {
  if (typeof Image === 'undefined') return Promise.resolve()
  const img = new Image()
  img.src = src
  return typeof img.decode === 'function' ? img.decode().catch(() => undefined) : Promise.resolve()
}
/** Started at MODULE EVAL — the earliest point this file can act, and earlier
 *  than any component's effect (React runs child effects before parent ones,
 *  so a parent hook could never beat the canvas to it). */
const OPEN_PRELOAD: Promise<unknown> =
  typeof window === 'undefined'
    ? Promise.resolve()
    : Promise.all(
        [ROOM_PLATE.wide.src, ROOM_PLATE.portrait.src, ...OPEN_PRELOAD_SRCS].map(decodeSrc),
      )
/** The whole cold set is bigger than the two plates, so the bound is bigger
 *  too — but it is still a BOUND: past this the opening starts regardless. */
const OPEN_ASSET_DECODE_MAX_MS = 2000
/** The skip affordance fades in here and stays for the rest of the opening
 *  (jesse: "the opening never says you can skip it" — clicking always did).
 *
 *  R4: this is now measured on REAL time from mount, not on the opening's
 *  virtual clock. The clock does not start until the decode gate clears, so on
 *  a cold load the hint was arriving at 1939ms — the player sat in front of a
 *  black screen for two seconds with nothing telling them they could leave it.
 *  The hint is the one thing in the sequence that must not wait for the
 *  sequence. Both timings stay module consts (RG-C5). */
const OPEN_HINT_IN_MS = 400
const OPEN_HINT_FADE_MS = 300
/** The cabinet's own neon: dim while the room is dark, cyan marquee alive from
 *  1450ms, LEDs full at 1700ms (the spec's two beats, as a saturation ramp on
 *  the stage — the canvas keeps drawing exactly what it always draws). */
const OPEN_MARQUEE_MS = 1450
/** Dolly easing (the spec's cubic-bezier(.2,.7,.2,1)). */
const OPEN_DOLLY_EASE = [0.2, 0.7, 0.2, 1] as const
/** Warm amber pool the TL throws into the niche. */
const TL_POOL = 'rgba(255, 190, 110, 0.35)'
/** The occasional TL flicker AFTER the opening (SPEC-INKHW build item): a
 *  single soft dip, far apart, dip <= .15, two reversals per event (never
 *  three in a second), and not scheduled at all under reduced motion. */
const FLICKER_INTERVAL_MS = 8200
const FLICKER_DOWN_MS = 140
const FLICKER_UP_MS = 260
const FLICKER_DIP = 0.13

/** R19 · A3. The smallest pair.w / niche.w the composition is allowed to
 *  reach. 0.904 is what the plate's own arithmetic produces when the min-cover
 *  clamp is not binding (the alcove is SIZED off the cabinet), so this is a
 *  floor under a number the design already hits — the clamp may spend 13% of
 *  headroom on coverage and no more. */
const NICHE_PAIR_RATIO_MIN = 0.8

type Rect = { x: number; y: number; w: number; h: number }
type RoomFrame = { bg: Rect; niche: Rect; body: Rect }

/** Where the plate has to be drawn so the ALCOVE lands exactly around the
 *  cabinet: size the niche off the machine body, then pin its floor line to the
 *  cabinet's feet and its centre to the cabinet's centre. Everything is in the
 *  root's padding-box coordinate space (the room layer's own box). */
function computeRoomFrame(
  plate: (typeof ROOM_PLATE)['wide' | 'portrait'],
  body: Rect,
  cover?: Rect,
  /** X the alcove is CENTRED on. Defaults to the cabinet's own centre (that is
   *  portrait, where the cabinet stands alone in the niche). With the side
   *  console bolted on, the caller passes the PAIR's centre instead, so the
   *  painted niche frames cabinet + console as one object (SPEC-INKHW D1).
   *  Only the X pin moves: the plate is still SIZED off the cabinet body and
   *  its floor line is still pinned to the cabinet's feet, so the machine's
   *  relationship to the niche height and to the painted floor is untouched. */
  anchorCx?: number,
  /** R19 · A3. The smallest pair.w / niche.w this composition tolerates, or
   *  undefined for "coverage decides". Passed ONLY when the console is bolted
   *  on, i.e. when the object in the niche is the PAIR and the alcove is
   *  therefore something a player compares the pair against. In portrait the
   *  cabinet stands alone, the plate is small relative to the fold and the
   *  min-cover clamp is load-bearing — capping it there is the r4 blocker
   *  (a plate that stops mid-screen and leaves a hard black L) re-introduced,
   *  which is what the frozen-fold A/B caught the first time this was written
   *  unconditionally. */
  ratioCeiling?: number,
): RoomFrame {
  const a = plate.alcove
  const ac = (a.left + a.right) / 2
  const nicheH = body.h / plate.fill
  let bgH = nicheH / (a.floor - a.top)
  let bgW = bgH * plate.aspect
  // ── R4 · BLOCKER (autisk, blind re-verify of round 3): MIN COVER ──────────
  // The plate is sized off the CABINET and then pinned to it (alcove centre on
  // the cabinet's centre, alcove floor line on the cabinet's feet). On desktop
  // and portrait the cabinet is big, so the derived plate is 1.5-2.0x the
  // viewport and the pins are free. In COMPACT LANDSCAPE the cabinet is tiny
  // (162x237 at 852x393) so the plate came out 886x495 pinned at x=-302,y=-128
  // — its right edge landed at x=584 and its bottom at y=366, and the viewport
  // painted a flat rgb(8,11,16) L-shape bottom-right with a hard seam. The
  // room simply STOPPED mid-screen.
  //
  // The fix is arithmetic, not a new anchoring: keep BOTH pins and grow the
  // plate about them until it covers `cover` (the root's BORDER box, in
  // padding-box coordinates — the paddings are painted room too, which is why
  // the corner sample at (2,2) was black as well). With the pins held:
  //     bgX      = bodyCx - bgW*ac          bgY      = bodyBottom - bgH*floor
  // so each of the four cover conditions is a lower bound on bgW / bgH, and
  // the scale factor is the largest of them (never below 1, so every viewport
  // that already covered renders byte-identically to before).
  //
  // The cost is the ALCOVE-TO-CABINET mapping, and it is deliberate: at
  // 852x393 the plate grows ~1.56x, so the painted niche is bigger than the
  // cabinet standing in it (fill drops from .94 to ~.60). The machine still
  // stands centred in the niche with its feet on the painted floor line —
  // which is the thing the pins exist to guarantee — it just stands in a
  // roomier alcove on the one viewport where the room would otherwise end
  // in mid-air. Re-measured live, not asserted (see the r4 probe).
  const pinCx = anchorCx ?? body.x + body.w / 2
  if (cover) {
    const bodyCx = pinCx
    const bodyBottom = body.y + body.h
    const coverRight = cover.x + cover.w
    const coverBottom = cover.y + cover.h
    // The bounds are written against the plate's UNFEATHERED inner box, not
    // its geometric edge — see ROOM_FEATHER.
    const needW = Math.max(
      (bodyCx - cover.x) / (ac - ROOM_FEATHER), // inner left edge at or beyond cover.x
      (coverRight - bodyCx) / (1 - ROOM_FEATHER - ac), // inner right edge at or beyond coverRight
    )
    const needH = Math.max(
      (bodyBottom - cover.y) / (a.floor - ROOM_FEATHER), // inner top edge at or above cover.y
      (coverBottom - bodyBottom) / (1 - ROOM_FEATHER - a.floor), // inner bottom edge at or below coverBottom
    )
    /* ── R19 · A3 · THE NICHE IS THE PAIR'S ALCOVE, NOT THE VIEWPORT'S ─────
       The min-cover clamp above is a COVERAGE rule and it has no opinion about
       composition, so on a big screen with a frozen pair it kept growing the
       plate until the room reached the edges — 5375px wide at 2560x1440, which
       put the painted alcove at 2.1x the pair standing in it (pair.w/niche.w
       0.478 against 0.904 at every fold the plate was not clamped on). A1 and
       A2 remove most of that by giving the pair the height, but "most" is not
       a guarantee, so the ratio gets a CEILING here rather than a hope.
       The pair's width is derivable from what this function already has: the
       alcove is pinned on the pair's centre and the pair starts at the
       cabinet body's left edge, so pair.w = 2 x (pinCx - body.x).
       Past the ceiling the plate STOPS GROWING and the surplus at the edges is
       taken by the root's own dark vignette, which is the same near-black the
       plate feathers into — a room that ends in the dark reads as a room; a
       room whose alcove is twice the size of the machine in it does not. */
    const kCover = Math.max(1, needW / bgW, needH / bgH)
    const pairW = Math.max(1, 2 * (pinCx - body.x))
    const kNiche =
      ratioCeiling === undefined
        ? Infinity
        : Math.max(1, pairW / (ratioCeiling * (a.right - a.left) * bgW))
    const k = Math.min(kCover, kNiche)
    bgW *= k
    bgH *= k
  }
  const bgX = pinCx - bgW * ac
  const bgY = body.y + body.h - bgH * a.floor
  return {
    bg: { x: bgX, y: bgY, w: bgW, h: bgH },
    niche: {
      x: bgX + bgW * a.left,
      y: bgY + bgH * a.top,
      w: bgW * (a.right - a.left),
      h: bgH * (a.floor - a.top),
    },
    body,
  }
}

/** The scrim's two stops as real colours, so they can be REGISTERED and
 *  therefore interpolated (see SKIN_COLOR_VARS and the r7 blocker-1 note): a
 *  gradient is not an interpolable type, but the variables its stops read
 *  are. Same arithmetic as before — the tier's exact scrim over the niche,
 *  deepening by SCRIM_EDGE_ADD toward the plate edge. */
function scrimNear(scrim: number): string {
  return `rgba(4, 6, 9, ${scrim})`
}
function scrimFar(scrim: number): string {
  return `rgba(4, 6, 9, ${Math.min(0.94, scrim + SCRIM_EDGE_ADD).toFixed(3)})`
}
/** The scrim as a CSS gradient. Written in PERCENTAGES of the plate box
 *  because that is the element the layer covers; its two COLOUR stops are
 *  variables, so a tier change eases them on the root's one 700ms clock
 *  instead of swapping the whole gradient in a single frame. */
function scrimBackground(frame: RoomFrame): string {
  const pct = (n: number): string => (n * 100).toFixed(2)
  const cx = (frame.niche.x + frame.niche.w / 2 - frame.bg.x) / frame.bg.w
  const cy = (frame.niche.y + frame.niche.h / 2 - frame.bg.y) / frame.bg.h
  // In `radial-gradient(A% B% at …)` A and B are the RADII, not the diameters.
  const rx = (frame.niche.w * SCRIM_FALLOFF_X) / frame.bg.w
  const ry = (frame.niche.h * SCRIM_FALLOFF_Y) / frame.bg.h
  const near = 'var(--room-scrim-near)'
  const far = 'var(--room-scrim-far)'
  return `radial-gradient(${pct(rx)}% ${pct(ry)}% at ${pct(cx)}% ${pct(cy)}%, ${near} 0%, ${near} ${pct(
    SCRIM_FLAT,
  )}%, ${far} 100%)`
}

/** Linear sample of a keyframe curve (the TL is a soft ramp between stops).
 *  Sampling is PURE — the per-frame amplitude clamp lives in `stepToward`
 *  below, because a clamp needs to know what was last PAINTED and a sampler
 *  does not. */
function sampleCurve(curve: readonly { t: number; v: number }[], t: number): number {
  const first = curve[0]!
  const last = curve[curve.length - 1]!
  if (t <= first.t) return first.v
  if (t >= last.t) return last.v
  for (let i = 1; i < curve.length; i++) {
    const b = curve[i]!
    if (t <= b.t) {
      const a = curve[i - 1]!
      const u = (t - a.t) / (b.t - a.t)
      return a.v + (b.v - a.v) * u
    }
  }
  return last.v
}

/** The a11y clamp, applied to every value the opening PAINTS: a frame may move
 *  the brightness by at most `max`, whatever the clock says. Two independent
 *  guards run in the opening (this one on amplitude, OPEN_MAX_FRAME_MS on the
 *  clock) because they fail differently — the clock cap keeps the sequence
 *  intact through a stall, and this one is the hard ceiling that holds even if
 *  a frame is somehow longer still (tab restore, a 2s GC pause). */
function stepToward(from: number, to: number, max: number): number {
  const d = to - from
  if (d > max) return from + max
  if (d < -max) return from - max
  return to
}

/** CSS cubic-bezier(x1,y1,x2,y2) evaluated by bisection — the dolly must use
 *  the SAME easing the spec names, not a hand-rolled approximation. */
function bezierEase(p: readonly number[], x: number): number {
  const [x1, y1, x2, y2] = [p[0]!, p[1]!, p[2]!, p[3]!]
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bx = (t: number): number => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t
  let lo = 0
  let hi = 1
  let t = x
  for (let i = 0; i < 24; i++) {
    const v = bx(t)
    if (v < x) lo = t
    else hi = t
    t = (lo + hi) / 2
  }
  return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t
}

/** Layout-space rect of `el` inside `root`'s padding box. offsetLeft/offsetTop
 *  are LAYOUT values, so this stays correct while the opening camera has the
 *  element under a transform — the inverse of learning 13: never read a
 *  transformed getBoundingClientRect and call it layout. */
function layoutRect(el: HTMLElement, root: HTMLElement): Rect {
  /* ── R15 · C2 · THE SUB-PIXEL SOURCE, AND WHY IT WAS EXACTLY 1.01px ────────
     The r14 residual — the pair 1.01px off the painted alcove centre at
     1366x760 and 1280x720, and only there — was measured to this function.
     `offsetLeft` and `offsetWidth` are INTEGERS: the spec rounds them. On the
     two failing folds `--vend-cab` is CAB_TIER_CAP, i.e. 354.406px, so the
     turntable reported 354 (0.406 lost) at an offsetLeft that had rounded the
     other way. The room plate is pinned on
         anchorCx = body.x + body.w * PAIR_ANCHOR_FRAC
     and that is the ONLY consumer of this rect that is sub-pixel-sensitive, so
     the lost fraction landed straight on the alcove centre: 0.406 * 0.774 of a
     width error plus up to half a pixel of position error = the 1.01px the
     niche gate reported. Every fold whose cabinet width happens to be integral
     (1280x800, 940x800) read 0.00 — which is why it looked like a two-fold
     bug rather than a rounding law.
     `getBoundingClientRect` is sub-pixel but it is the PAINTED box, and the
     opening camera puts a transform on `.vend-stage` — reading it mid-dolly
     would place the room off the transformed cabinet (learning 13, the exact
     trap `offsetLeft` was chosen to avoid). So the painted rect is taken and
     every transformed ancestor between `el` and `root` is DIVIDED OUT. The
     camera is a pure translate+scale with `transform-origin: 0 0`, so for such
     an ancestor `nb.left = layoutLeft + m.e` and a descendant maps back as
     `p_layout = (nb.left - m.e) + (p_painted - nb.left) / m.a`. At the identity
     transform every term cancels and this returns the plain layout rect.
     The loop starts at `el` itself, so an element carrying its own transform is
     handled by the same arithmetic. */
  const rootR = root.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  let x = r.left
  let y = r.top
  let w = r.width
  let h = r.height
  for (let node: HTMLElement | null = el; node && node !== root; node = node.parentElement) {
    const t = getComputedStyle(node).transform
    if (!t || t === 'none') continue
    const m = new DOMMatrixReadOnly(t)
    if (!m.a || !m.d) continue
    const nb = node.getBoundingClientRect()
    x = nb.left - m.e + (x - nb.left) / m.a
    y = nb.top - m.f + (y - nb.top) / m.d
    w /= m.a
    h /= m.d
  }
  // `offsetLeft` is measured from the offset parent's PADDING edge and the root
  // has no border, so the root's border-box origin is that same point.
  return { x: x - rootR.left, y: y - rootR.top, w, h }
}

/** The root's padding box in viewport coordinates (the root is never
 *  transformed, so this rect is safe to read directly). */
function rootPadBox(root: HTMLElement): Rect {
  const r = root.getBoundingClientRect()
  const cs = getComputedStyle(root)
  const l = parseFloat(cs.paddingLeft) || 0
  const t = parseFloat(cs.paddingTop) || 0
  const rr = parseFloat(cs.paddingRight) || 0
  const b = parseFloat(cs.paddingBottom) || 0
  return { x: r.left + l, y: r.top + t, w: root.clientWidth - l - rr, h: root.clientHeight - t - b }
}

/** The camera at progress u (0 = the whole plate framed, 1 = the game framing).
 *  p' = s*p + T in padding-box space; u = 1 gives s = 1 and T = 0, i.e. exactly
 *  the untransformed layout. */
function cameraAt(frame: RoomFrame, pad: { w: number; h: number }, u: number): { s: number; tx: number; ty: number } {
  const s0 = Math.min(pad.w / frame.bg.w, pad.h / frame.bg.h)
  const cx = frame.bg.x + frame.bg.w / 2
  const cy = frame.bg.y + frame.bg.h / 2
  const t0x = pad.w / 2 - s0 * cx
  const t0y = pad.h / 2 - s0 * cy
  const s = s0 + (1 - s0) * u
  return { s, tx: t0x * (1 - u), ty: t0y * (1 - u) }
}

/** The camera as a transform for one element, given its LAYOUT origin.
 *  `slide` is an extra LAYOUT-space displacement of that element only (R15 ·
 *  F5, the opening's hero offset): it is multiplied by the camera scale so it
 *  is the same distance in the room whatever the dolly is doing, and it is 0
 *  for the room plate, which must not move. */
function cameraTransform(
  cam: { s: number; tx: number; ty: number },
  ox: number,
  oy: number,
  slide = 0,
): string {
  const dx = (cam.s - 1) * ox + cam.tx + cam.s * slide
  const dy = (cam.s - 1) * oy + cam.ty
  return `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${cam.s.toFixed(4)})`
}

/** The three money machines on the turntable. */
const MACHINE_ORDER: readonly VendingTierId[] = TIER_ORDER
const MACHINE_STEP_DEG = 360 / MACHINE_ORDER.length

/** The per-tier REACTIVE channel. The room skeleton is now fixed (one canteen
 *  plate); only these accents move with the armed machine — scrim depth, the
 *  difficulty glow, the LED colour and the neon spill. `src` is gone on
 *  purpose: a future tier cannot bring its own space. */
const TIER_ROOMS: Readonly<
  Record<VendingTierId, { scrim: number; glow: string; led: string; spillTop: string; spillBottom: string }>
> = {
  easy: {
    scrim: 0.6,
    glow: 'rgba(61, 220, 151, 0.16)',
    led: '#3ddc97',
    spillTop: 'rgba(61, 220, 151, 0.05)',
    spillBottom: 'rgba(61, 220, 151, 0.08)',
  },
  medium: {
    scrim: 0.53,
    glow: 'rgba(180, 200, 235, 0.14)',
    led: '#9fb6e8',
    spillTop: 'rgba(159, 182, 232, 0.05)',
    spillBottom: 'rgba(159, 182, 232, 0.07)',
  },
  // OBSIDIAN's marker moves from alarm-red to EMBER-GOLD (SPEC-INKHW B): the
  // three tiers now read as one lamp family (sea-green / silver-blue / ember)
  // instead of one of them borrowing the danger register for a difficulty.
  hard: {
    scrim: 0.47,
    glow: 'rgba(242, 166, 60, 0.16)',
    led: '#F2A63C',
    spillTop: 'rgba(242, 166, 60, 0.05)',
    spillBottom: 'rgba(242, 166, 60, 0.09)',
  },
}

/** ── THE CONSOLE SKIN (SPEC-INKHW D2, Tim 2026-09-02) ─────────────────────
 *  "als ik mode verander blijft de panel in de stijl van de eerste machine."
 *  Round 2 pinned ONE cream material for all three machines, reading
 *  product-reactive law 1 ("fixed skeleton") as "fixed material too". Tim's
 *  correction says the opposite for the MATERIAL channel: the console is
 *  bolted to the cabinet, so it is made of the SAME ENAMEL as the cabinet it
 *  is bolted to. What stays pixel-fixed is the SKELETON — every width, gap,
 *  radius, bevel offset, screw position and key shape below is written once
 *  and is identical on all three machines; only the nine colours in this
 *  table move. That is what the tier overlay-diff proves: geometry delta 0,
 *  material/accent/LED-dot pixels the only difference.
 *
 *  The face colours are the CABINET BODY colours, mirrored from
 *  `VendingMachineCanvas`' `TIER_SKINS` (that file OWNS them; this only reads,
 *  exactly like MACHINE_BODY above reads its BODY rect):
 *      easy   bodyTop #F2EEE4  bodyBottom #C9C2B0  edge #C2B8A6
 *      medium bodyTop #c3ccd8  bodyBottom #8d99a8  edge #768494
 *      hard   bodyTop #33373f  bodyBottom #1a1d23  edge #454a54
 *
 *  CONSTANT by law, on all three skins: the amber LED digits and the dark
 *  wells they sit in (the money anchor and the thing the player's eye is
 *  trained on), and the white bevel highlight that says "this is enamel".
 *  `ink` flips to cream on OBSIDIAN — ink-on-black is unreadable, and the
 *  board's third chip draws exactly that: cream legend on black lacquer.
 *  Every pair below is contrast-measured on the DARKEST point of its own
 *  gradient (the bottom of the plate), not on its lightest. */
type ConsoleSkin = {
  /** enamel face, mid gradient stop */
  face: string
  /** top bevel highlight (the lit lip) */
  hi: string
  /** bottom bevel / key underside */
  lo: string
  /** screw seat + deep edge (the key's hard 3px underside) */
  deep: string
  /** the stamped ink line — the machine's own line weight */
  line: string
  /** primary legend on the face */
  ink: string
  /** secondary legend on the face */
  inkSoft: string
  /** the plate's inner hairline */
  frame: string
  /** the engaged-key ring + VEND ring: teal / indigo / ember */
  accent: string
  /** the same accent at ring-glow strength */
  accentDim: string
  /** the bottom-bevel shadow tint (warm on enamel, black on lacquer) */
  shade: string
  /** the corner screw's own two stops */
  screwHi: string
  screwLo: string
  /** R14 · F7. The rim light on an LED well's inner edge. A well reads as
   *  inset because a dark face sits under a lighter plate; on the lacquer skin
   *  the plate is as dark as the well, so that reading has to be drawn. Per
   *  skin, because how much rim a material needs IS the material. */
  wellRim: string
  /** R18 · THE KEYCAP'S DROP EDGE. `deep` is the plate's own deep tone (screw
   *  seat, well ring) and it was doing double duty as the underside of every
   *  key — which is exactly why the caps read FLAT against the approved board:
   *  #B9AE92 under a #CFC5A9 cap is a 1.15:1 step, i.e. a line the eye reads as
   *  part of the same surface. A cap's underside is the SHADOWED SIDE WALL of a
   *  part standing off the plate; it is a material of its own and it is darker
   *  than anything else the plate paints. Per skin, because the wall is made of
   *  whatever the cap is made of. */
  capEdge: string
  /** The soft contact shadow the cap throws ON the plate — what makes it sit ON
   *  the enamel rather than being drawn into it. Warm-neutral on the two
   *  enamels, near-black on lacquer. */
  capContact: string
}

const CONSOLE_SKIN: Readonly<Record<VendingTierId, ConsoleSkin>> = {
  // TIDE — the cream enamel of round 2, unchanged to the byte, so the machine
  // Tim already approved renders exactly as it did.
  easy: {
    face: T.cream,
    hi: T.creamHi,
    lo: T.creamLo,
    deep: T.creamDeep,
    line: T.inkLine,
    ink: T.inkText, // 13.20:1 on #CFC5A9
    inkSoft: T.inkSoft, // 4.75:1 on #CFC5A9
    frame: 'rgba(23, 25, 28, 0.16)',
    accent: T.cyan,
    accentDim: T.cyanDim,
    shade: 'rgba(120, 108, 84, 0.42)',
    screwHi: '#FFFCF2',
    screwLo: T.creamDeep,
    // Enamel already frames its own wells; the rim is a whisper, present only
    // so the three skins share one mechanism rather than two.
    wellRim: 'rgba(255,255,255,0.06)',
    // Two full steps under the cap's own bottom stop (#CFC5A9): the side wall
    // of a cream cap in the plate's own light.
    capEdge: '#9B8F76',
    capContact: 'rgba(86, 76, 55, 0.40)',
  },
  // STORM — silver / steel-blue enamel off the cabinet's #c3ccd8 → #8d99a8
  // body, with the room's own silver-blue lamp as the accent.
  medium: {
    face: '#AEB9C7',
    hi: '#D9E1EA',
    lo: '#8D99A8',
    deep: '#76828F',
    line: '#14181e',
    ink: '#14181f', // 5.90:1 on #8D99A8
    inkSoft: '#23292f', // 5.10:1 on #8D99A8
    frame: 'rgba(20, 24, 30, 0.20)',
    accent: '#9FB6E8',
    accentDim: 'rgba(159, 182, 232, 0.20)',
    shade: 'rgba(58, 74, 96, 0.42)',
    screwHi: '#EDF2F8',
    screwLo: '#6E7A88',
    wellRim: 'rgba(217,225,234,0.10)',
    capEdge: '#5C6774',
    capContact: 'rgba(32, 44, 60, 0.44)',
  },
  // OBSIDIAN — black lacquer off the cabinet's #33373f → #1a1d23 body, ember
  // gold accent (the same lamp the room already uses for this tier), and the
  // legend flipped to cream because ink on black is not a legend.
  hard: {
    face: '#262A31',
    hi: '#3E434D',
    lo: '#1A1D23',
    deep: '#0F1216',
    line: '#0a0c0f',
    ink: T.cream, // 9.30:1 on #3E434D, 15.6:1 on #1A1D23
    inkSoft: '#B9C0CC', // 6.46:1 on #3E434D
    frame: 'rgba(234, 227, 208, 0.14)',
    accent: '#F2A63C',
    accentDim: 'rgba(242, 166, 60, 0.22)',
    shade: 'rgba(0, 0, 0, 0.55)',
    screwHi: '#79818F',
    screwLo: '#14171b',
    // The one that had to be drawn: black well on black lacquer. Cool, not
    // ember — an ember rim would read as a lit state, and the well is not one.
    wellRim: 'rgba(185,192,204,0.34)',
    // Lacquer has almost nothing left below #1A1D23, so the wall is carried by
    // the CONTACT shadow instead and the edge only has to be a hard line.
    capEdge: '#080A0D',
    capContact: 'rgba(0, 0, 0, 0.66)',
  },
}

/** The bevel highlight is the ONE material value that does not move: an enamel
 *  plate and a lacquer plate both catch the light on the top lip, and keeping
 *  it constant is what makes the three skins read as three finishes of the
 *  same part rather than three different parts. Cream lacquer would look
 *  painted; black lacquer with no lit lip would look flat. */
const SKIN_LIP = 'rgba(255,255,255,0.85)'

/* ── R18 · THE KEYCAP (Tim: "de knoppen van de machine zien er niet uit als de
   preview") ───────────────────────────────────────────────────────────────────
   The approved board (`shots-dashboard-options/option-2.png`) draws every key
   as a PHYSICAL MOULDED CAP: a domed face that is lightest along its top lip
   and falls away toward the bottom, a rim a shade darker than the face, a hard
   4px SIDE WALL under the cap, and a soft shadow the cap throws onto the plate.
   What shipped was a plate-coloured rectangle with a 1px ink border, a
   top→bottom ramp and a 3px underside painted in `--sk-deep` — the plate's own
   deep tone. Every one of those four cues was present in NAME and absent in
   CONTRAST: #B9AE92 under a #CFC5A9 cap is a 1.15:1 step, which the eye reads
   as one surface, not as a part standing off another.

   So the cap is now built from five layers, and every one of them is a
   BOX-SHADOW or a BACKGROUND — never a size, a padding or a margin. That is
   deliberate and it is the constraint the whole change is built inside: shadows
   paint outside the border box and contribute nothing to layout, so the three
   machine skins stay dimensionally identical (tierdiff 0.00), every key keeps
   its 44px target, and not one box on the console moves by a pixel.

     1. CAP_LIP_BAND — the specular. It is a 3px LIP at the very top edge, not
        a wash down the face, and that is a MEASURED decision, not a taste one.
        The first build of this round put a 0.40-alpha white wash over the top
        46% of every cap. On the two enamels it was free-to-positive (the r5
        a11y probe read STORM's key labels 12.74 -> 14.19). On OBSIDIAN it was
        a REGRESSION: that probe samples a key's background 4px below its top
        edge, and 4px down a 44px cap is inside the wash, so the cream legend
        went from 7.24:1 to 3.08:1 on five separate controls. Cream on lacquer
        is a light-on-dark legend and ANY light added to the face is subtracted
        from its contrast. A 3px lip puts the specular where the cap actually
        turns over and gives the whole face back to the label; the dome ramp
        and the wall carry the "raised" read, which is what they were for.
     2. the face ramp — hi → face → lo instead of hi → lo, so the cap has a
        shoulder at 54% and a bottom that turns under. A two-stop ramp is a
        wedge; a three-stop ramp is a dome.
     3. CAP_LIP — the lit top edge, 1.5px.
     4. the drop edge — CAP_DROP_PX of `--sk-cap-edge` (the new per-skin side
        wall) capped by a 1px line of `--sk-line`, so the wall ENDS somewhere
        instead of dissolving into the plate.
     5. `--sk-cap-contact` — the soft shadow on the plate, 7px of blur two
        pixels below the wall's foot.

   PRESSED: the cap sinks 2px and the wall collapses 4px → 1px, so the key's
   bottom edge travels 5px in total while its top travels 2 — which is what a
   moulded cap on a rubber dome actually does, and it is why the press reads as
   contact rather than as a slide. 60ms, module-const, identical for every key
   and every value (RG-C5), and `prefers-reduced-motion` drops the transition
   while KEEPING the state, so the press still happens — instantly. */
/** The specular lip. Pixel stops, not percentages: the highlight belongs to the
 *  cap's top EDGE RADIUS, which is the same on a 44px key and on the 60px VEND
 *  cap, so a percentage stop would smear it down the taller one — and it is the
 *  taller one whose label has the least room to spare. */
const CAP_SHEEN = 'rgba(255,255,255,0.34)'
const CAP_SHEEN_MID = 'rgba(255,255,255,0.12)'
const CAP_LIP = 'rgba(255,255,255,0.95)'
/** The cap's side wall, in px. 4 is the board's; it is also the largest value
 *  that keeps the contact shadow clear of the label under the tightest key row
 *  (the compact two-row stepper, 4px of gap). */
const CAP_DROP_PX = 4
const CAP_DROP_PRESSED_PX = 1
const CAP_SINK_PX = 2

/** The moulded face: sheen over a three-stop dome. `--tier-key-top/bottom` stay
 *  the override hook they have always been (skinUi feeds them hi/lo), so a
 *  future skin still changes the cap by changing the skin. */
const CAP_FACE_BG = [
  `linear-gradient(180deg, ${CAP_SHEEN} 0, ${CAP_SHEEN_MID} 1px, rgba(255,255,255,0) 3px)`,
  `linear-gradient(180deg, var(--tier-key-top, var(--sk-hi)) 0%, var(--sk-face) 54%, var(--tier-key-bottom, var(--sk-lo)) 100%)`,
].join(', ')

/** Everything about a resting cap that is not its face. Written as an array so
 *  the ENGAGED and the VEND variants can prepend their ring and still inherit
 *  the identical body — one cap, three dressings. */
const CAP_BODY_SHADOW: readonly string[] = [
  `inset 0 1.5px 0 ${CAP_LIP}`,
  'inset 0 0 0 1px rgba(255,255,255,0.20)',
  'inset 0 -4px 5px var(--sk-shade)',
  `0 ${CAP_DROP_PX}px 0 var(--sk-cap-edge)`,
  `0 ${CAP_DROP_PX + 1}px 0 var(--sk-line)`,
  `0 ${CAP_DROP_PX + 2}px 7px var(--sk-cap-contact)`,
]
const CAP_SHADOW = CAP_BODY_SHADOW.join(', ')
/** The collapsed wall. Used by the sheet's `:active` rule and by COLLECT. */
const CAP_SHADOW_PRESSED = [
  'inset 0 2px 5px var(--sk-shade)',
  'inset 0 0 0 1px rgba(255,255,255,0.10)',
  'inset 0 -1px 0 rgba(255,255,255,0.30)',
  `0 ${CAP_DROP_PRESSED_PX}px 0 var(--sk-cap-edge)`,
  `0 ${CAP_DROP_PRESSED_PX + 1}px 3px var(--sk-cap-contact)`,
].join(', ')

/** Per-machine UI theme: the same six CSS variables the console has always
 *  read from, now sourced from the skin table so plate, key, frame and label
 *  all change together or not at all. */
const TIER_UI: Readonly<
  Record<
    VendingTierId,
    { plaqueTop: string; plaqueBottom: string; keyTop: string; keyBottom: string; frame: string; label: string }
  >
> = {
  easy: skinUi(CONSOLE_SKIN.easy),
  medium: skinUi(CONSOLE_SKIN.medium),
  hard: skinUi(CONSOLE_SKIN.hard),
}

function skinUi(s: ConsoleSkin): {
  plaqueTop: string
  plaqueBottom: string
  keyTop: string
  keyBottom: string
  frame: string
  label: string
} {
  return { plaqueTop: s.hi, plaqueBottom: s.lo, keyTop: s.hi, keyBottom: s.lo, frame: s.frame, label: s.ink }
}

/* ── R7 · BLOCKER 1: THE SKIN EASE HAD TO BECOME A PAINT ──────────────────────
   Round 5 declared `transition: background 700ms` on every skinned surface and
   called the ease done. It never existed. The console face is
   `linear-gradient(180deg, var(--sk-hi), var(--sk-face), var(--sk-lo))`, i.e. a
   background-IMAGE, and a background-image is not an interpolable type: the
   browser swaps the whole gradient on the frame the variable changes. autisk
   measured the result as a single 60/255 channel step on the console face while
   the cabinet was still 600ms from finishing its rotation — a STORM console
   bolted to a TIDE cabinet for most of a second. Only bare `color` eased,
   because colour IS interpolable.

   The fix is to move the ease off the PROPERTY and onto the VARIABLE. An
   unregistered custom property has the syntax `*`, so it can only ever be
   swapped discretely. Registering each colour var with `syntax: '<color>'`
   makes it a real colour to the animation engine, so the browser interpolates
   the VARIABLE and every gradient stop, border, shadow and legend that reads it
   repaints from the interpolated value — one ease, one clock, on the same frame
   the turntable's transform starts, because both are driven by the same style
   change on the same element.

   Consequence, and the reason the old per-element declarations are deleted
   below: if the variable eases AND the element also declares
   `transition: color 700ms`, the element restarts a 700ms colour transition on
   EVERY frame the variable moves, which drags the visible change far past
   700ms. The variable owns the clock now; the elements own nothing but their
   60ms press. */
/* ── R7 · FINDING 5: ONE LAMP COLOUR, ONE POLARITY ───────────────────────────
   The key lamps took their lit colour from TIER_ROOMS[t].led, so the row drew
   three different hues (mint / periwinkle / amber) and, on STORM, INVERTED:
   the periwinkle lit dot read lighter and hollower than the ink-line seat the
   two unlit dots sat in, so the armed machine looked like the disabled one.
   The approved board (`shots-dashboard-options/option-2.png`) draws all three
   lamps as the SAME amber bulb in the same dark bezel; only one of them is
   burning. That is what a real panel does, and it is the only polarity a
   player can read at a glance.
   The bezel is the LED well's own dark (#0E1116) rather than var(--sk-line),
   because --sk-line is a per-tier ink and on TIDE it is warm enough that a
   cream plate made the seat read as a smudge. Constant bezel, constant bulb,
   the ONLY thing keyed to state is which one is lit. The per-tier accent stays
   where it belongs: on the key RING (var(--sk-accent)), untouched. */
/* ── R7 · BLOCKER 2: THE REVEAL SCRIM WAS ANCHORED TO A COLUMN ───────────────
   Same fault class as the r6 contact shadow, one layer up. The settled
   receipt and the rip cutscene each painted their own dim as the BACKGROUND of
   an overlay that is an absolute child of the stage COLUMN. The column is the
   cabinet plus its rail and code panel — it is not the machine, and since r5
   it is not even the whole machine: the side console is a separate absolute
   box at z-index 7, OUTSIDE that overlay and above it. autisk measured the
   result: the cabinet face dimmed to a luminance ratio of .56, the console
   face bolted to it stayed at 1.00, and the boundary was a hard 3px step down
   the full height at x=356 and x=841 — a spotlight cut in the shape of a DIV.

   The room does not have a column in it. So the dim stops being a background
   on a box that happens to be that shape and becomes its own layer that dims
   EVERYTHING uniformly — room plate, cabinet, seam, console, rail, panel — at
   one alpha, with no edges inside the frame to step across. The overlays keep
   only what is genuinely theirs: the receipt keeps its card, the rip keeps its
   gold RAY tint (a soft radial that already reaches zero before the box edge,
   so it cannot cut). Contrast for the cards comes from the cards, which is
   what the brief asks for and what a lightbox does.

   Alpha: .46 lands the whole frame at a .56-.57 luminance ratio, i.e. exactly
   the depth the cabinet already had, now shared. The cutscene keeps its
   lighter veil (Tim: geen zwart panel in de cutscene).
   z-order inside the stage: scrim 8 (over the console's 7), content 9. The
   scrim is pointer-events:none, so every control it dims is still live —
   the property the r5 z-index 7 was protecting. */
const REVEAL_DIM_SETTLED = 0.46
const REVEAL_DIM_CUTSCENE = 0.4
/* Z-ORDER, and why it is NOT simply "scrim on top".
   The obvious build puts the scrim above the console (8) and the receipt above
   the scrim (9). It measures perfectly and it silently INVERTS the r5 decision
   that put the console at 7: the reveal cards, which reach ~31px into the
   console's left edge at 1440, would start painting OVER the controls instead
   of behind them. Dimming the console is not worth re-deciding that.
   So the stack is unchanged from r6 — scrim 4 (over the room, the turntable,
   the rail and the code panel), receipt 5, rip 6, console 7 — and the console
   takes the SAME dim on itself, as its own ::after, at the same alpha over the
   same colour. It is not a column: it is the console's exact shape, which is
   the one shape that dimming the console is allowed to be. */
const REVEAL_SCRIM_Z = 4
const REVEAL_RECEIPT_Z = 5
const REVEAL_RIP_Z = 6
/** The scrim's own colour, published so a probe can invert the composite and
 *  recover the effective alpha per pixel (the only content-independent way to
 *  prove the dim is uniform: a plain settled/ready ratio also contains every
 *  pack that vended in between). */
const REVEAL_SCRIM_RGB = '4, 6, 9'

/** The uniform dim. Two measured decisions in five lines:
 *
 *  1. OVERSIZED. It is an absolute child of the stage, and the stage box is the
 *     cabinet column — the exact box whose shape was the bug. Reaching a
 *     viewport past it in every direction makes the layer the ROOM's size in
 *     every layout without measuring anything, and `.vend-root { overflow: clip }`
 *     is what stops it there. Measured cost below.
 *
 *  2. NO backdrop-filter. The previous overlays each blurred their own backdrop
 *     at 2.5-3px and the temptation was to move that blur here. It cannot come:
 *     `.vend-carousel-item` carries `will-change: transform` inside the
 *     turntable's preserve-3d context, so the front cabinet is its own
 *     composited layer, and Chrome does NOT include it in this element's
 *     backdrop root. Measured at 1440x900 in the settled state, front cabinet
 *     luminance: 27.7 undimmed, 21.7 with blur(3px) on the scrim, 17.7 without
 *     it — i.e. WITH the blur the cabinet was still the one thing in the frame
 *     that did not take the full dim, which is the exact defect this scrim
 *     exists to remove, just three quarters of a stop smaller. The dim is a
 *     flat composite instead, and it is exact: dst = (1-a)*src + a*base holds
 *     to within a rounding unit on the cabinet, the console, the room plate and
 *     the code panel alike. Contrast for the receipt comes from the receipt. */
function RevealScrim({ dim }: { dim: number }): React.ReactElement {
  return (
    <div
      aria-hidden
      className="vend-reveal-scrim"
      style={{
        position: 'absolute',
        top: '-100vmax',
        left: '-100vmax',
        right: '-100vmax',
        bottom: '-100vmax',
        zIndex: REVEAL_SCRIM_Z,
        pointerEvents: 'none',
        background: `rgba(${REVEAL_SCRIM_RGB}, ${dim})`,
      }}
    />
  )
}

/* ── R7 · NIT (d): NOTHING MOVES UNDER THE THUMB ─────────────────────────────
   Measured at 360x740 and 393x852: pressing VEND moved the CTA down 6.00px in
   ONE frame, 130-160ms after the tap, under the finger that was still on it.
   r6 recorded this as "CTA-label en rail-groei op HETZELFDE frame" and read it
   as the disclosure slot. It is not: the rail growth is separate, and the
   disclosure slot is fixed-height and merely moved WITH the CTA. The cause is
   the CTA's own content. In the ready state its label ends in an amber LED
   well, a bordered, padded box 27px tall; in the vending state the label is
   the bare words SKIP · SHOW ALL PACKS, a 21px line. The button is
   content-height and bottom-anchored, so losing 6px of content moved its TOP
   edge down 6px.
   A 700ms ease on that is the wrong fix — it animates a control under a
   finger instead of not moving it. The height is RESERVED instead: the CTA's
   line box is pinned to the well's outer height in every state, and the well's
   own leading is pinned to the value that produces exactly that box. Both
   numbers are explicit rather than inherited from `normal`, so a font fallback
   moves neither. */
const CTA_LINE_PX = 27
/** 27 minus the well's own box: 2px of padding and 1px of border per side. */
const CTA_WELL_LINE_PX = CTA_LINE_PX - 2 * 2 - 2 * 1

const LAMP_LIT = '#FFB63A'
const LAMP_GLOW = 'rgba(255, 182, 58, 0.55)'
const LAMP_BEZEL = '#0E1116'
/* R18 · THE LAMP SITS IN A BEZEL, NOT ON THE PLATE. The board draws each
   indicator as a bulb DOWN INSIDE a small counterbore: a dark ring, a shadow
   the plate casts into it from above, and a hairline of plate-light on the far
   rim. What shipped was a flat disc printed on the enamel, which is why the
   three dots read as ink rather than as hardware. Both states get the identical
   seat — a lamp that changes SHAPE when it lights is a different part — and
   only what is inside it changes. Ring, seat shadow and rim light are shadows,
   so the dot's 7px box is untouched. */
const LAMP_SEAT = [
  `0 0 0 1px ${LAMP_BEZEL}`,
  'inset 0 1px 1.5px rgba(0,0,0,0.75)',
  '0 0 0 2px var(--sk-cap-edge)',
  '0 1px 0 1px rgba(255,255,255,0.34)',
]
const LAMP_SHADOW_LIT = [
  `0 0 7px ${LAMP_GLOW}`,
  'inset 0 1px 1px rgba(255, 236, 200, 0.55)',
  ...LAMP_SEAT,
].join(', ')
const LAMP_SHADOW_UNLIT = ['inset 0 1px 2px rgba(0, 0, 0, 0.85)', ...LAMP_SEAT].join(', ')

const SKIN_EASE_MS = 700
/** The turntable's own curve (`transform 700ms cubic-bezier(0.35,0.9,0.3,1)`),
 *  written once so the enamel and the rotation cannot drift apart. */
const SKIN_EASE_CURVE = 'cubic-bezier(0.35, 0.9, 0.3, 1)'
/** Every custom property that carries a COLOUR into a gradient, a border, a
 *  shadow or a legend, with its TIDE value as the registered initial — TIDE is
 *  the machine the game opens on, so the initial value is the first paint and
 *  nothing flashes before React writes the inline vars. Order is irrelevant;
 *  completeness is not: an unregistered var in this set is a surface that still
 *  snaps. `--tier-panel` is a `url()` and is deliberately absent. */
const SKIN_COLOR_VARS: readonly (readonly [string, string])[] = [
  ['--sk-face', CONSOLE_SKIN.easy.face],
  ['--sk-hi', CONSOLE_SKIN.easy.hi],
  ['--sk-lo', CONSOLE_SKIN.easy.lo],
  ['--sk-deep', CONSOLE_SKIN.easy.deep],
  ['--sk-line', CONSOLE_SKIN.easy.line],
  ['--sk-ink', CONSOLE_SKIN.easy.ink],
  ['--sk-ink-soft', CONSOLE_SKIN.easy.inkSoft],
  ['--sk-accent', CONSOLE_SKIN.easy.accent],
  ['--sk-accent-dim', CONSOLE_SKIN.easy.accentDim],
  ['--sk-shade', CONSOLE_SKIN.easy.shade],
  ['--sk-screw-hi', CONSOLE_SKIN.easy.screwHi],
  ['--sk-screw-lo', CONSOLE_SKIN.easy.screwLo],
  ['--sk-well-rim', CONSOLE_SKIN.easy.wellRim],
  ['--sk-cap-edge', CONSOLE_SKIN.easy.capEdge],
  ['--sk-cap-contact', CONSOLE_SKIN.easy.capContact],
  ['--tier-led', TIER_ROOMS.easy.led],
  // R8: the ROOM's own two skinned surfaces. They were the last pair still
  // declaring an inert `transition: background` on a gradient.
  ['--room-scrim-near', scrimNear(TIER_ROOMS.easy.scrim)],
  ['--room-scrim-far', scrimFar(TIER_ROOMS.easy.scrim)],
  ['--room-glow', TIER_ROOMS.easy.glow],
  ['--tier-plaque-top', TIER_UI.easy.plaqueTop],
  ['--tier-plaque-bottom', TIER_UI.easy.plaqueBottom],
  ['--tier-key-top', TIER_UI.easy.keyTop],
  ['--tier-key-bottom', TIER_UI.easy.keyBottom],
  ['--tier-frame', TIER_UI.easy.frame],
  ['--tier-label', TIER_UI.easy.label],
] as const

/** The side console's width as a fraction of the cabinet BODY width. The board
 *  (`shots-dashboard-options/option-2.png`) draws the console at 0.677 of the
 *  cabinet; the spec says "≈ 0.6". 0.62 is the value that satisfies both ends
 *  of that range AND the two geometric constraints this round has to hold:
 *    - the PAIR (cabinet body + console) must fit inside the painted alcove.
 *      Niche width is 1.5333 x the cabinet canvas width; the pair is
 *      body.w * (1 + ratio) = 0.8385 * 1.62 = 1.3584 of it, leaving 0.175 of
 *      a cabinet width of niche wall showing — about 39px at 1440x900 and
 *      31px at 1366x768, on both sides.
 *    - the console has to hold a 44px + 44px stepper with a readable value
 *      between them on the narrowest desktop fold in the gate set.
 *  Every other console dimension is derived from this one number and the
 *  cabinet's own body rect, so the console cannot drift from the cabinet. */
const CONSOLE_W_RATIO = 0.62
/** Cabinet-canvas fractions the console geometry is derived from (mirrors of
 *  MACHINE_BODY, kept as scalars because the CSS needs them as multipliers of
 *  --vend-cab, the cabinet canvas width). */
const CONSOLE_GEOM = {
  /** console width, x --vend-cab */
  w: CONSOLE_W_RATIO * MACHINE_BODY.width,
  /** console height = the cabinet BODY height, x --vend-cab */
  h: MACHINE_BODY.height * (760 / 520),
  /** console top = the cabinet BODY top, x --vend-cab */
  top: MACHINE_BODY.top * (760 / 520),
  /** the cabinet BODY's right edge inside the canvas, x --vend-cab */
  bodyRight: MACHINE_BODY.left + MACHINE_BODY.width,
} as const
/** The SEAM: the dark gap between the cabinet's right flank and the console,
 *  x --vend-cab. The board draws it at about 20px against a 620px cabinet
 *  (0.032 of the body); this is that ratio expressed against the canvas box.
 *  It is what makes the pair read as two BOLTED PARTS rather than one moulded
 *  slab — the console has its own ink edge, its own screws and its own
 *  shadow into the joint, exactly like option-2. */
/* ── R7 · FINDING 4: THE SEAM WAS A WINDOW, NOT A JOINT ──────────────────────
   r6 closed round-5 flag (k) as far as a cast shadow can: the console covers
   96.2% of the right turntable ghost and the remaining strip was put in the
   console's own shadow. autisk re-measured it and the strip is still a WINDOW —
   chroma up to 40 and a recognisable tray block showing through the ~12px gap
   between the cabinet's flank and the console. A shadow darkens a machine; it
   does not stop it being a machine.
   The joint gets a CHASSIS instead: an opaque slab in the pair's own
   coordinate space (the same --vend-cab fractions every other console
   dimension is written in, so it cannot drift), spanning the seam plus a small
   overlap onto both parts, running the full body height. Flat, not graded: the
   gate is a luminance RANGE down the seam, and a vertical gradient spends that
   budget for nothing a player can see at 12px wide. Dark lacquer in the ink
   line's own family, constant across tiers — a chassis is structure, and the
   structure is the thing that does NOT change per machine. */
const SEAM_SLAB_OVERLAP_PX = 2
const SEAM_SLAB_BLEED_PX = 2
const SEAM_SLAB_FILL = '#0E1116'

const CONSOLE_SEAM = 0.028
/** The console's LEFT edge inside the cabinet canvas box, x --vend-cab. */
const CONSOLE_LEFT = CONSOLE_GEOM.bodyRight + CONSOLE_SEAM
/* R6: CONSOLE_OVERHANG (= CONSOLE_LEFT + CONSOLE_GEOM.w - 1, how far the
 * console sticks out past the canvas box) is gone. Its only caller was the old
 * stage-anchored plateau rule, which finding 1 replaced; the ▶ arrow and the
 * pair's shared shadow both write the pair's RIGHT EDGE directly as
 * CONSOLE_LEFT + CONSOLE_GEOM.w, which is the same number without the
 * off-by-one detour. noUnusedLocals would fail the build on it. */
/** Where the PAIR's centre sits inside the cabinet BODY rect, as a fraction of
 *  the body width. The room plate pins its painted alcove on THIS point rather
 *  than on the cabinet centre, so what stands centred in the niche is the pair
 *  (cabinet + console), which is what Tim's correction asks for: one object.
 *  Niche width is 1.5333 cabinet-canvas widths and the pair is 1.3864 of them,
 *  so the pair clears the painted alcove walls by ~0.073 of a cabinet width on
 *  each side (about 32px at 1440x900, 26px at 1366x768). Measured after. */
const PAIR_ANCHOR_FRAC = (1 + (CONSOLE_SEAM + CONSOLE_GEOM.w) / MACHINE_BODY.width) / 2
/** How far RIGHT of the cabinet canvas' own centre the PAIR's centre sits,
 *  x --vend-cab. It is half the reserved console (seam + plate), and it is the
 *  one number three separate things in this file are the same distance about:
 *    · the stage's `margin-right` shifts the cabinet column LEFT by it, which
 *      is what centres the pair rather than the cabinet (r5);
 *    · everything mounted UNDER the stage — the status band and the code panel
 *      — has to be pushed back RIGHT by it, or it is centred on the cabinet
 *      while the object on screen is the pair (R15 · F4);
 *    · the opening's hero framing offsets the stage by it while the console is
 *      still invisible, so the CABINET is what stands in the painted alcove
 *      until the console wipes in (R15 · F5).
 *  Written once, read by all three, so they cannot drift. */
const PAIR_MID_SHIFT = (CONSOLE_SEAM + CONSOLE_GEOM.w) / 2
/** The console layout goes two-row on its steppers below this inner width:
 *  44 + 44 of key, 10 of gaps and a 60px LED value is the narrowest a single
 *  row can be and still show "20 PACKS". Measured, not guessed. */
const CONSOLE_COMPACT_W = 190
/** R8 · N1. Viewport height at which the console's LED wells step their digits
 *  from 13px to 12px. Not a device breakpoint: --vend-cab is a dvh expression,
 *  so this is the height at which the price well's box crosses under 62px and
 *  "10.00" — the widest option on the ladder — stops clearing the chevron by
 *  4.4px at 13px. Measured over 760-800 in 4px steps at 1366 and 1280. */
const CONSOLE_WELL_STEP_H = 790
/** ── R13 · THE PAIR IS ALWAYS ATTACHED, AND IT IS ONE SCALED UNIT ─────────
 *  Tim, 2026-09-02: "zorg wel dat het betting dashboard aan de vending machine
 *  vast zit, je mag het framework omgooien." The two-column BAND that r3-r12
 *  built for short landscape folds is RETIRED: there is no landscape viewport
 *  left where the controls are loose cards beside the machine. Portrait keeps
 *  its own band (panel UNDER the machine + top strip + money strip), which is
 *  attached in the only way a 390px-wide screen can be and which Tim approved.
 *
 *  THE SCALE MECHANISM - and why it is not a transform.
 *  `transform: scale(s)` on a pair wrapper is the obvious reading of "fit by
 *  ONE scale factor", and it is the wrong one here for two measured reasons:
 *    - a 44px key inside a wrapper scaled to s is 44s CSS px of hit area, so
 *      the spec's own hard floor (targets >= 44 CSS px, type >= 11px AFTER
 *      scaling) could only ever be met at s >= 1, i.e. the floor forbids the
 *      mechanism on exactly the viewports that need to shrink;
 *    - the cabinet is a CANVAS. Scaling its box resamples the backing store,
 *      and every hit cell in the slot overlay is percent-positioned against
 *      the canvas' LAYOUT box, which a transform does not move (learning 13,
 *      the transform-scale trap this file has been bitten by before).
 *  So the scale factor is a LENGTH: `--vend-cab`, the cabinet canvas width in
 *  CSS px. Every pair dimension - body rect, seam, chassis slab, console box,
 *  shared shadow, arrow positions, the receipt's clear line - is already
 *  written as a multiple of it, so publishing one number scales the whole pair
 *  uniformly while the atoms INSIDE the console keep their own 44px and 11px
 *  minima. The canvas stays crisp because it is laid out, not scaled.
 *
 *  WHAT BOUNDS THE SCALE. Three terms, one min():
 *    1. the native size (the 520x760 canvas at 1:1);
 *    2. the HEIGHT the fold has left after the chrome the layout still needs;
 *    3. the WIDTH the room has left for the whole pair plus its two arrows.
 *  In landscape term 3 provably never binds against term 2 - a landscape
 *  viewport has w > h, and (term 3 - term 2) stays positive for every chrome
 *  in use here - but it is kept, because a min() that cannot bind costs one
 *  comparison and removes a whole class of "what if someone opens a 700x690
 *  window" defect. `_orch-r13-scale.mjs` re-measures it on every gate fold. */
const CAB_NATIVE_MAX = 520
/** 520/760 - the cabinet canvas' own aspect, i.e. how much WIDTH a pixel of
 *  free height buys. Written once; the CSS interpolates it. */
const CAB_ASPECT = 520 / 760
/** The chrome the FULL layout keeps outside the cabinet: root padding, the
 *  pack rail's fixed 100px box and the slot-code panel + keypad under the
 *  stage. MEASURED in r3 (blocker B1) and re-measured in r4; unchanged. */
const CHROME_FULL_PX = 250
/** ...and the chrome the COMPACT layout keeps: root padding, the slim top
 *  strip that carries the machine badge, the CUTSCENE key and the compliance
 *  line, and the pack rail. There is no keypad here - under the FULL threshold
 *  the cabinet canvas is below SLOT_PICK_MIN_CANVAS_PX anyway, so hand-picking
 *  is not offered and the panel that hosts it does not mount. */
const CHROME_COMPACT_PX = 148
/** THE ONE THRESHOLD. Viewport height at or above which the console carries
 *  its FULL content stack. r9 measured the fit: the stack first clears its
 *  plate at 754px with 0.17px of slack (a rounding accident, not a margin) and
 *  only reaches its -8px plateau at 763px; 768 is the first standard fold
 *  above that plateau and leaves the compliance line 12.53px. Unchanged from
 *  r9 - what changed is what happens BELOW it: the console gets a compact
 *  CONTENT tier instead of the layout being torn into loose cards. */
const CONSOLE_FULL_MIN_H = 768
/** The cabinet size the FULL tier has AT its own threshold. The COMPACT tier
 *  is capped here so the pair's SIZE is continuous across the tier switch and
 *  only the CONTENT steps: without it the compact chrome would hand a 767px
 *  fold a ~100px BIGGER cabinet than a 768px fold, i.e. the machine would
 *  shrink as the window grew - the exact non-monotonicity autisk rejected in
 *  r10. Derived, never typed. */
const CAB_TIER_CAP = (CONSOLE_FULL_MIN_H - CHROME_FULL_PX) * CAB_ASPECT
/** What the room keeps beside the pair on each side: a 44px turntable arrow,
 *  its 8px gap off the painted edge, and 12px of wall so the arrow is never
 *  flush to the viewport. */
const ARROW_BTN_PX = 44
const PAIR_ARROW_GAP_PX = 8
const PAIR_WALL_PX = 12
const PAIR_CHROME_W = 2 * (ARROW_BTN_PX + PAIR_ARROW_GAP_PX + PAIR_WALL_PX)
/** The pair's painted width, x --vend-cab: cabinet body's left edge to the
 *  console's right edge. */
const PAIR_W_RATIO = CONSOLE_LEFT + CONSOLE_GEOM.w - MACHINE_BODY.left
/** THE FLOOR UNDER THE SCALE, as the smallest cabinet canvas the COMPACT
 *  console can be drawn at and still hold the spec's hard minima.
 *
 *  THE STEPPER IS TWO ROWS HERE, and that is what makes the floor a HEIGHT
 *  floor instead of a width one. r5 built and rejected a two-row stepper on
 *  the measurement — but what it rejected was a 30px value box, i.e. a control
 *  under the 44px touch floor. The compact form does not shrink the control:
 *  the select takes the plate's FULL inner width at its own 44px height and
 *  the two keys share the row under it, each half the width and still 44px.
 *  It costs ~50px of console height per stepper and it buys the width floor
 *  down from 44 + 6 + value + 6 + 44 to 44 + 6 + 44, which is the difference
 *  between a 1024x600 laptop keeping its machine and losing it.
 *  So: width floor 44 + 6 + 44 of inner plus CONSOLE_PLATE_CHROME_PX of plate,
 *  height floor COMPACT_STACK_PX (BALANCE well · PACK PRICE · PACKS ·
 *  TOTAL/MAX WIN · VEND with the help key beside it · the reserved disclosure
 *  line). Both re-measured live by `_orch-r13-measure.mjs`; the height one
 *  binds, and it is the number the rotate gate is derived from. */
/** R15 · N2. The gap between the last digit of a money readout and the coin
 *  slot bolted beside it, in CSS px. A margin on a flex item, so it is the
 *  distance that is guaranteed rather than the padding that used to be
 *  reserved for it (autisk measured 2.67px of it left at 1024x600). */
const COIN_AIR_PX = 8
/** R15 · N1. The receipt chip grid's gap. Module-const (RG-C5) and shared by
 *  the row's own `gap` and the column arithmetic that balances it, so the two
 *  can never disagree about how wide a column is. */
const SETTLED_CHIP_GAP_PX = 8
/** R17 - item 1. The receipt chip's DEFAULT box floor. It is decoration - a
 *  chip is uniform because a row of equal boxes reads as a set - and it is what
 *  a narrow receipt is allowed to give up, because the thing that must never be
 *  given up is the chip's own text. Kept here rather than inline in PackChip so
 *  the layout that has to reason about it and the chip that paints it read the
 *  same number. */
const SETTLED_CHIP_MIN_W = 62
const CONSOLE_PLATE_CHROME_PX = 24
const CONSOLE_MIN_INNER_W = ARROW_BTN_PX * 2 + 6
const COMPACT_STACK_PX = 397
const CAB_COMPACT_MIN = Math.max(
  (CONSOLE_MIN_INNER_W + CONSOLE_PLATE_CHROME_PX) / CONSOLE_GEOM.w,
  COMPACT_STACK_PX / CONSOLE_GEOM.h,
)
/** ...and the viewport height that buys it. Under this the pair cannot be
 *  drawn attached at the 44px floor at all, and the ONLY fallback Tim allows
 *  is the rotate-to-portrait gate (SPEC-INKHW E3, `mobile-portrait-ui`) -
 *  never loose cards. Rounded UP to the whole pixel so the gate fires before
 *  the floor is crossed rather than one rounding after it. */
const ROTATE_MIN_H = Math.ceil(CAB_COMPACT_MIN / CAB_ASPECT + CHROME_COMPACT_PX)
/** ONE media query per mode, consumed by the React predicates AND by the CSS,
 *  so the DOM tree and the layout can never disagree about which mode a
 *  viewport is in (`_orch-r13-parity.mjs` sweeps every threshold 1px at a
 *  time). ATTACHED is the complement of portrait, so it is a two-part list and
 *  anything composed onto it has to distribute over BOTH parts - hence the
 *  helper rather than a string concat, which is how a single-query version
 *  would silently drop half the range. */
const MQ_PORTRAIT = '(max-width: 940px) and (orientation: portrait)'
const MQ_ATTACHED_PARTS = ['(min-width: 941px)', '(orientation: landscape)'] as const
function mqAttached(extra?: string): string {
  return MQ_ATTACHED_PARTS.map((p) => (extra ? `${p} and ${extra}` : p)).join(', ')
}
const MQ_ATTACHED = mqAttached()
const MQ_CONSOLE_COMPACT = mqAttached(`(max-height: ${CONSOLE_FULL_MIN_H - 0.02}px)`)
const MQ_ROTATE = `(orientation: landscape) and (max-height: ${ROTATE_MIN_H - 0.02}px)`
/** The enamel plate's face, declared once. */
const CARD_FACE_BG =
  'linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 46%, var(--sk-lo) 100%)'
/** R8 · N2. How much clear room the reveal overlays (settled receipt, rip
 *  cutscene) leave between their right edge and the console's left edge. The
 *  overlays are absolute children of `.vend-stage`, which is the cabinet
 *  COLUMN — and the console, at z 7, paints over them. Both overlays now stop
 *  at the console instead of sliding under it. */
const REVEAL_CONSOLE_GAP_PX = 10
/** R8 · N3. The help panel is the one long scroller in the game. Its cut edge
 *  gets a fade this long so a clipped line reads as "there is more" instead of
 *  as a sliced glyph, and the card's bottom padding is kept LONGER than the
 *  fade so the last line is fully opaque once the player reaches the end. */
const HELP_FADE_PX = 18
const HELP_PAD_BOTTOM_PX = 26
/** R10 · the TOP fade, mirroring the bottom one: with the header lifted out of
 *  the scroller the first line now passes under a hard cut edge instead of
 *  under the card's own padding, and an un-faded cut edge is the same glyph-
 *  slicing defect r8 fixed at the bottom. Same size, so the box reads
 *  symmetrical. */
const HELP_FADE_TOP_PX = 18
/** At or under this much overflow the scroller stops being a scrollport. See
 *  the `helpScrolls` measurement — a 1px residual is not content, it is
 *  rounding, and Windows answers it with a full scrollbar track. */
/** R16 · item 8. Raised from 2 to 8: autisk measured a 7px residual at
 *  1366x760 that was enough to summon the whole track for content the reader
 *  cannot reach anyway. The r10 rule ("round a rounding away") applied to the
 *  number the r10 build actually produces. */
const HELP_OVERFLOW_ROUND_PX = 8
/** The help panel's own scrollbar width, painted by the ::-webkit-scrollbar
 *  suite rather than by the platform (see the rule and R12 item 3). */
const HELP_SCROLLBAR_PX = 8
/** R16 · item 8. The scroller's right padding. The card gives the text 16px on
 *  the LEFT and gave it 0 on the right, so the copy ran into the 8px bar with
 *  no gutter at all. 14px leaves 6px of air between the last glyph and the
 *  thumb and reads symmetrical against the card's own 16. */
const HELP_PAD_RIGHT_PX = 14
/** R16 · item 5. The receipt body is the second long scroller in the game and
 *  it was the only one still wearing the platform's own bar: 15px of Windows
 *  chrome down a dark plaque, with a chip row sawn in half at the cut edge
 *  (measured at 1024x600, 20 packs). It gets the help panel's treatment —
 *  our own 8px thumb, both cut edges faded, and a bottom pad longer than the
 *  fade so the last row is whole once the reader reaches it. */
const RECEIPT_SCROLLBAR_PX = 8
/** R17 nit (autisk r16). 16px was enough to soften a cut and not enough to
 *  READ as one on a 35px chip row - the row under it looked dimmed rather than
 *  continued. 32px is two chip-rows' worth of gradient. */
const RECEIPT_FADE_PX = 32
const RECEIPT_PAD_BOTTOM_PX = 22
/** R16 · item 1 + 5. The gap kept between the bottom of any overlay that
 *  covers the machine (the rip cutscene, the settled receipt) and the top of
 *  the compliance line under it. The line is a legal claim: it is never
 *  translucently overprinted and never sliced by a card edge. */
const LEGAL_CLEAR_PX = 8
/** R16 · item 9. Portrait safe-area floor. env(safe-area-inset-*) is 0 in
 *  every browser the gates run in, so a rule written against env() alone is a
 *  rule that is never exercised: the top strip's wordmark measured a glyph box
 *  1.5px ABOVE y=0. The inset is max(this, env()), so the clearance is real on
 *  a notchless device and grows to the notch on a real one. */
const SAFE_TOP_PX = 4
const SAFE_BOTTOM_PX = 3
/** ── R16 · item 3 · THE MONEY WELLS ARE SIZED FOR THE WORST CASE ──────────
 *  Not for the number that happens to be showing. The console's two readouts
 *  shared their row 50/50 and the digits took whatever that left: at 1024x600
 *  the well is 64px of client width and HARD x 20 packs x 10.00 writes
 *  "200000.00" at 81px, so 25.06px of amber painted straight over the well's
 *  rim and out onto the cream plate (jesse's RED; reproduced at 1024x600,
 *  1366x760, 1280x720, 900x700 and 1366x768).
 *  The two facts are not the same width and never were: TOTAL tops out at
 *  20 x 10.00 = "200.00" and MAX WIN at 20 x 10.00 x 1000 = "200000.00". So
 *  the row is split by what each fact CAN say, and the split is a CONSTANT —
 *  it does not move when the value does (RG-C5: geometry never reads a
 *  number). Tracking is spent first, exactly as the stepper wells already do
 *  (R8 · N1): five monospace digits are already a grid and the label above
 *  carries the unit, so 0.08em buys nothing here and costs 0.96px per glyph.
 *  Advance is Geist Mono's 0.6em at the wells' 12px, which is the size the
 *  spec floors money digits at and the size they keep. */
const MONEY_CH_PX = 12 * 0.6
/** R20. These two are the totals row's SPLIT basis - how the fixed row is
 *  shared between the two wells - and nothing more. Until r20 they were also
 *  the promise that the widest string fits at the authored size, which held
 *  only because the typed price was capped at 10.00. With the cap gone the
 *  worst case is a function of the BALANCE x MAX_PACKS x the armed tier's top
 *  multiplier (worstCaseTotals() below, published on the row as data-worst-*)
 *  and it is MoneyLed that guarantees the fit, string by string. The split is
 *  kept at r16's numbers because the compact tier is FROZEN (A/B: 0 boxes
 *  moved) and on the wide tier the columns are equal anyway. */
const TOTAL_MAX_CHARS = 6
const MAXWIN_MAX_CHARS = 9
/** R20. The true worst case the two totals wells can be asked to show, from
 *  the state that bounds it: the provider clamps a typed price to the balance,
 *  the pack count to MAX_PACKS, and the armed machine's table tops out at its
 *  own multiplier. Presentation only (a gate anchor + the fit's contract);
 *  no money path reads it. */
function worstCaseTotals(
  balanceLamports: bigint,
  tier: VendingTierId,
): { total: string; maxWin: string } {
  const total = balanceLamports * BigInt(MAX_PACKS)
  const maxWin = (total * PACK_MAX_MULTIPLIER_BPS_BY_TIER[tier]) / ONE_X_BPS
  return { total: formatUsdc(total), maxWin: formatUsdc(maxWin) }
}
/** Well chrome = padding both sides + the 1.5px rim both sides. */
const WELL_PAD_FULL = 8
const WELL_PAD_COMPACT = 4
const WELL_RIM_PX = 3
/** R16 - items 1 + 5. How much of the stage's floor an overlay has to leave
 *  alone: the distance from the stage's own bottom edge up to the top of the
 *  compliance line, plus its clearance. Walked through offsetTop/offsetParent
 *  rather than rects, so the opening camera's transform cannot scale it. */
function legalReserve(el: HTMLElement | null, stage: HTMLElement | null): number {
  if (!el || !stage) return 0
  let y = 0
  let n: HTMLElement | null = el
  while (n && n !== stage) {
    y += n.offsetTop
    n = n.offsetParent as HTMLElement | null
  }
  if (n !== stage) return 0
  return Math.max(0, Math.ceil(stage.offsetHeight - y) + LEGAL_CLEAR_PX)
}

const totBasis = (chars: number, pad: number): number =>
  Math.ceil(chars * MONEY_CH_PX + pad * 2 + WELL_RIM_PX)
/** The gap between the two totals columns. 4px on both tiers now (was 6): the
 *  2px is the difference between 2.9px of slack at the tightest fold and
 *  0.9px, and a gap is the cheapest thing on the row to spend. */
const TOTALS_GAP_PX = 4

/** Turntable geometry: machines stand on a circle of this radius (px) and the
 *  plateau rotates 120° per step — the two background machines stay visible. */
const TURNTABLE_RADIUS = 305

/* ── R6 · THE CONTACT SHADOW (autisk r4 finding 1) ────────────────────────────
   The dark ellipse under the machine was `.vend-plateau`, an absolutely placed
   disc anchored to the STAGE box: `bottom: 26px`, `left/right: -14%`. The stage
   is the whole machine COLUMN (cabinet + rail + code panel), so the disc sat at
   the bottom of the column, not under the cabinet — and its width was a share
   of the column, not of the machine. Measured on HEAD (`_orch-r6-shadow.mjs`):

     852x393   feet y=230  disc y=293  -> 63px BELOW the feet, 302px wide vs a
                                          136px cabinet body (2.22x)
     360x740   feet y=419  disc y=459  -> 40px below,          338 vs 221 (1.53x)
     1440x900  feet y=630  disc y=800  -> 170px below,         808 vs 373 (2.17x)

   So it detached everywhere and ballooned wherever the column was tall relative
   to the machine — which is exactly the min-cover (k>1) viewports autisk caught
   it on, but the plate's own scale was never the cause. The painted plate is
   INNOCENT: a per-pixel luminance profile of both t12 PNGs down the alcove
   centre from the floor line to the plate's bottom edge reads 150-196 (wide)
   and 121-188 (portrait) with only tile-grout dips — there is no painted
   shadow ellipse in the art to mask or offset, so neither of the two options in
   the brief (mask the painted ellipse / offset the plate pin) applies. The pins
   stay untouched and the alcove floor line still lands on the feet.

   The shadow is therefore re-anchored to the CABINET, in the cabinet's own
   coordinate space and with no measurement round-trip: it is drawn inside a
   TRACK box that carries the exact same width rules and aspect ratio as
   `.vend-turntable` and sits in the same place in the same parent, so every
   number below is a fraction of the 520x760 machine canvas and tracks the
   machine on every viewport by construction. */
/** The cabinet's FEET inside the canvas box, as a fraction of its HEIGHT
 *  (mirror of VendingMachineCanvas' BODY.y + BODY.h = 718 of 760). */
const SHADOW_FEET = (18 + 700) / 760
/** How far the shadow spreads past the object it belongs to, per side, as a
 *  fraction of that object's width. 0.11 keeps the single-cabinet shadow at
 *  1.22x the cabinet body — inside the 1.3x ceiling autisk asked for. */
const SHADOW_BLEED = 0.11
/** Ellipse height as a fraction of the cabinet BODY width. The floor recedes
 *  at a fixed painted perspective, so the depth follows the machine's width,
 *  not the width of whatever is standing on it: the pair's shadow is longer,
 *  never deeper. */
const SHADOW_DEPTH = 0.13
/** The slice of its own height the ellipse hides behind the base, so it reads
 *  as CONTACT rather than as a disc parked in front of the machine. Small on
 *  purpose: it is what keeps the shadow's top edge within a few px of the feet
 *  on every viewport (3.9px at 1440x900, 2.3px at 360x740, 1.4px at 852x393). */
const SHADOW_TUCK = 0.08
/** Ellipse height as a fraction of the canvas box HEIGHT (the box is 520x760,
 *  so a width fraction converts by 520/760). */
const SHADOW_H = SHADOW_DEPTH * MACHINE_BODY.width * (520 / 760)
const SHADOW_TOP = SHADOW_FEET - SHADOW_TUCK * SHADOW_H
/** Left edge + width of the shadow under a span, x the canvas box WIDTH. */
function shadowSpan(left: number, right: number): { left: number; w: number } {
  const w = right - left
  return { left: left - SHADOW_BLEED * w, w: w * (1 + 2 * SHADOW_BLEED) }
}
/** Cabinet alone (portrait + compact landscape). */
const SHADOW_CABINET = shadowSpan(MACHINE_BODY.left, MACHINE_BODY.left + MACHINE_BODY.width)
/** Cabinet + bolted side console (the pair's shared shadow, SPEC-INKHW D1). */
const SHADOW_PAIR = shadowSpan(MACHINE_BODY.left, CONSOLE_LEFT + CONSOLE_GEOM.w)
const pctOf = (n: number): string => `${(n * 100).toFixed(4)}%`

/** Slot-pick TOUCH FLOOR. The pick overlay's hit-cells are percent-positioned
 *  against the machine canvas (5 columns across the glass), so a cell's width
 *  is a fixed fraction of the canvas CSS width. 337px is the measured width at
 *  which the narrowest cell still clears the 44px touch minimum — below it the
 *  feature is NOT OFFERED rather than offered too small (SPEC-PORTRAIT-0831
 *  "never below 337px canvas width", learning 18). */
const SLOT_PICK_MIN_CANVAS_PX = 337
/** R6 · the code keypad's own geometry, as the numbers the CSS below actually
 *  declares (`.vend-key` min-width / `.vend-keypad` gap / `.vend-keypad-gap`).
 *  They live here because the RENDER has to know them: a key that would not
 *  fit WHOLE on the panel's line is not painted at all (finding 5). Change one
 *  of the three and change it in both places — they are asserted against the
 *  live rects by the r6 keypad probe, so a drift fails a gate rather than
 *  quietly slicing a glyph again. */
const KEYPAD_KEY_PX = 44
const KEYPAD_GAP_PX = 6
const KEYPAD_SEP_PX = 10
/* ── R19 · A1 + A4 · THE PAIR SCALES WITH THE FOLD, AND THE CODE PLATES
   BECOME THE THIRD PANEL ────────────────────────────────────────────────────
   Tim, 2026-09-03, on the desktop build: "op desktop versie heb je heel veel
   ruimte, alignment is nog niet goed."  Measured (autisk, r17 dist): the pair
   freezes at 721x700 above 1010px of viewport height because --vend-cab is
   capped at the canvas' NATIVE 520, so at 2560x1440 the game occupied 13.7% of
   the screen with 456px of dead floor under it; and the ENTER CODE readout and
   the SLOT CODE keypad were stacked UNDER the pair, 80px inboard of its painted
   edges, in two plates that cost 190px of the vertical budget the cabinet was
   starving for.

   THREE CONSTANTS, and the arithmetic that ties them.

   1. CAB_CSS_MAX — the cabinet canvas is allowed to be drawn LONGER than its
      520px native art. It is a CSS LENGTH, not a transform (the r13 law: a
      scaled wrapper puts a 44px key under the touch floor and resamples the
      canvas' backing store). The canvas answers by SUPERSAMPLING instead — see
      the CAB_RENDER_SS note in VendingMachineCanvas — so nothing is ever an
      upscaled 520px bitmap. 780 = 1.5x native, which is exactly the factor the
      2x-capped backing store can serve at >= 1.33 device px per CSS px.
   2. CHROME_WIDE_PX — what the WIDE layout keeps outside the cabinet once the
      two stacked plates are GONE from under it: root padding (16 + 20), the
      status rail's reserve (RAIL_WIDE_H + its 10px margin) and 6px of slack.
      Deliberately NOT CHROME_FULL_PX: that constant also derives CAB_TIER_CAP,
      which sizes every COMPACT fold, and the compact tier must stay pixel-
      identical to r18. Two layouts, two chromes, one cap that only one of them
      feeds.
   3. CODE_PLATE_W / CODE_PLATE_GAP — the third plate. Its width is arithmetic,
      not taste: the widest keypad row is the five COLUMN keys at the 44px touch
      floor with their gaps (5*44 + 4*6 = 244) plus the plate's own chrome
      (2 x 10 of padding + 2 x 2 of ink line). Nine keys in TWO rows is what
      makes a 268px column hold the whole keypad, which is what lets a 1366x768
      laptop have all five columns painted for the first time (Tim call h).

   WHEN THE THIRD PLATE IS BUILT. The condition Tim's brief states is "the
   pair's right gutter is >= the plate width + margins", and written against the
   scale expression that is exactly: the WIDTH term of --vend-cab, evaluated
   with the plate reserved, must not be the binding term. If it binds, taking
   the plate would SHRINK the machine to pay for it, which is the opposite of
   this round. Both sides are pure functions of (vw, vh) — never of the measured
   cabinet — so there is no feedback loop between "how big is the pair" and
   "does the pair have room for a plate". */
const CAB_CSS_MAX = 780
/** The middle term of the cap: the pair may take 62% of the fold's height
 *  before the hard 780 stops it. Below 520 the cap floors at the native size,
 *  so every fold that already rendered at native still does. */
const CAB_FOLD_VH = 62
/** The status rail's reserve on the WIDE layout. The rail is a status band
 *  there and nothing else — the ENTER CODE row and its hint have moved into
 *  the third plate — so the 100px box it held for them (autisk C1: an empty
 *  band keeping a 100px box) collapses to one chip row. Constant across every
 *  phase, because the cabinet's size is derived from it. */
const RAIL_WIDE_H = 56
const CHROME_WIDE_PX = 16 + 20 + RAIL_WIDE_H + 10 + 6
/** The third plate: 5 column keys at the touch floor, their gaps, and the
 *  plate's own padding + ink line. */
const CODE_PLATE_W = SLOT_COLUMNS * KEYPAD_KEY_PX + (SLOT_COLUMNS - 1) * KEYPAD_GAP_PX + 24
/** ...and the seam between the console's right edge and that plate. R19c
 *  (autisk blocker 3): the seam HOLDS the right turntable arrow. The arrows
 *  rotate the MACHINE, so both sit at PAIR_ARROW_GAP_PX from the pair's own
 *  painted edges (◀ off the cabinet body, ▶ off the console) - r19b put ▶ past
 *  the plate, 292px from the console it turns while ◀ sat 8px from the
 *  cabinet. The plate stands beyond the arrow with the old 16px joint. */
const CODE_PLATE_ARROW_AIR_PX = 16
const CODE_PLATE_GAP = PAIR_ARROW_GAP_PX + ARROW_BTN_PX + CODE_PLATE_ARROW_AIR_PX
/** R19c · item 6 · THE PAIR IS CENTRED, NOT THE STAGE BOX. What the stage
 *  mounts under the canvas on a wide fold: the 10px gap and the status rail. */
const STAGE_BELOW_CANVAS_PX = 10 + RAIL_WIDE_H
/** The cabinet BODY's centre sits 12/760 of the canvas above the canvas'
 *  centre (body 18..718 in a 760 canvas), i.e. 24/520 x --vend-cab has to be
 *  added to a top margin that is centred as a whole. Plus the root's 16/20
 *  padding asymmetry (4px, halved by the centring). */
const STAGE_CENTRE_MARGIN_FRAC = 24 / 520
const STAGE_CENTRE_MARGIN_PX = STAGE_BELOW_CANVAS_PX + 4
/** ORCHESTRATOR-CALL LCENTRECOST (r19c): the margin is NEVER paid for out of
 *  the cabinet. It is clamped to the fold's height SLACK (what is left of
 *  100dvh after CHROME_WIDE_PX and the canvas), so a height-bound fold keeps
 *  its r19b cabinet and its r19b ~50px-high pair, and a capped fold (2560:
 *  cab 780, 192px of slack) gets the pair centred for free. */
/** R19c · item 1 · THE RECEIPT SCALES WITH THE CABINET. r17's card on the
 *  native 520 cabinet: 437 wide (body 436), 307 tall, top 281.5px under the
 *  canvas top, 125px above the plateau. Those proportions are the reference;
 *  the card is that design scaled by --vend-cs (= cab/520, floored at 1 so no
 *  fold paints glyphs under their authored size), centred on the cabinet BODY
 *  and seated 1-2% inside its painted edges (autisk C2: the r17 card hung 2.5px
 *  over the cabinet). Painted width in UNSCALED px: 0.98 x 436 (border-box). */
const SETTLED_CARD_BOTTOM_FRAC = 588.5 / 520
const SETTLED_CARD_BODY_SHARE = 0.98
const SETTLED_CARD_W_PX = Math.round(SETTLED_CARD_BODY_SHARE * 436)
/* (R19c: the plate's hint row is no longer declared - the hint is mounted in
   every phase on the plate, so the row is content-sized; CODE_PLATE_HINT_H is
   gone with it.) */
/** R19 · B5. How far inside its own plate a control is seated, on every plate
 *  on the machine. It was 11px in the status band (10 of padding + a 1px
 *  border) and 12px on the code panel (10 + a 2px ink line), so two plates
 *  stacked under the same pair disagreed about their own left edge by a pixel.
 *  One number; each plate subtracts its own border from it. */
const PLATE_INSET_PX = 12
/** R20 · TASK B. The URL flag that builds the TALL third plate (?plate=tall)
 *  and the plate's bottom padding in that mode: the fastener pair (6px in,
 *  9px across) sits in it, the ledger well stops above it. */
const PLATE_TALL_FLAG = 'tall'
const PLATE_TALL_FOOT_PAD_PX = 21
/** R19 · B6. ONE size for every KEY FACE on the machine — the keypad's A-D
 *  and 1-5, CLEAR, the help key's "?" and the stepper keys. It was four sizes
 *  (14 / 12 / 16 / 11) on caps that are all the same 44px atom, which is the
 *  kind of difference that reads as an accident rather than a hierarchy.
 *  13px is the size that holds every face: measured against the narrowest cap
 *  that carries a WORD rather than a glyph (see TIER_KEY_FACE_PX). LABELS are
 *  not key faces and stay at 12px. */
const KEY_FACE_PX = 13
/** ...except the three machine keys, whose cap has to hold "MEDIUM" inside a
 *  third of the console's inner width. On the narrowest FULL fold that has no
 *  third plate the plate is 164px, so a cap is 51.4px and 13px Geist Mono
 *  ("MEDIUM" = 6 x 7.8 + 6 of padding = 52.8) does not go. 12px does, with
 *  2.2px to spare, and it is the one face on the machine that is allowed to
 *  differ because it is the one face that is a WORD in a cap sized by three. */
const TIER_KEY_FACE_PX = 12
/** How much of the viewport width the wide arrangement spends on things that
 *  are not the pair: the two turntable arrows and their walls (PAIR_CHROME_W)
 *  plus the third plate and its seam. */
const WIDE_SIDE_CHROME = PAIR_CHROME_W + CODE_PLATE_GAP + CODE_PLATE_W
/** THE PREDICATE. True when the third plate can be built WITHOUT costing the
 *  pair a pixel — i.e. when the width term of the wide scale expression is not
 *  the binding one. Pure (vw, vh); see the block note above. */
function wideFoldFor(vw: number, vh: number): boolean {
  if (vh < CONSOLE_FULL_MIN_H) return false
  const heightBound = Math.min(
    Math.min(CAB_CSS_MAX, Math.max(CAB_NATIVE_MAX, (vh * CAB_FOLD_VH) / 100)),
    (vh - CHROME_WIDE_PX) * CAB_ASPECT,
  )
  return (vw - WIDE_SIDE_CHROME) / PAIR_W_RATIO >= heightBound
}
/* ── R19 · B1 (orchestrator correction) · THE CONSOLE IS SIX GROUPS ─────────
   The first r19 pass spent the FULL tier's surplus with space-between across
   the whole 13-child stack, which put 60-100px between a label and the well it
   labels. The plate is read as GROUPS — nameplate · BALANCE · machine keys +
   caption · the price/packs/totals SUB-PLATE · VEND · the foot (CUTSCENE, ?,
   legal) — and only the air BETWEEN groups is allowed to grow, to
   CONSOLE_AIR_MAX_PX; past that the surplus goes to the two edge spacers, i.e.
   symmetric top/bottom padding. Inside a group the rhythm is fixed at
   CONSOLE_GROUP_GAP_PX.
   The wrapper is CONDITIONAL on the tier: the compact console is frozen this
   round (A/B against HEAD, 0 boxes moved), so there it renders its children
   bare and the DOM is byte-for-byte the r18 one. Module-level component, so
   React keeps the subtree (the PACK PRICE input's draft state) across renders. */
const CONSOLE_GROUP_GAP_PX = 6
/** The most air two neighbouring groups may take before the surplus is sent to
 *  the plate's top and bottom instead. Includes the group gap itself. */
/** R19b. The plate's fixed edge air (above the nameplate, below the legal
 *  line) on the FULL tier — the same order as the compact tier's 8px padding
 *  plus its first gap, read as one number. Fixed, so the nameplate hangs from
 *  the top fasteners and the foot sits on the bottom ones. */
const CONSOLE_EDGE_AIR_PX = 20
/** R19b. The inter-group air cap as a fraction of --vend-cab: 47px at the
 *  native 520, 70px at the 780 ceiling. Any surplus past it splits to the
 *  edges (safe center). */
const CONSOLE_AIR_MAX_FRAC = 0.09
/** R19b · TYPE SCALE. FULL-tier type grows with the cabinet: 1.0 at the native
 *  520, TYPE_SCALE_MAX at the 780 ceiling, linear between — a WORD on a 780px
 *  machine should not be set at the size it was drawn for a 520px one.
 *  tan(atan2(len, len)) is the CSS idiom for dividing two lengths into a
 *  number. Rows that cannot take the full factor without a wrap change take a
 *  fraction of it (see the *_SHARE consts). */
const TYPE_SCALE_MAX = 1.3
const TYPE_SCALE_SLOPE = (TYPE_SCALE_MAX - 1) / (780 / 520 - 1)
function ConsoleGroup({
  wrap,
  className,
  children,
}: {
  wrap: boolean
  className?: string
  children: React.ReactNode
}): React.ReactElement {
  if (!wrap) return <>{children}</>
  return <div className={`vend-console-group${className ? ` ${className}` : ''}`}>{children}</div>
}
/** Turntable arrow: its resting offset on the stage edge (negative = overhangs
 *  the cabinet), and the closest it may ever come to the viewport edge. */
const ARROW_REST_INSET = -8
const ARROW_MIN_EDGE = 14

const EMPTY_PACKS: readonly PackResult[] = []
/** DOM chip pop is delayed to the canvas bay-landing beat
 *  (coil + chamber fall + hidden beat + bay drop). */
const CHIP_SYNC_MS = 880
/** R14 · B1. How long the pack conveyor's left edge takes to fade out. Wide
 *  enough that a chip sliding under it reads as "there are more behind this
 *  one" rather than as a sliced box (the same argument HELP_FADE_PX makes on
 *  the help scroller, at the same weight), narrow enough that it never touches
 *  the newest chip on the narrowest rail this game draws. */
const CHIPSTRIP_FADE_PX = 26
/** R17 nit. The conveyor's trailing edge, where the newest chip lands. */
const CHIPSTRIP_FADE_R_PX = 6
/** R14 · R3. One pulse of the tier badge's LED ring when the turntable turns.
 *  Module const, identical for every machine (RG-C5), and inside the 400ms
 *  jesse asked for, so the acknowledgement lands while the eye is still moving
 *  back from the arrow it just pressed. */
const TIER_BADGE_PULSE_MS = 340

/** Pure presentation map packIndex → physical vend slot for the OPTIONAL
 *  slot-pick feature. The first `min(selected, packCount)` packs vend from the
 *  chosen slots in selection order; the rest auto-fill the lowest UNUSED slots
 *  (never reusing a slot vended this round) — exactly today's 0,1,2… order when
 *  nothing is picked. Rolls/reveal-order/receipt never see this (money law). */
function computeSlotOrder(selected: readonly number[], packCount: number): number[] {
  const order: number[] = []
  const used = new Set<number>()
  const k = Math.min(selected.length, packCount)
  for (let i = 0; i < k; i++) {
    order.push(selected[i]!)
    used.add(selected[i]!)
  }
  let auto = 0
  for (let i = k; i < packCount; i++) {
    while (used.has(auto)) auto++
    order.push(auto)
    used.add(auto)
    auto++
  }
  return order
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = (e: MediaQueryListEvent): void => setReduced(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

// ── Small building blocks ───────────────────────────────────────────────────

/** `dark` keeps the pre-INK-HARDWARE plaque material. It exists for exactly
 *  one caller: the SETTLED receipt overlay. That surface is not dashboard
 *  hardware — it is the round's verdict, it floats over the dimmed machine,
 *  and its whole colour system is RG-C2 semantics (gold ONLY on a net win,
 *  neutral otherwise) measured against a dark ground. Repainting it cream
 *  turned "PAID OUT / 1.50 / NET -1.50" into pale grey on cream, caught in the
 *  first settled render. SPEC-INKHW B scopes the cream tokens to the console
 *  (Card/Label/btnBase/select/CTA); the receipt and the rip cutscene keep the
 *  register they were contrast-tuned in, and re-materialising them is its own
 *  round with its own RG-C2 re-measure. */
function Card({
  children,
  style,
  className,
  dark = false,
}: {
  children: React.ReactNode
  style?: React.CSSProperties
  className?: string
  dark?: boolean
}): React.ReactElement {
  if (dark) {
    return (
      <div
        className={`vend-card vend-card-dark${className ? ` ${className}` : ''}`}
        style={{
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(180deg, #191d25 0%, #10141a 100%)',
          border: `2px solid ${T.ink}`,
          borderRadius: 12,
          padding: '16px 16px 14px',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.4), 0 8px 18px rgba(0,0,0,0.4)',
          ...style,
        }}
      >
        <span
          aria-hidden
          style={{
            position: 'absolute',
            top: 0,
            left: 14,
            right: 14,
            height: 2,
            borderRadius: 1,
            background: 'var(--tier-led, rgba(0,240,255,0.5))',
            opacity: 0.45,
            // R7 · blocker 1: --tier-led is a registered <color> now and eases
            // on the root. A local `background 700ms` on top of that would
            // restart every frame and smear the seam past the turntable.
          }}
        />
        {children}
      </div>
    )
  }
  return (
    <div
      className={`vend-card${className ? ` ${className}` : ''}`}
      style={{
        position: 'relative',
        overflow: 'hidden',
        // CREAM ENAMEL PLATE (SPEC-INKHW B). Opaque by construction: the old
        // card was a translucent dark glass and the painted room read straight
        // through it (the canteen clock sat inside the console column). An
        // enamel plate bolted to a machine does not let the wall through.
        // The generated per-tier panel ART is deliberately gone — it was dark
        // mural work, and the panel is now the machine's own cream body.
        background: CARD_FACE_BG,
        border: '2px solid var(--sk-line)',
        borderRadius: 12,
        padding: '16px 16px 14px',
        color: 'var(--sk-ink)',
        // Inset bevel: a lit top lip and a shadowed bottom lip on the plate
        // itself, then the plate's own drop shadow onto the room.
        boxShadow: [
          `inset 0 2px 0 ${SKIN_LIP}`,
          'inset 0 -3px 4px var(--sk-shade)',
          'inset 2px 0 3px rgba(255,255,255,0.35)',
          '0 6px 16px rgba(0,0,0,0.45)',
        ].join(', '),
        ...style,
      }}
    >
      {/* Armed-machine LED seam — the ONLY thing on this plate that changes
          with the turntable (sea-green TIDE / silver-blue STORM / ember
          OBSIDIAN). It sits in a shallow dark groove so it reads as a lamp
          under the lip rather than a coloured line drawn on the enamel. */}
      <span
        aria-hidden
        style={{
          position: 'absolute',
          top: 5,
          left: 14,
          right: 14,
          height: 3,
          borderRadius: 2,
          background: 'var(--tier-led, #00F0FF)',
          boxShadow: '0 0 7px var(--tier-led, #00F0FF), inset 0 1px 1px rgba(0,0,0,0.35)',
          opacity: 0.8,
          // R7 · blocker 1: the variable carries the ease (see SKIN_COLOR_VARS);
          // this also finally eases the box-shadow glow, which never could.
        }}
      />
      {/* Inner hairline: the enamel's stamped edge, ink not gold. */}
      <span
        aria-hidden
        style={{
          position: 'absolute',
          inset: 4,
          borderRadius: 8,
          border: '1px solid var(--tier-frame, rgba(23,25,28,0.16))',
          pointerEvents: 'none',
        }}
      />
      {/* TWO corner screws (the existing rivet idiom, now cream hardware with
          an ink slot — the cabinet's own fastener). */}
      {[{ left: 7 }, { right: 7 }].map((pos, i) => (
        <span
          key={i}
          aria-hidden
          className="vend-screw"
          style={{ position: 'absolute', top: 7, ...pos }}
        />
      ))}
      {/* ONE ink doodle accent per panel (the mural's tally idiom), bottom
          right, faint enough that it is texture and never competes with a
          label. Max one, by construction: it lives here, not in the callers. */}
      <span aria-hidden className="vend-doodle" />
      {children}
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <div
      className="vend-label"
      style={{
        fontFamily: T.mono,
        // 12px floor: an always-on label never renders smaller than this
        // (F7 — the old 11px card labels read as texture, not words).
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: '0.14em',
        // Ink on cream: 13.20:1, so the section headers stop being decorative
        // gold-on-dark and become the stamped legend of a machine panel.
        color: `var(--tier-label, var(--sk-ink))`,
        marginBottom: 10,
        paddingBottom: 6,
        borderBottom: '1px solid var(--sk-deep)',
      }}
    >
      {children}
    </div>
  )
}

/** A MECHANICAL CREAM KEY (SPEC-INKHW B, Tim's law 1: clarity of what is
 *  pressable beats decor). Deep bevel — a 3px hard underside plus a lit top
 *  lip — so the key visibly stands PROUD of the plate; the pressed state is
 *  the `.vend-hwkey:active` rule in the sheet, which collapses the underside
 *  and drops the cap 2px. 44px targets are unchanged. */
/** MONEY DIGITS = AMBER LED IN A RECESSED WELL (SPEC-INKHW B). No new font —
 *  Geist Mono is the brand's number face and stays; the LED read comes from
 *  the amber, the tracking, the soft bloom and the dark inset the digits sit
 *  in. 10.81:1 on the well, and never below 12px. `coin` adds the BALANCE
 *  well's coin-slot detail from the board. */
function Led({
  children,
  size = 15,
  coin = false,
  className,
  style,
}: {
  children: React.ReactNode
  size?: number
  coin?: boolean
  className?: string
  style?: React.CSSProperties
}): React.ReactElement {
  return (
    <span
      className={`vend-ledwell${coin ? ' has-coin' : ''}${className ? ` ${className}` : ''}`}
      /* R20: the authored size x the fit factor MoneyLed publishes (1 for a
         plain Led, so nothing else on the machine changes size). The
         !important tier rules multiply by the same var. */
      style={{ fontSize: `calc(${size}px * var(--vend-fit, 1))`, ...style }}
    >
      {children}
      {coin && <span aria-hidden className="vend-coinslot" />}
    </span>
  )
}

/* ── R20 · TASK A · FIT-TO-WELL ──────────────────────────────────────────────
   The typed price has no UI cap any more, so a money well can be asked to show
   "20000000.00" (balance 1000 x 20 packs x HARD's 1000x) in a box that was cut
   for "200000.00". The well does not grow (the split is frozen, see
   TOTAL_MAX_CHARS) and the row does not blank-fill: the STRING is measured in
   the well's own font (canvas measureText at the natural size, tracking added
   per glyph) against the well's inner width, and the type steps down to the
   largest size that fits, floored at FIT_FLOOR_PX - the same 11px every other
   face on the machine is censused against. If even the floor cannot hold it
   the readout falls back to the compact money form (formatUsdcCompact:
   "20.0M"; the unit label beside the well is unchanged). Which wells hit the
   fallback on which folds is a MEASURED fact reported per round, not a
   surprise: at 1024x600 the MAX WIN well is 68px inside its rims and the
   TOTAL well 47px, so the worst case reads "20.0M" and "20.0K" there and full
   digits everywhere else.
   The fit is geometry answering a string's WIDTH; it reads nothing about wins,
   streaks or session (RG-C5) and applies identically to a stake and a payout.
   'self' measures the well's own content box (the totals and BALANCE wells are
   flex items with a px basis or min-width:0, so their box is the row's, not
   the string's); 'row' measures the room the PARENT row leaves beside the
   well's same-line siblings (the VEND key, whose well is content-sized). */
const FIT_FLOOR_PX = 11
/** The compact units, largest first. 6-decimal lamports. */
const COMPACT_MONEY_UNITS: readonly { div: bigint; suffix: string }[] = [
  { div: 1_000_000_000_000_000n, suffix: 'B' },
  { div: 1_000_000_000_000n, suffix: 'M' },
  { div: 1_000_000_000n, suffix: 'K' },
]
/** "20.0M" / "2.5K": one decimal, rounded DOWN, or null under 1,000. */
function formatUsdcCompact(lamports: bigint): string | null {
  const neg = lamports < 0n
  const abs = neg ? -lamports : lamports
  for (const u of COMPACT_MONEY_UNITS) {
    if (abs >= u.div) {
      const whole = abs / u.div
      const tenth = (abs % u.div) / (u.div / 10n)
      return `${neg ? '-' : ''}${whole}.${tenth}${u.suffix}`
    }
  }
  return null
}
let fitCtx: CanvasRenderingContext2D | null = null
function measureRun(text: string, cs: CSSStyleDeclaration, fontPx: number, trackingPx: number): number {
  if (!fitCtx) fitCtx = document.createElement('canvas').getContext('2d')
  if (!fitCtx) return 0
  fitCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${fontPx}px ${cs.fontFamily}`
  return fitCtx.measureText(text).width + trackingPx * text.length
}
type FitAvail = 'self' | 'row'
/** Horizontal chrome (border + padding) of an element, layout px. */
function hChrome(cs: CSSStyleDeclaration): number {
  return (
    parseFloat(cs.borderLeftWidth) +
    parseFloat(cs.borderRightWidth) +
    parseFloat(cs.paddingLeft) +
    parseFloat(cs.paddingRight)
  )
}
/** Content width in LAYOUT px from the computed style - never from a client
 *  rect. The opening camera is a transform on an ancestor, and a rect taken
 *  mid-dolly is the box scaled down: a fit computed from it shrinks a readout
 *  that fits and never recovers, because a transform ending does not resize
 *  anything a ResizeObserver watches (the r19 "transform-scale trap"). */
function contentWidthPx(el: Element): number {
  const cs = getComputedStyle(el)
  const w = parseFloat(cs.width)
  if (Number.isNaN(w)) return 0
  return cs.boxSizing === 'border-box' ? w - hChrome(cs) : w
}
function fitAvailPx(el: HTMLElement, mode: FitAvail): number {
  if (mode === 'self') return contentWidthPx(el)
  const par = el.parentElement
  if (!par) return 0
  const pcs = getComputedStyle(par)
  let room = contentWidthPx(par)
  const gap = parseFloat(pcs.columnGap) || 0
  const me = el.getBoundingClientRect()
  for (const sib of Array.from(par.children)) {
    if (sib === el) continue
    const scs = getComputedStyle(sib)
    if (scs.position === 'absolute' || scs.position === 'fixed' || scs.display === 'none') continue
    const r = sib.getBoundingClientRect()
    // same line as the well? (rects compare transform-invariantly)
    if (r.width <= 0 || r.bottom <= me.top || r.top >= me.bottom) continue
    const sw = parseFloat(scs.width)
    room -= (Number.isNaN(sw) ? 0 : sw) + (parseFloat(scs.marginLeft) || 0) + (parseFloat(scs.marginRight) || 0) + gap
  }
  return room - hChrome(getComputedStyle(el))
}
/** The fit itself, shared by the console wells (MoneyLed) and the receipt's
 *  hero lines (FitLine). Returns the factor to multiply the authored size by
 *  and whether the compact form (if any) is the one to show. */
function useFitRun(
  ref: React.RefObject<HTMLElement | null>,
  full: string,
  short: string | null,
  avail: FitAvail,
): { fit: number; compact: boolean } {
  const [fit, setFit] = useState(1)
  const fitRef = useRef(1)
  const [compact, setCompact] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let alive = true
    const run = (): void => {
      if (!alive) return
      const cs = getComputedStyle(el)
      const cur = parseFloat(cs.fontSize)
      if (!cur) return
      const natural = cur / fitRef.current
      const trackingNat = ((parseFloat(cs.letterSpacing) || 0) * natural) / cur
      const room = fitAvailPx(el, avail)
      if (room <= 0) return
      const wFull = measureRun(full, cs, natural, trackingNat)
      let nextCompact = false
      let k = 1
      if (wFull > room) {
        k = room / wFull
        if (natural * k < FIT_FLOOR_PX) {
          if (short !== null) {
            nextCompact = true
            const wShort = measureRun(short, cs, natural, trackingNat)
            k = wShort > room ? Math.max(FIT_FLOOR_PX / natural, room / wShort) : 1
          } else {
            k = FIT_FLOOR_PX / natural
          }
        }
      }
      k = Math.min(1, Math.floor(k * 1000) / 1000)
      if (Math.abs(k - fitRef.current) > 0.0005) {
        fitRef.current = k
        setFit(k)
      }
      setCompact((c) => (c === nextCompact ? c : nextCompact))
    }
    run()
    const ro = new ResizeObserver(run)
    ro.observe(el)
    if (el.parentElement) ro.observe(el.parentElement)
    // Geist Mono arrives after first paint; the fallback face measures wider.
    void document.fonts?.ready.then(run)
    return () => {
      alive = false
      ro.disconnect()
    }
  }, [ref, full, short, avail, fit])
  return { fit, compact }
}
function MoneyLed({
  lamports,
  size = 15,
  coin = false,
  className,
  avail = 'self',
}: {
  lamports: bigint
  size?: number
  coin?: boolean
  className?: string
  avail?: FitAvail
}): React.ReactElement {
  const ref = useRef<HTMLSpanElement | null>(null)
  const full = formatUsdc(lamports)
  const short = formatUsdcCompact(lamports)
  const { fit, compact } = useFitRun(ref, full, short, avail)
  return (
    <span
      ref={ref}
      className={`vend-ledwell${coin ? ' has-coin' : ''}${className ? ` ${className}` : ''}`}
      style={{ fontSize: `calc(${size}px * var(--vend-fit, 1))`, ['--vend-fit' as string]: String(fit) }}
    >
      {compact && short !== null ? short : full}
      {coin && <span aria-hidden className="vend-coinslot" />}
    </span>
  )
}
/** R20. A one-line text block that steps its authored size down to fit its
 *  own content box (floor FIT_FLOOR_PX, no compact form): the receipt's PAID
 *  OUT and NET lines, which at 40px / 20px cannot hold a 20,000,000.00 payout
 *  on the 226px card a 1024x600 fold draws. Everything else about the line
 *  (colour, weight, tracking) is the caller's. */
function FitLine({
  text,
  size,
  className,
  style,
}: {
  text: string
  size: number
  className?: string
  style?: React.CSSProperties
}): React.ReactElement {
  const ref = useRef<HTMLDivElement | null>(null)
  const { fit } = useFitRun(ref, text, null, 'self')
  return (
    <div ref={ref} className={className} style={{ ...style, fontSize: `calc(${size}px * var(--vend-fit, 1))`, ['--vend-fit' as string]: String(fit) }}>
      {text}
    </div>
  )
}

const btnBase: React.CSSProperties = {
  fontFamily: T.mono,
  fontWeight: 700,
  border: '1.5px solid var(--sk-line)',
  borderRadius: 9,
  // R18: the moulded cap. Face + body are module consts so the SmallBtn
  // family, the keypad, VEND and COLLECT cannot drift apart.
  background: CAP_FACE_BG,
  boxShadow: CAP_SHADOW,
  color: 'var(--sk-ink)',
  cursor: 'pointer',
  minHeight: 44,
  minWidth: 44,
  touchAction: 'manipulation',
}

function SmallBtn({
  children,
  onClick,
  active = false,
  disabled = false,
  ariaLabel,
  grow = false,
}: {
  children: React.ReactNode
  onClick: () => void
  active?: boolean
  disabled?: boolean
  ariaLabel?: string
  grow?: boolean
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={active}
      className="vend-hwkey"
      style={{
        ...btnBase,
        fontSize: 13,
        padding: '0 12px',
        flex: grow ? 1 : undefined,
        // fb-d item 7: "MEDIUM" broke to two lines in the narrow landscape
        // control column. The chip label is one word; it never wraps.
        whiteSpace: 'nowrap',
        // The key face is CREAM in both states (fixed skeleton). Engaged is
        // told by a lamp, not by repainting the cap: a teal LED ring in the
        // key's groove, the same family as the cabinet's cyan marquee. The old
        // cyan-wash cap is gone with the dark plaque it was invented for.
        boxShadow: active
          ? [
              'inset 0 0 0 2px var(--sk-accent)',
              'inset 0 0 9px var(--sk-accent-dim)',
              '0 0 12px var(--sk-accent-dim)',
              // R18: the selected key is the SAME cap wearing a ring. Before,
              // the engaged branch replaced the whole shadow list and so
              // quietly dropped the key one plane below its two neighbours —
              // the selected machine's key was the flattest thing in the row.
              ...CAP_BODY_SHADOW,
            ].join(', ')
          : btnBase.boxShadow,
        // R18: a real key does not go flat when it is inactive — it goes QUIET.
        // 0.45 faded the wall and the contact shadow out with the label (opacity
        // composites the whole element, shadows included) and left a flat
        // rectangle, which is the exact defect this round is closing. 0.62 keeps
        // the cap standing and still reads unmistakably as unavailable; it also
        // only ever RAISES the label's contrast against the plate.
        opacity: disabled ? 0.62 : 1,
      }}
    >
      {children}
    </button>
  )
}

/** One pack chip on the rail / receipt: MONEY on top, multiplier under it, or
 *  EMPTY, gold-classed (F1: players read what they won, not the factor).
 *  `hidden` (cutscene armed): a face-down chip — no value, no class tell —
 *  so the rip reveal stays unspoiled.
 *  The two lines carry explicit line-heights so the chip box is the SAME
 *  height it was as a one-line chip: the rail's height feeds the portrait
 *  chrome budget, and a taller chip would shrink the cabinet under the
 *  slot-pick touch floor. */
function PackChip({
  pack,
  delayMs = 0,
  hidden = false,
  width,
}: {
  pack: PackResult
  delayMs?: number
  hidden?: boolean
  /** R17 - item 1. Set only by the receipt's row layout, which has measured
   *  what this receipt column can actually hold. When it is set the decorative
   *  min-width steps aside; the chip's own text is what the width was derived
   *  from, so nothing inside it is ever clipped. */
  width?: number
}): React.ReactElement {
  const gold = !hidden && pack.cls === 'gold'
  const dud = pack.multiplierBps === 0n
  return (
    <div
      className="vend-chip"
      style={{
        animationDelay: `${delayMs}ms`,
        fontFamily: T.mono,
        fontWeight: 700,
        fontSize: 13,
        lineHeight: '15px',
        padding: '3px 7px',
        // border-box when the layout hands down a width: the number it derived
        // is an OUTER width (it was compared against the row's inner width and
        // the gaps), and this chip's default box is content-box, so without
        // this the padding and border are added BACK on and every row paints
        // 16px per chip wider than the receipt column it was fitted to. Caught
        // by the centring assertion, which read -24.02px of margin on both
        // sides: symmetrical, and symmetrically outside the card.
        ...(width
          ? { width, minWidth: 0, boxSizing: 'border-box' as const }
          : { minWidth: SETTLED_CHIP_MIN_W }),
        textAlign: 'center',
        whiteSpace: 'nowrap',
        borderRadius: 9,
        border: `1px solid ${gold ? T.gold : hidden || dud ? T.cardEdge : 'rgba(122,134,152,0.45)'}`,
        background: gold ? T.goldDim : 'rgba(255,255,255,0.04)',
        color: gold ? T.gold : hidden || dud ? T.faint : T.text,
        boxShadow: gold ? `0 0 14px ${T.goldDim}` : 'none',
      }}
    >
      {hidden ? '?' : dud ? 'EMPTY' : formatUsdc(pack.payoutLamports)}
      {/* Secondary line: the factor stays available, it just stops being the
          headline. A face-down or EMPTY chip has no second line. */}
      <div
        className="vend-chip-mult"
        style={{
          /* R14 · F3. 10px was under the 11px floor the rest of the chrome
             holds. It escaped r13's census only because the census ran with
             the cutscene ON, where every chip is face-down and this line is
             opacity 0 — turn the cutscene off and the multiplier is a real
             10px string in the VENDING phase. 11px, and the rail's row height
             grows by one pixel. */
          fontSize: 11,
          lineHeight: '12px',
          fontWeight: 600,
          color: gold ? T.gold : T.faint,
          opacity: hidden || dud ? 0 : 1,
        }}
      >
        {hidden || dud ? ' ' : formatMultiplier(pack.multiplierBps)}
      </div>
    </div>
  )
}

// ── Pack-rip cutscene (packref refs: floating foil pack → lip tear → card
//    pull → rarity burst). Pure transform/opacity CSS; module-const timings
//    identical for every value (rarity is an outcome CLASS, like gold). ──────

type CardRange = 'empty' | 'common' | 'rare' | 'gold'

function cardRange(p: PackResult): CardRange {
  if (p.cls === 'gold') return 'gold'
  if (p.multiplierBps === 0n) return 'empty'
  return p.multiplierBps < 10_000n ? 'common' : 'rare'
}

/** Per-range presentation class (labels, ray color/strength). Module consts. */
const RANGE_STYLE: Readonly<
  Record<CardRange, { label: string; color: string; ray: string; rayAlpha: number }>
> = {
  empty: { label: 'EMPTY', color: '#8b95a5', ray: '150,160,175', rayAlpha: 0 },
  common: { label: 'COMMON', color: '#bfe6f2', ray: '120,200,230', rayAlpha: 0.22 },
  rare: { label: 'RARE', color: '#7fd7ff', ray: '80,200,255', rayAlpha: 0.4 },
  gold: { label: 'GOLD', color: '#f0b542', ray: '240,181,66', rayAlpha: 0.65 },
}

// Rip choreography timings (module consts, RG-C5 — identical every rip).
const RIP_ENTER_MS = 700
// F4 anticipation beat: the pack arrives, then HOLDS while a ring tightens
// around it. Fires before a single card is face-up, so it can carry no tell —
// the hold is the same length and the ring the same colour on a 20-empty rip
// and on a gold one.
const RIP_HOLD_MS = 620
const RIP_BUILD_TICKS = 3
const RIP_BUILD_TICK_MS = 170
const RIP_TEAR_MS = 1050
const RIP_SPREAD_MS = 620
const RIP_SPREAD_STAGGER_MS = 45
const RIP_FLIP_MS = 460
// F4: the flip wave read flat at 85ms. 145ms is enough separation to hear and
// see each card as its OWN event instead of one blurred sweep.
const RIP_FLIP_STAGGER_MS = 145
// Per-card micro hit-stop: the card lands, freezes a beat oversized, settles.
const RIP_HIT_MS = 260
// Fraction of the flip after which a card is considered "landed" — the beat
// (hit-stop / deflate) and its settle cue both hang off this one number.
const RIP_LAND_AT = 0.55
// Gold one-shot freeze-frame: the grid holds for exactly this long on the
// FIRST gold card's landing. Outcome-CLASS beat — one freeze per rip that
// contains any gold, same duration for a 5x gold and a 100x gold.
const RIP_GOLD_FREEZE_MS = 620
// Dud deflate: the empty card sags. Same duration every time, every rip.
const RIP_DUD_DEFLATE_MS = 380
// ── Card-face type metrics (fb-d item 1) ───────────────────────────────────
// Geist Mono advance ratio, MEASURED on the live build: "+0.50" renders 45.8px
// at 15px = 0.611em per character (probe _codotty-fbd-rip.mjs, 852x393). 0.62
// carries the safety margin, so a fitted size can never land ON the box edge.
const RIP_MONO_ADVANCE = 0.62
// Breathing room inside a card face (both sides together).
const RIP_CARD_TEXT_PAD = 4
// Below this the factor line is dropped rather than rendered as sub-legible
// noise; the money line then owns the whole face. The test is the CARD BOX, so
// every card in a spread drops it together (RG-C5: class-identical, never
// value-keyed).
const RIP_FACTOR_MIN_FS = 8
// Absolute floor. Containment wins over size: a value painting into the
// NEIGHBOUR card misattributes an outcome, which is worse than small type.
const RIP_VALUE_MIN_FS = 6
// How far the torn lip's rotated bounding box reaches past the pack's own half
// width (measured 360x740: a 105px half-width lip reached 145.2px, = 1.383).
// The pack is scaled so that reach stays inside the rip layer instead of being
// cut to a straight line by its overflow clip.
const RIP_LIP_REACH = 1.39
// Gutter kept between the lip's reach and the rip layer's rounded edge.
const RIP_LIP_MARGIN = 10
const RIP_PACK_W = 210
const RIP_PACK_H = 300
// ── Ribbon band budget (fb-e item 1) ───────────────────────────────────────
// The total ribbon is pinned to the stage floor and the card grid was centred
// with no knowledge of it, so on a short stage the grid grew straight through
// it: at 852x393 the whole 30px payout line rendered BEHIND card rows 3-4 and
// only the wrapped tail of the meta line was legible (measured pre-fix, probe
// _codotty-fbe-measure.mjs: grid bottom 261.6 vs ribbon block top ~203.4).
// The grid now sizes against a MEASURED band exactly like --vend-chrome does
// for the portrait shell — the ribbon reports its own height, the grid gets
// what is left. Every number here is geometry: no payout, multiplier or
// outcome class is ever read (RG-C5).
// Gap kept clear between the stage floor and the ribbon block (the SKIP key
// lives in it: bottom 14 + its 44px box).
const RIP_RIBBON_BOTTOM = 72
// Gutter between the lowest card and the ribbon's first line.
const RIP_RIBBON_CLEAR = 10
// First-paint fallback until the ribbon has measured itself (one frame).
// Sized to the worst case seen (852x393, three-line block) so the opening
// frame errs toward too much room rather than an overlap.
const RIP_RIBBON_H_FALLBACK = 84
// Clearance kept above the grid for the "YOUR n PACKS · TIER" header. The
// header is MEASURED (it is one line on a wide stage and two on a narrow one,
// which is 15px of budget), so the floor is its own bottom plus a gutter
// rather than a constant that has to assume the worst case everywhere.
const RIP_HEADER_TOP = 14
const RIP_HEADER_CLEAR = 10
/** The caption's ink pill (R10). Padding only — the header is MEASURED, so the
 *  card grid's top floor absorbs the extra height on its own. */
const RIP_HEADER_PILL_PAD_Y = 3
const RIP_HEADER_PILL_PAD_X = 12
// Two-line worst case, so the first frame errs toward too much clearance.
const RIP_HEADER_H_FALLBACK = 30
// The card FACE paints marginally larger than the modelled card box (its
// border sits outside the geometry). Reserved once, for the last row.
const RIP_CARD_PAINT_MARGIN = 4
// The vertical gap between card rows compresses before anything else does:
// card WIDTH is what the fitted face type is derived from, so shrinking cards
// to buy space would re-open the fb-d overflow the type floor exists to stop.
const RIP_ROW_GAP_MIN = 4
// Card aspect (height / width). Was an inline 1.4 in one place; it is read
// twice now (the box, and the height budget that caps it).
const RIP_CARD_AR = 1.4
// Below this stage width the ribbon's meta line ("<factor> · NET <delta>") is
// given its own row instead of trailing the payout inline — inline it wrapped
// to three lines and the block ate 111px of a 386px stage. Stage WIDTH only:
// the same decision is taken for every outcome at a given viewport.
const RIP_META_INLINE_MIN_W = 320

/** ONE ceremonial rip for the whole buy: the booster floats up, the lip tears
 *  off, and ALL cards fan out of the pack into a grid, then flip face-up in a
 *  cascading wave — gold cards fire their ray-burst on THEIR flip beat. */
// Per-machine standard-pack sprite for the rip ceremony (Tim 2026-07-22:
// the cutscene must tear the SAME pack the machine vends). Mirrors the
// canvas' PACK_STD_SRC map; gold stays shared (outcome-class marker, RG).
const RIP_PACK_SRC: Record<VendingTierId, string> = {
  easy: '/skin/pack-standard-cut.png',
  medium: '/skin/pack-storm-cut.png',
  hard: '/skin/pack-obsidian-cut.png',
}

function PackRipCutscene({
  outcome,
  tier,
  onFinish,
}: {
  outcome: VendingOutcome
  tier: VendingTierId
  onFinish: () => void
}): React.ReactElement {
  const [stage, setStage] = useState<'enter' | 'hold' | 'torn' | 'spread' | 'flip' | 'done'>(
    'enter',
  )
  // The gold freeze-frame is a one-shot: true for exactly RIP_GOLD_FREEZE_MS
  // starting at the FIRST gold card's landing, then never again this rip.
  const [goldFreeze, setGoldFreeze] = useState(false)
  const timers = useRef<number[]>([])
  const rootRef = useRef<HTMLDivElement | null>(null)
  // Measured overlay box (jesse #2: the grid must fit the REAL column width,
  // not a fixed 520 — mobile columns are ~380px).
  const [box, setBox] = useState({ w: 520, h: 760 })
  // How much of the rip stage falls BELOW the viewport fold. On desktop the
  // machine column is taller than the fold, so anything pinned to the stage's
  // own bottom edge (the SKIP key, the total ribbon, TAP TO CONTINUE) landed
  // off-screen and the player had no visible way forward. Every bottom-pinned
  // element is offset by this instead, which moves the CONTROLS up without
  // touching the card geometry. 0 in portrait, where nothing scrolls.
  const [foldInset, setFoldInset] = useState(0)
  // Measured height of the total-ribbon block (fb-e item 1). It is the ONE
  // input the grid budget cannot derive: the block wraps differently per stage
  // width, so it reports itself the way the money strip reports --vend-strip.
  const ribbonRef = useRef<HTMLDivElement | null>(null)
  const [ribbonH, setRibbonH] = useState(RIP_RIBBON_H_FALLBACK)
  // Same for the header: it wraps to two lines on a narrow stage.
  const headerRef = useRef<HTMLDivElement | null>(null)
  const [headerH, setHeaderH] = useState(RIP_HEADER_H_FALLBACK)
  useEffect(() => {
    const pairs: Array<[HTMLElement | null, (h: number) => void]> = [
      [ribbonRef.current, (h) => setRibbonH(Math.ceil(h))],
      [headerRef.current, (h) => setHeaderH(Math.ceil(h))],
    ]
    const ros: ResizeObserver[] = []
    for (const [el, set] of pairs) {
      if (!el) continue
      const read = (): void => {
        const h = el.getBoundingClientRect().height
        if (h > 0) set(h)
      }
      read()
      const ro = new ResizeObserver(read)
      ro.observe(el)
      ros.push(ro)
    }
    return () => ros.forEach((ro) => ro.disconnect())
  }, [])
  useEffect(() => {
    const el = rootRef.current
    const readBox = (): void => {
      const node = rootRef.current
      if (node && node.clientWidth > 0) setBox({ w: node.clientWidth, h: node.clientHeight })
    }
    readBox()
    // fb-e item 1: this used to be a ONE-SHOT read at mount, and at mount the
    // layer is still taller than it ends up — the code panel's --vend-panel-h
    // and the money strip's --vend-strip land a frame later. The stale height
    // was 12-16px optimistic, which is exactly the slack the ribbon budget
    // below needs to be honest about. The box now tracks the real element.
    const boxRo = el ? new ResizeObserver(readBox) : null
    if (el && boxRo) boxRo.observe(el)
    const measureFold = (): void => {
      const node = rootRef.current
      if (!node) return
      const r = node.getBoundingClientRect()
      setFoldInset(Math.max(0, Math.round(r.bottom - window.innerHeight)))
    }
    measureFold()
    window.addEventListener('resize', measureFold)
    window.addEventListener('scroll', measureFold, { passive: true })
    return () => {
      boxRo?.disconnect()
      window.removeEventListener('resize', measureFold)
      window.removeEventListener('scroll', measureFold)
    }
  }, [])
  const n = outcome.packs.length
  const hasGold = outcome.packs.some((p) => p.cls === 'gold')
  const packImg = RIP_PACK_SRC[tier]

  // Worst-case face-value width for THIS BET (fb-d item 1): the chosen price
  // at this machine's published ceiling, never the card's own value — so the
  // whole spread is laid out identically whatever it pays (RG-C5). It is
  // computed here because the card BOX now has to respect it too.
  const wagerPerPack = n > 0 ? outcome.totalWagerLamports / BigInt(n) : 0n
  const worstPayout = settlePackPayout(wagerPerPack, PACK_MAX_MULTIPLIER_BPS_BY_TIER[tier])
  const valueChars = Math.max(
    RANGE_STYLE.empty.label.length,
    `+${formatUsdc(worstPayout)}`.length,
  )

  // Grid geometry (computed, deterministic): up to 5 columns, cards sized to
  // fit the measured stage; the whole spread stays inside the machine column.
  const cols = Math.min(n, 5)
  const rows = Math.ceil(n / cols)
  const gap = 10
  const stageW = Math.min(box.w, 560)
  const cardWByWidth = Math.min(
    rows <= 1 ? 150 : 118,
    Math.floor((stageW - 24 - gap * (cols - 1)) / cols),
  )
  // ── Grid vs ribbon: a measured budget, not a hope (fb-e item 1) ──────────
  // The ribbon owns the bottom band; the grid gets the rest. Three levers, in
  // the order that costs the player least:
  //   1. the ROW gap compresses (down to RIP_ROW_GAP_MIN) — card boxes and the
  //      face type are untouched;
  //   2. the card box itself is capped by the HARD line (the band without its
  //      courtesy gutter), but never below the width the face type needs at its
  //      floor — containment of a value inside its own card outranks the
  //      gutter (fb-d item 1);
  //   3. the grid top is clamped so the last row cannot cross the band even if
  //      1 and 2 have both bottomed out.
  const visibleH = Math.max(0, box.h - foldInset)
  const gridTopMin = RIP_HEADER_TOP + headerH + RIP_HEADER_CLEAR
  const ribbonBand = ribbonH + RIP_RIBBON_BOTTOM + RIP_RIBBON_CLEAR
  const maxGridH = Math.max(0, visibleH - gridTopMin - ribbonBand)
  // The line the grid may never cross: the ribbon's own box, gutter spent.
  const hardGridH = Math.max(
    0,
    visibleH - gridTopMin - ribbonH - RIP_RIBBON_BOTTOM - RIP_CARD_PAINT_MARGIN,
  )
  // Narrowest card that still holds the worst-case face value at the type
  // floor (same budget the type itself is fitted to, below).
  const cardWTypeMin =
    Math.ceil(valueChars * RIP_VALUE_MIN_FS * RIP_MONO_ADVANCE) + RIP_CARD_TEXT_PAD
  const cardHBudget = Math.floor((hardGridH - (rows - 1) * RIP_ROW_GAP_MIN) / rows)
  const cardW = Math.min(
    cardWByWidth,
    Math.max(Math.floor(cardHBudget / RIP_CARD_AR), cardWTypeMin),
  )
  const cardH = Math.round(cardW * RIP_CARD_AR)
  const gridW = cols * cardW + (cols - 1) * gap
  const naturalGridH = rows * cardH + (rows - 1) * gap
  const rowGap =
    rows > 1 && naturalGridH > maxGridH
      ? Math.max(
          RIP_ROW_GAP_MIN,
          Math.min(gap, Math.floor((maxGridH - rows * cardH) / (rows - 1))),
        )
      : gap
  const gridH = rows * cardH + (rows - 1) * rowGap
  // Centre the spread in the VISIBLE part of the stage, not the whole stage:
  // the card size is untouched, the grid just stops being centred on pixels
  // the player cannot see.
  const gridTop = Math.max(
    gridTopMin,
    Math.min(
      Math.round((visibleH - gridH) / 2) - 30,
      visibleH - ribbonH - RIP_RIBBON_BOTTOM - RIP_CARD_PAINT_MARGIN - gridH,
    ),
  )

  // ── Card-face type, sized from the CARD BOX (fb-d item 1) ────────────────
  // The character budget is the WORST CASE FOR THIS BET — the chosen price at
  // this machine's published ceiling — not the card's own value. So every card
  // in a spread is styled identically and the type size leaks nothing about the
  // outcome (RG-C5), while still being guaranteed to fit.
  //
  // This is the path the F1 work intended; what let landscape and small
  // portrait escape it was the Math.max(15/12, ...) FLOOR underneath the
  // box-derived expression. At 852x393 the stage column is 209px, so cardW
  // measures 29px and the floor forced 15px type into it: "+0.50" rendered
  // 45.8px, i.e. 16.8px painted into the neighbouring cards, and "EMPTY" was
  // clipped to "EMPT" (measured pre-fix, 36 of 40 lines overflowing).
  // (valueChars is computed above the grid geometry — the card box is sized
  // against it now, so it has to exist first.)
  const factorChars = formatMultiplier(PACK_MAX_MULTIPLIER_BPS_BY_TIER[tier]).length
  const fitFs = (chars: number): number =>
    Math.floor((cardW - RIP_CARD_TEXT_PAD) / (chars * RIP_MONO_ADVANCE))
  // The old 0.18 / 0.115 ratios stay as the CAP (they are the intended look on
  // a roomy card); the fit is what binds on a narrow one.
  const valueFs = Math.max(RIP_VALUE_MIN_FS, Math.min(Math.round(cardW * 0.18), fitFs(valueChars)))
  const factorFsFit = Math.min(Math.round(cardW * 0.115), fitFs(factorChars))
  const showFactor = factorFsFit >= RIP_FACTOR_MIN_FS
  // Pack art scaled so the torn lip's rotated reach stays inside the rip
  // layer's rounded clip (fb-d item 6).
  const packScale = Math.min(
    1,
    (stageW / 2 - RIP_LIP_MARGIN) / ((RIP_PACK_W / 2) * RIP_LIP_REACH),
  )

  const clearTimers = (): void => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }
  useEffect(() => {
    clearTimers()
    // prefers-reduced-motion: no choreography at all. The parent already
    // refuses to mount the cutscene under reduced motion, so this is the belt
    // to that braces — if the cutscene is ever reached another way it lands
    // straight on the finished grid instead of running anticipation, wave,
    // hit-stops and freeze-frames.
    // Read synchronously, not through the hook: the hook resolves in its own
    // effect (one frame late), which is one frame of choreography too many.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStage('done')
      return clearTimers
    }
    // One timeline, built only from module consts and the pack COUNT/CLASSES —
    // no multiplier or payout is ever read here (RG-C5).
    const holdAt = RIP_ENTER_MS
    const tearAt = holdAt + RIP_HOLD_MS
    const spreadAt = tearAt + RIP_TEAR_MS
    const spreadDone = spreadAt + RIP_SPREAD_MS + n * RIP_SPREAD_STAGGER_MS
    const landOf = (i: number): number =>
      spreadDone + i * RIP_FLIP_STAGGER_MS + RIP_FLIP_MS * RIP_LAND_AT
    const lastLand = landOf(n - 1)
    // The freeze-frame is a beat the whole rip waits out, so the ribbon holds
    // back for its full (constant) length whenever the rip contains a gold.
    const flipsDone = lastLand + RIP_FLIP_MS + (hasGold ? RIP_GOLD_FREEZE_MS : 0)
    timers.current.push(
      window.setTimeout(() => setStage('hold'), holdAt),
      window.setTimeout(() => {
        setStage('torn')
        playRipOpen()
      }, tearAt),
      window.setTimeout(() => setStage('spread'), spreadAt),
      window.setTimeout(() => setStage('flip'), spreadDone),
      window.setTimeout(() => setStage('done'), flipsDone),
    )
    // Anticipation ticks: a FIXED count at a FIXED spacing, identical pitch and
    // level each time. It cannot accelerate and cannot know the outcome.
    for (let k = 0; k < RIP_BUILD_TICKS; k++) {
      timers.current.push(window.setTimeout(playBuildTick, holdAt + k * RIP_BUILD_TICK_MS))
    }
    // Per-card settle cue on ITS OWN landing beat. Which cue fires is decided
    // by the card's outcome CLASS alone; every card of a class sounds the same.
    // (The gold cue used to fire at the START of the flip wave, which announced
    // a gold before the gold card was face-up — the same suspense leak F2 fixed
    // on the balance. It now fires when the gold card actually lands.)
    let goldSeen = false
    outcome.packs.forEach((p, i) => {
      const range = cardRange(p)
      const at = landOf(i)
      timers.current.push(
        window.setTimeout(
          range === 'gold'
            ? playGoldPack
            : range === 'empty'
              ? playDudSettle
              : playStandardSettle,
          at,
        ),
      )
      if (range === 'gold' && !goldSeen) {
        goldSeen = true
        timers.current.push(
          window.setTimeout(() => setGoldFreeze(true), at),
          window.setTimeout(() => setGoldFreeze(false), at + RIP_GOLD_FREEZE_MS),
        )
      }
    })
    // Net loss closes on a neutral mechanism cue (class-keyed exactly like the
    // NET figure's colour, RG-C2). A net win needs no extra sting.
    if (outcome.totalPayoutLamports < outcome.totalWagerLamports) {
      timers.current.push(window.setTimeout(playLossClose, flipsDone))
    }
    return clearTimers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Click during the animation: fast-forward to the full revealed spread.
  // Once revealed there is NO auto-advance — the player looks as long as they
  // want; the next click continues to the receipt.
  const fastForward = (): void => {
    clearTimers()
    setGoldFreeze(false)
    if (stage === 'done') {
      onFinish()
      return
    }
    setStage('done')
  }

  const holding = stage === 'hold'
  const torn = stage !== 'enter' && stage !== 'hold'
  const spread = stage === 'spread' || stage === 'flip' || stage === 'done'
  const flipping = stage === 'flip' || stage === 'done'
  const done = stage === 'done'
  // The per-card beats belong to the natural wave only. A fast-forward jumps
  // every card to face-up at once, where 20 simultaneous punches would read as
  // a glitch rather than a reveal.
  const beating = stage === 'flip'

  return (
    <>
      {/* R7 · blocker 2, the cutscene half: the rip's veil had the same
          column-shaped dim baked into its own background (rgba(3,5,8,0.6) at
          55%, still 0.32 at the box edge), so the cabinet dimmed and the
          console bolted to it did not. The DARK moves out to the uniform
          scrim; what stays here is the gold RAY, which is art, is a soft
          radial, and already reaches zero inside the box. */}
      <RevealScrim dim={REVEAL_DIM_CUTSCENE} />
    <div
      ref={rootRef}
      onClick={fastForward}
      role="button"
      tabIndex={0}
      aria-label="Reveal all cards"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault()
          fastForward()
        }
      }}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        // R8 · N2: and stop at the console on the right, for the same reason —
        // the third card's face was painting under it. The grid reads this
        // box's clientWidth, so the spread re-fits itself.
        right: 'var(--vend-clear-r, 0px)',
        // Stop above the code panel (0 when there is none): the rip covers the
        // cabinet and its rail, never the machine's own hardware below it.
        // R16 · item 1: and above the compliance line, for the same reason a
        // level up — the rail's legal claim is hardware too. Everything this
        // layer pins to its own floor (the SKIP key, the total ribbon, TAP TO
        // CONTINUE) now has a reserved row above the line by construction
        // instead of by a hope about where 14px from the bottom lands.
        bottom: 'max(var(--vend-panel-h, 0px), var(--vend-legal-h, 0px))',
        zIndex: REVEAL_RIP_Z,
        borderRadius: 18,
        overflow: 'hidden',
        cursor: 'pointer',
        // Light veil only — the machine and room stay clearly visible behind
        // the rip (Tim: geen zwart panel in de cutscene). The DIM now lives on
        // RevealScrim above; this is the tint alone, and it fades to fully
        // transparent well before the box edge so it cannot cut a column.
        background: `radial-gradient(62% 56% at 50% 44%, rgba(${hasGold && flipping ? RANGE_STYLE.gold.ray : '90,140,170'},${flipping ? 0.12 : 0.05}) 0%, rgba(${hasGold && flipping ? RANGE_STYLE.gold.ray : '90,140,170'},${flipping ? 0.05 : 0.02}) 55%, rgba(0,0,0,0) 100%)`,
        transition: 'background 600ms ease',
      }}
    >
      <div
        ref={headerRef}
        style={{
          position: 'absolute',
          top: RIP_HEADER_TOP,
          left: 0,
          right: 0,
          // fb-e item 3: the pack layer is zIndex 2 and the torn lip inside it
          // is 3, so the flying lip painted straight over this caption. The
          // header is UI, the peel is art — the caption sits above it. Pure
          // paint order: no RIP_* timing or geometry is touched, and clicks
          // still fall through to the root's fast-forward (it is not a
          // control, so the event bubbles).
          zIndex: 4,
          textAlign: 'center',
          fontFamily: T.mono,
          fontSize: 12,
          letterSpacing: '0.18em',
          color: T.dim,
          // fb-d item 10: in landscape this wrapped and left "· TIDE" alone on
          // line 2. The tier token is ONE word to a reader, so the line breaks
          // only at the separator BEFORE it, never inside it; letter-spacing
          // steps down instead of wrapping when the stage is narrow.
          padding: '0 10px',
          lineHeight: '15px',
        }}
      >
        {/* R10 · autisk: this caption is the one UI line the rip paints
            straight onto the cabinet's CREAM enamel, and T.dim on cream
            measured about 2:1 — a legend you cannot read on the exact frame
            it is naming. Everything else the rip draws over the machine is
            on its own dark ground, so the caption gets one too: an ink pill
            in the same material as the SKIP key below it, sized to the text
            (inline-block inside the centred row, so it still centres and
            still wraps at the separator on a narrow stage). The type goes to
            T.dimLift, the size the rest of the machine uses for a small
            always-on label on a dark ground. */}
        <span
          style={{
            display: 'inline-block',
            padding: `${RIP_HEADER_PILL_PAD_Y}px ${RIP_HEADER_PILL_PAD_X}px`,
            borderRadius: 999,
            background: 'rgba(4,6,9,0.86)',
            color: T.dimLift,
          }}
        >
          <span style={{ whiteSpace: 'nowrap' }}>
            {n === 1 ? 'YOUR PACK' : `YOUR ${n} PACKS`}
          </span>{' '}
          <span style={{ whiteSpace: 'nowrap' }}>· {outcome.tierLabel}</span>
        </span>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          clearTimers()
          onFinish()
        }}
        style={{
          ...btnBase,
          position: 'absolute',
          bottom: 14 + foldInset,
          right: 14,
          fontSize: 12,
          padding: '0 16px',
          color: T.cyan,
          borderColor: T.cyan,
          background: 'rgba(4,6,9,0.7)',
          zIndex: 3,
        }}
      >
        SKIP · SHOW RESULT
      </button>

      {/* The pack: floats up with a foil shimmer, lip tears, body drops away
          as the cards burst out. */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: '50%',
          top: '38%',
          width: RIP_PACK_W,
          height: RIP_PACK_H,
          marginLeft: -RIP_PACK_W / 2,
          marginTop: -RIP_PACK_H / 2,
          zIndex: 2,
          pointerEvents: 'none',
          // fb-d item 6: the pack art was a FIXED 210x300 inside a stage that
          // scales. On a narrow stage the torn lip's rotated bounding box ran
          // past the rip layer's edge and its overflow:hidden cut the lip to a
          // dead-straight vertical line (measured 360x740: 7.2px past the
          // right edge). Scaling the pack to the measured stage keeps the whole
          // peel inside the rounded clip, so nothing is razored. The lip's own
          // straight top edge is in the ASSET and stays an art backlog item.
          transform: `scale(${packScale})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Lip strip: grip → tear-snap → long visible flight (fade only at
            the very end) — a real peel, not a vanish. */}
        <img
          src={packImg}
          alt=""
          className={
            stage === 'enter'
              ? 'rip-pack-in'
              : holding
                ? 'rip-hold'
                : torn && !spread
                  ? 'rip-lip-tear'
                  : ''
          }
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 210,
            clipPath: 'inset(0 0 87% 0)',
            transformOrigin: '14% 90%',
            opacity: spread ? 0 : 1,
            zIndex: 3,
          }}
        />
        {/* Body: shakes with the tear, then drops away as the cards burst. */}
        <img
          src={packImg}
          alt=""
          className={
            stage === 'enter'
              ? 'rip-pack-in'
              : holding
                ? 'rip-hold'
                : torn && !spread
                  ? 'rip-body-shake'
                  : ''
          }
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 210,
            clipPath: 'inset(11% 0 0 0)',
            transform: spread ? 'translateY(190px) rotate(-7deg) scale(0.92)' : 'translateY(0) rotate(0) scale(1)',
            opacity: spread ? 0 : 1,
            transition: `transform 520ms cubic-bezier(0.5, 0, 0.75, 0.4), opacity 460ms ease`,
            zIndex: 2,
          }}
        />
        {/* Foil shimmer while floating. */}
        {!torn && (
          <div
            className="rip-shimmer"
            style={{
              position: 'absolute',
              left: 8,
              top: 10,
              width: 194,
              height: 272,
              borderRadius: 10,
              background:
                'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.18) 46%, rgba(255,255,255,0.05) 54%, transparent 70%)',
              backgroundSize: '250% 250%',
              zIndex: 4,
            }}
          />
        )}
        {/* F4 anticipation: the pack compresses and a ring closes in on it.
            Deliberately NEUTRAL cyan-white — never the gold ray colour — so a
            player cannot read the outcome off the build-up. Identical length,
            colour and geometry on every rip (RG-C5: module consts only). */}
        {holding && (
          <div
            aria-hidden
            className="rip-anticipate"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              // Sized to close ONTO the 210x300 pack and stop just outside it.
              // The first cut ended at 245px, inside the pack's own height, so
              // the ring finished hidden behind the foil and the beat read as
              // nothing happening.
              width: 420,
              height: 420,
              marginLeft: -210,
              marginTop: -210,
              borderRadius: '50%',
              border: '2px solid rgba(196,226,244,0.7)',
              boxShadow: '0 0 34px rgba(150,200,230,0.4), inset 0 0 46px rgba(150,200,230,0.26)',
              zIndex: 1,
              pointerEvents: 'none',
            }}
          />
        )}
        {/* Tear seam glow: rips open left → right with the strip. */}
        {torn && !spread && (
          <div
            className="rip-seam"
            style={{
              position: 'absolute',
              left: 5,
              top: 38,
              width: 200,
              height: 3,
              transformOrigin: 'left center',
              background: `linear-gradient(90deg, transparent, rgba(255,235,190,0.95), transparent)`,
              filter: 'blur(1px)',
              zIndex: 4,
            }}
          />
        )}
      </div>

      {/* The card spread: every card flies from the pack mouth to its grid
          slot (staggered), lands face-down, then the wave flip runs. */}
      <div
        className={goldFreeze ? 'rip-freeze-hold' : ''}
        style={{
          position: 'absolute',
          left: '50%',
          top: gridTop,
          width: gridW,
          marginLeft: -gridW / 2,
          height: gridH,
          zIndex: 1,
        }}
      >
        {outcome.packs.map((p, i) => {
          const range = cardRange(p)
          const rs = RANGE_STYLE[range]
          const col = i % cols
          const row = Math.floor(i / cols)
          const x = col * (cardW + gap)
          const y = row * (cardH + rowGap)
          // Fly-from-pack offset (pack mouth sits ~38% height, centered).
          const fromX = gridW / 2 - x - cardW / 2
          const fromY = 760 * 0.38 - gridTop - y - cardH / 2
          const seed = (i * 37) % 17
          const tilt = ((seed % 9) - 4) * 1.6
          const flipped = done || stage === 'flip'
          const spreadDelay = done ? 0 : i * RIP_SPREAD_STAGGER_MS
          const flipDelay = done ? 0 : i * RIP_FLIP_STAGGER_MS
          // F4 landing beat, chosen by outcome CLASS and nothing else: an
          // EMPTY card sags (deflate), every paying card punches (hit-stop).
          // A 1.2x common, a 9.9x rare and a 100x gold run the SAME hit-stop
          // for the SAME RIP_HIT_MS; gold's extra is the one-shot freeze
          // below, which is also a fixed length.
          const beatClass = !beating ? '' : range === 'empty' ? 'rip-deflate' : 'rip-hit'
          const beatDelay = Math.round(flipDelay + RIP_FLIP_MS * RIP_LAND_AT)
          return (
            <div
              key={p.packIndex}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                width: cardW,
                height: cardH,
                perspective: 700,
                transform: spread
                  ? `translate(0px, 0px) rotate(${tilt * 0.4}deg) scale(1)`
                  : `translate(${fromX}px, ${fromY}px) rotate(${tilt * 4}deg) scale(0.24)`,
                opacity: spread ? 1 : 0,
                transition: `transform ${RIP_SPREAD_MS}ms cubic-bezier(0.22, 1.15, 0.3, 1) ${spreadDelay}ms, opacity 260ms ease ${spreadDelay}ms`,
              }}
            >
             <div
               className={beatClass}
               style={{
                 position: 'absolute',
                 inset: 0,
                 // The 3D perspective has to live on the DIRECT parent of the
                 // flipping face, which is now this beat wrapper.
                 perspective: 700,
                 animationDelay: `${beatDelay}ms`,
               }}
             >
              {/* Gold ray burst behind the card, fires on its flip beat. */}
              {range === 'gold' && (
                <div
                  aria-hidden
                  className="rip-rays"
                  style={{
                    position: 'absolute',
                    width: cardW * 3.4,
                    height: cardW * 3.4,
                    left: '50%',
                    top: '50%',
                    marginLeft: (-cardW * 3.4) / 2,
                    marginTop: (-cardW * 3.4) / 2,
                    background: `repeating-conic-gradient(rgba(${rs.ray},${flipped ? rs.rayAlpha : 0}) 0deg 5deg, rgba(0,0,0,0) 5deg 16deg)`,
                    maskImage: 'radial-gradient(circle, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 60%)',
                    WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 60%)',
                    transition: `background 400ms ease ${flipDelay}ms`,
                  }}
                />
              )}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transformStyle: 'preserve-3d',
                  transform: flipped ? 'rotateY(0deg)' : 'rotateY(180deg)',
                  transition: `transform ${RIP_FLIP_MS}ms cubic-bezier(0.3, 0.9, 0.32, 1.15) ${flipDelay}ms`,
                }}
              >
                <img
                  src={`/skin/cards/${outcome.tier}-${range}.png`}
                  alt=""
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    borderRadius: 10,
                    backfaceVisibility: 'hidden',
                    border: `2px solid ${range === 'gold' ? T.gold : 'rgba(13,15,21,0.9)'}`,
                    boxShadow:
                      range === 'gold' && flipped
                        ? `0 0 22px rgba(${rs.ray},0.55)`
                        : '0 8px 18px rgba(0,0,0,0.45)',
                    transition: `box-shadow 400ms ease ${flipDelay}ms`,
                  }}
                />
                {/* Empty cards: muted tint + hollow hex so "no win" reads as a
                    DESIGNED blank, not a failed image load. */}
                {range === 'empty' && (
                  <div
                    aria-hidden
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 10,
                      backfaceVisibility: 'hidden',
                      background: 'rgba(12, 15, 20, 0.32)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg
                      viewBox="0 0 100 100"
                      style={{ width: '46%', height: '46%', opacity: 0.5 }}
                    >
                      <polygon
                        points="50,8 86,29 86,71 50,92 14,71 14,29"
                        fill="none"
                        stroke="#aab3bf"
                        strokeWidth="5"
                      />
                    </svg>
                  </div>
                )}
                <img
                  src="/skin/cards/back.png"
                  alt=""
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    borderRadius: 10,
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                    border: '2px solid rgba(13,15,21,0.9)',
                  }}
                />
              </div>
              {/* Value block on the card, lands right after its flip. MONEY is
                  the headline (F1: two testers read the factor as noise); the
                  factor keeps its line underneath. An EMPTY card still reads
                  EMPTY — it is a class marker, not a number. Both type sizes
                  are derived from the card box alone (never from the value),
                  so every card in a spread is styled identically (RG-C2). */}
              <div
                // Stable hooks so a probe can measure the TEXT box itself. The
                // card wrapper is not measurable for this: its scrollWidth
                // carries the back image's 2px borders (width:100% + border on
                // a content-box img = cardW+4) and reads as a permanent 4px
                // overflow that has nothing to do with the type.
                className="rip-card-value"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: Math.round(cardH * 0.06),
                  textAlign: 'center',
                  fontFamily: T.mono,
                  fontWeight: 800,
                  fontSize: valueFs,
                  lineHeight: 1.15,
                  // Fitted by construction; nowrap + hidden is the belt to that
                  // brace, so a font fallback can never re-open the overflow.
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  color: rs.color,
                  // fb-d item 8: GOLD gets a plaque behind the digits. On the
                  // gold face the value is dark type over a bright wave plus
                  // the freeze-frame rays, and it disappeared. Keyed to the
                  // range CLASS, so it is identical for every gold card and
                  // for every gold value (RG-C5) — a 5x and a 100x gold wear
                  // exactly the same plate.
                  background:
                    range === 'gold'
                      ? 'linear-gradient(180deg, rgba(6,8,12,0.82) 0%, rgba(6,8,12,0.93) 100%)'
                      : undefined,
                  borderRadius: range === 'gold' ? 6 : undefined,
                  paddingTop: range === 'gold' ? 2 : undefined,
                  paddingBottom: range === 'gold' ? 3 : undefined,
                  textShadow:
                    range === 'gold'
                      ? '0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.9)'
                      : '0 2px 8px rgba(0,0,0,0.9)',
                  opacity: flipped ? 1 : 0,
                  transform: flipped ? 'scale(1)' : 'scale(1.6)',
                  transition: `opacity 240ms ease ${flipDelay + RIP_FLIP_MS * 0.6}ms, transform 240ms cubic-bezier(0.2, 1.4, 0.3, 1) ${flipDelay + RIP_FLIP_MS * 0.6}ms`,
                }}
              >
                {p.multiplierBps === 0n ? RANGE_STYLE.empty.label : `+${formatUsdc(p.payoutLamports)}`}
                {showFactor && (
                  <div
                    className="rip-card-factor"
                    style={{
                      fontWeight: 600,
                      fontSize: factorFsFit,
                      lineHeight: 1.25,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      opacity: p.multiplierBps === 0n ? 0 : 0.82,
                    }}
                  >
                    {p.multiplierBps === 0n ? ' ' : formatMultiplier(p.multiplierBps)}
                  </div>
                )}
              </div>
             </div>
            </div>
          )
        })}
      </div>

      {/* F4 gold beat: a ONE-SHOT freeze-frame on the first gold landing. The
          grid holds oversized for exactly RIP_GOLD_FREEZE_MS behind a gold
          vignette, then releases. Fires at most once per rip and runs the same
          length for a 5x gold and a 100x gold (outcome CLASS, RG-C2). No
          particles: it is a held frame and a wash, nothing is emitted. */}
      {goldFreeze && (
        <div
          aria-hidden
          className="rip-goldfreeze"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            pointerEvents: 'none',
            background: `radial-gradient(58% 52% at 50% 46%, rgba(${RANGE_STYLE.gold.ray},0.22) 0%, rgba(${RANGE_STYLE.gold.ray},0.06) 42%, rgba(0,0,0,0) 74%)`,
          }}
        />
      )}

      {/* Total ribbon once everything is face-up. It measures itself (fb-e
          item 1): the grid above budgets against that height instead of
          growing through it. */}
      <div
        ref={ribbonRef}
        className="rip-ribbon"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: RIP_RIBBON_BOTTOM + foldInset,
          textAlign: 'center',
          fontFamily: T.mono,
          fontWeight: 800,
          fontSize: 30,
          // Gold ONLY on a net win (RG-C2).
          color: outcome.totalPayoutLamports >= outcome.totalWagerLamports ? T.gold : T.text,
          textShadow: '0 2px 10px rgba(0,0,0,0.85)',
          opacity: done ? 1 : 0,
          transform: done ? 'translateY(0)' : 'translateY(14px)',
          transition: 'opacity 380ms ease, transform 380ms cubic-bezier(0.2, 1.1, 0.3, 1)',
        }}
      >
        {/* ── R14 · R1 (jesse's one premium-look FAIL) ────────────────────
            The ribbon carried a text-shadow and nothing else. On FULL and
            portrait it lands on the dark room floor and that is enough; on the
            COMPACT tier the cabinet is shorter, the ribbon lands ON the pack's
            own doodle and the glass tray, and a 30px gold numeral was reading
            against teal swirls and a lit bay. It gets the plate the MULTIPLIER
            strip on the cabinet already uses — the same near-black, the same
            ink hairline, the same radius — on EVERY tier, because one idiom
            for "a readout standing on artwork" is the point; the tier that did
            not strictly need it loses nothing by having it, and a
            tier-conditional plate is a second thing to keep in step. The plate
            is inline-block inside the centred ribbon, so it is exactly as wide
            as the number it is carrying. */}
        <span className="rip-ribbon-plate">
        {formatUsdc(outcome.totalPayoutLamports)}
        {/* On a narrow stage the meta takes its own row: trailing the payout
            inline it wrapped to three lines and the block grew past the space
            the grid had to give it. The test is the STAGE WIDTH — identical
            for every outcome at a given viewport (RG-C5). */}
        <span
          style={
            stageW < RIP_META_INLINE_MIN_W
              ? { display: 'block', fontSize: 13, color: T.dim, marginTop: 2 }
              : { fontSize: 13, color: T.dim, marginLeft: 10 }
          }
        >
          {formatMultiplier(outcome.aggregateBps)} · NET{' '}
          {outcome.totalPayoutLamports >= outcome.totalWagerLamports
            ? `+${formatUsdc(outcome.totalPayoutLamports - outcome.totalWagerLamports)}`
            : `−${formatUsdc(outcome.totalWagerLamports - outcome.totalPayoutLamports)}`}
        </span>
        <div
          style={{
            fontFamily: T.mono,
            fontWeight: 600,
            fontSize: 11,
            letterSpacing: '0.24em',
            color: T.cyan,
            marginTop: 8,
          }}
        >
          TAP TO CONTINUE
        </div>
        </span>
      </div>
    </div>
    </>
  )
}

// ── Settled receipt (Glass Box) ─────────────────────────────────────────────

// fb-e item 2: the verify summary wrapped to two lines at 852x393, where the
// receipt column measures 182px and the full line needs ~252px at its default
// 11px/0.12em. It is the round's PROOF line, so it reads as ONE line on every
// viewport. The ladder is ordered by what costs the reader least: the long
// wording at full size first, then the short wording at full size, and only
// then the size/tracking steps. Each rung is CHOSEN because it fits the
// MEASURED column — nothing is ever clipped, and nowrap is just the belt to
// that brace. Tracking is decoration and is spent FIRST, so the full wording
// survives everywhere it can: desktop, 412 and 390 keep the original
// 11px/0.12em, 360 keeps the same words at tighter tracking, and only the
// 182px landscape column falls back to the short wording (still 11px).
const VERIFY_FS_STEPS = [11, 10, 9] as const
const VERIFY_LS_STEPS = [0.12, 0.06, 0.02] as const
// Inline space the default <summary> disclosure marker takes out of the first
// line. Kept as a budget so the affordance survives the fit.
const VERIFY_MARKER_W = 16
type VerifyFit = { label: string; fs: number; ls: number }
function fitVerifyLine(long: string, short: string, boxW: number): VerifyFit {
  const base = { label: long, fs: VERIFY_FS_STEPS[0], ls: VERIFY_LS_STEPS[0] }
  const avail = boxW - VERIFY_MARKER_W
  if (avail <= 0) return base
  const fits = (s: string, fs: number, ls: number): boolean =>
    s.length * fs * (RIP_MONO_ADVANCE + ls) <= avail
  // 1. the full wording at full size, buying room from the tracking only.
  for (const ls of VERIFY_LS_STEPS) {
    if (fits(long, VERIFY_FS_STEPS[0], ls)) return { label: long, fs: VERIFY_FS_STEPS[0], ls }
  }
  // 2. then the short wording, again largest-first.
  for (const fs of VERIFY_FS_STEPS) {
    for (const ls of VERIFY_LS_STEPS) {
      if (fits(short, fs, ls)) return { label: short, fs, ls }
    }
  }
  return {
    label: short,
    fs: VERIFY_FS_STEPS[VERIFY_FS_STEPS.length - 1],
    ls: VERIFY_LS_STEPS[VERIFY_LS_STEPS.length - 1],
  }
}

function SettledPanel({
  outcome,
  onCollect,
}: {
  outcome: VendingOutcome
  onCollect: () => void
}): React.ReactElement {
  // House Glass Box pattern: auto-verify on mount — re-hash the revealed seed
  // against the commit and re-derive every pack's roll through the SAME
  // public derivation; the receipt then carries a live ✓, not just a claim.
  const [verified, setVerified] = useState<boolean | null>(null)
  // Measured width of the receipt column, for the one-line verify summary.
  const verifyRef = useRef<HTMLDetailsElement | null>(null)
  const [verifyBoxW, setVerifyBoxW] = useState(0)
  useEffect(() => {
    const el = verifyRef.current
    if (!el) return
    const read = (): void => setVerifyBoxW(el.getBoundingClientRect().width)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  /* R16 - item 5. The receipt body's own scroll state, measured exactly the
     way the help panel's is: does it scroll at all (a residual under
     HELP_OVERFLOW_ROUND_PX is rounding, not content), and is it scrolled off
     the top (which is the only thing that makes the top edge a real cut). */
  const receiptScrollRef = useRef<HTMLDivElement | null>(null)
  const [receiptScrolls, setReceiptScrolls] = useState(false)
  const [receiptScrolled, setReceiptScrolled] = useState(false)
  useEffect(() => {
    const el = receiptScrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const read = (): void => {
      const node = receiptScrollRef.current
      if (!node) return
      setReceiptScrolls(node.scrollHeight - node.clientHeight > HELP_OVERFLOW_ROUND_PX)
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  /* R17 - item 1 - THE RECEIPT LAYS OUT ROWS, NOT A GRID OF LEFTOVERS.
     Three builds have now tried to stop a receipt row ending in one lonely
     chip, and each fixed the previous one's mechanism rather than its cause:
     r15 padded a wrapping flex row (the pad WRAPPED past the orphan it was
     balancing), r16 declared a grid and padded the empty cell (the pad held
     cell 2, so the orphan sat LEFT-aligned under a full row - worse than the
     centred one it replaced). The cause was never the padding. It was the
     COLUMN COUNT: 226px of receipt at 1024x600 against a chip pinned to a
     78px box gives two columns, and three chips in two columns is [2,1] no
     matter what is put in the empty cell.
     So the width is derived from what a chip actually NEEDS, not from what it
     prefers. A chip's text measures 33-47px; its 62px min-width is decoration,
     and decoration is what a narrow receipt is allowed to spend. Capacity is
     computed from the real floor (widest TEXT + the chip's own padding and
     border), the rows are then BALANCED over that capacity rather than filled
     greedily - 7 chips in a 3-wide receipt is [3,2,2], not [3,3,1] - and each
     row is its own centred flex line, so a short row is centred by
     construction and its left and right margins are equal by definition
     rather than by a pad landing in the right cell.
     Every input is layout, measured once per settlement: the text width does
     not change when the box does, so the fixed point is stable and the
     observer cannot chase its own output (the r16 trap). */
  const chipRowRef = useRef<HTMLDivElement | null>(null)
  const [chipLayout, setChipLayout] = useState<{ rows: number[]; w: number }>({ rows: [], w: 0 })
  const chipCount = outcome.packs.length
  useEffect(() => {
    const el = chipRowRef.current
    if (!el) return
    const read = (): void => {
      const node = chipRowRef.current
      if (!node) return
      const cs = getComputedStyle(node)
      const inner =
        node.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
      let widestText = 0
      let chrome = 0
      const chips = Array.from(node.querySelectorAll('.vend-chip'))
      for (const kid of chips) {
        const k = kid as HTMLElement
        const ks = getComputedStyle(k)
        chrome = Math.max(
          chrome,
          (parseFloat(ks.paddingLeft) || 0) +
            (parseFloat(ks.paddingRight) || 0) +
            (parseFloat(ks.borderLeftWidth) || 0) +
            (parseFloat(ks.borderRightWidth) || 0),
        )
        // The TEXT, not the box: a Range over the box would just report the
        // width the layout already gave it, which is how a measurement starts
        // measuring its own output.
        const wk = document.createTreeWalker(k, NodeFilter.SHOW_TEXT)
        let t: Node | null
        while ((t = wk.nextNode())) {
          if (!t.textContent || !t.textContent.trim()) continue
          const rg = document.createRange()
          rg.selectNodeContents(t)
          for (const q of Array.from(rg.getClientRects())) widestText = Math.max(widestText, q.width)
        }
      }
      if (inner <= 0 || chips.length === 0 || widestText <= 0) return
      const floorW = Math.ceil(widestText + chrome)
      const preferredW = Math.max(floorW, SETTLED_CHIP_MIN_W + chrome)
      const capacity = Math.max(
        1,
        Math.floor((inner + SETTLED_CHIP_GAP_PX) / (floorW + SETTLED_CHIP_GAP_PX)),
      )
      const rowCount = Math.max(1, Math.ceil(chipCount / capacity))
      const base = Math.floor(chipCount / rowCount)
      const rem = chipCount % rowCount
      // Fuller rows FIRST, so the row that ends the receipt is the smallest one
      // and never the odd one out.
      const rows: number[] = []
      for (let r = 0; r < rowCount; r++) rows.push(base + (r < rem ? 1 : 0))
      const cols = rows[0] ?? 1
      const w = Math.max(
        1,
        Math.min(preferredW, Math.floor((inner - SETTLED_CHIP_GAP_PX * (cols - 1)) / cols)),
      )
      setChipLayout((prev) =>
        prev.w === w && prev.rows.length === rows.length && prev.rows.every((v, i) => v === rows[i])
          ? prev
          : { rows, w },
      )
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [chipCount])
  // A NET WIN is payout >= stake — never "payout > 0" (RG-C2: a partial return
  // is a loss and must not wear win styling).
  const netWin = outcome.totalPayoutLamports >= outcome.totalWagerLamports
  // One-line verify summary, fitted to the measured receipt column (fb-e
  // item 2). Keyed to the VERIFICATION state and the column width only — it
  // never reads the payout, so a win and a loss wear the identical line.
  const verifyFit = fitVerifyLine(
    verified === true
      ? '✓ ROUND VERIFIED · VIEW RECEIPT'
      : verified === false
        ? '! VERIFICATION MISMATCH · VIEW RECEIPT'
        : 'VERIFYING ROUND… · VIEW RECEIPT',
    verified === true
      ? '✓ VERIFIED · RECEIPT'
      : verified === false
        ? '! MISMATCH · RECEIPT'
        : 'VERIFYING… · RECEIPT',
    verifyBoxW,
  )
  const verifyLabel = verifyFit.label
  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const bytes = outcome.serverSeedHex.match(/.{2}/g)
        if (!bytes) throw new Error('bad seed hex')
        const seed = new Uint8Array(bytes.map((b) => parseInt(b, 16)))
        const hashBuf = new Uint8Array(await crypto.subtle.digest('SHA-256', seed))
        const hashHex = Array.from(hashBuf)
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
        if (hashHex !== outcome.serverSeedHashHex) {
          if (alive) setVerified(false)
          return
        }
        for (const p of outcome.packs) {
          const roll = await derivePackRoll(seed, p.packIndex, outcome.tier)
          if (roll !== p.roll) {
            if (alive) setVerified(false)
            return
          }
        }
        if (alive) setVerified(true)
      } catch {
        if (alive) setVerified(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [outcome])
  // ── Fit the receipt to the VISIBLE viewport (fb-d item 2) ────────────────
  // The panel is an absolute child of the stage box, and that box is taller
  // than the fold on a laptop and on compact landscape. maxHeight:92% of the
  // BOX therefore sized the card against pixels the player cannot see, and
  // COLLECT — the only way out of the settled phase — landed below the fold at
  // 852x393 and behind the portrait control band at 360x740 (measured
  // [59,651,242x48], centre tap eaten by .vend-portrait-row). The card is now
  // capped by the on-screen band instead, with COLLECT pinned inside it.
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const [fit, setFit] = useState({ h: 0, shift: 0 })
  useEffect(() => {
    const measure = (): void => {
      const node = overlayRef.current
      if (!node) return
      const r = node.getBoundingClientRect()
      const top = Math.max(r.top, 0)
      const bottom = Math.min(r.bottom, window.innerHeight)
      // Centre on the VISIBLE band, not on the (taller) stage box: centring on
      // the box is what pushed COLLECT off-screen in the first place.
      setFit({
        h: Math.max(0, Math.round(bottom - top)),
        shift: Math.round((top + bottom) / 2 - (r.top + r.bottom) / 2),
      })
    }
    measure()
    // R16 - item 5. resize + scroll were not the only ways this box can move.
    // --vend-legal-h is a MEASURED reserve that lands a frame after the
    // settlement mounts, and when it did, the overlay got shorter while the
    // card kept the maxHeight it had been given from the taller box - so the
    // card hung out of its own positioner's floor and sliced the compliance
    // line it was supposed to stop above (measured at every compact fold,
    // 13px of overlap on the first line and 3px on the second). The box now
    // reports its own changes.
    const ro =
      typeof ResizeObserver !== 'undefined' && overlayRef.current
        ? new ResizeObserver(measure)
        : null
    if (ro && overlayRef.current) ro.observe(overlayRef.current)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure)
    }
  }, [])
  return (
    <>
      {/* R7 · blocker 2: the dim is its own uniform layer now (see RevealScrim).
          It used to be this box's own radial background, which made the dim the
          shape of the cabinet COLUMN and left the console it is bolted to at
          full brightness with a hard step between them. */}
      <RevealScrim dim={REVEAL_DIM_SETTLED} />
      <div
        ref={overlayRef}
        className="vend-settled-pos"
        style={{
          position: 'absolute',
          top: 0,
          // R10 · autisk nit: start at the cabinet's painted LEFT edge, the
          // mirror of the right-hand clamp below, so the card centres on the
          // machine instead of on the stage column. 0 everywhere the console
          // is not bolted on, so portrait and the band are untouched.
          left: 'var(--vend-clear-l, 0px)',
          // R8 · N2: stop at the console, never under it. See --vend-clear-r.
          right: 'var(--vend-clear-r, 0px)',
          // R16 · item 5: and above the compliance line. The receipt card is
          // centred on the CABINET while the rail is centred on the PAIR, so
          // the card's edge fell in the middle of the legal line and sliced it
          // ("...LY FAIR / ...MITS" left showing at 1024x600). Same reserve as
          // the rip layer, same reason.
          bottom: 'max(var(--vend-panel-h, 0px), var(--vend-legal-h, 0px))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          // No background and no blur: this box is now only a POSITIONER for
          // the receipt, and it keeps pointer-events so a click outside the
          // card still lands where it always did.
          zIndex: REVEAL_RECEIPT_Z,
        }}
      >
      <Card
        dark
        className="vend-receipt"
        style={{
          width: 'min(430px, 92%)',
          // Capped by what is ON SCREEN, and shifted onto the visible band.
          maxHeight: fit.h > 0 ? Math.max(160, fit.h - 16) : '92%',
          transform: fit.shift !== 0 ? `translateY(${fit.shift}px)` : undefined,
          // The CARD no longer scrolls as a whole — the receipt body does,
          // inside it, so COLLECT stays pinned in view (fb-d item 2).
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          position: 'relative',
          // Bolted-plaque treatment (HUD-as-signage, matches the machine's
          // info panel): inset bevel + corner rivets — identical for every
          // outcome (RG-C5: structure, not celebration).
          border: '1px solid rgba(13,15,21,0.9)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -1px 0 rgba(0,0,0,0.45), 0 18px 40px rgba(0,0,0,0.5)',
        }}
      >
        {[
          { top: 7, left: 8 },
          { top: 7, right: 8 },
          { bottom: 7, left: 8 },
          { bottom: 7, right: 8 },
        ].map((pos, i) => (
          <span
            key={i}
            aria-hidden
            style={{
              position: 'absolute',
              width: 4,
              height: 4,
              borderRadius: 2,
              background: 'rgba(122,134,152,0.5)',
              boxShadow: 'inset 0 1px 1px rgba(0,0,0,0.6)',
              ...pos,
              zIndex: 1,
            }}
          />
        ))}
        {/* Receipt body: the ONLY scrolling region. Everything the player can
            read scrolls here; the way OUT (COLLECT) is a sibling below, so it
            can never be scrolled or folded away. */}
        <div
          ref={receiptScrollRef}
          className={`vend-receipt-scroll${receiptScrolls ? '' : ' is-static'}${receiptScrolled ? ' is-scrolled' : ''}`}
          onScroll={(e) => setReceiptScrolled(e.currentTarget.scrollTop > 0)}
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            overscrollBehavior: 'contain',
          }}
        >
        {/* F3 — the verdict in one glance. Eyebrow reads the outcome CLASS
            (gold present / tray paid / tray empty), never the size of the
            number; it is the same neutral type in all three cases. */}
        <div
          style={{
            fontFamily: T.mono,
            fontSize: 12,
            letterSpacing: '0.18em',
            color: T.dim,
            textAlign: 'center',
          }}
        >
          {outcome.goldCount > 0
            ? 'GOLD VEND'
            : outcome.totalPayoutLamports > 0n
              ? 'PAID OUT'
              : 'NO RETURN'}
        </div>
        {/* R20: FitLine - the line fits the card (a 20,000,000.00 payout is
            264px at 40px on a 226px card at 1024x600); size only, floor 11. */}
        <FitLine
          size={40}
          text={formatUsdc(outcome.totalPayoutLamports)}
          style={{
            fontFamily: T.mono,
            fontWeight: 800,
            textAlign: 'center',
            // Gold ONLY on a net win (RG-C2: a partial-loss return must not
            // wear win styling).
            color: netWin ? T.gold : T.text,
            margin: '6px 0 2px',
          }}
        />
        {/* Symmetric net delta, now the hero line under the payout: identical
            size, weight and layout win or loss — only the sign and the
            class-keyed color differ (RG-C2). */}
        <FitLine
          size={20}
          text={`NET ${
            netWin
              ? `+${formatUsdc(outcome.totalPayoutLamports - outcome.totalWagerLamports)}`
              : `−${formatUsdc(outcome.totalWagerLamports - outcome.totalPayoutLamports)}`
          }`}
          style={{
            fontFamily: T.mono,
            fontWeight: 800,
            letterSpacing: '0.04em',
            color: netWin ? T.gold : T.text,
            textAlign: 'center',
            marginTop: 2,
          }}
        />
        {/* Secondary meta: the factor lives here now (F1), with the stake and
            the gold count. */}
        <div
          className="vend-settled-meta"
          style={{ fontFamily: T.mono, fontSize: 13, color: T.dim, marginTop: 6 }}
        >
          {/* R14 · F2. This line broke as "3.00 staked · / 0.66x" — a line
              ENDING on a separator, the mirror of the PACKS defect. Each
              "value · " group is nowrap and carries its own separator, so a
              break can only land between two whole facts. */}
          {/* Binding each separator to the fact on its LEFT stopped a line
              STARTING on one and started lines ENDING on one instead ("3.00
              staked ·" at every compact fold, "0.50x ·" at 1280x800). There is
              no side to bind a separator to that survives both, because the
              defect is the separator being AT the break at all. So on this line
              the separators stop being painted glyphs and become SPACING: each
              fact is a nowrap chip in a wrapped, centred row, the separators
              stay in textContent (every gate that reads this line still reads
              the same string), and a wrap now lands in the gap between two
              whole facts. */}
          <span className="vend-nb">{outcome.tierLabel}</span>
          <span className="vend-sep-vh">{' · '}</span>
          <span className="vend-nb">{formatUsdc(outcome.totalWagerLamports)} staked</span>
          <span className="vend-sep-vh">{' · '}</span>
          <span className="vend-nb">{formatMultiplier(outcome.aggregateBps)}</span>
          <span className="vend-sep-vh">{' · '}</span>
          {/* The gold token is ONE word to a reader ("no gold" / "3 GOLD") and
              broke across lines at 390w as "… 0.41x · no" / "gold". nowrap on
              the token only — the line still wraps at the other separators, so
              the card cannot overflow at 360w. */}
          <span style={{ whiteSpace: 'nowrap' }}>
            {outcome.goldCount > 0 ? `${outcome.goldCount} GOLD` : 'no gold'}
          </span>
        </div>
        <div
          ref={chipRowRef}
          className="vend-chiprow"
          style={{
            display: 'flex',
            gap: SETTLED_CHIP_GAP_PX,
            margin: '14px 0',
            // The first frame lays the chips out naturally, wrapping and
            // centred: that is the frame the TEXT measurement is taken from,
            // and it is also a correct (if unbalanced) rendering, so nothing
            // is ever laid out wrong even for the one frame before the
            // observer answers.
            ...(chipLayout.rows.length > 0
              ? { flexDirection: 'column' as const, alignItems: 'center' }
              : { flexWrap: 'wrap' as const, justifyContent: 'center' }),
          }}
        >
          {chipLayout.rows.length > 0
            ? (() => {
                let i = 0
                return chipLayout.rows.map((k, r) => {
                  const slice = outcome.packs.slice(i, i + k)
                  i += k
                  return (
                    <div
                      key={r}
                      className="vend-chipline"
                      style={{
                        display: 'flex',
                        gap: SETTLED_CHIP_GAP_PX,
                        justifyContent: 'center',
                      }}
                    >
                      {slice.map((p) => (
                        <PackChip key={p.packIndex} pack={p} width={chipLayout.w} />
                      ))}
                    </div>
                  )
                })
              })()
            : outcome.packs.map((p) => <PackChip key={p.packIndex} pack={p} />)}
        </div>
        <details ref={verifyRef} style={{ marginTop: 12 }}>
          <summary
            style={{
              fontFamily: T.mono,
              fontSize: verifyFit.fs,
              letterSpacing: `${verifyFit.ls}em`,
              color: verified === true ? T.cyan : verified === false ? '#e5484d' : T.faint,
              cursor: 'pointer',
              // Fitted by construction (see fitVerifyLine); nowrap is the belt
              // so a font fallback cannot re-open the two-line wrap.
              whiteSpace: 'nowrap',
            }}
          >
            {verifyLabel}
          </summary>
          <div style={{ fontFamily: T.mono, fontSize: 11, color: T.dim, lineHeight: 1.7, marginTop: 8, wordBreak: 'break-all' }}>
            <div>round: {outcome.roundIdHex}</div>
            <div>seed hash (shown before the vend): {outcome.serverSeedHashHex}</div>
            <div>seed (revealed now): {outcome.serverSeedHex}</div>
            <div style={{ marginTop: 6 }}>
              each pack i draws roll = SHA-256(seed, "VENDPACK:{outcome.tier}", i, attempt) mod
              100000 and reads the {outcome.tier.toUpperCase()} machine's fixed public prize table:
            </div>
            {outcome.packs.map((p) => (
              <div key={p.packIndex}>
                pack {p.packIndex + 1}: roll {p.roll.toString()} → {p.prizeId} ({formatMultiplier(p.multiplierBps)}) →{' '}
                {formatUsdc(p.payoutLamports)}
              </div>
            ))}
          </div>
        </details>
        </div>
        {/* COLLECT: pinned to the panel floor, outside the scroller. It is the
            only exit from the settled phase, so it is never allowed to sit
            below a fold or behind the control band. */}
        <button
          type="button"
          onClick={onCollect}
          className="vend-collect"
          style={{
            ...btnBase,
            // btnBase is now a CREAM key with a cream underside; COLLECT lives
            // on the dark receipt and keeps its own dark bevel, or the panel
            // grows a pale lip that belongs to a different object.
            // R18: it is still a KEY, though, and it was the one member of the
            // family with no wall at all — a flat cyan rectangle on a dark
            // panel. It gets the same 4px underside, drawn in the receipt's own
            // black instead of in the console's enamel, so the whole machine
            // has exactly ONE key idiom in exactly two finishes.
            boxShadow: [
              'inset 0 1px 0 rgba(255,255,255,0.14)',
              'inset 0 -3px 5px rgba(0,0,0,0.55)',
              `0 ${CAP_DROP_PX}px 0 #05070a`,
              `0 ${CAP_DROP_PX + 1}px 0 rgba(0,240,255,0.28)`,
              `0 ${CAP_DROP_PX + 2}px 8px rgba(0,0,0,0.62)`,
              '0 0 18px rgba(0,240,255,0.22)',
            ].join(', '),
            flex: '0 0 auto',
            width: '100%',
            marginTop: 12,
            fontSize: 15,
            padding: '13px 0',
            borderColor: T.cyan,
            // Opaque base under the cyan wash: the receipt sits over the lit
            // cabinet, and a translucent CTA let the coils read through it
            // (same paint lesson as the plateau disc, fb-d item 4).
            background: `linear-gradient(0deg, ${T.cyanDim}, ${T.cyanDim}), rgba(8,11,16,0.94)`,
            color: T.cyan,
            letterSpacing: '0.1em',
          }}
        >
          COLLECT
        </button>
      </Card>
      </div>
    </>
  )
}

// ── The Experience ──────────────────────────────────────────────────────────

export function VendingExperience(): React.ReactElement {
  const c = useVendingController()
  const reduced = useReducedMotion()
  const [showHelp, setShowHelp] = useState(false)
  /* R10 · autisk: the help scroller only scrolls when it has something worth
     scrolling. A sub-pixel layout leaves 1px of scrollHeight on some folds,
     and Windows answers a 1px overflow with a full classic scrollbar track
     down a cream enamel plate. Measured, not guessed: at or under
     HELP_OVERFLOW_ROUND_PX the box stops being a scrollport, which also gives
     the content back the ~15px the track was taking, so the "overflow" it was
     reporting usually disappears with it. */
  const helpScrollRef = useRef<HTMLDivElement | null>(null)
  const [helpScrolls, setHelpScrolls] = useState(true)
  /** R11: whether the help scroller has anything ABOVE its top cut edge. Drives
   *  the top fade, which otherwise washed the first heading on open. */
  const [helpScrolled, setHelpScrolled] = useState(false)
  /** R18 · the typed price's DRAFT. Non-null exactly while the box is being
   *  edited; the readout falls back to committed state the instant it is not,
   *  so there is only ever ONE source of truth for the number on screen and it
   *  is the provider's. A draft is a string, never a number: "2." and "0" are
   *  legal things to be halfway through typing and neither is a price. */
  const [priceDraft, setPriceDraft] = useState<string | null>(null)
  /** The same draft, readable SYNCHRONOUSLY. Escape has to (a) drop the draft
   *  and (b) blur — and blur fires the commit handler, which in a state-only
   *  version still closes over the draft as it was at the last render and
   *  therefore committed the very value Escape was cancelling. Measured: typing
   *  "4" and pressing Escape committed 4.00. The ref is the value the commit
   *  reads; the state is only what the box renders. */
  const priceDraftRef = useRef<string | null>(null)
  const setPriceDraftBoth = (v: string | null): void => {
    priceDraftRef.current = v
    setPriceDraft(v)
  }
  // Pack-rip cutscene: player-toggleable; reduced-motion always skips it.
  const [cutsceneOn, setCutsceneOn] = useState(true)
  const [ripDone, setRipDone] = useState(false)
  useEffect(() => {
    if (!showHelp) return
    setHelpScrolled(false)
    const measure = (): void => {
      const el = helpScrollRef.current
      if (!el) return
      // Measured in the mode it is CURRENTLY in, and the switch is stable in
      // both directions: a vertical scrollbar costs WIDTH, so dropping it can
      // only make the content shorter, never taller.
      setHelpScrolls(el.scrollHeight - el.clientHeight > HELP_OVERFLOW_ROUND_PX)
    }
    measure()
    window.addEventListener('resize', measure)
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined' && helpScrollRef.current) {
      ro = new ResizeObserver(measure)
      ro.observe(helpScrollRef.current)
    }
    return () => {
      window.removeEventListener('resize', measure)
      ro?.disconnect()
    }
  }, [showHelp, helpScrolls])
  const { state } = c
  // The ARMED machine on the turntable.
  const [machine, setMachine] = useState<VendingTierId>(state.selectedTier)
  const phaseKind = state.phase.kind
  const tier = machine
  const stageRef = useRef<HTMLDivElement | null>(null)
  // ── OPTIONAL slot selection (pure presentation) ──────────────────────────
  // Which glass slots the player punched, in selection order (FIFO). Max =
  // current packCount; the (n+1)th pick drops the OLDEST. Selecting never
  // touches the rolls — only which physical slot each pack visibly vends from.
  const [selectedSlots, setSelectedSlots] = useState<number[]>([])
  // The slot→pack map FROZEN at VEND time so a settle-time clear can't move the
  // in-flight drops (the canvas bakes each drop's slot on dispense anyway).
  const [committedSlotOrder, setCommittedSlotOrder] = useState<readonly number[] | null>(null)
  const packCount = state.packCount
  const toggleSlot = (slot: number): void => {
    if (phaseKind !== 'ready') return // inert mid-vend / during overlays
    setSelectedSlots((prev) => {
      if (prev.includes(slot)) return prev.filter((s) => s !== slot)
      const next = [...prev, slot]
      while (next.length > packCount) next.shift() // FIFO: drop the oldest pick
      return next
    })
  }
  // packCount lowered below the pick count → trim the NEWEST picks to fit.
  useEffect(() => {
    setSelectedSlots((prev) => (prev.length > packCount ? prev.slice(0, packCount) : prev))
  }, [packCount])
  // ── F6: the code panel. Tim: "you need to type how much you want of what
  // Row" — so the rail carries machine hardware, an LED readout plus real
  // keys, instead of a translucent web bar. A code is entered in two presses,
  // shelf then column (A then 1 = A1); `pendingRow` is the half-typed shelf.
  // The press ends in the SAME toggleSlot the glass cells call, so typing a
  // code and tapping the slot are one behaviour with one FIFO rule.
  const [pendingRow, setPendingRow] = useState<number | null>(null)
  const pressRow = (row: number): void => {
    if (phaseKind !== 'ready') return
    setPendingRow((prev) => (prev === row ? null : row))
  }
  const pressColumn = (col: number): void => {
    if (phaseKind !== 'ready' || pendingRow === null) return
    toggleSlot(pendingRow * SLOT_COLUMNS + col)
    setPendingRow(null)
  }
  const clearPicks = (): void => {
    setSelectedSlots([])
    setPendingRow(null)
  }
  // ── R13 · THE CONSOLE'S CONTENT TIER, AND THE ROTATE GATE ────────────────
  // Both are read EAGERLY from matchMedia, the way isPortrait already is: a
  // lazy post-mount read would paint the FULL stack for one frame at 1366x760
  // and then flip the whole console, and a first-paint measurement must never
  // catch the wrong tier (the r9 lesson, kept).
  //   consoleTierCompact — the console carries the SHORT content stack
  //     (BALANCE · PACK PRICE · PACKS · TOTAL/MAX WIN · VEND + help), with the
  //     machine badge, the CUTSCENE key and the compliance line lifted into a
  //     slim top strip (the portrait idiom). Chosen on the available console
  //     HEIGHT and nothing else (SPEC-INKHW E2): the console's height IS the
  //     cabinet body's height and the cabinet is a dvh expression, so the
  //     query is a max-height. Never a width query — width is exactly what the
  //     retired band mode decided on, and it is what it got wrong.
  //   rotateGate — under ROTATE_MIN_H the pair cannot be drawn attached with
  //     44px targets at all, so the only fallback Tim allows fires (SPEC-INKHW
  //     E3, the `mobile-portrait-ui` gate): ask for portrait. Never cards.
  const [consoleTierCompact, setConsoleTierCompact] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MQ_CONSOLE_COMPACT).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(MQ_CONSOLE_COMPACT)
    const apply = (): void => setConsoleTierCompact(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])
  const [rotateGate, setRotateGate] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MQ_ROTATE).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(MQ_ROTATE)
    const apply = (): void => setRotateGate(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])
  // ── R19 · A4 · THE WIDE FOLD ─────────────────────────────────────────────
  // Read EAGERLY, like every other tier flag on this component, and from a
  // PURE FUNCTION of the viewport rather than a measurement: wideFoldFor
  // evaluates the same scale arithmetic the CSS does, so the class this
  // publishes and the `--vend-cab` the sheet computes can never disagree, and
  // there is no measure -> layout -> measure loop (the flag decides the
  // cabinet's size, so it must not be derived from it).
  //
  // NOT a media query, because the condition is not expressible as one: both
  // sides of it are min()/max() expressions over vw AND vh at once. The flag
  // publishes `.vend-wide` on the root and every rule in this round keys off
  // that class, which is the same DOM/CSS single-source discipline MQ_ATTACHED
  // gives the other two tiers.
  const [wideFold, setWideFold] = useState(
    () => typeof window !== 'undefined' && wideFoldFor(window.innerWidth, window.innerHeight),
  )
  // R20 · TASK B. The TALL third plate is an OPTION Tim asked to see, behind a
  // URL flag (?plate=tall) so the default build is unchanged without it. Read
  // once: a flag is not a fold, it does not change on resize.
  const plateTall = useMemo(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('plate') === PLATE_TALL_FLAG,
    [],
  )
  useEffect(() => {
    const apply = (): void => setWideFold(wideFoldFor(window.innerWidth, window.innerHeight))
    apply()
    window.addEventListener('resize', apply)
    window.addEventListener('orientationchange', apply)
    return () => {
      window.removeEventListener('resize', apply)
      window.removeEventListener('orientationchange', apply)
    }
  }, [])
  // SINGLE-SCREEN PORTRAIT (SPEC-PORTRAIT-0831): phones held upright get the
  // four-band layout — top strip / stage / floating controls / money strip —
  // inside one 100dvh screen with NO page scroll. Same query as the CSS block
  // below, so DOM and layout can never disagree. Read EAGERLY (lazy initial
  // state, not a post-mount effect) so the very first paint is already the
  // portrait tree — a first-paint measurement must never catch the desktop
  // arrangement. Slot-picking is offered here whenever the stage still renders
  // the canvas >=337px wide (so every hit-cell clears 44px) — which is a
  // MEASURED condition, not a property of the orientation: see the
  // ResizeObserver below.
  const [isPortrait, setIsPortrait] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia(MQ_PORTRAIT).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(MQ_PORTRAIT)
    const apply = (): void => setIsPortrait(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])
  // ── Live geometry (ResizeObserver, not a mount-time snapshot) ─────────────
  // Two measured numbers drive two rules that a media query CANNOT express,
  // because both depend on the RENDERED height budget (dvh minus browser
  // chrome), not on the declared viewport width:
  //   stageCanvasW — the real CSS width of the machine canvas. On a SHORT
  //     portrait phone (360x740, 412x738: the address bar eats ~80-180px) the
  //     flex cap shrinks the cabinet to ~274px, and the percent-positioned
  //     hit-cells shrink with it to ~35.7px — under the 44px touch floor. So
  //     the compact-landscape rule mirrors here: below the floor slot-pick is
  //     NOT OFFERED at all (overlay off, hint+CLEAR hidden, picks cleared).
  //   moneyStripH — the real height of the fixed bottom money strip, which is
  //     what the root must reserve as padding. A hard-coded reserve
  //     under-counted it on small phones and the strip painted over the
  //     stepper row (blind mobile QA, 2026-08-31).
  //   codePanelH — the real height of the desktop code panel, which sits at
  //     the BOTTOM of the stage box. The rip and receipt overlays are absolute
  //     children of that box, so without this they would grow over the panel
  //     and push their own bottom-anchored controls (SKIP, the total ribbon)
  //     below a laptop fold. The overlays stop exactly above the panel.
  //   railLegalH — R16 · items 1 + 5. The compliance line lives INSIDE the
  //     stage box on the compact tier (it is the rail's ready/settled
  //     content), and both overlays that cover the machine are absolute
  //     children of that same box: the cutscene painted its 70%-opaque
  //     SKIP key straight across the line (measured 119.7x14px at 1024x600,
  //     127.5x14 at 900x700) and the settled receipt sliced it in half
  //     ("...LY FAIR / ...MITS", 239.6px of a 376.4px line). A legal claim is
  //     not something an overlay gets to half-print, so the overlays now STOP
  //     above it, exactly the way they already stop above the code panel. One
  //     measured reserve, two defects, no copy touched and no line hidden.
  const turntableRef = useRef<HTMLDivElement | null>(null)
  const moneyStripRef = useRef<HTMLDivElement | null>(null)
  const codePanelRef = useRef<HTMLDivElement | null>(null)
  const railLegalRef = useRef<HTMLDivElement | null>(null)
  const [stageCanvasW, setStageCanvasW] = useState(0)
  const [moneyStripH, setMoneyStripH] = useState(0)
  const [codePanelH, setCodePanelH] = useState(0)
  const [railLegalH, setRailLegalH] = useState(0)
  /** R6 · finding 5: the code panel's own CONTENT width, measured live (the
   *  transform:scale trap, learning 13 — the camera scales this box during the
   *  opening, so the number comes from clientWidth + computed padding, which
   *  are layout, not from a rect). 0 until the first observation. */
  const [codePanelInnerW, setCodePanelInnerW] = useState(0)
  // fb-d item 10: the turntable arrows sit at -8px on the STAGE, which is the
  // right rule while the stage is height-capped and therefore narrower than its
  // column (390x844: stage left 21.6 -> arrow lands on 13.6). At 412x915 the
  // stage is capped by WIDTH instead, so it fills the column and the same -8
  // put the left arrow on x=0.3, flush against the screen edge.
  //
  // Shrinking the stage to buy the gutter was measured and REJECTED: at 390 the
  // canvas is 346.9px against the 337px slot-pick touch floor, so a 28px
  // reserve would take 390 below it and silently kill hand-picking. The ARROW
  // moves instead — clamped so it can never come closer than ARROW_MIN_EDGE to
  // the viewport, and otherwise still hugging the cabinet exactly as before.
  const [arrowInset, setArrowInset] = useState(ARROW_REST_INSET)
  // R13 · the compact console does not offer hand-picking, and that is not a
  // preference: below the FULL threshold the cabinet canvas is under
  // SLOT_PICK_MIN_CANVAS_PX anyway (354px at the threshold itself, falling
  // from there), so the hit cells would be under the 44px floor. Not offering
  // it is also what pays for the compact chrome — the code panel and its
  // keypad do not mount, which is the ~110px the top strip and the smaller
  // rail spend.
  const slotPickOffered =
    !rotateGate && !consoleTierCompact && stageCanvasW >= SLOT_PICK_MIN_CANVAS_PX
  // ── THE ATTACHED SIDE CONSOLE (SPEC-INKHW D1, now E1) ────────────────────
  // R13: EVERY non-portrait viewport gets the bolted console. The old
  // "desktop and wide landscape only" boundary is gone with the band it chose
  // between — there is no landscape arrangement left in which the controls are
  // loose cards. The only thing that can take the console away now is the
  // rotate gate, i.e. a fold too short to draw the pair at the 44px floor at
  // all; below it there is no game surface to attach anything to.
  const consoleAttached = !isPortrait && !rotateGate
  /** R19 · A4. THE THIRD PANEL is built when the fold is wide enough to hold
   *  it without shrinking the pair (wideFold) AND the feature it hosts is
   *  offered at all. On every other landscape fold the two plates stay UNDER
   *  the pair — but spanning its FULL painted width instead of sitting 80px
   *  inboard of each edge, which is what gives a 1366x768 laptop all five
   *  column keys there too. */
  const wideLayout = consoleAttached && wideFold
  const codePlate = wideLayout && slotPickOffered
  // The console's INNER width, derived from the measured cabinet canvas width
  // and the same two consts the CSS uses (plate padding 2 x 10 + border 2 x 2).
  // Below CONSOLE_COMPACT_W the steppers take their two-row form. Measured, so
  // a browser zoom or a short fold moves it exactly when it should.
  const consoleCompact =
    consoleAttached && stageCanvasW > 0 && stageCanvasW * CONSOLE_GEOM.w - 24 < CONSOLE_COMPACT_W
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        // border-box via the live rect: contentRect would drop the strip's
        // own padding (including the safe-area inset) from the reserve.
        const h = e.target.getBoundingClientRect()
        if (e.target === turntableRef.current) {
          // LAYOUT width, not the live rect: while the opening camera holds the
          // stage under a scale the rect reads shrunken, which would drop the
          // canvas under the 337px slot-pick floor, unmount the code panel and
          // change the stage height MID-DOLLY — i.e. the machine would pop at
          // the exact moment the spec forbids it.
          setStageCanvasW((e.target as HTMLElement).offsetWidth)
          // Re-clamp the arrow gutter off the same live geometry (item 10),
          // again from layout so the camera cannot move the arrows.
          const stage = stageRef.current
          const root = rootRef.current
          if (stage && root) {
            const pb = rootPadBox(root)
            const lr = layoutRect(stage, root)
            const left = pb.x + lr.x
            const right = left + lr.w
            const needLeft = ARROW_MIN_EDGE - left
            const needRight = ARROW_MIN_EDGE - (window.innerWidth - right)
            setArrowInset(
              Math.max(ARROW_REST_INSET, Math.round(Math.max(needLeft, needRight))),
            )
          }
        } else if (e.target === railLegalRef.current || e.target === stageRef.current) {
          // R16 - items 1 + 5, second cut. The first one published the LINE's
          // own height and the overlays came out 1px short of it on every fold
          // that had a reserve at all: the rail has its own bottom padding and
          // border under the line, and neither is in the line's box. The
          // honest quantity is the DISTANCE from the stage's floor to the top
          // of the line, so that is what is measured - walked up the offsetTop
          // chain, which is layout and therefore immune to the opening
          // camera's scale (learning 13, and the r15 C2 trap where an integer
          // offset API hid a sub-pixel drift). Re-taken when the STAGE resizes
          // too: the line does not change size when the cabinet does, so an
          // observer watching only the line goes stale on a resize.
          // Only ever RAISED from a real measurement. The stage is observed
          // too, and during the vending phase the compliance line is not
          // rendered at all - so a stage observation taken then would compute
          // the reserve from a null element and publish 0, which is exactly
          // the race that left the receipt slicing the line on two folds in
          // one gate run and two different folds in the next. Zeroing is the
          // reset effect's job and nothing else's.
          const reserve = legalReserve(railLegalRef.current, stageRef.current)
          if (reserve > 0) setRailLegalH(reserve)
        } else if (e.target === codePanelRef.current) {
          setCodePanelH(Math.round(h.height))
          const el = e.target as HTMLElement
          const cs = getComputedStyle(el)
          setCodePanelInnerW(
            el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0),
          )
        } else if (e.target === moneyStripRef.current) {
          setMoneyStripH(Math.round(h.height))
        }
      }
    })
    if (turntableRef.current) ro.observe(turntableRef.current)
    if (moneyStripRef.current) ro.observe(moneyStripRef.current)
    if (codePanelRef.current) ro.observe(codePanelRef.current)
    if (railLegalRef.current) ro.observe(railLegalRef.current)
    if (stageRef.current) ro.observe(stageRef.current)
    return () => ro.disconnect()
    // Re-armed when a band MOUNTS or unmounts (the code panel appears with
    // slot-pick, the rail's legal line with the compact tier); a bare re-run
    // every render would rebuild the observer in a measure -> setState ->
    // measure loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPortrait, slotPickOffered, consoleTierCompact, phaseKind])

  // R16. The reserve is STICKY across the vending phase, where the compliance
  // line is deliberately not rendered (r14 - F6) but no overlay exists either.
  // Zeroing it there meant the rip layer mounted on the next settlement with a
  // 0px reserve and corrected itself a frame later - a pop, and the exact
  // defect the measured --vend-panel-h reserve exists to avoid. It is dropped
  // only when the layout that puts a legal line under the machine goes away.
  useEffect(() => {
    if (!consoleTierCompact || isPortrait) setRailLegalH(0)
  }, [consoleTierCompact, isPortrait])

  // ── THE ROOM FRAME + THE OPENING (SPEC-OPENING-0901) ──────────────────────
  // The plate is not "cover, center bottom" any more: it is SIZED AND PLACED so
  // the painted alcove lands exactly around the cabinet, at whatever size the
  // layout gave the cabinet on this viewport. Everything is derived from the
  // LIVE machine box, so the machine geometry consts in VendingMachineCanvas
  // are never touched to make the room fit.
  const rootRef = useRef<HTMLDivElement | null>(null)
  const roomCamRef = useRef<HTMLDivElement | null>(null)
  const plate = isPortrait ? ROOM_PLATE.portrait : ROOM_PLATE.wide
  const [roomGeom, setRoomGeom] = useState<{
    frame: RoomFrame
    pad: { w: number; h: number }
    stage: { x: number; y: number }
    /** R15 · F5. The opening's hero offset, in LAYOUT px: how far right the
     *  stage has to be pushed for the CABINET (not the pair) to stand centred
     *  in the painted alcove. It is exactly `anchorCx - cabinetCx`, i.e. the
     *  half of the pair the invisible console is reserving, and it is 0 in
     *  portrait for free because there the alcove is anchored on the cabinet. */
    hero: number
  } | null>(null)
  const roomGeomRef = useRef(roomGeom)
  roomGeomRef.current = roomGeom
  useEffect(() => {
    const root = rootRef.current
    const tt = turntableRef.current
    if (!root || !tt) return
    const measure = (): void => {
      const ttr = layoutRect(tt, root)
      if (ttr.w < 2 || ttr.h < 2) return
      const body: Rect = {
        x: ttr.x + ttr.w * MACHINE_BODY.left,
        y: ttr.y + ttr.h * MACHINE_BODY.top,
        w: ttr.w * MACHINE_BODY.width,
        h: ttr.h * MACHINE_BODY.height,
      }
      const pb = rootPadBox(root)
      const st = stageRef.current ? layoutRect(stageRef.current, root) : { x: 0, y: 0, w: 0, h: 0 }
      // R4 · the MIN-COVER box. MEASURED, not assumed (the first cut of this
      // used the CONTENT box and left a 12px black rim on the right, which is
      // the same class of mistake the room had in the first place): the room
      // layer is `inset: 0` inside the root, and the root has no border, so
      // its containing block is the root's padding box — which spans the whole
      // root, paddings included, from (0,0). `layoutRect` measures into that
      // same space, so the cover box is simply the root's client box, grown by
      // a hairline so no rounding can leave a one-pixel seam at an edge.
      const cover: Rect = {
        x: -ROOM_COVER_BLEED,
        y: -ROOM_COVER_BLEED,
        w: root.clientWidth + ROOM_COVER_BLEED * 2,
        h: root.clientHeight + ROOM_COVER_BLEED * 2,
      }
      // The alcove is centred on the PAIR when the console is bolted on, and
      // on the cabinet alone otherwise. Derived from the measured body rect
      // and one const, so plate and console cannot drift apart.
      const anchorCx = body.x + body.w * (consoleAttached ? PAIR_ANCHOR_FRAC : 0.5)
      const next = {
        frame: computeRoomFrame(
          plate,
          body,
          cover,
          anchorCx,
          consoleAttached ? NICHE_PAIR_RATIO_MIN : undefined,
        ),
        pad: { w: pb.w, h: pb.h },
        stage: { x: st.x, y: st.y },
        hero: anchorCx - (body.x + body.w / 2),
      }
      const prev = roomGeomRef.current
      const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.5
      if (
        prev &&
        near(prev.frame.bg.x, next.frame.bg.x) &&
        near(prev.frame.bg.y, next.frame.bg.y) &&
        near(prev.frame.bg.w, next.frame.bg.w) &&
        near(prev.pad.w, next.pad.w) &&
        near(prev.pad.h, next.pad.h) &&
        near(prev.stage.x, next.stage.x) &&
        near(prev.stage.y, next.stage.y)
      ) {
        return
      }
      roomGeomRef.current = next
      setRoomGeom(next)
    }
    measure()
    window.addEventListener('resize', measure)
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure)
      ro.observe(root)
      ro.observe(tt)
    }
    return () => {
      window.removeEventListener('resize', measure)
      ro?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPortrait, slotPickOffered, moneyStripH, codePanelH, arrowInset, plate, consoleAttached])

  // The opening itself. Decided EAGERLY from matchMedia (not from the `reduced`
  // state, which is false for one frame after mount) so a reduced-motion player
  // never sees a single dark frame. It runs on ONE rAF that writes styles
  // straight to the DOM: putting a 60fps clock through React state would
  // re-render the whole turntable every frame.
  const [openingOn, setOpeningOn] = useState(
    () =>
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const fadeRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!openingOn) return
    const root = rootRef.current
    const fade = fadeRef.current
    if (!root) return
    const stage = stageRef.current
    const cam = roomCamRef.current
    let raf = 0
    let done = false
    let cancelled = false
    // The last value actually PAINTED, which is what the amplitude clamp has
    // to measure against (the curve's own value at t is irrelevant if the
    // frame before it never landed on screen).
    let paintedLit = sampleCurve(OPEN_TL_CURVE, 0)
    const write = (t: number): void => {
      // Beat 0: black -> the full picture.
      if (fade) fade.style.opacity = String(Math.max(0, 1 - t / OPEN_FADE_MS))
      // Beat 1: the TL strikes. ONE variable drives the room's darkness, the
      // niche pool and the cabinet's lighting, so they can never disagree.
      // Clamped: a long frame may not paint a bigger brightness step than the
      // curve authorises, whatever the clock says (a11y flicker law).
      const lit = stepToward(paintedLit, sampleCurve(OPEN_TL_CURVE, t), OPEN_TL_MAX_STEP)
      paintedLit = lit
      root.style.setProperty('--vend-tl', lit.toFixed(4))
      // (The skip affordance is NOT written here any more — see the real-time
      // hint timer below. It has to be readable while this clock is still
      // waiting on the decode gate.)
      root.style.setProperty(
        '--vend-neon',
        t < OPEN_MARQUEE_MS
          ? '0'
          : String(Math.min(1, (t - OPEN_MARQUEE_MS) / (OPEN_LIGHT_END_MS - OPEN_MARQUEE_MS))),
      )
      // Beat 2: the dolly. u = 1 is the identity camera, i.e. the real layout.
      const u =
        t <= OPEN_LIGHT_END_MS
          ? 0
          : bezierEase(OPEN_DOLLY_EASE, Math.min(1, (t - OPEN_LIGHT_END_MS) / OPEN_DOLLY_MS))
      // Last slice of the dolly: the console and the money strip arrive.
      const uiT = t - (OPEN_TOTAL_MS - OPEN_UI_FADE_MS)
      const ui = Math.max(0, Math.min(1, uiT / OPEN_UI_FADE_MS))
      root.style.setProperty('--vend-open-ui', String(ui))
      const g = roomGeomRef.current
      if (g) {
        const c2 = cameraAt(g.frame, g.pad, u)
        if (cam) cam.style.transform = cameraTransform(c2, 0, 0)
        // ── R15 · F5 · THE HERO FRAME IS THE CABINET, THE REST FRAME IS THE
        //    PAIR, AND THE STAGE MOVES BETWEEN THEM ──────────────────────────
        // The painted alcove is centred on the PAIR (PAIR_ANCHOR_FRAC), and it
        // is IN THE PLATE — there is no camera pan that can re-centre it,
        // because panning moves the alcove with the machine. So through the
        // whole establishing shot the cabinet stood `hero` px left of the
        // niche it is supposed to be standing in (measured 121.8px at
        // 1440x900, 142.4px at 1920x1080), with the reserved-but-invisible
        // console holding the other half of the frame.
        // The stage — cabinet AND its reserved console, one box — is offset by
        // exactly that half-width for as long as the console is not painted,
        // and gives it back on the console's OWN wipe: the same clock, the
        // same (linear, module-const) ramp that reveals the plate, so at every
        // frame the pair is as centred as the console is visible. It lands
        // OPEN_SLIDE_MS into that 400ms window rather than at the end of it,
        // which is what keeps the no-pop hand-over at a true 0.00 — see the
        // const for the frame-clamp arithmetic behind that 60ms.
        // Reduced motion never runs this loop at all: it lands on the rest
        // layout, where the slide does not exist.
        const slide = 1 - Math.max(0, Math.min(1, uiT / OPEN_SLIDE_MS))
        if (stage) stage.style.transform = cameraTransform(c2, g.stage.x, g.stage.y, g.hero * slide)
      }
    }
    const finish = (): void => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      window.removeEventListener('pointerdown', finish, true)
      window.removeEventListener('keydown', finish, true)
      // Hand back a clean, untransformed layout: beat 3 IS the normal game.
      if (fade) {
        fade.style.opacity = '0'
        // R4 · jesse YELLOW: the shield is INVISIBLE from ~500ms (opacity 0)
        // but kept eating every press until React had re-rendered it away,
        // and jesse measured real clicks bouncing off it at 3.5s on a cold
        // load. Unmounting is a state update — a frame, a commit and whatever
        // else is queued behind it. Releasing the pointer here is not: it is
        // the same synchronous statement that ends the opening, so "the
        // opening is over" and "the console is live" are the same instant,
        // by skip and by natural end alike.
        fade.style.pointerEvents = 'none'
      }
      // NOT cleared to '': the room layer is a multi-megapixel plate, and
      // dropping its transform drops its composited layer, which makes the
      // hand-over frame re-rasterise the whole room. Measured on a cold
      // preview load, that frame was 346-387ms. The identity transform is
      // visually the same map the dolly ends on (u = 1) and keeps the layer.
      if (cam) cam.style.transform = 'translateZ(0)'
      // R4: the SAME trick, for the same measured reason, on the stage. R3
      // kept the room's composited layer at hand-over but cleared the stage's
      // transform outright — and the hand-over frame stayed expensive (346ms
      // on a cold preview run, 92ms warm). Clearing a transform drops the
      // layer, so the cabinet, its canvas and the arrows all re-rasterise on
      // the one frame that is also unmounting the shield. The identity
      // transform is the map the dolly ends on (u = 1), so this changes not a
      // single rendered pixel — it only keeps the layer.
      if (stage) stage.style.transform = 'translateZ(0)'
      root.style.removeProperty('--vend-neon')
      root.style.removeProperty('--vend-open-hint')
      root.style.setProperty('--vend-tl', '1')
      root.style.setProperty('--vend-open-ui', '1')
      setOpeningOn(false)
    }
    // The opening's OWN clock. It is advanced by at most OPEN_MAX_FRAME_MS per
    // frame, so a stalled frame stretches the sequence rather than jumping
    // through the middle of a beat. Wall-clock sampling was what let a
    // measured 458ms portrait stall render as a single hard brightness step.
    let vt = 0
    let last = 0
    const tick = (now: number): void => {
      vt += Math.min(OPEN_MAX_FRAME_MS, Math.max(0, now - last))
      last = now
      write(vt)
      if (vt >= OPEN_TOTAL_MS) {
        finish()
        return
      }
      raf = requestAnimationFrame(tick)
    }
    write(0)
    // Skip: any press or key jumps straight to beat 3, no in-between states.
    // Bound BEFORE the decode wait, so the very first tap during a slow cold
    // load still skips (the black fade is already covering the screen).
    window.addEventListener('pointerdown', finish, true)
    window.addEventListener('keydown', finish, true)
    // Pre-decode BOTH plates before the clock starts. The beat-0 black is
    // already painted, so this is free screen time; without it the first dolly
    // frame is also the frame that has to rasterise a multi-MB PNG, which is
    // where the measured stalls came from. Bounded by OPEN_PLATE_DECODE_MAX_MS
    // so a slow network can never hold the game hostage.
    const start = (): void => {
      if (cancelled || done) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    // R4: the gate is the WHOLE cold set (module-level OPEN_PRELOAD), not just
    // the two plates — the measured stalls were the cabinet's murals and pack
    // cuts, decoded synchronously by the canvas mid-flicker. Bounded twice:
    // OPEN_ASSET_DECODE_MAX_MS for the full set, and the old plate-only bound
    // as the floor under it, so a slow network still cannot hold the game.
    void Promise.race([
      OPEN_PRELOAD,
      new Promise((r) => setTimeout(r, Math.max(OPEN_PLATE_DECODE_MAX_MS, OPEN_ASSET_DECODE_MAX_MS))),
    ]).then(start)
    // ── THE SKIP HINT, ON REAL TIME ─────────────────────────────────────────
    // Deliberately NOT on the opening's virtual clock: that clock is still
    // parked behind the decode gate at 400ms on a cold load, which is exactly
    // the load where a player most needs to be told the black screen is
    // skippable. One module-const timer, one module-const fade (in the sheet),
    // and it dies with the layer, so it can never linger into the game.
    const hintTimer = window.setTimeout(() => {
      if (cancelled) return
      root.style.setProperty('--vend-open-hint', '1')
    }, OPEN_HINT_IN_MS)
    root.style.setProperty('--vend-open-hint', '0')
    return () => {
      cancelled = true
      window.clearTimeout(hintTimer)
      cancelAnimationFrame(raf)
      window.removeEventListener('pointerdown', finish, true)
      window.removeEventListener('keydown', finish, true)
    }
  }, [openingOn])

  // The occasional TL flicker once the game is running (SPEC-INKHW build item).
  // Ambient decor on module-const timings: one soft dip, two reversals, far
  // apart, and never scheduled under reduced motion.
  useEffect(() => {
    if (openingOn || reduced) return
    const root = rootRef.current
    if (!root) return
    let raf = 0
    let timer = 0
    const run = (): void => {
      const t0 = performance.now()
      const step = (now: number): void => {
        const dt = now - t0
        let dip = 0
        if (dt < FLICKER_DOWN_MS) dip = FLICKER_DIP * (dt / FLICKER_DOWN_MS)
        else if (dt < FLICKER_DOWN_MS + FLICKER_UP_MS)
          dip = FLICKER_DIP * (1 - (dt - FLICKER_DOWN_MS) / FLICKER_UP_MS)
        root.style.setProperty('--vend-tl', (1 - dip).toFixed(4))
        if (dt < FLICKER_DOWN_MS + FLICKER_UP_MS) raf = requestAnimationFrame(step)
        else {
          root.style.setProperty('--vend-tl', '1')
          timer = window.setTimeout(run, FLICKER_INTERVAL_MS)
        }
      }
      raf = requestAnimationFrame(step)
    }
    root.style.setProperty('--vend-tl', '1')
    timer = window.setTimeout(run, FLICKER_INTERVAL_MS)
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(raf)
      root.style.setProperty('--vend-tl', '1')
    }
  }, [openingOn, reduced])

  useEffect(() => {
    if (!slotPickOffered) {
      setSelectedSlots([])
      setPendingRow(null)
    }
  }, [slotPickOffered])
  // Selection clears the moment the vend STARTS (Tim 2026-07-22: no lingering
  // highlights while/after the machine runs — the coil already shows where the
  // packs come from; a new round always begins clean, so hand-picking never
  // mixes with a previous round's marks). settled-clear kept as a safety net;
  // the frozen slotOrder map resets back at ready.
  useEffect(() => {
    if (phaseKind === 'vending' || phaseKind === 'settled') {
      setSelectedSlots([])
      setPendingRow(null)
    }
    if (phaseKind === 'ready') setCommittedSlotOrder(null)
  }, [phaseKind])
  useEffect(() => {
    if (phaseKind === 'vending') setRipDone(false)
    // One overlay at a time: the vend/settled ceremony owns the screen, so the
    // help modal must never stack over the settled/COLLECT overlay (flow-QA).
    if (phaseKind === 'vending' || phaseKind === 'settled') setShowHelp(false)
    // (The old portrait scrollIntoView hack is GONE: portrait is now a single
    // non-scrolling screen — SPEC-PORTRAIT-0831 — so the stage is always in
    // view and a scroll call would only fight the layout.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseKind])

  // ── Turntable: all THREE machines stand ON the plateau; switching rotates
  // the whole plateau so the next machine orbits to the front while the
  // others stay visible, dimmed, in the background. `cum` is the cumulative
  // rotation step (never wrapped) so consecutive steps keep spinning the same
  // way; the active machine is cum mod 3. ──
  const N_MACHINES = MACHINE_ORDER.length
  const [cum, setCum] = useState(0)
  const activeIdx = ((cum % N_MACHINES) + N_MACHINES) % N_MACHINES
  const armMachine = (target: VendingTierId): void => {
    setMachine(target)
    c.setTier(target)
    setSelectedSlots([]) // picks are per-machine; a rotate clears them
    setPendingRow(null)
  }
  const switchTier = (target: VendingTierId): void => {
    if (target === machine || phaseKind === 'vending') return
    const targetIdx = MACHINE_ORDER.indexOf(target)
    // Shortest rotation around the ring.
    let delta = targetIdx - activeIdx
    if (delta > N_MACHINES / 2) delta -= N_MACHINES
    if (delta < -N_MACHINES / 2) delta += N_MACHINES
    setCum(cum + delta)
    armMachine(target)
  }
  const stepTier = (dir: 1 | -1): void => {
    if (phaseKind === 'vending') return
    const next = MACHINE_ORDER[(((cum + dir) % N_MACHINES) + N_MACHINES) % N_MACHINES]!
    setCum(cum + dir)
    armMachine(next)
  }
  // Arrow keys rotate the turntable (Tim: pijltje links/rechts); Escape
  // closes the info overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setShowHelp(false)
        return
      }
      // R18: the arrows rotate the turntable — UNLESS a form control has the
      // keystroke. The price box is a text field now, and ArrowLeft inside it
      // means "move the caret one character", not "switch to the previous
      // machine". The code handler below has carried this exemption since it
      // was written; this one never needed it until there was something to
      // type into. Same test, same three tag names, so the two handlers cannot
      // disagree about what a form control is.
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return
      if (e.key === 'ArrowLeft') stepTier(-1)
      else if (e.key === 'ArrowRight') stepTier(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cum, phaseKind])
  // Physical keyboard punches the same codes as the panel keys (F6): A-D picks
  // the shelf, 1-5 completes the code. Held modifiers and keystrokes aimed at
  // a form control are left alone, so the price/packs selects keep their own
  // native type-ahead.
  useEffect(() => {
    const onCode = (e: KeyboardEvent): void => {
      // Not while an overlay owns the screen: a keystroke behind the help
      // modal must not quietly punch a code.
      if (!slotPickOffered || phaseKind !== 'ready' || showHelp) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return
      const key = e.key.toUpperCase()
      const row = SHELF_LETTERS.indexOf(key as (typeof SHELF_LETTERS)[number])
      if (row >= 0) {
        e.preventDefault()
        pressRow(row)
        return
      }
      const col = Number(e.key)
      if (Number.isInteger(col) && col >= 1 && col <= SLOT_COLUMNS && pendingRow !== null) {
        e.preventDefault()
        pressColumn(col - 1)
      }
    }
    window.addEventListener('keydown', onCode)
    return () => window.removeEventListener('keydown', onCode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotPickOffered, phaseKind, pendingRow, packCount, selectedSlots, showHelp])

  // ── F2: the reveal owns the result, not the balance ───────────────────────
  // The provider credits the tray at SETTLE, which is the instant the rip
  // cutscene STARTS — so the balance moved (or did not) before a single card
  // turned, and a tester could read the outcome off the top strip. Fixed at
  // the DISPLAY layer only (the provider is untouched, money law): while the
  // cutscene still holds the cards face-down, every surface renders the
  // committed balance MINUS the stake, exactly what it was mid-vend, and the
  // real balance appears when the reveal completes (cards shown, SKIP pressed,
  // or the settle panel taking over with the cutscene off).
  const settledOutcome = state.phase.kind === 'settled' ? state.phase.outcome : null
  const revealPending =
    settledOutcome !== null && cutsceneOn && !reduced && !ripDone && settledOutcome.packs.length > 0
  const displayBalanceLamports =
    revealPending && settledOutcome
      ? state.balanceLamports - settledOutcome.totalPayoutLamports
      : state.balanceLamports
  // The settled round is prepended to history INSIDE settle(), so the newest
  // row is the round the player has not seen yet — hold it back with the
  // balance or LAST VENDS becomes the spoiler instead.
  const historyRows = revealPending ? state.history.slice(1) : state.history
  // R20: the totals row's worst case for the ARMED machine (gate anchor).
  const worstTotals = worstCaseTotals(state.balanceLamports, state.selectedTier)
  /* R7 · blocker 2. Same two alphas RevealScrim uses, same states: the rip's
     lighter veil while the cards are still turning, the receipt's deeper one
     once the verdict is on screen, and nothing at all in ready or vending. */
  const consoleRevealDim =
    settledOutcome === null ? 0 : revealPending ? REVEAL_DIM_CUTSCENE : REVEAL_DIM_SETTLED

  const railPacks = useMemo<readonly PackResult[]>(() => {
    if (state.phase.kind === 'settled') return state.phase.outcome.packs
    return state.dispensed
  }, [state])
  /* ── R16 · item 7 · THE CONVEYOR CARRIES WHOLE CHIPS ──────────────────────
     r14 made the rail a right-aligned nowrap conveyor with a 26px fade on
     its left edge (CHIPSTRIP_FADE_PX), which fixed the scrollbar
     and was supposed to soften the chips sliding under it. Photographed at a
     twenty-pack vend it does not: a chip is 78px wide and the fade is 26, so
     the leading chip is razored at the strip's edge and its digits sit PAST
     the fade at almost full ink — the top row read "00" where the pack said
     "10.00" (jesse r15, cutscene OFF).
     The count is a measurement, so it is measured. The strip reports its own
     inner width and the widest chip actually rendered, and only the chips that
     fit WHOLE are mounted; the ones that do not are not drawn at half a glyph,
     they are not drawn. Nothing is lost that the band does not already say out
     loud one line below ("VENDING 8/20"). 0 means "not measured yet" and
     renders the lot, exactly as before, for the one frame before the observer
     answers. The fade stays: it is what keeps the newest chip's POP from
     starting on a hard edge. */
  const chipStripRef = useRef<HTMLDivElement | null>(null)
  const [chipStripFit, setChipStripFit] = useState(0)
  useEffect(() => {
    const el = chipStripRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const read = (): void => {
      const node = chipStripRef.current
      if (!node) return
      const cs = getComputedStyle(node)
      const inner =
        node.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
      const gap = parseFloat(cs.columnGap || cs.gap) || 0
      let widest = 0
      for (const kid of Array.from(node.querySelectorAll('.vend-chip'))) {
        // Layout box, never the painted rect: a chip mounts under vendChipPop,
        // whose first keyframe is scale(0.85), and a transform does not move
        // the layout box (learning 13, and the r15 chip-grid trap).
        widest = Math.max(widest, (kid as HTMLElement).offsetWidth)
      }
      if (inner <= 0 || widest <= 0) return
      const fit = Math.max(1, Math.floor((inner + gap) / (widest + gap)))
      setChipStripFit((prev) => (prev === fit ? prev : fit))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [phaseKind, consoleTierCompact, isPortrait, railPacks.length])
  const railChips = useMemo<readonly PackResult[]>(
    () => (chipStripFit > 0 && railPacks.length > chipStripFit ? railPacks.slice(-chipStripFit) : railPacks),
    [railPacks, chipStripFit],
  )

  const committedCount =
    state.phase.kind === 'settled' ? state.phase.outcome.packCount : state.packCount

  // ── Shared control atoms ──────────────────────────────────────────────────
  // Every interactive control is DECLARED ONCE here and only ARRANGED
  // differently by the two layouts (desktop/landscape card column vs the
  // portrait single-screen bands). Same handlers, same aria labels, same
  // aria-pressed state, same keyboard behaviour in both — the trees cannot
  // drift apart, and nothing is "reachable on desktop only".
  // Does the pack rail actually host anything right now? (fb-d item 5.) The
  // three things that can live in it: the pack chips, the ready-phase code bar
  // and the vending status/seed line.
  const railHasContent =
    (phaseKind !== 'settled' && railPacks.length > 0) ||
    // R19 · A4 + autisk C1. On a WIDE fold the ENTER CODE row is hosted by the
    // third plate, so in READY this band has nothing in it — and a band with
    // nothing in it must not paint a plate. Same rule fb-d item 5 wrote for the
    // phone: the CHROME follows the content, the height reserve does not (the
    // cabinet is sized from it, so collapsing the box would resize the machine
    // the instant a vend starts).
    (phaseKind === 'ready' && slotPickOffered && !codePlate) ||
    phaseKind === 'vending' ||
    // R14 · F6: on the compact tier the band also carries the compliance line
    // in READY and SETTLED, so it has a backplate in those phases too — the
    // line is painted on the room floor otherwise, which is the exact defect
    // fb-d item 5 fixed for the chips.
    consoleTierCompact
  /** R6 · autisk r4 finding 3. On 360x740 the picker is not offered (the
   *  canvas is 264px, under SLOT_PICK_MIN_CANVAS_PX), so in READY the rail is
   *  a 95px box with zero children — reserved height for content that cannot
   *  exist yet. It collapses there and ONLY there:
   *    · READY with nothing to host  -> 0px
   *    · VENDING (chips + status)    -> the full 95px reserve, unchanged
   *    · SETTLED                     -> the full 95px reserve, unchanged, so
   *      the vending->settled hand-over (the one the receipt overlay animates
   *      over) still reflows by exactly nothing.
   *  The reserve in --vend-chrome is NOT touched, which is the whole point:
   *  the cabinet is sized from that constant, so it does not resize, and the
   *  control zone is bottom-anchored (`margin-top: auto`), so the 97px the
   *  collapse frees is absorbed as slack ABOVE the controls rather than
   *  under the player's thumb. Measured either side of the ready->vending
   *  transition, the CTA's rect is unchanged (B3 stays closed). */
  const railCollapsed = phaseKind === 'ready' && !railHasContent
  const helpButton = (
    <button
      type="button"
      onClick={() => setShowHelp((v) => !v)}
      disabled={phaseKind === 'settled'}
      aria-label="How it works"
      aria-expanded={showHelp}
      className="vend-hwkey"
      style={{
        ...btnBase,
        borderRadius: 22,
        fontSize: 16,
        color: 'var(--sk-ink)',
        opacity: phaseKind === 'settled' ? 0.4 : 1,
      }}
    >
      ?
    </button>
  )
  /* R13 - machineChips is GONE, not parked. It was the difficulty row the
     retired landscape band rendered; portrait lost the row to Tim law 4 in
     the INKHW round, and the console has always drawn its own keys
     (consoleMachineKeys below, lamp ABOVE the cap rather than inside it).
     noUnusedLocals would fail the build on it, and a kept-but-unrendered
     control is a lie about which layouts the file supports. */
  // The console's three machine keys. The board puts the LED lamp ABOVE the
  // key rather than inside it, and on a console this narrow that is also the
  // only arrangement that fits: a 7px dot plus "MEDIUM" plus padding does not
  // go inside a 52px cap at the 44px touch floor. Same handler, same aria, same
  // selection STATE keying the retired band chips used.
  const consoleMachineKeys = MACHINE_ORDER.map((t) => (
    <div className="vend-console-key" key={t}>
      <span
        aria-hidden
        className="vend-console-lamp"
        style={{
          background: machine === t ? LAMP_LIT : LAMP_BEZEL,
          boxShadow: machine === t ? LAMP_SHADOW_LIT : LAMP_SHADOW_UNLIT,
        }}
      />
      <SmallBtn onClick={() => switchTier(t)} active={machine === t} disabled={phaseKind === 'vending'}>
        {t.toUpperCase()}
      </SmallBtn>
    </div>
  ))
  /* R7 · finding 3: the tier caption is the ONLY place the armed machine's
     identity and its odds are written together, and it was being deleted on
     every fold under 820px — on two DIFFERENT thresholds from the SWOOBZ
     wordmark, so a laptop lost the odds at 820 and the wordmark at 790 and a
     player on a 768 fold had neither. Nothing is deleted now: the caption
     SHORTENS. "VENDS GOLD" is the only removable word (the ratio right before
     it already says what the number is counting, and help spells it out), so
     the short form is "TIDE · 1 IN 20 · UP TO 100x" — same three facts, one
     line, at every fold.
     It is one span, not two strings: the full sentence stays in textContent,
     so nothing a gate matches on this element changes, and there is no second
     literal to keep in sync. */
  const machineCaption = (
    <>
      {/* R14 · F2. It broke as "1 IN 20 VENDS / GOLD". The fix here CANNOT be
          a nowrap span: the tier-diff gate requires a 0.00px rect delta on
          every element across the three machines, and any box on this line has
          a per-machine x because the prefix in front of it is per-machine —
          which is exactly why .vend-cap-long is display:contents. So the bind
          is done in the TEXT, with U+00A0: no new box, no new element, no
          change to any gate that normalises whitespace (JS \s matches
          U+00A0, and every probe here reads textContent through
          .replace(/\s+/g, ' ')). */}
      {/* ── R14 · F2 · THE ONE CASE THAT DOES NOT CLOSE, AND WHY ─────────
          Reverted to the r13 wording and flow ON PURPOSE, after two fixes were
          built, measured and rejected by the gates they broke.

          What is wrong with it: on the FULL tier this caption wraps, and the
          wrap lands on a separator — 18 rows (6 folds x 3 phases) in
          _orch-r14-O-sep.mjs. autisk's own example, the intra-phrase split
          "1 IN 20 VENDS / GOLD", IS closed (that break cannot happen now).

          Attempt 1, nowrap SPANS around each label-separator group: rejected by
          _orch-r5-tierdiff. Every box on this line has a per-machine x, because
          the run in front of it is per-machine ("EASY · TIDE" is 79px and
          "HARD · OBSIDIAN" is 108px), and that gate requires 0.00px.
          Attempt 2, display:contents + inherited white-space (no boxes at all,
          which does satisfy tier-diff): rejected by the same gate for a second
          reason that is not about boxes. Forcing WHERE the line may break forces
          HOW MANY lines each machine takes: at a 164px plate OBSIDIAN's groups
          need three lines where TIDE needs two, so the caption's own DIV
          measured 36 / 36 / 50 px and the delta came back at 14.00px. The
          separator is also the only thing painting the GAP between the groups,
          so hiding it ran the words together.

          The two rules are mutually exclusive HERE: "no line may break on a
          separator" fixes the break points, "every rect identical across three
          machines" forbids a per-machine line count, and the three machines'
          names are different lengths. Something has to give and all three
          candidates are DESIGN calls, not build calls — a wider caption plate,
          a shorter wording, or a caption that is one line at every fold.
          Escalated with the measurements rather than forced. */}
      {/* ── R15 · C1 · THE CAPTION IS TWO AUTHORED LINES ────────────────────
          The orchestrator's call closes the r14 escalation: ` VENDS GOLD` is
          hidden on EVERY fold, not only under 820px, so the caption is the
          same four facts everywhere. That alone does NOT make it one line, and
          the arithmetic says nothing can: at 12px Geist Mono the longest form
          ("HARD · OBSIDIAN · 1 IN 40 · UP TO 1000x") measures 280.8px against a
          console plate of 164px at 1366x768, 176 at 1280x800, 207 at 1440x900
          and 246 at 1920x1080. One line would need 7.0-8.4px type on three of
          the four folds, i.e. below the 11px floor this machine holds
          everywhere else. Reported, not forced.
          What IS achievable — and what the three gates actually ask for — is a
          caption that BREAKS THE SAME WAY on every machine and never on a
          separator. So the break is authored, exactly as F2 did it on the legal
          line and the CTA: two halves, each `display:block` and nowrap, with
          the joining separator in textContent and out of the paint.
          Why blocks rather than the nowrap SPANS r14 measured and rejected: a
          block-level half is the full width of the caption box, so its rect is
          identical on all three machines (the r14 rejection was an INLINE span
          whose x moved with the per-machine prefix in front of it), and a
          forced one-line-each half makes the line COUNT two for every machine
          (the other half of that rejection, where OBSIDIAN took three lines and
          TIDE two). The widest half is 151.2px against the narrowest 164px
          plate, measured on all three machines at every FULL fold. */}
      <span className="vend-cap-line">{TIER_DISPLAY_LABEL[machine]}</span>
      <span className="vend-sep-vh">{' · '}</span>
      <span className="vend-cap-line">
        {`1 IN ${GOLD_ONE_IN_BY_TIER[machine]}`}
        <span className="vend-cap-long">{' VENDS GOLD'}</span>
        {` · UP TO ${formatMultiplier(PACK_MAX_MULTIPLIER_BPS_BY_TIER[machine]).replace('.00x', 'x')}`}
      </span>
    </>
  )
  const cutsceneToggle = (
    <SmallBtn
      onClick={() => setCutsceneOn((v) => !v)}
      active={cutsceneOn}
      ariaLabel="Toggle pack-rip cutscene"
      grow
    >
      CUTSCENE · {cutsceneOn ? 'ON' : 'OFF'}
    </SmallBtn>
  )
  const vendCta = (
    <button
      type="button"
      className="vend-cta"
      onClick={() => {
        if (phaseKind === 'vending') c.skipReveal()
        else {
          // Freeze the presentation slot map for this round BEFORE the
          // commit (rolls unaffected — this only routes the drops).
          setCommittedSlotOrder(computeSlotOrder(selectedSlots, state.packCount))
          void c.vendPacks()
        }
      }}
      disabled={phaseKind !== 'vending' && !c.canVend}
      style={(() => {
        const live = phaseKind === 'vending' || c.canVend
        // THE INDUSTRIAL KEY (SPEC-INKHW B): a cream cap with a deep bevel, a
        // teal LED ring around it (the cabinet's cyan marquee family) and the
        // amount as an amber LED inside. The cap is cream in BOTH states — an
        // unavailable key is told by the ring going dark and the label going
        // soft, not by the cap becoming a different object. Its underside is
        // 5px instead of the 3px of a small key, so the primary action reads
        // as the tallest thing on the console.
        return {
          ...btnBase,
          fontSize: 16,
          fontWeight: 800,
          letterSpacing: '0.1em',
          padding: '16px 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          borderColor: 'var(--sk-line)',
          background: live
            ? CAP_FACE_BG
            : `linear-gradient(180deg, ${CAP_SHEEN_MID} 0, rgba(255,255,255,0) 3px), linear-gradient(180deg, var(--sk-face) 0%, var(--sk-lo) 100%)`,
          // R18: VEND is the biggest cap of the SAME family — one taller wall
          // (the primary action is the tallest part on the console) and the
          // cyan ring OUTSIDE the cap, exactly as the board draws it.
          boxShadow: live
            ? [
                '0 0 0 2px var(--sk-accent)',
                '0 0 16px var(--sk-accent-dim)',
                `inset 0 1.5px 0 ${CAP_LIP}`,
                'inset 0 0 0 1px rgba(255,255,255,0.20)',
                'inset 0 -5px 6px var(--sk-shade)',
                `0 ${CAP_DROP_PX + 1}px 0 var(--sk-cap-edge)`,
                `0 ${CAP_DROP_PX + 2}px 0 var(--sk-line)`,
                `0 ${CAP_DROP_PX + 4}px 10px var(--sk-cap-contact)`,
              ].join(', ')
            : [
                'inset 0 1.5px 0 rgba(255,255,255,0.55)',
                'inset 0 -3px 4px var(--sk-shade)',
                `0 ${CAP_DROP_PX}px 0 var(--sk-cap-edge)`,
                `0 ${CAP_DROP_PX + 1}px 0 var(--sk-line)`,
                `0 ${CAP_DROP_PX + 2}px 6px var(--sk-cap-contact)`,
              ].join(', '),
          color: live ? 'var(--sk-ink)' : 'var(--sk-ink-soft)',
          opacity: live ? 1 : 0.72,
        } as React.CSSProperties
      })()}
    >
      {phaseKind === 'vending' ? (
        /* R14 · B2 + F2. THE STRING IS UNTOUCHED; ONLY WHERE IT MAY BREAK IS.
           At 13px/0.06em "SKIP · SHOW ALL PACKS" measures 180.2px natural
           against a 137px key at 1024x600 and 160px everywhere else in the
           COMPACT tier, so r13 rendered it as "CP · SHOW ALL PAC". One line is
           ARITHMETICALLY out of reach: strip the whole 16.4px of tracking and
           the label still needs 163.8px at 13px, 138.6px at the 11px type
           floor — over 137 either way. So it breaks, and the only question is
           WHERE. A bare text node breaks wherever the box runs out, which is
           on the separator (the same dangling "·" F1 reports on VEND).
           Three spans instead: two nowrap phrases with the separator between
           them, hidden at the compact tier only. textContent is still exactly
           "SKIP · SHOW ALL PACKS", so every gate that asserts that literal
           passes byte for byte, and no line can start or end on a "·". */
        <span className="vend-cta-label">
          <span className="vend-cta-phrase">SKIP</span>
          <span className="vend-cta-sep"> · </span>
          <span className="vend-cta-phrase">SHOW ALL PACKS</span>
        </span>
      ) : (
        // The separator stays INSIDE the label so the button's rendered text is
        // still exactly "VEND n PACKS · 0.00" — the amount changed material,
        // not wording, and every gate that asserts that literal keeps passing.
        // (The board draws a dash here for the same reason: the eye needs a
        // beat between the verb and the readout.) R14 · F1: it is its own span
        // now, for the reason above — at the compact tier the label wrapped and
        // left the "·" hanging alone on line one.
        <>
          <span className="vend-balance vend-cta-label">
            <span className="vend-cta-phrase">{`VEND ${state.packCount} PACK${state.packCount > 1 ? 'S' : ''}`}</span>
            <span className="vend-cta-sep">{' · '}</span>
          </span>
          <MoneyLed size={16} lamports={c.totalCostLamports} avail="row" />
        </>
      )}
    </button>
  )
  // Balance disclosure: shown ONLY when an exceeds-balance total is the reason
  // the VEND CTA is disabled. Calm, factual, RG-neutral — no urgency, no color
  // escalation, no "add funds" nudge. In portrait it renders inside a
  // FIXED-HEIGHT slot so appearing text can never reflow the screen.
  const overBalance =
    phaseKind === 'ready' &&
    c.totalCostLamports > 0n &&
    c.totalCostLamports > state.balanceLamports
  const disclosureCopy = 'TOTAL EXCEEDS BALANCE · LOWER PACKS OR PRICE'
  /** Commit the draft, or drop it. Garbage and empty are NOT an error state:
   *  the draft is discarded and the readout re-renders from committed state,
   *  which is the whole feedback the control needs. A value outside the bounds
   *  is clamped by `parseTypedPrice` and then clamped AGAIN by the provider
   *  (balance), so what the player sees after committing is always what the
   *  money layer actually holds. */
  const commitPriceDraft = (): void => {
    const draft = priceDraftRef.current
    if (draft === null) return
    const parsed = parseTypedPrice(draft)
    if (parsed !== null) c.setWager(parsed)
    setPriceDraftBoth(null)
  }
  const priceStepper = (
    <div className="vend-stepper-row" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <SmallBtn
        onClick={() => {
          const cur = state.wagerPerPackLamports
          const lower = [...PRICE_LADDER].reverse().find((p) => p < cur)
          if (lower) c.setWager(lower)
        }}
        disabled={phaseKind === 'vending'}
        ariaLabel="Lower pack price"
      >
        −
      </SmallBtn>
      {/* R18 · THE PRICE IS TYPED, NOT PICKED (Tim). It stays the same LED
          well in the same box — same class hooks, same inline atom, same
          44px/52px heights, same width in all three tiers — because the row's
          geometry is load-bearing (r16 item 3 sized the totals against it) and
          this change is about INPUT, not layout. What goes is the list and its
          chevron: a text box that draws a "this opens a list" mark is the same
          lie in the opposite direction as r3's readout-that-was-a-select.
          The ladder keys keep working and are still the fast path; typing is
          the escape hatch for the value between two rungs. */}
      <input
        type="text"
        inputMode="decimal"
        aria-label="Pack price"
        value={priceDraft ?? formatUsdc(state.wagerPerPackLamports)}
        disabled={phaseKind === 'vending'}
        className="vend-priceinput"
        autoComplete="off"
        spellCheck={false}
        style={selectStyle}
        // Tap-and-type replaces the value: the box holds one number and the
        // player who touches it means to change it, not to append to it.
        onFocus={(e) => {
          setPriceDraftBoth(formatUsdc(state.wagerPerPackLamports))
          e.currentTarget.select()
        }}
        onChange={(e) => setPriceDraftBoth(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commitPriceDraft()
            e.currentTarget.blur()
          } else if (e.key === 'Escape') {
            // Revert, and do not let the keystroke reach the window handler
            // that closes the help overlay.
            e.stopPropagation()
            setPriceDraftBoth(null)
            e.currentTarget.blur()
          }
        }}
        onBlur={commitPriceDraft}
      />
      <SmallBtn
        onClick={() => {
          const cur = state.wagerPerPackLamports
          const higher = PRICE_LADDER.find((p) => p > cur)
          if (higher) c.setWager(higher)
        }}
        disabled={phaseKind === 'vending'}
        ariaLabel="Raise pack price"
      >
        +
      </SmallBtn>
    </div>
  )
  // How wide the PACKS readout is allowed to write itself. Portrait and the
  // narrow side console show the count alone (their label carries the unit and
  // the ceiling); a roomy console shows "n PACKS". R13 retired the 'long' arm
  // with the band that was the only thing measured against it — an unreachable
  // branch is a lie about which layouts the file supports.
  const packOptionForm: 'count' | 'short' =
    isPortrait || consoleCompact ? 'count' : 'short'
  const packsStepper = (
    <div className="vend-stepper-row" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <SmallBtn
        onClick={() => c.setPackCount(state.packCount - 1)}
        disabled={phaseKind === 'vending' || state.packCount <= MIN_PACKS}
        ariaLabel="Fewer packs"
      >
        −
      </SmallBtn>
      <select
        aria-label="Packs this vend"
        value={state.packCount}
        onChange={(e) => c.setPackCount(Number(e.target.value))}
        disabled={phaseKind === 'vending'}
        className="vend-select"
        style={selectStyle}
      >
        {Array.from({ length: MAX_PACKS }, (_, i) => i + 1).map((n) => (
          // Portrait renders the count alone: the control is ~86px wide there
          // and both the unit and the ceiling already sit in its label
          // ("PACKS · MAX 20"), so the long form would be clipped mid-word.
          // Same values, same order, same handler.
          <option key={n} value={n} style={selectOptionStyle}>
            {packOptionForm === 'count' ? `${n}` : `${n} PACK${n > 1 ? 'S' : ''}`}
          </option>
        ))}
      </select>
      <SmallBtn
        onClick={() => c.setPackCount(state.packCount + 1)}
        disabled={phaseKind === 'vending' || state.packCount >= MAX_PACKS}
        ariaLabel="More packs"
      >
        +
      </SmallBtn>
    </div>
  )

  // ── F6 atoms: the machine's code panel ────────────────────────────────────
  // Declared once, arranged twice (portrait rail bar vs desktop panel), so the
  // readout can never say one thing on a phone and another on a desktop.
  const codeTokens = selectedSlots.map(slotCode)
  if (pendingRow !== null) codeTokens.push(`${SHELF_LETTERS[pendingRow]}_`)
  const codeReadout = (
    <span
      className={`vend-led${codeTokens.length > 0 ? '' : ' is-empty'}`}
      role="status"
      aria-label="Slot codes entered"
    >
      {codeTokens.length > 0 ? codeTokens.join(' · ') : phaseKind === 'ready' ? 'ENTER CODE' : '· · ·'}
    </span>
  )
  const codeCount = (
    <span className="vend-code-count">
      {selectedSlots.length}/{packCount}
    </span>
  )
  const clearKey = (
    <button
      type="button"
      className="vend-key vend-key-clear"
      onClick={clearPicks}
      disabled={phaseKind !== 'ready' || (selectedSlots.length === 0 && pendingRow === null)}
      aria-label="Clear slot codes"
    >
      CLEAR
    </button>
  )
  /* R3 · jesse red NO 4. Hand-picking slots looked like a skill control —
     a new player assumed the codes were a way to beat the machine, which is
     both wrong and the exact belief a fair game must not create. One line,
     under the code row, in every layout that offers the feature. It is TRUE
     by construction and must stay so: slot picks are presentation only
     (AGENTVENDING law 1) — they set the ORDER packs are drawn from the glass,
     never the derivation, which is derivePackRoll(seed, packIndex). */
  const slotCodeHint = (
    <span className="vend-codehint">
      {codePlate ? (
        /* R19c · item 4: authored halves on the plate (see the .vend-wide
           .vend-codehint rule). textContent is the identical literal. */
        <>
          <span className="vend-nb">pick where your packs come from</span>
          <span className="vend-sep-vh">{' · '}</span>
          <span className="vend-nb">your odds are the same either way</span>
        </>
      ) : (
        'pick where your packs come from · your odds are the same either way'
      )}
    </span>
  )
  // R6 · finding 5. How many COLUMN keys fit on the panel's one line, WHOLE.
  // A key that would be cut by the plaque edge is not rendered at all rather
  // than painted through the middle of its glyph — and, because it is not
  // rendered, it is also not a hidden tab stop and the panel needs no scroll
  // container (which finding 4 has just spent a rule removing from the root).
  // The line is 4 shelf keys + the separator + N column keys, all at the 44px
  // touch floor with 6px gaps:  KEY*4 + GAP*3 + SEP + N*KEY + (N-1)*GAP.
  // Nothing else about the keypad changes: same keys, same size, same order,
  // and every slot stays reachable on the glass and on the physical keyboard.
  // R19 · A4. On the THIRD PLATE the keypad is two declared rows (A-D over
  // 1-5), so the one-line fit arithmetic below — which exists to stop a key
  // being sliced by the plate edge on a NARROW panel — does not apply and must
  // not be consulted: the plate's width is DERIVED from the widest of those two
  // rows (CODE_PLATE_W), so all nine keys fit by construction.
  const keypadColumns =
    codePlate
      ? SLOT_COLUMNS
      : codePanelInnerW <= 0
      ? SLOT_COLUMNS
      : Math.max(
          0,
          Math.min(
            SLOT_COLUMNS,
            Math.floor(
              (codePanelInnerW -
                (SHELF_LETTERS.length * KEYPAD_KEY_PX +
                  (SHELF_LETTERS.length - 1) * KEYPAD_GAP_PX +
                  KEYPAD_SEP_PX) +
                KEYPAD_GAP_PX) /
                (KEYPAD_KEY_PX + KEYPAD_GAP_PX),
            ),
          ),
        )
  const keypad = (
    <div className="vend-keypad">
      {SHELF_LETTERS.map((letter, row) => (
        <button
          key={letter}
          type="button"
          className="vend-key vend-key-row"
          onClick={() => pressRow(row)}
          aria-label={`Shelf ${letter}`}
          aria-pressed={pendingRow === row}
          disabled={phaseKind !== 'ready'}
        >
          {letter}
        </button>
      ))}
      <span aria-hidden className="vend-keypad-gap" />
      {Array.from({ length: keypadColumns }, (_, col) => (
        <button
          key={col}
          type="button"
          className="vend-key vend-key-col"
          onClick={() => pressColumn(col)}
          aria-label={`Column ${col + 1}`}
          // The column half of a code only means something once a shelf is
          // pending — the disabled state IS the instruction (shelf, then
          // column), which is why no help text is needed on the panel.
          disabled={phaseKind !== 'ready' || pendingRow === null}
        >
          {col + 1}
        </button>
      ))}
    </div>
  )

  // ── R13 · THE ROTATE GATE (SPEC-INKHW E3) ────────────────────────────────
  // The one fallback Tim allows below ROTATE_MIN_H, and it replaces the game
  // rather than sitting over it: a machine drawn at a scale where its own
  // controls are under the touch floor is not something a player should be
  // able to press at. Declared AFTER every hook, so the hook order is
  // identical in both branches and rotating the device does not remount the
  // provider or lose the seed. No timer, no dismiss: the media query that
  // chose it is the only thing holding it.
  if (rotateGate) {
    return (
      <div className="vend-rotate-gate" role="alert">
        {/* The gate's own sheet. It lives HERE, not in the main sheet, because
            the main sheet is a child of .vend-root and this branch does not
            render .vend-root — a rule that only exists inside the tree it is
            replacing is a rule that never paints. */}
        {/* ── R14 · R4 · THE GATE IS PART OF THE PRODUCT ──────────────────
            jesse read the r13 gate as an ERROR SCREEN, and it was one: white
            type on a flat near-black field, a phone glyph lying on its side
            with nothing to say which way to turn it, and no cream, no amber,
            no cyan, no wordmark — none of the four things that make every
            other surface in this game recognisably AUTOMAT.
            It is now the machine's own enamel plate standing on the room's own
            backdrop: the cabinet's cream face, the ink line and two corner
            screws it uses everywhere else, the AUTOMAT nameplate at the top, a
            PORTRAIT phone with an amber rotation arrow curving around it, and
            the cyan hairline the game reserves for "this is the way through".
            The copy keeps the quiet-expert register, has no em-dash, and the
            widow ("left it." alone on its last line) is closed by binding the
            last three words. Nothing is pressable, because there is nothing to
            decide: the media query that raised the gate is the only thing
            holding it, and turning the device puts it away. */}
        <style>{`
          .vend-rotate-gate { position: fixed; inset: 0; z-index: 90; display: flex;
            flex-direction: column; align-items: center; justify-content: center;
            padding: 20px; text-align: center;
            background:
              radial-gradient(120% 90% at 50% 38%, rgba(61,220,151,0.07) 0%, rgba(0,0,0,0) 62%),
              linear-gradient(180deg, #0e1116 0%, #07090d 100%);
            color: ${T.cream}; }
          .vend-rotate-plate { position: relative; display: flex; flex-direction: column;
            align-items: center; gap: 12px; padding: 16px 22px 18px; border-radius: 14px;
            max-width: 360px;
            background: linear-gradient(180deg, ${T.creamHi} 0%, ${T.cream} 46%, ${T.creamLo} 100%);
            border: 2px solid ${T.inkLine};
            box-shadow: inset 0 2px 0 rgba(255,255,255,0.85), inset 0 -3px 4px rgba(120,108,84,0.42),
              0 4px 0 ${T.creamDeep}, 0 10px 26px rgba(0,0,0,0.55); }
          .vend-rotate-screw { position: absolute; width: 9px; height: 9px; border-radius: 50%;
            background:
              linear-gradient(90deg, rgba(0,0,0,0) 42%, ${T.inkLine} 42%, ${T.inkLine} 58%, rgba(0,0,0,0) 58%),
              linear-gradient(150deg, #FFFCF2 0%, ${T.creamLo} 62%, ${T.creamDeep} 100%);
            box-shadow: inset 0 0 0 1px rgba(23,25,28,0.55), 0 1px 1px rgba(255,255,255,0.6); }
          .vend-rotate-screw.is-l { left: 8px; top: 8px; }
          .vend-rotate-screw.is-r { right: 8px; top: 8px; }
          .vend-rotate-mark { font-family: "Geist", system-ui, sans-serif; font-weight: 800;
            font-size: 15px; letter-spacing: 0.26em; color: ${T.inkText};
            padding: 3px 12px; border-radius: 6px; border: 1.5px solid ${T.inkLine};
            background: linear-gradient(180deg, #14171d 0%, #090b0e 100%);
            color: ${T.cream}; box-shadow: inset 0 2px 5px rgba(0,0,0,0.8); }
          /* The glyph is a PORTRAIT phone (that is the destination, so that is
             what it shows) with the turn drawn around it in amber. */
          .vend-rotate-glyph { position: relative; width: 92px; height: 74px; }
          .vend-rotate-phone { position: absolute; left: 50%; top: 50%;
            transform: translate(-50%, -50%); width: 40px; height: 64px;
            border: 3px solid ${T.inkText}; border-radius: 8px;
            background: linear-gradient(180deg, #14171d 0%, #090b0e 100%); }
          .vend-rotate-phone::after { content: ''; position: absolute; left: 50%; bottom: 5px;
            width: 14px; height: 3px; border-radius: 2px; background: ${T.cream};
            transform: translateX(-50%); }
          .vend-rotate-arc { position: absolute; inset: 0;
            border: 3px solid transparent; border-top-color: ${T.amber};
            border-right-color: ${T.amber}; border-radius: 50%;
            transform: rotate(-28deg); opacity: 0.9; }
          .vend-rotate-arrow { position: absolute; right: 4px; top: 26px;
            width: 0; height: 0; border-left: 7px solid transparent;
            border-right: 7px solid transparent; border-top: 9px solid ${T.amber}; }
          .vend-rotate-title { font-family: "Geist", system-ui, sans-serif; font-weight: 800;
            font-size: 17px; letter-spacing: 0.05em; color: ${T.inkText}; }
          .vend-rotate-body { font-family: "Geist Mono", ui-monospace, monospace; font-size: 12px;
            line-height: 18px; letter-spacing: 0.02em; color: ${T.inkSoft}; max-width: 300px; }
          .vend-rotate-hair { width: 44px; height: 2px; border-radius: 1px;
            background: ${T.cyan}; box-shadow: 0 0 8px ${T.cyanDim}; }
        `}</style>
        <div className="vend-rotate-plate">
          <span aria-hidden className="vend-rotate-screw is-l" />
          <span aria-hidden className="vend-rotate-screw is-r" />
          <span className="vend-rotate-mark">AUTOMAT</span>
          <span aria-hidden className="vend-rotate-glyph">
            <span className="vend-rotate-arc" />
            <span className="vend-rotate-phone" />
            <span className="vend-rotate-arrow" />
          </span>
          <div className="vend-rotate-title">TURN YOUR PHONE UPRIGHT</div>
          <div className="vend-rotate-body">
            AUTOMAT needs a taller screen than this one. Rotate to portrait and the machine is
            back, exactly{' '}where{' '}you{' '}left{' '}it.
          </div>
          <span aria-hidden className="vend-rotate-hair" />
        </div>
      </div>
    )
  }

  return (
    <div
      ref={rootRef}
      className={`vend-root${openingOn ? ' vend-opening' : ''}${consoleAttached ? ' vend-attached' : ''}${wideLayout ? ' vend-wide' : ''}${codePlate && plateTall ? ' vend-plate-tall' : ''}`}
      style={{
        ['--tier-led' as string]: TIER_ROOMS[tier].led,
        ['--room-scrim-near' as string]: scrimNear(TIER_ROOMS[tier].scrim),
        ['--room-scrim-far' as string]: scrimFar(TIER_ROOMS[tier].scrim),
        ['--room-glow' as string]: TIER_ROOMS[tier].glow,
        ['--tier-panel' as string]: `url("/skin/panel-${tier}.png")`,
        ['--tier-plaque-top' as string]: TIER_UI[tier].plaqueTop,
        ['--tier-plaque-bottom' as string]: TIER_UI[tier].plaqueBottom,
        ['--tier-key-top' as string]: TIER_UI[tier].keyTop,
        ['--tier-key-bottom' as string]: TIER_UI[tier].keyBottom,
        ['--tier-frame' as string]: TIER_UI[tier].frame,
        ['--tier-label' as string]: TIER_UI[tier].label,
        // ── THE CONSOLE SKIN (SPEC-INKHW D2) ─────────────────────────────
        // Thirteen colours, ONE place. Every plate, key, screw, ring and
        // legend on the console reads from these; nothing downstream knows
        // which machine is armed. `tier` is the ARMED-MACHINE state (the same
        // value the room glow and the turntable already follow) — a selection
        // state, never a value, a streak or a session (RG-C5).
        ['--sk-face' as string]: CONSOLE_SKIN[tier].face,
        ['--sk-hi' as string]: CONSOLE_SKIN[tier].hi,
        ['--sk-lo' as string]: CONSOLE_SKIN[tier].lo,
        ['--sk-deep' as string]: CONSOLE_SKIN[tier].deep,
        ['--sk-line' as string]: CONSOLE_SKIN[tier].line,
        ['--sk-ink' as string]: CONSOLE_SKIN[tier].ink,
        ['--sk-ink-soft' as string]: CONSOLE_SKIN[tier].inkSoft,
        ['--sk-accent' as string]: CONSOLE_SKIN[tier].accent,
        ['--sk-accent-dim' as string]: CONSOLE_SKIN[tier].accentDim,
        ['--sk-shade' as string]: CONSOLE_SKIN[tier].shade,
        ['--sk-screw-hi' as string]: CONSOLE_SKIN[tier].screwHi,
        ['--sk-screw-lo' as string]: CONSOLE_SKIN[tier].screwLo,
        ['--sk-well-rim' as string]: CONSOLE_SKIN[tier].wellRim,
        ['--sk-cap-edge' as string]: CONSOLE_SKIN[tier].capEdge,
        ['--sk-cap-contact' as string]: CONSOLE_SKIN[tier].capContact,
        // The turntable arrows' overhang, published as a variable so the ▶
        // can be placed outside the PAIR (cabinet + console) in CSS while the
        // JS keeps owning the viewport-edge clamp.
        ['--vend-arrow-inset' as string]: `${arrowInset}px`,
        // MEASURED height of the fixed money strip (portrait band 4). The root
        // reserves exactly this much as padding-bottom and the stage budget
        // subtracts exactly this much, so the strip can never paint over the
        // stepper row — whatever the strip's real line count and safe-area
        // inset turn out to be. Falls back to the CSS default until measured.
        ...(moneyStripH > 0 ? { ['--vend-strip' as string]: `${moneyStripH}px` } : null),
        // MEASURED height of the code panel at the bottom of the stage box.
        // The rip + receipt overlays stop above it (they are absolute children
        // of that box), so the panel stays visible hardware and the overlays'
        // own bottom-anchored controls keep their place on the cabinet.
        // R19 · A4: on a WIDE fold the panel is not under the pair at all —
        // it is the third plate, beside the console — so there is nothing for
        // the overlays to stop above and the reserve goes to 0. The overlays
        // get the whole machine back on exactly the folds that have the room.
        ['--vend-panel-h' as string]:
          !isPortrait && slotPickOffered && !codePlate && codePanelH > 0
            ? `${codePanelH + 8}px`
            : '0px',
        // R16 · items 1 + 5. MEASURED height of the compliance line inside the
        // stage box, plus its clearance. Both machine-covering overlays (the
        // rip cutscene and the settled receipt) add it to their own bottom
        // clamp, so the SKIP key can no longer land ON the line and the
        // receipt card can no longer saw it in half. 0px on every layout whose
        // compliance line lives outside the stage (FULL: the console plaque;
        // portrait: the money strip) — those trees are untouched.
        ['--vend-legal-h' as string]: `${railLegalH}px`,
        minHeight: '100dvh',
        // R3 · part of blocker B1. In the default content-box, `minHeight:
        // 100dvh` means "a viewport of CONTENT plus my padding", so the page
        // was 36px taller than the screen on EVERY desktop before a single
        // control was placed — a constant, invisible scroll that no amount of
        // trimming inside the columns could ever reach. (It is why the desktop
        // overflow stayed at exactly padding-top + padding-bottom once the
        // stage was made to fit.) The portrait band already forced border-box
        // here for the same reason; this makes the rule universal.
        boxSizing: 'border-box',
        position: 'relative',
        // R6 · autisk r4 finding 4: `overflow` moved OUT of this inline style
        // and into the sheet, because the fix needs TWO declarations and an
        // inline style can only carry one. See the `.vend-root` overflow rule
        // (hidden, then clip) below.
        // Room stack (top→bottom): outer-edge ink vignette (implied doodle
        // wall off-screen), neon spill halo at header height, floor-contact
        // pool under the machine (grounds it), base ink.
        background: [
          'radial-gradient(120% 95% at 50% 45%, rgba(0,0,0,0) 58%, rgba(4,5,8,0.55) 100%)',
          `radial-gradient(460px 260px at 50% 8%, ${TIER_ROOMS[tier].spillTop} 0%, rgba(0,0,0,0) 70%)`,
          `radial-gradient(760px 240px at 50% 86%, ${TIER_ROOMS[tier].spillBottom} 0%, rgba(0,0,0,0) 62%)`,
          `radial-gradient(1100px 760px at 50% 46%, #0d1119 0%, ${T.room} 58%, #050609 100%)`,
        ].join(', '),
        color: T.text,
        fontFamily: T.sans,
        display: 'flex',
        justifyContent: 'center',
        padding: '28px 16px 40px',
      }}
    >
      {/* ── THE CANTEEN (SPEC-OPENING-0901 A). ONE plate behind everything,
          drawn at its own size and placed so the painted alcove lands around
          the cabinet. The plate box is deliberately BIGGER than the viewport:
          the opening camera scales this wrapper and the stage by the SAME map,
          so zooming out reveals more room (a viewport-sized box would just
          shrink the same crop) and the machine stays in the niche at every
          frame of the dolly. */}
      <div
        ref={roomCamRef}
        aria-hidden
        className="vend-roomcam"
        style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', pointerEvents: 'none' }}
      >
        {roomGeom ? (
          <div
            style={{
              position: 'absolute',
              left: roomGeom.frame.bg.x,
              top: roomGeom.frame.bg.y,
              width: roomGeom.frame.bg.w,
              height: roomGeom.frame.bg.h,
              backgroundImage: `url(${plate.src})`,
              backgroundSize: '100% 100%',
              backgroundRepeat: 'no-repeat',
            }}
          >
            {/* Per-tier scrim: the room recedes so the cabinet is the only
                saturated, sharp thing in the frame (Tim's law 2).

                ROUND-2 (D2): the scrim now has a PROFILE instead of being a
                flat fill. On a 1440x900 desk the plate renders at 2.00x the
                viewport width, which magnifies the painted wall clock into the
                second-highest-contrast object on screen, sitting in the gutter
                beside the console. It cannot be tucked behind the console by
                moving the plate: measured, the cabinet has 184.1px of slack
                inside the painted alcove and the clock needs 248px, so any
                shift big enough would leave the cabinet flush against the
                alcove's right wall. So the fix is the one Tim's law already
                asks for — the room loses contrast as it leaves the niche. The
                scrim is EXACTLY its old value over the niche (same centre
                brightness, same machine grounding) and deepens by 0.20 toward
                the plate edges. This is the existing scrim layer given a
                falloff, not an added dark slab (SPEC-INKHW A). */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                // R8 · residual from r7: the `transition: background 700ms`
                // that used to sit here was the SAME inert declaration the
                // console's enamel was caught with. A gradient does not
                // interpolate, so the room snapped to the next tier's scrim in
                // one frame, 145-363ms after the click, while the console eased
                // for 700ms. The colour stops are registered variables now and
                // the ease lives on .vend-root's one clock.
                background: scrimBackground(roomGeom.frame),
              }}
            />
            {/* Difficulty glow — the instant marker: green EASY, silver-blue
                MEDIUM, ember-red HARD. Anchored on the NICHE (it belongs to the
                armed machine), static ambient wash, never pulsing. */}
            <div
              style={{
                position: 'absolute',
                left: roomGeom.frame.niche.x - roomGeom.frame.bg.x - roomGeom.frame.niche.w * 0.4,
                top: roomGeom.frame.niche.y - roomGeom.frame.bg.y - roomGeom.frame.niche.h * 0.3,
                width: roomGeom.frame.niche.w * 1.8,
                height: roomGeom.frame.niche.h * 1.8,
                // R8: same fix as the scrim above — one registered colour,
                // one clock, no per-layer transition.
                background: 'radial-gradient(50% 46% at 50% 50%, var(--room-glow) 0%, rgba(0,0,0,0) 70%)',
              }}
            />
            {/* Beat 0/1 darkness. Its opacity is 1 - the TL variable, so the
                room lifts out of the dark exactly as the tube strikes; at rest
                the variable is 1 and this layer is fully transparent. */}
            <div
              className="vend-tl-dark"
              style={{ position: 'absolute', inset: 0, background: `rgba(8,10,14,${OPEN_SCRIM_MAX})` }}
            />
            {/* Machine grounding: a soft warm pool on the floor under the
                cabinet. STATIC by law (RG-C5) — it never pulses and never
                reacts to a value; it is there so the machine touches the
                tiles. */}
            <div
              style={{
                position: 'absolute',
                left: roomGeom.frame.body.x - roomGeom.frame.bg.x - roomGeom.frame.body.w * 0.45,
                top:
                  roomGeom.frame.body.y -
                  roomGeom.frame.bg.y +
                  roomGeom.frame.body.h -
                  roomGeom.frame.body.h * 0.1,
                width: roomGeom.frame.body.w * 1.9,
                height: roomGeom.frame.body.h * 0.3,
                background:
                  'radial-gradient(50% 50% at 50% 42%, rgba(255,196,124,0.20) 0%, rgba(255,180,110,0.09) 46%, rgba(0,0,0,0) 72%)',
              }}
            />
            {/* The TL's own pool in the niche. Follows the same variable as the
                darkness layer, so the light and the dark are one event. */}
            <div
              className="vend-tl-pool"
              style={{
                position: 'absolute',
                left: roomGeom.frame.niche.x - roomGeom.frame.bg.x,
                top: roomGeom.frame.niche.y - roomGeom.frame.bg.y - roomGeom.frame.niche.h * 0.14,
                width: roomGeom.frame.niche.w,
                height: roomGeom.frame.niche.h * 1.14,
                background: `radial-gradient(58% 62% at 50% 8%, ${TL_POOL} 0%, rgba(255,190,110,0.12) 44%, rgba(0,0,0,0) 74%)`,
              }}
            />
            {/* LETTERBOX FEATHER (autisk R2: hard black bands in beats 0-1 on
                16:10). The plate box is deliberately larger than the viewport,
                but the beat-0/1 camera is zoomed OUT far enough that on a 1440
                x900 fold its edges come into frame — and a contain-fit plate
                against the room black gives a razor-straight seam that reads
                as a letterbox bar, not as a room. This bleeds the outer 4% of
                the plate into the room colour on all four sides, so the frame
                ENDS instead of being CUT.

                UNCONDITIONAL, not opening-only. On desktop and portrait the
                plate is larger than the viewport at rest, so the feathered
                band is off-screen and nothing changes there — but in compact
                landscape the cabinet is small, so the plate is small, and its
                edge is on screen the whole time. One rule covers both. */}
            <div
              aria-hidden
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                background: [
                  `linear-gradient(to right, ${T.room} 0%, rgba(7,9,13,0) ${ROOM_FEATHER_PCT}%, rgba(7,9,13,0) ${100 - ROOM_FEATHER_PCT}%, ${T.room} 100%)`,
                  `linear-gradient(to bottom, ${T.room} 0%, rgba(7,9,13,0) ${ROOM_FEATHER_PCT}%, rgba(7,9,13,0) ${100 - ROOM_FEATHER_PCT}%, ${T.room} 100%)`,
                ].join(', '),
              }}
            />
          </div>
        ) : (
          /* Pre-measurement frame only (one paint): the old cover framing, so
             nothing flashes empty before the geometry lands. */
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `url(${plate.src})`,
              backgroundSize: ROOM_SIZE,
              backgroundPosition: ROOM_ANCHOR,
              backgroundRepeat: 'no-repeat',
            }}
          />
        )}
      </div>
      {/* Beat 0's black. Also the opening's pointer shield: any press lands
          here and the window-level skip handler jumps to beat 3, so a player
          can never half-press a control that is still fading in. */}
      {openingOn && <div aria-hidden className="vend-openfade" ref={fadeRef} />}
      {/* THE SKIP AFFORDANCE (jesse red NO 1). A tap has always skipped the
          opening; nothing ever said so, so a first-time player sat through it
          believing the game was still loading. Quiet by design — mono, small,
          low-key, bottom-right, out of the machine's frame — and it lives and
          dies with the opening layer, so the game itself never carries it.
          aria-hidden: it describes a pointer gesture, and a keyboard player
          already skips with any key. */}
      {openingOn && (
        <div aria-hidden className="vend-skiphint">
          <span className="vend-skiphint-tap">TAP TO SKIP</span>
          <span className="vend-skiphint-click">CLICK TO SKIP</span>
        </div>
      )}
      <style>{`
        /* ── R6 · THE ROOT NEVER SCROLLS, AND HAS NO SCROLLPORT TO SCROLL ──
           autisk r4 finding 4: with \`overflow: hidden\` the root is still a
           SCROLL CONTAINER — it just has no scrollbar. Measured on HEAD, its
           scrollTop was drivable to 47 (1366x768), 51 (360x740), 52 (393x852)
           and 105 (1440x900), which is exactly what a browser's own
           \`scrollIntoView\` does when focus lands on something near the clipped
           edge: the whole scene slides and never slides back.
           \`overflow: clip\` clips identically but creates NO scrollport at all,
           so scrollTop is not a thing that exists. The \`hidden\` line before it
           is the fallback for engines without \`clip\` — an unknown value is
           dropped and the earlier declaration stands.
           It lives here rather than inline because an inline style object can
           only carry one value per property. */
        .vend-root {
          overflow: hidden;
          overflow: clip;
        }
        /* ── R7 · THE SKIN EASE, REGISTERED (blocker 1) ───────────────────
           See SKIN_COLOR_VARS. Each var becomes a real <color> to the
           animation engine, so every gradient stop that reads it interpolates
           instead of swapping. The transition is declared HERE, on the element
           that owns the inline values, and inheritance carries the
           interpolated value down to every skinned surface in one pass. */
        ${SKIN_COLOR_VARS.map(
          ([name, initial]) =>
            `@property ${name} { syntax: '<color>'; inherits: true; initial-value: ${initial}; }`
        ).join('\n        ')}
        .vend-root {
          transition: ${SKIN_COLOR_VARS.map(
            ([name]) => `${name} ${SKIN_EASE_MS}ms ${SKIN_EASE_CURVE}`
          ).join(', ')};
        }
        @media (prefers-reduced-motion: reduce) {
          .vend-root { transition: none; }
        }
        /* ── INK HARDWARE (SPEC-INKHW-0901 B) ─────────────────────────────
           Tim's law 1: a player must see what is pressable. Every key on this
           console is a cream cap standing 3px proud of its plate on a hard
           ink-shadow underside; pressing it COLLAPSES that underside and drops
           the cap onto the plate, which is the same thing a real key does. The
           transition is 60ms so the press reads as mechanical contact and not
           as an animation, and it is a module-const duration (RG-C5) that is
           identical for every key and every value.
           .vend-hwkey covers the SmallBtn family; .vend-key (code keypad),
           .vend-cta and the steppers carry the same rule so there is exactly
           ONE press behaviour on the machine. */
        .vend-hwkey:active:not(:disabled),
        .vend-key:active:not(:disabled),
        .vend-cta:active:not(:disabled) {
          transform: translateY(${CAP_SINK_PX}px);
          box-shadow: ${CAP_SHADOW_PRESSED} !important;
          filter: brightness(0.955);
        }
        /* R7 · nit (d). See CTA_LINE_PX. */
        .vend-cta { line-height: ${CTA_LINE_PX}px; }
        .vend-cta .vend-ledwell { line-height: ${CTA_WELL_LINE_PX}px; }
        .vend-hwkey, .vend-key, .vend-cta, .vend-collect {
          /* PRESS only, 60ms (Tim's law 1: a key must read as mechanical
             contact, not as an animation). The 700ms skin half of this
             declaration is GONE in R7: it never eased anything (the caps are
             gradients), and now that --sk-* is a registered <color> that eases
             on the root, leaving color/background/border-color 700ms here
             would restart a fresh 700ms transition on every frame the variable
             moved and smear the change well past its own clock. One ease, one
             owner. */
          transition: transform 60ms linear, box-shadow 60ms linear, filter 60ms linear;
        }
        /* COLLECT presses too, in the dark register of the receipt it sits on. */
        .vend-collect:active:not(:disabled) {
          transform: translateY(${CAP_SINK_PX}px);
          box-shadow:
            inset 0 2px 5px rgba(0,0,0,0.6),
            0 1px 0 rgba(0,0,0,0.9),
            0 2px 4px rgba(0,0,0,0.55),
            0 0 12px rgba(0,240,255,0.16) !important;
          filter: brightness(0.94);
        }
        /* The PRESS survives reduced motion — it is state, not decoration.
           Only its 60ms clock goes, so the cap sinks on the same frame. */
        @media (prefers-reduced-motion: reduce) {
          .vend-hwkey, .vend-key, .vend-cta, .vend-collect { transition: none; }
        }
        /* Corner screw: a cream fastener with an ink slot, seated in a shallow
           counterbore. Two per plate, no more. */
        .vend-screw {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background:
            linear-gradient(90deg, rgba(0,0,0,0) 42%, var(--sk-line) 42%, var(--sk-line) 58%, rgba(0,0,0,0) 58%),
            linear-gradient(150deg, var(--sk-screw-hi) 0%, var(--sk-lo) 62%, var(--sk-screw-lo) 100%);
          box-shadow: inset 0 0 0 1px rgba(23,25,28,0.55), 0 1px 1px rgba(255,255,255,0.6);
          pointer-events: none;
        }
        /* The one ink doodle per plate: the mural's tally marks, at texture
           strength. Decorative, static, and pointer-transparent. */
        .vend-doodle {
          position: absolute;
          right: 9px;
          bottom: 6px;
          width: 19px;
          height: 10px;
          opacity: 0.13;
          pointer-events: none;
          background:
            linear-gradient(115deg, rgba(0,0,0,0) 44%, var(--sk-ink) 44%, var(--sk-ink) 53%, rgba(0,0,0,0) 53%),
            repeating-linear-gradient(90deg, var(--sk-ink) 0 1.5px, rgba(0,0,0,0) 1.5px 6px);
        }
        /* R7 · nit (c): the help panel's close key sat on the plate's own
           amber top rail. Every OTHER card on the machine has its top padding
           trimmed on short folds (5px in compact landscape, 11px on a 900px
           desktop), and the key is centred in a 44px row that starts at that
           padding edge — so at 5px of padding the key's cap crossed the 3px
           lamp seam at y=5-8 instead of clearing it. The help card opts OUT of
           those trims: it is a viewport dialog, not a column card, its height
           is already capped at 86dvh with its own scroll, and the fold it is
           budgeted against is its own. 18px of top padding puts the key's top
           edge 10px below the seam at every viewport. */
        /* Two classes, so it beats the later media-query trims on .vend-card
           by SPECIFICITY rather than by source order — the exact trap this
           file logged in r5 (a media query adds no specificity). */
        .vend-card.vend-card-help { padding-top: 18px !important; }
        /* ── R8 · N3: THE SCROLL EDGE STOPS SLICING GLYPHS ─────────────────
           The help card is the one long scroller in the game and it cut its
           boundary line through the x-height: at 1366x768 the third line of
           "Fairness" was sawn in half by the card's bottom edge, which reads
           as a rendering fault rather than as "there is more below".
           Two parts, and they are sized against each other:
             · a ${HELP_FADE_PX}px fade at the bottom of the scroll box, so the
               boundary line dissolves instead of being chopped.
             · ${HELP_PAD_BOTTOM_PX}px of bottom padding, deliberately LONGER
               than the fade (and longer than one 21px line), so once the
               player scrolls to the end the last line sits entirely clear of
               the faded band and is read at full ink.
           Both are module consts (RG-C5) and identical in every state.
           WHERE the mask goes is the whole finding. A mask applies to the
           ELEMENT, and the scroller used to be the CARD, so masking it
           dissolved the plate's bottom border, its two rivets and its corner
           radius along with the text: the card read as evaporating. A sticky
           pseudo-element inside the card was built next and measured wrong for
           a different reason — Chrome constrains a sticky child to its
           containing block's CONTENT box, so the fade parked exactly one
           padding's worth above the cut edge and the last line was STILL
           sliced, at full ink, under the border. So the scroller moved inward:
           .vend-help-scroll owns the overflow and the mask, and the card keeps
           its hardware. */
        .vend-help-scroll {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
          padding-bottom: ${HELP_PAD_BOTTOM_PX}px;
          /* R16 · item 8. The card gives the copy 16px on the LEFT and this
             box gave it 0 on the right, so every line ran straight into the
             8px thumb with no gutter at all. 14px reads symmetrical against
             the card's own padding and leaves 6px of air to the thumb. */
          padding-right: ${HELP_PAD_RIGHT_PX}px;
          /* R10: faded at BOTH cut edges now (the header left the scroller, so
             the top edge is a real cut too), and the track is the card's own
             palette instead of the Windows system chrome — a grey native
             scrollbar down a cream enamel plate was the one piece of the panel
             that did not belong to the machine. */
          /* R12: NO scrollbar-width here. Chrome's rule is that a non-auto
             scrollbar-width (or scrollbar-color) makes it IGNORE the whole
             ::-webkit-scrollbar suite - so r11's thin bar was the platform's
             own thin bar, arrow BUTTONS and all, and one of those glyphs sat
             on the cream plate above the thumb (autisk). Measured both ways:
             with scrollbar-width the ::-webkit-scrollbar-button rule below has
             no effect; without it, the button boxes collapse to 0 and the
             track is ours. The standard properties are kept for engines that
             have no ::-webkit-scrollbar at all (Firefox), where there are no
             buttons to remove in the first place. */
          /* R11 — the TOP fade is CONDITIONAL. A fade exists to say "the
             text is cut here, there is more above/below it". At scrollTop 0
             nothing is cut at the top, so the fade was washing out the panel's
             first heading for no reason — autisk caught it on open, which is
             the one frame every player sees. The bottom fade is unconditional
             because the bottom edge really is a cut until you reach the end,
             and the last line is protected by ${HELP_PAD_BOTTOM_PX}px of
             padding rather than by the mask. */
          -webkit-mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${HELP_FADE_PX}px), rgba(0, 0, 0, 0) 100%);
          mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${HELP_FADE_PX}px), rgba(0, 0, 0, 0) 100%);
        }
        .vend-help-scroll.is-scrolled {
          -webkit-mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0) 0, #000 ${HELP_FADE_TOP_PX}px, #000 calc(100% - ${HELP_FADE_PX}px), rgba(0, 0, 0, 0) 100%);
          mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0) 0, #000 ${HELP_FADE_TOP_PX}px, #000 calc(100% - ${HELP_FADE_PX}px), rgba(0, 0, 0, 0) 100%);
        }
        /* Rounded away: see HELP_OVERFLOW_ROUND_PX. */
        .vend-help-scroll.is-static { overflow-y: hidden; padding-right: 0; }
        .vend-help-scroll::-webkit-scrollbar { width: ${HELP_SCROLLBAR_PX}px; }
        .vend-help-scroll::-webkit-scrollbar-track { background: transparent; }
        .vend-help-scroll::-webkit-scrollbar-thumb {
          /* R17 nit. Solid --sk-line is the same ink the card's own borders are
             drawn in, so the thumb read as a structural element of the panel
             rather than as a position indicator on it. Same token, 55% of it.
             The solid value stays as the first declaration for engines with no
             color-mix. */
          background: var(--sk-line);
          background: color-mix(in srgb, var(--sk-line) 55%, transparent);
          border-radius: ${HELP_SCROLLBAR_PX / 2}px;
        }
        /* The arrow buttons. A stepper glyph belongs to an OS chrome, not to
           an enamel plate on a vending machine. */
        .vend-help-scroll::-webkit-scrollbar-button {
          display: none;
          width: 0;
          height: 0;
        }
        @supports not selector(::-webkit-scrollbar) {
          .vend-help-scroll {
            scrollbar-width: thin;
            scrollbar-color: var(--sk-line) transparent;
          }
        }
        /* The header the ✕ hangs on: chrome above the scroller, on the card's
           own plate, with the same 18px the card's top padding gives it. */
        .vend-help-head { padding-bottom: 6px; }
        /* The footer the safer-gambling line hangs on: the card's own plate,
           above the scroller's mask, never scrolled. Ink-soft on cream is the
           pair every other secondary line on this panel already uses. */
        .vend-help-foot {
          flex: 0 0 auto;
          padding-top: 8px;
          margin-top: 2px;
          border-top: 1px solid var(--sk-line);
          font-family: ${T.mono};
          font-size: 12px;
          line-height: 16px;
          text-align: center;
          color: var(--sk-ink-soft);
        }
        /* ── R16 · item 5 · THE RECEIPT BODY IS A SCROLLER WE OWN ──────────
           At 1024x600 with twenty packs the receipt is 180px taller than the
           card that holds it, and until now it answered that with the
           PLATFORM's bar: 15px of Windows chrome down a dark plaque, a chip
           row sawn horizontally in half at the cut edge, and no fade at either
           end to say the cut was a cut (jesse r15, photographed).
           It gets exactly what the help panel already has and for the same
           reasons, so there is one idiom for "a scrolling region on this
           machine" rather than two: our own 8px thumb in the panel's palette,
           the ::-webkit-scrollbar-button boxes collapsed (a stepper arrow
           belongs to an OS, not to a bolted plaque), the standard properties
           kept behind @supports for engines that have no ::-webkit-scrollbar
           to style (Chrome IGNORES the whole webkit suite the moment a
           non-auto scrollbar-width is set — the r12 law), a fade at BOTH cut
           edges, and a bottom pad longer than the fade so the last row is
           fully opaque once the reader reaches it. */
        .vend-receipt-scroll {
          /* overflow lives HERE, not on the element: an inline style beats a
             class, so an inline overflow:auto would make .is-static a
             decoration. */
          overflow-y: auto;
          padding-right: ${RECEIPT_SCROLLBAR_PX + 6}px;
          padding-bottom: ${RECEIPT_PAD_BOTTOM_PX}px;
          -webkit-mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${RECEIPT_FADE_PX}px), rgba(0,0,0,0) 100%);
          mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${RECEIPT_FADE_PX}px), rgba(0,0,0,0) 100%);
        }
        /* The TOP fade only once there IS something above the cut edge (the
           r11 rule: at scrollTop 0 nothing is cut, and fading the eyebrow on
           the one frame every player sees is a defect, not a polish). */
        .vend-receipt-scroll.is-scrolled {
          -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0, #000 ${RECEIPT_FADE_PX}px, #000 calc(100% - ${RECEIPT_FADE_PX}px), rgba(0,0,0,0) 100%);
          mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0, #000 ${RECEIPT_FADE_PX}px, #000 calc(100% - ${RECEIPT_FADE_PX}px), rgba(0,0,0,0) 100%);
        }
        /* A box that does not scroll is not a cut edge, so it is not faded and
           it does not reserve a bar. Same test the help panel uses. */
        .vend-receipt-scroll.is-static {
          overflow-y: hidden;
          padding-right: 0;
          -webkit-mask-image: none;
          mask-image: none;
        }
        .vend-receipt-scroll::-webkit-scrollbar { width: ${RECEIPT_SCROLLBAR_PX}px; }
        .vend-receipt-scroll::-webkit-scrollbar-track { background: transparent; }
        .vend-receipt-scroll::-webkit-scrollbar-thumb {
          background: rgba(122, 134, 152, 0.55);
          border-radius: ${RECEIPT_SCROLLBAR_PX / 2}px;
        }
        .vend-receipt-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        @supports not selector(::-webkit-scrollbar) {
          .vend-receipt-scroll {
            scrollbar-width: thin;
            scrollbar-color: rgba(122, 134, 152, 0.55) transparent;
          }
        }
        /* ── THE LED WELL: every money digit on the console ─────────────── */
        .vend-ledwell {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: ${T.amber};
          text-shadow: 0 0 7px ${T.amberGlow};
          background: linear-gradient(180deg, #090b0e 0%, ${T.well} 100%);
          border: 1.5px solid var(--sk-line);
          border-radius: 7px;
          padding: 2px 8px;
          box-shadow:
            inset 0 2px 5px rgba(0,0,0,0.8),
            inset 0 -1px 0 rgba(255,255,255,0.05),
            /* R14 · F7. A well reads as INSET because its dark face sits below
               a LIGHTER plate. On TIDE and STORM the plate is enamel and that
               reading is free; on OBSIDIAN the plate is black lacquer, the well
               is black, and the 0.55-alpha white underline was the only edge
               left — so the money readouts flattened into the panel.
               --sk-well-rim is the accent-only answer: a rim light on the
               well's inner edge, per skin, at the strength each material
               needs. It is a COLOUR in an existing shadow slot, so no geometry
               moves and the tier-diff stays 0.00. */
            inset 0 0 0 1px var(--sk-well-rim),
            0 1px 0 rgba(255,255,255,0.55),
            /* R18 · the well's BEZEL. The board seats every readout in a thin
               metal rim; on the build the well's dark face met the enamel with
               nothing between them, so the readouts read as holes CUT in the
               plate rather than as parts SET INTO it. One hairline of the cap's
               own edge tone is the whole difference, and at 1px it costs a
               quarter of the 4px totals gutter — measured, not guessed. */
            0 0 0 1px var(--sk-cap-edge);
          white-space: nowrap;
        }
        /* The coin plate is a piece of HARDWARE bolted beside the readout, not
           a character in it: it gets its own gap and sits outside the well's
           dark face, so at 15px the pair reads "digits, then a slot" instead
           of "digits, then a broken glyph" (caught on the first render). */
        /* ── R15 · N2 · THE AIR AROUND THE COIN SLOT IS STRUCTURAL NOW ──────
           The slot used to be absolutely positioned against the well's right
           edge with 26px of padding reserved for it, and that reservation is
           only a promise: the readout is white-space:nowrap inside a
           a flex: 1 1 auto; min-width: 0 well, so a balance too wide for the
           plate simply overflowed INTO the reserved strip. Measured at
           1024x600, "1000.00" ran 5.8px past its content box and left 2.67px
           between the last digit and the slot — under the 4px floor, and a
           bigger balance would have painted digits underneath the hardware.
           In FLOW the gap is a fact instead of a reservation: the slot is a
           flex item with a fixed margin, so the distance from the last digit is
           COIN_AIR_PX whatever the number is. Giving the 26px reservation back
           to the readout also buys the digits 18px, which is what turns the
           tightest fold from 5.8px of overflow into 12.2px of slack.
           The well's padding is now the plate's standard 8px on both sides, so
           BALANCE is spaced like TOTAL and MAX WIN (autisk's second half of the
           nit) instead of carrying a 26px hole nothing else has. */
        .vend-ledwell.has-coin { padding-right: 8px; }
        /* The BALANCE well's coin slot (the detail from the option-2 board):
           a milled cream plate with a dark mouth, seated in the well's right
           edge. Purely a material tell; it is not a control. */
        .vend-coinslot {
          position: relative;
          flex: 0 0 15px;
          margin-left: ${COIN_AIR_PX}px;
          width: 15px;
          height: 17px;
          border-radius: 3px;
          background: linear-gradient(150deg, var(--sk-screw-hi) 0%, var(--sk-face) 45%, var(--sk-lo) 100%);
          box-shadow: inset 0 0 0 1px var(--sk-line), 0 0 0 1px rgba(0,0,0,0.5);
        }
        /* The mouth: a milled diagonal slot with a lit lower lip. */
        .vend-coinslot::after {
          content: '';
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%) rotate(-24deg);
          width: 3px;
          height: 11px;
          border-radius: 2px;
          background: #05070a;
          box-shadow: 0 1px 0 rgba(255,255,255,0.55);
        }
        /* ── THE OPENING (SPEC-OPENING-0901) ──────────────────────────────
           --vend-tl  = how far the fluorescent tube is ON (0 dark, 1 lit)
           --vend-neon = the cabinet's own marquee/LED lighting during beat 1
           --vend-open-ui = the console + money strip fade of beat 2
           All three default to the LIT, FINISHED state, so a load with no
           opening (reduced motion) and the frame after the opening unmounts
           are literally the same styles. */
        .vend-tl-dark { opacity: calc(1 - var(--vend-tl, 1)); }
        .vend-tl-pool { opacity: var(--vend-tl, 1); }
        .vend-opening .vend-stage {
          /* The camera writes the SAME affine map onto the room wrapper and
             onto this element, which only holds if both measure from the same
             corner: origin 0 0, never the 50% 50% default. */
          transform-origin: 0 0;
          filter: brightness(calc(0.62 + 0.38 * var(--vend-tl, 1)))
                  saturate(calc(0.45 + 0.55 * var(--vend-neon, 1)));
        }
        .vend-opening .vend-controls,
        .vend-opening .vend-rail,
        .vend-opening .vend-topstrip,
        .vend-opening .vend-moneystrip,
        .vend-opening .vend-codepanel,
        .vend-opening .vend-arrow { opacity: var(--vend-open-ui, 1); }
        /* ── R14 · B3 · THE CONSOLE ARRIVES AS AN OPAQUE OBJECT ────────────
           It used to arrive the same way the arrows and the money strip do —
           an opacity ramp — and for those it is right: they are drawn over the
           ROOM, and a half-transparent control over a wall is a control fading
           in. The console is not over the room. It is over the turntable's
           third machine, and at --vend-open-ui .4 that machine's own SWOOBZ
           marquee read straight through the PRICE well: a cabinet visible
           inside a money readout (autisk r13 B3, M-ghost-console.png).
           No amount of tuning the ramp fixes that, because the ghost IS the
           ramp. So the console does not change its alpha at all — it is opaque
           in every frame it exists in — and what animates is HOW MUCH OF IT
           EXISTS: a wipe from the cabinet seam outward, which is also the only
           direction that tells the truth about the object (a side console is
           bolted ON, from the flank out).
           The bleed is what keeps the hand-over free: a clip-path is still
           clipping at inset(0), so at u = 1 the console's outer bevel shadow
           would be cut and would POP back the frame the .vend-opening class
           comes off. Every edge is pushed CONSOLE_WIPE_BLEED_PX outside the
           border box, and the right edge's travel is written over that same
           widened box, so u = 0 is exactly zero visible width and u = 1 is
           exactly the untouched element. */
        .vend-opening .vend-console,
        .vend-opening .vend-chassis-slab {
          opacity: 1;
          clip-path: inset(
            ${-CONSOLE_WIPE_BLEED_PX}px
            calc((1 - var(--vend-open-ui, 1)) * (100% + ${2 * CONSOLE_WIPE_BLEED_PX}px) - ${CONSOLE_WIPE_BLEED_PX}px)
            ${-CONSOLE_WIPE_BLEED_PX}px
            ${-CONSOLE_WIPE_BLEED_PX}px
          );
        }
        /* ROUND-2 FIX (D1): the niche is sized off the cabinet's HEIGHT, so it
           is ~1.85x the cabinet's width — wide enough that the turntable's two
           BACK machines sat inside it during the wide beat and the alcove read
           as "three machines in one niche", which is not what the plate paints
           and not what the game is. The back machines are console furniture,
           not room: they now arrive on the SAME 400ms as the dashboard and the
           money strip, so the establishing shot shows ONE machine standing in
           the niche and the turntable reveals itself as the camera lands.
           .is-back's resting 0.85 is preserved as the multiplier, so nothing
           about the settled frame changes. All viewports, one rule. */
        .vend-opening .vend-carousel-item.is-back {
          opacity: calc(0.85 * var(--vend-open-ui, 1));
          /* The base class carries a 500ms opacity transition for turntable
             rotation; here the value is written every frame, so the
             transition would smear the fade past the dolly and then re-animate
             at hand-over. The rest state re-inherits it the moment the
             opening class is removed, at the same 0.85 it already holds. */
          transition: transform 700ms cubic-bezier(0.35, 0.9, 0.3, 1), filter 500ms ease;
        }
        .vend-openfade {
          position: fixed;
          inset: 0;
          z-index: 40;
          background: #05070a;
          pointer-events: auto;
        }
        /* The skip hint sits ABOVE the beat-0 black (z 41) so it is readable
           from OPEN_HINT_IN_MS on, while the fade is still lifting. Never a
           hit target: the whole screen already is one (.vend-openfade). */
        .vend-skiphint {
          position: fixed;
          right: max(14px, env(safe-area-inset-right, 0px));
          bottom: max(14px, env(safe-area-inset-bottom, 0px));
          z-index: 41;
          pointer-events: none;
          font-family: ${T.mono};
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.18em;
          /* ── R4 · jesse YELLOW, second half ──────────────────────────────
             The hint's opacity was 1 for the whole opening and jesse still
             reported it "gone by 1.5s" — because it was a translucent grey
             word painted straight onto the room, and at 1700ms the room
             finishes lighting up. The type had been tuned against the beat-0
             BLACK and vanished the moment the tube struck, which is precisely
             the window in which the invisible shield is still swallowing
             presses. So it carries its own ground now: a dark pill in the
             console's own ink, one hairline, so it reads identically against
             the black fade, the lit cream niche and the marquee. It stays a
             quiet mono caption, not a button (pointer-events none — the whole
             screen is already the target). */
          color: rgba(232, 237, 244, 0.92);
          background: rgba(5, 7, 10, 0.72);
          border: 1px solid rgba(199, 207, 219, 0.22);
          border-radius: 999px;
          padding: 5px 11px 6px;
          text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
          opacity: var(--vend-open-hint, 0);
          /* The fade the virtual clock used to ramp by hand. Module-const
             duration (RG-C5), and it now runs off a real-time timer so the
             hint keeps its authored 400ms arrival on a cold load. */
          transition: opacity ${OPEN_HINT_FADE_MS}ms ease;
        }
        /* R4 · autisk nit: the copy has to match the POINTER, not the build.
           Default (and every touch surface) says TAP; a mouse/trackpad says
           CLICK. Both strings live in the DOM so the copy gate can read them;
           only one is ever displayed. Geist Mono 12px either way. */
        .vend-skiphint-click { display: none; }
        @media (hover: hover) {
          .vend-skiphint-tap { display: none; }
          .vend-skiphint-click { display: inline; }
        }
        @media (hover: none) {
          .vend-skiphint-tap { display: inline; }
          .vend-skiphint-click { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          /* There is no opening to skip, so there is nothing to say. */
          .vend-skiphint { display: none; }
          .vend-skiphint { transition: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          /* Belt and braces: even if the layer were ever mounted, it can never
             darken or hide anything for a reduced-motion player. */
          .vend-openfade { display: none; }
          .vend-tl-dark { opacity: 0; }
        }
        @keyframes vendChipPop {
          0% { opacity: 0; transform: translateY(10px) scale(0.85); }
          70% { opacity: 1; transform: translateY(-2px) scale(1.04); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .vend-chip { opacity: 0; animation: vendChipPop 320ms cubic-bezier(0.22, 1.2, 0.36, 1) forwards; }
        /* R17 - item 1. The balancing cell is gone with the leftover it was
           balancing: the rows are planned, so there is no leftover. */
        @media (prefers-reduced-motion: reduce) {
          .vend-chip { animation: none; opacity: 1; }
        }
        /* -- THE ATTACHED SIDE CONSOLE (SPEC-INKHW D1) --------------------
           Tim, seeing the build: "de betting dashboard is niet hetzelfde als
           in de preview dat het echt aan de machine zit." It was a card column
           in the page gutter; option-2 draws a SIDE CABINET bolted to the
           cabinet's right flank, same top and bottom edge, its own screws, one
           shared plateau shadow, the two standing in the alcove as one object.

           So the console is not a column any more: it is an absolutely placed
           panel INSIDE the stage, positioned off --vend-cab (the cabinet
           canvas width) and the cabinet's own BODY fractions. Because both the
           cabinet and the console derive from that single number they cannot
           drift: the console's top edge IS the body's top edge and its bottom
           edge IS the body's bottom edge, at every viewport, with no
           measurement round-trip and nothing to re-sync on resize.

           The stage keeps its old track width (cabinet + 40) so the keypad
           panel underneath is exactly as wide as it was: the console does not
           cost the slot-code keypad a single pixel. The stage is pushed left
           by the console's own width instead, so that the PAIR, not the
           cabinet, is what is centred on screen and in the painted niche.

           z-index 7 puts it above the settled receipt (5) and the rip (6):
           those overlays cover the CABINET, which is the surface the round is
           playing out on, and leave the controls live, exactly as the old
           column did. */
        .vend-attached .vend-shell { display: flex; justify-content: center; align-items: flex-start; }
        .vend-attached .vend-stage {
          flex: 0 0 auto;
          width: calc(var(--vend-cab) + 40px);
          /* Reserve the console + seam on the right; a centred flex item with
             a right margin shifts left by half of it, which lands the pair's
             centre on the viewport centre. */
          margin-right: calc(var(--vend-cab) * ${(CONSOLE_SEAM + CONSOLE_GEOM.w).toFixed(5)});
        }
        /* ── R15 · F4 · WHAT IS MOUNTED UNDER THE STAGE IS MOUNTED UNDER THE
           PAIR ────────────────────────────────────────────────────────────
           The margin-right above is what centres the PAIR: it shifts the
           cabinet COLUMN left by half the reserved console. Everything that
           sits in that column's normal flow inherited the shift — the status
           band with the ENTER CODE readout in it, and the SLOT CODE panel with
           the keypad — so both were centred on the cabinet while the object on
           screen is the pair: measured 121.82px off at 1440x900 and 142.43px at
           1920x1080, which is exactly --vend-cab x PAIR_MID_SHIFT and is the
           number autisk reported as 122/142.
           position:relative + left moves the PAINT and not the layout, so
           the stage box, the canvas width the slot-pick floor is measured
           against and the panel's own inner width are all untouched — this
           cannot cost the keypad a column or the cabinet a pixel. Both surfaces
           take the same declaration from the same const, so the band and the
           panel can never disagree about which object they belong to.
           The band stays inside the pair's painted span on every fold: its
           right edge lands at cab*1.2739 + 20 against a pair edge of
           cab*1.4671, i.e. clear for any cabinet above 104px. */
        .vend-attached .vend-rail,
        .vend-attached .vend-codepanel {
          left: calc(var(--vend-cab) * ${PAIR_MID_SHIFT.toFixed(6)});
        }
        /* ── R8 · N2: THE REVEAL OVERLAYS BELONG TO THE PAIR ────────────────
           The FOURTH column-anchoring fault, and the last one: the settled
           receipt and the rip cutscene are absolute children of .vend-stage,
           they set right: 0, and they centre their content on that box —
           which is the cabinet COLUMN. The console is bolted to the column's
           right and paints at z 7, above the receipt (5) and the rip (6), so
           the right 32-51px of a 462px receipt — 16-23px of COLLECT, and the
           word "gold" off the summary — was hardware-over-hardware, hidden.
           Raising the receipt over the console was the other option and it was
           rejected: it silently inverts the r5 decision that keeps the console
           above the reveal cards, i.e. it fixes the receipt by breaking the
           cutscene (see REVEAL_*_Z). So the overlays stop AT the console
           instead. --vend-clear-r is the console's own left edge expressed
           as an inset from the stage's right edge — the same declaration the
           console positions itself with, read backwards, so the two cannot
           drift — plus REVEAL_CONSOLE_GAP_PX of seam. max(0px, …) keeps it
           inert on the folds where the column is already clear, and the base
           value is 0 so portrait and compact landscape (no attached console)
           are untouched. The rip reads its own clientWidth for the card grid,
           so the spread re-lays itself inside the clear column for free. */
        .vend-stage { --vend-clear-r: 0px; --vend-clear-l: 0px; }
        /* R10 · autisk nit: THE RECEIPT WAS CENTRED ON THE BOX, NOT ON THE
           MACHINE. --vend-clear-r already stops the overlay at the cabinet's
           painted RIGHT edge (the console's left, less the seam), but the
           overlay still started at the stage box's left edge — and the painted
           body starts ${(MACHINE_BODY.left * 100).toFixed(1)}% of the canvas
           further in. Half of that inset is exactly how far off centre the
           card sat: measured 24.3px at 1366x768, 26.8 at 1440x900, 28.8 at
           1920x1080. Giving the overlay the same inset on the LEFT makes its
           box the painted machine itself, so a centred card is centred on the
           machine, at every fold, with no measurement round-trip. */
        .vend-attached .vend-stage {
          --vend-clear-l: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${MACHINE_BODY.left.toFixed(6)});
          --vend-clear-r: max(
            0px,
            calc((100% + var(--vend-cab)) / 2 - var(--vend-cab) * ${CONSOLE_LEFT.toFixed(5)} + ${REVEAL_CONSOLE_GAP_PX}px)
          );
        }
        /* One shadow under BOTH parts (the board's shared shadow). Same span
           arithmetic as the cabinet-only case, run over the PAIR's box: from
           the cabinet body's left edge to the console's right edge, with the
           same 11% bleed per side. The DEPTH does not change — the floor's
           painted perspective is fixed, so the pair's shadow is longer, never
           deeper (SHADOW_DEPTH is a fraction of the cabinet body width). */
        .vend-attached .vend-plateau {
          left: ${pctOf(SHADOW_PAIR.left)} !important;
          width: ${pctOf(SHADOW_PAIR.w)} !important;
        }
        /* The turntable arrows live OUTSIDE the pair: the left one keeps its
           inline gutter clamp on the cabinet side, the right one moves past
           the console. */
        .vend-attached .vend-arrow-next {
          right: auto !important;
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${(CONSOLE_LEFT + CONSOLE_GEOM.w).toFixed(5)} + ${PAIR_ARROW_GAP_PX}px) !important;
        }
        /* R10 · autisk nit: MIRRORED AROUND THE PAIR. The ▶ was placed against
           the console's right edge (a measured ${PAIR_ARROW_GAP_PX}px) while
           the ◀ still sat at the stage box's rest inset, which is a different
           distance from the CABINET's painted left edge at every fold: 12.6px
           at 1366x768, 19.9 at 1440x900, 26.0 at 1920x1080 against the ▶'s
           constant 8. The pair is the object, so both arrows are placed
           against the object's painted edges with the same gap.
           max() keeps the r4 viewport-edge clamp as a FLOOR: the mirrored
           position is always further from the screen edge than the rest inset
           (the attached console only exists from 354px of cabinet up, where
           the expression is >= -3.4px against a -8px rest), so the clamp only
           ever wins when it genuinely has to. */
        .vend-attached .vend-arrow-prev {
          left: max(
            var(--vend-arrow-inset),
            calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${MACHINE_BODY.left.toFixed(6)} - ${PAIR_ARROW_GAP_PX + ARROW_BTN_PX}px)
          ) !important;
        }
        /* R7 · finding 4: the CHASSIS SLAB behind the joint. See
           SEAM_SLAB_* for why a cast shadow was not enough. z-index 6 is above
           the turntable (auto) and below the console (7): it occludes the ghost
           machine and then the console's own ink edge and cast shadow draw the
           joint on top of it, so the pair reads as one chassis with a seam in
           it rather than two objects with a gap between them. */
        .vend-attached .vend-chassis-slab {
          position: absolute;
          z-index: 6;
          pointer-events: none;
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${CONSOLE_GEOM.bodyRight.toFixed(5)} - ${SEAM_SLAB_OVERLAP_PX}px);
          width: calc(var(--vend-cab) * ${CONSOLE_SEAM.toFixed(5)} + ${SEAM_SLAB_OVERLAP_PX * 2}px);
          top: calc(var(--vend-cab) * ${CONSOLE_GEOM.top.toFixed(5)} - ${SEAM_SLAB_BLEED_PX}px);
          height: calc(var(--vend-cab) * ${CONSOLE_GEOM.h.toFixed(5)} + ${SEAM_SLAB_BLEED_PX * 2}px);
          background: ${SEAM_SLAB_FILL};
        }
        .vend-console {
          position: absolute;
          z-index: 7;
          box-sizing: border-box;
          /* Geometry, all of it derived from the cabinet. THIS IS THE
             SKELETON: identical on all three machines, which is what the
             per-tier overlay diff proves (geometry delta 0). */
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${CONSOLE_LEFT.toFixed(5)});
          top: calc(var(--vend-cab) * ${CONSOLE_GEOM.top.toFixed(5)});
          width: calc(var(--vend-cab) * ${CONSOLE_GEOM.w.toFixed(5)});
          height: calc(var(--vend-cab) * ${CONSOLE_GEOM.h.toFixed(5)});
          padding: 11px 10px 10px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          /* The guarantee, never the plan: the stack is budgeted to fit every
             desktop fold in the gate set. If a system font or a longer wrap
             ever pushes it, a control scrolls into reach instead of being
             unreachable, and the page itself still never scrolls. */
          overflow-y: auto;
          overflow-x: hidden;
          overscroll-behavior: contain;
          scrollbar-width: thin;
          /* MATERIAL: the same enamel plate as the cabinet it is bolted to. */
          border: 2px solid var(--sk-line);
          border-radius: 12px;
          background: linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 46%, var(--sk-lo) 100%);
          color: var(--sk-ink);
          box-shadow:
            inset 0 2px 0 ${SKIN_LIP},
            inset 0 -3px 4px var(--sk-shade),
            inset 2px 0 3px rgba(255,255,255,0.35),
            /* R6 · round-5 flag (k): the console CASTS into the joint.
               Measured, the right turntable ghost is 96.2% covered at every
               desktop fold (1280 59.7% console + 36.5% cabinet, 1366 64.1 +
               32.1, 1440 48.9 + 47.3, 1920 40.3 + 55.9) — what is left is the
               ~12px seam between the cabinet's flank and the console, and the
               ghost's lit edge showed in it as a bright strip with a hard
               vertical cut, which is what reads as an occlusion ACCIDENT. A
               left-hand cast shadow puts that strip in the console's own
               shadow, so the seam reads as the third machine standing BEHIND
               the pair. It is the only lever available: the console width is
               approved as-is and the turntable geometry is a Tim call, and no
               z-order or opacity change can uncover a machine that a nearer,
               opaque object is standing in front of. */
            -12px 0 16px -6px rgba(3,5,8,0.72),
            0 6px 16px rgba(0,0,0,0.45);
        }
        /* The joint: a dark shadow line down the flank the cabinet stands
           against, so the seam reads as two parts bolted together. */
        .vend-console::before {
          content: '';
          position: absolute;
          left: -2px; top: 6px; bottom: 6px;
          width: 3px;
          border-radius: 2px;
          background: rgba(0,0,0,0.55);
          pointer-events: none;
        }
        /* The console's half of the uniform reveal dim: radius matched to the
           plate, above the console's own children (they are z:auto inside its
           stacking context) and pointer-transparent, so every control under it
           stays live — the property the r5 z-index was protecting in the first
           place.
           inset 0, NOT -2px. The console is an overflow-y:auto box budgeted to
           the pixel, and a pseudo-element hanging 2px past its padding box adds
           2px of scrollHeight — i.e. a scrollbar on the plate at EVERY desktop
           fold, which is what it did (1920x1080 read 2px over against a HEAD
           that read 0). The 2px it gave up is the ink border, which overflow
           clipped away unpainted anyway. */
        .vend-console::after {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: 12px;
          z-index: 3;
          pointer-events: none;
          background: rgba(${REVEAL_SCRIM_RGB}, var(--vend-reveal-dim, 0));
        }
        .vend-console > .vend-screw { position: absolute; }
        .vend-console > .vend-screw.is-tl { top: 6px; left: 6px; }
        .vend-console > .vend-screw.is-tr { top: 6px; right: 6px; }
        .vend-console > .vend-screw.is-bl { bottom: 6px; left: 6px; }
        .vend-console > .vend-screw.is-br { bottom: 6px; right: 6px; }
        /* The AUTOMAT nameplate: a stamped plate on the plate (the board's top
           element), ink legend, its own bevel. */
        .vend-console-plate {
          flex: 0 0 auto;
          text-align: center;
          padding: 3px 6px 4px;
          border: 1.5px solid var(--sk-line);
          border-radius: 8px;
          background: linear-gradient(180deg, var(--sk-face) 0%, var(--sk-lo) 100%);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -2px 3px var(--sk-shade);
        }
        .vend-console-brand {
          display: block;
          font-family: "Geist Mono", ui-monospace, monospace;
          /* R7 · nit (b): 9.5px is below the 11px floor the rest of the
             desktop chrome holds. The tracking pays for the extra pixel of
             width (0.2em -> 0.14em) so the plate does not have to. */
          font-size: 11px;
          letter-spacing: 0.14em;
          line-height: 12px;
          color: var(--sk-ink-soft);
        }
        .vend-console-mark {
          display: block;
          font-family: "Geist", system-ui, sans-serif;
          font-weight: 800;
          font-size: clamp(14px, calc(var(--vend-cab) * 0.048), 21px);
          letter-spacing: 0.14em;
          line-height: 1.15;
          color: var(--sk-ink);
        }
        .vend-console-bal { flex: 0 0 auto; display: flex; flex-direction: column; gap: 2px; }
        .vend-console-ballabel {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.12em;
          line-height: 13px;
          color: var(--sk-ink);
        }
        .vend-console-balrow {
          display: flex;
          align-items: center;
          gap: 5px;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.06em;
          color: var(--sk-ink);
        }
        .vend-console-balrow .vend-ledwell { flex: 1 1 auto; min-width: 0; justify-content: flex-start; }
        /* R15 · N2. The console's BALANCE well is the one that is WIDER than
           its digits, so with the slot in flow it would float in the middle of
           the readout instead of being seated in the plate's edge, which is
           where the board draws it. space-between puts the digits at the left
           and the hardware at the right — and when a long balance closes that
           gap, the slot's own margin is what is left, so the 8px of air is a
           floor rather than a coincidence. */
        .vend-console-balrow .vend-ledwell.has-coin { justify-content: space-between; }
        /* The three machine keys with the board's lamps ABOVE them, not inside:
           on a console this narrow a 7px dot plus a word does not fit one 52px
           cap, and the board draws the lamp on the plate anyway. Lit on the
           armed machine, dark-seated glass on the other two (selection STATE,
           never a value). */
        .vend-console-keys { flex: 0 0 auto; display: flex; gap: 5px; }
        .vend-console-key { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; }
        .vend-console-key > button { width: 100%; font-size: ${TIER_KEY_FACE_PX}px !important; padding: 0 3px !important; letter-spacing: 0.02em !important; }
        .vend-console-lamp { width: 7px; height: 7px; border-radius: 4px; flex: 0 0 auto; }
        .vend-console-block { flex: 0 0 auto; display: flex; flex-direction: column; gap: 3px; }
        .vend-console-label {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.1em;
          line-height: 14px;
          color: var(--sk-ink);
          text-wrap: pretty;
          text-wrap: balance;
        }
        .vend-console-block .vend-stepper-row { gap: 6px !important; }
        /* The value box between the two keys. The base .vend-select paints a
           21px "affordance tab" behind the chevron (R3) and reserves 28px of
           right padding for it; at the console's 64-107px box that tab is a
           third of the control and the value ran under it. The console keeps
           the CHEVRON (the thing that says "this opens a list") and drops the
           tab, so the digits get the width back. */
        /* ── R8 · N1: THE WELL IS SIZED AGAINST THE FOLD IT IS PAINTED AT ──
           R7 raised the right padding to 18px because a 800px-tall desk showed
           6.33px of clearance. It measured the wrong axis. --vend-cab is a dvh
           expression, so the console — and this box with it — scales with
           viewport HEIGHT: at 1366x768 the same control is 64px wide, not 76,
           its content box is 38px, and "10.00" paints 42.91px. The extra 2px
           of padding made the slice 4.67px deep instead of 2.67px.
           Three measured moves, together worth 12.9px at the tightest fold:
             · letter-spacing 0 inside the well (-3.90px). It is the one place
               on the machine where tracking buys nothing: five monospace
               digits are already a grid, and the label above carries the unit.
             · the chevron moves 3px closer to its own edge and the right
               padding follows it down to 12px (+6px of content box). The
               affordance is not smaller and not fainter — only nearer the rim.
             · left padding 6 -> 4 (+2px). The value is centred, so this is
               width, not a shift the eye can read.
           and below ~790px of viewport height the digits step to 12px
           (-3.00px), which is where the box crosses under 62px. Measured at
           1366 and 1280 over heights 760-800 in 4px steps, plus 1440x768:
           worst clearance 4.98px (was -7.91px), and the glyph clears the
           chevron by >= 4.19px everywhere. Every target on the row is still
           44px: none of this comes out of a key. */
        /* ── R16 · item 10 · THE CARET IS AN LED, NOT INK ─────────────────
           The compact chevron was drawn in var(--sk-ink), i.e. in the SKIN's
           ink — which is correct on cream enamel and wrong here, because the
           box it is drawn on is the constant dark LED well. On OBSIDIAN the
           ink is cream and the mark is obvious; on TIDE it is #1A1D21 on
           #0E1116 (1.06:1) and on STORM #14181F on #0E1116 (1.03:1), i.e. the
           affordance that says "this opens a list" was invisible on two of the
           three machines — Tim's law 1 inverted, again.
           It goes to the well's own amber (10.81:1 on this face, the same
           token the digits beside it already use) and is therefore CONSTANT
           across skins, exactly like the digits and the well: the caret is
           part of the readout's material, not part of the plate's. */
        /* R18 · every stepper-value rule below is stated for BOTH element
           types. The price box is an <input> now and the packs box is still a
           <select>, and they are the same atom in the same slot: if one of
           these rules ever applied to only one of them the two rows would stop
           being the same width, which is precisely the geometry r16 sized the
           totals against. The CARET declarations stay select-only — a text box
           that paints "this opens a list" is a lie — so each rule is split into
           a SIZING half (both) and a MARK half (select). */
        .vend-console-block .vend-stepper-row > select,
        .vend-console-block .vend-stepper-row > input {
          min-width: 0 !important;
          font-size: 13px !important;
          letter-spacing: 0 !important;
          padding: 0 12px 0 4px !important;
        }
        .vend-console-block .vend-stepper-row > select {
          background-image:
            linear-gradient(45deg, transparent 50%, ${T.amber} 50%),
            linear-gradient(135deg, ${T.amber} 50%, transparent 50%),
            linear-gradient(180deg, #090b0e 0%, ${T.well} 100%) !important;
          background-position: right 6px center, right 1px center, center !important;
          background-size: 5px 5px, 5px 5px, 100% 100% !important;
        }
        /* Declared straight after the base rule so it wins on SOURCE ORDER at
           equal specificity — the media-query trap this file logged in r5. */
        @media (orientation: landscape) and (max-height: ${CONSOLE_WELL_STEP_H}px) {
          .vend-console-block .vend-stepper-row > select,
          .vend-console-block .vend-stepper-row > input { font-size: 12px !important; }
        }
        /* THE NARROW-CONSOLE READOUT (measured, not a breakpoint guess).
           A stepper row is 44 + value + 44 with 12px of gaps, so on the
           tightest laptop fold in the gate set (1366x768: console 184px,
           inner 164px) the value box is 64px. "20 PACKS - MAX", the desktop
           long form, needs 109px there and would be clipped mid-word.
           Stacking the value onto its own row was built and MEASURED FIRST and
           is why this comment exists: it made the select 30px tall, i.e. under
           the 44px touch floor, and cost 100px of console height. So the VALUE
           gets shorter instead of the control getting smaller, exactly as
           portrait already does at 86px: the count alone, with the unit and
           the ceiling read from the label directly above it. Nothing moves,
           nothing shrinks, every target stays 44px. */
        .vend-console-totals { flex: 0 0 auto; display: flex; gap: ${TOTALS_GAP_PX}px; }
        .vend-console-tot { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        /* R16 · item 3. Each column's flex-basis is the width its OWN worst
           case needs; the shared leftover is split evenly, so on a roomy
           console both wells still grow. Shrink is left at 1 rather than 0
           because a console narrower than the two bases (reachable only under
           the 600px fold, below every viewport in the gate set) must give the
           digits a smaller box, not push the plate open. */
        .vend-console-totals > .vend-console-tot:first-child {
          flex: 1 1 ${totBasis(TOTAL_MAX_CHARS, WELL_PAD_FULL)}px;
        }
        .vend-console-totals > .vend-console-tot:last-child {
          flex: 1 1 ${totBasis(MAXWIN_MAX_CHARS, WELL_PAD_FULL)}px;
        }
        .vend-console-tot .vend-ledwell { letter-spacing: 0; }
        .vend-console-tot > span:first-child {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.06em;
          line-height: 13px;
          color: var(--sk-ink);
        }
        .vend-console-tot .vend-ledwell { justify-content: flex-start; }
        /* The primary key scales its legend with the cabinet so
           "VEND 20 PACKS - 20.00" cannot outgrow the plate on the tightest
           laptop fold. The KEY itself does not shrink: it stays the tallest,
           widest, only ringed control on the console. */
        .vend-console .vend-cta {
          flex: 0 0 auto;
          font-size: clamp(11px, calc(var(--vend-cab) * 0.0305), 16px) !important;
          /* R14 · B2, the FULL tier's own share of the same defect. The clamp
             floors the legend at 11px, so on the two folds where it bottoms
             out (1366x768, 1280x800 — cab 354.4, 0.0305 x that = 10.8) and on
             1440x900 at twenty packs, "VEND 20 PACKS · 20.00" ran 2px past the
             key's client width inside an overflow:hidden box. r13's CTA gate
             only ever measured the COMPACT tier, so a 2px clip on desktop went
             unreported for two rounds. 0.03em and a 2px flex gap give back
             4-5px at every fold on the clamp's floor: measured, not budgeted. */
          letter-spacing: 0.03em !important;
          gap: 2px !important;
          padding: 14px 4px !important;
          white-space: nowrap;
          overflow: hidden;
        }
        /* ONE LINE, and this needs the belt AND the braces. The CTA sets
           white-space:nowrap, which is shorthand for text-wrap-mode:nowrap,
           and the label span carries .vend-balance, whose text-wrap:balance
           RESETS text-wrap-mode back to wrap. So the inherited nowrap was
           being cancelled by a rule that looks like it only touches line
           balancing, and the key rendered VEND 3 / PACKS with the separator
           dangling on the first line. Caught on the render, not in review. */
        .vend-console .vend-cta > span { white-space: nowrap; text-wrap: nowrap; }
        .vend-console .vend-cta .vend-ledwell { padding: 2px 5px; }
        .vend-console-row { flex: 0 0 auto; display: flex; gap: 6px; align-items: stretch; }
        .vend-console-row > *:first-child { flex: 1 1 auto; min-width: 0; }
        .vend-console-row .vend-hwkey { font-size: 11px !important; padding: 0 6px !important; }
        .vend-console-row > .vend-hwkey:last-child { flex: 0 0 44px; font-size: ${KEY_FACE_PX}px !important; }
        /* LAST VENDS, and the honest arithmetic behind it. The console's
           height IS the cabinet body's height, and the ten fixed elements
           above it measure 595px inside the 595px plate a 1440x900 laptop
           gives them. So on 900px and below there is no room for a history
           row, and letting the block merely SHRINK produced the worst of both:
           a chip sawn in half at the bottom of the plate (seen on the settled
           render, not in review). It is therefore shown only where a full row
           actually fits, and hidden everywhere else rather than clipped.
           TIM-CALL: the board has no history block either, so the question is
           whether LAST VENDS keeps this slack-driven home, moves into the
           receipt, or is dropped from desktop the way it already is from
           portrait. Nothing about the receipt or the verify path moves either
           way; this is presentation only. */
        .vend-console-history {
          display: none;
          flex: 1 1 auto;
          min-height: 0;
          flex-wrap: wrap;
          align-content: flex-start;
          gap: 5px;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        /* Declared AFTER the block above on purpose: a media query adds no
           specificity, so the unconditional display declaration has to lose on source
           order (the trap this file has been bitten by before). */
        @media ${mqAttached('(min-height: 1000px)')} {
          .vend-console-history { display: flex; }
        }
        .vend-console-legal {
          flex: 0 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          font-family: "Geist Mono", ui-monospace, monospace;
          /* R7 · nit (b): the compliance line is the one string a player is
             most likely to be told to read, and it was the smallest type on
             the machine. 11px floor, tracking flattened to hold the wrap. */
          font-size: 11px;
          letter-spacing: 0;
          /* 12px leading, not 13: the console's stack is budgeted to the pixel
             and the extra pixel of type had to be paid for out of the extra
             pixel of leading, or the plate grew a scrollbar at EVERY desktop
             fold (measured: 2px over on 1920x1080 with 13px). */
          line-height: 12px;
          text-align: center;
          color: var(--sk-ink-soft);
          text-wrap: pretty;
          text-wrap: balance;
        }
        .vend-console .vend-machine-caption {
          flex: 0 0 auto;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          line-height: 14px;
          text-align: center;
          color: var(--sk-ink-soft);
          margin-top: 0 !important;
        }
        .vend-console .vend-disclosure-slot-desk { flex: 0 0 auto; margin-top: -2px; }
        .vend-shell { display: grid; grid-template-columns: minmax(0, 560px) 320px; gap: 24px; align-items: start; position: relative; }
        /* ── PORTRAIT phones: ONE SCREEN, no page scroll (SPEC-PORTRAIT-0831).
           Four bands top→bottom: slim top strip (identity · BALANCE · display
           toggle · help) / the STAGE as the hero / a floating control zone with
           no card chrome / a slim money strip pinned to the bottom edge.
           The old stack scrolled 1.54-1.67 screens (docH 1407 vs 915/844).

           Method: COMPACT THE REAL LAYOUT, never transform:scale it (learning
           13) — every control keeps its true >=44px runtime box. The stage
           absorbs whatever height is left over and the machine derives its
           WIDTH from that height through its 520/760 aspect ratio, so the
           machine can never push a control off the screen. The same expression
           caps .vend-stage so the turntable arrows keep hugging the cabinet.
           --vend-chrome is the measured height of the three non-stage bands
           plus the rail and paddings — half of it a constant, half the money
           strip's live measured height (verified at 412x915, 390x844 and the
           STRESSED short viewports 360x740 / 412x738, where browser chrome
           eats the dvh); the flex cap is the real guard, this only keeps the
           arrows tight.

           Width-only media would also catch landscape phones and hand them the
           stack — where the first paint is machine-glass only (mobile-QA
           CRITICAL) — hence the orientation clause. */
        /* R16 - item 2, the portrait half. 246px of rail at 360x740 against a
           287px minimum sentence: there is no size at or above the 11px floor
           that fits it, so the tail leaves and the hash keeps the whole width,
           which is the same call the compact console made in r14 and for the
           same arithmetic. The claim is unchanged in textContent and the
           receipt states it again in full. */
        @media (max-width: 940px) and (orientation: portrait) {
          .vend-seedline > .vend-seedtail { display: none; }
        }
        @media (max-width: 940px) and (orientation: portrait) {
          .vend-root {
            /* The non-stage bands: 300px of top strip + rail + control zone +
               paddings + gaps, PLUS the money strip's own MEASURED height
               (--vend-strip, set from a ResizeObserver on the strip; the 40px
               fallback covers the frame before the first measurement). The
               strip used to be counted as a hard-coded 36px reserve, which
               under-counted it on a 360px-wide phone — its compliance line
               wrapped to two lines there and the band painted over the stepper
               row (blind mobile QA, 2026-08-31). Counting the real number in
               BOTH places (reserve and budget) means the stage — the only
               elastic band — shrinks instead. */
            /* SPEC-INKHW C re-budget. The EASY/MEDIUM/HARD row (44px key + 5px
               gap = 49) left band 3; the VEND key took 8 of it back (15->19px
               of vertical padding) and the two steppers took 8 more (44->52px
               keys), so the constant drops by 33: 300 -> 267. MEASURED, not
               estimated: _ihw-band.mjs reports the real band rects at
               360x740 / 393x852 / 412x915 and they all clear the strip. */
            /* ── R3 · BLOCKER B3: the RAIL's real height is now in the budget.
               The constant counted the rail at its READY height (50px: the
               ENTER CODE bar). During a vend the rail hosts pack chips AND the
               two-line VENDING x/y + SEED COMMITTED block and measures 95px —
               45px it had never been given. The stage's own children cannot
               shrink, so those 45px came out the bottom and the rail painted
               across the SKIP button: 374.9x25px of overlap at 393x852 and
               298.3x25 at 360x740 (autisk, blind, 2026-09-02) — line 2 of the
               vend status was unreadable at exactly the moment it matters.

               267 -> 317 = +45 for the rail, +4 for the ink line and skirt
               band 1 gained when the top strip became a cream card (M3), (which is now RESERVED at its
               2-line height in every phase, below, so nothing reflows when a
               vend starts) plus 1px of rounding breath. The cabinet pays for
               it, which is the only band that can: measured after, the glass
               hit-cells are 44.9px at 393x852, still over the 44px touch floor
               (the binding constraint on this screen), and the canvas stays
               above SLOT_PICK_MIN_CANVAS_PX so slot-pick is still offered. */
            --vend-chrome: calc(317px + var(--vend-strip, 40px));
            /* border-box or the paddings ADD to 100dvh and the page scrolls by
               exactly padding-top + padding-bottom. */
            box-sizing: border-box;
            height: 100dvh !important;
            min-height: 100dvh !important;
            /* R6: same two-declaration fallback as the base rule above. */
            overflow: hidden !important;
            overflow: clip !important;
            /* +6px: a visible breath between the last control and the strip's
               first line, so they never read as one block. */
            padding: 6px 6px calc(var(--vend-strip, 40px) + 6px) !important;
          }
          .vend-shell {
            display: flex !important;
            flex-direction: column !important;
            width: 100% !important;
            max-width: none !important;
            height: 100% !important;
            min-height: 0;
            gap: 6px;
            /* The desktop grid sets align-items:start; in this column flex that
               would shrink every band to its own content width. */
            align-items: stretch !important;
          }
          /* Band 1 — top strip. */
          .vend-topstrip { flex: 0 0 auto; }
          /* Band 2 — the stage (hero). */
          .vend-stage {
            flex: 0 1 auto;
            min-height: 0;
            min-width: 0;
            width: 100%;
            /* The cabinet is as big as the leftover height allows, and never
               wider than the column. Capping the STAGE (not just the machine)
               keeps the absolutely-placed turntable arrows hugging the
               cabinet edges instead of drifting to the screen edges. */
            max-width: min(100%, calc((100dvh - var(--vend-chrome)) * 0.6842));
            align-self: center;
            display: flex;
            flex-direction: column;
          }
          .vend-stage .vend-turntable,
          .vend-stage .vend-plateau-track {
            flex: 0 0 auto;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 auto !important;
          }
          /* R3 · B3: a FIXED box, not a min-height. 95px is the rail's own
             measured two-line vend height (chip row 34 + 6 + status 45 + 12 of
             padding), reserved in READY too so the cabinet never resizes when
             a vend starts — the same no-reflow doctrine the rest of this band
             already follows. overflow-y:auto is the hard guard: with 20
             packs queued the chips would otherwise wrap past even this height
             and walk back into the CTA, which the old min-height had no answer
             for at all. */
          .vend-rail {
            box-sizing: border-box;
            flex: 0 0 95px !important;
            height: 95px !important;
            min-height: 0 !important;
            /* R14 · B1: hidden, not auto. The chips are a nowrap conveyor now,
               so the band's content height is a constant (one chip row + one
               status block) instead of a function of packCount, and the guard
               a 20-pack round used to need is gone with the thing it guarded
               against. A fixed box with overflow:auto is a scrollbar waiting
               for content; this one is a status band. */
            overflow: hidden;
            overscroll-behavior: contain;
            /* wrap + a fixed height would otherwise spread the two lines to
               the box's top and bottom edges; they are one status, so they
               group. */
            align-content: center;
            margin-top: 2px !important;
            padding: 4px 8px !important;
            gap: 6px !important;
          }
          /* R6 · finding 3: an EMPTY ready-phase rail reserves nothing. See
             railCollapsed (in the TSX) for why this cannot move the cabinet or the CTA. */
          .vend-rail.is-collapsed {
            flex: 0 0 0px !important;
            height: 0 !important;
            margin-top: 0 !important;
            padding: 0 !important;
            border-width: 0 !important;
          }
          /* Band 3 — floating control zone: no cards, no plank. margin-top
             auto anchors it just above the money strip, so any slack left by
             a conservative --vend-chrome opens as breathing room under the
             cabinet instead of pushing a control off the screen. */
          .vend-controls-portrait { flex: 0 0 auto; gap: 4px !important; margin-top: auto; min-width: 0; }
          .vend-portrait-row { display: flex; gap: 6px; align-items: stretch; min-width: 0; }
          /* min-width:0 all the way down: a native select's min-content width
             is its LONGEST option ("20 PACKS · MAX"), which otherwise pushes
             the whole column past the viewport width. */
          .vend-portrait-row .vend-stepper-row { min-width: 0; }
          .vend-portrait-row .vend-stepper-row > select,
          .vend-portrait-row .vend-stepper-row > input {
            min-width: 0 !important;
            width: 0 !important; /* intrinsic contribution 0; flex-grow fills it */
            font-size: 13px !important;
            /* ── R6 · autisk r4 finding 2: the value ran under the tab ──────
               The base .vend-select paints a 21px cream AFFORDANCE TAB at
               "right 2px", so the tab's left edge is 23px in from the padding
               box. Portrait reserved 20px (10px on the narrow query below), so
               the content box ran 3-13px INTO the tab, and at 360x740 "1.00"
               cleared the tab by 2.32px — the last glyph sitting on its edge.
               Raising padding-right alone CANNOT fix it: the value is
               left-aligned, so its right edge is padL + textWidth and does not
               move when the right padding grows. What has to shrink is the
               AFFORDANCE, and the console solved this exact problem already —
               it keeps the chevron and drops the cream tab. Portrait now uses
               the console's compact mark, which is the same idiom the player
               sees on the desktop machine.
               Affordance zone after this: 5px mark at "right 4px" = 9px, plus
               the 5px lead-in the console uses = 14px. padding-right is 18px,
               comfortably >= it, at every portrait width.
               Measured clearance (value right edge -> mark left edge):
                 360  1.00  12.32px · 10.00  4.40px · 20  36.08px
                 393  1.00  18.18px · 10.00  9.60px
                 412  1.00  27.68px · 10.00  19.10px                        */
            padding: 0 18px 0 6px !important;
          }
          /* R16 · item 10, the portrait half of the same mark. Select only. */
          .vend-portrait-row .vend-stepper-row > select {
            background-image:
              linear-gradient(45deg, transparent 50%, ${T.amber} 50%),
              linear-gradient(135deg, ${T.amber} 50%, transparent 50%),
              linear-gradient(180deg, #090b0e 0%, ${T.well} 100%) !important;
            background-position: right 9px center, right 4px center, center !important;
            background-size: 5px 5px, 5px 5px, 100% 100% !important;
          }
          /* Both clusters share the leftover evenly: with the portrait option
             labels compacted, "10.00" is the widest value either shows. */
          .vend-portrait-row > .vend-stepper-cluster { flex: 1 1 0; }
          /* The space the tier row gave back (SPEC-INKHW C): the primary key
             and the stepper keys are the two biggest targets on the screen.
             R3 gives 5px of that headroom per side BACK, to buy the stepper
             groups the cream cards brand QA asked for (M4) without taking a
             pixel off the cabinet — the cabinet is already at the width its
             glass hit-cells need to clear the 44px touch floor. VEND still
             stands at ~57px, well over the floor and still the tallest thing
             on the console. */
          .vend-cta { padding-top: 14px !important; padding-bottom: 14px !important; }
          /* ── R3 · BRAND M4: the two stepper groups sit in cream cards ─────
             They were the last loose controls on the portrait console —
             floating keys on the room while everything around them had become
             enamel hardware. Same material as <Card> and the top strip (ink
             line, bevel, two corner screws drawn as a background layer so the
             groups need no extra DOM), deliberately shallow so the band grows
             by 9px and not by a card's worth of padding.

             The GUTTER is the point of the finding: card-to-card and
             card-to-screen-edge are now the same 6px, because the row gap and
             the root's side padding are the same declaration-for-declaration
             value. */
          .vend-portrait-row { gap: 6px; }
          .vend-portrait-row > .vend-stepper-cluster {
            box-sizing: border-box;
            padding: 3px 6px 4px;
            border: 1.5px solid var(--sk-line);
            border-radius: 11px;
            background:
              radial-gradient(circle at 6px 6px, var(--sk-deep) 0 2px, rgba(0,0,0,0) 2.4px),
              radial-gradient(circle at calc(100% - 6px) 6px, var(--sk-deep) 0 2px, rgba(0,0,0,0) 2.4px),
              linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 55%, var(--sk-lo) 100%);
            box-shadow:
              inset 0 2px 0 rgba(255,255,255,0.75),
              inset 0 -2px 3px var(--sk-shade),
              0 3px 8px rgba(0,0,0,0.42);
          }
          /* ── R4 · autisk nit: BOTH screws, and the label starts after one ──
             The two stepper cards drew two corner screws and only the RIGHT
             one was ever visible. The cause was not the screw and not the
             padding: the label is its own little OPAQUE cream nameplate (it
             floats on the room, so it was given a plaque of its own), and at
             360w that plaque measured 160.9px inside 160px of content box —
             it started at the padding edge and painted straight over the
             screw at padding-box x 3.6-8.4.
             So the plaque is moved off the fastener and PAYS FOR ITSELF: 7px
             of left margin clears the screw by 2.6px, and it is bought back
             (and then some) from the label's own tracking and plaque padding,
             which at 17 characters is worth ~14px. Measured after at 360w:
             plaque 153.6 inside 160, both screws painted, no ellipsis. */
          .vend-portrait-row > .vend-stepper-cluster > .vend-stepper-label {
            color: var(--sk-ink);
            margin-left: 7px;
            letter-spacing: 0.06em;
            padding: 0 5px;
          }
          .vend-portrait-row .vend-stepper-row > button,
          .vend-portrait-row .vend-stepper-row > select,
          .vend-portrait-row .vend-stepper-row > input { min-height: 52px !important; }
          /* The code bar has to fit the rail box the old glass hint used: a
             taller rail shrinks the cabinet, and the cabinet's WIDTH is what
             keeps the glass hit-cells above the 44px touch floor at 390x844
             (measured 45.4px, 1.4px of headroom). So CLEAR stays a compact
             30px key here — the tap target the shipped hint already had, and
             the reason the keypad is desktop-only. Everything else in this
             layer is >=12px (F7). */
          /* .vend-rail scope, not a bare .vend-codebar: the base rule is
             declared LATER in this sheet and a media query adds no
             specificity, so an equal-specificity override here would lose. */
          .vend-rail .vend-codebar { gap: 6px; }
          .vend-codebar .vend-led { font-size: 13px; letter-spacing: 0.1em; padding: 4px 8px; }
          /* HIT-EXTENDER (mobile-QA: the key measured 61.4x30, under the 44px
             touch floor). The REAL, hit-testable button box is now 44px tall,
             while the painted key face stays EXACTLY 61.4x30 and the rail keeps
             its height to the pixel:
               · min-height 48px grows the border box (48, not 44: the gate taps
                 8px clear of the visible face on BOTH sides, which needs 30+16;
                 48 still lands inside the rail's own 50px border box, y 563-611
                 vs 562-612, so nothing outside the rail is reachable);
               · margin -9px 0 gives that growth straight back to the flex line,
                 so the codebar's line height — and therefore the rail, and
                 therefore --vend-chrome and the glass cells' 1.4px of headroom
                 — do not move at all;
               · the plaque face moves to a ::before inset by that same 9px, so
                 not one rendered pixel of the key changes.
             Padding-plus-negative-margin ALONE was rejected: padding grows the
             box that carries the background and border, i.e. the VISIBLE key.
             An ::after hit layer was rejected too — a pseudo-element is not a
             separate hit target, it only widens its originating element's hit
             region, so the button's own geometry would still report 30px to
             every measuring gate. Here the 44px is real element geometry. */
          .vend-codebar .vend-key-clear {
            min-height: 48px;
            min-width: 0;
            /* NB (fb-d item 10, investigated and dismissed): a scrollWidth-vs-
               clientWidth sweep reports a 2px overflow on this key (60 vs 58)
               and it reads like a letter overhang. It is not. Neutralising the
               ::before face below (left/right 0 instead of -1.5px) drops
               scrollWidth to exactly 58 — the 2px IS the decorative face, which
               overhangs the padding box on purpose so it lands on the old
               61.4x30 rectangle. The text measures 38.41px in a 38.41px content
               box. Do not "fix" this by adding padding: padding grows
               scrollWidth and clientWidth together and moves the pair to 64/62
               with the same +2, while making the key wider for nothing. */
            padding: 0 10px;
            margin: -9px 0;
            /* Own stacking context so the z-index:-1 face cannot fall behind
               the rail's backplate. */
            position: relative;
            z-index: 0;
            background: none;
            border-color: transparent;
            box-shadow: none;
          }
          /* Offsets are relative to the button's PADDING box, so the 1.5px
             borders are backed out: the face's border box lands exactly on the
             old 61.4x30 rectangle, centred in the 44px target. */
          .vend-codebar .vend-key-clear::before {
            content: '';
            position: absolute;
            z-index: -1;
            left: -1.5px;
            right: -1.5px;
            top: 7.5px;
            bottom: 7.5px;
            border: 1.5px solid var(--sk-line);
            border-radius: 9px;
            background: linear-gradient(180deg, var(--tier-key-top, var(--sk-hi)) 0%, var(--tier-key-bottom, var(--sk-lo)) 100%);
            box-shadow:
              inset 0 2px 0 rgba(255,255,255,0.9),
              inset 0 -2px 2px var(--sk-shade),
              0 2px 0 var(--sk-deep);
          }
          /* The hit-extender button carries no visible face, so its pressed
             state has to be written onto the ::before cap or CLEAR would be
             the one key on the machine that does not depress. */
          .vend-codebar .vend-key-clear:active:not(:disabled)::before {
            box-shadow: inset 0 3px 5px var(--sk-shade), inset 0 -1px 0 rgba(255,255,255,0.5);
          }
        }
        /* Portrait-only band components. These classes are rendered ONLY inside
           the portrait tree, so they need no media guard and no !important. */
        /* The strip floats on the ROOM, and TIDE's room is a lit cream wall:
           measured 1.42:1 for the BALANCE label and 2.50:1 for its value on a
           390x844 screen (F7 re-measure). It now carries the same gradient
           band the money strip uses at the other edge — transparent at its
           inner edge so it still sits ON the scene rather than becoming a
           plank — and bleeds through the root's 6px padding to the screen
           edges. Measured after: >=6:1 on all three rooms. */
        /* ── R3 · BRAND M3 + jesse NO 2: band 1 is a CREAM CARD ────────────
           Two findings, one rule. Brand QA: the portrait top strip was the one
           surface in the console still floating as loose text on a dark wash —
           "leest als losse tekst op de kamer" — while every other panel had
           become cream enamel hardware. autisk M3: portrait cards had no
           screws. So the strip now carries the SAME material as <Card>: the
           enamel gradient, the 2px ink line, the inset bevel and the two
           corner screws (drawn here as a background layer, so the strip needs
           no extra DOM and no extra height).

           And the layout becomes a GRID, because the badge below has to sit
           under the wordmark without costing the band a pixel: identity
           stacks in column 1, the money and the two keys hold their own
           columns and span both rows. */
        .vend-topstrip {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto auto;
          grid-template-rows: auto auto;
          align-items: center;
          column-gap: 8px;
          row-gap: 0;
          min-height: 44px;
          margin: -6px -6px 0;
          /* No vertical padding beyond the SAFE AREA: the 44px keys ARE the
             band's height, and the badge row is bought back out of the
             identity column's own leading (wordmark 19 + badge 12 = 31, under
             the key's 44), so band 1 grows by only the 2px ink line + 2px of
             skirt — plus the notch inset.
             R16 · item 9: the strip's own top sits at y=0 by design (it hangs
             off the viewport edge), and the wordmark's glyph box measured
             1.5px ABOVE it — text touching the physical edge of the screen on
             all three portrait folds. A rule written against env() alone would
             have measured 0 in every browser the gates run in and shipped the
             same defect with a comment attached, so the inset has a real
             floor and grows to the notch where there is one. */
          padding: max(${SAFE_TOP_PX}px, env(safe-area-inset-top, 0px)) 12px 2px;
          box-sizing: border-box;
          border: 2px solid var(--sk-line);
          border-top: none;
          border-radius: 0 0 12px 12px;
          background:
            radial-gradient(circle at 7px 7px, var(--sk-deep) 0 2.2px, rgba(0,0,0,0) 2.6px),
            radial-gradient(circle at calc(100% - 7px) 7px, var(--sk-deep) 0 2.2px, rgba(0,0,0,0) 2.6px),
            linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 55%, var(--sk-lo) 100%);
          box-shadow:
            inset 0 -2px 0 rgba(255,255,255,0.55),
            inset 0 2px 3px var(--sk-shade),
            0 3px 10px rgba(0,0,0,0.45);
          position: relative;
          z-index: 3;
        }
        .vend-topstrip-mark {
          grid-column: 1;
          grid-row: 1;
          font-weight: 800;
          font-size: 15px;
          /* 0.07em, not the 0.14em this carried as a flex child: column 1 of
             the strip grid is 83px at 393w and the wordmark measured 89, so it
             ellipsised to "AUTOM...". Tracking gives the 6px back without
             touching the size. (Declared HERE, not in the portrait query: the
             base rules are later in this sheet and a media query adds no
             specificity — the trap this file has been bitten by before.) */
          letter-spacing: 0.07em;
          /* Ink on cream now: 13.20:1 (it was near-white on a dark wash). */
          color: var(--sk-ink);
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        /* WHICH MACHINE AM I ON — a readout, never a control. Row 2 of column
           1, so it rides in the band's existing 44px next to the balance stack
           and costs no chrome. It is deliberately NOT keyed to any value or
           outcome (RG-C5): it names the machine and its published ceiling, the
           same two facts the help panel and the desktop caption already state,
           and it changes only when the player rotates the turntable. */
        .vend-tierbadge {
          /* Spans the identity AND money columns: the string is 166px wide and
             column 1 alone is 83px, so an inline badge silently ellipsised to
             "EASY · TIDE ..." — the ceiling, which is the half a new player
             needs, was the half that got cut. Row 2 under the two TEXT columns
             has 195px at 393w and 180px at 360w. */
          grid-column: 1 / span 2;
          grid-row: 2;
          font-family: ${T.mono};
          /* R10 · autisk nit: 11px, the floor r8 set for every small always-on
             string on this machine. The row-2 span is 195px at 393w and 180 at
             360w against a string that measures 174/164 at this size, so the
             ellipsis the badge exists to avoid stays 20px away. */
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          line-height: 12px;
          color: var(--sk-ink-soft);
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          border-radius: 6px;
          /* ── R14 · R3 · THE BADGE ACKNOWLEDGES THE ROTATION ──────────────
             jesse: the arrows are ~350px from the badge, so pressing the
             turntable changed a word at the far end of the strip and nothing
             said so. One pulse of the badge's own LED ring, replayed by
             REMOUNTING the element on a key of the armed machine — no state,
             no timer, no cleanup.
             RG-C5: the trigger is a SELECTION STATE (which machine is armed,
             the same value the room glow and the turntable already follow),
             never an outcome, a value, a streak or a session; the timing is a
             module const; the animation is IDENTICAL on all three machines, so
             it cannot become a tell. And it is a BOX-SHADOW, never a transform
             — every rect gate in this repo (tier-diff at 0.00px, the portrait
             differential, no-pop) measures boxes, and a scale would move one. */
          animation: vendBadgePulse ${TIER_BADGE_PULSE_MS}ms ease-out 1 both;
        }
        @keyframes vendBadgePulse {
          0% { box-shadow: 0 0 0 0 rgba(0,0,0,0); }
          40% { box-shadow: 0 0 0 2px var(--sk-accent-dim), 0 0 12px 1px var(--sk-accent-dim); }
          100% { box-shadow: 0 0 0 0 rgba(0,0,0,0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .vend-tierbadge { animation: none; }
        }
        /* F7: the label STACKS over its value instead of sitting beside it.
           A stacked pair is as wide as its widest line rather than the sum of
           both, which is what buys the room to render every word at 12px or
           more inside a 44px strip — the old side-by-side pair only fitted at
           9-10px, the size the tester could not read. */
        .vend-topstrip-bal {
          grid-column: 2;
          grid-row: 1;
          justify-self: end;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          font-family: "Geist Mono", ui-monospace, monospace;
          white-space: nowrap;
        }
        .vend-topstrip-cut { grid-column: 3; grid-row: 1 / span 2; display: flex; }
        .vend-topstrip > .vend-hwkey { grid-column: 4; grid-row: 1 / span 2; }
        .vend-topstrip-cut > button { font-size: 12px !important; padding: 0 9px !important; }
        /* Ink on cream (6.44:1) — the old #b7c1d0 was tuned for the dark wash
           this band no longer has. */
        .vend-topstrip-ballabel { letter-spacing: 0.1em; color: var(--sk-ink-soft); font-size: 12px; line-height: 13px; }
        /* The balance is an LED well here too (SPEC-INKHW C). It keeps the
           SAME 17px line box the plain span had, so band 1 does not grow and
           --vend-chrome is unaffected: the well's 1.5px borders and 1px
           padding are exactly the 17-15 of leading the span was already
           carrying. */
        .vend-topstrip-balval { font-size: 15px; line-height: 15px; padding: 0 7px; border-radius: 5px; }
        /* R15 · N2, the strip's smaller slot: the same flow rule, one size
           down (the strip's row is 44px), and — this is the constraint that
           fixes the numbers — the flow chain has to add up to the 20px the
           absolute version RESERVED, or portrait moves. 6 + 12 + 2 = 20, so
           every box in the portrait tree keeps the rect it had on HEAD
           (proved differentially by _orch-r13-portrait) while the air becomes
           a margin instead of a promise. */
        .vend-topstrip-balval.has-coin { padding-right: 2px; }
        .vend-topstrip-balval .vend-coinslot {
          flex-basis: 12px; width: 12px; height: 14px; margin-left: 6px;
        }
        .vend-topstrip-balval .vend-coinslot::after { height: 9px; width: 2.5px; }
        /* SMALL PHONES (<=380px): the four-item strip measured 381.8px of
           content at 360px wide, which pushed the help "?" right off the
           viewport — its centre returned null from elementFromPoint, i.e. an
           untappable control (blind mobile QA, 2026-08-31). Nothing is dropped
           and nothing shrinks below the touch floor: the two TYPE items give
           back their tracking and the CUTSCENE chip compresses its label, so
           every target keeps its >=44px box and lands inside the viewport.
           390px and 412px are above this breakpoint and render unchanged.
           Placed AFTER the base rules: a media query adds no specificity, so
           an !important base declaration later in the sheet would win. */
        @media (max-width: 380px) and (orientation: portrait) {
          .vend-topstrip { column-gap: 4px; padding-left: 8px; padding-right: 8px; }
          .vend-topstrip-mark { font-size: 12.5px; letter-spacing: 0.06em; }
          .vend-portrait-row > .vend-stepper-cluster { padding-left: 4px; padding-right: 4px; }
          /* The badge's row-2 span still measures 180px at 360w against a
             166px string, so it needs no special case here — only the tracking
             gives way, in line with the rest of this breakpoint. */
          .vend-tierbadge { letter-spacing: 0.03em; }
          /* The stack keeps BOTH lines >=12px at 360w — only the tracking and
             the chip padding give way here now. */
          .vend-topstrip-ballabel { letter-spacing: 0.04em; }
          .vend-topstrip-balval { font-size: 14px; }
          .vend-topstrip-cut > button {
            font-size: 12px !important;
            padding: 0 6px !important;
            letter-spacing: 0 !important;
          }
          /* PRICE/PACKS value truncation at 360w. The select box is 71px here
             (348 row − four 44px steppers − 30px of gaps, halved) and Chrome
             clips a native select's value against a UA inner box NARROWER than
             our computed content box — so measureText(value) < content does
             NOT prove it renders: "10.00" measures 39px inside a 50px content
             box and still lost its last glyph. Both declarations are needed,
             verified by screenshot against the ladder's WIDEST value (10.00),
             not the default: padding alone gave "10.0(", 12px type alone gave
             "10.0(", the pair gives "10.00". The BOX is untouched at 71px, so
             no target moves and no row reflows. Above this breakpoint the box
             is 86-97px and the base 13px / 0 20px 0 6px already fits. */
          .vend-portrait-row .vend-stepper-row > select,
          .vend-portrait-row .vend-stepper-row > input {
            /* R6: 15px >= the 14px affordance zone inherited above (the mark
               and its lead-in). The LEFT padding is what actually buys the
               clearance here — the value is left-aligned, so its right edge is
               padding-left + text width — and this is the 61px box, where the
               widest price ("10.00", 39.6px of Geist Mono at 12px/0.72
               tracking) clears the mark by 3.40px at padding-left 2 and by
               4.40px at 1. Measured on the live control, both ways. */
            padding: 0 15px 0 1px !important;
            font-size: 12px !important;
          }
        }
        /* ── F6 · the machine's code panel ───────────────────────────────────
           Plaque material, an LED well and real keys: the same borders, bevel
           and key faces as the price keys, so the slot picker reads as part of
           the cabinet instead of a translucent web bar laid over it. Two
           arrangements, ONE set of atoms: portrait gets the readout bar inside
           the rail (codes are punched on the glass itself there), desktop gets
           the full panel with the A-D / 1-5 keypad under the readout. */
        .vend-codepanel {
          /* Above the stage's decorative floor art. The plateau disc is an
             absolutely-positioned aria-hidden sibling EARLIER in the stage, so
             with both at z-index:auto the disc (positioned) painted over this
             panel (in-flow) and its dark ellipse swallowed half the label
             glyphs and washed the B/C/D key faces — the PAINT twin of the 2026-
             07-22 pointer-events defect (learning 19), which pointer-events
             :none cannot fix because that only governs hit-testing. z-index:2
             sits above the disc and below the settled (5) / rip (6) overlays,
             so the one-overlay-at-a-time rule and the help modal (30) are
             untouched. */
          position: relative;
          z-index: 2;
          margin-top: 8px;
          /* PADDING UNCHANGED, deliberately. The plate's inner width is what
             keypadColumns divides into 44px keys, so taking 8px a side for
             the fasteners would have dropped a whole column at 1440x900 (a key
             that is not painted is a slot that has to be punched on the
             keyboard instead). The screws are seated in the padding itself and
             it is the LABEL that steps around them. */
          padding: 9px 10px 10px;
          /* ── R15 · F4 · THE PANEL IS CONSOLE HARDWARE ─────────────────────
             It was the last surface on the machine still drawn from the old
             --tier-plaque-* channel: a plate with a hardcoded ink border, no
             fasteners, no lip and no seat — which is why it read as a card laid
             ON the machine rather than a panel bolted INTO it, and why it did
             not answer the OBSIDIAN lacquer the console beside it wears. It is
             the console's own material now, declaration for declaration: the
             same three-stop enamel face, the same --sk-line ink edge, the same
             SKIN_LIP top lip, the same --sk-shade underside and the same seat
             shadow. Per skin it changes with everything else on the pair,
             through the one registered-colour ease (SKIN_COLOR_VARS), so the
             turntable cannot leave a TIDE keypad under an OBSIDIAN console.
             The LED readout in the band and the cyan code well keep their dark
             faces: the wells are the money/state anchor and are CONSTANT across
             skins by law (SPEC-INKHW D2). */
          border: 2px solid var(--sk-line);
          border-radius: 12px;
          background: ${CARD_FACE_BG};
          box-shadow:
            inset 0 2px 0 ${SKIN_LIP},
            inset 0 -3px 4px var(--sk-shade),
            0 6px 16px rgba(0,0,0,0.45);
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        /* TWO fasteners, the Card idiom rather than the console's four: the
           bottom corners of this plate are where the keypad's outer keys sit,
           and a screw there would be a 9px decoration inside a 44px touch
           target. Top corners only, in the plate's own padding. */
        .vend-codepanel > .vend-screw { position: absolute; }
        .vend-codepanel > .vend-screw.is-tl { top: 6px; left: 6px; }
        .vend-codepanel > .vend-screw.is-tr { top: 6px; right: 6px; }
        .vend-codepanel-label {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.12em;
          /* Ink on enamel, the console's own legend colour — the amber
             --tier-label was tuned for the dark plaque this plate used to be
             and measures under 4.5:1 on cream. */
          color: var(--sk-ink);
          flex: 0 0 auto;
          /* Clear of the two corner fasteners (6px in, 9px across) without
             costing the keypad row a pixel of plate. */
          padding: 0 12px;
        }
        /* The LED well: a recessed dark readout on the plaque. Cyan is the
           player's own state (same accent the picked slot wears on the glass);
           the empty prompt sits in the neutral dimLift register. */
        .vend-led {
          flex: 1 1 auto;
          min-width: 0;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 14px;
          font-weight: 700;
          letter-spacing: 0.14em;
          line-height: 17px;
          color: #00F0FF;
          background: rgba(5, 7, 10, 0.9);
          border: 1px solid rgba(13, 15, 21, 0.95);
          border-radius: 7px;
          box-shadow: inset 0 2px 5px rgba(0,0,0,0.6);
          padding: 5px 9px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .vend-led.is-empty { color: #b7c1d0; }
        .vend-code-count {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: #b7c1d0;
          flex: 0 0 auto;
        }
        /* The keypad keys are the SAME mechanical cream key as the console's
           (SPEC-INKHW B): one key idiom on the whole machine. */
        .vend-key {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-weight: 700;
          font-size: 14px;
          letter-spacing: 0.04em;
          min-height: ${KEYPAD_KEY_PX}px;
          min-width: ${KEYPAD_KEY_PX}px;
          padding: 0 10px;
          color: var(--sk-ink);
          border: 1.5px solid var(--sk-line);
          border-radius: 9px;
          background: ${CAP_FACE_BG};
          box-shadow: ${CAP_SHADOW};
          cursor: pointer;
          touch-action: manipulation;
        }
        /* R18: raised, quiet — see the opacity note on SmallBtn. */
        .vend-key:disabled { opacity: 0.62; cursor: default; }
        /* Engaged = a teal LED ring in the key's groove; the cap stays cream
           (fixed skeleton), exactly like the console's other keys. */
        .vend-key[aria-pressed="true"] {
          box-shadow:
            inset 0 0 0 2px var(--sk-accent),
            inset 0 0 9px var(--sk-accent-dim),
            0 0 12px var(--sk-accent-dim),
            ${CAP_SHADOW};
        }
        .vend-key-clear { font-size: 12px; padding: 0 12px; }
        /* ── R6 · autisk r4 finding 5: NO GLYPH IS EVER SLICED ──────────────
           The keypad is 9 keys at the 44px touch floor plus 8 gaps and the
           shelf/column separator: 9*44 + 8*6 + 10 = 460px. The panel's inner
           width is the stage column minus its own padding, which is 370.4px at
           1366x768 and 392.3px at 1280x800, so on both of those folds the row
           overhung the plaque and the panel's edge cut key "4" through the
           middle of the glyph (89.6px of overhang at 1366, 67.7px at 1280).

           Both levers that would actually FIT the row are frozen by Tim call
           (h): the 44px key and the panel width. And the row does not fit even
           with the gaps taken to zero — 9*44 = 396 > 370.4 and > 392.3 — so
           this is arithmetic, not tuning.
           A second ROW was measured and rejected on the fold, not on the
           canvas: the canvas is sized by the shell's grid formula
           (min(560, (100dvh - 250) * 0.6842 + 40)) and does NOT shrink when
           the panel grows, so SLOT_PICK_MIN_CANVAS_PX stays clear (354.4px at
           1366, 376.3px at 1280) — but the panel already ends 6px above the
           root's bottom padding on both folds, so a +50px row would land
           44-50px BELOW the fold and break the standing keypad-in-fold gate.

           So: wrap (a key that cannot fit WHOLE leaves the line rather than
           being cut) and clip (the panel never paints outside its own plaque).
           On 1440x900 and 1920x1080 all nine fit on one line and nothing here
           changes at all. On 1366x768 columns 4-5 and on 1280x800 column 5 are
           not painted — every slot stays pickable on the glass and on the
           physical keyboard (A-D then 1-5), both of which are live and
           unconditional. This is a HOLDING fix for Tim call (h), not a
           resolution of it. */
        .vend-keypad {
          display: flex;
          align-items: center;
          gap: ${KEYPAD_GAP_PX}px;
          /* The guard, not the plan: keypadColumns already drops any key that
             cannot fit whole, so this should never fire. If a font fallback or
             a browser zoom ever puts the line 1px over, a key LEAVES the line
             instead of being cut through its glyph. */
          flex-wrap: wrap;
          row-gap: ${KEYPAD_GAP_PX}px;
        }
        .vend-keypad-gap { flex: 0 0 ${KEYPAD_SEP_PX}px; }
        .vend-key-row, .vend-key-col { flex: 1 1 ${KEYPAD_KEY_PX}px; }
        /* The readout bar lives in the rail in EVERY layout. */
        .vend-codebar { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; }
        .vend-disclosure-slot {
          min-height: 14px;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 11px;
          letter-spacing: 0.06em;
          color: #9aa3b2;
          text-align: center;
          line-height: 14px;
        }
        /* Desktop / landscape twin of the portrait slot (fb-d item 3). Height
           is reserved in every state, so nothing reflows when the line appears
           or disappears; nowrap plus a font step makes the two-line wrap
           measured at 852x393 (43 chars needed ~317px in a 300px column)
           structurally impossible instead of merely unlikely. */
        .vend-disclosure-slot-desk {
          min-height: 18px;
          line-height: 18px;
          margin-top: -4px;
          white-space: nowrap;
          overflow: hidden;
          /* 43 chars + plaque padding must clear the narrowest control column
             (300px in compact landscape): 43 x 10 x 0.651 + 14 = 294px. */
          font-size: 10px;
          letter-spacing: 0.04em;
        }
        .vend-disclosure-slot-desk > span {
          /* Dark plaque: 11px dim grey was being asked to carry over a
             translucent seam with the lit cabinet behind it. */
          display: inline-block;
          max-width: 100%;
          padding: 0 7px;
          border-radius: 5px;
          background: rgba(6, 8, 12, 0.92);
          color: #b7c1d0;
        }
        .vend-stepper-cluster { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .vend-stepper-cluster > .vend-stepper-label {
          font-family: "Geist Mono", ui-monospace, monospace;
          /* F7 12px floor. Costs ~3px of portrait chrome, which the control
             zone's margin-top:auto slack absorbs (re-measured at all four
             reference viewports; the cabinet width is unchanged). */
          font-size: 12px;
          line-height: 14px;
          font-weight: 600;
          letter-spacing: 0.12em;
          /* These two labels float on the ROOM, not on a card, so they cannot
             inherit --tier-label (which is now ink, for cream plates — the
             first render put dark ink on the dark backplate and the words
             vanished). They get their own small CREAM NAMEPLATE instead: the
             same enamel the console is made of, ink text on it at 13.20:1,
             sized to the words so the control zone keeps its no-plank read. */
          color: var(--sk-ink);
          align-self: flex-start;
          max-width: 100%;
          background: linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-lo) 100%);
          border: 1px solid var(--sk-line);
          border-radius: 5px;
          padding: 0 6px;
          box-shadow: 0 1px 2px rgba(0,0,0,0.5);
        }
        .vend-stepper-cluster > .vend-stepper-row { gap: 6px !important; }
        /* Band 4 — money strip: text only, no wells, no borders, sitting ON the
           scene (transparent top edge). Non-interactive, so pointer-events are
           off (learning 19: nothing decorative may ever eat a press). */
        .vend-moneystrip {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 4;
          pointer-events: none;
          /* R16 · item 9. Same floor as the top strip: the compliance line's
             glyph box measured 4px off the last row, which holds, but it held
             by the strip's own 3px rather than by anything that says "keep off
             the edge". max() states it, and it is the term that grows on a
             device with a home indicator. */
          padding: 3px 10px max(${SAFE_BOTTOM_PX}px, env(safe-area-inset-bottom, 0px));
          text-align: center;
          background: linear-gradient(180deg, rgba(4, 6, 9, 0) 0%, rgba(4, 6, 9, 0.72) 48%, rgba(4, 6, 9, 0.92) 100%);
        }
        .vend-money-line {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          letter-spacing: 0.06em;
          color: #b7c1d0;
          line-height: 16px;
        }
        /* SPEC-INKHW C: the two live numbers become amber LED on a dark well,
           the same readout material as every other money digit on the console.
           The strip itself is the SACRED ANCHOR — same fixed position, same
           padding, same two lines, same pointer-events:none; only the numbers
           change material. The well is sized to the 16px line box the plain
           <b> already occupied (14px of leading + 2 x 1px border), so the
           strip's measured height does not move; --vend-strip re-measures
           through the ResizeObserver either way. */
        .vend-money-line b {
          display: inline-block;
          font-weight: 700;
          line-height: 14px;
          padding: 0 6px;
          border: 1px solid var(--sk-line);
          border-radius: 5px;
          background: linear-gradient(180deg, #090b0e 0%, ${T.well} 100%);
          box-shadow: inset 0 1px 3px rgba(0,0,0,0.8);
          color: ${T.amber};
          text-shadow: 0 0 6px ${T.amberGlow};
          letter-spacing: 0.06em;
        }
        .vend-money-line b.vend-money-max { color: ${T.amber}; }
        /* ONE line, always. The compliance line is 50 monospace characters; at
           11px it needs ~352px and wrapped to two lines on a 360px phone,
           which is what made the strip overflow its reserve. It now scales
           DOWN with the viewport instead of wrapping (11px is still the size
           at 390px and up, so the reference viewports are unchanged), and
           nowrap makes the regression structurally impossible. The ramp gives
           back 1px of type per 20px of missing width — 9.5px at 360, which is
           the size the desktop plaque already uses for this same line — so the
           fit has ~30px of slack instead of landing exactly on the box edge.
           Floored at 9.5px (raised from 9px, F7): that is the size the desktop
           plaque already uses for this same line, and the ramp reaches it
           exactly at 360px — the narrowest phone in the gate set. */
        /* R14 · F3. The size ramp is GONE and the TRACKING ramps instead.
           The line is a compliance claim, so 9.5px at 360w — the narrowest
           phone in the gate set, and the one most likely to be a real player's
           screen — was the wrong thing to spend on the fit. 11px flat; the
           50-char line needs 330px of glyph at Geist Mono's 0.6em advance, and
           what buys the last few pixels at 360w is the letter-spacing, which
           costs a reader nothing and a measurement everything. Measured at
           360x740 in _orch-r14-D-census.mjs: one line, no ellipsis, 11px. */
        .vend-money-legal {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 11px;
          letter-spacing: clamp(0.004em, calc(0.04em - (390px - 100vw) * 0.013), 0.04em);
          color: #828c9c;
          line-height: 15px;
          white-space: nowrap;
        }
        /* ── F8 · DESKTOP: LAST VENDS inside the fold ────────────────────────
           The tester had to scroll the page to see the history at all. The
           control column is now viewport-aware: trimmed page padding, tighter
           card rhythm and a column capped to the fold, with LAST VENDS holding
           its own scroll so the list STARTS above the fold and the rest is
           reachable inside the card instead of down the page. Complement of
           the two max-width:940px blocks, so portrait and compact landscape
           are untouched. */
        @media ${MQ_ATTACHED} {
          .vend-root {
            padding-top: 16px !important;
            padding-bottom: 20px !important;
            /* THE cabinet canvas width, published once. The stage, the
               turntable, the side console, the shared plateau and the right
               turntable arrow are ALL derived from this single expression, so
               the console cannot drift from the cabinet it is bolted to. It is
               the same height-driven min() blocker B1 introduced; nothing about
               the cabinet's size changes, it just has a name now. */
            --vend-cab: min(
              ${CAB_NATIVE_MAX}px,
              calc((100dvh - ${CHROME_FULL_PX}px) * ${CAB_ASPECT.toFixed(6)}),
              calc((100vw - ${PAIR_CHROME_W}px) / ${PAIR_W_RATIO.toFixed(6)})
            );
          }

          /* == R19 - THE DESKTOP COMPOSITION ===============================
             Tim: "op desktop versie heb je heel veel ruimte, alignment is nog
             niet goed." Five faults, measured by autisk on the r17 dist, and
             every one of them is the same fault seen from a different side:
             the layout was written for a LAPTOP fold and then let a desktop
             fold's surplus fall on the floor.
               A1  the pair froze at 721x700 above 1010px of height (13.7% of a
                   2560x1440 screen);
               A2  the composition was pinned to the top (content-block midY
                   -211px vs the viewport at 2560x1440, 456px of dead floor);
               A4  the ENTER CODE readout and the SLOT CODE keypad were two
                   plates STACKED under the pair, 80px inboard of its painted
                   edges - the one arrangement the approved composition
                   reference (option-2) does not have;
               A3  and because the room plate's min-cover clamp grows about the
                   cabinet, a frozen pair in a growing viewport put the painted
                   niche at 2.1x the pair.
             They are fixed together because they are one object: give the pair
             the height, take the plates out from under it, stand the plates
             beside the console as the THIRD PANEL, and centre the whole group.
             ----------------------------------------------------------------
             A1 - THE CAP. Same three-term min() as above, three terms changed:
               - the cap is a clamp, not a constant: never below the native 520
                 (so no fold that already rendered at native shrinks), 62% of
                 the fold's height in between, and a hard CAB_CSS_MAX ceiling
                 because the canvas' supersampled backing store is what makes a
                 non-native size CRISP and that store is bounded at 2x;
               - CHROME_WIDE_PX, not CHROME_FULL_PX: the two plates that took
                 190px of the budget are not under the pair any more. Note that
                 CHROME_FULL_PX is untouched - it also derives CAB_TIER_CAP,
                 which sizes every COMPACT fold, and compact stays pixel-
                 identical to r18 by construction rather than by promise;
               - the width term reserves the third plate and its seam, which is
                 also exactly the condition wideFoldFor() tests: if this term
                 binds, the plate would be paid for out of the machine, so the
                 fold does not get a plate at all. */
          .vend-root.vend-wide {
            --vend-cab: min(
              clamp(${CAB_NATIVE_MAX}px, ${CAB_FOLD_VH}dvh, ${CAB_CSS_MAX}px),
              calc((100dvh - ${CHROME_WIDE_PX}px) * ${CAB_ASPECT.toFixed(6)}),
              calc((100vw - ${WIDE_SIDE_CHROME}px) / ${PAIR_W_RATIO.toFixed(6)})
            );
            /* R19c · item 1: the receipt's scale, cab/520 floored at 1. */
            --vend-cs: max(1, tan(atan2(var(--vend-cab), ${CAB_NATIVE_MAX}px)));
          }
          /* R19c · item 6 · CENTRE THE PAIR, NOT THE STAGE BOX. The shell
             centres the stage's MARGIN box; the stage carries the status rail
             under the canvas, so the pair sat 45-53px above the viewport's
             midline on every wide fold (autisk). A top margin equal to what
             hangs under the canvas (+ the body's 12/760 offset inside the
             canvas, + the root's 16/20 pad asymmetry) makes the margin box
             symmetric about the body.
             ORCHESTRATOR-CALL LCENTRECOST: the full margin would cost cabinet
             on height-bound folds (665 -> 598 at 1920) and Tim's complaint is
             EMPTY SPACE, so the margin is clamped to the fold's height slack
             (100dvh - CHROME_WIDE_PX - canvas height) and can never shrink
             --vend-cab: 1920/1440/1366x768 keep r19b's cabinet and their
             ~50px-high pair; 2560 (cab capped at 780, 192px of slack) centres. */
          .vend-wide .vend-stage {
            margin-top: max(
              0px,
              min(
                calc(${STAGE_CENTRE_MARGIN_PX}px + var(--vend-cab) * ${STAGE_CENTRE_MARGIN_FRAC.toFixed(6)}),
                calc(100dvh - ${CHROME_WIDE_PX}px - var(--vend-cab) * ${(760 / 520).toFixed(6)})
              )
            );
          }
          /* A2 - THE COMPOSITION IS CENTRED, NOT HUNG FROM THE TOP.
             align-items:flex-start on the shell plus a 16px root padding is
             what put the content block 31px above the viewport centre at
             1920x1080 and 211px above it at 2560x1440, with the whole surplus
             pooled as dead floor UNDER the machine. The root is already a
             centring flex container on the horizontal axis; this is the same
             declaration on the other one. The compact tier resets it (see the
             MQ_CONSOLE_COMPACT block) so those folds stay byte-identical. */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) {
            .vend-root.vend-attached { align-items: center; }
            .vend-attached .vend-shell { align-items: center; }
          }
          /* B4 - THE ARROWS BELONG TO THE MACHINE, NOT TO THE STAGE BOX.
             top:44% is an INLINE style resolving against .vend-stage, and
             the stage box includes everything mounted under the cabinet - so
             the arrows sat 80-91px BELOW the pair's own midline, and by a
             different amount on every fold. Written in the SAME coordinate
             system .vend-console positions itself in (cabinet-canvas fractions
             of --vend-cab), so the arrows track the machine body's midline
             exactly, at every size, with nothing to re-measure.
             !important because the value it replaces is inline.
             R19c · item 7 (orchestrator lifted the compact freeze for exactly
             these two boxes): the rule is no longer gated on the FULL tier -
             the compact folds had the same +22/+22/+25px error (1280x720,
             1366x760, 1024x600) from the same inline 44%. */
          .vend-attached .vend-arrow {
            top: calc(
              var(--vend-cab) * ${(CONSOLE_GEOM.top + CONSOLE_GEOM.h / 2).toFixed(6)} - ${ARROW_BTN_PX / 2}px
            ) !important;
          }
          /* A4 - THE GROUP IS WHAT IS CENTRED. The stage's right margin has
             always been the pair-centring device (a centred flex item with a
             right margin shifts left by half of it). On a wide fold the object
             on screen is pair + seam + plate, so the reserve grows by exactly
             the plate and its seam and the CABINET stops being dead-centre
             alone - which is the composition option-2 draws. */
          .vend-wide .vend-stage {
            margin-right: calc(
              var(--vend-cab) * ${(CONSOLE_SEAM + CONSOLE_GEOM.w).toFixed(5)} + ${CODE_PLATE_GAP + CODE_PLATE_W}px
            );
          }
          /* A4 - THE THIRD PANEL ITSELF. An absolutely placed plate in the
             stage's own coordinate space - the same space the console uses, so
             the two cannot drift - flush to the pair's top and bottom edges
             and in the console's chassis material (CARD_FACE_BG, --sk-line,
             the lip, the seat and its two fasteners are all inherited from the
             base .vend-codepanel rule; only the GEOMETRY changes here).
             The rows are DECLARED, not discovered: legend, readout, keypad,
             hint. The readout and hint only mount in READY (the same phase rule
             the band under the pair always had), and a declared row means the
             keypad does not jump when they leave at the start of a vend. */
          .vend-root.vend-wide .vend-codepanel {
            position: absolute;
            z-index: 7;
            box-sizing: border-box;
            margin-top: 0;
            left: calc(
              (100% - var(--vend-cab)) / 2 +
              var(--vend-cab) * ${(CONSOLE_LEFT + CONSOLE_GEOM.w).toFixed(5)} + ${CODE_PLATE_GAP}px
            );
            top: calc(var(--vend-cab) * ${CONSOLE_GEOM.top.toFixed(5)});
            width: ${CODE_PLATE_W}px;
            /* R19b: CONTENT-height, hung from the console's top fastener line
               — not stretched to the pair's floor (633-788px of blank cream).
               The rows stay declared, so the plate's bottom does not move
               between READY and a vend. */
            height: auto;
            padding: 11px 10px 11px;
            display: grid;
            /* (correction) ONE TIGHT GROUP, TOP-ANCHORED: legend, readout,
               keypad, hint — rows still DECLARED so the keypad holds its place
               when the readout and hint unmount at the start of a vend, but no
               1fr row: the first pass parked the keypad on the plate's optical
               centre and the hint on its floor, which left ~300px of empty
               cream between them at 1920x1080. The plate itself stays flush to
               the pair's top and bottom edges; its content does not. */
            /* R19c · item 2: the readout row and the hint are MOUNTED in every
               phase on the plate (idle readout, dead keys), so the rows are
               content-sized - no declared height for a row that could be
               empty (autisk: 64px hole + 79px dead cream in SETTLED). */
            grid-template-rows: auto ${KEYPAD_KEY_PX}px auto auto;
            align-content: start;
            row-gap: 10px;
          }
          .vend-wide .vend-codepanel > .vend-codepanel-label {
            grid-row: 1;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            /* R19c · item 4: the line box scales with the face it holds
               (15.6px type in a 15px box at 2560 - autisk). */
            line-height: calc(15px * var(--vend-ts, 1));
          }
          .vend-wide .vend-codepanel > .vend-codebar { grid-row: 2; }
          /* The keypad sits on the plate's optical centre and the two rows are
             AUTHORED: the separator that used to be 10px of air between D and 1
             becomes a full-width break, so shelves are one row and columns are
             the other. Every key keeps its own 44px box (no stretch), so the
             two rows read as one keypad rather than as two different controls. */
          .vend-wide .vend-codepanel > .vend-keypad {
            grid-row: 3;
            align-self: start;
            justify-content: center;
          }
          .vend-wide .vend-keypad .vend-keypad-gap { flex: 0 0 100%; height: 0; }
          .vend-wide .vend-keypad .vend-key-row,
          .vend-wide .vend-keypad .vend-key-col { flex: 0 0 ${KEYPAD_KEY_PX}px; }
          .vend-wide .vend-codepanel > .vend-codehint {
            grid-row: 4;
            align-self: start;
            margin: 0;
            /* R19c · item 4: two AUTHORED nowrap halves (the .vend-nb idiom,
               separator in textContent, out of the paint) instead of a free
               wrap that landed "·" alone on a third line at 1366x768. The
               longer half is 33 glyphs; at 12px Geist Mono that is 237.6px of
               the plate's 244 - so the hint keeps its 12px and drops its
               0.02em tracking here (245.5px with it). It is the machine's soft
               instruction, not a legend; the census floor is 11. */
            display: flex;
            flex-direction: column;
            align-items: center;
            font-size: 12px;
            line-height: 15px;
            letter-spacing: 0;
          }
          /* ── R20 · TASK B · THE TALL PLATE (?plate=tall) ──────────────────
             Tim: "show me option for taller plate". The third plate runs to
             the pair's BOTTOM edge like the console does (height = the console's
             own --vend-cab fraction, so the two bottoms cannot drift), its
             content stays one top-anchored group, and the lower area is a
             fifth, 1fr grid row: the LAST VENDS ledger - a recessed LED well in
             the totals wells' exact material (dark face, --sk-line rim, the
             r18 1px bezel), skin-constant by law (SPEC-INKHW D2). The console
             foot's own history readout is not built in this mode, so the
             session's vends are stated once. Two fasteners at the plate's
             bottom corners, in the padding, mirroring the top pair. */
          .vend-root.vend-wide.vend-plate-tall .vend-codepanel {
            height: calc(var(--vend-cab) * ${CONSOLE_GEOM.h.toFixed(5)});
            grid-template-rows: auto ${KEYPAD_KEY_PX}px auto auto minmax(0, 1fr);
            padding-bottom: ${PLATE_TALL_FOOT_PAD_PX}px;
          }
          .vend-plate-tall .vend-codepanel > .vend-screw.is-bl { top: auto; bottom: 6px; left: 6px; }
          .vend-plate-tall .vend-codepanel > .vend-screw.is-br { top: auto; bottom: 6px; right: 6px; }
          .vend-plate-ledger {
            grid-row: 5;
            min-height: 0;
            display: flex;
            flex-direction: column;
            gap: 6px;
            margin-top: 2px;
          }
          .vend-plate-ledger-label {
            font-family: "Geist Mono", ui-monospace, monospace;
            font-size: calc(12px * var(--vend-ts, 1));
            line-height: calc(15px * var(--vend-ts, 1));
            font-weight: 600;
            letter-spacing: 0.12em;
            color: var(--sk-ink);
            text-align: center;
          }
          .vend-plate-ledger-well {
            flex: 1 1 0;
            min-height: 0;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
            padding: 8px 10px 0;
            border: 1.5px solid var(--sk-line);
            border-radius: 7px;
            background: linear-gradient(180deg, #090b0e 0%, ${T.well} 100%);
            box-shadow:
              inset 0 2px 5px rgba(0,0,0,0.8),
              inset 0 -1px 0 rgba(255,255,255,0.05),
              inset 0 0 0 1px var(--sk-well-rim),
              0 1px 0 rgba(255,255,255,0.55),
              0 0 0 1px var(--sk-cap-edge);
          }
          /* The cut edge: overflow hidden under the receipt's own 32px fade,
             a bottom pad longer than the fade so a row that DOES fit is fully
             opaque. No scrollbar - the ledger is a readout, not a scroller. */
          .vend-plate-ledger-list {
            flex: 1 1 0;
            min-height: 0;
            overflow: hidden;
            padding-bottom: ${RECEIPT_FADE_PX + 6}px;
            -webkit-mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${RECEIPT_FADE_PX}px), rgba(0,0,0,0) 100%);
            mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${RECEIPT_FADE_PX}px), rgba(0,0,0,0) 100%);
          }
          .vend-plate-ledger-row,
          .vend-plate-ledger-empty {
            display: flex;
            flex-wrap: wrap;
            column-gap: 10px;
            font-family: "Geist Mono", ui-monospace, monospace;
            font-size: calc(12px * var(--vend-ts, 1));
            line-height: calc(15px * var(--vend-ts, 1));
            font-weight: 700;
            letter-spacing: 0;
            color: ${T.dim};
            padding: 4px 0;
            border-bottom: 1px solid rgba(255,255,255,0.06);
          }
          .vend-plate-ledger-row > .vend-nb:last-child { margin-left: auto; }
          .vend-plate-ledger-row.is-won { color: ${T.amber}; text-shadow: 0 0 6px ${T.amberGlow}; }
          .vend-plate-ledger-row.is-gold { color: ${T.gold}; text-shadow: 0 0 6px ${T.amberGlow}; }
          .vend-plate-ledger-empty { border-bottom: 0; letter-spacing: 0.06em; justify-content: center; }
          /* R19c · item 3: no wide override for ▶ any more. The base
             .vend-attached .vend-arrow-next rule seats it PAIR_ARROW_GAP_PX
             off the console - the mirror of ◀ off the cabinet - and the plate
             stands beyond it (CODE_PLATE_GAP holds the arrow + its air). */
          /* C1 - AN EMPTY BAND DOES NOT KEEP A 100px BOX. With the readout and
             the hint hosted by the plate, the rail under the pair is a status
             band and nothing else, so its reserve is one chip row. Constant
             across every phase - the cabinet's size is derived from it, and a
             band that resized at the start of a vend would resize the machine.
             This is one half of the 190px A1 reclaims; the code panel's 98px
             is the other. */
          .vend-wide .vend-rail { height: ${RAIL_WIDE_H}px !important; }
          /* A4 - THE NARROW-FOLD FALLBACK. No room for a third plate, so the
             two plates stay under the pair - but they SPAN IT. They used to be
             the stage box (cabinet + 40) painted 80px inboard of the pair's
             edges on each side, i.e. aligned to nothing on screen. Left edge =
             the cabinet body's painted left edge, width = the pair's painted
             width: one grid, and the keypad finally gets the inner width to
             paint all five column keys on a 1366x768 laptop (Tim call h).
             The PAIR_MID_SHIFT paint shift goes with the old geometry - these
             boxes are now written against the pair directly, so shifting them
             onto it a second time would double-count it. */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) {
            .vend-attached .vend-rail,
            .vend-attached:not(.vend-wide) .vend-codepanel {
              box-sizing: border-box;
              left: 0;
              width: calc(var(--vend-cab) * ${PAIR_W_RATIO.toFixed(6)});
              margin-left: calc(
                (100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${MACHINE_BODY.left.toFixed(6)}
              );
              margin-right: 0;
            }
          }
          /* B5 - ONE INSET, NOT TWO. The code bar was seated 11px inside its
             band (10 of padding + a 1px border) and the keypad 12px inside its
             plate (10 + a 2px ink line), so two stacked plates disagreed about
             their own left edge by a pixel. One const, read by both. */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) {
            .vend-attached .vend-rail {
              padding-left: ${PLATE_INSET_PX - 1}px !important;
              padding-right: ${PLATE_INSET_PX - 1}px !important;
            }
          }
          /* C5 + C6 - ONE KEY ATOM, ONE WELL. The CLEAR key was a 64x44 box
             carrying 12px type beside 44px keys carrying 14px, and the ENTER
             CODE well was a 29px readout floating inside a 44px bar. The well
             takes the bar's full height (it is the READOUT of the row it is
             in, not a label sitting on it) and every key face on the machine
             is one size - see KEY_FACE_PX. */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) {
            .vend-codebar .vend-led {
              align-self: stretch;
              display: flex;
              align-items: center;
            }
            /* B6 · ONE KEY FACE. 14px on the keypad, 12 on CLEAR, 16 on the
               help key and 11 on the machine keys were four sizes on one 44px
               atom. Stated on the FULL landscape tier only: portrait mounts
               CLEAR from this same atom and portrait is frozen this round. */
            .vend-attached .vend-key,
            .vend-attached .vend-key-clear { font-size: ${KEY_FACE_PX}px; }
          }
          /* B1 - THE CONSOLE'S CONTENT IS SIX GROUPS, AND ONLY THE AIR BETWEEN
             THEM GROWS. Measured on the r17 dist: 136px of empty cream under
             the compliance line at 1920x1080 (content top-anchored). The first
             r19 pass answered with space-between over all 13 children, which
             put 60-100px between a label and the well it labels — a stretched
             list, not a plate. Now (see ConsoleGroup in the JSX): the stack is
             six groups with a fixed CONSOLE_GROUP_GAP_PX inside each, and the
             SPACERS between them (.vend-console-air) are the only flexible
             boxes — capped at CONSOLE_AIR_MAX_PX so two groups never drift
             further apart than one key height. Past that cap the two EDGE
             spacers (uncapped, equal grow) take the rest, so the surplus lands
             as symmetric top/bottom padding and the foot group stays ANCHORED
             near the bottom fasteners. Under the cap every spacer floors at the
             group gap, so the tightest FULL fold reads exactly as one 6px
             rhythm. flex-start, not center: a centred flex column clips its
             own overflow at the top, and this plate's overflow contract is
             "a control scrolls into reach". The compact tier is not built with
             groups at all, so it is byte-identical to r18. */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) {
            .vend-attached .vend-console {
              /* R19b: fixed edge air, ALL surplus between the groups up to the
                 cab-linear cap, remainder split to the edges. safe center
                 falls back to start when the stack overflows, so the scroll
                 contract holds. */
              justify-content: safe center;
              gap: 0;
              padding: ${CONSOLE_EDGE_AIR_PX}px 10px ${CONSOLE_EDGE_AIR_PX}px;
            }
            .vend-console-group {
              flex: 0 0 auto;
              min-width: 0;
              display: flex;
              flex-direction: column;
              gap: ${CONSOLE_GROUP_GAP_PX}px;
            }
            /* The foot may give up height (LAST VENDS scrolls inside it)
               rather than push the plate into a scrollbar. */
            .vend-console-group.is-foot { flex: 0 1 auto; min-height: 0; }
            .vend-console-group.is-foot .vend-console-history {
              flex: 0 1 auto;
              max-height: 96px;
            }
            .vend-console-air {
              flex: 1 1 0;
              min-height: ${CONSOLE_GROUP_GAP_PX}px;
              max-height: calc(var(--vend-cab) * ${CONSOLE_AIR_MAX_FRAC});
            }
            /* THE SUB-PLATE: PACK PRICE, PACKS and TOTAL / MAX WIN seated
               together in a recessed, screwed panel — the preview's own
               sub-panel — in the console's material family (ink line, seat
               shadow, --sk-lo face) so the three money facts read as ONE
               instrument. The two fasteners sit in the top padding, above the
               first label; the wells keep their own inset. On a NARROW FULL
               console (.is-compact, the width flag) the chrome is dropped and
               the group is bare: 19px of inset there would cost the TOTAL and
               MAX WIN wells their r16 worst-case floor. */
            .vend-console-subplate {
              position: relative;
              box-sizing: border-box;
              padding: 13px 8px 8px;
              /* 8, not the 6 of the other groups: three labelled instruments
                 in one recess need a hair more air or a label reads as the
                 caption of the well ABOVE it. */
              gap: 8px;
              border: 1.5px solid var(--sk-line);
              border-radius: 9px;
              background: linear-gradient(180deg, var(--sk-lo) 0%, var(--sk-face) 100%);
              box-shadow:
                inset 0 2px 4px var(--sk-shade),
                inset 0 -1px 0 rgba(255,255,255,0.5);
            }
            .vend-console-subplate > .vend-screw { position: absolute; }
            .vend-console-subplate > .vend-screw.is-tl { top: 4px; left: 4px; }
            .vend-console-subplate > .vend-screw.is-tr { top: 4px; right: 4px; }
            .vend-console.is-compact .vend-console-subplate {
              padding: 0;
              border: 0;
              border-radius: 0;
              background: none;
              box-shadow: none;
            }
            .vend-console.is-compact .vend-console-subplate > .vend-screw { display: none; }
          }
          /* The NON-WIDE FULL folds (1024x768, 940x800: a 126-140px console
             with no third plate) keep the r7/r8 short-fold trims — the grouped
             rhythm above is written for a plate that has surplus to spend, and
             these have none: with 6px groups the 1024x768 stack ran 25px into
             a scrollbar. Same thresholds as the trims they restate. */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) and (max-height: 880px) {
            .vend-attached:not(.vend-wide) .vend-console { padding: 8px 8px 8px; }
            .vend-attached:not(.vend-wide) .vend-console-group { gap: 3px; }
            .vend-attached:not(.vend-wide) .vend-console-air { min-height: 3px; }
          }
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) and (max-height: 800px) {
            .vend-attached:not(.vend-wide) .vend-console { padding: 6px 8px 6px; }
            .vend-attached:not(.vend-wide) .vend-console-group { gap: 1px; }
            .vend-attached:not(.vend-wide) .vend-console-air { min-height: 1px; }
          }
          /* B2 - THE BALANCE WELL SHARES THE ROW'S RIGHT STOP. The well grew
             to whatever "USDC" left it (right edge 979.58 at 1440x900) while
             every stepper value box and the CUTSCENE key stop at 966.27,
             44 + 6 short of the plate's inner edge because that is where the
             trailing key starts. The well takes exactly that width now, so the
             money readouts line up as a column and the unit sits in the key
             slot beside it. */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) {
            .vend-attached .vend-console-balrow .vend-ledwell {
              /* border-box, because the well is CONTENT-box everywhere else on
                 the machine: a content-box flex-basis lands the painted edge
                 18px past the number it was given (8 of padding and 1.5 of rim
                 on each side), which is exactly the miss this item is about. */
              box-sizing: border-box;
              flex: 0 0 calc(100% - ${ARROW_BTN_PX + 6}px);
            }
          }
          /* B3 - EQUAL COLUMNS. TOTAL and MAX WIN were sized by what each fact
             CAN say (r16), which is right when the plate is 164px wide and
             wrong when it is 246px: two unequal wells beside each other read as
             a mistake once there is room for both. Equal on the WIDE layout
             only - narrow FULL folds still cannot hold 2 x 84px of well, and
             COMPACT keeps r17's split, which measured -7.44px at 1024x600. The
             min-width keeps r16's worst case ("200000.00") as a floor rather
             than trusting the division. */
          .vend-wide .vend-console-totals > .vend-console-tot:first-child,
          .vend-wide .vend-console-totals > .vend-console-tot:last-child {
            flex: 1 1 0;
            min-width: ${totBasis(MAXWIN_MAX_CHARS, WELL_PAD_FULL)}px;
          }
          /* C4 - THE DISCLOSURE ROW JOINS THE RHYTHM. -2px turned the console's
             own 6px gap into 4 under the CTA - the one place on the plate where
             the vertical rhythm broke, and directly under its biggest control. */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) {
            .vend-console .vend-disclosure-slot-desk { margin-top: 0; }
          }
          /* R19b - TYPE SCALE ON THE FULL TIER. Every face below is written as
             its r19 size x --vend-ts (1.0 at cab 520 -> 1.3 at cab 780); line
             heights scale with them so no glyph is clipped. !important where
             the value it replaces is !important or inline (Led's size prop). */
          @media (min-height: ${CONSOLE_FULL_MIN_H}px) {
            /* Defined ONCE on the root so every plate, the rail's code bar
               and the console read the same factor - a scoped definition left
               the non-wide fold's CLEAR key at the inherited 16px (invalid
               calc -> unset), which wrapped the legend and grew the page 20px. */
            .vend-root.vend-attached { --vend-ts: clamp(1, calc(1 + (tan(atan2(var(--vend-cab), ${CAB_NATIVE_MAX}px)) - 1) * ${TYPE_SCALE_SLOPE.toFixed(4)}), ${TYPE_SCALE_MAX}); }
            .vend-attached .vend-console-key > button { font-size: calc(${TIER_KEY_FACE_PX}px * var(--vend-ts)) !important; }
            .vend-attached .vend-console-row .vend-hwkey { font-size: calc(11px * var(--vend-ts)) !important; }
            .vend-attached .vend-console-row > .vend-hwkey:last-child { font-size: calc(${KEY_FACE_PX}px * var(--vend-ts)) !important; }
            .vend-attached .vend-key,
            .vend-attached .vend-key-clear { font-size: calc(${KEY_FACE_PX}px * var(--vend-ts)); }
            .vend-attached .vend-console-brand { font-size: calc(11px * var(--vend-ts)); line-height: calc(12px * var(--vend-ts)); }
            .vend-attached .vend-console-mark { font-size: calc(clamp(14px, var(--vend-cab) * 0.048, 21px) * var(--vend-ts)); }
            .vend-attached .vend-console-ballabel { font-size: calc(12px * var(--vend-ts)); line-height: calc(13px * var(--vend-ts)); }
            .vend-attached .vend-console-balrow { font-size: calc(12px * var(--vend-ts)); }
            .vend-attached .vend-console-balrow .vend-ledwell { font-size: calc(15px * var(--vend-ts) * var(--vend-fit, 1)) !important; }
            /* THE STEPPER LABELS take half the factor (1.15 at cab 780): at the
               full 1.3 "PACKS THIS VEND · MAX 20 AT ONCE" broke onto its
               authored second line at 1920x1080 where HEAD set it on one. */
            .vend-attached .vend-console-label { font-size: calc(12px * (1 + (var(--vend-ts) - 1) * 0.5)); line-height: calc(14px * (1 + (var(--vend-ts) - 1) * 0.5)); }
            .vend-attached .vend-console-tot > span:first-child { font-size: calc(12px * var(--vend-ts)); line-height: calc(13px * var(--vend-ts)); }
            .vend-attached .vend-console-tot .vend-ledwell { font-size: calc(12px * var(--vend-ts) * var(--vend-fit, 1)) !important; }
            .vend-attached .vend-console .vend-cta { font-size: calc(clamp(11px, var(--vend-cab) * 0.0305, 16px) * var(--vend-ts)) !important; line-height: calc(${CTA_LINE_PX}px * var(--vend-ts)); }
            .vend-attached .vend-console .vend-cta .vend-ledwell { font-size: calc(14px * var(--vend-ts) * var(--vend-fit, 1)) !important; line-height: calc(${CTA_WELL_LINE_PX}px * var(--vend-ts)); }
            .vend-attached .vend-console .vend-machine-caption { font-size: calc(12px * var(--vend-ts)); line-height: calc(14px * var(--vend-ts)); }
            .vend-attached .vend-console-legal { font-size: calc(11px * var(--vend-ts)); line-height: calc(12px * var(--vend-ts)); }
            .vend-attached .vend-codepanel-label { font-size: calc(12px * var(--vend-ts)); line-height: calc(15px * var(--vend-ts)); }
            /* THE ENTER CODE ROW takes 30% of the factor (1.09 at cab 780), not
               1.3: readout + count + CLEAR share a 244px plate and the row's
               arithmetic (18 + 103.6s well, 24.5s count, 41.6s + 24 CLEAR,
               16 of gaps) leaves the full factor 40px short - the census
               caught "ENTER CODE" ellipsised at 1920 and 2560. */
            .vend-attached .vend-codepanel { --vend-ts-row: calc(1 + (var(--vend-ts) - 1) * 0.3); }
            .vend-attached .vend-codepanel .vend-led { font-size: calc(14px * var(--vend-ts-row)); line-height: calc(17px * var(--vend-ts-row)); }
            .vend-attached .vend-codepanel .vend-code-count { font-size: calc(12px * var(--vend-ts-row)); }
            /* R19c · item 5: CLEAR is a KEY FACE and takes the full factor
               like A-D / 1-5 beside it (autisk: 14.17 beside 16.9 in identical
               caps). Its side padding gives back what the face gains so the
               ENTER CODE well keeps its width (12 -> 8; the cap stays >= 44). */
            .vend-attached .vend-codepanel .vend-key-clear { font-size: calc(${KEY_FACE_PX}px * var(--vend-ts)); padding: 0 8px; }
            /* R19c · item 5: the stepper - / + are the same 44px cap as the
               key faces and were pinned at 13px beside 16.9px digits. */
            .vend-attached .vend-console-block .vend-stepper-row > button { font-size: calc(${KEY_FACE_PX}px * var(--vend-ts)) !important; }
            /* The two typed/picked money boxes carry their 15px inline (the
               shared selectStyle atom) - scaled here with the wells beside them. */
            .vend-attached .vend-console .vend-select,
            .vend-attached .vend-console .vend-priceinput { font-size: calc(15px * var(--vend-ts)) !important; }
            .vend-attached .vend-codepanel .vend-codehint { font-size: calc(12px * var(--vend-ts)); line-height: calc(15px * var(--vend-ts)); }
            /* R19c · item 4: on the PLATE the hint is two authored nowrap
               halves at 12px (see the .vend-wide .vend-codehint rule) - the
               scaled size cannot hold the 33-glyph half in 244px. */
            .vend-attached.vend-wide .vend-codepanel .vend-codehint { font-size: 12px; line-height: 15px; }
          }
          /* R19c · item 1 · THE RECEIPT IS THE CABINET'S CARD. Positioner =
             the cabinet BODY exactly (it used to stop at the console's left
             edge minus 10, i.e. the seam's width past the body: 8.66px of
             off-centre at 1920). Card top on r17's line (281.5/520 of the
             canvas under its top), the card itself r17's design scaled by
             --vend-cs about its top-centre: width, type, chips, COLLECT and
             the card->plateau air all keep r17's proportion to the cabinet.
             transform, not zoom: the chip balancer mixes clientWidth with
             Range rects, which zoom would put in two coordinate spaces. */
          .vend-root.vend-wide .vend-settled-pos {
            box-sizing: border-box;
            /* Seated from the BOTTOM: the card's floor sits r17's 125/520 of
               the cabinet above the plateau on EVERY wide fold, and the card
               grows upward from there. (Top-seated, a fold whose cabinet is
               under the native 520 - 1366x768 at 391 - put the unscalable
               307px card 1px INTO the plateau.) The positioner ends
               max(panel-h, legal-h) above the stage's floor; what is left of
               the below-canvas band plus the canvas' own foot is the padding. */
            align-items: flex-end !important;
            padding-bottom: calc(
              ${STAGE_BELOW_CANVAS_PX}px - max(var(--vend-panel-h, 0px), var(--vend-legal-h, 0px)) +
              var(--vend-cab) * ${(760 / 520 - SETTLED_CARD_BOTTOM_FRAC).toFixed(6)}
            );
            right: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${(1 - CONSOLE_GEOM.bodyRight).toFixed(6)}) !important;
          }
          .vend-root.vend-wide .vend-settled-pos > .vend-receipt {
            /* border-box, so the width IS the painted card and the max-height
               IS the box that has to fit: content-box let a 20-pack card at
               1366x768 stand its 23px of padding + rim 7px above the cabinet. */
            box-sizing: border-box;
            width: min(${SETTLED_CARD_W_PX}px, calc(var(--vend-cab) * ${(SETTLED_CARD_BODY_SHARE * MACHINE_BODY.width).toFixed(6)})) !important;
            max-height: calc(100% - 16px) !important;
            transform: scale(var(--vend-cs, 1)) !important;
            transform-origin: bottom center;
          }
          /* == END R19 ==================================================== */
          /* \u2500\u2500 R3 \u00b7 BLOCKER B1: the desktop stage is HEIGHT-DRIVEN \u2500\u2500\u2500────────
             The old note here argued the fold could not hold cabinet + rail +
             keypad and so left the stage at its native 938px. Measured on the
             preview build, that is what put the keypad OUTSIDE the fold on
             every laptop: 1440x900 overflowY 74 (keypad bottom 942 vs 900),
             1366x768 overflowY 110 (846 vs 768), 1280x800 overflowY 110 (878
             vs 800). A control the player is invited to type into cannot live
             below the fold on the three commonest desktop sizes.

             So the stage now scales to the viewport the same way portrait
             already does — the cabinet takes the height that is LEFT and
             derives its width through the 520/760 aspect. This is fit-to-
             viewport, not a redesign: VendingMachineCanvas' geometry consts
             are untouched and the machine is drawn at its own logical size.

             DESK_CHROME = 236px is MEASURED, not guessed. At each of the three
             failing folds the excess was exactly (native machine height + non-
             machine chrome) - viewport height, and solving for the chrome gave
             214.5 / 214.0 / 214.0 px; 218 took the worst of the three with ~3px
             of breath, and +18 more buys the rail's reserved vend height (see
             the .vend-rail rule below), which also hosts the slot-code line.
             Above ~980px of viewport height the min()
             already returns the native 520, so 1920x1080 and every larger
             screen render exactly as before. */
          /* R13 · the two-column shell grid that used to be declared here is
             GONE, not moved: .vend-attached .vend-shell has been a centred
             FLEX row since r5 (the console lives inside the stage), so the
             grid template was already overridden on every viewport this block
             reaches. It only survived because the band still needed the shell
             to be a grid, and the band is retired. */
          /* !important: the turntable carries an inline max-width:520 (it owns
             the aspect box), and an inline declaration outranks any selector. */
          .vend-stage .vend-turntable,
          .vend-stage .vend-plateau-track {
            max-width: var(--vend-cab) !important;
          }
          /* ...and the CONTROL column, which is the other half of B1: at
             1920x1080 the stage already fits (938 + 36 of padding) and the
             overflow (36px) came entirely from this column, which is not
             height-aware at all above the 900px breakpoint. Capping it to the
             fold with its own scroll means the page itself never scrolls on
             any desktop, while every control stays reachable — the same
             technique LAST VENDS already uses one level down. */
          .vend-controls {
            max-height: calc(100dvh - 38px);
            overflow-y: auto;
            overscroll-behavior: contain;
            scrollbar-width: thin;
          }
          /* Same reserve as portrait's B3, for the same reason: on the two
             narrow laptop folds the rail wraps its VENDING x/y + seed line and
             grows 70 -> 88px the moment a vend starts, which put the page 14px
             over the fold mid-round (1366x768 and 1280x800, measured). It is
             now a fixed box in every phase, counted in DESK_CHROME, so the
             cabinet does not resize under the player either. */
          /* R4 · FAULT (autisk blind re-verify): 88px was 4px SHORT of its own
             ready-state content — clientHeight 86 vs scrollHeight 90 — so the
             cream rail carried a permanent scrollbar gutter (17px of it on a
             classic-scrollbar desktop) beside the slot-code line, on a band
             that has nothing to scroll. The band is now given the height it
             needs rather than a scroller: 100px -> clientHeight 98 against a
             RE-MEASURED 93px of ready content (the code key stands 44px tall
             here for its touch box, and the slot-code line wraps to 30px on
             all three laptop folds — it is 15px only at 1920, which is why
             the first cut of this fix, 94px, still left 1px over on the folds
             that matter). 5px of breath on the tightest of them, and the
             worst VEND-phase content measures 92px, so the band cannot
             overflow in either phase.
             DESK_CHROME went 236 -> 250 in the same edit (the +12 of rail plus
             2 of rounding), so the cabinet pays for it exactly as B1 intended
             and the desktop fold stays at overflow 0. Re-checked against the
             other constraint that lives on this axis: at 1366x768, the
             tightest fold, the canvas is still 354.4px, over the 337px
             SLOT_PICK_MIN_CANVAS_PX floor, so the desktop keypad stays.
             overflow-y stays auto as the 20-pack guard R3 added — with the
             band now taller than its content it can no longer FIRE in ready,
             which is what the gutter was measuring. */
          .vend-rail {
            box-sizing: border-box;
            height: 100px;
            min-height: 0 !important;
            /* R14 · B1, see the portrait rule. The FULL tier had the same
               defect autisk reported as compact-only: at 1366x768, 1280x800
               and 940x800 the band grew BOTH scrollbars during a vend
               (clientHeight 83 in a 100px box, a 17px vertical gutter over the
               room art), and a 20-pack round on 1440x900 ran 16px over. */
            overflow: hidden;
            overscroll-behavior: contain;
            align-content: center;
          }
          .vend-card { padding: 11px 15px 10px !important; }
          .vend-controls { gap: 9px !important; }
          .vend-label { margin-bottom: 7px !important; padding-bottom: 5px !important; }
          .vend-id-balance { margin-top: 8px !important; padding-top: 7px !important; }
          .vend-id-legal { margin-top: 5px !important; }
          .vend-machine-caption { margin-top: 6px !important; }
          /* Newest first is the provider's order (settle prepends); the card
             just stops growing and scrolls instead. */
          .vend-history-scroll {
            max-height: 92px;
            overflow-y: auto;
            overscroll-behavior: contain;
          }
        }
        /* SHORT DESKTOPS (a 1280x800 laptop fold). The stage sizing that used
           to live here moved UP into the plain min-width:941px block in R3
           (blocker B1): it is a min() expression that no-ops on tall screens,
           so it never needed a height query, and keeping it behind one is
           exactly why 1920x1080 was left overflowing. What remains here is
           the control column's own short-fold diet. */
        /* SHORT LAPTOP FOLDS and the console's own height budget. The
           console's height IS the cabinet body's height, and the cabinet is
           height-driven, so on a 768px or 800px fold the plate is 477-507px
           tall and the eleven-element stack has to be trimmed to fit it
           without a scrollbar. What goes is what already goes on these folds
           elsewhere in the file: the odds caption (the three keys, their lamps
           and the room glow still say which machine is armed, and the odds
           live in the help panel) and a couple of pixels of rhythm. Above
           820px of viewport the caption is back. */
        @media ${mqAttached('(max-height: 880px)')} {
          .vend-console { gap: 3px; padding: 8px 8px 8px; }
          .vend-console .vend-disclosure-slot-desk { min-height: 14px; line-height: 14px; }
          .vend-console .vend-cta { padding-top: 8px !important; padding-bottom: 8px !important; }
          .vend-console-plate { padding: 2px 6px 2px; }
          .vend-console-key { gap: 2px; }
          .vend-console-legal { line-height: 12px; }
        }
        /* R8 · N4 tracked the AUTOMAT mark off the top fasteners below 700px of
           viewport height, because at 1024x600 the console was 124.5px wide and
           the centred mark started 3.53px from the top-left screw. That rule is
           GONE, not moved: r9 gives every landscape fold under 768px the
           two-column band, so there is no attached console below 700 for it to
           correct. Deleted rather than left dead — an unreachable media query
           is a lie about which folds the file supports. The screw clearance it
           bought is now measured in the band instead. */
        /* The SECOND rhythm tier, for the 768/780 laptop folds. Measured on the
           live console, not guessed: at 1366x768 the stack was 27px over its
           plate once the caption came back, and the four declarations below buy
           28px between them (flex gap 12, block gap 4, nameplate 2, caption
           leading 2, and the padding pair). Nothing here is a STRING — the two
           strings this round moved (the caption's long word and the console
           wordmark) hang off the one 820px threshold above and nothing else.
           Rhythm is a budget; identity is a decision; they are allowed to be
           different numbers as long as only one of them is a number a player
           can read. */
        @media ${mqAttached('(max-height: 800px)')} {
          .vend-console { gap: 1px; padding: 6px 8px 6px; }
          .vend-console .vend-disclosure-slot-desk { min-height: 12px; line-height: 12px; }
          .vend-console-block { gap: 1px; }
          .vend-console-plate { padding: 1px 6px 1px; }
          .vend-console .vend-machine-caption { line-height: 13px; }
        }
        /* The 768px laptop fold, and only it. Every other trim above was
           rhythm; this one drops a WORD, so it is scoped as tightly as it can
           be. The SWOOBZ wordmark is not lost with it: the cabinet's own
           marquee paints it at every viewport, two inches to the left of this
           plate, and the help panel names the game. Measured at 1366x768 after
           the trims: console content 463px in a 473px plate, so the nameplate
           still has room to be a nameplate instead of a scrollbar. */
        /* ── R7 · FINDING 3: ONE THRESHOLD ────────────────────────────────
           Before this round the identity line and the odds line left on two
           different queries (max-height 790 for the wordmark, 820 for the
           caption), so between 791 and 820 the machine had a name and no odds
           and below 791 it had neither. Both now hang off THE SHORT-FOLD
           THRESHOLD and nothing but this rule decides it:

               landscape, and 820px or less of viewport height.

           Portrait is excluded by construction — it has the height and it is
           the one layout where the caption is the only odds surface at all.
           At the threshold the caption drops ONE WORD and the console's
           wordmark drops (the cabinet's own marquee paints SWOOBZ two inches
           to the left at every viewport, and the help panel names the game),
           so what a short fold loses is a duplicate, never a fact. */
        /* display: CONTENTS, and the reason is the tier-diff gate.
           That gate measures every element's rect across the three machines and
           requires a 0.00px delta, because the skeleton is fixed and only the
           material moves. Before this round the caption had no child element,
           so the fact that its TEXT differs per machine ("1 IN 20" vs
           "1 IN 400") was invisible to it. Wrapping two words in a span made
           that text difference measurable: as inline the span reported the
           UNION of its line boxes (158.42px on TIDE vs 72.00 elsewhere — a
           wrap artefact), and as inline-block it still reported a 3.59px x
           shift, because it sits after a centred prefix whose width is
           per-machine. Any element on that line has a per-machine x; that is
           arithmetic, not a defect.
           display:contents says the true thing instead: this is a text
           RANGE, not a box. The element generates no box at all, so the gate
           reads 0.00 on all three, the words still flow inline, they are still
           in textContent (so every probe that finds this caption by its text
           keeps finding it, which a CSS content property would have broken), and
           and display:none at the threshold still removes them. */
        /* R15 · C1. UNCONDITIONAL. The removable run used to hang off the
           820px height threshold, which is what made the caption a different
           sentence on a 900px fold than on a 768px one — and, with the
           authored break, a THREE-line caption at 1440x900 (the odds half
           measures 223.2px in a 207px plate with the words in). One caption,
           one length, every fold. The words stay in textContent (display:none
           does not remove them), so the help panel and every probe that reads
           this element still read the full sentence. */
        .vend-cap-long { display: none; }
        /* The two authored halves. Block, so the rect is the caption box on
           every machine (tier-diff 0.00); nowrap, so neither half can break on
           its own separators. */
        .vend-cap-line { display: block; white-space: nowrap; }
        .vend-flexbreak { flex: 0 0 100%; height: 0; }
        /* R14 · F9 · the badge's removable run and ITS OWN threshold. 602px:
           one pixel under the 603px fold at which --vend-cab reaches the 311px
           the long form needs. Derived from the cell arithmetic in the JSX,
           never typed from a screenshot. */
        .vend-badge-long { display: contents; }
        @media (orientation: landscape) and (max-height: 602px) {
          .vend-badge-long { display: none; }
        }
        @media (orientation: landscape) and (max-height: 820px) {
          /* .vend-cap-long left this query in R15 (it is hidden everywhere
             now); the wordmark's own short-fold threshold stays. */
          .vend-console-brand { display: none; }
        }
        @media ${mqAttached('(max-height: 900px)')} {
          /* The control column gives back its decorative pixels so the
             WHOLE history card clears the fold, not just its first row: the
             tagline (already dropped in compact landscape for the same
             reason), one pixel of gap per card, and half the history window
             (which keeps its own scroll for the rest). Measured at 1280x800:
             card 634.5 -> 720.5, inside the 792 fold. */
          .vend-id-sub { display: none !important; }
          .vend-controls { gap: 8px !important; }
          .vend-history-scroll { max-height: 46px; }
        }
        /* ── R13 · THE COMPACT CONSOLE TIER ─────────────────────────────────
           Under CONSOLE_FULL_MIN_H the console keeps its box and its skin and
           changes its CONTENT: the identity plate, the three machine keys, the
           odds caption, the CUTSCENE key and the compliance line move out to a
           slim top strip (the portrait idiom, reused rather than reinvented),
           and what stays is the round itself — BALANCE, PACK PRICE, PACKS,
           TOTAL/MAX WIN and the VEND key with the help key beside it.

           The CHROME is the other half of the tier. FULL spends 250px outside
           the cabinet (root padding + the 100px pack rail + the slot-code
           panel and its keypad); COMPACT does not offer hand-picking, so the
           panel and keypad do not mount and the rail is a slim strip, which is
           what pays for the top strip. The cabinet is CAPPED at the size FULL
           has at its own threshold, so the pair's SIZE is continuous across
           the switch and only the CONTENT steps — without the cap a 767px fold
           would get a bigger machine than a 768px one, which is the
           non-monotonicity autisk rejected in r10. Swept 1px at a time by
           _orch-r13-parity.mjs. */
        @media ${MQ_CONSOLE_COMPACT} {
          .vend-root {
            padding-top: 8px !important;
            padding-bottom: 8px !important;
            --vend-cab: min(
              ${CAB_TIER_CAP.toFixed(3)}px,
              calc((100dvh - ${CHROME_COMPACT_PX}px) * ${CAB_ASPECT.toFixed(6)}),
              calc((100vw - ${PAIR_CHROME_W}px) / ${PAIR_W_RATIO.toFixed(6)})
            );
          }
          /* The top strip is a FULL-WIDTH first line of the centred pair row,
             not a column beside it: the shell is a flex row in the attached
             layout, so the strip claims the whole line and the pair centres on
             the next one. */
          /* R14 · F6. align-content, and it is load-bearing. A wrapped flex
             container defaults to align-content:stretch, so the shell was
             DISTRIBUTING its spare cross-space over its lines — and the
             explicit line-break element added a third (zero-height) line for it
             to distribute into, which pushed the stage 40px down and put the
             cabinet's bottom 14px past the fold on 1024x600 (docY 14, measured;
             the r13 build was 0). Centring the line BLOCK (rather than stretching the lines apart) makes the
             layout's height exactly its content's height, which is the only
             form CHROME_COMPACT_PX can be calibrated against.
             row-gap is the other half, and it was the bigger one: .vend-shell
             declares gap:24px for its ORIGINAL two-column grid, and a gap
             set on a grid keeps applying when the same element is switched to
             a wrapped flex row — so every flex LINE cost 24px that no chrome
             constant knew about. The explicit break element made that two
             lines instead of one and the second 24px was what pushed the
             cabinet off the 600px fold. The strip carries its own 6px skirt,
             so the gap is not replaced, it is removed. */
          .vend-attached .vend-shell { flex-wrap: wrap; align-content: center; row-gap: 0; }
          /* ── R15 · N2 · THE COIN SLOT IS FULL-TIER HARDWARE ───────────────
             Arithmetic, at the tier that cannot carry it. The compact console
             is 139px of inner plate; the BALANCE row spends 31.7 of that on the
             USDC unit and 5 on its gap, so the well is 102.1px, and the readout
             at its widest is 80.4px of digits + 16 of padding + 3 of border =
             99.4. There is no room for a 15px slot and its 8px of air: with
             them the content measured 122.4px in a 102.1px well, i.e. the slot
             painted 1.33px OUTSIDE its own plate and 3.67px from the word USDC
             — under the same 4px floor this fix exists to hold. The detail
             leaves on the tier that cannot seat it (as the nameplate, the three
             keys, the caption and the legal line already do) and stays on FULL
             and on the portrait strip, where it is measured at 8px of air on
             both sides. The well keeps its 8px padding, so BALANCE is still
             spaced exactly like TOTAL and MAX WIN. */
          .vend-console .vend-coinslot { display: none; }
          /* ── R16 · item 3 · THE TIGHTEST PLATE IN THE GAME ────────────────
             139px of inner console at 1024x600, and the two readouts have to
             hold 6 and 9 monospace digits at 12px inside their rims. With the
             4px gap that is 135px to spend and the worst case needs
             ${totBasis(TOTAL_MAX_CHARS, WELL_PAD_COMPACT)} +
             ${totBasis(MAXWIN_MAX_CHARS, WELL_PAD_COMPACT)}px of column, so
             the WELL's padding gives way here — the last lever before the
             type, which the spec floors at 12px, or the label, which is what
             tells a first-time player what the number IS. The rim is
             untouched: it is the thing that makes the readout read as inset
             (F7), and it is what "digits inside the rim" is measured against. */
          .vend-console .vend-console-tot .vend-ledwell {
            padding: 2px ${WELL_PAD_COMPACT}px;
          }
          .vend-console .vend-console-totals > .vend-console-tot:first-child {
            flex: 1 1 ${totBasis(TOTAL_MAX_CHARS, WELL_PAD_COMPACT)}px;
          }
          .vend-console .vend-console-totals > .vend-console-tot:last-child {
            flex: 1 1 ${totBasis(MAXWIN_MAX_CHARS, WELL_PAD_COMPACT)}px;
          }
          .vend-topstrip-land::after {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: inherit;
            z-index: 3;
            pointer-events: none;
            background: rgba(${REVEAL_SCRIM_RGB}, var(--vend-reveal-dim, 0));
          }
          /* ── R14 · F6 · THE STRIP BELONGS TO THE MACHINE ─────────────────
             Both autisk and jesse read it as a browser toolbar, and the r13
             build gave them every reason to: a cream bar spanning the whole
             1008px viewport, floating on a drop shadow, over a pair that is
             425px wide. Two things made it read that way and both are gone —
             the WIDTH (it is the pair's width now, centred on the pair, so it
             is the cabinet's own header rail rather than a band across the
             room) and the SHADOW (a plate bolted to a chassis does not cast a
             viewport-wide shadow onto the wall; it gets the skirt-and-seat
             shadow every other plate on this machine has).
             The FORM is the portrait band's, not a second idiom: the same
             grid, the same corner fasteners painted into the background, the
             same ink line, the same 0 0 12px 12px radius hanging off the top
             edge. The only reason r13 overrode it to a flex row was to fit a
             compliance line that has since moved to the rail (F9).

             WHY THE LEGAL LINE HAD TO LEAVE. Arithmetic, at the tightest fold.
             Pair width at 1024x600 is 425px. The strip's content measured
             AUTOMAT 85 + badge 120 + legal 340 + CUTSCENE 110 + help 44 + gaps
             = ~720px. There is no type size at or above the 11px floor that
             puts 720px of content into 425px, so something had to go, and the
             one item with another home under the machine is the compliance
             line — which is now the READY/SETTLED content of the status band,
             i.e. still on screen, still in every phase, 11px, and no longer
             competing with the machine's name for the same row. */
          .vend-topstrip-land {
            flex: 0 0 100%;
            max-width: calc(var(--vend-cab) * ${PAIR_W_RATIO.toFixed(6)});
            /* R16 · item 11. The rail's own box sat 6px above the cabinet BOX,
               and the cabinet's painted chassis starts about 10px inside that
               box (the canvas' own top margin), so the seam a player actually
               sees was ~16px of room between two pieces of the same machine —
               against the 10px seam where the console is bolted to the
               cabinet's flank. The box gap goes to 0, which puts the painted
               gap on the same order as the seam it has to match. The strip's
               own skirt (the 2px ink line + the seat shadow) is what keeps the
               two plates from touching. */
            margin: -8px auto 0;
            min-height: 44px;
            padding: 0 10px 2px;
            border-radius: 0 0 12px 12px;
            border-top: none;
            box-shadow:
              inset 0 -2px 0 rgba(255,255,255,0.55),
              inset 0 2px 3px var(--sk-shade),
              0 2px 0 var(--sk-deep);
          }
          .vend-topstrip-land .vend-topstrip-mark { font-size: 14px; }
          .vend-topstrip-land .vend-tierbadge {
            grid-column: 1;
            grid-row: 2;
            /* 0.06em put HARD's long form at 283px against a 284px cell. A
               1px margin is not a margin; 0.02em leaves 18. */
            letter-spacing: 0.02em;
          }
          .vend-topstrip-land .vend-topstrip-cut { grid-column: 3; grid-row: 1 / span 2; display: flex; }
          .vend-topstrip-land > .vend-hwkey { grid-column: 4; grid-row: 1 / span 2; }
          .vend-topstrip-land .vend-topstrip-cut > button {
            font-size: 12px !important;
            padding: 0 10px !important;
          }
          /* THE COMPLIANCE LINE'S NEW HOME. The band under the machine already
             is the machine's status surface (it carries the vend count and the
             seed commitment); in READY and SETTLED it was empty on this tier,
             so the line costs the layout exactly nothing and gains a full row
             to itself instead of an ellipsis. */
          .vend-rail .vend-raillegal {
            flex: 0 0 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            font-family: "Geist Mono", ui-monospace, monospace;
            font-size: 11px;
            line-height: 13px;
            letter-spacing: 0.03em;
            color: #b7c1d0;
            text-align: center;
          }
          /* The rail is a strip here, not a 100px band: it is the only other
             thing in the chrome budget and the pack chips are 28px tall.
             R14 · B1: and it is a BAND, not a scroller — overflow:hidden, two
             declared rows, and every row's height a constant. The arithmetic
             it has to hold, at the 4px padding it already had: 40px of inner,
             a 17px chip row, the rail's own 8px gap and a 13px status line =
             38px, so the box has 2px of slack in the worst phase instead of
             29px of overflow. Nothing here buys its fit from CHROME_COMPACT_PX
             — moving that constant would move the cabinet size AND the rotate
             threshold, and a scrollbar is not worth re-deriving the tier for. */
          .vend-rail {
            height: 42px !important;
            min-height: 0 !important;
            padding: 3px 8px !important;
            gap: 3px !important;
            overflow: hidden !important;
          }
          /* The compact chip is the same object with its second line folded
             away: the multiplier has a home on the receipt and the chip's job
             in a 17px row is to say A PACK LANDED, in its own colour. */
          .vend-chipstrip { gap: 6px; }
          .vend-chipstrip .vend-chip {
            font-size: 11px !important;
            line-height: 13px !important;
            padding: 0 6px !important;
            min-width: 46px !important;
            border-radius: 7px !important;
          }
          .vend-chipstrip .vend-chip-mult { display: none; }
          /* ONE status line. The seed hash is the only elastic run on it, so
             it is the only thing that may ellipsis; both label groups either
             side of it are nowrap, so a break can never land on a "·", and the
             tail ("REVEALED ON THE RECEIPT") leaves rather than truncates —
             the receipt says it again, in full, where it matters. */
          .vend-railstatus {
            display: flex;
            flex-wrap: nowrap;
            align-items: baseline;
            justify-content: center;
            font-size: 11px;
            line-height: 13px;
          }
          .vend-railstatus .vend-seedline {
            display: inline;
            min-width: 0;
            margin-top: 0;
            /* The two facts on this row are separated by SPACE, not by a
               glyph: the count and the seed commitment are stacked on two
               lines at the FULL tier, so there is no separator in the string
               to inherit, and inventing one here would put a new literal on
               the machine for one tier only. 14px is the same "separator as
               spacing" the settled summary uses. */
            margin-left: 14px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
          .vend-railstatus .vend-seedtail { display: none; }
          /* The console's own rhythm. The compact stack is shorter than the
             plate it is drawn on, so it SPREADS instead of stacking at the top
             and leaving a bare cream field under the VEND key: the panel reads
             as laid out rather than as a full one with its bottom half torn
             off. Deterministic — every child here has a fixed height, so the
             skeleton is still pixel-fixed within the tier. */
          .vend-console {
            justify-content: space-between;
            gap: 3px !important;
            padding: 6px 9px 6px !important;
          }
          /* RHYTHM, budgeted. The two-row stepper and the two-line VEND key
             each buy a hard guarantee (a 44px value box, an unclipped primary
             label) and each cost height; this is where that height comes from
             — leading and gaps, never a control's size and never a string. */
          .vend-console .vend-console-label { font-size: 11px; line-height: 12px; }
          .vend-console .vend-console-bal { gap: 1px; }
          .vend-console .vend-console-block { gap: 2px; }
          .vend-console .vend-console-tot > span:first-child { line-height: 12px; }
          /* THE TWO-ROW STEPPER. The value takes the plate's full inner width
             on its own row at its own 44px height, the two keys share the row
             under it. Nothing gets smaller — r5's rejection of a two-row form
             was a rejection of a 30px value box, not of the arrangement — and
             the console's width floor drops from 44 + 6 + value + 6 + 44 to
             44 + 6 + 44, which is what keeps a 1024x600 laptop attached. */
          .vend-console .vend-console-block .vend-stepper-row {
            flex-wrap: wrap;
            gap: 4px !important;
          }
          .vend-console .vend-console-block .vend-stepper-row > select,
          .vend-console .vend-console-block .vend-stepper-row > input {
            /* !important on the flex pair: the select carries an inline
               'flex: 1 1 0%' (it is the shared stepper atom), and an inline
               declaration outranks any selector — the same trap the turntable's
               inline max-width set in r3. */
            order: -1;
            flex: 0 0 100% !important;
            width: 100% !important;
            height: 44px !important;
            min-height: 44px !important;
            min-width: 0 !important;
            font-size: 14px !important;
            text-align: center;
            text-align-last: center;
          }
          .vend-console .vend-console-block .vend-stepper-row > button {
            flex: 1 1 0;
            min-width: 44px;
          }
          /* THE VEND KEY TAKES THE WHOLE PLATE, AND IT IS TWO LINES.
             The spec's compact stack ends "VEND · ?" on one row. It was built
             that way and MEASURED: at the smallest console the rotate gate
             still allows, the plate's inner width is 143px, a 44px help key
             and its gap take 50 of them, and the CTA's own label
             ("VEND 3 PACKS · ") needs 118px at 12px type — so the primary
             action was clipped to "3 PACKS · 3" on 1024x600 AND 1366x760. Two
             things could give: the 44px floor (not allowed) or the row. So the
             help key moves up to the top strip beside CUTSCENE — the same
             strip that already took the identity, the badge and the compliance
             line — and VEND gets the full plate, with its label over its
             amount. The button's rendered TEXT is unchanged, so every gate
             that asserts the literal "VEND n PACKS · 0.00" still passes.
             Reported as a deviation from SPEC-INKHW E2, not hidden. */
          .vend-console .vend-cta {
            flex-direction: column;
            gap: 1px !important;
            /* R14 · B2 + F1. 13px/0.06em put "VEND 20 PACKS · " at 172px
               natural in a 137px key on 1024x600 (and 163px at three packs),
               so the label wrapped and left the separator hanging alone on
               line one; the vending label ("SKIP · SHOW ALL PACKS", 180.2px)
               had no wrap to fall back on inside an overflow:hidden button and
               was rendered as "CP · SHOW ALL PAC". 12px is the smallest step
               that clears both with the tracking eased to 0.02em, and it is
               still a full pixel over the 11px floor. Measured per fold in
               _orch-r14-C-cta.mjs, in READY and in VENDING. */
            font-size: 12px !important;
            letter-spacing: 0.02em !important;
            padding: 6px 4px !important;
          }
          /* The label is a COLUMN here, so "SKIP" and "SHOW ALL PACKS" are two
             lines by construction rather than by whatever the box has left,
             and the separator between them is taken out of the paint without
             being taken out of textContent (the gates read that literal). */
          .vend-console .vend-cta .vend-cta-label {
            display: flex;
            flex-direction: column;
            align-items: center;
            line-height: 14px;
          }
          .vend-console .vend-cta .vend-cta-sep {
            position: absolute;
            width: 1px;
            height: 1px;
            margin: -1px;
            padding: 0;
            border: 0;
            overflow: hidden;
            clip-path: inset(50%);
            white-space: nowrap;
          }
          .vend-console .vend-cta .vend-ledwell { font-size: calc(14px * var(--vend-fit, 1)) !important; }
          /* The corner fasteners are at 6px and the plate's padding is 9px, so
             the top-left screw crossed the BALANCE legend ("(o)ALANCE" in the
             first frame). The label is inset off the screws; the well below it
             keeps the full width, because that is where the money is. */
          .vend-console .vend-console-ballabel { padding: 0 12px; }
          .vend-console .vend-disclosure-slot-desk {
            min-height: 14px;
            line-height: 14px;
            padding: 0 12px;
          }
        }
        /* ── R13 · THE ROTATE GATE (SPEC-INKHW E3) ──────────────────────────
           Under ROTATE_MIN_H the pair cannot be drawn attached at the 44px
           floor at all — the console's own stepper row needs
           ${CONSOLE_MIN_INNER_W}px of inner width and the pair's proportions
           put that at a cabinet of ${CAB_COMPACT_MIN.toFixed(1)}px, which this
           fold's height cannot buy. Tim's ruling leaves exactly one fallback
           and it is not loose cards: ask for portrait. The gate is a full
           surface, not a toast — the game underneath is not rendered, so there
           is no half-legible machine behind it for a player to try to press.
           mobile-portrait-ui: one message, the device's own idiom (a rotating
           phone glyph), nothing to dismiss, and it disappears by itself the
           moment the orientation changes, because the media query is the only
           thing holding it. */
        /* The gate's own rules live with the gate's own JSX (it does not render
           .vend-root, so a rule in THIS sheet would never reach it). */
        /* ── R14 · THE PACK RAIL IS A STATUS BAND ────────────────────────
           It stopped being a scroller. A fixed-height box with overflow:auto
           is a scrollbar waiting for content, and it got it: 29px over on
           every COMPACT fold at three packs and 16px over on FULL once a
           20-pack round passed its eighth chip, both painting a 17px native
           gutter over the room art (headed; headless paints none, r12 law).
           Two structural answers, one per axis.
           HORIZONTAL — the chips are a CONVEYOR: one nowrap row, right
           aligned, masked at its left edge. The newest chip is always whole,
           older ones slide under the fade, and nothing wraps, so the row's
           height is a constant instead of a function of packCount.
           VERTICAL — the band declares its rows: chips, then status. FULL has
           room for the fairness claim on its own line; COMPACT does not, so
           there the status is one line and the seed HASH is the one elastic
           thing on it. */
        .vend-chipstrip {
          flex: 0 0 100%;
          display: flex;
          flex-wrap: nowrap;
          justify-content: flex-end;
          align-items: center;
          gap: 8px;
          min-width: 0;
          overflow: hidden;
          /* R17 nit. The right edge is where the NEWEST chip lands, so it is a
             hard edge by design - but the band's own rounded corner cut up to
             1.5px off it. A 6px fade is short enough that the chip that just
             arrived is still read as whole and long enough that its border does
             not end on a corner radius. */
          -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 ${CHIPSTRIP_FADE_PX}px, #000 calc(100% - ${CHIPSTRIP_FADE_R_PX}px), transparent 100%);
          mask-image: linear-gradient(90deg, transparent 0, #000 ${CHIPSTRIP_FADE_PX}px, #000 calc(100% - ${CHIPSTRIP_FADE_R_PX}px), transparent 100%);
        }
        .vend-railstatus {
          flex: 0 0 100%;
          min-width: 0;
          font-family: ${T.mono};
          font-size: 12px;
          line-height: 14px;
          /* R14: the band's legend, at the ink the dark disclosure plaque
             already uses — 9:1 on the band's own field, measured on the
             element crop, not derived from a computed backgroundColor that a
             translucent plate makes a lie. */
          color: #b7c1d0;
          text-align: center;
        }
        /* ── R16 · item 2 · THE SEED SENTENCE ENDS WHERE IT MEANS TO ──────
           Every run on this line is nowrap and there is no whitespace text
           node between the three spans, so the line had NO break opportunity
           at all: at 1366x768 it ran 27px past a rail that clips, and the
           claim read "... REVEALED ON THE REC". r14 solved this on the COMPACT
           tier by dropping the tail and letting the hash ellipsis; the rule
           was never given to the tier that actually overflowed, because the
           r14 gate measured FULL at three packs on one fold.
           It is a flex row now, at every width, and the two runs that MAY give
           way say so with their shrink factors: the HASH first (it is a
           prefix of a value the receipt reveals in full, so a shorter prefix
           costs the reader nothing), and only if that is not enough does the
           tail phrase ellipsis — deliberately, with a mark, never mid-glyph.
           The label group in front never shrinks: "SEED COMMITTED" is the
           claim itself. Measured, not scoped to a breakpoint, so portrait —
           which overflowed by 155px at 360x740 and had never been looked at —
           is covered by the same three declarations. */
        .vend-seedline {
          display: flex;
          justify-content: center;
          align-items: baseline;
          min-width: 0;
          font-size: 11px;
          line-height: 13px;
          margin-top: 3px;
          letter-spacing: 0.02em;
        }
        /* The one lever F2 needs everywhere: a label group that owns its own
           separator and can never be broken across it. */
        .vend-nb { white-space: nowrap; }
        /* R17 nit. The authored strings carry their own spaces around the
           separator ("SEED COMMITTED · " and " · REVEALED ON THE RECEIPT"), but
           a space at the START or END of a flex item collapses to nothing - so
           the line painted "SEED COMMITTED ·1aee…" on the left and had no air
           on the right either. white-space:pre preserves exactly the spaces in
           the string (nothing is added, textContent is untouched) and keeps the
           run unbreakable, which is what .vend-nb was for. */
        .vend-seedline > .vend-nb:first-child { flex: 0 0 auto; white-space: pre; }
        .vend-seedline > .vend-seedtail { white-space: pre; }
        .vend-seedhash {
          white-space: nowrap;
          /* The hash gives way FIRST and gives way HARD. Flex distributes
             shrink by factor x base size, so the first cut of this rule (a
             factor of 4 against a 110px hash and a 177px tail) let the tail
             absorb 29% of the deficit and the sentence painted "REVEALED ON
             THE RECEI…" at 1366x768 - a deliberate end, but the wrong run
             ending. At 40 the hash is exhausted before the tail loses a
             character, and the tail only truncates on a rail too narrow to
             hold the claim at all (portrait). Floored at 5ch so the prefix
             never disappears entirely: a hash you cannot see is not a
             commitment a player can check against the receipt.
             400, not 40: flex resolves shrink in ONE proportional pass, so at
             40 the tail still gave up 1.3px at 412x915 - and 1.3px of a
             monospace run is a whole character replaced by an ellipsis. At 400
             the tail's share is 0.14px, i.e. nothing, until the hash hits its
             5ch floor and freezes; only then does the tail start to give, and
             that is exactly the cascade this line wants. */
          flex: 0 400 auto;
          min-width: 5ch;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        /* RIGID. Not because it could never be shrunk, but because shrinking
           it by a SUB-PIXEL still costs a whole character: the tail's content
           is 170.5px, flex handed it 170.4, clientWidth floors to 170 and
           scrollWidth ceils to 171, and Chrome answers a 1px overflow with an
           ellipsis - the paint read "REVEALED ON THE RECEIP…" while every
           number in the gate said the run was whole. So the tail never gives
           and the hash gives everything: the narrowest rail that shows a tail
           is 372.4px (1366x768) against 287px of fixed runs, which leaves the
           hash 85px, well over its 5ch floor. Portrait, where the arithmetic
           genuinely does not close, drops the tail exactly as the compact
           console already does. The overflow pair stays as the belt. */
        .vend-seedline > .vend-seedtail {
          flex: 0 0 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        /* The CTA's label, split so the line break has somewhere legal to go.
           Inline by default: FULL renders the same glyphs in the same places
           it always did. */
        .vend-cta-phrase { white-space: nowrap; }
        /* R14 · F2. The settled summary is a LIST of whole facts, spaced, not
           a sentence with punctuation that can land on a line edge. */
        .vend-settled-meta {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: baseline;
          column-gap: 12px;
          row-gap: 2px;
        }
        /* R14 · R1. The reveal ribbon's own ground. */
        .rip-ribbon-plate {
          display: inline-block;
          padding: 6px 18px 8px;
          border-radius: 14px;
          background: linear-gradient(180deg, rgba(6,8,12,0.88) 0%, rgba(6,8,12,0.95) 100%);
          border: 1px solid rgba(13,15,21,0.75);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 22px rgba(0,0,0,0.55);
        }
        /* A separator that is IN the string and OUT of the paint. Used where a
           line break is authored rather than discovered, so the two halves can
           be nowrap and nothing is left dangling at the seam. */
        .vend-sep-vh {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: -1px;
          padding: 0;
          border: 0;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .vend-topstrip-legal {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 11px;
          letter-spacing: 0.04em;
          line-height: 13px;
          color: var(--sk-ink-soft);
          white-space: nowrap;
        }
        .vend-stage { perspective: 1300px; }
        .rip-pack-in { animation: ripPackIn 550ms cubic-bezier(0.2, 1.2, 0.3, 1) both; }
        @keyframes ripPackIn {
          0% { transform: translateY(190px) scale(0.72); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        .rip-rays { animation: ripRays 2600ms linear 2 both; }
        @keyframes ripRays { to { transform: rotate(360deg); } }
        .rip-shimmer { animation: ripShimmer 1400ms ease-in-out infinite; }
        @keyframes ripShimmer {
          0% { background-position: 120% 0; }
          100% { background-position: -60% 0; }
        }
        .rip-lip-tear { animation: ripLip ${RIP_TEAR_MS}ms cubic-bezier(0.3, 0.2, 0.4, 1) both; }
        /* fb-d item 6. The lip used to hold opacity:1 until the very last
           keyframe while travelling +178px right and -224px up. That travel is
           a FIXED pixel distance but the rip layer SCALES: on a 360px phone the
           layer is 275.7px wide and the pack leaves only ~46px of room beside
           it, so the lip was still fully opaque when it crossed the layer's
           overflow clip and got cut to a dead-straight vertical line in mid
           air (measured: 7.2px past the right edge pre-fix, and still opaque
           58px past it at the 74% keyframe).
           The peel is unchanged in shape, direction and DURATION (RIP_TEAR_MS
           is untouched, RG-C5); the flight is shortened and, more importantly,
           the lip is nearly gone by the time it reaches any edge — so it exits
           by fading, never by being razored. It is still a peel and a flight,
           not a vanish: it holds full opacity through the whole tear-and-snap
           and only gives up on the way out. */
        @keyframes ripLip {
          0%   { transform: translate(0, 0) rotate(0deg); opacity: 1; }
          20%  { transform: translate(-5px, -7px) rotate(-8deg); opacity: 1; }
          34%  { transform: translate(3px, -13px) rotate(5deg); opacity: 1; }
          46%  { transform: translate(20px, -33px) rotate(16deg); opacity: 1; }
          62%  { transform: translate(48px, -66px) rotate(27deg); opacity: 0.82; }
          78%  { transform: translate(78px, -104px) rotate(40deg); opacity: 0.34; }
          90%  { transform: translate(102px, -136px) rotate(49deg); opacity: 0.06; }
          100% { transform: translate(120px, -160px) rotate(56deg); opacity: 0; }
        }
        .rip-body-shake { animation: ripBodyShake ${RIP_TEAR_MS}ms ease-in-out both; }
        @keyframes ripBodyShake {
          0% { transform: rotate(0deg); }
          18% { transform: translate(2px, 1px) rotate(1.6deg); }
          32% { transform: translate(-3px, 2px) rotate(-2deg); }
          44% { transform: translate(2px, 0) rotate(1.2deg); }
          58% { transform: translate(-1px, 1px) rotate(-0.6deg); }
          100% { transform: translate(0, 0) rotate(0deg); }
        }
        /* ── F4 beats. Every duration below is a module const interpolated in
           from the RIP_* block, so the choreography has exactly one tuning
           surface and no per-outcome branch can reach it (RG-C5). ────────── */
        /* Anticipation: the pack compresses and settles low, loading the tear. */
        .rip-hold { animation: ripHold ${RIP_HOLD_MS}ms cubic-bezier(0.4, 0, 0.5, 1) both; }
        @keyframes ripHold {
          0%   { transform: translateY(0) scale(1); }
          55%  { transform: translateY(3px) scale(0.978); }
          100% { transform: translateY(6px) scale(0.955); }
        }
        /* ...while a neutral ring closes in on it. */
        .rip-anticipate { animation: ripAnticipate ${RIP_HOLD_MS}ms cubic-bezier(0.35, 0, 0.3, 1) both; }
        @keyframes ripAnticipate {
          0%   { transform: scale(1.55); opacity: 0; }
          25%  { opacity: 0.55; }
          100% { transform: scale(0.83); opacity: 1; }
        }
        /* Per-card micro hit-stop: the card lands oversized, HOLDS (the flat
           45-78% plateau is the stop), then settles. Fires for every paying
           card at exactly this size for exactly this long. */
        .rip-hit { animation: ripHit ${RIP_HIT_MS}ms cubic-bezier(0.3, 0.9, 0.35, 1) both; }
        @keyframes ripHit {
          0%   { transform: scale(1); }
          14%  { transform: scale(1.075); }
          45%  { transform: scale(1.075); }
          78%  { transform: scale(1.075); }
          100% { transform: scale(1); }
        }
        /* Dud deflate: the empty card puffs a hair, then sags and gives up. */
        .rip-deflate { animation: ripDeflate ${RIP_DUD_DEFLATE_MS}ms cubic-bezier(0.35, 0, 0.4, 1) both; }
        @keyframes ripDeflate {
          0%   { transform: scale(1.02) translateY(0); opacity: 1; }
          22%  { transform: scale(1.02) translateY(0); opacity: 1; }
          64%  { transform: scale(0.935) translateY(6px); opacity: 0.82; }
          100% { transform: scale(0.965) translateY(3px); opacity: 0.9; }
        }
        /* Gold one-shot freeze-frame: the grid snaps up and HOLDS (the 12-72%
           plateau is the held frame), then releases. */
        .rip-freeze-hold { animation: ripFreezeHold ${RIP_GOLD_FREEZE_MS}ms cubic-bezier(0.2, 0.9, 0.3, 1) both; }
        @keyframes ripFreezeHold {
          0%   { transform: scale(1); }
          12%  { transform: scale(1.032); }
          72%  { transform: scale(1.032); }
          100% { transform: scale(1); }
        }
        .rip-goldfreeze { animation: ripGoldFreeze ${RIP_GOLD_FREEZE_MS}ms ease-out both; }
        @keyframes ripGoldFreeze {
          0%   { opacity: 0; }
          10%  { opacity: 1; }
          70%  { opacity: 1; }
          100% { opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rip-hold, .rip-anticipate, .rip-hit, .rip-deflate,
          .rip-freeze-hold, .rip-goldfreeze { animation: none !important; }
        }
        .rip-seam { animation: ripSeam ${RIP_TEAR_MS}ms ease-out both; }
        @keyframes ripSeam {
          0% { transform: scaleX(0); opacity: 0; }
          14% { opacity: 1; }
          48% { transform: scaleX(1); opacity: 1; }
          100% { transform: scaleX(1); opacity: 0.2; }
        }
        .vend-turntable { position: relative; transform-style: preserve-3d; }
        .vend-carousel-item {
          position: absolute; inset: 0;
          transition: transform 700ms cubic-bezier(0.35, 0.9, 0.3, 1), filter 500ms ease, opacity 500ms ease;
          will-change: transform;
        }
        .vend-carousel-item.is-back { filter: brightness(0.45) saturate(0.8); opacity: 0.85; pointer-events: none; }
        @media (prefers-reduced-motion: reduce) {
          .vend-carousel-item { transition: none; }
        }
        /* Explicit keyboard focus ring — a light neutral outline that clears
           ≥3:1 on all three (dark) tier backgrounds, so a future CSS reset can
           never silently strip the fragile browser-default ring (a11y-QA). */
        button:focus-visible, select:focus-visible, [role="button"]:focus-visible, a:focus-visible {
          outline: 2px solid #e8ecf1;
          outline-offset: 2px;
        }
        /* ── R3 · FONT CENSUS: 0 non-Geist ────────────────────────────────
           Two leaks, both invisible to a source grep and both caught only by
           reading the COMPUTED font off the live DOM (autisk M2 + the brand
           slop gate's Probe 11):
           · the 20 glass hit-cells are <button>s, and a button does NOT
             inherit font-family — it falls back to the UA default (Arial).
             They carry the slot CODES (A1..D5), which is the one place on the
             machine where the mono face is load-bearing, so they were the
             worst possible element to lose it on. They are owned by
             VendingMachineCanvas; the face is set from here because that file
             is not in this round's blast radius and a stylesheet rule is the
             smaller change either way.
           · <html> itself was never given a face, so the document root
             computed as Times New Roman. Nothing of ours renders text there,
             but it is a real non-Geist element in the census and it is one
             declaration to close. Descendants that set their own font are
             untouched by an inherited default. */
        html { font-family: ${T.sans}; }
        /* ── R3 · M7 WIDOWS ────────────────────────────────────────────────
           Both cream cards dropped a single trailing word onto its own line.
           The gate literals are read verbatim by other probes, so the STRINGS
           are untouched (RTP 96.50% ... SET LIMITS and VEND n PACKS · 0.00
           are byte-identical); only the line-breaking changes. text-wrap:pretty is
           declared first as the fallback for engines that ship it without
           text-wrap:balance — a later valid declaration wins, an unsupported one is
           dropped, so this is one property with two levels of support and no
           feature query. */
        .vend-balance { text-wrap: pretty; text-wrap: balance; }
        /* ── R3 · jesse red NO 4: the slot-code line ───────────────────────
           Ink on the panel it sits in, >=12px (F7), and lower-case on purpose:
           every other string on this console is a stamped legend in caps, and
           this one is the machine talking to the player rather than labelling
           itself. */
        .vend-codehint {
          display: block;
          width: 100%;
          text-align: center;
          font-family: ${T.mono};
          font-size: 12px;
          letter-spacing: 0.02em;
          line-height: 15px;
          color: ${T.dimLift};
        }
        .vend-codepanel .vend-codehint { color: var(--sk-ink-soft); margin-top: 6px; }
        /* ── R3 · jesse NO 8: a select must not read like a readout ────────
           The price and pack-count selects wore the SAME dark LED well as the
           BALANCE and TOTAL displays, so the two pressable numbers on the
           console were styled as the two numbers you cannot press — Tim's law
           1 ("duidelijkheid waar je op drukt") inverted. They keep the well
           (they are money digits, and the amber-LED-in-a-recess rule holds)
           and gain the two things a readout will never have: a drawn chevron
           in the key's own cream, on a raised cream tab, and a real pressed
           state that sinks the well. */
        /* ── R18 · THE TYPED PRICE BOX ────────────────────────────────────
           Same LED well, same box, no list mark. Everything here is either an
           input-only reset (a UA text field arrives with its own appearance and
           its own webkit spin buttons) or the two things a text field has that
           a select does not: a caret and a selection colour, both taken from
           the well's own amber so the box reads as ONE material while it is
           being edited. The sizing is NOT here — it is in the tier rules above,
           shared with the select, which is what keeps the two stepper rows the
           same width in all three tiers. */
        .vend-priceinput {
          -webkit-appearance: none;
          appearance: none;
          /* MEASURED, not assumed. A <select> is a replaced widget and Chrome
             gives it 'box-sizing: border-box'; a text <input> gets the CSS
             initial 'content-box', so the shared inline atom's min-height 44
             plus 1.5px of border per side rendered the price box 46px tall
             against the packs box's 44 (54 vs 52 in portrait) — the two halves
             of the same stepper, two pixels apart. Nothing else in this file
             resets it globally, so it is reset here. */
          box-sizing: border-box;
          background: linear-gradient(180deg, #090b0e 0%, ${T.well} 100%);
          caret-color: ${T.amber};
        }
        .vend-priceinput::selection { background: ${T.amberGlow}; color: ${T.amber}; }
        .vend-priceinput::-webkit-outer-spin-button,
        .vend-priceinput::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        /* Focus is a LIT WELL, not a browser ring: the machine's own amber at
           the strength the marquee uses, so the state belongs to this cabinet.
           It is drawn as a SHADOW outside the box, so taking focus moves
           nothing — the r7 law about controls under a thumb applies to a
           caret too. */
        /* !important, and not by preference: the box wears the shared stepper
           atom, which carries its resting shadow as an INLINE style, and an
           inline declaration outranks any selector — the trap this file has
           logged twice (the turntable's max-width in r3, the two-row stepper's
           flex in r13). Without it the focus ring is DECLARED and never
           painted, which on a text field means a keyboard user has no idea
           where they are. Caught on the render, not in review. */
        .vend-priceinput:focus {
          outline: none;
          box-shadow:
            inset 0 2px 5px rgba(0,0,0,0.75),
            inset 0 0 0 1px var(--sk-well-rim),
            inset 0 0 10px ${T.amberGlow},
            0 0 0 2px ${T.amber},
            0 0 12px ${T.amberGlow} !important;
        }
        .vend-priceinput:disabled { cursor: default; }
        .vend-select {
          -webkit-appearance: none;
          appearance: none;
          background-image:
            url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='11' height='7' viewBox='0 0 11 7'><path d='M1 1l4.5 4.5L10 1' fill='none' stroke='%23F6F1E2' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/></svg>"),
            linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-lo) 100%),
            linear-gradient(180deg, #090b0e 0%, ${T.well} 100%);
          background-repeat: no-repeat, no-repeat, no-repeat;
          background-position: right 8px center, right 2px center, center;
          background-size: 11px 7px, 21px calc(100% - 6px), 100% 100%;
          padding-right: 28px !important;
          transition: box-shadow 60ms linear, transform 60ms linear;
        }
        .vend-select:active:not(:disabled) {
          transform: translateY(1px);
          box-shadow:
            inset 0 4px 7px rgba(0,0,0,0.9),
            inset 0 -1px 0 rgba(255,255,255,0.05),
            0 0 0 1px var(--sk-deep);
        }
        .vend-select:disabled { background-image: none, none, linear-gradient(180deg, #090b0e 0%, ${T.well} 100%); }
        @media (prefers-reduced-motion: reduce) {
          .vend-select { transition: none; }
        }
        .vend-slot-cell { font-family: ${T.mono}; }
        /* R11 — the punch-code tags (A1..D5) were the last sub-11px string
           on the machine; r8 set 11px as the floor for every small always-on
           legend and r10 lifted the eyebrow and the tier badge to it. The size
           is an INLINE style on the canvas overlay (that file is not this
           round's to edit), so it is raised from here, where the overlay's
           other type already lives. Measured: the tag is an absolutely
           positioned label in the corner of its cell, so nothing about the
           44px hit target moves with it. */
        .vend-slot-tag { font-size: 11px !important; }
        /* Secondary turntable arrows sit in the neutral register (no cyan);
           keyboard/hover only lifts them subtly, never cyan-active (brand-QA). */
        .vend-arrow:hover:not(:disabled), .vend-arrow:focus-visible {
          color: #cfd5df;
          border-color: rgba(122, 134, 152, 0.5);
        }
      `}</style>

      <div className="vend-shell">
        {/* ── R13 · THE COMPACT TIER'S TOP STRIP ────────────────────────────
            Same strip, same material, same skin channel as portrait's band 1 —
            reused rather than reinvented, because a second idiom for "the
            machine's name badge" is a second thing to keep in step. It carries
            exactly what the compact console gave up: the wordmark, the READOUT
            that names the armed machine and its ceiling, the compliance line
            and the CUTSCENE key. No machine SELECTOR: the ◀ ▶ arrows are the
            picker on every layout that has no room for the three keys. */}
        {consoleAttached && consoleTierCompact && (
          <div
            className="vend-topstrip vend-topstrip-land"
            /* THE UNIFORM REVEAL DIM, third time. RevealScrim is an absolute
               child of .vend-stage, so anything OUTSIDE that box does not take
               it — the fault that left the console bright in r7 and the band's
               cream cards bright in r10. The compact tier moves four controls
               out of the console into this strip, i.e. it creates a fourth
               surface outside the stage, so it gets the same alpha over the
               same colour, from the same variable, on the same frame. */
            style={{ ['--vend-reveal-dim' as string]: String(consoleRevealDim) }}
          >
            <span className="vend-topstrip-mark">AUTOMAT</span>
            {/* R14 · F9. With the compliance line moved to the status band the
                badge gets the row to itself, so it can carry what the compact
                tier was missing: the machine's NAME and its GOLD RATE, not just
                its difficulty and its ceiling. Same four facts the FULL
                console's caption states, same source (TIER_DISPLAY_LABEL and
                GOLD_ONE_IN_BY_TIER), no new literal. Measured for clipping at
                every compact fold in _orch-r14-G-strip.mjs — the badge carries
                overflow:hidden + ellipsis, so a clip here is SILENT and has to
                be gated rather than looked at. */}
            <span className="vend-tierbadge" key={machine} aria-live="polite">
              {TIER_DISPLAY_LABEL[machine]}
              {/* F9 says: the gold rate if it fits at 11px on every compact
                  fold, otherwise report the fold that cannot and keep the short
                  form THERE. It does not fit at 1024x600 and the arithmetic is
                  2px: the badge's cell is pairWidth - 184 (the CUTSCENE key,
                  the help key and their gaps), i.e. 1.3863 x --vend-cab - 184,
                  so the long form's 247px needs a cabinet of 311px and a 600px
                  fold buys 309.2. Rather than shave the type under the floor or
                  invent a shorter wording, the RATE leaves on its own height
                  threshold and the name and the ceiling stay on every fold.
                  display:contents, like .vend-cap-long: the tier-diff gate
                  needs a 0.00px rect delta across the three machines and this
                  run's width is per-machine ("1 IN 20" vs "1 IN 400"), so it
                  must not generate a box. */}
              <span className="vend-badge-long">{` · 1 IN ${GOLD_ONE_IN_BY_TIER[machine]}`}</span>
              {` · UP TO ${formatMultiplier(PACK_MAX_MULTIPLIER_BPS_BY_TIER[machine]).replace('.00x', 'x')}`}
            </span>
            <span className="vend-topstrip-cut">{cutsceneToggle}</span>
            {helpButton}
          </div>
        )}
        {/* R14 · F6. The break is EXPLICIT, and it has to be. The strip
            declares flex-basis 100% so it owns its own line, but capping it at
            the pair's width (which is what F6 asks for) also caps the size the
            flex algorithm uses to break lines — so at 1024x600 the 428.7px
            strip and the 518.7px pair fitted side by side inside a 971.4px
            shell and the strip parked at the LEFT edge of the room with the
            machine beside it, measured x=26.3 against a pair at x=524. A
            zero-height 100% item after it makes the break a fact rather than a
            consequence of arithmetic that changes per fold. */}
        {consoleAttached && consoleTierCompact && <span aria-hidden className="vend-flexbreak" />}
        {/* ── BAND 1 (portrait only): the top strip. Replaces the identity
            plaque card — wordmark, live BALANCE, the display toggle and the
            help affordance in one 44px row, so the stage can own the screen. */}
        {isPortrait && (
          <div className="vend-topstrip">
            <span className="vend-topstrip-mark">AUTOMAT</span>
            {/* WHICH MACHINE AM I ON? (jesse red NO 2, the round's one real
                design item.) On a phone the tier row is gone by Tim's law 4,
                so rotating the turntable swapped the art and the ceiling with
                nothing naming what had changed — a player could not tell there
                were three machines at all, let alone which one was armed.

                This is a READOUT, not a selector: no press target, no tier
                list, nothing new to choose from. It states the machine you are
                standing at and the ceiling it pays to, and it re-renders when
                the arrows rotate because it reads the same `machine` the stage
                does. aria-live so a screen reader hears the change the sighted
                player sees. The tier row Tim parked stays parked. */}
            {/* R4 · jesse RED: the badge CLIPPED on HARD. "HARD · OBSIDIAN ·
                UP TO 1000x" measured scrollWidth 201 against clientWidth 191
                at 393w (192 vs 180 at 360w), so the tier whose ceiling is the
                most worth reading was the one that ellipsised — and it cut the
                CEILING, the half a new player needs.

                Three fixes were on the table. TWO LINES was measured and
                rejected: the badge's two text rows carry only 4px of slack
                inside the strip's 44px key row, so a second line grows band 1
                by 12px, which comes out of --vend-chrome, which comes out of
                the cabinet, which drops the glass hit-cells from 44.9px under
                the 44px touch floor. A SIZE CLAMP was measured and rejected as
                fragile: with the tracking removed the string still needs 10px
                type to clear 360w, leaving ~5px against a webfont that could
                fall back to ui-monospace and clip again.
                So the MIDDLE NAME goes, on all three tiers and every portrait
                width — one consistent form, tier + ceiling always, ~48px of
                margin at the narrowest screen. The codenames (TIDE / STORM /
                OBSIDIAN) keep their home in the help panel's machine list and
                on the desktop MACHINE card; nothing else moves.
                Derived from TIER_DISPLAY_LABEL, never re-typed: the label file
                stays the single source of the machine's name. */}
            <span className="vend-tierbadge" key={machine} aria-live="polite">
              {`${TIER_DISPLAY_LABEL[machine].split(' · ')[0]} · UP TO ${formatMultiplier(
                PACK_MAX_MULTIPLIER_BPS_BY_TIER[machine],
              ).replace('.00x', 'x')}`}
            </span>
            <span className="vend-topstrip-bal">
              <span className="vend-topstrip-ballabel">BALANCE</span>
              {/* Value only: the strip has no room for a unit at 390px, and
                  the currency is already stated on the PACK PRICE · USDC
                  control and throughout the receipt. */}
              <Led className="vend-topstrip-balval" size={15} coin>
                {formatUsdc(displayBalanceLamports)}
              </Led>
            </span>
            {/* The chip is shared with the desktop column where it stretches;
                this fit-content wrapper keeps it chip-sized in the strip. */}
            <span className="vend-topstrip-cut">{cutsceneToggle}</span>
            {helpButton}
          </div>
        )}
        {/* ── Machine column: the TURNTABLE — all three machines mounted on a
            rotating plateau; the back two stay visible, dimmed. ── */}
        <div style={{ position: 'relative', zIndex: 1 }} className="vend-stage" ref={stageRef}>
          {/* R6 · CONTACT SHADOW (was: a plateau disc anchored to the stage
              column, see the SHADOW_* block). The wrapper spans the stage and
              holds a TRACK that is the turntable's twin — same width:100%,
              same max-width, same margin:0 auto, same 520/760 aspect ratio,
              same parent, same place in it — so the ellipse inside it is
              expressed purely in cabinet fractions and can never drift from
              the machine. The wrapper stays BEFORE the turntable in the DOM so
              the paint order (shadow under machine, both under the rail's
              z-index 2) is byte-for-byte the one that shipped.
              pointer-events none: decorative aria-hidden art must NEVER
              intercept clicks — it painted over the CLEAR chip on desktop
              and made it a dead button (flow-QA CRITICAL, 2026-07-22). */}
          <div
            aria-hidden
            className="vend-plateau-wrap"
            style={{ position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none' }}
          >
            <div
              className="vend-plateau-track"
              style={{ width: '100%', maxWidth: 520, margin: '0 auto', aspectRatio: '520 / 760', position: 'relative' }}
            >
              <div
                className="vend-plateau"
                style={{
                  position: 'absolute',
                  left: pctOf(SHADOW_CABINET.left),
                  width: pctOf(SHADOW_CABINET.w),
                  top: pctOf(SHADOW_TOP),
                  height: pctOf(SHADOW_H),
                  borderRadius: '50%',
                  background:
                    'radial-gradient(closest-side at 50% 50%, rgba(6,8,12,0.72) 0%, rgba(8,10,15,0.5) 46%, rgba(10,12,16,0) 100%)',
                }}
              />
            </div>
          </div>
          <div
            className="vend-turntable"
            ref={turntableRef}
            style={{ width: '100%', maxWidth: 520, margin: '0 auto', aspectRatio: '520 / 760' }}
          >
            {MACHINE_ORDER.map((t, i) => {
              const theta = (i - cum) * MACHINE_STEP_DEG
              const isActive = t === machine
              const activeDispensed = state.dispensed
              return (
                <div
                  key={t}
                  className={`vend-carousel-item${isActive ? '' : ' is-back'}`}
                  style={{
                    transform: `translateZ(${-TURNTABLE_RADIUS}px) rotateY(${theta}deg) translateZ(${TURNTABLE_RADIUS}px) rotateY(${-theta}deg)`,
                  }}
                >
                  <VendingMachineCanvas
                    phaseKind={isActive ? phaseKind : 'ready'}
                    dispensed={isActive ? activeDispensed : EMPTY_PACKS}
                    packCount={isActive ? committedCount : 0}
                    reducedMotion={reduced}
                    tier={t}
                    backdrop={!isActive}
                    // Live in ready (so the canvas' bright queued-pack set
                    // tracks hand-picks while choosing), frozen at vend.
                    slotOrder={
                      isActive
                        ? committedSlotOrder ??
                          (phaseKind === 'ready' ? computeSlotOrder(selectedSlots, packCount) : undefined)
                        : undefined
                    }
                    selectedSlots={isActive && slotPickOffered ? selectedSlots : undefined}
                    onToggleSlot={isActive && slotPickOffered ? toggleSlot : undefined}
                    slotSelectEnabled={isActive && slotPickOffered && phaseKind === 'ready'}
                    // Swoobz accent (Tim): selection glow is the brand cyan on
                    // every machine, not the per-tier LED color.
                    ledColor={T.cyan}
                    /* R10 · autisk: the opening's hero frame caught the
                       marquee mid-cycle and introduced the game with a split
                       wordmark. Held at phase 0 for the whole opening, then
                       released into the scroll from that same position. */
                    marqueeHold={openingOn}
                  />
                </div>
              )
            })}
          </div>
          {/* Turntable arrows (also: keyboard ← →). */}
          <button
            type="button"
            onClick={() => stepTier(-1)}
            disabled={phaseKind === 'vending'}
            aria-label="Previous machine"
            className="vend-arrow vend-arrow-prev"
            style={{
              ...btnBase,
              position: 'absolute',
              left: arrowInset,
              top: '44%',
              zIndex: 2,
              borderRadius: 24,
              fontSize: 18,
              color: T.dim,
              background: 'rgba(4,6,9,0.72)',
              // The opening fades the whole console in through --vend-open-ui;
              // an INLINE opacity would beat that class rule, so the two are
              // multiplied here instead (the var is 1 whenever no opening is
              // running, so this is the old value byte for byte).
              opacity: `calc(var(--vend-open-ui, 1) * ${phaseKind === 'vending' ? 0.35 : 1})`,
            }}
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => stepTier(1)}
            disabled={phaseKind === 'vending'}
            aria-label="Next machine"
            className="vend-arrow vend-arrow-next"
            style={{
              ...btnBase,
              position: 'absolute',
              right: arrowInset,
              top: '44%',
              zIndex: 2,
              borderRadius: 24,
              fontSize: 18,
              color: T.dim,
              background: 'rgba(4,6,9,0.72)',
              // The opening fades the whole console in through --vend-open-ui;
              // an INLINE opacity would beat that class rule, so the two are
              // multiplied here instead (the var is 1 whenever no opening is
              // running, so this is the old value byte for byte).
              opacity: `calc(var(--vend-open-ui, 1) * ${phaseKind === 'vending' ? 0.35 : 1})`,
            }}
          >
            ▶
          </button>
          {/* ── THE SIDE CONSOLE (SPEC-INKHW D1) ──────────────────────
              Bolted to the cabinet's right flank: same top edge, same bottom
              edge, its own four screws, its own ink line, one shared plateau.
              Stack order is the board's, top to bottom: nameplate, BALANCE
              well with the coin slot, the three machine keys under their
              lamps, PACK PRICE, PACKS, TOTAL / MAX WIN, the VEND key, then
              CUTSCENE and the help key. Every control here is the SAME atom
              the portrait tree and the compact-landscape band use; only the
              arrangement is new, so a control cannot behave differently
              depending on where it is mounted. */}
          {consoleAttached && <span aria-hidden className="vend-chassis-slab" />}
          {consoleAttached && (
            <aside
              className={`vend-console${consoleCompact ? ' is-compact' : ''}`}
              aria-label="Machine console"
              /* R7 · blocker 2: the console dims ITSELF, at the same alpha over
                 the same colour as RevealScrim, because it is the one surface
                 the scrim is not allowed to paint over (see REVEAL_SCRIM_Z). */
              style={{ ['--vend-reveal-dim' as string]: String(consoleRevealDim) }}
            >
              <span aria-hidden className="vend-screw is-tl" />
              <span aria-hidden className="vend-screw is-tr" />
              <span aria-hidden className="vend-screw is-bl" />
              <span aria-hidden className="vend-screw is-br" />
              {/* R13 · the FULL tier's identity block. In COMPACT it is not
                  hidden, it is NOT BUILT: a display:none nameplate still
                  carries its strings into the font census and the slop gate,
                  and a hidden 44px key still answers a hit test. The same
                  words live in the top strip on those folds. */}
              {!consoleTierCompact && (
                <>
                  <div className="vend-console-plate">
                    <span className="vend-console-brand">SWOOBZ ORIGINALS</span>
                    <span className="vend-console-mark">AUTOMAT</span>
                  </div>
                  <span aria-hidden className="vend-console-air" />
                </>
              )}
              <div className="vend-console-bal">
                <span className="vend-console-ballabel">BALANCE</span>
                {/* Same span nesting as the plaque it replaces, on purpose:
                    the balance is read by gates through the span that carries
                    "USDC", and the unit stays ink on the enamel beside the
                    readout rather than inside the LED well. */}
                <span className="vend-console-balrow">
                  <MoneyLed size={15} coin lamports={displayBalanceLamports} />
                  USDC
                </span>
              </div>
              {/* Tim's law 4 already took the difficulty row off portrait; the
                  compact tier follows it for the same reason — the ◀ ▶ arrows
                  are the machine picker, and the top strip names which machine
                  is armed and what it pays to. */}
              {!consoleTierCompact && (
                <>
                  <span aria-hidden className="vend-console-air" />
                  <div className="vend-console-group">
                    <div className="vend-console-keys">{consoleMachineKeys}</div>
                    <div className="vend-machine-caption">{machineCaption}</div>
                  </div>
                  <span aria-hidden className="vend-console-air" />
                </>
              )}
              {/* R19 · B1 (correction). PACK PRICE + PACKS + TOTAL/MAX WIN are
                  ONE recessed, screwed sub-plate on the FULL tier — the
                  preview's own sub-panel — so the three money facts read as one
                  instrument. Compact renders the same children bare. */}
              <ConsoleGroup wrap={!consoleTierCompact} className="vend-console-subplate">
              {!consoleTierCompact && <span aria-hidden className="vend-screw is-tl" />}
              {!consoleTierCompact && <span aria-hidden className="vend-screw is-tr" />}
              <div className="vend-console-block">
                <div className="vend-console-label">PACK PRICE · USDC</div>
                {priceStepper}
              </div>
              <div className="vend-console-block">
                {/* The long label wraps to two lines in the compact plate and
                    the second line costs 12px of a stack that has 15 to spare
                    — so the compact tier takes the SHORT form portrait already
                    renders, rather than the stack taking a scrollbar. Same
                    vocabulary, one source, no new string on the machine. */}
                {/* R14 · F2. The long form broke as "PACKS THIS VEND /
                    · MAX 20", i.e. a line STARTING on a separator. The label is
                    two groups, each nowrap, so the only place a break can land
                    is the plain word space between them. The string itself is
                    untouched — textContent is still the same literal. */}
                {/* R14 · F2, and the width flag it turned up. Binding the
                    long form's separator groups is what stops the break landing
                    on a "·" — and it also makes the longest group unbreakable,
                    which at 1366x768 (FULL by HEIGHT, narrow by WIDTH: a 164px
                    plate) put "VEND · MAX 20 AT ONCE" 12px past its box inside
                    an overflow-x:hidden console. Measured against a HEAD build
                    served side by side, which had 0 there and 2px on the CTA.
                    The label already had a short form for exactly this reason;
                    it was only wired to the HEIGHT tier. It is wired to the
                    WIDTH flag too now, which is the flag that actually decides
                    whether a 21-character run fits. */}
                <div className="vend-console-label">
                  {consoleTierCompact || consoleCompact ? (
                    <span className="vend-nb">{`PACKS · MAX ${MAX_PACKS}`}</span>
                  ) : (
                    <>
                      <span className="vend-nb">PACKS THIS</span>{' '}
                      <span className="vend-nb">{`VEND · MAX ${MAX_PACKS} AT ONCE`}</span>
                    </>
                  )}
                </div>
                {packsStepper}
              </div>
              <div
                className="vend-console-totals"
                /* R20: the row's true worst case (balance x MAX_PACKS x the
                   armed tier's top multiplier), published for the gate. The
                   wells fit whatever they are given; see MoneyLed. */
                data-worst-total={worstTotals.total}
                data-worst-maxwin={worstTotals.maxWin}
              >
                <div className="vend-console-tot">
                  <span>TOTAL</span>
                  <MoneyLed size={12} lamports={c.totalCostLamports} />
                </div>
                <div className="vend-console-tot">
                  <span>MAX WIN</span>
                  <MoneyLed size={12} lamports={c.maxWinLamports} />
                </div>
              </div>
              </ConsoleGroup>
              {!consoleTierCompact && <span aria-hidden className="vend-console-air" />}
              <ConsoleGroup wrap={!consoleTierCompact}>
              {vendCta}
              <div className="vend-disclosure-slot vend-disclosure-slot-desk">
                {overBalance ? <span>{disclosureCopy}</span> : ''}
              </div>
              </ConsoleGroup>
              {!consoleTierCompact && <span aria-hidden className="vend-console-air" />}
              {!consoleTierCompact && (
                <div className="vend-console-group is-foot">
                <div className="vend-console-row">
                  {cutsceneToggle}
                  {helpButton}
                </div>
              {historyRows.length > 0 && !(codePlate && plateTall) && (
                <div className="vend-console-history">
                  {historyRows.slice(0, 8).map((h, i) => (
                    <div
                      key={i}
                      style={{
                        fontFamily: T.mono,
                        fontSize: 11,
                        fontWeight: 700,
                        lineHeight: '13px',
                        textAlign: 'center',
                        padding: '3px 6px',
                        borderRadius: 7,
                        border: `1.5px solid ${h.goldCount > 0 ? T.gold : T.inkLine}`,
                        background: `linear-gradient(180deg, #090b0e 0%, ${T.well} 100%)`,
                        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.75), 0 1px 0 rgba(255,255,255,0.5)',
                        letterSpacing: '0.04em',
                        color: h.goldCount > 0 ? T.gold : h.won ? T.amber : T.dim,
                        textShadow: h.won || h.goldCount > 0 ? `0 0 6px ${T.amberGlow}` : 'none',
                      }}
                    >
                      {formatUsdc(h.totalPayoutLamports)}
                      {/* R14 · F3. 9.5px was the smallest string left on the
                          machine and it only ever showed up in SETTLED, which
                          is the phase r13's census never ran. 11px is the
                          floor the rest of the chrome holds; opacity goes with
                          it, because dimming an 11px readout to 0.8 is the
                          same defect measured in a second unit. */}
                      <div className="vend-history-mult" style={{ fontSize: 11, lineHeight: '13px', fontWeight: 600 }}>
                        {formatMultiplier(h.aggregateBps)}
                        {h.goldCount > 0 ? ` · ${h.goldCount}G` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
                <div className="vend-console-legal vend-balance">
                  {/* R14 · F2, same treatment as the compact tier's band. This
                      line wraps on every FULL fold in the gate set and the wrap
                      landed on a separator every time (line-START at 1440/1920/
                      1280/940, line-END at 1366x768 — measured per fold and per
                      phase by _orch-r14-O-sep.mjs). Authored break, two nowrap
                      halves, the joining separator in textContent and out of
                      the paint. The compliance string is unchanged. */}
                  <span className="vend-nb">RTP 96.50% · PROVABLY FAIR</span>
                  <span className="vend-sep-vh">{' · '}</span>
                  <span className="vend-nb">PLAY SAFE · SET LIMITS</span>
                </div>
                </div>
              )}
              <span aria-hidden className="vend-doodle" />
            </aside>
          )}
          {/* Pack rail: one chip per vended pack, synced to the tray landing. */}
          <div
            className={`vend-rail${railCollapsed ? ' is-collapsed' : ''}`}
            aria-live="polite"
            style={{
              minHeight: 56,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 10,
              // Same stacking layer as the code panel: in PORTRAIT the plateau
              // disc overlaps this rail by 346.8x20.5px (measured 390x844), so
              // the LED readout, the count and the CLEAR key were sitting under
              // the same decorative wash. Above the disc, below settled (5) and
              // the rip (6).
              position: 'relative',
              zIndex: 2,
              // Subtle backplate: the rail chips must read on the busy room
              // floor (autisk contrast nit).
              //
              // fb-d item 5: the backplate was unconditional, so whenever the
              // rail had NOTHING to host — ready phase with slot-pick not
              // offered, which is every short phone (360x740) and compact
              // landscape (852x393) — it rendered as a bare grey bar / floating
              // dark block under the cabinet. The chrome now follows its
              // CONTENT. The height reserve does NOT: the rail's height feeds
              // --vend-chrome and therefore the cabinet size, so collapsing it
              // would resize the machine the instant a vend starts. Invisible,
              // same height, no reflow.
              // R14. 0.55 was chosen when the band held CHIPS, which carry
              // their own plate and their own border. It now carries TYPE —
              // the vend status, the seed commitment and (on the compact tier)
              // the compliance line — and measured on the element crop that
              // type came back at 2.14-2.66:1 against the room showing through,
              // on all four compact folds and on two machines. 0.86 puts the
              // band's own field at the near-black the money wells use, which
              // is what makes 4.5:1 a property of the band instead of a
              // property of whatever the room happens to be painting behind it.
              background: railHasContent ? 'rgba(6, 8, 12, 0.86)' : 'transparent',
              border: `1px solid ${railHasContent ? 'rgba(13, 15, 21, 0.85)' : 'transparent'}`,
              borderRadius: 12,
              padding: '6px 10px',
            }}
          >
            {/* R14 · B1. THE CHIPS ARE A CONVEYOR, NOT A WRAPPING GRID.
                As loose children of a wrapping rail the chip set grew a new
                34px row every three or four packs, so the rail — a FIXED-height
                box with overflow-y:auto — grew a native scrollbar straight over
                the room art: 29px over on every COMPACT fold at three packs
                (measured .vend-rail scrollHeight 69 / clientHeight 40, gutter
                17px headed), and 16px over on FULL folds once a 20-pack round
                passed eight chips. r13 read it as a compact-only blocker
                because it never measured FULL past three packs.
                The strip is one nowrap row, right-aligned and masked on its
                left edge: the pack that just landed is always whole and fully
                lit, older ones slide under the fade, and the count the fade
                hides is the count the status line states ("VENDING 8/20"). The
                rail is overflow:hidden in both tiers now — a status band cannot
                produce a scrollbar, whatever is put in it. */}
            {phaseKind !== 'settled' && railPacks.length > 0 && (
              <div className="vend-chipstrip" ref={chipStripRef}>
                {railChips.map((p, i) => (
                  <PackChip
                    key={p.packIndex}
                    pack={p}
                    delayMs={reduced ? 0 : i === railChips.length - 1 ? CHIP_SYNC_MS : 0}
                    hidden={cutsceneOn && !reduced}
                  />
                ))}
              </div>
            )}
            {/* The code bar (ready only, every layout): the LED readout and
                the CLEAR key sit in the rail the old glass hint used, directly
                under the glass, so the feature announces itself right where
                the codes are punched — and the rail's height budget, which the
                portrait cabinet size depends on, does not move. */}
            {/* R19 · A4 + autisk C1. On a WIDE fold this row and its hint are
                hosted by the third plate beside the console instead, which is
                what collapses this band's 100px box back to one chip row (an
                EMPTY ENTER CODE band was holding 100px of the vertical budget
                the cabinet needed). Same atoms, same strings, one arrangement
                per fold — never two copies mounted at once. */}
            {phaseKind === 'ready' && slotPickOffered && !codePlate && (
              <>
                <div className="vend-codebar">
                  {codeReadout}
                  {codeCount}
                  {clearKey}
                </div>
                {/* EVERY layout, and only here. The rail is directly under
                    the glass, between the code READOUT and (on desktop) the
                    keypad — literally under the code row in both trees — and
                    it already reserves the height, so the line costs the
                    cabinet nothing. Putting it on the keypad panel instead
                    cost 44px of stage on a 1366x768 fold, which pushed the
                    canvas under SLOT_PICK_MIN_CANVAS_PX and removed the whole
                    slot-pick feature from that laptop: the fix for "nobody
                    explains slot codes" cannot be "there are no slot codes". */}
                {slotCodeHint}
              </>
            )}
            {/* R14 · F6. The compliance line, on the tier whose top strip no
                longer has room for it. Not rendered during a vend: the band is
                stating the round then, and two claims on one 42px band is the
                crowding this round is undoing. */}
            {consoleTierCompact && phaseKind !== 'vending' && (
              <div className="vend-raillegal vend-balance" ref={railLegalRef}>
                {/* R14 · F2 + F6. TWO LINES BY DECISION, NOT BY WRAP. The band
                    is 333px of usable width and the line needs 330px at 11px
                    with no tracking at all, i.e. it fits only if the webfont
                    loads and only until someone changes a word — and if it
                    wraps it breaks on a separator, which is the defect F2 is
                    about. So the break is authored: two nowrap halves, and the
                    separator that joins them is present in textContent (the
                    compliance string is unchanged, character for character)
                    and taken out of the paint. Nothing can dangle, because
                    nothing at the break is painted. */}
                <span className="vend-nb">RTP 96.50% · PROVABLY FAIR</span>
                <span className="vend-sep-vh">{' · '}</span>
                <span className="vend-nb">PLAY SAFE · SET LIMITS</span>
              </div>
            )}
            {phaseKind === 'vending' && (
              /* R14 · B1 + F2. The status is a BAND, and it declares its own
                 line count instead of discovering it. FULL keeps two lines
                 (count, then the fairness claim); COMPACT gets ONE, because the
                 compact rail is 42px and the seed line wrapped to two rows
                 there — 47px of status in a 40px box, which is where 29 of the
                 29px of overflow came from. What makes one line safe is the
                 HASH: it is the only elastic thing on the row, so it is the
                 only thing allowed to ellipsis (autisk's own suggested fix).
                 Each label group is nowrap, so no line can break on a "·". */
              <div className="vend-railstatus">
                <span className="vend-railstatus-count vend-nb">
                  VENDING {state.dispensed.length}/{committedCount}
                </span>
                {cutsceneOn && !reduced ? null : (
                  <span className="vend-railstatus-tray vend-nb">{` · TRAY ${formatUsdc(state.trayLamports)}`}</span>
                )}
                {state.committedSeedHashHex && (
                  /* R8 · residual from r7: 9.5px was under the 11px floor the
                     rest of the chrome holds. The line is a fairness claim, so
                     it is the last string on the machine that should be hard
                     to read. 11px with the tracking dropped to 0.02em costs the
                     stage 3px of height on the vending phase only. */
                  <span className="vend-seedline">
                    <span className="vend-nb">SEED COMMITTED · </span>
                    <span className="vend-seedhash">{state.committedSeedHashHex.slice(0, 16)}…</span>
                    <span className="vend-nb vend-seedtail"> · REVEALED ON THE RECEIPT</span>
                  </span>
                )}
              </div>
            )}
          </div>
          {/* DESKTOP / LANDSCAPE keypad panel: plaque material and real keys
              under the readout, mounted in EVERY phase (the keys go dead
              mid-round, the panel never disappears) so the stage height is
              constant and nothing shifts when a vend starts. Portrait has no
              keypad: nine 44px keys do not fit its chrome budget, and there
              the glass cells ARE the keypad. */}
          {!isPortrait && slotPickOffered && (
            <div className={`vend-codepanel${codePlate ? ' is-plate' : ''}`} ref={codePanelRef}>
              {/* R15 · F4. The plate's own fasteners, the same aria-hidden
                  rivet the console and every Card carry. */}
              <span aria-hidden className="vend-screw is-tl" />
              <span aria-hidden className="vend-screw is-tr" />
              {/* R19 (correction). On the third plate the legend is two
                  authored nowrap halves — the plate is keypad-wide (268px) and
                  the 40-character legend cannot be one line there, and an
                  unauthored wrap landed a line END on a separator. textContent
                  is the identical literal; the joining separator is in the
                  text and out of the paint (the r14 .vend-sep-vh idiom). Under
                  the pair the plate is pair-wide and the string stays one run. */}
              <span className="vend-codepanel-label">
                {codePlate ? (
                  <>
                    <span className="vend-nb">SLOT CODE · OPTIONAL</span>
                    <span className="vend-sep-vh">{' · '}</span>
                    <span className="vend-nb">SHELF THEN COLUMN</span>
                  </>
                ) : (
                  'SLOT CODE · OPTIONAL · SHELF THEN COLUMN'
                )}
              </span>
              {/* R19 · A4. THE THIRD PANEL. On a wide fold the readout and the
                  hint come UP here off the band under the pair, so the whole
                  slot-code feature is one object beside the console rather than
                  two plates stacked under the machine. The grid below gives
                  each of them a declared row, so the keypad does not move when
                  the readout unmounts at the start of a vend. */}
              {/* R19c · item 2. On the plate the row and the hint stay
                  MOUNTED through a vend and the receipt: the readout goes idle
                  ("· · ·" - no dash: the brand slop gate flags em/en dashes; picks clear at vend start), CLEAR goes dead with the
                  keys, and the plate keeps one content height in every phase
                  instead of a 64px hole where the row was. Under the pair
                  (non-wide) the band keeps its READY-only rule. */}
              {codePlate && (
                <div className="vend-codebar">
                  {codeReadout}
                  {codeCount}
                  {clearKey}
                </div>
              )}
              {keypad}
              {codePlate && slotCodeHint}
              {/* R20 · TASK B. On the TALL plate the lower area is a recessed
                  LED ledger of the session's vends, newest first (the
                  provider prepends; the un-revealed round is held back the
                  same way the foot's readout holds it). Each row is the one
                  literal "3 PACKS · 3.00 → 0.50 · 0.16x" as three nowrap
                  facts with the separators in textContent and out of the
                  paint (the r14 idiom), so a long row wraps between whole
                  facts and never on a "·". Rows that do not fit are cut
                  under the receipt's 32px fade, not razored. */}
              {codePlate && plateTall && (
                <div className="vend-plate-ledger">
                  <span className="vend-plate-ledger-label">LAST VENDS</span>
                  <div className="vend-plate-ledger-well">
                    <div className="vend-plate-ledger-list">
                      {historyRows.length === 0 ? (
                        <span className="vend-plate-ledger-empty">NO VENDS YET</span>
                      ) : (
                        historyRows.map((h, i) => (
                          <span
                            key={i}
                            className={`vend-plate-ledger-row${h.goldCount > 0 ? ' is-gold' : h.won ? ' is-won' : ''}`}
                          >
                            <span className="vend-nb">{`${h.packCount} PACK${h.packCount > 1 ? 'S' : ''}`}</span>
                            <span className="vend-sep-vh">{' · '}</span>
                            <span className="vend-nb">{`${formatUsdc(h.totalWagerLamports)} → ${formatUsdc(h.totalPayoutLamports)}`}</span>
                            <span className="vend-sep-vh">{' · '}</span>
                            <span className="vend-nb">{formatMultiplier(h.aggregateBps)}</span>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
              {codePlate && plateTall && <span aria-hidden className="vend-screw is-bl" />}
              {codePlate && plateTall && <span aria-hidden className="vend-screw is-br" />}
            </div>
          )}
          {state.phase.kind === 'settled' &&
            cutsceneOn &&
            !reduced &&
            !ripDone &&
            state.phase.outcome.packs.length > 0 && (
              <PackRipCutscene outcome={state.phase.outcome} tier={machine} onFinish={() => setRipDone(true)} />
            )}
          {state.phase.kind === 'settled' && (!cutsceneOn || reduced || ripDone) && (
            <SettledPanel outcome={state.phase.outcome} onCollect={c.acknowledgeSettlement} />
          )}
        </div>

        {isPortrait ? (
          /* ── BAND 3 (portrait): the control zone. The hero CTA and the two
              steppers, on the console's own cream hardware. The disclosure
              line lives in a FIXED-HEIGHT slot so it can never reflow the
              screen when it appears. LAST VENDS is not rendered here (history
              stays on desktop/landscape; the receipt and its verify path are
              untouched).

              SPEC-INKHW C — the EASY/MEDIUM/HARD row is GONE from portrait
              (Tim's law 4). Machine switching is the turntable's own ◀ ▶
              arrows, which are already mounted, already 44px and already the
              gesture the stage teaches; the row was a second, smaller way to
              do the same thing sitting in the thumb zone. The 49px it gave
              back goes straight into the VEND key and the steppers, which is
              why both are bigger here than on desktop. R13: the three keys now
              live in ONE place only — the FULL console (Tim: desktop HOUDT de
              drie keys) — and the compact console follows portrait onto the
              arrows. ── */
          <div
            className="vend-controls vend-controls-portrait"
            style={{ display: 'flex', flexDirection: 'column', gap: 5, position: 'relative', zIndex: 3 }}
          >
            <div className="vend-disclosure-slot">{overBalance ? disclosureCopy : ''}</div>
            {vendCta}
            <div className="vend-portrait-row">
              <div className="vend-stepper-cluster">
                <span className="vend-stepper-label">PACK PRICE · USDC</span>
                {priceStepper}
              </div>
              <div className="vend-stepper-cluster">
                <span className="vend-stepper-label">PACKS · MAX {MAX_PACKS}</span>
                {packsStepper}
              </div>
            </div>
          </div>
        ) : null}
        {/* ── BAND 4 (portrait): the money strip. A slim band pinned to the
            bottom edge, transparent at its top so it sits ON the room instead
            of becoming a plank: the round's two live numbers plus the
            compliance line. Text only — no wells, no borders — and
            pointer-events:none so it can never eat a press (learning 19).
            BALANCE lives in the top strip; safe-area inset respected. ── */}
        {isPortrait && (
          <div className="vend-moneystrip" ref={moneyStripRef}>
            <div className="vend-money-line vend-balance">
              TOTAL <b>{formatUsdc(c.totalCostLamports)}</b> · MAX WIN{' '}
              <b className="vend-money-max">{formatUsdc(c.maxWinLamports)}</b>
            </div>
            <div className="vend-money-legal vend-balance">
              RTP 96.50% · PROVABLY FAIR · PLAY SAFE · SET LIMITS
            </div>
          </div>
        )}
      </div>
      {/* HOW IT WORKS: a viewport overlay (readable anywhere, any scroll,
          any device) instead of an inline column card. */}
      {showHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How it works"
          onClick={() => setShowHelp(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(3, 5, 8, 0.7)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            padding: 16,
          }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(480px, 100%)' }}>
            <Card className="vend-card-help" style={{ maxHeight: '86dvh', display: 'flex', flexDirection: 'column' }}>
              {/* R8 · N3: the SCROLLER is this inner box, not the card. The
                  fade that stops the cut edge slicing a glyph is a mask, and a
                  mask applies to the element it is set on — on the card it
                  dissolved the plate's own bottom border, its rivets and its
                  corner radius. On an inner box it only ever touches the text.
                  (A sticky pseudo-element inside the card was built and
                  measured first: Chrome constrains a sticky child to the
                  containing block's CONTENT box, so the fade parked one whole
                  line above the cut edge and the last line was still sliced.
                  Measured, then replaced.) */}
              {/* R10 · autisk: THE CLOSE CONTROL LEFT THE SCROLLER.
                  r8 put the header INSIDE .vend-help-scroll, so on every short
                  fold the ✕ scrolled off the top with the text (-44px at
                  1366x768, -90 at 1024x600, -198 at 393x852) and portrait has
                  no Escape key. A modal's close control is chrome, not
                  content: it is a flex sibling ABOVE the scroller now, so it
                  is pinned at every scroll position by construction rather
                  than by a sticky rule that a scroll container can defeat. */}
              <div
                className="vend-help-head"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: '0 0 auto' }}
              >
                <Label>HOW IT WORKS</Label>
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  aria-label="Close"
                  /* R4 · autisk nit: the key STRADDLED the card's top-right
                     corner. `marginTop: -6` lifted it 6px above the padding
                     box, so it sat across the 2px enamel border, and its right
                     edge (943) overlapped the corner screw (942-951) by a
                     pixel — a control drawn half on the plate and half on the
                     hardware. It now sits inside the card's own padding on
                     both axes: no negative lift, and 3px of clearance from the
                     screw's inner edge. The 44px target is untouched. */
                  /* R7 · nit (c) tail: r4 wrote "3px of clearance from the
                     screw" and the r7 measurement read 2.00px — the screw is at
                     right:7 and the card's own padding is 16, so 3px of margin
                     leaves 2. 5px of margin measures the 4px the rest of the
                     machine uses. The 44px target is untouched. */
                  style={{
                    ...btnBase,
                    borderRadius: 22,
                    color: 'var(--sk-ink)',
                    marginRight: 5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {/* R16 · item 8. It was the MULTIPLICATION SIGN, on a machine
                      whose every chip, caption and receipt line ends in a
                      multiplier: "2.50x", "UP TO 1000x", "1.77x". jesse read
                      the close key as one of them. It is a drawn cross now —
                      two strokes in the plate's own ink, at the same weight as
                      the chevrons — so it cannot be read as a value, and the
                      button carries no text at all, which also takes one
                      ambiguous glyph out of the census and the slop gate. The
                      accessible name is unchanged (aria-label="Close") and the
                      44px target is unchanged. */}
                  <svg aria-hidden width="13" height="13" viewBox="0 0 13 13" fill="none">
                    <path
                      d="M2 2l9 9M11 2l-9 9"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
              <div
                className={`vend-help-scroll${helpScrolls ? '' : ' is-static'}${helpScrolled ? ' is-scrolled' : ''}`}
                ref={helpScrollRef}
                /* See the .is-scrolled rule: the top fade is only true once
                   there is something above the cut edge. */
                onScroll={(e) => setHelpScrolled(e.currentTarget.scrollTop > 0)}
              >
              {/* R3 · jesse red NO 3. This card became CREAM enamel in the
                  INKHW round but its type stayed tuned for the dark plaque it
                  used to be: the section headings rendered #e8ecf1 on #EAE3D0
                  (about 1.1:1 — invisible) and the body #9aa3b2 (about 2.0:1).
                  Both now use the same ink pair every other cream panel uses,
                  measured on this material: inkText 13.20:1 for the headings,
                  inkSoft 6.44:1 for the body. */}
              <div style={{ fontSize: 13, color: 'var(--sk-ink-soft)', lineHeight: 1.65 }}>
                <div style={{ color: 'var(--sk-ink)', fontWeight: 700, marginBottom: 4 }}>The machines</div>
                <div style={{ marginBottom: 12 }}>
                  {/* R14 · R2 (jesse, second time this pattern). The three
                      machine KEYS only render on the FULL console tier, so on
                      every compact fold the help text named a control the
                      player could not see. It names what is on screen and
                      nothing else. No em-dash. */}
                  {consoleTierCompact || isPortrait
                    ? 'Three machines stand on the turntable. Switch with the arrows or the arrow keys:'
                    : 'Three machines stand on the turntable. Switch with the arrows, the arrow keys or the buttons:'}
                  {TIER_ORDER.map((t) => (
                    <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                      <span
                        aria-hidden
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          background: TIER_ROOMS[t].led,
                          boxShadow: `0 0 6px ${TIER_ROOMS[t].led}`,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontFamily: T.mono, fontSize: 12 }}>
                        {TIER_DISPLAY_LABEL[t]} · 1 IN {GOLD_ONE_IN_BY_TIER[t]} VENDS GOLD · UP TO{' '}
                        {formatMultiplier(PACK_MAX_MULTIPLIER_BPS_BY_TIER[t]).replace('.00x', 'x')}
                      </span>
                    </div>
                  ))}
                </div>
                <div style={{ color: 'var(--sk-ink)', fontWeight: 700, marginBottom: 4 }}>Buying packs</div>
                <div style={{ marginBottom: 12 }}>
                  Pick a pack price and how many packs to vend (1 to {MAX_PACKS}, all in one buy).
                  Every pack holds one multiplier of its own price. TOTAL is what you pay; MAX WIN
                  is the ceiling if every pack hit the top.
                </div>
                <div style={{ color: 'var(--sk-ink)', fontWeight: 700, marginBottom: 4 }}>The reveal</div>
                <div style={{ marginBottom: 12 }}>
                  With CUTSCENE on, your packs rip open as cards: tap to fast-forward, tap again to
                  continue, or press SKIP for the result. While the machine is still vending, the
                  big button becomes SKIP and shows all packs at once. Gold cards are the rare big
                  multipliers.
                </div>
                {/* R5 - jesse YELLOW: the help panel taught a feature the
                    screen did not have. On 360x740 (and on compact landscape)
                    slot-picking is NOT OFFERED by design - the glass hit-cells
                    would fall under the 44px touch floor - yet this section
                    still said "tap the glass", so a new player on a small phone
                    went looking for a control that was not there.

                    The section is now gated on the SAME condition that decides
                    whether the picker exists at all (`slotPickOffered`, the
                    measured canvas width), so the manual and the machine can
                    never disagree. Where it is off, one plain line says so
                    rather than leaving a silent hole. */}
                <div style={{ color: 'var(--sk-ink)', fontWeight: 700, marginBottom: 4 }}>Slot codes</div>
                {slotPickOffered ? (
                  <div style={{ marginBottom: 12 }}>
                    You can point at the shelves you want your packs pulled from. Punch a code like
                    A1, or tap the glass. It is a preference, nothing more: pick where your packs come
                    from, your odds are the same either way. Every pack is decided the moment you
                    press VEND, from the committed seed and the pack's position in your order, and no
                    slot is luckier than another. Pick fewer slots than packs and the machine fills
                    the rest itself.
                  </div>
                ) : (
                  <div style={{ marginBottom: 12 }}>
                    Slot codes are available on larger screens. They never change your odds.
                  </div>
                )}
                <div style={{ color: 'var(--sk-ink)', fontWeight: 700, marginBottom: 4 }}>Fairness</div>
                <div style={{ marginBottom: 12 }}>
                  Every machine pays 96.50 of every 100 staked over the long run. Outcomes are
                  locked the moment you press VEND: the seed hash is shown during the vend, and the
                  receipt reveals the seed and re-checks every pack on your own screen (the
                  "ROUND VERIFIED" line).
                </div>
              </div>
              </div>
              {/* R17 - item 2. THE LEGAL LINE IS CHROME, NOT CONTENT.
                  It was the last child INSIDE the scroller, so at scrollTop 0
                  it sat either under the 18px bottom fade (1366x760: 2.3px of
                  it above the scroller's own floor, washed) or 140-249px below
                  the cut edge entirely (1024x600, 360x740) - a safer-gambling
                  line that a reader has to go looking for. It is a footer of
                  the CARD now: a flex sibling under the scroller, outside the
                  mask, pinned at every scroll position by construction, the
                  same move r10 made for the close key and for the same reason.
                  String unchanged, character for character. */}
              <div className="vend-help-foot">PLAY SAFE · SET LIMITS BEFORE YOU PLAY</div>
            </Card>
          </div>
        </div>
      )}
      {/* Screen-reader phase announcements. */}
      <span
        aria-live="polite"
        style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
      >
        {/* F2: while the cutscene still holds the cards, the announcement says
            the packs are opening — it must not read the total out loud before
            a sighted player can see it. The total is announced when the reveal
            completes, on the same beat as the balance. */}
        {phaseKind === 'vending'
          ? `Vending pack ${state.dispensed.length} of ${committedCount}`
          : revealPending
            ? 'Opening your packs.'
            : settledOutcome
              ? `Tray served. Total ${formatUsdc(settledOutcome.totalPayoutLamports)} USDC.`
              : ''}
      </span>
      {/* The provider paces packs at VEND_STEP_MS; keep the import live for
          integrators reading this file (the canvas choreography fits inside). */}
      <span style={{ display: 'none' }} data-vend-step-ms={VEND_STEP_MS} />
    </div>
  )
}
