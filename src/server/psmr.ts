/**
 * De Grote Huize PSMR Oud & Nieuw Pubquiz 2026: volledige inhoud (7 × 8 vragen + 6 challenges = 62).
 *
 * Iedere vraag heeft voorbereidingsgegevens (meta): bron, verificatiestatus, benodigde media,
 * zoekterm en, waar van toepassing, een generatieprompt.
 *
 * De 14 AI-beelden voor ronde 4 en 8 (door de organisator met ChatGPT gemaakt) staan in
 * assets/psmr/ onder neutrale namen (r4-1.webp …) en worden bij het aanmaken als media opgeslagen.
 * Video's (ronde 2) en echte foto's (ronde 5) upload je zelf via de pagina Voorbereiding.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { storeMedia } from "./media";
import { makeQuestion, makeRound, QuizSettings, type Question, type QuestionMeta, type Round } from "@/shared/quiz";
import { brand } from "@/config/brand";
import { createQuiz, loadQuiz, saveQuiz } from "./quizzes";
import { PROMPTS } from "./psmrPrompts";

type Extra = Partial<Omit<Question, "meta">> & { meta?: Partial<QuestionMeta> };

export function withMeta(q: Question, meta?: Partial<QuestionMeta>): Question {
  return { ...q, meta: { ...q.meta, ...(meta ?? {}) } };
}

export function open(text: string, accepted: string[], extra: Extra = {}) {
  const { meta, ...rest } = extra;
  return withMeta(makeQuestion("open", { text, ...rest, solution: { ...(rest.solution ?? {}), accepted } as any }), meta);
}

export function mc(text: string, options: string[], correct: number, extra: Extra = {}) {
  const { meta, ...rest } = extra;
  const x = makeQuestion("mc", { text, ...rest });
  x.options = x.options.slice(0, options.length).map((o, i) => ({ ...o, text: options[i] }));
  x.solution.correct = [x.options[correct].id];
  return withMeta(x, meta);
}

export function estimate(text: string, value: number, unit: string, extra: Extra = {}) {
  const { meta, ...rest } = extra;
  return withMeta(makeQuestion("estimate", { text, unit, ...rest, solution: { value } as any }), meta);
}

export function list(text: string, slots: string[], extra: Extra = {}) {
  const { meta, ...rest } = extra;
  return withMeta(makeQuestion("list", { text, listCount: slots.length, partial: false, ...rest, solution: { accepted: slots } as any }), meta);
}

export function challenge(title: string, c: Partial<NonNullable<Question["challenge"]>> & { criteria: string }, extra: Extra = {}) {
  const { meta, ...rest } = extra;
  const x = makeQuestion("challenge", { text: title, points: 2, penalty: 1, ...rest });
  x.challenge = { ...x.challenge!, ...c } as any;
  return withMeta(x, { verification: "verified", needs: "image_optional", ...meta });
}

export const VERIFIED = (sourceUrl: string, sourceNote = ""): Partial<QuestionMeta> => ({ verification: "verified", sourceUrl, sourceNote });

export function psmrRounds() {
  /* ---------------- Ronde 1 ---------------- */
  const r1 = makeRound({ title: "Algemene kennis", description: "Eens kijken of die opleiding ergens goed voor is.", theme: "kennis", time: { mode: "custom", seconds: 30 } });
  r1.questions = [
    open("Als je vanaf het geografische midden van Europees Nederland precies naar het zuiden reist, welk Afrikaans land bereik je dan als eerste?", ["Algerije", "Algeria"], {
      explanation: "Het middelpunt van Nederland ligt rond 5,6° oosterlengte. Die lijn mist Corsica, Sardinië en de Balearen en raakt de Afrikaanse kust tussen Béjaïa en Jijel in Algerije.",
      meta: { verification: "verified", sourceNote: "Eigen controle op lengtegraad: Nederlands middelpunt (bij Lunteren) ± 5,6° O; Corsica/Sardinië liggen op 8-10° O, Menorca op ± 4,3° O; de Algerijnse kust loopt van ± 2° W tot 8,6° O." },
    }),
    open("Welke wereldberoemde zanger werkte als bagageafhandelaar op Heathrow Airport voordat hij beroemd werd?", ["Freddie Mercury", "Freddy Mercury", "Mercury", "Farrokh Bulsara"], {
      meta: VERIFIED("https://en.wikipedia.org/wiki/Freddie_Mercury", "Werkte als bagageafhandelaar op Heathrow na zijn studie."),
    }),
    open("Welk land heeft, inclusief zijn overzeese gebieden, de meeste tijdzones ter wereld?", ["Frankrijk", "France"], {
      explanation: "Frankrijk heeft dankzij zijn overzeese gebieden 12 tijdzones (13 met het Franse deel van Antarctica).",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Time_in_France"),
    }),
    mc("Welke sport werd tijdens de Olympische Spelen van 1900 beoefend, maar is na 1920 niet meer onderdeel geweest van de Olympische Spelen?", ["Touwtrekken", "Darts", "Bowlen", "Squash"], 0, {
      explanation: "Touwtrekken stond van 1900 tot en met 1920 op het Olympische programma.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Tug_of_war_at_the_Summer_Olympics"),
    }),
    open("Welke kleur krijg je als je rood en groen licht met elkaar mengt?", ["Geel", "Yellow"], {
      revealStyle: "rgb",
      explanation: "Bij licht mengen kleuren additief: rood + groen = geel. (Met verf krijg je bruin.)",
      meta: { verification: "verified", sourceNote: "Additieve kleurmenging (RGB)." },
    }),
    list("Welke twee wereldwijd bekende sportmerken ontstonden nadat de broers Adolf en Rudolf Dassler ruzie kregen en hun gezamenlijke schoenenbedrijf opsplitsten?", ["Adidas|Addidas", "Puma"], {
      explanation: "Adolf ‘Adi’ Dassler begon Adidas, Rudolf Dassler begon Puma. Beide in Herzogenaurach, aan weerszijden van de rivier.",
      notes: "Beide merken in willekeurige volgorde; alleen allebei goed levert het punt op.",
      revealExtra: [
        { label: "Adolf ‘Adi’ Dassler", value: "Adidas" },
        { label: "Rudolf Dassler", value: "Puma" },
      ],
      revealStyle: "timeline",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Adidas", "Zie ook https://en.wikipedia.org/wiki/Puma_(brand)"),
    }),
    open("Welke cocktail bestaat traditioneel uit wodka, gemberbier en limoensap?", ["Moscow Mule", "Moscow mule", "Moskou Mule"], {
      meta: VERIFIED("https://en.wikipedia.org/wiki/Moscow_mule"),
    }),
    open("Welk Europees land heeft een AK-47 op zijn nationale vlag?", ["Geen enkel Europees land", "Geen", "Geen enkel land", "Geen Europees land", "Niemand", "Geen land"], {
      explanation: "Mozambique heeft een AK-47 op zijn nationale vlag, maar Mozambique ligt in Afrika.",
      notes: "Strikvraag. ‘Mozambique’ is fout: de vraag gaat over een Europees land.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Flag_of_Mozambique"),
    }),
  ];

  /* ---------------- Ronde 2: video's ---------------- */
  const clipQ = (fragment: string, answer: string[], searchTerm: string, note: string, extraNotes = "") =>
    open("Hoe maakt de internetgekkie deze zin af?", answer, {
      format: "video",
      startTimerAfterMedia: true,
      time: { mode: "custom", seconds: 20 },
      clip: { start: 0, stop: null, revealStart: null, revealStop: null, sourceUrl: "" },
      notes: `Fragment: ${fragment}. ${extraNotes}`.trim(),
      meta: { verification: "check", needs: "video", searchTerm, mediaNote: note },
    });
  const r2 = makeRound({ title: "Finish the Internetgekkie", description: "Het internet vergeet niets.", theme: "internet", time: { mode: "custom", seconds: 20 } });
  r2.questions = [
    clipQ("Mand – interview met extreem korte antwoorden", ["Mand!", "Mand"], "Mand interview korte antwoorden", "Originele bron en exacte uitspraak niet gevonden via websearch. Zelf opzoeken, uploaden en start/stop instellen."),
    clipQ("KPN Goeiemoggel-reclame", ["Vijf kiklo inktvip", "5 kiklo inktvip", "Vijf kilo inktvis"], "KPN Goeiemoggel reclame inktvis", "Reclame en slogan ‘Goeiemoggel’ bestaan (Onze Taal, NOS-lijst). De exacte zin ‘vijf kiklo inktvip’ is NIET bevestigd: controleer met het originele fragment.", "Voorlopig antwoord, controle vereist."),
    clipQ("Ik hoef niet te tanken schat", ["Ik hoef niet te tanken, schat!", "Ik hoef niet te tanken schat"], "Ik hoef niet te tanken schat", "Bron niet gevonden via websearch. Zelf uploaden."),
    clipQ("Waarom schreeuw je?", ["Omdat ik boos ben!", "Omdat ik boos ben"], "Waarom schreeuw je omdat ik boos ben", "Voorlopig antwoord; bron niet gevonden. Controleer de exacte uitspraak.", "Voorlopig antwoord, controle vereist."),
    clipQ("Kokosnoten", ["Kokosnoten zijn geen specerijen!", "Kokosnoten zijn geen specerijen"], "Kokosnoten zijn geen specerijen", "Bron niet gevonden via websearch. Zelf uploaden."),
    clipQ("Pieter", ["Steek aan dat ding!", "Steek aan dat ding"], "Pieter steek aan dat ding", "Bron niet gevonden via websearch. Zelf uploaden."),
    clipQ("Smeerpijperij", ["Ik distantieer mij niet van smeerpijperij", "Ik distantieer me niet van smeerpijperij"], "smeerpijperij distantieer", "Voorlopig antwoord; bron niet gevonden. Controleer de exacte uitspraak.", "Voorlopig antwoord, controle vereist."),
    clipQ("Om koekjes te rapsen", ["En kaas!", "En kaas"], "om koekjes te rapsen en kaas", "Voorlopig antwoord; bron niet gevonden. Controleer de exacte uitspraak.", "Voorlopig antwoord, controle vereist."),
  ];

  /* ---------------- Ronde 3 ---------------- */
  const r3 = makeRound({ title: "Kennis waar je helemaal niks aan hebt", description: "Jaren gestudeerd. Eindelijk komt het van pas.", theme: "nutteloos", time: { mode: "custom", seconds: 30 } });
  r3.questions = [
    mc("Welk dier produceert vierkante poep?", ["Luiaard", "Wombat", "Alpaca", "Neushoorn"], 1, {
      explanation: "Wombats maken kubusvormige keutels. Zo rollen ze niet weg van de plek waar ze hun territorium markeren.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Wombat"), needs: "image_optional", searchTerm: "wombat cubic poop", mediaNote: "Antwoordafbeelding: echte foto van een wombat (rechtenvrij, bijv. Wikimedia Commons)." },
    }),
    mc("Wat gebruikten de oude Romeinen onder andere om hun kleding te wassen?", ["Olijfolie", "Geitenmelk", "Urine", "Rode wijn"], 2, {
      explanation: "In Romeinse wasserijen (fullonicae) werd urine gebruikt: de ammoniak werkte als reinigingsmiddel.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Fullonica"), needs: "image_optional", searchTerm: "fullonica Roman laundry illustration", mediaNote: "Antwoordafbeelding: historische illustratie van een Romeinse wasserij." },
    }),
    open("Welk dier heeft drie harten, blauw bloed en kan door een opening ter grootte van zijn snavel kruipen?", ["Octopus", "Achtarm", "Inktvis"], {
      notes: "‘Inktvis’ staat als variant: beoordeel zelf of je dat goed rekent.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Octopus"), needs: "image_optional", searchTerm: "octopus squeezing through small hole", mediaNote: "Antwoordmedia: octopus die door een kleine opening kruipt." },
    }),
    mc("Welke van deze vier vruchten is botanisch gezien een bes?", ["Aardbei", "Framboos", "Banaan", "Braam"], 2, {
      explanation: "Botanisch is de banaan een bes. Aardbei, framboos en braam zijn dat níet.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Banana"),
    }),
    mc("Waarvoor werd de eerste webcam ter wereld gebruikt bij de Universiteit van Cambridge?", ["Controleren of de parkeerplaats vol was", "Controleren of er nog koffie was", "Controleren of de directeur aanwezig was", "Controleren of de toiletten bezet waren"], 1, {
      explanation: "De Trojan Room coffee pot (vanaf 1991) liet zien of de koffiekan nog vol was.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Trojan_Room_coffee_pot"), needs: "image_optional", searchTerm: "Trojan Room coffee pot webcam", mediaNote: "Antwoordafbeelding: de originele Trojan Room-koffiekan (rechten controleren)." },
    }),
    mc("Wat is het nationale dier van Schotland?", ["Hooglander", "Gouden adelaar", "Eenhoorn", "Schaap"], 2, {
      meta: VERIFIED("https://en.wikipedia.org/wiki/National_symbols_of_Scotland"),
    }),
    mc("Welke bekende uitvinding was oorspronkelijk bedoeld als behang?", ["Bubbeltjesplastic", "Aluminiumfolie", "Klittenband", "Schuurpapier"], 0, {
      explanation: "Bubbeltjesplastic (1957) was eerst bedoeld als gestructureerd behang.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Bubble_wrap"),
    }),
    mc("Welke twee historische gebeurtenissen liggen qua tijd het dichtst bij elkaar?", [
      "De bouw van de Grote Piramide van Gizeh en het overlijden van Cleopatra",
      "Het overlijden van Cleopatra en de eerste maanlanding",
      "De traditionele stichting van Rome en de uitvinding van de boekdrukkunst door Gutenberg",
      "De bouwfase van Stonehenge rond 2500 v.Chr. en het begin van onze jaartelling",
    ], 1, {
      revealStyle: "timeline",
      revealExtra: [
        { label: "Grote Piramide van Gizeh", value: "± 2560 v.Chr." },
        { label: "Stonehenge (bouwfase)", value: "± 2500 v.Chr." },
        { label: "Stichting van Rome", value: "753 v.Chr." },
        { label: "Dood van Cleopatra", value: "30 v.Chr." },
        { label: "Boekdrukkunst Gutenberg", value: "± 1450" },
        { label: "Eerste maanlanding", value: "1969" },
      ],
      explanation: "Cleopatra → maanlanding: ± 2000 jaar. Piramide → Cleopatra: ± 2530 jaar. Rome → Gutenberg: ± 2200 jaar. Stonehenge → jaartelling: ± 2500 jaar.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Cleopatra", "Cleopatra †30 v.Chr.; Apollo 11 in 1969; Cheops-piramide ± 2560 v.Chr.; Rome 753 v.Chr. (traditioneel); Gutenberg ± 1440-1450."),
    }),
  ];

  /* ---------------- Ronde 4: AI-beelden ---------------- */
  const film = (key: keyof typeof PROMPTS, accepted: string[], notes = "") =>
    open("Welke bekende film hebben we naar Nederland verplaatst?", accepted, {
      format: "image",
      notes,
      meta: { verification: "verified", needs: "image", prompt: PROMPTS[key], mediaNote: `AI-afbeelding nog niet gegenereerd. Prompt staat in generation-prompts/${key}.txt.` },
    });
  const r4 = makeRound({ title: "Nederland in Hollywood", description: "Wat als Hollywood gewoon in Nederland lag?", theme: "hollywood", time: { mode: "custom", seconds: 30 } });
  r4.questions = [
    film("r4-1-fast-and-furious", ["Fast & Furious", "The Fast and the Furious", "Fast and Furious", "Fast and the Furious"]),
    film("r4-2-titanic", ["Titanic"]),
    film("r4-3-the-hangover", ["The Hangover", "Hangover"]),
    film("r4-4-harry-potter", ["Harry Potter"], "Accepteer ook specifieke Harry Potter-filmtitels (beoordeel zelf)."),
    film("r4-5-jurassic-park", ["Jurassic Park"], "Jurassic World mag je goed rekenen als je dat redelijk vindt."),
    film("r4-6-home-alone", ["Home Alone", "Alleen thuis"]),
    film("r4-7-finding-nemo", ["Finding Nemo", "Nemo"]),
    film("r4-8-shrek", ["Shrek"]),
  ];

  /* ---------------- Ronde 5: echte foto's ---------------- */
  const photo = (searchTerm: string, note = "Echte referentiefoto nodig (geen AI-beeld). Controleer de beeldrechten.") => ({ needs: "image" as const, searchTerm, mediaNote: note });
  const r5 = makeRound({ title: "Marktplaats of meesterwerk?", description: "Het is maar wat de gek ervoor geeft.", theme: "markt", time: { mode: "custom", seconds: 30 } });
  r5.questions = [
    estimate("Een banaan die met ducttape aan een muur is geplakt, werd in 2024 verkocht tijdens een kunstveiling. Voor hoeveel Amerikaanse dollar werd dit kunstwerk verkocht, inclusief veilingkosten?", 6240000, "$", {
      revealStyle: "price",
      explanation: "‘Comedian’ van Maurizio Cattelan: hamerprijs $5,2 miljoen, inclusief kosten $6,24 miljoen (Sotheby’s New York, 20 november 2024).",
      notes: "In de opdracht stond $6.200.000; de gerapporteerde prijs inclusief kosten is $6.240.000. Pas aan als je de afgeronde waarde wilt gebruiken.",
      meta: { ...VERIFIED("https://www.npr.org/2024/11/21/nx-s1-5199568/a-duct-taped-banana-sells-for-6-2-million-at-an-art-auction"), ...photo("Maurizio Cattelan Comedian banana Sotheby's 2024") },
    }),
    mc("Een Amerikaanse vrouw verkocht in 2004 een gedeeltelijk opgegeten tosti voor 28.000 dollar. Waarom?", ["Elvis Presley had ervan gegeten", "Er was een afbeelding van Maria in te herkennen", "De tosti was gemaakt met de duurste kaas ter wereld", "Het was de eerste tosti uit een magnetron"], 1, {
      explanation: "Diane Duyser verkocht haar tosti met ‘de Maagd Maria’ in november 2004 via eBay aan online casino GoldenPalace.com.",
      meta: { ...VERIFIED("https://www.guinnessworldrecords.com/world-records/most-expensive-sandwich-sold-at-auction-online"), ...photo("Virgin Mary grilled cheese sandwich 28000 dollars") },
    }),
    open("In de jaren zeventig werd een bijzonder huisdier een commercieel succes in Amerika. Het werd verkocht in een kartonnen doos met luchtgaten en een uitgebreide verzorgingshandleiding. Wat zat er in de doos?", ["Een steen", "Steen", "Pet Rock", "Een rots", "Rots", "Een kiezel"], {
      notes: "Toon de vraagafbeelding (alleen de doos) en de steen zelf pas als antwoordafbeelding.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Pet_Rock"), ...photo("Original Pet Rock 1975 packaging", "Vraag: foto van alleen de doos. Antwoordafbeelding: de steen. Echte foto's, rechten controleren.") },
    }),
    mc("De Italiaanse kunstenaar Salvatore Garau verkocht in 2021 een onzichtbaar beeldhouwwerk. Wat kreeg de koper daadwerkelijk mee naar huis?", ["Een lege glazen doos", "Een certificaat van echtheid", "Een 3D-bril", "Een lijst zonder schilderij"], 1, {
      explanation: "‘Io Sono’ werd in mei 2021 bij Art-Rite geveild voor ± €15.000. De koper kreeg een certificaat van echtheid en instructies: zet het in een lege ruimte van 1,5 bij 1,5 meter.",
      meta: { ...VERIFIED("https://news.artnet.com/art-world/italian-artist-auctioned-off-invisible-sculpture-18300-literally-made-nothing-1976181"), needs: "image_optional", searchTerm: "Salvatore Garau invisible sculpture Io Sono" },
    }),
    open("Op deze houten doos bevindt zich een schakelaar. Wat gebeurt er wanneer je de machine aanzet?", ["Er komt een mechanisch armpje uit de doos dat de schakelaar weer uitzet", "Hij zet zichzelf weer uit", "Een armpje zet de schakelaar weer uit", "Hij gaat weer uit", "Een arm zet hem weer uit", "Er komt een hand uit die hem uitzet", "Hij schakelt zichzelf uit"], {
      notes: "Accepteer antwoorden met dezelfde betekenis: beoordeel twijfelgevallen zelf.",
      explanation: "De ‘Useless Box’ of nutteloze machine: het enige wat hij doet, is zichzelf uitzetten.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Useless_machine"), ...photo("Useless Box mechanical switch", "Vraag: foto of video van alleen de doos met schakelaar. Tip: gebruik een video met het vraagdeel tot vóór het aanzetten en het onthuldeel waarin het armpje verschijnt.") },
    }),
    estimate("Fotograaf Kevin Abosch maakte een foto van een doodgewone aardappel tegen een zwarte achtergrond. Voor hoeveel euro werd deze foto volgens berichten verkocht?", 1000000, "€", {
      revealStyle: "price",
      explanation: "‘Potato #345’ werd volgens berichten (januari 2016) voor €1.000.000 verkocht aan een onbekende Europese zakenman.",
      meta: { ...VERIFIED("https://time.com/4195865/potato-photgraph-sold-1-million-dollars", "De verkoopprijs is ‘volgens berichten’; niet onafhankelijk bevestigd."), ...photo("Kevin Abosch Potato #345") },
    }),
    mc("Welk internationaal modemerk bracht in 2016 een luxe baksteen uit?", ["Gucci", "Louis Vuitton", "Supreme", "Balenciaga"], 2, {
      explanation: "Supreme verkocht in de herfst/winter-collectie van 2016 een rode klei-baksteen met logo voor $30. Hij was meteen uitverkocht.",
      notes: "Gebruik een vraagfoto waarop het logo niet zichtbaar is, of toon de foto pas als antwoordafbeelding.",
      meta: { ...VERIFIED("https://hypebeast.com/2016/8/supreme-2016-fall-winter-accessories"), needs: "image_optional", searchTerm: "Supreme red clay brick 2016" },
    }),
    mc("Het Italiaanse designmerk Alessi verkoopt dit bijzondere product, dat eruitziet als een buitenaards ruimteschip op drie poten. Waarvoor is het bedoeld?", ["Een wifi-versterker", "Een citroenpers", "Een kaarsenhouder", "Een deurstopper"], 1, {
      explanation: "De Juicy Salif van Philippe Starck (1990) is een citroenpers.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Juicy_Salif"), ...photo("Alessi Juicy Salif Philippe Starck", "Toon een echte productfoto vóórdat de teams antwoorden.") },
    }),
  ];

  /* ---------------- Ronde 6: satirische reviews ---------------- */
  const review = (text: string, title: string, accepted: string[], notes = "") =>
    open("Waar gaat deze review over?", accepted, {
      format: "review",
      review: { title, stars: 1, author: "Anonieme bezoeker", date: "", text, disclaimer: "Satirische quizreview, geschreven voor deze quiz: geen echte online recensie." },
      notes,
      meta: { verification: "verified", needs: "image_optional", searchTerm: title, mediaNote: "Antwoordfoto van de locatie (rechtenvrij). Verschijnt rechts naast de reviewkaart bij de onthulling." },
    });
  const r6 = makeRound({ title: "Eén ster, nooit meer", description: "Nederlanders hebben overal wat op aan te merken.", theme: "review", time: { mode: "custom", seconds: 30 } });
  r6.questions = [
    review("Anderhalf uur in de rij gestaan om vervolgens drie minuten lang naar een paar elfjes te kijken.", "Droomvlucht – Efteling", ["Droomvlucht", "Droomvlucht Efteling", "De Droomvlucht"], "‘Efteling’ zonder Droomvlucht: goed rekenen als je dat voldoende vindt."),
    review("Overal toeristen, het stinkt naar wiet en 's avonds staan er vrouwen achter de ramen. Geen aanrader voor een gezinsuitje.", "De Wallen, Amsterdam", ["De Wallen", "Wallen", "De Wallen in Amsterdam", "Red Light District", "Rosse buurt"]),
    review("Een uur gereden om vervolgens naar een stel bloemen te kijken die mijn buurvrouw ook in haar tuin heeft staan.", "Keukenhof", ["Keukenhof", "De Keukenhof"]),
    review("Alles is hier veel te klein. Voor dat geld had ik liever de echte gebouwen bezocht.", "Madurodam", ["Madurodam"]),
    review("Je betaalt om naar boven te gaan, terwijl je beneden gewoon gratis dezelfde stad kunt zien.", "Euromast", ["Euromast", "De Euromast"]),
    review("Overal water, geen normale wegen en je moet ook nog zelf een boot besturen.", "Giethoorn", ["Giethoorn"]),
    review("Een hoop mensen in oranje kleding die veel te vroeg beginnen met drinken. Verder ligt er overal troep op straat.", "Koningsdag", ["Koningsdag", "Koninginnedag"], "Gebruik indien beschikbaar een foto van Koningsdag in Eindhoven."),
    review("Je gaat naar een museum om vervolgens een halfuur naar een schilderij van een paar mensen te kijken die je helemaal niet kent.", "De Nachtwacht – Rembrandt", ["De Nachtwacht", "Nachtwacht", "Rijksmuseum"], "‘Rijksmuseum’ staat als variant goed."),
  ];

  /* ---------------- Ronde 7: 2026 ---------------- */
  const wk = "https://en.wikipedia.org/wiki/2026_FIFA_World_Cup";
  const r7 = makeRound({ title: "De grote 2026-afrekening", description: "Wat hebben we eigenlijk allemaal meegemaakt?", theme: "jaar", time: { mode: "custom", seconds: 30 } });
  r7.questions = [
    withMeta(makeQuestion("number", { text: "Hoeveel landen namen deel aan het WK voetbal van 2026?", solution: { value: 48, tolerance: 0 } as any }), VERIFIED(wk, "Eerste WK met 48 deelnemers.")),
    list("Welke drie landen organiseerden gezamenlijk het WK voetbal van 2026?", ["Canada", "Mexico", "Verenigde Staten|VS|USA|Amerika|United States|Verenigde Staten van Amerika|US|America"], {
      notes: "Alle drie goed voor één punt, volgorde maakt niet uit.",
      meta: VERIFIED(wk),
    }),
    mc("Michael Jackson maakte in 2026 een opmerkelijke comeback op Spotify. Toch was hij niet de meest gestreamde artiest in Nederland. Welke Nederlandse artiest stond volgens Spotify Wrapped 2026 op nummer één?", ["Ronnie Flex", "Lil Kleine", "Frenna", "Roxy Dekker"], 1, {
      explanation: "Lil Kleine was de meest gestreamde artiest van Nederland in Spotify Wrapped 2026, voor Frenna en Ronnie Flex. Michael Jackson klom naar plek 7.",
      meta: VERIFIED("https://id.nl/huis-en-entertainment/mobiel/smartphone-en-tablet/spotify-wrapped-2026-lil-kleine-is-meest-gestreamde-artiest-michael-jackson-maakt-comeback", "Gemeld door meerdere Nederlandse media (id.nl, iCulture, OOR). Categorie: meest gestreamde artiest in Nederland, heel 2026."),
    }),
    estimate("Hoeveel wedstrijden stonden er in totaal op het programma van het WK voetbal van 2026?", 104, "wedstrijden", { revealStyle: "scale", meta: VERIFIED(wk) }),
    open("Welke bekende persoon stond bovenaan de Nederlandse lijst van trending personen bij Google in 2026?", ["Ronald Koeman", "Koeman"], {
      notes: "Controle vereist: Google’s eigen pagina toont namen zonder rangorde; Nederlandse media (Linda, Dutch Cowboys, JFK) noemen Koeman als nummer één bij ‘bekende Nederlanders’.",
      meta: { verification: "check", sourceUrl: "https://trends.withgoogle.com/year-in-search/2026/nl/", sourceNote: "Rangorde verschilt per medium; categorie is ‘bekende Nederlanders’." },
    }),
    open("In welk land vonden de Olympische Winterspelen van 2026 plaats?", ["Italië", "Italie", "Italy"], {
      explanation: "Milaan en Cortina d’Ampezzo, Italië.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/2026_Winter_Olympics"),
    }),
    open("Welke acteur nam in 2026 de rol van Sinterklaas over?", ["Gijs Naber", "Naber"], {
      explanation: "Gijs Naber volgde Stefan de Walle op als Sinterklaas in Het Sinterklaasjournaal. De NTR maakte dat bekend bij de intocht van 14 november 2026.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Het_Sinterklaasjournaal", "Bevestigd door meerdere bronnen, waaronder sinterklaas-nederland.nl."),
    }),
    open("Welk Caribisch eiland maakte in 2026 zijn debuut op het WK voetbal?", ["Curaçao", "Curacao", "Korsou"], {
      explanation: "Curaçao plaatste zich op 18 november 2025, onder bondscoach Dick Advocaat. Het werd het kleinste land ooit op een WK.",
      meta: VERIFIED("https://nos.nl/artikel/2591196-hoe-advocaat-met-curacao-een-voetbalwonder-verrichtte"),
    }),
  ];

  /* ---------------- Ronde 8: challenges ---------------- */
  const r8 = makeRound({ title: "Wedden dat ik het kan?", description: "Grote mond? Laat maar zien.", theme: "challenge", time: { mode: "custom", seconds: 30 } });
  r8.questions = [
    challenge("Split the G", {
      criteria: "Na één slok loopt de vloeistoflijn precies door de vooraf aangegeven plek van de G, met maximaal 5 millimeter afwijking.",
      materials: "Guinness-glas, geschikte drank (bij voorkeur alcoholvrij), meetmogelijkheid",
    }, { notes: "Deelname is vrijwillig. Het draait om precisie, niet om snel of veel drinken.", meta: { prompt: PROMPTS["r8-1-split-the-g"] } }),
    challenge("De menselijke stopwatch", {
      criteria: "Stop de stopwatch zonder te kijken tussen 9,5 en 10,5 seconden.",
      materials: "Stopwatch (de app heeft een blinde stopwatch)",
      tool: "stopwatch",
      target: 10,
      min: 9.5,
      max: 10.5,
      unit: "s",
    }, { meta: { prompt: PROMPTS["r8-2-menselijke-stopwatch"] } }),
    challenge("De professionele chipsproever", {
      criteria: "Herken geblinddoekt minimaal vier van de vijf chipssmaken.",
      materials: "Vijf chipssmaken, vijf bakjes, blinddoek",
      tool: "judges",
      count: 5,
      needed: 4,
      list: ["Naturel", "Paprika", "Barbecue", "Bolognese", "Cheese onion"],
    }, { meta: { prompt: PROMPTS["r8-3-chipsproever"] } }),
    challenge("De menselijke Wikipedia", {
      criteria: "Noem binnen dertig seconden acht verschillende landen zonder rood in hun nationale vlag. Oranje telt niet als rood.",
      materials: "Landenlijst voor de quizmaster (in het regiepaneel)",
      tool: "counter",
      target: 8,
      max: 30,
      list: [
        "Argentinië", "Bahama's", "Barbados", "Bosnië en Herzegovina", "Botswana", "Brazilië", "Cyprus", "Estland", "Finland", "Gabon", "Griekenland", "Honduras", "India", "Ierland", "Israël",
        "Ivoorkust", "Jamaica", "Kazachstan", "Kosovo", "Micronesië", "Nauru", "Niger", "Nigeria", "Oekraïne", "Pakistan", "Palau", "Rwanda", "Saint Lucia", "Saudi-Arabië", "Sierra Leone", "Somalië", "Tanzania", "Uruguay", "Zweden",
      ],
    }, {
      notes: "Lijst gecontroleerd op vlagbeschrijvingen (ook wapens en emblemen). Twijfelgevallen bewust weggelaten: o.a. El Salvador, Guatemala, Nicaragua, Fiji en San Marino hebben rood in hun wapen. Twijfel je bij een genoemd land? Laat het team een ander land noemen.",
      meta: { verification: "check", prompt: PROMPTS["r8-4-menselijke-wikipedia"], sourceNote: "Opgesteld uit vlagbeschrijvingen, niet tegen één dataset gecontroleerd: dubbelcheck de lijst vooraf." },
    }),
    challenge("De muntensluipschutter", {
      criteria: "Schuif vanaf één meter afstand een munt over tafel. Geslaagd als de munt binnen twee centimeter van de rand eindigt zonder eraf te vallen. Maximaal drie pogingen.",
      materials: "Munt, tafel, meetlint",
      tool: "attempts",
      count: 3,
    }, { meta: { prompt: PROMPTS["r8-5-muntensluipschutter"] } }),
    challenge("De grote meter", {
      criteria: "Knip zonder meetlint, liniaal of ander hulpmiddel precies één meter lint af. Geslaagd tussen 95 en 105 centimeter.",
      materials: "Rol lint, schaar, meetlint (alleen voor de jury)",
      tool: "length",
      target: 100,
      min: 95,
      max: 105,
      unit: "cm",
    }, { meta: { prompt: PROMPTS["r8-6-grote-meter"] } }),
  ];

  return [r1, r2, r3, r4, r5, r6, r7, r8];
}

