# De Grote Huize PSMR Oud & Nieuw Pubquiz 2026

*Eindhoven – 31 december 2026. Eén huis. Acht rondes. Geen excuses.*

Deze handleiding hoort bij de PSMR-versie van de quizapp. Het woordmerk ‘Huize PSMR’ in de app is **tijdelijk en niet officieel**. Zet een eigen logo neer via `src/config/brand.ts` (`logoUrl`) of `public/brand/`.

## Opbouw en puntentelling

| Ronde | Titel | Onderdelen | Max |
|---|---|---|---|
| 1 | Algemene kennis | 8 | 8 |
| 2 | Finish the Internetgekkie (video) | 8 | 8 |
| 3 | Kennis waar je helemaal niks aan hebt | 8 | 8 |
| 4 | Nederland in Hollywood (AI-beelden) | 8 | 8 |
| 5 | Marktplaats of meesterwerk? | 8 | 8 |
| 6 | Eén ster, nooit meer (satirische reviews) | 8 | 8 |
| 7 | De grote 2026-afrekening | 8 | 8 |
| 8 | Wedden dat ik het kan? (fysieke challenges) | 6 | 12 |
| | **Totaal** | **62** | **68** |

- Gewone vraag: +1.
- Schatting: het dichtstbijzijnde team krijgt +1. Bij een gelijke afstand krijgen alle gelijke teams +1.
- Challenge: geslaagd +2, mislukt −1, overgeslagen 0. Een nieuw oordeel vervangt altijd het vorige.
- Er is **geen** inzetsysteem. De optie ‘alles-of-niets’ is verborgen in de editor.
- Het klassement is geheim vanaf ronde 8 en wordt bij de finale onthuld.
- Beslissingsvraag bij gelijke stand: “Hoeveel seconden telt een jaar van 365 dagen?” Het antwoord is 31.536.000. Deze vraag staat klaar in Regiepaneel › Meer › Beslissingsvraag.

## Starten

1. Log in als quizmaster. Een nieuw account krijgt de PSMR-quiz automatisch. Op het dashboard zet de knop **PSMR-quiz 2026 laden** altijd een verse kopie klaar.
2. Open **Voorbereiding**, via de knop in de editor of `/host/quiz/<id>/voorbereiding`. Daar zie je:
   - per onderdeel de status *Gereed / Ontbreekt / Controle vereist / Optioneel* en de teller **x/62 gereed**;
   - uploadknoppen voor vraag- en antwoordafbeeldingen en video’s;
   - **KOPIEER GENERATIEPROMPT** voor de AI-beelden van ronde 4 en de challenge-afbeeldingen (de prompts staan ook in `generation-prompts/`);
   - een videotrimmer: vraagdeel start/stop (stop vlak vóór de uitspraak) en onthulling start/stop, elk met de knop ‘Nu’ en een afspeelvoorbeeld;
   - bronlinks en verificatiestatus. Met een schakelaar zet je een vraag uit, zodat hij niet in de live sessie komt.
3. Klik in de editor op **Live starten**.
4. **Tv-scherm:** klik in het regiepaneel op *Scherm* (of de QR-knop) en open de link van het presentatiescherm op de laptop aan de tv. Klik daar één keer op *Presentatie starten*. Geluid speelt alleen na die klik en nooit automatisch hard.
5. **Teams doen mee:** zij scannen de QR-code op het tv-scherm of gaan naar de site en vullen de zescijferige spelcode in. Daarna kiezen ze een naam en een Eindhoven-avatar. Na het aanmelden kunnen ze in de lobby ook een eigen teamfoto uploaden.

## Tijdens de quiz

Sneltoetsen in het regiepaneel (druk **?** voor het overzicht):

| Toets | Actie |
|---|---|
| Spatie | timer starten/pauzeren; bij de stopwatch-challenge: stopwatch stoppen |
| → of Enter | volgende stap |
| ← | vorige vraag |
| R | antwoord onthullen |
| S | tussenstand |
| L | aanmelden open/dicht |
| P | pauzescherm ‘Even pauze’ aan/uit |
| F | volledig scherm |
| Esc | terug uit tussenstand of pauze |

Verder in het regiepaneel:

