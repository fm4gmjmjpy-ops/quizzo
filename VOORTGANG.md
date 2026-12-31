# QUIZZO — voortgang

Dit bestand houdt bij wat werkt, wat nog moet en welke tests echt zijn uitgevoerd. Bijwerken na iedere fase.

## Architectuur (kort)

- Next.js 16 (App Router) + eigen Node-server (`server.ts`) met Socket.IO op `/rt`, zelfde poort.
- PostgreSQL via `pg` (lokaal getest met Postgres 16; productie: Supabase Postgres of Neon).
- Spelstatus leeft in één `GameEngine` per sessie in het servergeheugen en wordt na iedere wijziging (debounced) in `sessions.state` opgeslagen. Na een herstart wordt de engine uit de database herladen en lopen timers door.
- Correcte antwoorden staan in `questions.solution` en in de snapshot; ze gaan pas na onthulling naar scherm/spelers.

## Status per onderdeel

| Onderdeel | Status |
|---|---|
| Database-migraties, RLS aan op alle tabellen | klaar |
| Quizmasteraccount (registreren/inloggen, registratiecode, `create-host` met wachtwoordherstel) | klaar, getest |
| Dashboard: quizzen, kopiëren, verwijderen, importeren, testen, live starten, hervatten, uitslagen | klaar, browsertest |
| Editor: rondes/vragen, slepen, verplaatsen, alle vraagtypes, media, autosave, 16:9-voorbeeld, controle, duur/eindtijd | klaar, browsertest |
| Import/export Excel/CSV + sjabloon, JSON-reservekopie | klaar; export getest, import-UI niet in de browser getest |
| Live regiepaneel: alle fasen, timer, beoordelen, correcties, teams, ongedaan maken, sneltoetsen | klaar, browsertest (laptop, iPad, iPhone) |
| Presentatiescherm: alle schermen, 720p t/m 4K en staand | klaar, schermafbeeldingen gecontroleerd |
| Spelersomgeving | klaar, browsertest (iPhone 13, Pixel 7, iPhone SE, Galaxy S9+, iPad Mini — Chromium-emulatie) |
| Uitslag, statistieken, Wrapped | klaar; PNG-knop niet in de browser getest |
| Prioriteit 1 (traditionele pubquiz) | klaar en getest |
| Prioriteit 2 (praktisch) | klaar; herstel na serverherstart getest |
| Prioriteit 3 (vraagtypen) | volgorde, lijst, koppelen, kaart, buzzer getest via e2e; beeldeffecten (zoom/blur/tegels), verbindingsvraag, wie-ben-ik alleen visueel in de editor |
| Prioriteit 4 (mechanieken) | joker, inzet, bom (niet stapelend), 50/50, rad, beslissingsvraag getest via e2e |
| Prioriteit 5–6 (entertainment, Wrapped) | geïmplementeerd; intro, parade, podium, Wrapped in browsertest gezien; teamfoto's en reacties niet apart getest |

## Uitgevoerde tests (laatste ronde, alles na de laatste codewijziging)

| Test | Resultaat |
|---|---|
| `npx tsc --noEmit` | schoon |
| `next build` | slaagt |
| `npm test` (vitest) — normalisatie, getallen, beoordeling per type, punten, ranglijst, fases | 42/42 |
| `e2e/flow.mjs` — volledige quizflow via echte server | 30/30 |
| `e2e/mechanics.mjs` — extra vraagtypen en mechanieken | 12/12 |
| `TEAMS=60 e2e/load.mjs` | geslaagd; bevestiging mediaan 8 ms, p95 11 ms |
| `TEAMS=150 e2e/load.mjs` (eerdere ronde) | geslaagd; mediaan 17 ms, p95 27 ms |
| `e2e/traditional.mjs` — rondemodus + serverherstart midden in een vraag | 6/6 |
| `e2e/ui.mjs` — Playwright: quizmaster + scherm 1920×1080 + 2 telefoons | 18/18, geen JS-fouten |
| `e2e/viewports.mjs` — 4K, 720p, 1366, staand, kleine telefoons, regiepaneel telefoon/iPad | schermafbeeldingen gemaakt en bekeken |

## Gevonden en opgeloste problemen in deze ronde

- `17.000` werd als 17 gelezen; nu zeventienduizend (Nederlandse notatie). `1..2` wordt nu geweigerd.
- Inzet werd begrensd op een niet-heel getal (1,67); nu hele punten.
- Telanimatie toonde tussenwaarden als 0,96.
- Spelcode in de lobby liep over het teampaneel heen; timer overlapte de voortgangsbalk.
- Lobby in staande stand was onleesbaar; nu gestapelde indeling.
- Editor op de telefoon liep breder dan het scherm; na kiezen van een vraag springt hij nu naar het formulier.
- Winnaarsconfetti op de telefoon maakte de tekst onleesbaar.
- `create-host` vroeg geen wachtwoord en kon geen wachtwoord herstellen.