export function psmrSettings() {
  return QuizSettings.parse({
    defaultTime: { mode: "custom", seconds: 30 },
    maxTeams: 60,
    revealMode: "question",
    showLeaderboards: true,
    secretFromRound: 8,
    allowChange: true,
    manualTimerStart: true,
    countdownBeforeQuestion: true,
    allowLateJoin: true,
    breakMessage: "Haal een drankje, we gaan zo verder.",
    breakMinutes: 15,
    plannedStart: "20:30",
    volume: 70,
    motion: "full",
    subtitle: brand.subtitle,
    tiebreakers: [{ text: "Hoeveel seconden telt een jaar van 365 dagen?", value: 31536000, unit: "seconden" }],
    mechanics: { joker: false, fiftyFifty: 0, reactions: true, teamPhotos: true, photoRetentionHours: 48, openingAnimation: true, adjes: true, openingTagline: brand.tagline, streakAnimation: true },
  });
}

export async function createPsmrQuiz(hostId: string) {
  const id = await createQuiz(hostId, brand.title, "Eindhoven – 31 december 2026. Acht rondes, 62 onderdelen, maximaal 68 punten.");
  const quiz = await loadQuiz(id, hostId);
  if (!quiz) throw new Error("Quiz niet gevonden");
  const rounds = psmrRounds();
  await attachPsmrImages(hostId, rounds);
  await saveQuiz(hostId, { ...quiz, settings: psmrSettings(), rounds, status: "draft" });
  return id;
}

