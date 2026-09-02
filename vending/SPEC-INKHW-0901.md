# SPEC-INKHW-0901 — INK HARDWARE dashboard + ink school-hall room (Tim's ruling 2026-09-01)

Winner of the 5-option round: **OPTIE 02 INK HARDWARE** (`vending-run/shots-dashboard-options/option-2.png`
— LOOK AT IT before building). Round-2 environment boards rejected as photoreal-vs-ink style clash; the
approved fix: an ink-drawn room in the mural's own language:
**`used-assets/room-templates/t10-ink-school-hall.png`** (abandoned school hallway, desaturated
grey-sepia, center third calm — LOOK AT IT too; `t11-ink-derelict-hall.png` is the spare, do not wire).

## Tim's laws (bindend, gelden ook voor elke volgende ronde)
1. **Duidelijkheid waar je op drukt** — elke pressable leest direct als indrukbaar (diepe bevel,
   duidelijke pressed-state); affordance gaat boven decor.
2. **Machine = main focus.** De achtergrond mag nooit afleiden: gedesatureerd, laag contrast,
   machine + console het enige verzadigde/scherpe. Geen felle vormen naast de machine.
3. Achtergrond-vibe: verlaten oude school — t10 levert dit; niet opnieuw interpreteren.
4. **Mobiel: GEEN machine/difficulty-rij (EASY/MEDIUM/HARD) onderaan.** Weglaten; machine wisselen
   kan via de bestaande ◀▶ turntable-pijlen. Desktop HOUDT de drie keys (als hardware-toetsen met
   LED-dot). De selector krijgt later een eigen herontwerp — nu niets nieuws verzinnen.

## Compositie-iteratie (Tim, 2026-09-01 later)
- De machine staat **in een HOEK** van de gang (twee muren), met **kluisjes direct ernaast** en een
  **open deur aan de linkerkant** van het beeld. Ronde-4 boards tonen dit; de goedgekeurde room-plate
  wordt na akkoord opnieuw gegenereerd/aangepast op deze compositie.
- **Ronde 6 (Tim, 2026-09-01 avond): de ruimte wordt een verlaten SCHOOLKANTINE i.p.v. de gang.**
  Kandidaat 6A (`vending-run/shots-dashboard-options/r6-canteen-alcove.png`): zelfde alkoof + TL,
  uitgifte-luik links, klok + krijtbord rechts, tafel/banken. t10 blijft de STIJL-referentie; de
  definitieve room-plate (t12-ink-canteen) wordt na Tims go in de 6A-compositie gegenereerd.
- **BUILD-ITEM (later, bij de game-bouw): het licht flikkert soms** — de gang-TL of het lichtpoel-
  element kort en subtiel laten dippen. Wetten: puur ambient decor, module-const timing, NOOIT
  gekoppeld aan uitkomst/waarde (RG-C5), flikkerfrequentie < 3Hz en zacht (epilepsie-wet uit de
  a11y-gate), uit onder prefers-reduced-motion.

## Build (presentation-only)
A. **Room**: vervang de actieve room-laag door t10 (cover, center-bottom anchor zoals de F9-regel).
   Houd de per-tier GLOW overlay + button-LED-dots (product-reactive: skeleton vast, accent
   reageert). De oude t7/t8/t9 blijven op disk als alternates. Machine-grounding: bestaande
   plateau/schaduw + een zachte warme lichtpoel onder de machine (statisch, RG-C5: nooit pulserend).
   Op t10's eigen vignet vertrouwen; geen extra donkere slab-veils (Tim's oude "zwart blok"-klacht).