## Niet getest (eerlijk)

- Echte Safari/iPhone (WebKit is in deze omgeving niet beschikbaar); alleen Chromium met iPhone-emulatie.
- Dockerfile (geen Docker-daemon beschikbaar).
- Daadwerkelijke deployment naar Render/Supabase (geen toegang tot accounts vanuit deze omgeving).
- Import via de browser-UI, PNG-download, teamfoto-upload, emoji-reacties met limiet.

## Nog te doen

- Deployment door de eigenaar volgens README stap 2–4.
- Eén keer testen op een echte iPhone en Android-telefoon over mobiel internet.


---

# PSMR-editie (december 2026)

## Gebouwd

- Datamodel: challenge-type (+2/−1/0), vraagweergaven (video/AI-beeld/review), onthullingsstijlen (tijdlijn, RGB, prijs, schaal), videofragmenten (vraag- en onthuldeel), voorbereidingsgegevens per vraag (bron, verificatie, benodigde media, zoekterm, prompt, uitschakelen).
- Huisstijl: rood/gebroken wit/antraciet, Barlow Condensed + Inter, V-vormen, skyline (Lichttoren, Evoluon, Strijp-S, Catharinakerk), vuurwerk; tijdelijk woordmerk (niet officieel).
- Presentatiescherm: opening (overslaanbaar, geen geluid), lobby ‘Wachten op de deelnemers’, unieke ronde-intro’s per thema, timer met waarschuwing (10 s goud, 5 s rood) en ‘TIJD IS OM!’, reviewkaart, tijdlijn, RGB-menging, prijsteller en schattingsschaal, challenge-scherm met blinde stopwatch/jury/teller/pogingen/lengte, ‘Even pauze’, 3-2-1 + ‘De winnaars van Huize PSMR 2026’, voorladen van media.
- Quizinhoud: alle 62 onderdelen, bronnen en verificatiestatus, 14 generatieprompts (`generation-prompts/`).
- Regiepaneel: challenge-beoordeling met hulpmiddelen en voorstel, vorige vraag, onthulfragment, live volume/dempen/animaties, team toevoegen/blokkeren, testmodus, sneltoetsen ← Enter L P ? met overzicht.
- Voorbereiding: statussen, x/62 gereed, filters, uploads, kopieer prompt/zoekterm, videotrimmer, uitschakelen.
- Telefoon: ‘Wij doen mee’ / ‘Wij slaan over’, Eindhoven-avatars met labels.

## Tests (daadwerkelijk uitgevoerd, lokaal tegen productiebuild)

| Test | Resultaat |
|---|---|
| `tsc --noEmit` | schoon |
| `next build` | geslaagd |
| `vitest` (o.a. 62 onderdelen / 68 punten, challenge-score, validatie) | 47/47 |
| `e2e/flow.mjs` | 30/30 |
| `e2e/mechanics.mjs` | 12/12 |
| `e2e/load.mjs` (60 teams) | geslaagd, mediaan 11 ms, p95 17 ms |
| `e2e/ui.mjs` (Playwright, 2 telefoons) | 18/18, geen JS-fouten |
| `e2e/psmr.mjs` (Playwright: volledige PSMR-quiz, 62 onderdelen, 8 teams, alle challenge-hulpmiddelen) | 9/9; publieke eindstand = volledige stand; +12/−6/0 klopt |

Niet opnieuw gedraaid: `e2e/traditional.mjs` (herstart de server zelf) en `e2e/viewports.mjs`. Geen echte iPhone/Safari.

## Problemen gevonden met screenshots en opgelost

- Tijdlijnlabels liepen door de rode lijn → lijn nu door het midden van de ruitjes.
- ‘TIJD IS OM!’ bleef staan en bedekte de stopwatch → verdwijnt na 2,6 s, niet bij challenges.
- Timerring overlapte het challengepaneel → aftelling staat nu in het keuzepaneel.
- Klassement had nog blauwe rijen → antraciet met rode/medaillestreep.
- Dubbele bevestigingstekst op de telefoon bij challenges.

## Nog te doen door de organisator

Zie `docs/PSMR.md`: 8 video’s en 6 echte foto’s uploaden (de 14 AI-beelden zitten erin); R2-uitspraken, R5.1-prijs, R7.5 en de landenlijst van R8.4 controleren.

# Show-update (30 december 2026)

## Gebouwd