/** Welke meegeleverde afbeelding hoort bij welke prompt (bestandsnamen verraden het antwoord niet) */
export const PSMR_IMAGES: { file: string; prompt: keyof typeof PROMPTS }[] = [
  { file: "r4-1", prompt: "r4-1-fast-and-furious" },
  { file: "r4-2", prompt: "r4-2-titanic" },
  { file: "r4-3", prompt: "r4-3-the-hangover" },
  { file: "r4-4", prompt: "r4-4-harry-potter" },
  { file: "r4-5", prompt: "r4-5-jurassic-park" },
  { file: "r4-6", prompt: "r4-6-home-alone" },
  { file: "r4-7", prompt: "r4-7-finding-nemo" },
  { file: "r4-8", prompt: "r4-8-shrek" },
  { file: "r8-1", prompt: "r8-1-split-the-g" },
  { file: "r8-2", prompt: "r8-2-menselijke-stopwatch" },
  { file: "r8-3", prompt: "r8-3-chipsproever" },
  { file: "r8-4", prompt: "r8-4-menselijke-wikipedia" },
  { file: "r8-5", prompt: "r8-5-muntensluipschutter" },
  { file: "r8-6", prompt: "r8-6-grote-meter" },
];

/**
 * Koppelt de 14 meegeleverde beelden aan de juiste vragen (op basis van de generatieprompt).
 * Vragen die al een afbeelding hebben, blijven ongemoeid. Geeft het aantal gekoppelde beelden terug.
 */
export async function attachPsmrImages(hostId: string, rounds: Round[]) {
  let attached = 0;
  for (const { file, prompt } of PSMR_IMAGES) {
    const text = PROMPTS[prompt];
    for (const r of rounds)
      for (const q of r.questions) {
        if (q.meta?.prompt !== text || q.image) continue;
        const buf = await readFile(path.join(process.cwd(), "assets", "psmr", `${file}.webp`));
        const m = await storeMedia({ hostId, buf, filename: `psmr-${file}.webp`, expect: "image" });
        q.image = m.id;
        q.meta = { ...q.meta, mediaNote: "AI-beeld aanwezig (door de organisator gegenereerd met ChatGPT, prompt hieronder)." };
        attached++;
      }
  }
  return attached;
}
