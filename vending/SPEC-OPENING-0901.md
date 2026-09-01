# SPEC-OPENING-0901 — de KANTINE-OPENING (Tim, 2026-09-01 avond) · presentation-only

Tim: "laten we met 6A verder gaan. Laten we een soort opening maken, want op de foto ziet het er
best ver uit. Misschien als je de game inlaadt zie je de full picture, het licht wat flikkert aan de
bovenkant, en dat je dan inzoomt op de game en daar verder gaat."

## Assets (gegenereerd, GOEDGEKEURDE compositie 6A, lege nis)
- `used-assets/room-templates/t12-ink-canteen-wide.png` — 2752×1536, desktop/landscape. Nis
  (binnenmaat) ≈ x 27–62 % · y 25–73 % van het beeld; TL-bak in het nis-plafond ≈ y 27 %; tweede
  TL op het zaalplafond ≈ y 2–8 %, x 35–58 %. Luik links, klok + MENU-bord rechts, stoelen + tafel.
- `used-assets/room-templates/t12-ink-canteen-portrait.png` — 1536×2752, portrait. Nis ≈ x 25–80 % ·
  y 28–70 %; TL boven de nis ≈ y 5–10 %. Vloermarkeringen waar de machine stond ≈ y 71–74 %.
  **Meet de nis-rect op de echte plate in een probe (pixel-sample de nis-randen), vertrouw de %
  hierboven niet blind.**
- t10 (schoolgang) blijft op disk als alternate; t7/t8/t9 idem. t12 wordt de actieve room voor ALLE
  drie de tiers (product-reactive: skeleton vast, per tier alleen glow/LED-accent).

## De opening (elke load; skip op elke tap/klik/toets; reduced-motion = geen opening)
Alle timings MODULE-CONST (RG-C5), puur ambient, nooit gekoppeld aan tier/uitkomst/saldo.

| beat | t (ms) | wat |
|---|---|---|
| 0 fade-in | 0–500 | zwart → de VOLLEDIGE plate zichtbaar ("full picture": `object-fit: contain`-gevoel; op 16:9 desktop mag cover ≈ contain; portrait gebruikt de portrait-plate). Ruimte DONKER: een `multiply`-scrim (rgba(8,10,14,.62)) over de hele plate; de echte VendingMachineCanvas staat al IN de nis (klein), marquee uit/dim. |
| 1 TL flikkert aan | 500–1700 | de scrim dipt in zachte stappen naar 0 (het licht "komt op"): 500→.62, 700→.30, 850→.55, 1000→.15, 1250→.40, 1450→.05, 1700→0. Tegelijk een warme lichtpoel-overlay (radial, amber rgba(255,190,110,.35)) op de nis die dezelfde curve volgt. **≤ 3 helderheidswissels per seconde en amplitude ≤ .45 (a11y flikkerwet)**; geen hard aan/uit. Marquee-neon van de machine gaat op t=1450 aan (cyaan, de bestaande marquee-glow), amber LEDs op 1700. |
| 2 dolly-in | 1700–2900 | camera zoomt op de nis: de plate + machine schalen samen (transform-origin = nis-centrum, easing cubic-bezier(.2,.7,.2,1)) tot de machine EXACT de rect heeft die hij in de normale game-layout heeft. Laatste 400 ms: dashboard/console + geldstrip faden in (opacity 0→1). |
| 3 game | ≥2900 | normale layout; de opening-laag is weg (unmount). Vanaf hier flikkert de TL af en toe subtiel (bestaand build-item uit SPEC-INKHW: interval module-const, dip ≤ .15, < 3 Hz, uit bij reduced-motion). |

Implementatie-eis: **de machine mag nooit "poppen"**. Gebruik één canvas-bron: FLIP (meet rect in de nis
vóór, rect in de game-layout ná, animeer transform) óf een dolly van de opening-laag tot de rects
gelijk zijn + crossfade ≤ 200 ms. Meet RUNTIME rects (transform-scale trap, learning 13).
Portrait: dezelfde beats op de portrait-plate; de nis vult straks de band-1 machinezone; geldstrip
(sacred anchor) faded in beat 2 in, staat op zijn vaste plek.
Skip: pointerdown/keydown → spring naar beat 3 zonder tussenstaten; `prefers-reduced-motion: reduce`
→ direct beat 3 (geen scrim, geen flikker).
Audio: **GEEN nieuwe cue in deze ronde** (vendingAudio is hash-pinned 84e26afb; een TL-buzz/neon-cue
is een aparte, latere RG-C5-ronde).

## Contracten
Zie SPEC-INKHW-0901 "Contracten": geldbestanden byte-identiek c5fe160b/79a41988/84e26afb; typecheck +
vitest groen; RG-C5; slop-gate; qa-real-render: dense frames van de opening (elke 100 ms, 0–3200 ms)
op 1440×900 + 393×852 + 360×740, VIEWED; skip-pad en reduced-motion-pad allebei bewezen met een
screenshot; shots naar `vending-run/shots-opening/`.