- **14 AI-beelden** (R4 en R8) zitten in de PSMR-quiz.
  - Ze staan onder neutrale namen en worden voorgeladen.
  - Hollywood krijgt een bioscoopweergave: het beeld wordt nooit bijgesneden, met gordijnen, letterbox en een première-onthulling.
  - Bij de challenges staat het beeld in de vrije linkerkolom.
  - Oude kopieën vullen ze aan met de knop *Beelden in de quiz zetten*.
- **Bediening op het tv-scherm** met toetsen en een muisbalk.
  - Dit werkt alleen in een browser waarin de quizmaster is ingelogd. Het scherm stuurt `display:cmd`, dat dezelfde centrale serverstatus gebruikt.
- **De Adjes-afrekening:**
  - in de engine (fase `ADJES`);
  - op het tv-scherm: intro met zwaailichten, verliezers, winnaars, ‘heeft gekozen voor’, rad, afrekening;
  - op de telefoon: kiezen en de opdracht zien;
  - in het regiepaneel.
- **Rondeklassement en algemene tussenstand** met bewegende scorebalken.
- **Nieuwe opening:** ‘Huize PSMR presenteert / De grote Oud & Nieuw pubquiz / 2026 / Eindhoven’.
- **Winnaarstitel:** ‘De onbetwiste kampioenen van Huize PSMR 2026’, met bekers en vuurwerk.
- **Rondesferen** per thema, een levendige skyline met fietsers en een discobal, oplopende opbouw van de vraag en de live-avatars van de antwoorders.
- **Timer:** oranje vanaf 10 s, rood en pulserend vanaf 5 s.
- **Grappige teksten** bij goed, fout, tijd om, geslaagd en mislukt.
- **Geluiden:** sirene, fanfare, applaus en publiek. Alles is gesynthetiseerd en eigen werk; lange geluiden overlappen niet.

## Tests (daadwerkelijk uitgevoerd, lokaal tegen de productiebuild)

| Test | Resultaat |
|---|---|
| `tsc --noEmit` | schoon |
| vitest | 47/47 |
| e2e/flow.mjs | 30/30 |
| e2e/mechanics.mjs | 12/12 |
| e2e/load.mjs | geslaagd |
| e2e/ui.mjs | 18/18 |
| e2e/psmr.mjs | 9/9 |
| e2e/show.mjs (nieuw) | 15/15 |

`e2e/psmr.mjs` speelt alle 62 onderdelen inclusief de Adjes door en controleert:
- de challengescores +2/−1/0;
- dat de beelden op het scherm echt laden (naturalWidth ≥ 1600);
- dat alt-teksten leeg zijn.

`e2e/show.mjs` controleert:
- de 14 beelden (HTTP 200, webp, 1672×941, geen antwoord in de URL);
- twee schermen tegelijk, waarvan alleen het ingelogde scherm bedienbaar is;
- de muisbalk, die verschijnt en verdwijnt;
- de toetsen →, ←, spatie, Enter met bevestiging, R, L en P;
- gelijke stand, overlap geweigerd, te vroeg kiezen geweigerd, kiezen op de telefoon met het ‘heeft gekozen voor’-scherm, dubbel kiezen geweigerd;
- rad, alternatieve opdracht en annuleren, met punten die gelijk blijven;
- automatische winnaars en verliezers op rondepunten (7/3/0/0);
- drie teams: één winnaar en één verliezer, met een melding;
- het regiepaneel.

## Niet (volledig) getest

- **Volledig scherm:** headless Chromium weigert de Fullscreen API (`document.fullscreenElement` bleef leeg). De toetsen werken, maar echt volledig scherm moet op de echte laptop of tv worden gecontroleerd.
- **Geluid:** in de tests niet hoorbaar gecontroleerd.
- **Echte telefoons:** alleen een geëmuleerde iPhone 13.
- **60 FPS:** niet gemeten. De animaties gebruiken alleen transform en opacity; bij *beperkt* vallen de zware lagen weg, bij *uit* alle sfeerlagen.

---

# Tweede quiz: La Grande Notte – Bologna (31 december 2026)

## Gebouwd