- **Bovenbalk:** volume, dempen en animaties (vol / beperkt / uit). Deze instellingen gelden live voor het tv-scherm.
- **Video:** afspelen, pauzeren, opnieuw en het onthulfragment.
- **Teams:** toevoegen (voor een team zonder telefoon, met herstelcode), hernoemen, verwijderen, terugzetten en blokkeren (de naam kan dan niet opnieuw meedoen). Onder *Stand* pas je punten aan.
- **Na sluiten:** *Heropenen (+15 s)* zet de antwoorden weer open.
- **Testmodus (Meer):** 8 testteams toevoegen, nepantwoorden insturen en daarna alle testgegevens wissen.
- **Challenges:** per team *Geslaagd / Mislukt / Overgeslagen*, met een hulpmiddel:
  - blinde stopwatch, waarvan de tijd pas zichtbaar wordt bij ‘Uitslag op scherm’;
  - vijf juryknoppen, geslaagd bij 4 van de 5;
  - landenteller met een doorzoekbare lijst;
  - drie pogingen;
  - lengte-invoer met automatische beoordeling.

  Het paneel doet een voorstel. Jij neemt het over of beslist zelf.

Op het tv-scherm wordt de zoekterm van een video of foto nooit getoond. Zoektermen staan alleen op de pagina Voorbereiding.

### Het tv-scherm zelf bedienen

Open je het presentatiescherm in een browser waarin je als quizmaster bent ingelogd, dan kun je de quiz ook daar bedienen. Het regiepaneel en het tv-scherm gebruiken dezelfde centrale status en blijven dus altijd gelijk. Een tweede scherm zonder login (bijvoorbeeld een beamer bij iemand anders) kan alleen kijken.

| Toets op het tv-scherm | Actie |
|---|---|
| → | volgende stap |
| ← | vorige stap (twee keer drukken) |
| Spatie | timer starten of pauzeren |
| Enter | volgende stap; een lopende vraag sluiten vraagt een tweede druk ter bevestiging |
| R | antwoord tonen |
| L | klassement aan/uit |
| P | pauzescherm aan/uit |
| F | volledig scherm |
| H | bedieningsbalk verbergen/tonen |
| ? | overzicht van de sneltoetsen |

Beweeg de muis naar de onderrand voor de bedieningsbalk (Vorige, Start timer, Pauze, Toon antwoord, Volgende, Klassement). Na een paar seconden zonder muisbeweging verdwijnt hij weer.

## Na elke ronde

De volgorde staat vast en elke stap start je zelf met *Volgende*:

1. laatste onthulling;
2. **Rondeklassement**: alleen de punten van deze ronde;
3. **De Adjes-afrekening**;
4. **Algemene tussenstand**: totaal, rondepunten, positiewissels, goud voor de koplopers;
5. intro van de volgende ronde.

### De Adjes-afrekening

Een feestmoment dat **niet meetelt voor de punten**. Alleen de punten van de zojuist gespeelde ronde tellen.

- De twee laagst scorende teams krijgen een Adje.
- De twee hoogst scorende teams kiezen op hun telefoon elk één team dat een Adje krijgt. Het tv-scherm toont dan ‘TEAM X heeft gekozen voor TEAM Y!’.
- Meedoen is altijd vrijwillig. Een team kiest een slok, iets alcoholvrijs of een alternatieve opdracht. Niemand hoeft een glas leeg te drinken.
- Geen team is tegelijk winnaar en verliezer.
- Bij een gelijke stand op de grens, of bij minder dan vier teams, krijg je in het regiepaneel een melding en kies je zelf.

In het regiepaneel kun je:

- de stappen doorlopen (intro, verliezers, winnaars kiezen, afrekening);
- teams handmatig vastzetten;
- namens een winnaar kiezen;
- per opdracht een alternatieve opdracht kiezen of het rad laten draaien;
- een opdracht annuleren;
- de afrekening overslaan.

Uitzetten kan bij Instellingen → *De Adjes-afrekening*.

## Beelden

De 14 AI-beelden die de organisator met ChatGPT heeft gemaakt, zitten in de quiz:

- ronde 4: 8 filmscènes;
- ronde 8: 6 challengebeelden.

Hun bestandsnamen en alt-teksten verraden het antwoord niet. Op de pagina Voorbereiding staat bij die vragen dat het een AI-beeld is.

