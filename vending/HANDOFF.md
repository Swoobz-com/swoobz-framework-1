# HANDOFF — AUTOMAT (originals/vending) · for the next `opus`-tier orchestration session

Current model routing comes only from `~/.claude/agents/AGENTS.md` §1. The launcher maps aliases per native/fleet mode; do not auto-substitute a concrete model ID.

**⚡ START HERE (2026-09-03 avond, Fable 5.1 orchestrator-sessie r18→r21 + CMO-zip) — lees dít blok, dan de LAATSTE blokken helemaal
onderaan (BOUWRONDE 18 → DESKTOP-AUDIT → 19 → 19b → AUTISK RE-MEASURE → 19c → 20 → 21 → STATIC HOSTING ZIP). Het oudere ⚡-blok
daaronder (3 sep 06:03) is de eindstand van de presentatiebouw r1-r17 en blijft geldig voor alles wat hier niet genoemd wordt.**

### Stand: originals HEAD `bcce858` (+HANDOFF). Alles gecommit, alle gates groen, geldbestanden byte-identiek (c5fe160b · 79a41988 · 84e26afb).
Tims drie opdrachten van vandaag zijn gebouwd en door hem gezien in screenshots:
1. **Knoppen zoals de preview** (`vending-run/shots-dashboard-options/option-2.png` = Ink Hardware, Tims gekozen richting): r18 — elke key
   (.vend-hwkey/.vend-key/.vend-cta/.vend-collect) is een verhoogde mechanische keycap per skin (`--sk-cap-edge`/`--sk-cap-contact`,
   CAP_DROP_PX 4, CAP_SINK_PX 2 op :active, 3px speculaire lip — GEEN witte wash, die zakte OBSIDIAN-labels naar 3.08:1), LED-lampjes in
   counterbore, wells met 1px bezel. Contrast worst TIDE 12.58 · STORM 8.69 · OBSIDIAN 10.79.
2. **Pack price intypen**: r18 `<input inputMode=decimal aria-label="Pack price" class=vend-priceinput>` (Enter/blur commit, Escape revert
   via ref, komma ok, cent-vloer); r20 **cap verwijderd op Tims woord** — enige grens = provider `wagerReducer` 0.10..balance. Daarom
   fit-to-well (`useFitRun`/`MoneyLed`/`FitLine`: canvas measureText in LAYOUT-px, vloer 11px, daaronder K/M/B-vorm): 1024×600 toont
   TOTAL `20.0K`/MAX WIN `20.0M`, 1366×768 CTA-well `20.0K`, alle andere folds volle cijfers.
3. **Desktop: "heel veel ruimte, alignment niet goed"** → autisk-audit (console-grid was exact; fouten zaten BUITEN de pair) → r19/19b/19c:
   kast-cap 520→780 (`CAB_CSS_MAX_PX`, canvas supersampled), verticaal gecentreerd waar het gratis is, nis-ratio-vloer .80, console in
   6 GROEPEN (`ConsoleGroup`, `.vend-console-air` cap .09×cab, nameplate op de top-schroeven / foot op de bodem), verzonken PRICE/PACKS/
   TOTALS sub-plaat, gelijke TOTAL/MAX WIN, pijlen 8px van de pair op de machine-midlijn (ook compact-tier, freeze alleen voor die 2 boxen
   opgeheven), type schaalt `--vend-ts` tot 1.3× op 780, settled-bon schaalt mee (card→plateau 0.2403·cab). Portrait + compact A/B 0 boxes.
   **De derde plaat (r19) is op Tims ruling WEER WEG (r21: "niet heel mooi, graag in betting dashboard")**: SLOT CODE is nu een sub-plaat
   IN de console tussen geld-sub-plaat en VEND, op folds met cab ≥ 655 (`KEYPAD_CONSOLE_MIN_CAB`, gemeten: 1920×1080 + 2560); laptop-folds
   (1440×900, 1366×768) houden de code-band ONDER de machine op pair-breedte en betalen daar ~97px kast.
4. **CMO-zip**: `swoobz-games-export/swoobz-games-export/AUTOMAT-static-2026-09-03.zip` (69.5 MiB) — recept onderaan; te groot voor
   chat-levering (30 MiB-limiet), Tim heeft het pad.

### Tim-calls die OPEN staan (vraag ze in deze volgorde; elk verandert wat er gebouwd wordt)
- **Laptop-folds (1366×768 / 1440×900)**: één-regel code-band (readout + 9 keys op één lijn, ~50px i.p.v. 142) zodat de kast daar zijn
  maat terugkrijgt? Of de compact keypad accepteren? (r21 OPEN 1.)
- **Compact-tier (<768px hoog, bv. 1280×720, ongemaximaliseerd venster) heeft GEEN slot-picker** (C10). Tim begreep het niet; uitgelegd
  op 3 sep: speler krijgt daar random slots, odds identiek. Acceptabel of keypad-rij eronder (~50px)?
- **LAST VENDS** heeft geen thuis in de 1080p-console (cab 665 < `HIST_IN_FOOT_MIN_CAB` 690); de bon toont de ronde. Laten?
- Tim-calls **a-o** uit het oudere ⚡-blok staan nog allemaal (zij-machines, COLLECT/MAX WIN-copy, opening-audio, USDC op compact, …).
- (p) typ-cap en (q) derde plaat zijn DICHT (r20/r21). (h) 1366×768-keypad was dicht in r19 maar is met r21 weer de band → valt onder de
  eerste bullet.

### Wat de volgende sessie WEL kan doen zonder Tim
- Kleine restanten uit r21: 0/3-teller `#b7c1d0` op crème ≈1.6:1 (a11y-nit → well-amber token); READY→SETTLED verschuiven groepen op de
  airs als een history-rij mount (2560 dy −26) → history-rij reserveren; r18-worst `ctaScroll=1` op cab-354 folds in het 20M-worst-case
  (pre-existing); bon-top mid-rij B (shelf-lijn kost −14% hoogte, gedocumenteerde keuze).
- Blinde QA-vloot op HEAD (autisk laatste re-measure was op r19b; r19c/r20/r21 alleen orchestrator + codotty-gates): autisk desktop
  (`vending-run/_autisk-desk-*.mjs` + `shots-audit-desktop-r19b/` als vergelijk), jesse comprehension op de console met SLOT CODE-groep,
  swoobz-brand-cohesion-qa (Probe 11 slop-gate: 0 flags op 273 strings vandaag), mobile-touch op de frozen tiers.
- WebP-conversie van room-plates + skin (71 van de 72 MB in de zip) — code-wijziging in de loaders, ~5× kleinere zip.

### Learnings van vandaag (gebankt: global memory `subagent-api-cutoff-handoff`, AGENT_MEMORY LCENTRECOST/LFITLAYOUTPX/LFLOORMEASURE)
- **API-cutoffs (529/500) op een dikke agent**: na 2× niet meer resumen — `git diff --stat` + tsc checken, en een VERSE agent (ander
  model) briefen met "de werkkopie is je spec" + zijn gate-scripts; orchestrator-correcties in die brief vouwen. Werkte in één pass.
- **Geen backticks in de CSS-template-literal**, ook niet in een comment (29 JSX-fouten 1400 regels verderop). Drie keer gebeten vandaag.
- **Centreren mag de kast nooit verkleinen** (LCENTRECOST): Tims klacht was lege ruimte; een marge die uit het hoogtebudget komt werkt
  ertegen. Centreer-marge = `max(0, min(M, 100dvh−chrome−canvasH))`, alleen gratis slack.
- **Fit-to-well meet in layout-px, niet bbox** (LFITLAYOUTPX): tijdens de opening-dolly is de bbox geschaald → font fitte te klein en bleef.
- **Drempels meten, niet rekenen** (LFLOORMEASURE): de keypad-in-console-drempel was op breedte 544 maar op hoogte 655 (foot comprimeert
  eerst, `flex 0 1 auto`); "fit" = scrollHeight ≤ clientHeight ÉN foot-kinderen passen in de foot.
- **Gates meten pin-fout, niet ratio**: alle nis-gates waren groen terwijl de nis 2.1× de machine was (cover-clamp). Ratio-gate toegevoegd.
- **Screenshots "committed" waren mid-edit** (input toonde draft, TOTAL oud): commit-claims altijd zelf her-draaien (price-gate 18/18 op 5294).
- **Statische build**: runtime-image-paden zijn absoluut (`/skin/…`) → in de dist-kopie relatief sed'en, bewijzen onder een subpad.
- Opus-endpoint was vanavond onstabiel; Fable-agents liepen door. Codotty-rondes van ~300k tokens zijn de grens — knip eerder.

### Run-book (ongewijzigd, kort)
Tims server = 5283 (NOOIT aanraken; `npm run dev` in vending-run) · orchestrator 5294 · QA/codotty 5295-5299, altijd `--strictPort`, eigen
PID killen. `npx tsc --noEmit` + `npx vitest run` (37/37) VANUIT `vending-run/`. Gate-bibliotheek: `_orch-r5-gates.mjs` (42 rijen),
`_orch-r5-tierdiff.mjs`, `_codotty-r20-ab.mjs` (portrait+compact A/B tegen een HEAD-kopie `_r21-head.html`), `_codotty-r18-cap/-price/
-worst.mjs`, `_codotty-r19b-groups/-type.mjs`, `_codotty-r19c-settled/-20pack.mjs`, `_codotty-r21-keypad/-keys.mjs`, nopop. Stale-module
law: marker van je laatste edit in de geserveerde bundle checken vóór een gate telt. Makers committen nooit; commit in de nested
`originals/`-repo met HANDOFF-blok erbij. Shots per ronde in `vending-run/shots-r<N>/`.


**⚡ START HERE (2026-09-03, orchestrator-sessie 1 sep 20:50 → 3 sep 06:03): DE PRESENTATIEBOUW IS KLAAR — autisk GO
op bouwronde 16, ronde 17 = polish, originals HEAD 29bc41c. Lees dít blok, dan het EINDSTAND-blok HELEMAAL ONDERAAN
(BOUWRONDE 17) en de QA-logs daarboven; de 🟧/🟨-blokken hieronder zijn de ONTWERP-geschiedenis van 1 sep.**

### Wat er staat (gebouwd in 17 codotty-rondes, elk orchestrator-geverifieerd + gecommit; geldbestanden byte-identiek)
- Kamer = kantine-plate `t12-ink-canteen-wide.png` v2 (zonder klok) + portrait-plate, lege nis; de live canvas-kast staat erin.
- Opening (SPEC-OPENING-0901): zwart → TL flikkert aan (≤.40/stap, clamp, load-time assert) → dolly met de kast op het
  alkoof-midden → console komt via OPAKE wipe → pair centreert; CLICK/TAP TO SKIP, reduced-motion = geen opening, no-pop 0.00.
- Console ALTIJD AAN DE KAST (SPEC-INKHW sectie D+E, Tims ruling): FULL-tier ≥768px hoog, COMPACT-tier eronder (topstrip =
  header-rail van de pair); per-machine skin TIDE crème/teal · STORM staalblauw · OBSIDIAN zwart lak; amber LED-wells constant;
  700ms `@property`-ease op de turntable-curve; uniforme reveal-scrim; chassis-slab in de naad; code-panelen op de pair-as.
- Portrait = bestaand bandpatroon (paneel onder de machine, topstrip met tier-badge, geldstrip, safe-area). Phone-landscape
  (852×393 e.d.) = gestileerde rotate-gate (arithmetisch: console ≈ .356×hoogte).
- Gates (alle groen, alle in `vending-run/_orch-r*.mjs` + `_autisk-r*.mjs`, must-fail controls): `_orch-r5-gates` (15 folds ×
  ready/vending/settled + help + rotate), tierdiff 0.00, nopop 0.00, ease/scrim, headed scrollbar-gate, a11y 45/45, census 0
  sub-11px, slop 0, separator-gate 0. Gates draaien vanuit `vending-run/`, headed voor overflow, op `vite preview` met marker-check.

### TIM-CALLS (a-o) — beantwoord deze eerst; samen = één copy/art-ronde (themotty/artotty) + korte QA
a. Zij-machines van de turntable staan buiten de nis met lichtgevende marquee: cullen / dimmen / laten?
b. Settled-bon + cutscene-SKIP: donker Glass-Box-register houden (brand-QA) of crème hardware (autisk/jesse)?
c. "MAX WIN" → "PAYOUT CAP"?   d. "COLLECT" → "DONE"/"NEXT VEND" (saldo is al bijgewerkt vóór de knop)?
e. Geluid bij de opening (TL-buzz/neon) als aparte audio-ronde met re-pin?
f. "GOLD VEND" als kop boven NET +0.25: drempel of andere kop?   g. "CUTSCENE · ON" → "PACK OPENING · ON"?
h. Desktop keypad op 1366/1280 toont 3 van 5 kolommen (past niet bij 44px): ~36px keys of cijferrij weg <1440?
i. LAST VENDS alleen bij ≥1000px hoog: in de bon of van desktop af?
j. Statusband onder de kast = enig donker glas onder crème chassis: crème maken of bewust laten?
k. ENTER CODE-readout blijft in de donkere band (crème kost slot-pick op 1366×768).
l. Phone-landscape heeft geen spel, alleen de rotate-gate. Akkoord?
m. Portrait toont nergens de 1-in-N goudkans.   n. STORM-caption op 852×393 = 3.75:1 (kleurregister).
o. Op compact verdwijnt de muntgleuf uit het saldo tenzij "USDC" daar weg mag.
Ongetest door iedereen: echte iPhone safe-area (`env()` = 0 in desktop Chrome).

### Run-book (kort)
Tims server = 5283 (NOOIT aanraken); orchestrator 5294, preview 5296, QA 5295-5299; `cd vending-run && npx vite --port N
--strictPort` detached; `npx tsc --noEmit` + `npx vitest run` (37/37) vanuit `vending-run/`; hashes vendingMath c5fe160b ·
vendingProvider 79a41988 · vendingAudio 84e26afb; makers committen nooit; commit in de nested `originals/`-repo.

## 🟧 SESSION 2026-09-01 (avond) — RONDE 6: DE SCHOOLKANTINE · zero-context brief

Tim vroeg: "vending machine kunnen we het in een kantine doen ipv een school hal?" → ja, en
het is sterker (in een kantine HOORT een automaat; product-reactive "het hoort hier" zonder
uitleg). Ronde 6 gedraaid: zelfde stijl-ankers (r5-alcove + option-2 + t10 als
`image_references`), alkoof-compositie van 5B behouden, alleen de ruimte = verlaten
schoolkantine.
- `vending-run/shots-dashboard-options/r6-canteen-alcove.png` — **KANDIDAAT 6A**: nis in de
  achterwand + TL erboven, uitgifte-luik met dienbladrail links, klok + MENU-krijtbord rechts,
  gestapelde stoelen + lange tafel met banken; center rustig; mobiel correct (geen tier-rij).
- `r6-canteen-dusk.png` — 6B: brede kantine bij schemer (ramen links, uitgiftebalie met
  vitrine rechts, tafels voor); sfeer-rijker maar drukker; mobiel week af (board-fout).
- Artifact-pagina bijgewerkt (ronde 6 bovenaan, advies → 6A):
  https://claude.ai/code/artifact/48cc8d22-5129-4540-843c-c69a912cd7f0
- Higgsfield: 454.63 → ~446.63 (8 cr: 4 nuttig + 4 verspild — eerste batch ging ZONDER
  `medias` weg; 1 job failed, 1 generiek board weggegooid). **Learning: check het medias-blok
  vóór submit; nano_banana_pro accepteert alleen rol `image_references`.** Fresh uploads
  gedaan (media-ids 8a8da12a r5-alcove · e4107d52 option-2 · 326cce46 t10) — herbruikbaar
  voor de definitieve plate.
- SPEC-INKHW-0901.md: kantine als omgeving toegevoegd onder "Compositie-iteratie" (t10 blijft
  de STIJL-plate; de definitieve room-plate wordt in de 6A-compositie gegenereerd na Tims go).

### UPDATE (zelfde avond): TIM GAF GO OP 6A + vroeg een OPENING
Tim: "laten we met 6A verder gaan, laten we een soort opening maken want op de foto ziet het er
best ver uit — als je de game inlaadt zie je de full picture, het licht flikkert aan de bovenkant,
en dan zoom je in op de game en gaat daar verder." Ook: voor de product-reactive skill zijn
ronde-1 opties 1 en 4 de beste "samenkomers" → als kalibratie-voorbeeld in de skill gezet
(stormforge 522e49a).
- Plates gegenereerd (4 cr, LEGE nis — de echte canvas-machine komt erin):
  `used-assets/room-templates/t12-ink-canteen-wide.png` (2752×1536) + `t12-ink-canteen-portrait.png`
  (1536×2752), gekopieerd naar `vending-run/public/room-templates/`. Beide VIEWED: nis leeg, TL in
  het nis-plafond (wide) / boven de nis (portrait), luik links, klok+MENU rechts, stoelen/tafel.
- `SPEC-OPENING-0901.md` = de opening (beats-tabel, flikkercurve ≤3Hz, FLIP/dolly zonder pop,
  skip, reduced-motion, geen nieuwe audio-cue).
- BOUWRONDE 1 (codotty, opus) gedispatcht: room t12 + opening. Bouwronde 2 = Ink-Hardware
  dashboard-tokens + mobiele tier-rij weg (SPEC-INKHW B/C). Daarna blinde QA-vloot.

### BOUWRONDE 1 = GECOMMIT (8454d14) — onafhankelijk geverifieerd
Alleen `VendingExperience.tsx` (+552/−55). Hashes byte-identiek (c5fe160b/79a41988/84e26afb), tsc 0,
vitest 37/37 (LET OP: gates draaien vanuit `vending-run/`, niet vanuit `originals/vending/` — daar
faalt vitest vals). Opening: één camera (`cameraAt`, transform op room-wrapper + .vend-stage, u=1 =
identiteit → hand-over delta 0 px op alle viewports, gemeten met `_orch-nopop.mjs`); flikkercurve
her-getimed t.o.v. de spec-tabel (die had 5 wissels/s → wet-breuk): max 2 wissels per seconde,
idle-dip .118, reduced-motion 0 wissels. Nis-rects pixel-gesampled (wide .3201/.5999/.2572/.7214,
portrait .2441/.7969/.2769/.6973) — canvas-machine valt op alle viewports IN de nis. Frames in
`vending-run/shots-opening/` (99 dense + skip + reduced + states), door orchestrator BEKEKEN.
Residuen → ronde 2: (1) flankerende turntable-machines steken tijdens de wide beat buiten de nis
(lees: drie machines in één nis); (2) rust-framing desktop is ~2× close-up, klok groot achter het
dashboard; (3) portrait-nis leest in rust nauwelijks (zij-machines dekken de posten).