- **Twee edities in één app**: `settings.edition` (`psmr` | `bologna`) en `settings.language` (`nl` | `en`) per quiz. Bestaande quizzen krijgen automatisch `psmr`/`nl`, dus de Nederlandse quiz verandert niet.
- **Quizkeuzescherm** (`/host`): twee grote kaarten (🇳🇱 HUIZE PSMR en 🇮🇹 LA GRANDE NOTTE) met Host / Edit / Manage. Als een quiz live is, toont de kaart de code en de QR-code van die sessie. Een nieuwe sessie starten waarschuwt alleen als dezelfde quiz al live is; de andere quiz mag tegelijk draaien.
- **Volledig losse sessies**: eigen id, code, QR, presentatiesleutel, teams, antwoorden, timer, stand, rondes, Adjes/Aperitivo, middernacht en herstel. Alles in de engine en de database hangt aan `session_id`.
- **Nieuw commando `resetSession`** ("Restart quiz" in het regiepaneel, tab Meer): terug naar de wachtkamer, teams blijven aangemeld, antwoorden, correcties en voortgang worden gewist. Alleen voor die ene sessie.
- **Inhoud** (`src/server/bologna.ts`): alle PSMR-rondes in natuurlijk Engels, met dezelfde vraagtypes, punten, timers, onthulling en challenges. Alleen ronde 2 is vervangen door "When in Bologna" (10 vragen). In totaal 64 onderdelen en maximaal 70 punten. Media uit de Nederlandse quiz worden bij het laden overgenomen; ronde 2 krijgt eigen illustraties (`assets/bologna/b2-*.webp`, getekend met `scripts/bologna-art.mjs`) die het antwoord niet verraden.
- **Engelse interface** via `t()`: de Nederlandse tekst is de sleutel (`src/shared/i18n-en.ts`) en servermeldingen lopen via `translateMessage`. Vertaald zijn het presentatiescherm, de telefoon en het live regiepaneel.
- **Bologna-stijl** (`[data-edition="bologna"]`): kleuren terracotta, Aperol, crème, bordeaux, groen, goud en middernacht. Letters: Bodoni Moda met optische grootte 6, zodat de haarlijnen op tv zichtbaar blijven, plus Pacifico. Op het scherm staan torens, portici, Vespa, lichtsnoeren, stickers en vuurwerk, en de rondes beginnen met een ansichtkaart. Bij een onthulling vallen foute antwoorden weg. Een Italiaanse reactie wordt willekeurig gekozen.
- **The Aperitivo Ceremony**: dezelfde mechaniek als de Adjes, met Engelse koppen en alcoholvrije alternatieven.
- **Middernacht**: in het regiepaneel van Bologna staan "Start midnight countdown", "Back to the quiz" en een knop om de klok te tonen of te verbergen. Het scherm telt af van 10 en toont dan 2026→2027 en "Buon Anno 2027!", met de quiz-voortgang ongewijzigd. Optioneel is er een klok tot middernacht in Europe/Rome (alleen binnen 12 uur).
- **Podium**: "🏆 THE UNDISPUTED CHAMPIONS OF BOLOGNA / They came. They saw. They somehow won a pub quiz." met Italiaanse vlaggen.

## Tests (daadwerkelijk uitgevoerd, lokaal tegen de productiebuild)

- `npx vitest run`: 53/53, waarvan 6 in `tests/bologna.test.ts`. Die vergelijken alle 54 niet-R2-vragen met PSMR op type, punten, tijd, opties, juiste antwoorden en onthulling. Ze controleren ook R2 exact, de 64 onderdelen en 70 punten, dat er geen Nederlandse woorden in de Bologna-teksten staan en dat PSMR nog nl/psmr met 62 onderdelen is.
- `node e2e/dual.mjs`: 17/17 stappen.
  - Twee quizmasters, twee schermen en spelers in beide quizzen tegelijk.
  - QM1 start een vraag terwijl QM2 in de lobby blijft (Bologna krijgt zelfs geen enkele update).
  - QM2 start een andere vraag.
  - Antwoorden komen alleen bij de eigen quiz binnen. Een speler kan niet op de vraag van de andere quiz antwoorden, en sleutels en herstelcodes werken niet over en weer.
  - QM1 gaat naar ronde 2 en QM2 reset; de NL-status, het NL-versienummer en de NL-antwoorden blijven gelijk.
  - Middernacht verschijnt alleen in Bologna.
  - Browser: Bologna-scherm (lobby, vraag, onthulling, middernacht en alle fases tot en met het podium), telefoon en regiepaneel zijn Engels zonder Eindhoven/PSMR. Het PSMR-scherm en -regiepaneel blijven Nederlands.
  - Het keuzescherm toont beide kaarten.
- `node e2e/run-all.mjs`: flow, mechanics, load, ui, psmr, show en dual zijn allemaal geslaagd. De Nederlandse quiz is dus ongewijzigd: psmr.mjs speelt nog alle 62 onderdelen met 68 punten.

## Niet (volledig) vertaald

- De editor (`/host/quiz/[id]`), Voorbereiding/Manage, de uitslagpagina en het inlogscherm zijn nog Nederlands. Dat zijn alleen schermen voor de quizmaster; spelers en het tv-scherm zien ze niet.
- Niet getest op echte telefoons of netwerken in twee landen. De app draait op één server en communiceert via internet (WebSocket), dus het wifi-netwerk van de spelers maakt niet uit.
