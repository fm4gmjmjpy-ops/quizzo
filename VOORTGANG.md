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

Zie `docs/PSMR.md`: 8 video’s, 8 AI-beelden, 6 echte foto’s uploaden; R2-uitspraken, R5.1-prijs, R7.5 en de landenlijst van R8.4 controleren.