### BOUWRONDE 2 GEDISPATCHT (codotty, opus): SPEC-INKHW B+C + residuen
Cream-enamel dashboard-tokens, amber-LED geldcijfers (Geist Mono), mobiel tier-rij WEG, zij-machines
faden mee met het dashboard in de laatste 400 ms van de dolly, klok-conflict oplossen via
plate-anchor (nooit machine-resize). Shots → `vending-run/shots-inkhw/`.

### Volgende stappen
1. Ronde 2 verifiëren (hashes, gates 2× vanuit vending-run, shots VIEWEN, tier-overlay-diff) → commit.
2. Blinde QA-vloot: autisk (pixel, opening-frames + dashboard) · swoobz-mobile-touch-qa (360×740!) ·
   swoobz-brand-cohesion-qa (product-reactive gate + slop) · swoobz-rg-c5-qa (flicker/opening) ·
   jesse. Daarna snapshot + push.
3. Tim laten kijken: opening op 5283 (`npm run dev` in vending-run) — vraag hem specifiek naar de
   rust-framing (close-up) en of de TL-buzz/neon-cue als audio-ronde gewenst is (re-pin nodig).
2. Definitieve room-plate genereren in die compositie, desktop-breed, center-kalm, machine-zone
   leeg → `used-assets/room-templates/t12-ink-canteen.png`; spec bevriezen.
3. Daarna de codotty-bouwloop + blinde QA-vloot zoals in het 🟨-blok stap 3-4.


## 🟨 SESSION 2026-09-01 (middag) — PRODUCT-REACTIVE SKILL + 5 DESIGN-RONDES · zero-context brief

### Wat er is gedaan (in volgorde)
1. **Skill `product-reactive-ui` gebouwd en global** — uit Tims twee referentie-decks in
   `automat/referencebetting dashboard coming together/` (ref 1 Frosti Pops · ref 2 Gaudí
   Living; de xlsx in ref 1 is LEEG, Tim leverde de echte video-prompt later in chat en die
   grammatica staat als "generation recipe" ín de skill). Bron
   `stormforge/.claude/skills/product-reactive-ui/` (commits ab1e3b7 · 413f651 · c46a80f),
   junctioned naar `~/.claude/skills/`. Kern: fixed skeleton / living skin · product =
   palettebron · ÉÉN chrome-materiaal · sacred money strip · 10-punts binaire QA-checklist.
   **NOT-A-RULEBOOK-blok** (Tims correctie): referentiestijl nooit kopiëren; enige verdict =
   "komt het hele plaatje + background samen tot één geheel dat bij DÍT spel past".
2. **Hardcoded in QA**: `swoobz-brand-cohesion-qa` (mandatory gate), art/
   `end-to-end-cohesion-reviewer` (Axis 7), `swoobz-game-qa-orchestrator` (routing),
   stormforge `cohesion-review` skill (checklist-rij). Allemaal met dezelfde scope-waarschuwing.
3. **Vijf ontwerp-rondes** voor het betting dashboard + achtergrond (alles in
   `vending-run/shots-dashboard-options/` + MANIFEST.md per ronde, en gepubliceerd op de
   artifact-pagina "AUTOMAT Dashboardronde"
   https://claude.ai/code/artifact/48cc8d22-5129-4540-843c-c69a912cd7f0 — zelfde link
   her-publiceren = updaten, `ctrl+]` heropent):
   - R1 (5 boards, 10cr): vijf richtingen → **Tim koos OPTIE 02 INK HARDWARE** (dashboard als
     fysiek machinepaneel: crème emaille, schroeven, mechanische toetsen, amber LED dot-matrix).
   - R2 (3 boards, 6cr): fotoreal verlaten-school kamers → **afgekeurd: stijlbreuk** (zie
     learnings). Tims wetten hier geformuleerd (staan ook in het ➡️-blok hieronder).
   - R3 (2 plates + 2 boards, 8cr): room OPNIEUW getekend in de mural-inktstijl →
     `used-assets/room-templates/t10-ink-school-hall.png` (goedgekeurde stijl; t11 reserve) —
     dit LOSTE de stijlbreuk op; Tim: "de stijl komt al in de buurt".
   - R4 (2 boards, 4cr): Tims compositie (hoek + kluisjes + open deur links) → hoek-naad stond
     áchter de machine = "onnatuurlijk"; 4B brak uit het board-formaat maar is de beste
     SFEER-referentie (gloeiende machine in perspectief).
   - R5 (2 boards, 4cr): fix → 5A hoek zichtbaar NAAST de machine + contactschaduw ·
     **5B DE ALKOOF (kandidaat-ontwerp)**: machine in een eigen nis in de wand, werkende
     TL-bak erboven (= het latere flikker-licht), deur links, kluisjes rechts.
4. **Codotty-implementatie was gestart en is GESTOPT + TERUGGEDRAAID** (Tim: "eerst het
   ontwerp, niet gelijk inbouwen"). `git checkout -- vending/VendingExperience.tsx` in de
   originals-repo (nested repo top = `swoobz-games-export/originals/`, HEAD e59a977;
   `originals/` is ge-gitignored in de export-root-repo). **Er is NIETS ingebouwd.**
5. `SPEC-INKHW-0901.md` (naast deze file) = de complete build-spec, al bijgewerkt met de
   hoek/alkoof-iteratie + het flikker-licht build-item. Wordt build-klaar zodra Tim een
   compositie approvet.

### Tims rulings van vandaag (wet, samengevat)
Ink Hardware wint · duidelijkheid waar je op drukt boven decor · machine = main focus,
achtergrond leidt NOOIT af · vibe = verlaten oude school · mobiel GEEN machine/difficulty-rij
onderaan (selector wordt later ANDERS verwerkt; wisselen kan via de ◀▶-pijlen; desktop houdt de
drie keys) · machine moet NATUURLIJK in de hoek staan (→ alkoof) · later in de build: het licht
flikkert soms (subtiel, <3Hz, puur ambient, module-const, uit bij reduced-motion — staat in de
spec) · geen tier-legend-chips op mobile boards.

### Learnings (nieuw, banked)
- **Fotoreal kamer × inkt-machine = stijlbreuk die nooit samenkomt.** De omgeving moet in de
  ILLUSTRATIETAAL van het product getekend zijn (zelfde lijnvoering, gedesatureerd zodat het
  product de enige verzadigde laag is). Dit is de praktische kern van `product-reactive-ui`
  wet 3 toegepast op de KAMER i.p.v. de chrome.
- **Wand-naad achter het product = zwevend gevoel.** Hoek-composities: naad zichtbaar NAAST
  het object + contactschaduw, of geef het object een eigen nis (alkoof) — de alkoof is het
  sterkste "het hoort hier"-antwoord.
- **Concept-boards met veel UI-tekst garblen** (TASY/USBC/VENOS) — dat zijn artefacten;
  beoordeel de RICHTING, zet echte tekst pas in de build. Eén board per ronde kan uit het
  gevraagde formaat breken; dan is het geen UI-board meer maar mogelijk wél sfeer-materiaal.
- **Presigned upload-URLs NOOIT overtikken** — één verwisselde letter = HTTP 400; vraag een
  verse URL en kopieer exact (of schrijf hem programmatisch weg).
- **Een gestopte maker-agent laat halve edits achter**: check na elke TaskStop de working tree
  (hier: nested repo `originals/` — 415 regels teruggedraaid) vóór je verder gaat.
- Higgsfield-ledger vandaag: 486.63 → ~454.63 (10+6+8+4+4 = 32 cr aan boards/plates).

### Volgende stappen (in volgorde)
1. **Tims go op de compositie** (kandidaat: 5B alkoof; alternatief 5A). Toon hem de artifact-
   pagina; eventueel 1 verfijningsronde (bv. alkoof + nachtgloed-variant van 4B).
2. Na akkoord: **de definitieve room-plate genereren in de 5B-compositie** (desktop-breed;
   check center-kalm + machine-zone leeg) en de spec bevriezen.
3. **Codotty-bouwloop starten** per SPEC-INKHW-0901.md (presentation-only; geldbestanden
   byte-identiek c5fe160b/79a41988/84e26afb; typecheck+tests 2×; portrait-gates; shots naar
   vending-run/shots-inkhw/). De oude gestopte run is waardeloos — vers briefen.
4. **Blinde QA-vloot**: autisk (pixel) + swoobz-mobile-touch-qa + swoobz-brand-cohesion-qa
   (draait nu automatisch de product-reactive gate) + jesse comprehension; daarna
   snapshot + commit in de originals-repo.
5. Nog open uit eerdere sessies: keypad-onder-de-fold call · tier-art floor-line regen ·
   ROOT-repo 3.45GiB push (Swoobah-sessie) · mobiele machine-selector HERONTWERP (Tims
   "anders verwerken" — nog geen design).

**State at handoff (2026-09-01, HEAD 75e0fe6 pushed, all gates green):** one
day shipped three rounds — single-screen portrait (95d2198), player-feedback
F1-F10 (dc3f508: money-first, suspense-mask, rip-choreografie, 5 nieuwe
audio-cues met her-gepinde hash, LED-codepaneel + desktop keypad, favicon),
en de autisk overlap-sweep tot OVERLAP-VRIJ (c7aabab). Elke ronde:
codotty-maker → blinde QA → orchestrator-commit; geldbestanden byte-identiek
door alles heen (vendingMath c5fe160b / vendingProvider 79a41988 /
vendingAudio 84e26afb, RG-C5-attested). Slop-gate is nu wet (AGENTVENDING +
brand-QA Probe 11). Session-learnings staan per blok hieronder; de
duurzaamste drie: (1) verifieer op GESTRESTE viewports (360×740, dvh-krap) —
referentie-viewports logen twee keer; (2) paint-order ≠ hit-order — een
pointer-events:none-fix laat een element nog steeds fout SCHILDEREN; (3) een
probe die de binnenste span meet onder-rapporteert blok-occlusie — en wie een
defecte probe kopieert, erft de blinde vlek.

## 🟦 SESSION 2026-08-31 (later) — PLAYER-FEEDBACK ROUND F1-F10 (HEAD dc3f508, pushed)

Source of record: `automat/New Games feedback.docx` at the export root (Tim's
notes + a tester review + a Discord quote; the `automat/` folder is otherwise
an EMPTY deploy shell — canonical source stays HERE). Spec: `SPEC-FEEDBACK-
0831.md`. Built in three codotty rounds (A: F1-F3+F6-F10 · B: F4-F5 ·
C: QA-finding fixes), QA fleet: mobile-touch **ATTESTED FOR SHIP** · rg-c5
**PASS 6/6** · brand+slop **ATTESTED** (0 slop flags, 100% Geist census).

What shipped: money-first display everywhere (F1) · balance/aria/history
suspense mask until reveal (F2, provider untouched) · GOLD VEND / PAID OUT /
NO RETURN eyebrow + NET hero (F3, RG-C2 symmetric) · rip anticipation/
hit-stop/gold-freeze/dud-deflate (F4) · FIVE new zero-param class-keyed audio
cues + gold cue moved to the gold card's LANDING (F5 — **vendingAudio
re-pinned 8609c589→84e26afb, RG-C5 attested**; the pin + cue count live in
AGENTVENDING.md) · plaque LED code panel + desktop A-D/1-5 keypad (F6, FIFO
identical, keyboard support) · ≥12px labels + re-measured contrast (F7) ·
LAST VENDS inside the desktop fold (F8) · tier backdrops normalized
cover/center-bottom (F9) · AUTOMAT favicon (F10, in vending-run/index.html —
committed in the ROOT repo, see open item 4).

### Overlap-sweep addendum (same day, HEAD c7aabab, pushed — OVERLAP-VRIJ)

Tim asked "qa test of niks geks overlapt" → full autisk matrix (5 viewports ×
7 states) found 1 blocker + 7 clear defects; 3 codotty rounds + 2 blind autisk
re-verifies closed ALL of them (see the commit message of c7aabab for the
list). Highlights a fresh session must know:
- **Cutscene card faces now size from the card box with a worst-case character
  budget from the bet** (class-uniform per spread — RG-C5). The old
  `Math.max(15, …)` floor was how landscape escaped containment.
- **Payout ribbon is clamped below the grid** via measured budgets
  (ResizeObserver on ribbon+header; levers: row gap → card box → top clamp).
  The rip box was measured ONCE at mount before (12-16px stale) — now observed.
- **Settled panel** = internal scroller + COLLECT pinned as a SIBLING (probes
  that parent-walk from COLLECT to the scroller are stale: ov3/ov4).
- **Provider "reset on rotate" is a PHANTOM**: only Chrome devtools' isMobile
  emulation TOGGLE reloads the document; real rotate/resize keeps state
  (window-marker proof in shots-fb-d). Don't "fix" it again.
- **Probe lesson (banked in slot-rnd AGENT_MEMORY): a probe that measures the
  innermost span under-reports block occlusion** — `_autisk-r3-block.mjs` is
  the block-level ribbon measure of record; copying a defective probe inherits
  its blind spot (codotty's fbe-settle3 clone repeated R2's mistake).
- Landscape 852×393 receipt line reads "✓ VERIFIED · RECEIPT" (182px column);
  portrait/desktop keep the full string (journey gates assert the literal).
- `.impeccable/config.json` now carries shared Geist/Geist Mono waivers for
  the overused-font detector (brand standard).
Backlog uit deze sweep: 6px card type op 852×393 (cutscene-kolom structureel
smal — layout-item, laag) · torn-lip asset heeft een rechte snijrand (art) ·
zij-machine tekstflarden op 412 (smaak, artotty).

## ➡️ BETTING-DASHBOARD UI REFERENCE (Tim, 2026-09-01) — REFERENCE LANDED, SKILL SHIPPED 2026-09-01 (later)

**STATUS UPDATE (2026-09-01, orchestrator session):** Tim delivered the references in
`automat/referencebetting dashboard coming together/` (`ref 1` = Frosti Pops product-UI
frames, `ref 2` = Gaudí Living frames; the xlsx in ref 1 is EMPTY — the usable text
"prompt" is `automat/New Games feedback.docx`, the F-round notes). Per his instruction the
STYLE was not copied; the *grammar of coming-together* was extracted into a new global
skill **`product-reactive-ui`** (source `stormforge/.claude/skills/product-reactive-ui/`,
junctioned into `~/.claude/skills/`, stormforge commit ab1e3b7): fixed skeleton / living
skin, product-as-palette-source, ONE chrome material incl. type-fill, constant stage +
reactive backdrop, selection wears the theme, neutral base majority, sacred brand/money
anchors + a 10-point binary QA checklist. HARDCODED into QA: `swoobz-brand-cohesion-qa`
(mandatory Product-Reactive Cohesion gate), `end-to-end-cohesion-reviewer` (new Axis 7),
`swoobz-game-qa-orchestrator` (routing gate), and slot-side `cohesion-review` skill
(checklist row). **STILL OPEN → step 3 below: IMPLEMENT on AUTOMAT** (codotty,
presentation-only, hash-proof + portrait gates), guided by the skill's AUTOMAT section:
skeleton in machine-material, money strip never re-themes, per-pack reactive accents.

**TIM'S RULING (2026-09-01, na de 5-opties-ronde in `vending-run/shots-dashboard-options/`
+ artifact 48cc8d22):** winnaar = **OPTIE 02 INK HARDWARE** (dashboard als fysiek
machinepaneel: emaille staal, mechanische toetsen, amber LED dot-matrix cijfers). Zijn
wetten voor ALLE volgende generaties/implementatie: (1) **duidelijkheid waar je op drukt**
— pressable affordance gaat boven decor; (2) **main focus = het product** (de machine),
de achtergrond mag NOOIT afleiden; (3) achtergrond-vibe = **de vending machine staat in
een oude school / verlaten gebouw**, gedimd/gedesatureerd, machine spotlit als helderste
object; (4) **mobiel: GEEN machine/tier-knoppenrij (TIDE/STORM/OBSIDIAN · EASY/MEDIUM/
HARD) onderaan** — die selector wordt later ANDERS verwerkt, laat hem weg tot dat ontwerp
er is.

**THE STANDING ASSIGNMENT (original brief).** Tim's correction after the 5 concept-boards:
those went too broad ("i was just talking about the ui not the vending
machine ui — as in betting dashboard font etc"). The target is the BETTING
DASHBOARD layer specifically: the bet/controls surface, its typography,
number styling, panel treatment — NOT the machine/scene art direction.

Tim will open the next session by naming **a folder + reference picture(s)**.
The job, in order:
1. **FIND AND VIEW the reference first** (his art-direction cadence: he drops
   references and names them — never act before you've looked; videos get
   frames via ffmpeg `fps=2,scale=520:-1`).
2. **ANALYSE it into a spec**: extract the dashboard grammar (type faces/
   weights/sizes/tracking, number treatment, panel materials, spacing rhythm,
   button/stepper shapes, how money values read) — concrete tokens, not
   adjectives. Related skills to load: `dashboard-ui-as-world` (UI belongs to
   the world, not a bolted bar) + `mobile-portrait-ui` (the portrait gates
   below are LAW) + the slop-gate (brand fonts are currently Geist/Geist Mono
   per Tim's standard — if the reference implies a different face, that is a
   TIM DECISION to surface, not to make silently).
3. **IMPLEMENT on AUTOMAT** (codotty, presentation-only, the usual hash-proof
   + portrait-gate + QA-fleet loop in this file).
4. **MAKE A SKILL of the method** — Tim: "analyse and implement and make a
   skill". Durable home per SAVE-GLOBAL law:
   `C:\Users\Erstr\stormforge\.claude\skills\<name>\SKILL.md` (+ it junctions
   into `~/.claude/skills/` automatically; commit in stormforge). The skill =
   the reusable recipe: reference → dashboard-grammar extraction → token
   spec → implementation checklist → QA gates, so EVERY game can get the
   same dashboard treatment.

Context for that session: the 5 Higgsfield boards in
`vending-run/shots-ui-concepts/` (diegetic/minimal/alley/terminal/collector)
remain useful as SCENE-direction material but answered the wrong question —
do not re-pitch them as the dashboard answer. Balance was 486.63 cr after
those boards (10 cr spent).

Open items / Tim calls:
1. Desktop keypad sits below the 1280×800 fold (LED readout is in-fold;
   holding the keypad in-fold costs 25% cabinet). Discoverability call.
2. Baked-art deltas across tiers (floor line 83.2/78.4/80.7% of image
   height; TIDE has lit cream side-walls) — art REGEN item, no credits spent.
3. Backlog: 10px on-glass A1..D5 slot tags (pre-existing) · aria-live chip
   concat "0.250.25x" (route to a11y) · `_qa-bv2-journey.mjs` asserts the
   old "Clear slot selection" aria-label (now "Clear slot codes") — stale
   gate, fix the probe · landscape docH 618>393 stays the accepted baseline.
4. ROOT repo (export dir) branch `swoobah/mobile-p0-and-mote-discipline` is
   201 commits ahead with a 3.45 GiB pack — `git push` HTTP 500s. The
   favicon + gitignore commits sit safely on it locally; untangling the big
   push belongs to a Swoobah session.

New learnings: paint-order ≠ hit-order (a pointer-events:none decor div was
"fixed" for clicks 2026-07-22 and STILL painted over the new code panel —
z-index the surface, not just the pointer) · contrast probes must
element-screenshot, not viewport-clip (two agents independently produced
false readings from document-vs-viewport rect mismatch) · hit-extender via
::before face keeps the button box 48px while the painted key stays 30px.

---

## 🟩 SESSION 2026-08-31 — SINGLE-SCREEN PORTRAIT (HEAD 95d2198, pushed)

Tim's ask: "op mobile moet je ver scrollen — Yurei heeft een all-fitting UI,
bouw dat ook voor AUTOMAT." This SUPERSEDES the old §6 item 2 ("VEND below
the fold is intentional"). Spec of record: `SPEC-PORTRAIT-0831.md` (in this
folder). Built by codotty (2 fix rounds), TWO blind mobile-QA rounds, final
verdict **ATTESTED FOR SHIP**, orchestrator-verified + committed `95d2198`.