B. **Dashboard-tokens (Card/Label/btnBase/select/CTA in VendingExperience)** — van donkere plaque
   naar CREAM ENAMEL HARDWARE, alsof het paneel uit dezelfde fabriek komt als de kast:
   - Card = crème emaille plaat (richting #EAE3D0, mag uit de kast-crème gesampled), 2px inkt-rand
     (#17191c), subtiele inzet-bevel, 2 hoek-schroeven (bestaand rivet-idioom), spaarzame inkt-
     doodle accenten (tally/hex) MAX 1 per paneel.
   - Labels = inkt op crème (donkere tekst, WCAG ≥4.5); sectiekopjes mogen op een klein donker
     naamplaatje (bestaand plaque-idioom).
   - Keys/steppers = mechanische crème toetsen: diepe bevel, duidelijke :active indruk-state,
     44px targets blijven wet.
   - **Alle geldcijfers = amber LED-look**: Geist Mono (GEEN nieuw font — brand law; LED-gevoel via
     amber #FFB63A + letter-spacing + zachte glow) op donkere inzet-wells. BALANCE-well krijgt het
     muntgleuf-detail uit het board. ≥12px (F7).
   - CTA VEND = grote industriële toets: crème kop, teal LED-ring (de marquee-neon is al cyaan —
     zelfde familie), amber LED-bedrag erin.
   - TIER_UI blijft het reactieve kanaal maar her-mapped: crème constant; per tier veranderen
     LED-seam/ring-accent + room-glow (TIDE zeegroen · STORM zilverblauw · OBSIDIAN ember-goud).
C. **Mobiel (portrait band-layout)**: zelfde hardware-tokens; EASY/MEDIUM/HARD-rij VERWIJDEREN uit
   de controls-band; vrijgekomen ruimte → grotere VEND + steppers. Geldstrip onderaan blijft exact
   (sacred anchor), nu in LED-amber op donkere well. Zero-scroll 100dvh blijft wet.

## Contracten
- Geldbestanden BYTE-IDENTIEK: vendingMath c5fe160b · vendingProvider 79a41988 · vendingAudio
  84e26afb (pins in AGENTVENDING.md) — hash vóór en na, quote beide.
- typecheck + alle vitest groen; RG-C2 net-win-goud regel onaangeraakt; RG-C5 (geen waarde-gedreven
  styling, module-const timings); slop-gate: alleen Geist/Geist Mono, geen em-dash in UI-strings.
- Paint-order les: z-index de vlakken zelf, niet alleen pointer-events. Contrast-probes:
  element-screenshot, niet viewport-clip.
- Verify op ECHTE renders (qa-real-render): eigen dev-server (hygiene-law, strictPort, NIET 5283
  als die van een ander is), shots desktop 1440×900 + 1280×800 en portrait 393×852 + 360×740 +
  412×915 + landscape 852×393, states ready/vending/settled/cutscene, in `vending-run/shots-inkhw/`.
- Product-reactive checklist (skill `product-reactive-ui`, 10 punten) als zelf-check: overlay-diff
  twee tiers → skeleton pixel-vast, alleen accenten/glow verschillen.

## D. AANGEBOUWDE ZIJCONSOLE + PER-MACHINE SKIN (Tims correctie 2026-09-02: "de betting dashboard is niet
## hetzelfde als in de preview dat het echt aan de machine zit … als ik mode verander blijft de panel in de stijl
## van de eerste machine, maar de stijlen van medium/hard zijn anders")
Bron van waarheid = `vending-run/shots-dashboard-options/option-2.png` (KIJK): het dashboard is een ZIJKAST die aan de
rechterflank van de kast vastzit — zelfde boven- en onderrand als de kastbody, eigen schroeven, gedeelde plateau-schaduw,
kast + console = ÉÉN object dat samen in de nis staat. Onderin het board de drie chips: dezelfde console her-getint per
machine (TIDE crème/teal · STORM staalblauw/indigo · OBSIDIAN zwart lak/goud) = de reactiviteitsbewijs.
1. **Desktop/landscape: de losse kaartenkolom rechts VERDWIJNT.** Alle bedieningen gaan in de zijconsole, in de
   stapelvolgorde van het board: AUTOMAT-naamplaat · BALANCE-well met muntgleuf · EASY/MEDIUM/HARD hardware-keys met
   LED-dot · PACK PRICE + PACKS blok · TOTAL / MAX WIN wells · VEND-key (teal ring, amber bedrag) · CUTSCENE-key + ?.
   Console-breedte ≈ 0.6× kastbreedte; hoogte = kastbody (BODY-rect uit de canvas, gemeten runtime); de pair (kast +
   console) staat gecentreerd in de nis; ◀▶ pijlen buiten de pair. ENTER CODE + keypad blijven onder het podium.
2. **Per-machine skin (product-reactive wet 2+5): het console-materiaal = de body-kleur van de ACTIEVE kast.** Sample
   runtime of pin per tier: TIDE = crème emaille (huidige tokens) met teal accent; STORM = zilver/staalblauw emaille
   (kast is wit-grijs met indigo swirls) met indigo/zilverblauw accent; OBSIDIAN = zwart lak (kast is zwart met gouden
   barsten) met ember-goud accent, inkt wordt crème op zwart. Amber LED-cijfers en de zwarte wells blijven CONSTANT (het
   geldanker en de leesbaarheid). Schroeven, bevel, key-vorm, layout = pixel-vast (skeleton). Wissel mee met de
   turntable-rotatie (zelfde 700ms ease als de tier-glow), ook mid-opening niet.
3. **Portrait**: het console-paneel onder de machine + de topstrip krijgen dezelfde per-machine skin; band-layout en
   geldstrip (sacred, altijd donkere well + amber) ongewijzigd.
4. **Opening**: kast staat alleen in de nis tot de dolly; de zijconsole fade-t in met `--vend-open-ui` (zoals nu het
   dashboard) maar op zijn aangebouwde plek — geen pop, geen reflow van de kast.
5. Contracten als boven; extra gates: overlay-diff per tier → alleen materiaal-kleur/accent/LED-dot verschilt, geometrie
   0px; contrast ≥ 4.5 op alle drie skins (OBSIDIAN inkt-op-zwart apart meten); overflow 0 op 1366/1280/1440/1920 +
   852×393; keypad in de vouw; 44px; no-pop 0.

## E. ALTIJD AANGEBOUWD — de band-layout gaat eruit (Tims ruling 2026-09-02: "zorg wel dat het betting dashboard
## aan de vending machine vast zit, je mag het framework omgooien")
Wet: op ELK landscape/desktop-viewport is de console fysiek aan de kastflank gebouwd (flush, chassis-slab, gedeelde
schaduw). Er is geen "band"-modus met losse kaarten meer; `MQ_BAND_LANDSCAPE` / `MQ_BAND_WIDE` / de twee DOM-kolommen mogen
verdwijnen. Portrait (≤940 breed, staand) houdt het bestaande bandpatroon (paneel ONDER de machine + topstrip + geldstrip =
ook "aan de machine", door Tim eerder goedgekeurd).
1. **De PAIR is één geschaalde eenheid.** Natuurlijke maat: kast 520×760 + naad + console (breedte uit de console-INHOUD:
   ≥ 44+well+44 stepper + plaat-padding, ~300-320px natuurlijk). Fit = uniform schalen van de pair (CSS transform of één
   `--vend-scale` waar alle maten uit afgeleid zijn) op hoogte (100dvh − chrome) én breedte; nooit de console apart smaller
   dan zijn inhoud. Hit-targets ≥ 44 CSS-px en type ≥ 11px na schaling zijn HARDE ondergrens voor de schaal.
2. **Twee console-INHOUD-tiers, gekozen op de beschikbare console-hoogte (module-const drempel), nooit op breedte:**
   FULL (zoals nu: naamplaat · BALANCE · EASY/MEDIUM/HARD · PRICE · PACKS · TOTAL/MAX WIN · VEND · CUTSCENE+? · legal) en
   COMPACT (BALANCE-well · PRICE-stepper · PACKS-stepper · TOTAL/MAX WIN · VEND · ?): tier-wissel via ◀▶ + tier-badge in een
   slimme topstrip (het portrait-idioom), CUTSCENE-toggle + legal in de topstrip/geldstrip. Skeleton binnen een tier
   pixel-vast; skin per machine ongewijzigd (sectie D).
3. **Telefoon-landscape (bv. 852×393)**: COMPACT-console aangebouwd; als zelfs COMPACT bij schaal ≥ de 44px-ondergrens niet
   in de hoogte past, is de enige toegestane fallback een "draai je telefoon"-gate (mobile-portrait-ui skill) — géén losse
   kaarten.
4. Alle bestaande gates blijven wet (hashes, no-pop, tierdiff 0, scrim uniform, ease op de curve, contrast, 44px, census,
   slop) + nieuwe: console-flush ≤1px en pair-gecentreerd in de nis op ELK viewport ≥941 breed; op elk landscape-viewport
   is `.vend-console` aanwezig en `right-edge(kast) + naad = left-edge(console)`; geen `.vend-bandcol-*` in de DOM.