Heb je de PSMR-quiz al eerder geladen? Die kopie heeft de beelden nog niet. Klik dan op Voorbereiding op **Beelden in de quiz zetten**, of laad een nieuwe kopie met **PSMR-quiz 2026 laden**. Zet in de oude kopie ook bij Instellingen *De Adjes-afrekening* aan.

## Wat je nog moet uploaden (video’s en echte foto’s)

**Video’s, ronde 2 (8 stuks).** Zoek elk fragment op met de zoekterm op de pagina Voorbereiding, upload een MP4 en stel start, stop en onthulling in. Er zijn geen willekeurige vervangende video’s gebruikt en er zijn geen tijdstippen verzonnen.

1. Mand – “Mand!”
2. KPN Goeiemoggel – “Vijf kiklo inktvip” (**exacte zin niet bevestigd**)
3. “Ik hoef niet te tanken, schat!”
4. “Waarom schreeuw je?” – “Omdat ik boos ben!” (**voorlopig**)
5. “Kokosnoten zijn geen specerijen!”
6. Pieter – “Steek aan dat ding!”
7. Smeerpijperij – “Ik distantieer mij niet van smeerpijperij” (**voorlopig**)
8. Koekjes rapsen – “En kaas!” (**voorlopig**)

**Echte foto’s, ronde 5 (6 verplicht, 2 optioneel).** Gebruik echte foto’s, geen AI-beelden, en controleer de beeldrechten.

- Verplicht:
  - 5.1 Comedian-banaan
  - 5.2 Maria-tosti
  - 5.3 Pet Rock: de doos als vraagafbeelding, de steen als antwoordafbeelding
  - 5.5 Useless Box: alleen de doos
  - 5.6 Potato #345
  - 5.8 Alessi Juicy Salif
- Optioneel:
  - 5.4 Garau
  - 5.7 Supreme-baksteen: gebruik een foto waarop het logo niet zichtbaar is, of toon hem pas als antwoordafbeelding

**Optioneel elders.**

- Ronde 3: wombat, Romeinse wasserij, octopus en de Trojan Room-koffiekan als antwoordafbeelding.
- Ronde 6: een locatiefoto per review. Die verschijnt rechts naast de reviewkaart bij de onthulling.

## Antwoorden om te controleren

- **R2 (alle 8):** de uitspraken zijn niet via een bron bevestigd. Controleer ze met het originele fragment.
- **R5.1:** de opdracht noemt $6.200.000, maar de gerapporteerde prijs inclusief kosten is **$6.240.000** (hamerprijs $5,2 mln, Sotheby’s, 20 november 2024). In de quiz staat 6.240.000. Pas dit aan als je de afgeronde waarde wilt.
- **R5.6:** de verkoopprijs van €1.000.000 komt ‘volgens berichten’. Die is nooit onafhankelijk bevestigd.
- **R7.5:** Google noemt geen rangorde. Volgens Nederlandse media staat Koeman bovenaan bij ‘bekende Nederlanders’.
- **R8.4:** de lijst met landen zonder rood in de vlag is opgesteld uit vlagbeschrijvingen. Twijfelgevallen zijn weggelaten. Controleer de lijst vooraf.

## Gebruikte bronnen

Deze bronnen zijn tijdens de ontwikkeling gecontroleerd. Per vraag staan ze ook op de pagina Voorbereiding.

- Spotify Wrapped 2026 NL (Lil Kleine #1): id.nl, iCulture, OOR
- Google Year in Search 2026 NL: trends.withgoogle.com/year-in-search/2026/nl/, Linda, Dutch Cowboys
- Gijs Naber als Sinterklaas: Wikipedia ‘Het Sinterklaasjournaal’, sinterklaas-nederland.nl
- Curaçao op het WK 2026: NOS
- Comedian-banaan: NPR, The Art Newspaper
- Maria-tosti ($28.000, 2004): Guinness World Records
- Potato #345: TIME, CNN
- Garau ‘Io Sono’: Artnet, Snopes
- Supreme-baksteen FW16: Hypebeast, Highsnobiety
- Overige vragen: Wikipedia-artikelen per vraag. De link staat in het bronveld.
