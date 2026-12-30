# QUIZZO

Realtime pubquiz voor de kroeg, het bedrijfsfeest of de verjaardag. Drie schermen delen één spelstatus:

- **Regiepaneel** voor de quizmaster (laptop, tablet of telefoon) — `/host`
- **Presentatiescherm** voor tv of beamer — `/display/<code>?k=<sleutel>`
- **Telefoons** van de teams, zonder app of account — `/join/<code>` of scan de QR-code

Getest met 150 gelijktijdige teams op één kleine server (zie *Tests*).

> **Huidige editie: De Grote Huize PSMR Oud & Nieuw Pubquiz 2026** (Eindhoven, 31 december 2026). 8 rondes, 62 onderdelen, max. 68 punten, met fysieke challenges (+2/−1/0) en de pagina *Voorbereiding* voor media, prompts en verificatie. Zie **[docs/PSMR.md](docs/PSMR.md)** voor de handleiding, de lijst met nog te uploaden media en de antwoorden die je zelf moet controleren. Het woordmerk ‘Huize PSMR’ is tijdelijk en niet officieel.

---

## Inhoud

1. [Snel starten op je eigen computer](#1-snel-starten-op-je-eigen-computer)
2. [Database koppelen (Supabase of Neon)](#2-database-koppelen)
3. [Online zetten (Render)](#3-online-zetten)
4. [Quizmasteraccount aanmaken](#4-quizmasteraccount-aanmaken)
5. [Handleiding voor de quizmaster](#5-handleiding-voor-de-quizmaster)
6. [Kosten](#6-kosten)
7. [Architectuur en keuzes](#7-architectuur-en-keuzes)
8. [Tests](#8-tests)
9. [Bekende beperkingen](#9-bekende-beperkingen)
10. [Naam, logo en huisstijl aanpassen](#10-naam-logo-en-huisstijl-aanpassen)

---

## 1. Snel starten op je eigen computer

Nodig: [Node.js 22](https://nodejs.org) en een PostgreSQL-database (lokaal, of gratis bij Supabase/Neon, zie stap 2).

```bash
npm install
```

```bash
cp .env.example .env
```

Open `.env` en vul `DATABASE_URL` en `AUTH_SECRET` in. Een goede `AUTH_SECRET` maak je zo:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Bouwen en starten (de database-tabellen worden bij het starten automatisch aangemaakt):

```bash
npm run build
```

```bash
npm start
```

Open `http://localhost:3000`. Tijdens het ontwikkelen kan ook `npm run dev`.

Telefoons in hetzelfde wifi-netwerk kunnen meedoen via het IP-adres van je computer (bijv. `http://192.168.1.20:3000`). Zet dan `PUBLIC_BASE_URL` op dat adres, zodat de QR-code klopt.

## 2. Database koppelen

QUIZZO gebruikt gewone PostgreSQL. Beide opties hieronder zijn gratis te beginnen.

### Supabase

1. Maak een account op [supabase.com](https://supabase.com) en klik **New project**. Kies regio *Frankfurt (eu-central-1)* en bewaar het databasewachtwoord in je wachtwoordmanager.
2. Ga naar **Connect** (bovenaan) → **Connection string** → kies **Session pooler**.
3. Kopieer de URL en vervang `[YOUR-PASSWORD]` door je wachtwoord.
4. Zet die URL als `DATABASE_URL` in je `.env` (lokaal) of in de omgevingsvariabelen van je hosting (online), en zet `DATABASE_SSL=true`.

Plak deze URL nooit in een chat, e-mail of in git: hij geeft volledige toegang tot je database.

Let op: een gratis Supabase-project wordt na een week zonder activiteit **gepauzeerd**. Je gegevens blijven bewaard; je zet het met één klik in het Supabase-dashboard weer aan. Doe dat ruim vóór de quizavond.

### Neon (alternatief)

[neon.com](https://neon.com) → nieuw project (regio Frankfurt) → **Connection string** kopiëren → als `DATABASE_URL` gebruiken met `DATABASE_SSL=true`. Neon pauzeert niet per week, maar zet de database na 5 minuten zonder gebruik in slaap; de eerste verbinding daarna duurt een paar seconden.

Beveiliging: alle tabellen hebben Row Level Security aan en de publieke Supabase-rollen (`anon`, `authenticated`) hebben geen rechten. Alleen de QUIZZO-server praat met de database; de browser nooit.

## 3. Online zetten

QUIZZO is één Node-server (website + realtime verbindingen + timers). Die moet **altijd draaien** tijdens een quiz, dus serverless (Vercel, Netlify) is niet geschikt. Aanbevolen: **Render**.

### Render, stap voor stap

1. Zet deze map in een (privé) GitHub-repository.
2. Maak een account op [render.com](https://render.com) en koppel je GitHub.
3. Klik **New → Blueprint** en kies de repository. Render leest `render.yaml` en maakt de dienst *quizzo* aan (regio Frankfurt, plan Starter).
4. Render vraagt om de waarden die geheim zijn:
   - `DATABASE_URL`: de verbindings-URL uit stap 2
   - `HOST_SIGNUP_CODE`: een zelfgekozen code waarmee extra quizmasters zich kunnen registreren (leeg laten mag)

   `AUTH_SECRET` maakt Render zelf aan.
5. Klik **Apply**. Na het bouwen (een paar minuten) krijg je een adres als `https://quizzo-xxxx.onrender.com`.
6. Optioneel: koppel een eigen domein via **Settings → Custom Domains** en zet `PUBLIC_BASE_URL` op dat domein.
7. Open het adres, ga naar **Quiz organiseren** en maak het eerste account aan (zie stap 4).

**Gratis of betaald?** Het gratis Render-plan werkt, maar de server valt na 15 minuten zonder bezoekers in slaap en het wakker worden duurt ongeveer een minuut. Open dan het regiepaneel ruim vóór de quiz. Tijdens de quiz blijft de server wakker zolang er verbindingen zijn. Voor een vaste quizavond is het Starter-plan (altijd aan) rustiger. Zet in `render.yaml` `plan: free` als je gratis wilt beginnen.

### Andere hosting

De meegeleverde `Dockerfile` werkt op elk platform dat containers draait (Fly.io, Koyeb, Railway, eigen VPS). Stel dezelfde omgevingsvariabelen in en laat de health check naar `/healthz` wijzen. Gebruik **één** instantie: de spelstatus van een lopende quiz staat in het geheugen van die server (en wordt continu in de database bewaard).

## 4. Quizmasteraccount aanmaken

- **Eerste account:** ga naar `/host/login` en kies *Account aanmaken*. Het allereerste account mag zonder code.
- **Volgende accounts:** alleen met de `HOST_SIGNUP_CODE`. Is die leeg, dan kunnen er geen nieuwe accounts bij via de website.
- **Via de terminal** (bijvoorbeeld in de Render Shell):

  ```bash
  npm run create-host -- jouw@email.nl "Je naam"
  ```

  Het script vraagt om een wachtwoord (dat niet op het scherm verschijnt). Bestaat het e-mailadres al, dan stel je hiermee een nieuw wachtwoord in.

Elk nieuw account krijgt automatisch een bewerkbare **Voorbeeldquiz** (3 rondes, 15 vragen, verschillende vraagtypen).

## 5. Handleiding voor de quizmaster

### Voorbereiden

1. **Quiz maken:** *Nieuwe quiz* op het dashboard. Links staan rondes en vragen (slepen om te ordenen, ook tussen rondes), in het midden bewerk je, rechts zie je precies hoe het op het grote scherm komt. Alles wordt automatisch opgeslagen.
2. **Vraagtypen:** meerkeuze (ook met meerdere goede antwoorden of afbeeldingen), open vraag (met varianten; typfouten komen bij jou ter beoordeling), getal (met marge), waar/niet waar, schatting (dichtstbij wint), volgorde, lijst (top-N), koppelen, kaart, hoger/lager, wie-ben-ik met hints, buzzer, en afbeeldingen die inzoomen, scherper worden of in tegels verschijnen.
3. **Importeren:** *Importeren* op het dashboard of in de editor. Download eerst het sjabloon (Excel of CSV), vul het in en upload; je ziet vooraf wat er geïmporteerd wordt.
4. **Controleren:** *Overzicht en controle* toont ontbrekende antwoorden, kapotte media, de geschatte duur en eindtijd.
5. **Testen:** *Testen* start een proefsessie die niet in je uitslagen komt.

### De avond zelf

1. Klik **Live starten**. Je krijgt een 6-cijferige code.
2. Open op de laptop aan de beamer het **presentatiescherm** (knop *Scherm* in de kopbalk) en druk op **F** voor volledig scherm. Klik één keer op het scherm om geluid toe te staan.
3. Teams scannen de QR-code of gaan naar het adres en vullen de code in.
4. Bedien alles vanaf het regiepaneel. Niets gaat vanzelf verder.

| Toets | Actie |
| --- | --- |
| **→** | Volgende stap |
| **Spatie** | Timer starten / pauzeren |
| **R** | Antwoord onthullen |
| **S** | Tussenstand |
| **F** | Volledig scherm |
| **Esc** | Overlay sluiten (tussenstand, pauze, rad) |

Sneltoetsen werken niet terwijl je in een tekstveld typt.

**Bedienen vanaf het presentatiescherm.** Open je het presentatiescherm in een browser waarin je als quizmaster bent ingelogd? Dan kun je ook daar bedienen:

- met de pijltjes, spatie, Enter, R, L, P, F en H;
- met de balk onderaan, die verschijnt als je de muis naar de onderrand beweegt.

Een scherm zonder login kan alleen kijken. Beide gebruiken dezelfde status op de server, dus regiepaneel en schermen lopen altijd gelijk.

**De Adjes-afrekening** (instelling, staat aan in de PSMR-quiz) is een feestmoment na elke ronde dat niet meetelt voor de punten. Zie `docs/PSMR.md`.

- **Open antwoorden beoordelen:** in het paneel *Antwoorden* staan typfouten onder *Te beoordelen*. Keur goed, half of fout, of voeg een antwoord direct toe als variant. Punten worden nooit dubbel gegeven.
- **Iets fout gegaan?** *Ongedaan maken* (pijltje rechtsboven), een vraag *ongeldig verklaren* of *opnieuw spelen*, of punten corrigeren met een reden (tab *Stand*). Alle correcties staan in de geschiedenis en kun je intrekken.
- **Traditionele pubquiz:** zet in de quizinstellingen *Onthullen* op *per ronde* of *aan het eind*. Teams kunnen dan tot het sluiten van de ronde hun antwoordkaart aanpassen; jij beoordeelt tijdens de ronde zonder dat iemand iets ziet.
- **Browser dicht of laptop gecrasht?** Open het dashboard opnieuw en klik *Hervatten*. De quiz staat precies waar hij was, ook de timer.
- **Telefoon kwijt of leeg?** Teams kunnen op een ander toestel verder met hun **herstelcode** (staat op hun wachtscherm, en bij jou onder *Teams*).

### Na afloop

De **uitslagpagina** heeft de eindstand per ronde, het verloop van de posities, de moeilijkste en makkelijkste vragen en alle antwoorden. Exporteer naar Excel/CSV, download een volledige back-up, of maak een deelbare afbeelding (liggend 1920×1080 of staand 1080×1920). Met *Opnieuw spelen* speel je dezelfde quiz met een nieuwe groep.

## 6. Kosten

Prijzen gecontroleerd in december 2026. Ze veranderen geregeld; kijk vóór je kiest op de prijspagina van de aanbieder.

| Onderdeel | Gratis | Betaald |
| --- | --- | --- |
| **Render** (server) | 750 uur per maand, 0,1 CPU, slaapt na 15 min zonder verkeer, opstart ~1 minuut, beperkte bandbreedte; Render raadt het af voor productie | Starter ca. **$7 per maand** (512 MB, 0,5 CPU, altijd aan) |
| **Supabase** (database) | 500 MB database, 5 GB uitgaand verkeer, project pauzeert na 1 week inactiviteit, geen back-ups | Pro vanaf $25 per maand |
| **Neon** (database, alternatief) | 1 GB opslag per project, 100 rekenuren per maand, slaapt na 5 min | vanaf usage-based |
| **Fly.io** (alternatieve server) | geen vast gratis plan meer | shared-cpu-1x 512 MB ca. $3,69 per maand |

**Is gratis genoeg?** Voor een quizavond met 50 teams: ja, met twee kanttekeningen.

- De database is ruim voldoende. Een quiz met 50 teams en 40 vragen is enkele honderden kilobytes. Afbeeldingen en geluid staan óók in de database; reken grofweg 1 MB per foto en houd video's kort, dan pas je met tientallen quizzen in 500 MB.
- De server is het zwakke punt van gratis: het opstarten na de slaapstand, en 0,1 CPU. In de belastingstest gebruikte QUIZZO weinig rekenkracht (150 teams, mediaan 17 ms reactietijd), maar dat was op een snellere machine. Voor een betaalde avond of een groot publiek: neem Render Starter (ca. $7 per maand, maandelijks opzegbaar).

Bronnen: [Render-prijzen](https://render.com/pricing), [Render free tier](https://render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026), [Supabase-prijzen](https://supabase.com/pricing), [Neon free plan](https://neon.com/docs/introduction/free-plan), [Fly.io-prijzen](https://docs.fly.io/about/pricing).

## 7. Architectuur en keuzes

```
 telefoons ─┐                ┌─────────────────────────────┐
 scherm  ───┼── Socket.IO ──▶│  Node-server (server.ts)    │──▶ PostgreSQL
 regie   ───┘    (/rt)       │  Next.js + spelmotor        │    (quizzen, teams,
                             │  één motor per sessie       │     antwoorden, media)
                             └─────────────────────────────┘
```

- **Next.js 16 (App Router) + eigen Node-server** met Socket.IO op dezelfde poort. De server is de enige baas over de spelstatus: timers, buzzer-volgorde, beoordeling en punten worden daar bepaald. Browsers krijgen alleen een *weergave* die voor hen bedoeld is.
- **Waarom geen Supabase Realtime of Vercel?** Een quiz heeft een klok nodig die op de server loopt (de timer moet ook sluiten als de quizmaster wegvalt), een eerlijke buzzer met correctie voor vertraging, en snelheidslimieten per verbinding. Dat kan niet in serverless functies. Supabase wordt daarom alleen als PostgreSQL-database gebruikt.
- **Geen geheimen in de browser.** Juiste antwoorden, notities en andermans antwoorden verlaten de server pas bij onthulling (dit wordt getest). Het presentatiescherm heeft een eigen sleutel; het regiepaneel vereist inloggen.
- **Herstel.** Elke wijziging wordt binnen een fractie van een seconde in de database bewaard. Na een herstart van de server gaat de quiz verder waar hij was, inclusief de resterende tijd.
- **Punten** worden altijd opnieuw berekend uit de antwoorden en correcties, nooit opgeteld. Daardoor kunnen ze niet dubbel worden toegekend.
- **Media** (tot `MAX_UPLOAD_MB`) worden gecontroleerd op hun echte bestandstype en in de database bewaard; teamfoto's worden na de ingestelde bewaartermijn automatisch verwijderd.
- **Inloggen:** wachtwoorden met bcrypt, sessie in een HttpOnly-cookie (JWT).

Belangrijke mappen:

| Map | Inhoud |
| --- | --- |
| `server.ts` | Start de webserver, Socket.IO en migraties |
| `src/server/engine/` | Spelmotor, puntentelling, Wrapped-statistieken |
| `src/server/socket.ts` | Realtime commando's, rechten en snelheidslimieten |
| `src/shared/` | Gedeelde types: quizformaat, spelfases, tekstnormalisatie |
| `src/app/host/` | Dashboard, editor, regiepaneel, uitslag |
| `src/app/display/` | Presentatiescherm |
| `src/app/join/` | Spelersapp |
| `migrations/` | Databaseschema (wordt automatisch uitgevoerd) |
| `e2e/`, `tests/` | End-to-end- en unit tests |

## 8. Tests

```bash
npm test
```

```bash
npm run e2e
```

`npm run e2e` verwacht een draaiende server op `http://localhost:3100` (of zet `E2E_BASE`). Wat er in de laatste ronde daadwerkelijk is gedraaid, staat in `VOORTGANG.md`.

| Suite | Wat |
| --- | --- |
| `tests/*.test.ts` | 42 unit tests: tekst- en getalnormalisatie, beoordeling per vraagtype, puntentelling, ranglijst met gedeelde plekken, spelfases |
| `e2e/flow.mjs` | Volledige quiz via echte verbindingen: 30 stappen, inclusief lekcontrole, timer, verversen, herstelcode, correcties, finale |
| `e2e/mechanics.mjs` | Volgorde, lijst, koppelen, kaart, buzzer, joker, 50/50, inzet, bom, rad, beslissingsvraag |
| `e2e/traditional.mjs` | Onthullen per ronde, antwoordkaart, **herstart van de server midden in een vraag** (`E2E_RESTART=1`) |
| `e2e/load.mjs` | Belastingstest, standaard 60 teams (`TEAMS=150` voor meer) |
| `e2e/ui.mjs` | Echte browser: quizmaster, presentatiescherm en twee telefoons; schermafbeeldingen in `e2e/screenshots/` |
| `e2e/psmr.mjs` | PSMR-quiz: alle 62 onderdelen doorspelen inclusief Adjes, challengescores en controle dat de beelden laden |
| `e2e/show.mjs` | De 14 beelden, bediening op het tv-scherm (toetsen en muisbalk), twee schermen synchroon, Adjes-afrekening (telefoonkeuze, gelijke stand, rad, annuleren) |
| `e2e/viewports.mjs` | Schermafbeeldingen op 4K, 720p, tablet, kleine telefoons en het regiepaneel op telefoon/iPad |

## 9. Bekende beperkingen

- **Eén server-instantie.** Lopende quizzen leven in het geheugen van één server. Horizontaal schalen over meerdere servers wordt niet ondersteund (en is voor honderden teams niet nodig).
- **Safari op een echte iPhone is niet getest.** De browsertests draaien in Chromium met iPhone- en Android-emulatie. Test vóór de eerste avond één keer op een echte iPhone.
- **Geluid op het presentatiescherm** vereist één klik of toetsaanslag (browserregel tegen automatisch afspelen).
- **Grote video's** worden uit de database gestreamd. Houd ze kort (onder 40 MB) of gebruik een lichter formaat; voor heel grote media is externe opslag beter.
- **Gratis hosting** slaapt in (zie *Kosten*).
- **Geen e-mail**: QUIZZO verstuurt geen mails. Wachtwoord vergeten? Draai `npm run create-host -- jouw@email.nl` op de server (bij Render via **Shell**) en kies een nieuw wachtwoord.

## 10. Naam, logo en huisstijl aanpassen

- **Naam, slogan en logo:** `src/config/brand.ts`.
- **Kleuren en lettertypen:** de `@theme`-tokens bovenaan `src/app/globals.css`.
- **Per quiz:** eigen logo en achtergrond kies je in de quizinstellingen.