What shipped (VendingExperience.tsx only, +592/−203; money files
triple-attested byte-identical c5fe160b/8609c589/79a41988):
- Portrait = 4 bands in 100dvh, NO scroll (was docH 1407 = 1.5-1.7 screens):
  top strip (AUTOMAT · BALANCE · CUTSCENE chip · ?) → full-bleed stage →
  floating control zone (hero VEND, machine chips, one stepper row) → slim
  money strip (TOTAL · MAX WIN · compliance line).
- Shared "control atoms" (helpButton/machineChips/vendCta/steppers/…)
  declared once, arranged per layout — portrait and desktop trees cannot
  drift in handlers/aria/keyboard.
- Slot-pick now gated on MEASURED canvas width: ResizeObserver on the
  turntable box, `SLOT_PICK_MIN_CANVAS_PX = 337` (:184), live-tracking,
  picks cleared on shrink. Observe the TURNTABLE box, not the canvas — a
  rotated back machine's rotateY projection reads ~204px where the box is
  275.7px.
- Money strip height is MEASURED into `--vend-strip`; chrome budget is
  `calc(300px + var(--vend-strip))` — never a hard-coded constant again.
- ≤380px media block: topstrip compaction + stepper selects pad 0 10px 0 2px
  + font 12px so the WIDEST ladder values (10.00 / 20) render unclipped.
- The scrollIntoView portrait hack (old jesse fix) is REMOVED (dead code in
  a non-scrolling layout).

New learnings (20-22):
20. **Verify at STRESSED viewports, not just reference ones** — build passed
    412×915/390×844 and failed 360×740/412×738 (dvh shrunk by browser
    chrome): slot cells 35.6px, help ? clipped off-viewport, strip overlap.
    Always test 360×740 AND a dvh-shrunk 412×738.
21. **A "fits" claim for a native <select> needs a SCREENSHOT of the WIDEST
    value** — measureText said 39px fits a 50px box; Chrome still clipped
    "10.00" (UA inner box < computed content box). Codotty first proved the
    fix on the default value only; the ladder max still clipped.
22. **Backticks inside a comment inside a JSX template-literal stylesheet
    terminate the literal** — four TS errors from a pure comment edit.

Evidence: `vending-run/shots-bv-0831/`, `shots-codotty-portrait/`,
`shots-portrait-before/`, `shots-portrait-after/`. Probes `_qa-bv*.mjs`
(blind QA, reusable regression suite), `_codotty-*` (maker). Landscape
docH 618>393 page-scroll remains the ACCEPTED pre-existing landscape
baseline (untouched).

---

**Status at prior handoff (2026-07-22 LATE evening, HEAD 598708a pushed): 3-machine
build + OPTIONAL SLOT-PICK feature + per-machine pack skins, five-agent
swoobz QA fleet run and all its findings closed, ON GITHUB, ~95%
ship-ready.** Read `AGENTVENDING.md` FIRST (the short law card for any agent
touching this game), then this file. Section 4c = the ronin-removal/100%-push
session; 4d = the slot-pick feature (A1..D5 punch codes, cyan ambient glow,
FIFO, bright-queue coupling); 4e = the QA-fleet round + its three fixes +
per-machine pack skins (storm/obsidian boosters, rip cutscene follows the
machine). The ONLY open ship item is lobby wiring, blocked on a lobby app
existing at all. Section 6 = the remaining list; section 5 = learnings 1-19
(18 and 19 are from the QA round — read before touching overlays or
decorative art).

**Git (updated 2026-07-22 late):** AUTOMAT's source lives in the `originals/`
repo, branch `feat/abyss-line-audio-agentsmd` (ask Tim before renaming/
merging), remote `github.com/Swoobz-com/swoobz-framework-1` — PUSHED through
`598708a`; plain `git push` works. The export ROOT repo now has remote
`github.com/Swoobz-com/swoobz-games-export` (main = live export; the old
2026-07-09 snapshot is preserved as branch `export-20260709`); it still
IGNORES the five nested repos (learning 14 — never `git add` game files at
root). STANDOFF (streetfighter) is pushed as branch `standoff` in that same
repo. Tim's law: ONE repo per surface, NEVER create a new repo — push to
these existing remotes. Identity repo-local (Tim / erwin@luckysledger.com).
Orchestrator verifies + commits + pushes; makers never commit.

**RONIN ZERO (machine #4) is REMOVED** (Tim, 2026-07-22: "we dont need that
for now"). Reversal is a copy-back: pre-removal files in
`_parked-ronin-20260722/` as `.bak` (MUST stay `.bak` — the vending-run
tsconfig includes originals/vending recursively). Ronin assets/probes/shots
left on disk unreferenced. Section 8 = the reversal map. Tim's standalone
Armory demo `streetfighter/pack-machine/` is untouched and remains the style
reference of record. The "demo dev buttons" Tim asked to remove were the
ronin PREVIEW/barracks/prize overlays — four QA agents independently attested
the shipped game has ZERO dev/demo UI in any state.

Read this FIRST before touching this game, then `README.md` (math/RG story),
`AUTOMAT-DOODLE-SKIN-SPEC.md` (art direction of record) and the three asset
MANIFESTs under `used-assets/`. Repo-wide context: `../../HANDOFF.md` + `../../AGENTS.md`.
If the task touches the RONIN machine's style, the reference of record is Tim's
standalone Armory demo `streetfighter/pack-machine/` (own HANDOFF.md) — he
explicitly asked to KEEP that look and effect set.
User is **Tim** (writes Dutch/English mixed; reply in Dutch). He art-directs by
dropping references in `input/vending/` — when he names something ("check packref",
"collector ref"), FIND AND VIEW IT there before acting; videos get frames extracted
with ffmpeg (`fps=2,scale=520:-1`).

Working dir: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export`
Run: `cd vending-run && npm run dev` → **port 5283 (strictPort, the operator/Tim port)**.
Gates: `npm run typecheck` · `npm test` (37/37) · `node ..\originals\vending\vendingSim.mjs 2000000`.

---

## 1. What this game IS (one paragraph)

A Swoobz Original: THREE vending machines on a rotating 3D turntable —
EASY·TIDE / MEDIUM·STORM / HARD·OBSIDIAN (a fourth, RONIN ZERO, existed
2026-07-20→22 and is parked; section 8). The player buys 1..20 multiplier packs in one purchase;
packs physically vend (coil-helix spin → fall inside the glass → hidden beat → land
stacked in a lit bay); with CUTSCENE on, ONE ceremonial pack-rip follows (lip peel →
all cards fan to a grid → wave flip → rarity bursts → tap to continue) revealing
per-pack multiplier cards; then a self-verifying Glass Box receipt. Every machine is
EXACTLY 96.50% RTP; tiers change volatility only (dud 40/52/65%, gold 1-in-20/25/40,
top 100x/250x/1000x).

## 2. Architecture map (where to change what)

- `vendingMath.ts` — 3 tier tables. THE invariant: Σ weight·bps === 9650·100000
  EXACTLY per tier (load-time `mirrorRoundtripCheck` throws). To design a new table:
  fix the standard slice, then solve the gold slice with TWO filler rows (two-unknowns
  algebra: wA+wB = remaining weight, vA·wA+vB·wB = remaining value — pick vA,vB so the
  division lands on integers). Never touch buy prices to tune RTP.
- `vendingProvider.ts` — state machine. Seed-committed fairness: `derivePackRoll`
  (SHA-256 + rejection sampling, domain tag `VENDPACK:<tier>`); ALL outcomes derived at
  `vendPacks()` commit; `skipReveal()` is reveal-pace only; `armTierReducer` no-ops
  mid-vend; `state.committedSeedHashHex` = player-visible commit. Timings module-const
  (`VEND_STEP_MS` 820).
- `VendingMachineCanvas.tsx` — ONE rAF, props mirrored into refs. Geometry consts at
  top (BODY/HEAD/GLASS/SHELF_YS 4×5 slots/TRAY). `TIER_SKINS` = per-machine shell +
  mural src. `bakeDoodleLayer(dpr, thin, mural)` bakes the whole static skin ONCE per
  tier (Map cache, invalidated on mural load); procedural doodle table is FALLBACK ONLY.
  Drop choreography consts COIL/GLASS_FALL/HIDDEN/TRAY_FALL/SQUASH/REBOUND;
  `PILE_POSES[20]` = deterministic bay heap. `backdrop` prop throttles background
  turntable machines to ~3fps AND freezes marquee/neon/sheen (`still = reduced || bg`).
  Marquee = Tim's SWOOBZ SVG (`LOGO_AR/LOGO_H/LOGO_GAP/MARQUEE_PX_S`).
- `VendingExperience.tsx` — everything DOM. Key systems:
  - Turntable: billboarded 3D carousel, `translateZ(-R) rotateY(θ) translateZ(R)
    rotateY(-θ)`, θ=(i−cum)·120°, `cum` cumulative (never wrapped) so spins continue
    the same direction. R = `TURNTABLE_RADIUS` 305.
  - Per-tier theming: CSS vars on the root (`--tier-led/-panel/-plaque-*/-key-*/
    -frame/-label`) from `TIER_ROOMS` + `TIER_UI` — rooms crossfade, glow overlay,
    LED dots, panel art underlays (`/skin/panel-<tier>.png` under a 0.72/0.82 scrim).
  - `PackRipCutscene`: stages enter→torn→spread→flip→done; timings RIP_*; measures its
    own overlay box via `rootRef` (THE ref must stay attached — a missing ref silently
    reverts the grid to 520px and re-breaks mobile); NO auto-advance after reveal
    (tap = continue); rays are FINITE (2600ms ×2).
  - `SettledPanel`: soft vignette veil; AUTO-VERIFIES on mount (re-hash seed vs commit
    + re-derive every roll) → "✓ ROUND VERIFIED".
  - Column order (Tim-decided): header plaque (title + BALANCE + compliance line) →
    MACHINE·DIFFICULTY → VEND/SKIP CTA + CUTSCENE toggle → PACK PRICE (−/dropdown/+) →
    PACKS (−/dropdown/+, TOTAL, MAX WIN) → LAST VENDS. One UI mode (no advanced).
  - Help "?" = viewport-fixed modal overlay (scrim/×/Escape).
  - Mobile: `stageRef.scrollIntoView` on vending/settled ≤940px (jesse blocker fix).
- `vendingAudio.ts` — 4 zero-param synth cues (RG-C5 banner in file). Gold cue =
  class, never value.

## 3. Asset system (all Higgsfield, provenance is LAW)

`used-assets/skin/MANIFEST.md`, `used-assets/skin/cards/MANIFEST.md`,
`used-assets/room-templates/MANIFEST.md` hold every job id. Files served from
`vending-run/public/{skin,room-templates}/`, canonical copies in `used-assets/`.
Workflow that worked: `generate_image` model `nano_banana_pro` (runs as nano_banana_2,
2 cr/img, ALWAYS `get_cost`-preflight + Tim's per-batch OK), style-lock every prompt to
the game hexes + "no text/letters/characters/faces/photorealism"; for cutout sprites:
generate product-shot on plain bg → `remove_background` → alpha-trim with pngjs
(corner-alpha check first — the Read tool renders transparency as grey, don't be
fooled). Pack sprites are drawn as FULL silhouettes (no clip); mural cover-clipped to
BODY in the bake; card faces get DOM number overlays (art stays text-free).

## 4c. Session log 2026-07-22 (the removal + 100%-push session — READ THIS ONE)

Orchestrator-led (Fable 5 steering codotty + the QA roster; every maker step
independently verified — never accept a maker's self-report, it missed real
defects twice today). Chronological:

1. **RONIN removal** (Tim's call, morning). Parked backups made FIRST (no git
   existed yet), then codotty unwired machine #4: turntable 3×120°, ~1150
   lines of ronin code out of Experience/Canvas, `debitBalance` removed from
   vendingProvider, roninPacks/roninProvider → `_parked-ronin-20260722/*.bak`.
   Verified: typecheck, 37/37, vendingMath+vendingAudio hash-identical
   (C5FE160B… / 8609C589…), grep 0 ronin hits, live 3-machine probe
   (`shots-3machine-restore/`, frames VIEWED). A 5-agent QA fleet that was
   mid-flight ON the ronin machine was stopped + its servers killed.
2. **Four-gate QA sweep** (all first-time-ever): a11y PASS (contrast measured
   from rendered pixels, all 3 tiers ≥4.5:1; focus ring was browser-default —
   fragile), brand-cohesion PASS (1 MEDIUM: turntable arrows exceeded the
   cyan budget), game-flow CONDITIONAL (VEND disabled silently when
   balance < total; help modal stacked over COLLECT), mobile portrait PASS /
   **landscape FAIL-CRITICAL** (width-only 940px breakpoint → landscape got
   the portrait stack, zero UI at first paint).
3. **Fix round 1** (codotty, 8 items, presentation-only): orientation-aware
   breakpoint + landscape two-column layout; "TOTAL EXCEEDS BALANCE · LOWER
   PACKS OR PRICE" disclosure line; help/settled overlay guard (one overlay
   at a time); cutscene keyboard access (tabIndex + Enter/Space); arrows
   de-cyaned to T.dim; explicit `:focus-visible` outline; skin-spec jobmap
   synced; tab title "AUTOMAT · Swoobz Originals".
4. **Blind re-verify round 2** (mobile-touch, fresh probes, distrust-maker):
   original CRITICAL+HIGH CLOSED, but caught what codotty's smoke missed —
   the `scale(0.82)` had shrunk CUTSCENE/picker/COLLECT to 36-38px runtime
   (learning 13) and the toggle clipped 16px on iPhone landscape.
5. **Fix round 2** (codotty): scale REMOVED, real layout compacted instead
   (210px stage track, trimmed paddings, two secondary lines hidden
   landscape-only). Measured after: all targets ≥44px, all four primary
   controls inside 852×393 AND 915×412 at first paint, portrait identical
   (grid 40.3/367.7 ≈ spec 44/372).
6. **Orchestrator spot-check** of codotty's worry that price/packs steppers
   were clipped in landscape: FALSE ALARM — page scrolls (docH 618), stepper
   hit-test reaches the real 44px button (own probe `_orch-landscape-steppers
   .mjs`). Verify before "fixing" a reported defect (learning 17).
7. **Git**: root repo init + nested-repo untangling (learning 14), AUTOMAT
   first-ever committed in the originals repo. All engine hashes re-proven
   identical through every round. CEO status page kept current (artifact
   `automat-ship-status`, ~95%).

## 4b. Prior state (2026-07-20/21 — the RONIN session)

What was DONE this session (chronological, all live-verified):
1. Built Tim's standalone RONIN ZERO ARMORY pack machine
   (`streetfighter/pack-machine/`, zero-build static) — that build defined the
   look Tim approved: 6-tier rarity ladder with tier-colored opening scenes,
   MYTHICAL = red takeover (breathing wash + seismo rings + gong), per-tier
   PREVIEW buttons, change/balance display, WHAT YOU CAN WIN prize pool, the
   56-fighter "NOT FINAL MKOMBAT" roster (humans low / monsters high).
2. Tim then redirected: "add it to our existing vending machine game as the
   4th machine, keep the style/effects" → full AUTOMAT integration (section 8):
   `roninPacks.ts` + `roninProvider.ts` (new), `debitBalance` on
   vendingProvider (only touch to an existing money file besides types),
   MachineId plumbing through Canvas + Experience, 4×90° turntable,
   RoninRipCutscene / RoninSettledPanel / barracks / prize pool / previews,
   generated skin assets (mural/room/panel, zero credits).
3. Gates run: typecheck green · 37/37 vitest (money suites untouched) · live
   probe `_qa-ronin.mjs` (frames in `vending-run/shots-ronin/`, VIEWED): buy
   3×$50 → balance 1000→850 exact, rip + red takeover render, receipt
   ✓ PULLS VERIFIED (seed re-derivation on-screen), preview spends/enlists
   nothing, EASY still vends afterward, 0 console errors, 0 failed requests.
   vendingSim NOT re-run (vendingMath byte-identical — nothing to re-prove).

## 4. Prior verified state (2026-07-16/17 night)

Six-agent QA sweep DONE, all blockers fixed + re-verified same night:
taste APPROVED-WITH-CHANGES (all changes landed) · fairness PASS-ATTESTED (12/12 packs
independently re-derived, balances to the cent) · RG-C5 6/6 axes PASS + its CRITICAL
RG-C2 finding FIXED (gold only on net win + symmetric NET line) · jesse/autisk/mobile
mobile blockers FIXED (auto-scroll + responsive cutscene grid; verified minX 44/maxX 372
on 412px with 20 packs). Gates: typecheck green, 37/37 vitest, sim all tiers in band,
0 page errors across all runs. Full chronological log: auto-memory
`automat-vending-status.md` (this session's diary — read it for the why of everything).

## 4d. Slot-pick feature (2026-07-22, commit 5d7aaac — after the dropdown fix d6e8dc8)

Tim's ask: optionally punch your own slots like a real machine. Built by
codotty, orchestrator blind-verified + committed. 20 DOM hit-cells over the
canvas glass (codes A1..D5 always visible, aria-pressed, keyboard free),
tier-LED steady glow + finite 460ms bloom on select (reduced-motion gated),
FIFO cap at packCount, CLEAR chip, picks clear on settle/rotate, inert
outside ready. VEND freezes a presentation-only `slotOrder` (Experience
`computeSlotOrder`) that routes the canvas drops; empty selection ==
byte-exact today (packIndex order). MONEY LAW held: vendingMath/vendingAudio
hash-identical, vendingProvider untouched, rolls stay seed+packIndex.
Cell rects: 68x92 desktop / 45.3x61.2 portrait 412 (>=44px). Evidence:
`vending-run/shots-slotsel/` + probe `_qa-slotsel.mjs`. Same day, earlier:
price/packs dropdown white-on-white fixed (colorScheme dark + plaque-styled
options, commit d6e8dc8). NOTE overlay wraps the canvas in a relative div —
any future canvas-box change must keep that wrapper.

## 4e. QA-fleet round + pack skins (2026-07-22 evening, commits d222e9d + ce1539f, PUSHED to github Swoobz-com/swoobz-framework-1)

Five swoobz-* agents on the slot-pick feature: RG-C5 PASS 6/6 attested ·
brand PASS (cyan = reused job 3, spec updated) · a11y FAIL→fixed (hint line
1.7-4.6:1 → T.dimLift #b7c1d0, re-measured 11.03:1 all tiers) · mobile
CRITICAL→fixed (landscape stage ~210px shrinks percent-cells to 27x37px,
5x44px physically cannot fit → slot-pick NOT OFFERED on compact landscape,
portrait/desktop full) · flow CRITICAL→fixed (plateau-disc art painted over
CLEAR on desktop = dead button → pointer-events:none). All fixes re-verified
with real mouse/touch. AGENTVENDING.md added (agent law card). THEN
per-machine pack skins (Tim): storm + obsidian standard boosters generated
on-model (4cr, job ids in skin MANIFEST), GOLD pack stays shared (class
marker); PACK_STD_SRC per-tier map in the canvas; live-verified all four
sprites load + per-tier packs visible + obsidian drop on HARD. Rip cutscene
follows the machine too (RIP_PACK_SRC map + tier prop on PackRipCutscene;
Tim caught the old wave pack tearing on MEDIUM — verified storm pack rips).

Two NEW learnings (18, 19):
18. **Percent-overlay over a responsively-compacted canvas = invisible
    tap-target shrink** (learning-13 class, new mechanism): DOM cells sized
    as % of a canvas box shrink with it — landscape's 210px stage made 44px
    portrait cells 27px. Measure overlay targets at EVERY breakpoint the
    underlying box changes size.
19. **Decorative art divs must set pointer-events:none** — an aria-hidden
    plateau shadow painted over the CLEAR chip and silently ate every click
    on desktop only. DOM-dispatch probes (el.click()) CANNOT catch this
    class; only real-mouse elementFromPoint/click probes can.

## 5. Learnings (will bite you if ignored)

1. **PowerShell copies corrupt '·'**: `Get-Content -Raw` on BOM-less UTF-8 decodes as
   ANSI → '·' becomes 'Â·' → probe button-matchers silently miss. NEVER create probe
   variants via `-replace`; Write fresh files. (Bit us twice.)
2. **"killed" background dev server ≠ down** — verify with HTTP 200 before restarting;
   it also can ACTUALLY die later. 5283 = Tim's port; QA agents used 5293-5297, each
   owns+kills its own PID only. LATE-SESSION PATTERN (2026-07-17): harness-tracked
   background `npm run dev` tasks got reaped seconds after start (vite "ready" then
   killed, twice). Fix: start DETACHED —
   `Start-Process cmd.exe -ArgumentList '/c cd /d <vending-run> && npx vite --port 5283 --strictPort > vite-5283.log 2>&1' -WindowStyle Hidden`
   — then verify HTTP 200. The orphan logs to `vending-run\vite-5283.log`; find it later
   via `netstat -ano | findstr :5283` + check the PID's command line before killing
   (hygiene law: kill only your own game's server).
3. **React measuring refs**: declaring `useRef` + effect is not enough — ATTACH the ref.
   The cutscene grid bug shipped once because `rootRef` wasn't on the div.
4. **RG-C2 aggregate coloring**: `payout > 0` is NOT a win — compare against wager.
   Rarity/celebration = outcome CLASS, never value (a 5x gold must render identical to
   a 100x gold).
5. **Animation counting discipline** (taste-guardian enforces): one shared neon clock,
   no unsynced oscillators (the gold-glow sin(now/110) was killed for this), no
   infinite decorative loops (rays are 2 rotations), full-rotation spins so release
   never snaps (coil = exactly 2 turns).
6. **Marquee/carousel interruptions**: CSS transitions on composable transform lists
   interpolate cleanly; cumulative angle state (never modulo-wrapped) keeps multi-step
   spins direction-stable.
7. **Panels with art need scrims** (vault WCAG lesson) — art at edges, calm centers,
   0.72+ scrim, and verify text contrast after.
8. **Tim's cadence**: he steers with short Dutch messages + reference drops; pitch
   before big art builds; he approves credit batches implicitly by asking for the
   feature — still show cost and keep batches small (session total ≈ 60 cr, balance
   was ~2260 left).
9. **(2026-07-20) Headless-Chrome canvas beats ffmpeg for skin art**: ffmpeg's
   `gradients` filter channel-swaps hex colors (red comes out blue/purple) —
   render an HTML canvas in puppeteer and element-screenshot it instead (regen
   scripts noted in §8). GOTCHA that cost a round: `let top` at global scope in
   a classic page script collides with `window.top` and silently kills the
   whole script → the asset saves as a blank white PNG with NO error anywhere.
   VIEW every generated asset before wiring it.
10. **(2026-07-20) Don't widen `VendingTierId`** for a non-money machine — the
    math invariants (golden tables, mirror checks, sim) all key off it. The
    `MachineId = VendingTierId | 'ronin'` union in `roninPacks.ts` gives the
    UI/canvas a 4th machine while TypeScript itself walls the money paths off.
11. **(2026-07-20) Probe clicks need exact-match first**: a contains-matcher
    ("MYTHICAL") hits the "$50 · best MYTHICAL odds" price row before the
    MYTHICAL preview button. `_qa-ronin.mjs` clickByText does exact-trim match
    then contains fallback — keep that pattern in new probes.
12. **(2026-07-20) The dev server binds ::1 (IPv6) only** on this box — probe
    `http://localhost:<port>`, never `127.0.0.1` (connection refused).
13. **(2026-07-22) transform:scale breaks tap-targets invisibly** — a
    `scale(0.82)` on the layout shell keeps source CSS declaring ~44px while
    runtime rects measure 36-38px, AND the scaled box keeps its unscaled
    layout height so it still overflows the fold. Source-only review AND the
    maker's own smoke both missed it; only blind re-measurement caught it.
    Never scale a layout to fit a viewport — compact the real layout. Always
    QA computed rects on the live viewport. (Also in global memory:
    `transform-scale-tap-targets.md`.)
14. **(2026-07-22) The gitlink trap** — `git add -A` at the export root
    silently stored originals/maze-runner/pulse-run/streetfighter/
    swoobz-vending as mode-160000 gitlinks (each has its own `.git`): the
    "commit of everything" contained NONE of their files, including this
    game. Now handled: root `.gitignore` excludes those five; commit vending
    work inside the originals repo. Before any first commit in a new root:
    `git ls-files -s | findstr ^160000`. (Global memory:
    `gitlink-nested-repo-trap.md`.)
15. **(2026-07-22) Maker self-reports missed real defects TWICE today** —
    codotty's smoke declared the scale-fix clean (it wasn't, learning 13),
    and codotty's deviation note claimed steppers were clipped in landscape
    (they weren't — page scroll works, hit-test proven). The loop that works:
    maker fixes → BLIND re-verify with fresh probes by a different agent →
    orchestrator spot-checks surprising claims himself before commissioning
    another fix round.
16. **(2026-07-22) PowerShell here-string + embedded double quotes broke
    `git commit -m`** — the message was split into bogus pathspecs. Keep
    commit messages free of `"` characters (or use a temp file with `-F`).
17. **(2026-07-22) Verify a reported defect before fixing it** — the stepper
    "clip" (learning 15) would have triggered a needless third fix round with
    regression risk. One 5-minute orchestrator probe killed it.

## 6. What to do next (ranked, updated 2026-07-22 EVENING — post-100%-push)

DONE same day (all live-verified, evidence in vending-run/shots-*):
- Full QA sweep ran: a11y PASS (measured contrast, focus ring added,
  cutscene keyboard access), brand-cohesion PASS (arrows de-cyaned, spec
  jobmap synced), game-flow CONDITIONAL→fixed (balance-disclosure line,
  help/settled overlay guard), mobile portrait PASS + LANDSCAPE built and
  verified across two rounds (orientation-aware breakpoint, NO transform-
  scale — it broke 44px targets; compact real layout instead; all four
  primary controls in the 852×393 fold, steppers reachable via page scroll,
  all targets ≥44px runtime-measured).
- Git exists now: root repo (this export dir) ignores the five NESTED repos
  (originals/maze-runner/pulse-run/streetfighter/swoobz-vending each have
  own history — never gitlink them into root again); AUTOMAT lives in the
  originals repo (first commit 65e1f24).

DONE 2026-07-22 late evening (all orchestrator-verified + pushed, log in 4d/4e):
- Price/packs dropdown dark-scheme fix; optional slot-pick (A1..D5, cyan
  ambient glow, FIFO, clear-on-vend, bright-queue-follows-picks, rip-cutscene
  follows the machine); per-machine pack skins (storm/obsidian, 4cr);
  five-agent swoobz QA fleet round with all three findings fixed and
  re-verified (dimLift contrast 11.03:1, no slot-pick on compact landscape,
  plateau-disc pointer-events); AGENTVENDING.md; GitHub remotes wired + pushed.

REMAINING (in rank order — a fresh session starts at 1):
1. **Lobby wiring** — no lobby app exists in this export; needs Tim/product
   first. When it exists: the game is a single React component
   (`VendingExperience`, mounted by `vending-run/src/main.tsx`) — wiring is
   mount + route.
1b. **Slot-pick on compact landscape** — deliberately NOT OFFERED there
   (learning 18: cells shrink to 27px inside the 210px stage; 5x44px cannot
   fit). Revisit only if the landscape layout ever gets a wider stage.
   Also: gold pack stays SHARED across machines (RG class marker) — do not
   "theme" it per machine without a new Tim ruling.
2. **Portrait VEND below the fold** — intentional design (turntable gets the
   first screen, Tim-decided column order §2); only change on Tim's explicit
   ask.
3. **Gap-grade proofs if wanted**: video-frame flash-safety sweep (a11y
   verified at code/timing level only), 100ms tap-timing instrumentation
   (flow gate reported it as a gap, not a pass), landscape scroll-region
   polish for PACK PRICE/PACKS (reachable via page scroll today — fine, but
   a dedicated scroll region would be nicer).
4. **Empty-card art** (carried over from the old list).
5. **If Tim wants RONIN back**: restore from `_parked-ronin-20260722/` (rename
   `.bak` → `.ts/.tsx`, copy back over the actual files), re-run gates, THEN
   run the QA-fleet pass it never got (taste/autisk/rg-c5/jesse/mobile — the
   2026-07-22 briefs were dispatched but stopped mid-run when Tim cut the
   machine). Parked backlog for that machine: bespoke red pack sprites,
   RONIN ZERO's own art, taiko/gong audio palette, barracks progress line.
   NB: the removal predates the landscape work — a restored ronin panel has
   NO landscape layout and needs the learning-13 treatment.

HOW TO RUN THE NEXT SESSION (what worked today): orchestrate, don't do —
codotty for all edits (presentation-only briefs with hash-proof demands on
vendingMath/vendingAudio), specialist QA agents with own ports 5293-5297
(detached Start-Process pattern, learning 2), BLIND re-verify after every fix
round (learning 15), orchestrator commits in the originals repo after
independent gates. Reply to Tim in Dutch; keep the CEO artifact
(`automat-ship-status`) honest after every scope change.

## 7. QA tooling you inherit

`vending-run/_qa-*.mjs` = puppeteer-core probes (Chrome at
`C:/Program Files/Google/Chrome/Application/chrome.exe`); shots-* folders are evidence.
Useful ready-made: `_qa-mobile-fix.mjs` (mobile blockers), `_qa-rip3.mjs` (cutscene
frames), `_qa-tiers.mjs` (three machines; note it still clicks removed ARCADE/STREET
chips — harmless no-ops), `_qa-help.mjs` (info overlay). Agents' own `_autisk-*.mjs` +
`_qa-rgc5-*.mjs` also remain. From 2026-07-20: `_qa-ronin.mjs` (ronin
full-round probe, only useful after a ronin restore) and `_gen-ronin-art.cjs`
(regenerates the ronin skin PNGs via headless-Chrome canvas).
NEW (2026-07-22): `_qa-3machine-restore.mjs` (3-machine round on all tiers),
`_qa-mobiletouch-{portrait,landscape}.mjs` + `_reverify2_*.mjs` (hit-target +
first-paint measurement probes — the landscape regression suite),
`_a11y-*.mjs` (contrast/focus/flow/reduced-motion), `_flowqa-full.mjs`
(8-journey gate), `_qa-brand-cohesion-audit.mjs`, `_orch-landscape-steppers
.mjs` (stepper reachability hit-test). Evidence in the matching `shots-*`
folders. None are part of the build; all are gitignored (root `.gitignore`
patterns `_qa-*/_a11y*/_flowqa*/_orch-*/_reverify*/_codotty-*/_autisk-*/
_jesse-*/_gen-*`) — keep new probes inside those prefixes so they stay out
of commits automatically.

## 8. Machine #4: RONIN ZERO fighter packs (added 2026-07-20, **REMOVED 2026-07-22** — this section is now the reversal map; code in `_parked-ronin-20260722/`)

The Season 00 cosmetic pack machine, ported from Tim's standalone
`streetfighter/pack-machine/` Armory demo (he explicitly asked to KEEP that
style + effect set). COSMETIC by design: packs cost the SHARED demo balance
($5/$10/$25/$50 per pack) and pay FIGHTER CARDS, never money — higher price =
better rarity odds (the odds ARE the disclosure, rendered verbatim).

- `roninPacks.ts` — MachineId type ('easy'|'medium'|'hard'|'ronin'), 6-tier
  rarity ladder (common→MYTHICAL red), 4 price points with integer weights over
  100 000 (load-time mirror check: sums exact, odds strictly improve with
  price, roster ids unique), 57-fighter roster (Tim's NOT FINAL MKOMBAT set,
  humans low / monsters high / RONIN ZERO mythical crest card until his art
  lands). Art: `vending-run/public/skin/roster/*.webp` (512px).
- `roninProvider.ts` — mirrors vendingProvider: seed-committed SHA-256
  derivation (tags `RONINPACK:<priceId>` + `RONINCHAR:<priceId>`, rejection-
  sampled), VEND_STEP_MS cadence, RG-C3 no-look-ahead, receipt re-derives and
  shows ✓ PULLS VERIFIED. Debits through `c.debitBalance` (new small method on
  vendingProvider — balance only, no payout path). Barracks collection in
  localStorage `rz_barracks` (shared key with the standalone demo). PREVIEW
  path: per-rarity demo openings (Tim's ask), nothing debited/enlisted, flagged
  on screen.
- Canvas: `tier` prop is now MachineId; TIER_SKINS.ronin (ink shell +
  `/skin/mural-ronin.png`), NEON goes blood-red on ronin, plaque reads FIGHTER
  PACKS. Experience: MACHINE_ORDER 4×90° turntable (cum mod 4), TIER_ROOMS/
  TIER_UI ronin entries (room `/room-templates/t10-room-ronin.png`, panel
  `/skin/panel-ronin.png` — all three GENERATED via headless-Chrome canvas,
  zero credits; regen script `vending-run/_gen-ronin-art.cjs`, gotcha: `let top`
  at global page scope silently kills the script — window.top), RoninRipCutscene
  (same rip skeleton, rarity-colored frames/rays + seismo-ring red takeover on
  mythical), RoninSettledPanel (ENLIST ALL), BARRACKS + WHAT YOU CAN WIN
  overlays, per-rarity PREVIEW buttons.
- Money machines UNTOUCHED: vendingMath byte-identical, 37/37 vitest green,
  typecheck green, live probe `_qa-ronin.mjs` (shots-ronin/): buy 3×$50 →
  balance 1000→850, ✓ PULLS VERIFIED, preview spends nothing, EASY still vends,
  0 console errors. NOT yet run: the QA agent fleet on the new machine (taste/
  autisk/rg-c5/mobile), landscape check, and Tim may want bespoke red PACK
  sprites in the ronin glass (currently the shared wave/gold products).

### QA-VLOOT 2026-09-02 (blind, na 2f912be) — resultaten worden hier per agent aangevuld
- **swoobz-brand-cohesion-qa: ATTESTED.** Fontcensus 100% Geist/Geist Mono, 0 em-dash, 0 slop, product-reactive 9/10
  (skeleton byte-identiek over tiers, geldanker identiek). Verdict: crème console + ink-machine + ink-kantine = één product;
  donkere ENTER CODE-well + donkere settled-bon = bewuste Glass-Box register-split, NIET re-skinnen. MEDIUM → codotty:
  portrait `.vend-topstrip` heeft geen crème-kaart (leest als losse tekst op de kamer). MEDIUM → Tim-ruling: "MAX WIN"
  staat 6× als label (pre-existing sinds 65e1f24; alternatief "PAYOUT CAP"). LOW: help-modal kopjes laag contrast op crème.
  Bewijs: `vending-run/shots-brandqa-0902/`.
- **swoobz-mobile-touch-qa: 360/393/412 PASS, 852×393 CONDITIONAL → NOT ATTESTED (pending Tim-call).** Alle targets ≥44px,
  VEND in duimzone (76-83% hoogte), volledige loop op echte CDP-touch, 100dvh + safe-area, geen hover-gating, code-panel
  ontbreekt op 360×740 BY DESIGN (SLOT_PICK_MIN_CANVAS_PX 337, learning 18). MEDIUM: landscape 852×393 scrolt (684 vs 393)
  — de PACKS-stepper valt onder de vouw (pre-existing scope-grens van de compact-landscape query). LOW: dev-server laadt
  plates traag (3.4-9.9s) → productie-build perf-check nodig; opening-timing op wall-clock leek sneller dan spec (confounded
  door asset-load; RG-C5-agent meet met in-page klok). Bewijs: `vending-run/_qa-mtqa-shots/`.
- **autisk: FAIL (3 blockers, gereproduceerd op `vite preview`-build).** B1 desktop keypad onder de vouw op 1366×768 /
  1280×800 / 1440×900 (`.vend-stage` is vast 938px hoog → overflowY 74-110px; keypad 0-2px zichtbaar) — pre-existing, maar
  nu als BLOCKER gemeten. B2 landscape 852×393: beide steppers volledig off-screen (overflow 291/385px). B3 portrait
  `vending`: `.vend-rail` × SKIP-CTA overlap 375×25px (regel 2 van de status onleesbaar) — vermoedelijk NIEUW door de
  band-herbudgettering van ronde 2. HIGH: H1 drie machines in één nis in rust (flankers steken ~140px buiten de posten —
  TIM-CALL: flankers buiten de nis op de vloer in perspectief, óf cullen en alleen ◀▶); H2 portrait-rust toont geen
  kantine meer (alleen nis + geblurde flankers); H3 opening-stalls op portrait (rAF 458ms in de flikkerbeat, 296ms bij
  de hand-over → curve-sampler op wall-clock kan een grotere stap renderen dan de wet toestaat → sampler clampen +
  profileren); H4 settled-paneel + cutscene-SKIP in het oude donkere idioom (autisk: breekt wet 1; brand-QA: bewuste
  Glass-Box-split → TIM-CALL). MEDIUM: klok wint tijdens settled/cutscene (plate-fix: klok verzachten/verplaatsen);
  20 `.vend-slot-cell` in Arial; geen schroeven op portrait-kaarten; portrait steppers geen kaart; marquee-wordmark
  meestal half uit beeld (LOGO_GAP 300 vs band 372); widows in beide crème-kaarten; harde letterbox-banden in beat 0-1
  op 16:10. Goed bevonden: skip <120ms beide inputs, reduced-motion, geen pop, kaart-uitlijning exact, portrait
  zero-scroll. Bewijs: `vending-run/shots-autisk-0902/`, probes `_autisk-0902-*.mjs`.
- **jesse: FAIL (comprehension).** Core-loop/geld/multiplier/bonus allemaal ✅ (TOTAL+MAX WIN-paar = "beste price-to-value
  framing"; vend-fase leert zichzelf zonder copy). RODE NO's: (1) opening zegt nooit dat je kunt skippen (klik skipt wél,
  A/B bewezen) → `TAP TO SKIP` vanaf ~400ms; (2) **op de telefoon weet je niet op welke machine je staat of dat er drie
  zijn** — ▶ wisselt art + MAX WIN 300→750 zonder melding → persistent tier-badge in de portrait topstrip + toast bij
  rotate (Tims "selector later anders verwerken" — dit IS het ontwerp-item); (3) help-modal kopjes onleesbaar
  (luminantie-range 3.5-26 vs body 75) → kopjes in body-inkt; (4) slotcodes nergens uitgelegd — nieuwe speler denkt dat
  kiezen skill is → één regel "pick where your packs come from · your odds are the same either way" + help-sectie.
  GEEL: flikker heeft geen zichtbare bron (de TL-glas piekt ~50 terwijl de marquee 255 doet → TL-glas oplichten per
  beat); COLLECT collect niets (saldo al bijgewerkt) → CONTINUE/VEND AGAIN; CUTSCENE-pill leest als tweede actieknop;
  selects vs readouts zelfde zwarte well; reveal-spread 5+1 orphan + twee continue-affordances; settled-bon = ander
  register; keypad onder de vouw op 1440×900. Bewijs: `vending-run/shots-jesse/`.
- **swoobz-rg-c5-qa: structureel PASS, a11y-amplitude FAIL.** Timings module-const, geen streak/session-keying, skip raakt
  geen derivatie, reduced-motion mount de opening niet, audio 10 zero-param cues ongewijzigd, hashes identiek, safety-copy
  in elke state. FAIL: `OPEN_TL_CURVE` segmenten +.71 / −.44 / +.57 overschrijden de eigen spec-grens ≤.45 én het
  code-commentaar (".62→.18") citeert getallen die niet in de curve staan (documentatie-drift). MEDIUM: safety-copy is
  tijdens de eerste ~2.5s van een cold load meegefade met het dashboard (1 tap skip = zichtbaar).

### BUNDEL → BOUWRONDE 3 (codotty) + TIM-CALLS
Codotty: B1 desktop stage height-driven (keypad binnen vouw 1280×800/1366×768/1440×900) · B2 landscape controls-band
twee kolommen, overflow 0 · B3 portrait rail-hoogte reserveren vóór SKIP · TL-curve ≤.45/segment + commentaar fixen +
sampler clampen op per-frame delta + plates pre-decoden (portrait stalls 458ms) · TAP TO SKIP-hint vanaf 400ms ·
portrait tier-BADGE in topstrip (readout, geen selector) · help-kopjes in body-inkt · slotcode-uitleg-regel + help-sectie ·
slot-cells Geist Mono · portrait kaarten: schroeven, steppers-in-kaart, topstrip-kaart · letterbox-randen featheren ·
widows (text-wrap balance / tracking; gate-literals ongemoeid) · selects onderscheiden van readouts.
TIM-CALLS: (a) flankerende machines in rust in de nis — cullen (alleen ◀▶) of buiten de nis op de vloer? (b) settled-bon +
cutscene-SKIP donker houden (Glass-Box register, brand-QA) of crème hardware (autisk/jesse)? (c) "MAX WIN" → "PAYOUT CAP"?
(d) COLLECT → CONTINUE? (e) TL-buzz audio-ronde? Plate-fix klok: orchestrator hergenereert t12-wide zonder klok (job 291af691).

### BOUWRONDE 3 = GECOMMIT — QA-fixes (alleen VendingExperience.tsx), orchestrator-geverifieerd
Hashes identiek, tsc 0, vitest 37/37 (eigen run). Gefixt + gemeten: B1 stage height-driven (`min(520px,
calc((100dvh-236px)*.6842))` + `.vend-root` border-box — de 36px overflow was padding in de content-box) →
overflowY 0 op 1366×768/1280×800/1440×900/1920×1080, keypad binnen vouw · B2 landscape `column-count:2`
(grid faalde: gedeelde rijhoogte) → overflow 0 ready+settled · B3 rail vast 95px border-box in elke fase
(--vend-chrome 267→317) → rail×CTA gap 20-26px · TL-curve 0→.40→.15→.55→.85→1 (max stap .40, 2 wissels
300ms uit elkaar) + `stepToward` clamp .45/frame + eigen klok max 50ms/frame + LOAD-TIME ASSERT die gooit
bij een slechte curve · plates `img.decode()` vóór de klok · TAP TO SKIP-hint vanaf 400ms · portrait
tier-badge `EASY · TIDE · UP TO 100x` (readout, aria-live, wisselt bij rotate) · help-kopjes 13.2:1 ·
slotcode-regel "pick where your packs come from · your odds are the same either way" in de rail + help-
sectie · fontcensus 0 non-Geist (slot-cells + `<html>`) · topstrip/steppers in crème kaarten met
schroeven · plate 4% feather · text-wrap balance (gate-literals byte-identiek) · selects met chevron-tab +
pressed state. No-pop 0.00 op 3 viewports. Slop 132 strings clean.
Residuen: cold-load hand-over frame ~80ms (1 run 383ms; warm + desktop <50ms) · compact landscape: plate
dekt viewport niet meer (rechtsonder onverlicht — hoort bij Tims kamer-calls H1/H2) · portrait kabinet 9%
smaller (hit-cells 44.5px, 0.5px marge — geen portrait-band mag nog hoogte van het kabinet nemen) ·
jesse-geel (CUTSCENE-chip, flikker zonder zichtbare bron, COLLECT, spread) onaangeraakt.
Shots `vending-run/shots-r3/`, probes `_orch-r3-*`.

### HERTEST NA RONDE 3 (blind)
- **swoobz-rg-c5-qa: PASS 0/0/0.** Curve-segmenten ≤.40, wissels exact 300ms, commentaar klopt; live max painted step
  0.0388 (ook onder een 594ms stall), reversals 2; load-time assert bewezen te gooien op de oude curve (scratch-repro) en
  `vite build` slaagt; idle dip ≤.13, reduced-motion 0; badge/hint/slotcode-copy niet waarde-gekeyd, "same odds" structureel
  waar (derivePackRoll heeft geen slot-parameter); hashes identiek, 10 zero-param cues.
- **autisk hertest: alle 3 vorige blockers CLOSED (overflow 0 op 4 desktop-maten + 852×393 ready/settled; rail→CTA gap 20px
  op 3 portraits), jesse-1..4 CLOSED, census/letterbox/schroeven/marquee/klok CLOSED. Verdict: PASS desktop+portrait, FAIL
  landscape.** NIEUW: BLOCKER landscape 852×393 — plate dekt de viewport niet (zwarte L-vorm rechtsonder met harde naad,
  rgb(8,11,16) onder de crème kolom) → cover-regel op de compact-landscape query. FAULT: 17px scrollbar-goot in de crème
  code-rail op desktop (clientHeight 86 vs scrollHeight 90, `overflow-y:auto`) → +6px of hidden. FAULT: cold-load opening
  jank portrait (rAF 433/554ms op 562/1287ms, opening rekt tot 4.07s, TAP TO SKIP pas 1604ms) → decode-gate dekt de
  stallende plate niet. Nits: 360×740 lege 95px rail; landscape ◀▶ over het kabinetglas; help ✕ over hoek/schroef; portrait
  alleen rechter schroef zichtbaar; uitgiftebak = plat crème vlak zonder inner shadow; "TAP" op desktop; hit-targets exact
  44.00 (nul marge). Bewijs `vending-run/shots-autisk-r3/`.
- **jesse hertest: FAIL met één rode.** Fixes 1-4 begrepen ✅; RED: tier-badge CLIPT op HARD ("HARD · OBSIDIAN · UP TO 10…",
  scrollWidth 201>191 op 393, 192>180 op 360). GEEL: `.vend-openfade` (opacity 0, pointer-events auto, z 40) eet taps tot
  ~3.5s terwijl de UI er vanaf ~0.8s klaar uitziet en TAP TO SKIP al na 1.5s weg is; COLLECT collect niets (bewezen: saldo
  gelijk vóór/na); twee "x"-betekenissen naast elkaar (kaart 0.25x = per pack, samenvatting 0.08x = vs inzet); CUTSCENE-chip
  luider dan het saldo + jargon. Flikker-zonder-bron: reproduceert niet meer (60fps). Spread 5×4: opgelost.
  Methode-les gebankt: DOM zei opacity 0 terwijl de hint rendert, DOM .click() slaagde waar echte klik geblokkeerd was →
  alleen pixels + elementFromPoint vertellen de waarheid.

### BUNDEL → BOUWRONDE 4 (codotty) · TIM-CALLS uitgebreid
Codotty: landscape plate-cover · rail scrollbar-goot · cold-load decode-gate (562/1287ms stalls) · tier-badge past op 360/393
voor alle 3 tiers · openfade-shield: TAP TO SKIP zichtbaar zolang de shield leeft + shield weg zodra UI live · landscape widow
· landscape ◀▶ van het glas af · help ✕ binnen de hoek · portrait linker schroef · uitgiftebak inner shadow · CLICK/TAP TO SKIP
per pointer-type · 360×740 rail alleen reserveren wat nodig is.
TIM-CALLS (a-e van eerder) + (f) "x" op de kaart vs samenvatting: aggregate labelen ("RETURNED 0.25 OF 3.00 STAKED") of
weglaten? (g) CUTSCENE-chip hernoemen ("PACK OPENING · ON") en onder het saldo in gewicht?

### BOUWRONDE 4 = GECOMMIT — hertest-fixes, orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37)
Gefixt + gemeten (op `vite preview`): landscape plate min-cover (`k=max(1,…)` in computeRoomFrame, feather-bewust —
alle hoeken + (840,385) = kamer-art; kost: cabinet-fill 360→.687, 852→.573, rest ongewijzigd) · rail 100px, over 0 op 4
desktop-maten ready+vending · cold-load: stalls waren DECODE van de canvas-murals/pack-cuts (3 machines × 1.4-4.1MB), nu
module-eval `Image.decode()` van de hele set + opening-klok wacht erop (max 2000ms) achter het zwart → cold worst ~80ms
(fresh-browser outlier 430ms = Chrome warm-up), hint 606ms, opening 3.2s; hand-over eindigt op translateZ(0) · tier-badge
zonder middennaam (`EASY · UP TO 100x`), scrollWidth ≤ clientWidth alle tiers 360/393/412 · openfade laat pointer-events
synchroon los in finish() + hint krijgt donkere pill en blijft zolang de shield leeft (elementFromPoint-bewijs) · landscape
widow via text-wrap · landscape ◀▶ naast het kabinet (clear 6px, 44×44) + latente `<select>` min-content bug gefixt ·
help ✕ binnen padding · portrait nameplate krimpt zodat beide schroeven vrij zijn · CLICK/TAP TO SKIP per hover-media.
Geweigerd met meting: 360×740 rail-reserve (vending-content 93px in 95px box; krimpen heropent B3). Gerouteerd: uitgiftebak
is canvas-side (VendingMachineCanvas 1142-1167). Warm worst frame ~75ms = React mount, niet de opening.
NIEUW pre-existing → TIM-CALL (h): desktop keypad verliest kolommen 4+5 op 1366×768 (460px nodig in 370) en 1280×800 (68px
over) — elke fix ruilt een wet (44px-vloer / 337-canvasvloer / overlap met de controls-kolom).

### HERTEST NA RONDE 4 (blind)
- **jesse: PASS.** Badge leest op alle 3 machines × 3 viewports (scrollWidth < box, elementFromPoint = badge), reconcilieert
  met MAX WIN (HARD×20×1.00 = 20000 = 1000x); eerste tap werkt zodra de cockpit zichtbaar is (blocker + pill sterven op
  hetzelfde frame, VEND-race op 3 viewports gevend); CLICK/TAP TO SKIP obvious; 360-framing ok (de vloer is waar de chips
  landen). Nieuw GEEL: help-overlay zegt "tap the glass" op 360×740 waar de picker by design uit staat → help-sectie gaten op
  dezelfde conditie als de picker (codotty). Nit: reveal-done toont TAP TO CONTINUE én SKIP samen. Standing yellows (CUTSCENE,
  COLLECT, drie "x"-betekenissen incl. badge-cap) = Tim-calls.
- **autisk hertest r4: alle 10 r3/r4-items CLOSED (landscape cover, rail, cold-load 75-83ms met eerlijk residu 641-754ms
  achter het zwart op verse Chrome-profielen, badge 9/9, shield-release +120ms, pijlen, ✕, schroeven, CLICK/TAP, no-pop via
  screencast). Verdict: desktop PASS · portrait PASS met 2 fixes · landscape CONDITIONAL.** Nieuw: (1) geschilderde
  vloerschaduw laat los van de voeten en balloont bij min-cover k>1 (852: top 50px onder de basis, 480px breed vs 150px
  kast; 360: 30px gap) → schaduw ontkoppelen van de plate-schaal; (2) 360: pack-price waarde loopt onder de chevron-tab
  (padding-right 10 < tab 20, laatste "0" half bedekt) → padding-right ≥ tab-breedte overal; (3) 360 rail 95px leeg in
  READY (children 0) → reserveren in vending, inklappen in ready; (4) `.vend-root` scrollextent > client (scrollTop tot
  105 via focus) → `overflow: clip`; (5) keypad "4" op 1366 wordt mid-glyph gesneden (Tim-call h, maar de snede zelf oplossen).
  Compositie: 360 acceptabel (hero 73% breed, "wall of machines"), 852 = kleine kast in grote kamer (fill .573, stage
  236px van 852 en HOOGTE-limited: 124px ongebruikte stage-hoogte) → stage-kolom in compact-landscape verbreden = Tim-call,
  maar ronde 5 (zijconsole in de nis) verandert deze layout sowieso.

### BOUWRONDE 5 = GECOMMIT — AANGEBOUWDE ZIJCONSOLE + PER-MACHINE SKIN (Tims correctie, SPEC-INKHW sectie D)
Orchestrator-geverifieerd: hashes identiek, tsc 0, 37/37, shots BEKEKEN op 1440 ×3 tiers + 393 OBSIDIAN = het board.
Console = absolute panel in de stage, alle maten uit `--vend-cab` × BODY-fracties (geen meet-roundtrip); breedte 0.62×body
(pair 1.386 cab past in de nis van 1.533); flush top/bottom ≤0.02px op 1920/1440/1366/1280; pair gecentreerd (off-centre
≤0.01). Stapel per board (LED-lampjes bóven de keys). 13 CSS-vars per tier vanaf `TIER_SKINS` van de canvas (TIDE crème/teal ·
STORM #AEB9C7 staal/indigo · OBSIDIAN #262A31 lak/ember-goud, crème inkt); amber digits + #0E1116 wells constant; 700ms
ease; overlay-diff geometrie 0.00px, materiaal 81-88% pixels. Contrast 36/36 ≥4.5 (OBSIDIAN worst 7.02). Overflow/fold/
44px 18/18, census 0 non-Geist, slop 0/217, no-pop 0.00, TL-step .034. Help "Slot codes" gegate op `slotPickOffered`.
Gebankt: `text-wrap: balance` reset `white-space: nowrap` (CTA brak in twee regels) → nowrap opnieuw op het kind zetten.
QA-TOOLING: `_a11y-contrast.mjs` meet al sinds INKHW verkeerd (vaste offset left+4/top+4 op glyphs; 16/39 fails op HEAD
vóór r5) → herkalibreren, NIET de build ertegen "fixen".
Niet gedaan/Tim-calls: (i) compact landscape 852×393 houdt de 2-koloms band (console zou 84px zijn; skin wél) · (j) LAST
VENDS alleen ≥1000px hoog (console-hoogte = kastbody; 10 elementen = 595px op 1440×900) → in de bon, of van desktop af? ·
(k) rechter turntable-ghost staat 40-64% achter de console (links 0%) → smallere console of turntable-geometrie? ·
(l) folds ≤790px laten "SWOOBZ ORIGINALS" uit de naamplaat.

### BOUWRONDE 6 = GECOMMIT — autisk-r4 residuen, orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37)
(1) Schaduw: de plate HEEFT geen geschilderde ellips (luminantie-profiel bewezen) — de blob was `.vend-plateau` verankerd
aan de stage-KOLOM (incl. rail + codepaneel) → nu een track-box die de turntable spiegelt, fracties van 520×760
(SHADOW_FEET 718/760, bleed .11, depth .13); top-delta vs voeten −1.4…−4.6px op 6 viewports, breedte 1.22× kast
(1.22× de PAIR op desktop). (2) Portrait select: padding-right was de verkeerde hendel (waarde is links uitgelijnd) →
compacte ▼ i.p.v. crème tab; clearance ≥4.4px voor de breedste optie op 360. (3) 360 rail collapsed in READY, 95px in
vending/settled; CTA-label en rail-groei op HETZELFDE frame (6px CTA-verschuiving = bestaande disclosure-slot). (4)
`.vend-root` overflow: clip → scrollTop 0 na focus/raw-write op 5 viewports. (5) Keypad: past niet eens bij gap 0 (9×44=396
> 370/392) en 2e rij valt 44-50px onder de vouw → hele keys verbergen via runtime `keypadColumns` (1366/1280 tonen
A B C D | 1 2 3; glas + toetsenbord houden alle 20) — Tim-call (h) blijft (40px key lost het ook niet op, ~36px wel).
(6) Rechter ghost: 3.8% zichtbaar op elke fold (links 44-68%) — z-order kan dat niet oplossen; console werpt nu schaduw in
de naad (flank 161→138) zodat het "erachter" leest — Tim-call (k). (7) `_a11y-contrast.mjs` herkalibreerd naar Range-rect:
45/45 pass, 33/36 rijen identiek aan r5-probe. Gates: 18/18 + portrait 9/9 + no-pop 0 + TL .024 + tierdiff 0 + census 0.
Residu: 852×393 rail 114px leeg in ready (in de Tim-call-zone i).

### QA NA RONDE 5+6 (blind)
- **swoobz-brand-cohesion-qa: ATTESTED** (0 critical/high). Census 1741 nodes 100% Geist, 0 em-dash, 0 slop; product-reactive
  9/10 + 1 n.v.t.; skeleton-rects byte-identiek over tiers; geldwells identiek; topstrip-finding van eerder GESLOTEN (pixels
  234/175/38 per tier); settled-bon tier-invariant (Glass Box) = correct. MEDIUM: op OBSIDIAN krimpt de toon-scheiding
  console-vs-bon van ~200 naar ~47 → koelere navy op de bon of sterkere naad (polish; hangt samen met Tim-call b).
- **autisk r5+r6: geometrie CLOSED beter dan spec (flush ≤.02px, centring ≤.46px, tierdiff 0.00, alle 5 r4-residuen dicht met
  marge, opening no-pop). Maar: BLOCKER 1 — de 700ms skin-ease bestaat niet in de paint: `background-image: linear-gradient(var())`
  interpoleert niet → console-emaille snapt in 1 frame (stap 60/255) terwijl de kast nog 600ms draait = STORM-console op een
  TIDE-kast; alleen `color` eased. Fix: `@property` kleur-registratie óf twee gestapelde gradient-lagen cross-faden op opacity,
  gate op PIXEL-stap ≤8/255 en spanne 650-750ms. BLOCKER 2 — reveal-scrim dimt de KAST-kolom (.56) maar niet de console (1.00),
  harde 3px stap over de hele hoogte (x=356/841) — zelfde kolom-verankeringsfout als de schaduw in r6 → scrim op de PAIR +
  featheren of hele kamer uniform dimmen; gate: console-vs-kast ratio binnen .05, geen kolomstap >.05. FOUTEN: (3) tier-caption
  `display:none` op ≤768 hoog én 1280×800 (identiteit + 1-in-N verdwijnt; twee verschillende drempels) → altijd tonen, korte
  vorm; (4) naad kast/console = venster op de rechter ghost (chroma tot 40, tray-blok zichtbaar) → opaque chassis-slab
  achter de pair (sluit Tim-call k); (5) LED-lampjes: op STORM inverteert de polariteit (lit = lichter/hol dan unlit), drie
  hues (mint/periwinkle/amber) terwijl option-2 alle lampjes AMBER tekent → één amber + donkere bezel + glow; (6) landscape
  labels over de hoekschroef ("P" doorsneden) → inset ≥ schroef; (7) 1366/1280 keypad toont 3 van 5 kolommen met 55px gat
  (Tim-call h: ~36px key, of digitrij weg <1440). Nits: 1366 select 3.23px clearance; 9.5px type (SWOOBZ ORIGINALS + legal)
  op desktop; help ✕ tegen amber rail; portrait 6px CTA-sprong in één frame onder de duim bij VEND (easen). Verdict: desktop
  1440/1920 conditional · 1366/1280 FAIL · reveal FAIL · vending/opening/portrait/help PASS · landscape conditional.

### BUNDEL → BOUWRONDE 7 (codotty): autisk-blockers 1+2, fouten 3-6, nits; (7) = Tim-call h

### BOUWRONDE 7 = GECOMMIT — autisk-blockers r5/6, orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37, frames VIEWED)
(1) Skin-ease ECHT: 19 skin-vars als `@property <color>` + één transition op `.vend-root` 700ms cubic-bezier(.35,.9,.3,1) (=
turntable-curve); per-frame stap 7/255, start op hetzelfde frame als de transform; reduced-motion instant. Frame f08-282ms
toont half-emaille bij half-rotatie. (2) Reveal-scrim: één uniforme `RevealScrim` (flat rgba, α .46 settled / .40 cutscene)
+ `.vend-console::after` zelfde dim (z-order r5 behouden: kaarten reiken 31px in de console); GEEN backdrop-filter (front-kast
is eigen composited layer → blur liet hem op ¾ sterkte); console-vs-kast alpha-delta .0019, kolomstap max .022. (3) Caption
nooit weg: " VENDS GOLD" in `.vend-cap-long` (display:contents → tierdiff 0.00 blijft) verbergt op ÉÉN drempel
`(landscape) and (max-height: 820px)`, brand-regel op dezelfde; console-overflow nu 0 op elke hoogte 768-1080 (HEAD had
20-37px in de ongeteste band 821-860). (4) Chassis-slab #0E1116 in pair-coördinaten achter de naad (z6): luminantie-range
6.5, chroma ≤9, alle tiers. (5) Lampjes: één amber #FFB63A + glow op bezel #0E1116, unlit = bezel; exact één lit per tier.
(6) Landscape label-inset 8px → 6.00px vrij van de schroef. (7) select 18px → 6.33px op 1366; brand/legal 11px, fold 0;
help ✕ 10px onder de rail; portrait CTA-sprong was NIET de disclosure-slot maar content-hoogte (27px well vs 21px regel) →
CTA_LINE_PX/CTA_WELL_LINE_PX gepind, offsetTop-delta 0.00. Alle standing gates groen (18/18, 9/9, no-pop 0, TL .024,
tierdiff 0, census 0, slop 0, a11y 45/45).
Gevlagd: kamer-scrim + tier-glow declareren nog `transition: background 700ms` op een gradient (zelfde inerte klasse, laag
erachter) · reveal-blur weg (mechanisme nodig als gewenst) · 3× 9.5px strings resteren (LAST VENDS-subregel, SEED-subregel,
landscape legal) · portrait heeft nergens de 1-in-N (Tim-call m).
Learning (codotty, gebankt LPAINTGATE-0902): een gedeclareerde transition is geen bewijs — gate op geverfde pixels per frame.
- **autisk re-gate r7: blockers 1+2 CLOSED (ease span 702-720ms op de curve, start op turntable-frame; scrim Δ .0014 settled /
  .0153 cutscene, geen kolomstap; blur-verlies is géén gemis), seam/lampjes/caption 64/64/landscape 852+740 PASS, reduced-motion
  en opening schoon.** NIEUW: N1 REGRESSIE — pack-price `10.00` op 1366×768 gesneden (42.9px tekst in 38.2px box, −4.67px;
  codotty's "6.33px" was op 800 hoog gemeten — console schaalt met HOOGTE); fix: letter-spacing weg in de well / chevron-gutter
  10-12px / 12px font <790 hoog. N2 (pre-existing sinds r5, DERDE kolom-verankering): settled-bon gecentreerd op de kastkolom
  (462px breed in 430px vrije kolom) → 32px (1440) / 50.6px (1366) achter de console, COLLECT 16-23px afgesneden, "no g[old]"
  afgekapt → bon op de PAIR centreren of breedte clampen. N3: help-panel snijdt onderste tekstregel op 1366×768 (padding +
  fade). N4: 1024×600 landscape schroef over "+"-label (−6.23px). N5: index.html laadt Google-Fonts-link vóór de inline
  achtergrondstijl → witte eerste paint bij trage font-fetch. Residuen bevestigd: kamer-scrim/glow snapt in 1 frame (stap 10-28)
  · 9.5px legal in landscape + SEED-subregel · portrait zonder 1-in-N (Tim-call m).

### BUNDEL → BOUWRONDE 8 (codotty): N1-N5 + kamer-scrim/glow-ease + 9.5px-strings

### BOUWRONDE 8 = GECOMMIT — orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37)
N1 select: letter-spacing 0 in de well + chevron-gutter 12/4px + 12px digits onder 790 hoog → 0/38 fails (was 19/38), 1366×768
= 10.00px, worst 7.00px op 1366×760. N2 bon + rip-kaarten: `--vend-clear-r` uit de console-positie teruggerekend, als `right:`
op settled-overlay + rip-root → bon 10-30px vrij van de console, COLLECT echt klikbaar op 1366/1440/1920, derde rip-kaart
vrij (z-order r5 behouden). N3 help: eigen scroller met 18px mask-fade + 26px padding (kaart-mask en sticky-pseudo bewezen
fout). N4: top-schroeven 5.48px via tracking; onderste screw = symptoom (zie blocker). N5: inline bg vóór de font-link +
font-link van het critical path (media=print/onload) → eerste frame donker op dev én dist (A/B-control reproduceerde het wit
niet — eerlijk gevlagd). Kamer-scrim/glow: `@property`-vars op dezelfde 700ms klok, transitionrun→end 704/696ms, stap ≤1.13.
9.5px strings → 11px (legal landscape, SEED-subregel), fold 0. Alle standing gates groen; a11y 45/45.
**NIEUWE BLOCKER (nooit gegate band): landscape ≥941 breed én <768 hoog (1024×600/640/700, 1280×720): attached console 124-
167px breed, content +30…+205px over, VEND ONZICHTBAAR op 1024×600/640.** Fix = hoogte-term in het `compactLandscape`-predicaat
(<768 hoog → de al gegate 2-koloms band). Geautoriseerd door orchestrator → ronde 9.

### BOUWRONDE 9 = GECOMMIT — landscape <768 hoog → band (orchestrator-geverifieerd: hashes identiek, tsc 0, 37/37, frames VIEWED)
Console-box is een functie van HOOGTE alleen (dvh); eerste fit op 754 met 0.17px marge, plateau vanaf 763 → drempel
`ATTACHED_MIN_H = 768`. Eén const-blok: `MQ_BAND_LANDSCAPE` = `(max-width:940px) and (landscape), (landscape) and
(max-height:767.98px)` voor JS matchMedia ÉN CSS; `MQ_ATTACHED` = `(min-width:941px) and (min-height:768px)` vervangt 5
queries; `compactLandscape` leest nu eager (geen 1-frame flip). Extra `MQ_BAND_WIDE` (band ∧ ≥941 breed): kast-cap 200→380px,
stage-track = cab + 36px pijl-gutters, gecentreerd max 1180px — want het predicaat alleen gaf een 200px speelgoedmachine
linksboven (band-1366x760 eerste pass, niet geshipt). Telefoon-band byte-identiek (852/740). Pariteit JS↔CSS 0 verschillen op
1px-sweeps (768-lijn, 941-lijn). Band-folds 1024×600/640, 1280×720, 1366×760, 1440×767: overflow 0, 0 <44px, VEND in fold,
plate dekt (geen zwarte L), skin live, schroef ≥6px (sluit N4). Echte ronde (VEND→rip→SKIP→COLLECT met page.mouse) PASS op 4
folds. Alle standing gates groen; r8-werk ongeregresseerd. r8-N4 tracking-regel verwijderd (onbereikbaar). Open: `_orch-r5-gates`
kent de nieuwe folds nog niet (r9-band/journey dekken ze) → in de standing gate opnemen; ~200px vloer onder de machine op de
brede band = compositie-call.
- **autisk re-gate r8+r9: N1-N5, scrim-ease, 11px, 768/941-pariteit, band-folds, attached-geometrie (tierdiff 0), portrait,
  opening — ALLEMAAL CLOSED, 0 regressies. Verdict: attached desktop SHIP · portrait SHIP (mits help ✕) · opening SHIP · band
  NO-SHIP → OVERALL NO-GO (nipt).** BLOCKER: RevealScrim rendert binnen de attached pair → in BAND-modus (nu de default voor
  laptop-hoogtes) blijven de crème kaarten .81-.98 terwijl de kast .52 dimt (spread .463 vs .066 attached) → scrim hoisten naar
  de band-root. FOUTEN: help ✕ zit in de r8-scroller en scrolt uit beeld (−44/−90/−198px; portrait heeft geen Escape) → ✕ + rail
  in sticky header; native Windows scrollbar in de crème kaart (thin + palette, 1px overflow wegronden); geen top-fade;
  rip-caption `YOUR 3 PACKS · EASY · TIDE` grijs op crème enamel ≈2:1 → donkere pill/inkt; <941 breed (bv. 940×800) nog de 200px
  speelgoedmachine met 58% lege vloer → wide-band cap ook daar; marquee-wordmark gesplitst in het hero-frame van de opening
  (`Z … SW`) → fase 0 vasthouden tot de hand-over. NITS: ◀▶ asymmetrisch in attached (▶ 174-216px los in de kamer); bon 25px
  van het optische machine-midden op 1366; 10px SWOOBZ ORIGINALS + 10.5px portrait-badge; wide-band top-heavy (38 boven /
  166 onder) → cap 440-470 op ≥1280 + kolommen iets donkerder in rust (compositie-call autisk: band FIT ok, FOCUS niet).

### BUNDEL → BOUWRONDE 10 (codotty): band-scrim (blocker) · help-header · rip-caption · <941-band · marquee-hold · nits

### BOUWRONDE 10 = GECOMMIT — orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37, cutscene-1366x760 + marquee VIEWED)
(1) Band-scrim: kaarten krijgen dezelfde `::after`-dim als de console (`--vend-reveal-dim`); Δα kaart-vs-kast ≤ .014 op 1366×760/
1024×600/1280×720 (was .463); onderliggende bug: `inset:0` pseudo op NIET-gepositioneerde `.vend-cta` dekte het hele blok → dubbel
gedimd (α .709 = 1−(1−.46)²) → `position:relative`. 852×393 settled: bon dekt de hele kast, geen referentie (eerlijk gemeld).
(2) Help: ✕ + rail in card-header (flex-sibling, geen sticky), ✕ constant y op 5 folds; thin scrollbar in palette; top-fade;
≤2px overflow weggerond. (3) Rip-caption op inkt-pill: 7.96-8.40:1 alle tiers. (4) Smalle band: kast-cap krijgt een BREEDTE-
term `min(460, (100dvh−156)×.6842, 100vw−690)` vanaf 853px → 940×800: 250px, 900×700: 210px, telefoon-band byte-identiek.
(5) Wide-band cap 380→460 (413px op 1366×760), kolom gecentreerd; luminantie-wash op kaarten GEBOUWD EN VERWIJDERD (caption
4.88→4.31 contrast). Pre-existing gevonden: band-mode STORM-caption 3.75:1 (caption op `--sk-lo`, register berekend op
`--sk-face`) → Tim/artotty kleurregister-call (n). (6) `marqueeHold` prop in VendingMachineCanvas (32 regels, enige canvas-edit
in 10 rondes): wordmark heel en gecentreerd tijdens de opening, scroll start vanaf die offset. (7) ◀▶ gespiegeld om de PAIR
(gap 8.0/8.0), band-pijlen 6px van het glas (waren erop); bon via `--vend-clear-l` op het geschilderde machine-midden (0-2px);
eyebrow + portrait-badge 11px. Standing gate `_orch-r5-gates` nu 27/27 incl. 1024×600/1366×760/940×800. Twee probes wezen naar
vreemde poorten (waarvan één 5283 = Tim) → nu `process.env.URL`.
- **autisk re-gate r10: band-scrim CLOSED (één α .460/.400, spread 0.0000, geen dubbel-dim, bon boven de dim), help CLOSED,
  rip-caption 5.6-8.7:1, wide band 1366×760 = machine rangeert 4.5× eerst, marquee heel, pijlen Δ0.34px, bon Δ0.9px, tierdiff 0.00,
  portrait onaangeraakt, gates 27/27. Verdict: attached/portrait/opening/wide band/telefoon-band SHIP · smalle band 853-890
  NO-SHIP · 1024×600 NO-SHIP → OVERALL NO-GO (nipt, 2 nieuwe).** (1) REGRESSIE r10-item 4: breedte-term start op 853 bij
  `100vw−690 = 163` < de oude 200 → kast krimpt 200→163 (−18.5%) bij 852→853 → `max(200, 100vw−690)` of starten waar hij 200
  kruist (~890); 1px-sweep bewijzen. (2) 1024×600: kolom-masonry herbalanceert bij settled → CUTSCENE springt van rechtsboven
  naar onder de grijze VEND (leest als primaire knop), alle kaarten ~30px omhoog → CUTSCENE op vaste grid-slot, LAST VENDS in
  gereserveerde cel. Nits: top-fade van help ook op scrollTop 0 (eerste kop gewassen) → conditioneel; `.vend-slot-tag` A1..D5
  10px (enige sub-11px); 900×700 machine wint maar 5% op de grootste kaart (compositie); root clipt 47px met help open op
  1366×768 → help-open state in de standing gate. Methode-les: same-instant A/B (scrim aan/uit) + ratio-histogram = meting
  van record voor overlay-effecten. Retest-teller band-klasse: 2 van 3 volgt.

### BOUWRONDE 11 = GECOMMIT — orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37)
(1) 853-stap: `max(200px, 100vw−690px)` in de min → 1px-sweep 850-856 en 888-892 op h=650/700/760 monotoon, eerste groei op
891, 852×393 byte-identiek. (2) 1024×600 masonry: `column-count:2`-balancer verving door twee DOM-kolommen met vaste
membership (A: identity·machine·VEND·disclosure; B: CUTSCENE·price·packs·LAST VENDS-gereserveerde cel 40px) → 23 boxes,
0 bewogen tussen ready/vending/settled op 6 folds; bonus: 12.86px CTA-breedte-sprong onder de duim weg. Cel collapsed
onder 480px fold (852×393) by design. (3) Help top-fade alleen bij `is-scrolled` (A/B 0.0 delta op scrollTop 0). (4) slot-tags
11px, 0 geclipt, cellen ≥44.55. (5) help-open rijen in `_orch-r5-gates` (ready-fase; rootOv 47 = plate-bleed onder clip, docOv 0).
BONUS: band-STORM caption 3.75→5.27:1 op alle laptop-folds; alleen 852×393 nog 3.75 (register, Tim-call n). Alle gates groen.
- **autisk re-gate r11 (differentieel tegen herbouwde r10 op 5296): 853-stap CLOSED (200 flat 850-890, +1 op 891), 1024×600/
  1280×720/1366×760 rects 12/12 Δ0.00 (r10: CUTSCENE Δ322), help CLOSED, slot-tags 11px, attached+portrait rects identiek aan r10
  tot 2 decimalen, marquee heel. NO-GO (nipt, 2 nieuwe): BLOCKER 852×393 settled — `.vend-controls` overflow-y:auto krijgt
  content 413 > 377 → witte native scrollbar over de art + 15px gutter verschuift 11/12 boxes → LAST VENDS daar helemaal
  weglaten (<480 fold) of `scrollbar-width:thin` + `scrollbar-gutter:stable`. FOUT: gereserveerde LAST VENDS-cel = leeg
  crème paneel in READY op 1024×600/1366×760, kolombodems 75/60px uit balans → placeholder in inkt-register + reserve
  trimmen (bodems binnen 15px). Nits: pijl-glyph boven de help-scrollbar-thumb; LAST VENDS geclipt op 852×393. Retest-teller
  band: 2/3 gedaan.

### BUNDEL → BOUWRONDE 12 (codotty, laatste vóór escalatie): 852×393 scrollbar/reflow · LAST VENDS-cel · scrollbar-glyph

### BOUWRONDE 12 = GECOMMIT — orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37)
LAW ontdekt: **headless Chrome rendert hier GEEN scrollbar** (alle flags → 0px gutter; headed: 15px platform / 10px thin /
8px webkit) → scrollbar-gates altijd `headless:false`. (1) 852×393 + 740×360: LAST VENDS niet in de band <480 fold in ELKE fase,
band-CTA nowrap (13px stap <800w), 380-fold trimt marges → overflow 0/0/0, 0 boxes bewogen, geen scrollbar-pixels;
`scrollbar-gutter:stable` gebouwd en VERWIJDERD (kostte 43px kolom op 740×360 en caption-contrast 5.27→3.75 op 1366×760).
(2) LAST VENDS-cel → readout-rij (legend links, laatste vend + `+N` rechts, "no vends yet" leeg), 87→36px, kolombodems 11/6/6px.
(3) Help-scrollbar: `scrollbar-width` wint van de webkit-suite → standaard-props achter `@supports not selector(::-webkit-
scrollbar)`, webkit 8px + buttons none → glyph weg (fixture-control bewijst dat de scan een knop kán zien). Marquee-gate herbouwd
(t2300 was mid-dolly: crop raceerde de camera → nu t700 + t1600, identieke getallen = bewijs van de hold). Alle gates groen.
**SUPERSEDED door Tims ruling (spec E): de band-layout gaat eruit → ronde 13 = herbouw "altijd aangebouwd".**

### BOUWRONDE 13 = GECOMMIT — ALTIJD AANGEBOUWD (spec E), orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37, VIEWED)
Band-modus voor landscape VERWIJDERD (486+/949−). Schaal = LENGTE `--vend-cab = min(cap, (100dvh−chrome)×.6842, (100vw−128)/
1.3863)`, geen transform (44px-vloer verbiedt scale<1; canvas zou resamplen). Twee console-tiers op HOOGTE: FULL ≥768
(chrome 250) · COMPACT <768 (chrome 148 gemeten; stack 397px; BALANCE·PRICE·PACKS (2-rij steppers)·TOTAL/MAX WIN·VEND; identiteit
+ 3 machine-keys + caption + CUTSCENE + legal + ? in een slimme topstrip). `CAB_TIER_CAP` 354.42 = maat van FULL op zijn
drempel → pair-grootte CONTINU over de switch (alleen inhoud stapt). `ROTATE_MIN_H` 580: telefoon-landscape (852×393, 740×360,
956×440) = rotate-gate, arithmetisch onvermijdelijk (console-breedte ≈ .356×hoogte; 440px koopt geen 174px plaat) → TIM-CALL (o):
phone-landscape heeft geen spel. Tabel: console op 9/9 landscape-folds, flush ≤.02, alkoof-off ≤.46px, wandclearance 22-39px.
Gates: r5-gates ALL PASS (15 folds×3 + help + rotate), r13-measure 0 fails/0 sub-11px, niche ≤.46, portrait 0 diffs/275 boxes
(differentieel tegen HEAD), parity 0 + monotone 580→1080, no-pop 0.00 (incl. 1366×760), tierdiff 0.00, ease = HEAD, scrim pair
≤.0094, headed scrollbars 15/15, journey 4/4, a11y FULL 45/45 + COMPACT 30/30, reduced-motion ok. Opening compact t2900 VIEWED:
console fade-t in op zijn plek. Nit: VEND-label wrapt met hangende "·" op regel 1 (gate-literal, niet aangeraakt).
- **jesse r13: comprehension PASS** (compact console = "genuine success": geld/kosten/steppers/wisselen/top prize/help allemaal
  ✅, VEND-wrap leest als één knop). Premium-look FAIL op 1 item: **R1 reveal-payout-ribbon zonder backing over de doodle +
  glazen tray op de COMPACT tier** (1366×760, 1024×600) — op FULL/portrait staat hij op de donkere vloer → ribbon onder de kast of
  dezelfde donkere scrim als de MULTIPLIER-strip (codotty). GEEL: help-copy "or the buttons" op compact zonder tier-keys
  (themotty/codotty; tweede keer dit patroon); tier-badge 350px van de pijlen → puls bij rotate; rotate-gate leest als error-scherm
  (geen crème/amber/cyaan/wordmark, phone-icoon in de verkeerde oriëntatie, geen pijl) → artotty→codotty; topstrip leest als
  app-header, niet als kast (geen comprehension-fail). Standing yellows (COLLECT, CUTSCENE, drie "x") staan.
- **autisk r13: NO-GO.** CLOSED: console 9/9 flush ≤.013, alkoof ≤1px, geen bandcol, 44px 0, tierdiff 0.00 (52 FULL/34 COMPACT),
  ease op curve, scrim strip=console=.554, naad ≤15.7/chroma 9, lampen, bon+COLLECT 9/9, help, reduced-motion, rotate-gate,
  portrait 0.80% (=marquee), pair-continuïteit 767↔768 = 0.00. BLOCKERS (alle COMPACT): B1 `.vend-rail` overflow:auto 29px over →
  native scrollbar in de VENDING-band (r11/12-blocker terug in nieuwe container) → hidden + hash truncaten/hoogte; B2 CTA
  "SKIP · SHOW ALL PACKS" 180px in 160px box → "CP · SHOW ALL PAC" → 12px in COMPACT; B3 buurmachine schijnt tijdens de opening-fade
  door de translucente console op de PRICE-well → console als OPAAK object infaden (backing plate/wipe). FOUTEN: VEND-wrap
  hangende "·" (3px overshoot) + systemisch: 4 andere wraps breken op een separator → nowrap-groepen; sub-11px in SETTLED (10px
  multiplier-sublabel, 9.5px gold-chip, 360 legal 9.5) — r13-gate mat alleen READY; ENTER CODE/keypad gecentreerd op de KAST
  (122/142px van de pair-as) én nog los donker glas → op pair-as + console-tokens; opening-hero: kast 122px links van
  alkoof-midden (console reserveert) → camera op kast tijdens dolly, settle op pair bij fade; topstrip = browser-toolbar
  (viewport-breed, drop-shadow) → op pair-breedte met chassis-vocabulaire (jesse zei hetzelfde); OBSIDIAN wells lezen niet als
  inzet → lichte inner-bevel; marquee-wordmark meestal fragment → wordmark vast + message-strip; COMPACT toont naam noch
  gold-rate (spec E2 staat dat toe, HANDOFF zei "keys in strip") → badge `EASY · TIDE · 1 IN 20 · UP TO 100x` als het past.
  Nits: rotate-icoon liggend zonder pijl; chip-grid 2+1; code-panel verdwijnt bij settled (gat); munt-glyph zonder lucht.

### BUNDEL → BOUWRONDE 14 (codotty): autisk B1-B3 + F1-F9 + jesse R1-R4 + nits

### BOUWRONDE 14 = GECOMMIT — orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37, 1366×760 vending + rotate-gate VIEWED)
B1 rail: chips = nowrap rechts-uitgelijnde conveyor met masker, band declareert zijn rijen, overflow hidden in ALLE tiers (FULL
overfloweerde óók bij >3 packs — r13 mat nooit >3) → over 0, headed 0 failures met must-fail control. B2 CTA: één regel is
onhaalbaar (138.6px op 11px in 137px) → geauthorde break in twee nowrap-frasen, separator visueel verborgen op compact,
textContent intact; FULL `VEND 20 PACKS · 20.00` clip (2px) ook gefixt. B3: console + slab komen via OPAKE wipe (clip-path,
bleed 40px) → controle-gate 32 FAIL / echt 0 FAIL; no-pop 0. F1/F2: separator-gate 56→15 orphans, alle in `.vend-machine-
caption` (FULL) — twee fixes gebouwd en teruggedraaid (nowrap-spans breken tierdiff; display:contents laat regelaantal per
machine variëren) → DESIGN-CALL. F3: 0 sub-11px over READY+VENDING+SETTLED (chip-multiplier was opacity 0 met cutscene aan —
daarom gemist). F6: topstrip = header-rail van de PAIR (max-width pair, fasteners, ink line, geen viewport-shadow; dL=dR=0.0)
— compliance-regel past niet in 425px → naar de statusband, 8.2-8.3:1. F7 OBSIDIAN wellRim. F8 marquee: wordmark vast +
sheen (LOGO_GAP weg), 0 pixels >sheen. F9 lange badge op 1280×720/1366×760/900×700; 1024×600 mist 2px → naam+ceiling, gold-rate
verdwijnt op 602px-drempel. R1 ribbon op MULTIPLIER-plaat 16.5:1. R2 help tier-aware. R3 badge-puls 340ms box-shadow. R4 rotate-
gate crème plaat + AUTOMAT + portrait-icoon met amber boog, VIEWED = product. NIET GEDAAN: F4 (code-panelen op pair-as +
console-tokens), F5 (opening-hero: kast 122px links = (seam+console.w)/2×cab; camera-pan lost het niet op, alkoof zit in de
plate → stage/plate-offset restructure), nits (chip-grid 2+1, munt-lucht, BALANCE-well). Residu: niche 1.01px vs 1.00 gate op
1366×760/1280×720 (shrink-to-fit shell sub-pixel). Gate-blindheid ×3 gevangen door must-fail controls (ghost/marquee/overflow).
ORCHESTRATOR-CALL caption-conflict: FULL-caption paint altijd één regel via het r7-mechanisme (`.vend-cap-long` hide op ELKE fold
= `EASY · TIDE · 1 IN 20 · UP TO 100x`), textContent intact → geen wrap, tierdiff 0.

### BOUWRONDE 15 = GECOMMIT — orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37, hero t1600 + settled VIEWED)
F4: stage-`margin-right` (pair-centrering) werd geërfd door de code-panelen → `PAIR_MID_SHIFT` als `position:relative; left`
(paint, geen layout) → −122/−142 → ≤.01px; panelen op console-tokens (CARD_FACE_BG, --sk-line, lip, seat, 2 fasteners), contrast
8.65-14.57:1 op 3 skins; h90 in alle fasen. F5: STAGE-offset `hero = anchorCx − cabinetCx` tijdens de hero, teruggegeven over
de wipe met `OPEN_SLIDE_MS 340` (< 400 wipe, anders landde de laatste stap op het hand-over-frame: −2.4/−3.5px) → kast op
alkoof-midden ≤.04px t.m. t1600, pair in rust ≤.02px, no-pop 0.00, wipe-gate 0. C1: ÉÉN regel is arithmetisch onmogelijk boven
11px (280.8px "HARD · OBSIDIAN · 1 IN 40 · UP TO 1000x" in 164-246px plaat) → geauthorde 2 block-halves, separator in textContent
uit de paint → 0 orphans, caption-hoogte identiek per machine, tierdiff 0.00. C2: bron was integer `offsetLeft/Width` in
`layoutRect()` (alleen zichtbaar bij fractionele `--vend-cab`) → painted rect ÷ ancestor-transforms → ≤.02px op 9/9. N1: chip-
grid gepad → nooit een lone chip (1-20 packs). N2: munt-gleuf als flex-item met `COIN_AIR_PX 8`, well-padding 8; compact-tier
laat de gleuf weg (122px content in 102px well). Alle gates groen; portrait 0 UI-diffs (21 sub-px diffs in roomcam = C2).
Open/design: ENTER CODE-readout blijft in de donkere statusband (crème-plaat kost 34-44px stage op 1366×768 → slot-pick weg);
munt-gleuf op compact vereist "USDC" droppen (copy). Learning LROUNDING-0902: integer offset-API's verbergen sub-pixel drift.
- **jesse r15: comprehension PASS (0 opaque), premium-look FAIL.** Alle r13-items YES (ribbon, topstrip = meubel, wisselen
  onmiskenbaar, rotate = product, hero intentioneel, 2-regel caption designed; openfade-blocker CLEARED — skip-pill leeft tot
  3894ms vs overlay 3876ms). RED: **MAX WIN afgekapt op 1024×600** (HARD × 20 × 10.00 → "200000.0", scrollWidth 81 > 64; 1366×760
  81 > 76 breekt de rim) → wells voor 9 tekens op compact of type verkleinen bij overloop. GEEL: settled-paneel op 1024×600
  krijgt een rauwe scrollbar, chip-rij half gesneden, RG-pill erachter gesliced ("LY FAIR / MITS"); "TAP TO CONTINUE" kost twee
  taps aan het eind van de reveal (tap 1 doet niets); tray-chipstrip snijdt de eerste chip zonder fade (cutscene OFF); "GOLD VEND"
  boven NET +0.25. Standing: COLLECT, CUTSCENE staan; drie "x" LARGELY RESOLVED (alleen help-×-glyph). Help-modal = enige
  register-breuk (plat donker web-modal).
- **autisk r14+15: geometrie AF (hero ≤.04px, wipe opaak met must-fail control, tierdiff .02/.00, niche .018, code-panelen .01,
  flush .013, 0 <44px, 0 sub-11px over 54 phase-folds, CTA nooit over, marquee heel, caption designed, rotate/help/badge/ribbon
  CLOSED). NO-GO: BLOCKER 1 — cutscene `SKIP · SHOW RESULT` (70% opaak) ligt op alle COMPACT folds over de compliance-regel
  (127×13px op RTP-regel, 114×7 op PLAY SAFE) → eigen rij boven de statusband of als key in de band, nooit translucent over
  legal copy. BLOCKER 2 — FULL rail overflow:hidden snijdt de seed-zin mid-woord ("REVEALED ON THE REC", 27px over op 1366×768)
  → hash korter / ellipsis op de staart. FOUTEN: lone chip terug op 1024×600 settled ([2,1], pad telt niet op lijn-capaciteit);
  help-scroller padding-right 0 tegen 8px gutter + 7px overflow roept toch een bar op; flankers staan BUITEN de alkoof met cyaan
  marquee (r1-residu #1, Tim-call a); portrait geen safe-area (BALANCE-glyphs op y=0, legal op laatste rij) → env(safe-area-
  inset). Nits: TIDE caret bijna onzichtbaar (donker op donker) → amber/LED-token; header-rail zweeft 15-25px boven de kast;
  statusband = enig donker glas onder crème chassis.

### BUNDEL → BOUWRONDE 16 (codotty): autisk B1/B2/N1/help/safe-area/caret + jesse MAX WIN/settled-600/TAP-once/tray-fade/help-×

### BOUWRONDE 16 = GECOMMIT — orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37)
(1) `--vend-legal-h` gemeten reserve: rip-laag + settled-overlay eindigen op `max(--vend-panel-h, --vend-legal-h)` → SKIP/ribbon/
TAP TO CONTINUE krijgen hun rij by construction; 0px overlap op 12 folds × on/off × 3/20 packs; control rood. (2) Seed-regel als
flex-rij: hash absorbeert (`flex 0 400 auto`, floor 5ch), staart rigide (0.1px shrink = 1 karakter door floor/ceil), portrait
dropt de staart → 0 razored glyphs. (3) TOTAL/MAX WIN-rij gesplitst op worst case (`totBasis`), tracking 0, compact padding 4 →
1296 well-readings 0 overflow, worst "200000.00" 3.08px slack. (4) Chip-rij = declared grid (`repeat(measured cols)`) — de r15-pad
WRAPTE VOORBIJ de orphan → nu pads in cellen; 1-20 packs 0 lone chips. (5) Bon-body eigen 8px thumb + fades + 22px pad; RG-pill
via dezelfde reserve 0 overlap; fit-meting op ResizeObserver (1-frame race was de flakiness). (6) "Twee taps" NIET REPRODUCEERBAAR
op de terminale staat (jesse's probe klikte mid-reveal = geldige fast-forward): 24/24 één klik → bon; `rip-ribbon` class voor de
gate. (7) Tray-conveyor mount alleen hele chips (band zegt al "VENDING 8/20"). (8) Help padding-right 14, round 8, ✕ = getekend kruis
(was ×-teken) — 1366×760 scrolt nu 28px (eerlijk gemeld). (9) Safe-area `max(4px, env())` → glyph +2.5px, legal 4px van de rand.
(10) Caret in well-amber: 10.81:1 op 3 skins (was 1.03-1.06 op TIDE/STORM). (11) Header-seam box 0, painted 10-12px vs pair-seam
8.7-9.9 (Δ1.3-2.1 zit in het canvas). Alle standing gates groen, 4 must-fail controls rood op commando.
LAWS gebankt: Range-rects behouden pre-ellipsis layout (LCLIPGATE); vite-watcher op OneDrive-pad serveert stale module → marker
van de laatste edit checken vóór een gate telt (LSTALEMOD).
- **autisk r16: GO.** Alle r14/15-blockers + jesse's 5 items CLOSED op de productie-bundle (markers geverifieerd in dist), 12/13
  claims bevestigd, standing gates groen op de ONGEWIJZIGDE r15-library. OPEN (cosmetisch, één fold): lone chip 1024×600 3 packs
  [2,1] — de r16-pad houdt cel 2 dus de orphan staat nu links → 3 kolommen als 3 passen / laatste rij centreren. FOUT: help-legal
  onder de 18px bottom-fade in ongescrolde staat → in card-footer buiten scroller. Nits: bon-fade 16→32px; help-thumb te donker;
  1366×760 help scrolt 28px onnodig; seed-spatie `·1aee…`; TOTAL/MAX WIN wells ongelijk breed; tray rechterrand ≤1.5px; 20-pack
  ladder 10×2; `|∨|`-merk leest als glyph. Ongetest: echte iPhone safe-area (env() = 0 in desktop Chrome).
  LAWS: een must-fail control kan zelf blind zijn (perturbeer de GEMETEN nodes); draai de vorige ronde's gate-library
  ONGEWIJZIGD tegen de nieuwe build.

### BOUWRONDE 17 = GECOMMIT — pre-demo polish, orchestrator-geverifieerd (hashes identiek, tsc 0, 37/37, 1024×600 3 chips VIEWED)
(1) Lone chip: oorzaak was nooit de pad maar de kolomtelling uit een DECORATIEVE breedte (chip min-width 62 → 78px box × 3 =
250 > 226 kolom; tekst is 33-47px) → capaciteit uit de echte tekstvloer, rijen gebalanceerd ([3] / [3,2] / [3,2,2] / [3,3,3,2,2]),
elke rij eigen gecentreerde flex-line, pads weg; autisk's ONGEWIJZIGDE `_autisk-r15-M.mjs` 0 FAILS ×2 over 162 readings,
marges ±0.02px; de gate ving een eigen fout (content-box +16px/chip, symmetrisch → border-box). (2) Help-legal in `.vend-help-
foot` buiten scroller en mask, 10.5:1, string identiek. (3) Bon-fade 32px; help-thumb color-mix 55%; seed-spaties symmetrisch
6.83/6.82 via `white-space: pre`; tray rechter-mask 6px; gelijke totals-wells GEWEIGERD op meting (−7.44px op 1024×600).
Pre-existing (A/B tegen r16 identiek): nopop "worst jump" 18px = mid-dolly camera-sampling, hand-over 0.00.
**EINDSTAND 2026-09-03: autisk GO op r16 + r17-polish. Presentatiebouw klaar voor Tim. Tim-calls a-o open (zie eerdere blokken).**

### BOUWRONDE 18 = GECOMMIT a60c369 (2026-09-03, orchestrator Fable 5.1) — KEYCAPS + GETYPTE PACK PRICE
Tim: "de knoppen van de machine zien er niet uit als de preview" + "kunnen mensen een pack price intypen?".
(1) Keycaps: elke key (.vend-hwkey/.vend-key/.vend-cta/.vend-collect) is nu een verhoogde mechanische toets per skin —
`capEdge`/`capContact` tokens (`--sk-cap-edge`/`--sk-cap-contact`, rijden op de 700ms ease), CAP_DROP_PX 4, CAP_SINK_PX 2 op
:active, 3px speculaire lip (GEEN witte wash: die zakte OBSIDIAN-labels 7.24→3.08:1 — de a11y-gate ving het), LED-lampjes in
counterbore, wells met 1px bezel, disabled = opacity .62 (stil, niet plat). Contrast worst TIDE 12.58 · STORM 8.69 · OBSIDIAN 10.79.
(2) PACK PRICE `<select>` → `<input inputMode=decimal aria-label="Pack price" class=vend-priceinput>`: draft tijdens focus,
Enter/blur commit, Escape revert (via ref — stale-closure bug gevangen), komma toegestaan, floor op de cent, provider clamp
(0.10..balance) + UI-CAP OP 10.00 (ladder-top): ongecapt zou MAX WIN "19999800.00" 7px buiten de well op 1024×600 schilderen
(control R18-B bewees het). **TIM-CALL (p): speler kan niet boven 10.00 typen.** Box-sizing reset (input content-box vs select
border-box: 46 vs 44px). Gates: r5 ALL PASS, tierdiff 0.00, A/B 0/1321 boxes, cap 60/60, price 18/18 (door orchestrator zelf
her-gedraaid op 5294), worst 4/4+3/3, rm 11/11. Shots `vending-run/shots-r18/`.
BEKEND: `_orch-r16-lib.mjs setPrice()` zoekt nog een `<select>` → r16/r17 worst-case-arm dood (fix in r19); census 44px-query
mist `input`. LAW: geen backticks in de CSS-template-literal (comment-backtick = 29 JSX-fouten 1400 regels verderop).

### DESKTOP-AUDIT (autisk, 2026-09-03) — Tim: "op desktop heel veel ruimte, alignment nog niet goed"
Gemeten op r17-dist (`vending-run/shots-audit-desktop/OVERLAY-*.png`, `_autisk-desk-*.json/.mjs`). Console-grid zelf is EXACT
(13 kinderen dL/dR 0.00, ritme 6px, lampjes gecentreerd, flush 0.00) — het probleem zit BUITEN de pair:
A1 `--vend-cab` cap 520 → boven 1010px hoogte groeit niets: 1920×1080 = 24% schermoppervlak, 2560×1440 = 13.7% (920px muur per kant).
A2 compositie top-gepind (`align-items:flex-start`): midY −31 (1920) / −211 (2560), 96/456px dode vloer.
A3 alkoof-plate groeit door cover-clamp tot 5375px → nis 2.1× de pair op 2560 (pins ≤.02 groen: gates meten pin-fout, niet ratio).
A4 ENTER CODE + keypad = stage-breedte, 66-80px smaller dan de pair per kant, matchen geen enkele rand; preview zet de code-plaat
NAAST de pair als derde paneel — precies in de lege gutter. A5 1366×768 keypad toont 3/5 kolommen (Tim-call h).
B1 136px lege crème onderin de console op 1920+ (content top-anchored). B2 BALANCE-well eigen rechterstop (979.58 vs 966.27).
B3 TOTAL/MAX WIN 44/56 (Δ21px). B4 pijlen 80-91px onder pair-midden (`top:44%` op .vend-stage). B5 1px stagger codebar/keypad.
B6 vier key-lettergroottes (11/13/13.56/16). B7 hint-regel wrapt anders per fold. C1-C10 nits (settled-gat 108px, bon 2.47px over
de kast, bon-top mid-rij B, CLEAR-key maat, ENTER CODE-well 29px in 44px bar, 1280×720 verliest de picker = Tim-call).
→ BOUWRONDE 19 (codotty) gedispatcht: A1-A4 + B1-B6 + C1-C6 + lib-fix; A5/C10 geparkeerd op Tim.

### BOUWRONDE 19 = GECOMMIT c3e5568 (2026-09-03) — DESKTOP-COMPOSITIE (audit A1-A4/B1-B6/C1-C6)
Gebouwd door codotty (opus, 4× door API 529/500 afgebroken; afgerond door codotty op Fable — werkkopie doorgegeven).
A1 `CAB_CSS_MAX_PX 780` (canvas supersampled dpr=min(2,max(dpr,780/520))), `.vend-wide --vend-cab = min(clamp(520,62dvh,780),…)`
→ pair-aandeel 1440/1920/2560 = 42.3/39.8/30.8% (was —/24/13.7). A2 verticaal gecentreerd (midY Δ −2.0). A3 `NICHE_PAIR_RATIO_MIN
.80` → nis-ratio .904 op alle wide folds. A4 `wideFoldFor(vw,vh)` → `.vend-wide`: DERDE PLAAT `CODE_PLATE_W 268` naast de console
(ENTER CODE + CLEAR, A-D, 1-5, hint), flush top/bottom 0.00, pair+plaat als GROEP gecentreerd (Δ ≤.01), kast in de nis; smalle
FULL-folds: platen onder de pair op volle pair-breedte. **1366×768 heeft alle 9 keys → Tim-call (h) is hiermee opgelost.**
B1 console in 6 GROEPEN (`ConsoleGroup`, compact-tier = bare fragment → DOM bevroren): nameplate · BALANCE · tier-keys+caption ·
SUB-PLAAT (PRICE+PACKS+TOTAL/MAX WIN, verzonken, 2 schroeven) · VEND · foot; `.vend-console-air` spacers min 6/max 28 + rand-
spacers. B2 BALANCE op gedeelde rechterstop; B3 TOTAL/MAX WIN gelijk op wide (Δ0); B4 pijlen op machine-midlijn (≤.02); B5 één inset;
B6 `KEY_FACE_PX 13` / tier 12. C1/C4/C5/C6. `_orch-r16-lib.mjs setPrice()` typt nu in de input (+Enter, select-fallback).
Gates: r5 ALL PASS · tierdiff 0.00 · nopop hand-over ≤.07 desktop/0.00 portrait · r18 60/60·18/18·4/4 · A/B portrait+compact 0/320
boxes · measure sub11 0/under44 0 op 10 folds · groups 7/7. `_orch-r5-a11y.mjs` = JSON-dump mid-opening, 13/36 <4.5 óók op HEAD
(sampling-artefact, geen regressie; echte attestatie = r18 cap-gate). Shots `vending-run/shots-r19/`.
ORCHESTRATOR-RESIDU → r19b (gedispatcht): console-groepen zweven als blok met 115-190px lege crème boven én onder (nameplate moet
op de top-schroeven, foot op de bodem); derde plaat 633-788px leeg onder de hint → content-hoogte, flush top; type op 2560 leest
te klein → FULL-type schaalt met --vend-cab tot 1.3× op 780.

### BOUWRONDE 19b = GECOMMIT (2026-09-03) — CONSOLE-VULLING · DERDE PLAAT CONTENT-HOOGTE · TYPE-SCHAAL OP WIDE
`CONSOLE_EDGE_AIR_PX 20` vast, `.vend-console-air` cap `calc(--vend-cab × .09)` (`CONSOLE_AIR_MAX_FRAC`), `justify-content: safe center`
→ nameplate op de top-schroeven, foot op de bodem; top-air = bottom-air 22/22/22/57 op 1366/1440/1920/2560, groep-air 12.8/28/58.6/70.2.
Derde plaat `height:auto` (279-292px), top = console-top 0.00, ▶ 8px voorbij de plaat, midlijn ≤.02. `--vend-ts = clamp(1, 1+(cab/520−1)×.6, 1.3)`
root-scoped op FULL: key-faces/wells/CTA/nameplate/caption ×1.0; stepper-labels ×.5-share (anders 2e regel op 1920); ENTER CODE-rij
×.3-share (anders ellipsis). Census 0 wrap-changes/0 sub-11px op 4 folds; r18-worst 6/6 (1920+2560 toegevoegd). LAW nogmaals gebeten:
backtick in CSS-comment. Shots `vending-run/shots-r19b/`. **DESKTOP = KLAAR VOOR TIMS BLIK op 5283** (`npm run dev` in vending-run).
OPEN: derde plaat is klein t.o.v. de preview (daar mural erboven — art-call themotty/artotty); Tim-call (p) typ-cap 10.00; Tim-calls a-o
staan nog; 1280×720 verliest de picker (C10).

### AUTISK RE-MEASURE r19b (2026-09-03, r17 worktree als baseline op dezelfde probe) — NO-GO, r19c gedispatcht
CLOSED: A1 pair 42.3/39.8/30.8/36.3% (1440/1920/2560/1366×768) · A3 nis .904 · A4 plaat flush 0.00, groep ≤.03 · A5 9/9 keys · B1
top-air=bottom-air ≤.01 · B2 · B3 wells 150/150 · B4 ≤.02 op wide · B5 · C bon binnen de kast · ENTER CODE-well = de bar. Frozen tiers
393×852 + 1366×760 identiek aan r17 op 18 metrics (incl. pre-existing CLEAR×hint 60×3 overlap — r17-fout).
BLOCKERS → r19c: (1) SETTLED-bon schaalde niet mee (462×307 vast; 245.8px leeg glas onder, card→plateau 124.95→239.99, 8.66px uit
het kast-midden); (2) ▶-pijl verweesd (◀ 8px van de kast, ▶ 292px; machine-cx 142px links van viewport-cx); (3) lege donkere kolom
268×758 ONDER de derde plaat op 2560 (plaat = sticker) → **TIM-CALL (q): wat bezit de rechterkolom — mural boven de plaat zoals in
option-2?** FOUTEN → r19c: settled derde plaat houdt READY-hoogte (64px gat); font-size schaalt, line-height niet (.vend-nb, AUTOMAT-
mark); stepper −/+ en CLEAR zonder ts-share (13 vs 16.9px in gelijke caps); hint 3 regels + orphan "·" op 1366×768; pair zelf 45-53px
te hoog (codotty mat het content-blok); 1280×720 pijlen +21.97 (non-wide, onaangeraakt). ¹ Cap 520→780 = freeze-punt verplaatst
naar vh ≥1258, aandeel daalt nog steeds met de monitor. Evidence `vending-run/shots-audit-desktop-r19b/`.

### BOUWRONDE 19c = GECOMMIT (2026-09-03) — autisk-blockers dicht
Bon = r17-ontwerp × `max(1, cab/520)` (transform, bodem-verankerd op r17's plateau-lijn): card→plateau 0.2403·cab op 1366/1440/1920/
2560, inset L/R gelijk ≤.05, 20-pack hoge kaart PASS ×3; bon-top blijft mid-rij B (shelf-lijn kost −14% hoogte < 307px vloer — open nit).
Derde plaat houdt codebar+hint in ELKE fase (idle `· · ·`, CLEAR dood buiten ready; slop-gate verwierp mijn `—`), air 13/13. Pijlen
`CODE_PLATE_GAP 68` → ◀/▶ 8px van de pair, midlijn ≤.02, ▶→plaat 16; compact-freeze OPGEHEVEN voor alleen de twee pijl-boxen (1280×720
/1366×760/1024×600 −22/−22/−25px → midlijn ≤.02). Line-heights × --vend-ts; −/+/CLEAR op key-face-schaal (16.9 @2560); hint 2 nowrap-
helften. **ORCHESTRATOR-CALL LCENTRECOST-0903: pair centreren kostte 665→598 kast op 1920 (tegen Tims klacht) → GEVETOD; kast-maten
r19b behouden (451.6/541.9/665/780), centreer-marge `max(0, min(M, 100dvh−108−canvasH))` = alleen gratis (2560 Δ0; 1366/1440/1920
−45/−48/−50 geaccepteerd).** Gates: r5 ALL PASS · tierdiff 0.00 · A/B portrait 0 · type 0 wrap · r18 60/60·18/18·6/6 · settled/20pack
PASS · nopop hand-over ≤.07. Shots `vending-run/shots-r19c/`. NEXT: autisk blind re-audit van HEAD (optioneel) → Tim kijkt op 5283.
OPEN Tim-calls: a-o · (p) typ-cap 10.00 · (q) rechterkolom onder de code-plaat (mural?) · C10 1280×720 zonder picker.

### BOUWRONDE 20 = GECOMMIT (2026-09-03) — TYP-CAP WEG (Tim) · FIT-TO-WELL · ?plate=tall OPTIE
Tim: "remove the cap price" → `PRICE_TYPED_MAX` verwijderd; enige grens = provider `wagerReducer` (0.10..balance). Wells kunnen nu
"20000000.00" krijgen → `useFitRun` (canvas measureText in LAYOUT-px — bbox tijdens de dolly fitte op een geschaalde box, law
LFITLAYOUTPX-0903) zet `--vend-fit` op TOTAL/MAX WIN/BALANCE/CTA-well (`MoneyLed`) + bon PAID OUT/NET (`FitLine`), vloer 11px, daaronder
compacte vorm K/M/B (`formatUsdcCompact`). Fallback-folds: 1024×600 TOTAL `20.0K` + MAX WIN `20.0M`; 1366×768 CTA-well `20.0K`; alle
andere folds volle cijfers (1366×768 MAX WIN @11.57px). Worst-case-basis nu `worstCaseTotals(balance,tier)` als `data-worst-*`.
`?plate=tall` (`PLATE_TALL_FLAG`, alleen op .vend-wide): derde plaat tot de pair-bodem, 5e rij = LAST VENDS ledger-well (LED-materiaal,
nieuwste boven, `NO VENDS YET`), tierdiff 0.00 in beide modi. Default = ongewijzigd. Shots `vending-run/shots-r20/plate-{default,tall}-*`.
Tim-call (p) hiermee dicht; (q) = tall of default → Tim kijkt naar de shots / `?plate=tall` op 5283. Uitleg C10 aan Tim gegeven:
compact-tier (<768px hoog, bv. 1280×720) heeft geen slot-picker; vraag = acceptabel of keypad-rij eronder (~50px).

### BOUWRONDE 21 = GECOMMIT (2026-09-03) — DERDE PLAAT WEG, SLOT CODE IN HET BETTING DASHBOARD (Tims ruling)
Tim: "ik vind de extra plate niet heel mooi, graag in betting dashboard toevoegen". Console-groep `vend-console-slotcode` (sub-plaat,
2 schroeven) tussen geld-sub-plaat en VEND: legend (2 nowrap-helften) · ENTER CODE-well 44px + 0/3 + CLEAR · A-D · 1-5 · hint; in elke
fase gemount (idle `· · ·`). Drempel GEMETEN (`_codotty-r21-threshold.mjs`): breedte cab ≥544.4, hoogte cab ≥655 (foot onsamengedrukt)
→ `KEYPAD_CONSOLE_MIN_CAB 655`: 1920×1080 (665) + 2560 (780) = console; 1440×900/1366×768/… = band onder de pair op pair-breedte
(r19-fallback) en betalen 142px chrome → kast 541.9→444.7 / 451.6→354.4. `HIST_IN_FOOT_MIN_CAB 690` → LAST VENDS-rij niet in de foot op
1080p (Tim-call). Tall-plaat/ledger/plate-consts verwijderd; r20 tall-gates retired. Gates: r5 42/42 · tierdiff 0.00 · A/B 6/6 0 moved ·
groups 7/7 (1920 air 8.2, 2560 28.9) · keypad 9/9 · keys 5/5 · settled/20pack PASS · r18 60/60·19/19·12/14 (2 pre-existing ctaScroll=1
op cab-354 folds in het 20M-worst-case). Shots `vending-run/shots-r21/`. LAW LFLOORMEASURE-0903 in AGENT_MEMORY.
OPEN: (1) laptop-folds 1366×768/1440×900 verliezen ~97px kast door de band → optie één-regel-band (~50px) volgende ronde; (2) LAST VENDS
geen thuis op 1080p; (3) 0/3-teller 1.6:1 op crème (a11y-nit); (4) READY→SETTLED verschuiven groepen op de airs als een history-rij mount.
Tim-calls nog open: a-o · C10 compact-tier zonder picker.

### STATIC HOSTING ZIP VOOR DE CMO (2026-09-03) — recept
`AUTOMAT-static-2026-09-03.zip` (69.5 MiB, 101 entries) staat in `swoobz-games-export/swoobz-games-export/`. Recept (vanuit vending-run/):
`npx vite build --base ./ --outDir dist-cmo` → `sed -i 's#"/room-templates/#"./room-templates/#g; s#"/skin/#"./skin/#g' dist-cmo/assets/*.js`
(de runtime-image-paden in de bron zijn absoluut; relatief maken in de dist-kopie zodat het ook in een submap host) → README-HOSTING.txt
erin → `Compress-Archive dist-cmo\* ..\AUTOMAT-static-<datum>.zip`. Bewezen met `_orch-cmo-smoke.mjs`: headless Chrome onder `/cmo/`
subpad, 0 failed requests, 0 console errors, canvas 780×1140, VEND aanwezig (`shots-r21/cmo-smoke-1920.png`). Fonts komen van Google
Fonts (host = online). Zip is 35M room-plates + 36M skin PNGs — webp-conversie zou het ~5× kleiner maken (code-wijziging, niet gedaan).
