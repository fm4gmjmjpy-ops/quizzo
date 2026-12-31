/**
 * LA GRANDE NOTTE – Bologna New Year's Eve Quiz 2026.
 *
 * Een Engelse kopie van De Grote Huize PSMR Oud & Nieuw Pubquiz 2026 met precies dezelfde
 * rondevolgorde, vragen, antwoorden, opties, vraagtypen, timers, puntentelling en media.
 * Eén uitzondering: ronde 2 (‘Finish the Internetgekkie’) is vervangen door ‘When in Bologna’.
 *
 * De originele Nederlandse quiz (psmr.ts) wordt hierdoor niet veranderd: dit bestand maakt een
 * aparte quiz met eigen vragen. Alleen de mediabestanden (uuid's) worden gedeeld; media zijn
 * onveranderlijk, dus bewerken van de ene quiz raakt de andere niet.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { storeMedia } from "./media";
import { makeQuestion, makeRound, QuizSettings, type Question, type Round } from "@/shared/quiz";
import { createQuiz, listQuizzes, loadQuiz, saveQuiz } from "./quizzes";
import { PROMPTS } from "./psmrPrompts";
import { attachPsmrImages, challenge, estimate, list, mc, open, VERIFIED, withMeta } from "./psmr";
import { brand } from "@/config/brand";

import { BOLOGNA_COPY } from "@/shared/bologna-copy";
export const BOLOGNA = BOLOGNA_COPY;

export function bolognaRounds(): Round[] {
  /* ---------------- Round 1 ---------------- */
  const r1 = makeRound({ title: "General Knowledge", description: "Let's see if that degree was good for anything.", theme: "kennis", time: { mode: "custom", seconds: 30 } });
  r1.questions = [
    open("If you travel due south from the geographical centre of the European part of the Netherlands, which African country do you reach first?", ["Algeria", "Algerije", "Algeria (Algérie)"], {
      explanation: "The centre of the Netherlands lies at roughly 5.6° east. That line misses Corsica, Sardinia and the Balearic Islands and hits the African coast between Béjaïa and Jijel in Algeria.",
      meta: { verification: "verified", sourceNote: "Own longitude check: Dutch centre (near Lunteren) ± 5.6° E; Corsica/Sardinia lie at 8-10° E, Menorca at ± 4.3° E; the Algerian coast runs from ± 2° W to 8.6° E." },
    }),
    open("Which world-famous singer worked as a baggage handler at Heathrow Airport before he became famous?", ["Freddie Mercury", "Freddy Mercury", "Mercury", "Farrokh Bulsara"], {
      meta: VERIFIED("https://en.wikipedia.org/wiki/Freddie_Mercury", "Worked as a baggage handler at Heathrow after his studies."),
    }),
    open("Including its overseas territories, which country has the most time zones in the world?", ["France", "Frankrijk"], {
      explanation: "Thanks to its overseas territories, France has 12 time zones (13 including the French part of Antarctica).",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Time_in_France"),
    }),
    mc("Which sport was part of the 1900 Olympic Games but has not been an Olympic sport since 1920?", ["Tug of war", "Darts", "Bowling", "Squash"], 0, {
      explanation: "Tug of war was on the Olympic programme from 1900 up to and including 1920.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Tug_of_war_at_the_Summer_Olympics"),
    }),
    open("What colour do you get when you mix red and green light?", ["Yellow", "Geel"], {
      revealStyle: "rgb",
      explanation: "Light mixes additively: red + green = yellow. (With paint you'd get brown.)",
      meta: { verification: "verified", sourceNote: "Additive colour mixing (RGB)." },
    }),
    list("Which two globally famous sports brands were created after the brothers Adolf and Rudolf Dassler fell out and split their shared shoe company?", ["Adidas|Addidas", "Puma"], {
      explanation: "Adolf ‘Adi’ Dassler founded Adidas, Rudolf Dassler founded Puma. Both in Herzogenaurach, on opposite sides of the river.",
      notes: "Both brands in any order; only both correct earns the point.",
      revealExtra: [
        { label: "Adolf ‘Adi’ Dassler", value: "Adidas" },
        { label: "Rudolf Dassler", value: "Puma" },
      ],
      revealStyle: "timeline",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Adidas", "See also https://en.wikipedia.org/wiki/Puma_(brand)"),
    }),
    open("Which cocktail is traditionally made with vodka, ginger beer and lime juice?", ["Moscow Mule", "Moscow mule", "Moskou Mule"], {
      meta: VERIFIED("https://en.wikipedia.org/wiki/Moscow_mule"),
    }),
    open("Which European country has an AK-47 on its national flag?", ["No European country", "None", "No country", "Nobody", "No one", "Not a single one", "None of them"], {
      explanation: "Mozambique has an AK-47 on its national flag, but Mozambique is in Africa.",
      notes: "Trick question. ‘Mozambique’ is wrong: the question is about a European country.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Flag_of_Mozambique"),
    }),
  ];

  /* ---------------- Round 2: When in Bologna (replaces ‘Finish the Internetgekkie’) ---------------- */
  const r2 = makeRound({ title: "When in Bologna", description: "How Italian have you actually become?", theme: "bologna", time: { mode: "custom", seconds: 30 } });
  const art = (key: string) => ({ needs: "image_optional" as const, verification: "verified" as const, mediaNote: `Illustration ${key} (drawn for this quiz, does not show the answer).`, prompt: `bologna-art:${key}` });
  r2.questions = [
    mc("Bologna is famously known as La Dotta, La Grassa and La Rossa. Which of these is NOT one of its three traditional nicknames?", ["The Learned", "The Fat", "The Beautiful", "The Red"], 2, {
      explanation: "La Dotta (the learned: the university), La Grassa (the fat: the food) and La Rossa (the red: the rooftops and its politics).",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Bologna"), ...art("b2-1") },
    }),
    estimate("You've probably regretted walking up to San Luca at least once. How many arches does its famous portico traditionally have?", 666, "arches", {
      revealStyle: "scale",
      explanation: "The portico of San Luca traditionally counts 666 arches over almost 4 kilometres.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Sanctuary_of_the_Madonna_di_San_Luca"), ...art("b2-2") },
    }),
    mc("You're standing in front of Bologna's famous Two Towers. Which one is the taller tower?", ["Garisenda", "Asinelli", "Prendiparte", "Azzoguidi"], 1, {
      explanation: "The Asinelli tower is about 97 metres tall; the leaning Garisenda is about 48 metres.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Two_Towers,_Bologna"), ...art("b2-3") },
    }),
    open("What is the name of the Italian cocktail traditionally made with equal parts gin, Campari and sweet red vermouth?", ["Negroni", "A Negroni", "Negroni cocktail"], {
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Negroni"), ...art("b2-4") },
    }),
    estimate("The University of Bologna is considered the oldest university in the Western world. In which year was it traditionally founded?", 1088, "", {
      revealStyle: "scale",
      explanation: "The University of Bologna (Alma Mater Studiorum) traditionally dates its founding to 1088.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/University_of_Bologna"), ...art("b2-5") },
    }),
    mc("Which of these things is traditionally eaten in Italy on New Year's Eve to bring wealth and prosperity?", ["Grapes", "Olives", "Chestnuts", "Lentils"], 3, {
      explanation: "Lentils look like little coins: the more you eat, the richer your new year. Often served with cotechino or zampone.",
      notes: "Grapes are the Spanish tradition.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/New_Year%27s_Eve#Italy"), ...art("b2-6") },
    }),
    open("On which street can you find Bologna's famous little window overlooking a hidden canal, also known as La Finestrella?", ["Via Piella", "Piella", "Via Piella, Bologna"], {
      explanation: "La Finestrella in Via Piella looks out over the Canale delle Moline.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Canals_of_Bologna"), ...art("b2-7") },
    }),
    mc("According to a famous Italian superstition, what colour underwear should you wear on New Year's Eve for good luck?", ["White", "Red", "Green", "Gold"], 1, {
      explanation: "Red underwear on New Year's Eve brings luck (and love) in the new year.",
      meta: { ...art("b2-8"), sourceNote: "Well-known Italian New Year's tradition (biancheria rossa a Capodanno)." },
    }),
    mc("You walk into an Italian bar and order “un caffè”. What will you normally receive?", ["An Americano", "A cappuccino", "An espresso", "A filter coffee"], 2, {
      explanation: "In Italy, “un caffè” simply means an espresso.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Espresso"), ...art("b2-9") },
    }),
    mc("What is traditionally set on fire in Piazza Maggiore at midnight on New Year's Eve in Bologna?", ["A giant wooden clock", "A replica of the Two Towers", "A giant effigy representing the old year", "A collection of handwritten New Year's resolutions"], 2, {
      explanation: "The burning of the Vecchione symbolises saying goodbye to the old year. Buon anno!",
      meta: { ...VERIFIED("https://it.wikipedia.org/wiki/Vecchione"), ...art("b2-10") },
    }),
  ];

  /* ---------------- Round 3 ---------------- */
  const r3 = makeRound({ title: "Completely Useless Knowledge", description: "Years of studying. Finally it pays off.", theme: "nutteloos", time: { mode: "custom", seconds: 30 } });
  r3.questions = [
    mc("Which animal produces cube-shaped poo?", ["Sloth", "Wombat", "Alpaca", "Rhinoceros"], 1, {
      explanation: "Wombats produce cube-shaped droppings. That way they don't roll away from the spot where they mark their territory.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Wombat"), needs: "image_optional", searchTerm: "wombat cubic poop", mediaNote: "Answer image: a real photo of a wombat (royalty-free, e.g. Wikimedia Commons)." },
    }),
    mc("What did the ancient Romans use, among other things, to wash their clothes?", ["Olive oil", "Goat's milk", "Urine", "Red wine"], 2, {
      explanation: "Roman laundries (fullonicae) used urine: the ammonia worked as a cleaning agent.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Fullonica"), needs: "image_optional", searchTerm: "fullonica Roman laundry illustration", mediaNote: "Answer image: historical illustration of a Roman laundry." },
    }),
    open("Which animal has three hearts, blue blood and can squeeze through an opening the size of its beak?", ["Octopus", "Octopi", "Squid", "Inktvis", "Polpo"], {
      notes: "‘Squid’ is listed as a variant: decide yourself whether you count it.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Octopus"), needs: "image_optional", searchTerm: "octopus squeezing through small hole", mediaNote: "Answer media: an octopus squeezing through a small opening." },
    }),
    mc("Which of these four fruits is botanically a berry?", ["Strawberry", "Raspberry", "Banana", "Blackberry"], 2, {
      explanation: "Botanically, the banana is a berry. Strawberry, raspberry and blackberry are not.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Banana"),
    }),
    mc("What was the world's first webcam at the University of Cambridge used for?", ["Checking whether the car park was full", "Checking whether there was still coffee", "Checking whether the director was in", "Checking whether the toilets were occupied"], 1, {
      explanation: "The Trojan Room coffee pot (from 1991) showed whether the coffee pot was still full.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Trojan_Room_coffee_pot"), needs: "image_optional", searchTerm: "Trojan Room coffee pot webcam", mediaNote: "Answer image: the original Trojan Room coffee pot (check the rights)." },
    }),
    mc("What is the national animal of Scotland?", ["Highland cow", "Golden eagle", "Unicorn", "Sheep"], 2, {
      meta: VERIFIED("https://en.wikipedia.org/wiki/National_symbols_of_Scotland"),
    }),
    mc("Which well-known invention was originally intended as wallpaper?", ["Bubble wrap", "Aluminium foil", "Velcro", "Sandpaper"], 0, {
      explanation: "Bubble wrap (1957) was first intended as textured wallpaper.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Bubble_wrap"),
    }),
    mc("Which two historical events are closest together in time?", [
      "The building of the Great Pyramid of Giza and the death of Cleopatra",
      "The death of Cleopatra and the first moon landing",
      "The traditional founding of Rome and Gutenberg's invention of the printing press",
      "The building phase of Stonehenge around 2500 BC and the start of our calendar era",
    ], 1, {
      revealStyle: "timeline",
      revealExtra: [
        { label: "Great Pyramid of Giza", value: "± 2560 BC" },
        { label: "Stonehenge (building phase)", value: "± 2500 BC" },
        { label: "Founding of Rome", value: "753 BC" },
        { label: "Death of Cleopatra", value: "30 BC" },
        { label: "Gutenberg's printing press", value: "± 1450" },
        { label: "First moon landing", value: "1969" },
      ],
      explanation: "Cleopatra → moon landing: ± 2,000 years. Pyramid → Cleopatra: ± 2,530 years. Rome → Gutenberg: ± 2,200 years. Stonehenge → calendar era: ± 2,500 years.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Cleopatra", "Cleopatra †30 BC; Apollo 11 in 1969; Pyramid of Khufu ± 2560 BC; Rome 753 BC (traditional); Gutenberg ± 1440-1450."),
    }),
  ];

  /* ---------------- Round 4: AI images (same images as the Dutch edition) ---------------- */
  const film = (key: keyof typeof PROMPTS, accepted: string[], notes = "") =>
    open("Which famous film have we moved to the Netherlands?", accepted, {
      format: "image",
      notes,
      meta: { verification: "verified", needs: "image", prompt: PROMPTS[key], mediaNote: "AI image missing." },
    });
  const r4 = makeRound({ title: "The Netherlands in Hollywood", description: "What if Hollywood was just in the Netherlands?", theme: "hollywood", time: { mode: "custom", seconds: 30 } });
  r4.questions = [
    film("r4-1-fast-and-furious", ["Fast & Furious", "The Fast and the Furious", "Fast and Furious", "Fast and the Furious"]),
    film("r4-2-titanic", ["Titanic"]),
    film("r4-3-the-hangover", ["The Hangover", "Hangover", "Una notte da leoni"]),
    film("r4-4-harry-potter", ["Harry Potter"], "Also accept specific Harry Potter film titles (your call)."),
    film("r4-5-jurassic-park", ["Jurassic Park"], "You may accept Jurassic World if you think that's fair."),
    film("r4-6-home-alone", ["Home Alone", "Mamma ho perso l'aereo", "Alleen thuis"]),
    film("r4-7-finding-nemo", ["Finding Nemo", "Nemo", "Alla ricerca di Nemo"]),
    film("r4-8-shrek", ["Shrek"]),
  ];

  /* ---------------- Round 5: real photos ---------------- */
  const photo = (searchTerm: string, note = "Real reference photo needed (no AI image). Check the image rights.") => ({ needs: "image" as const, searchTerm, mediaNote: note });
  const r5 = makeRound({ title: "Flea Market or Masterpiece?", description: "It's only worth what some fool will pay for it.", theme: "markt", time: { mode: "custom", seconds: 30 } });
  r5.questions = [
    estimate("A banana duct-taped to a wall was sold at an art auction in 2024. For how many US dollars was this artwork sold, including auction fees?", 6240000, "$", {
      revealStyle: "price",
      explanation: "‘Comedian’ by Maurizio Cattelan: hammer price $5.2 million, $6.24 million including fees (Sotheby's New York, 20 November 2024).",
      notes: "The brief said $6,200,000; the reported price including fees is $6,240,000.",
      meta: { ...VERIFIED("https://www.npr.org/2024/11/21/nx-s1-5199568/a-duct-taped-banana-sells-for-6-2-million-at-an-art-auction"), ...photo("Maurizio Cattelan Comedian banana Sotheby's 2024") },
    }),
    mc("In 2004, an American woman sold a half-eaten grilled cheese sandwich for 28,000 dollars. Why?", ["Elvis Presley had taken a bite of it", "You could see an image of the Virgin Mary in it", "It was made with the most expensive cheese in the world", "It was the first grilled cheese ever made in a microwave"], 1, {
      explanation: "Diane Duyser sold her ‘Virgin Mary’ grilled cheese in November 2004 on eBay to the online casino GoldenPalace.com.",
      meta: { ...VERIFIED("https://www.guinnessworldrecords.com/world-records/most-expensive-sandwich-sold-at-auction-online"), ...photo("Virgin Mary grilled cheese sandwich 28000 dollars") },
    }),
    open("In the seventies, an unusual pet became a commercial success in America. It was sold in a cardboard box with air holes and a detailed care manual. What was in the box?", ["A rock", "Rock", "Pet Rock", "A stone", "Stone", "A pebble", "Pebble"], {
      notes: "Show the question image (just the box) and only show the rock itself as the answer image.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Pet_Rock"), ...photo("Original Pet Rock 1975 packaging", "Question: photo of just the box. Answer image: the rock. Real photos, check the rights.") },
    }),
    mc("In 2021, the Italian artist Salvatore Garau sold an invisible sculpture. What did the buyer actually take home?", ["An empty glass box", "A certificate of authenticity", "A pair of 3D glasses", "A frame without a painting"], 1, {
      explanation: "‘Io Sono’ was auctioned at Art-Rite in May 2021 for ± €15,000. The buyer received a certificate of authenticity and instructions: place it in an empty space of 1.5 by 1.5 metres.",
      meta: { ...VERIFIED("https://news.artnet.com/art-world/italian-artist-auctioned-off-invisible-sculpture-18300-literally-made-nothing-1976181"), needs: "image_optional", searchTerm: "Salvatore Garau invisible sculpture Io Sono" },
    }),
    open("This wooden box has a switch on it. What happens when you turn the machine on?", ["A mechanical arm comes out of the box and turns the switch off again", "It turns itself off", "An arm turns the switch off again", "It switches off again", "An arm turns it off", "A hand comes out and turns it off", "It switches itself off"], {
      notes: "Accept answers with the same meaning: judge borderline cases yourself.",
      explanation: "The ‘Useless Box’ or useless machine: the only thing it does is turn itself off.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Useless_machine"), ...photo("Useless Box mechanical switch", "Question: photo or video of just the box with the switch.") },
    }),
    estimate("Photographer Kevin Abosch took a photo of a perfectly ordinary potato against a black background. For how many euros was this photo reportedly sold?", 1000000, "€", {
      revealStyle: "price",
      explanation: "‘Potato #345’ was reportedly (January 2016) sold for €1,000,000 to an unknown European businessman.",
      meta: { ...VERIFIED("https://time.com/4195865/potato-photgraph-sold-1-million-dollars", "The sale price is ‘reported’; not independently confirmed."), ...photo("Kevin Abosch Potato #345") },
    }),
    mc("Which international fashion brand released a luxury brick in 2016?", ["Gucci", "Louis Vuitton", "Supreme", "Balenciaga"], 2, {
      explanation: "In its autumn/winter 2016 collection, Supreme sold a red clay brick with its logo for $30. It sold out immediately.",
      notes: "Use a question photo on which the logo is not visible, or only show the photo as the answer image.",
      meta: { ...VERIFIED("https://hypebeast.com/2016/8/supreme-2016-fall-winter-accessories"), needs: "image_optional", searchTerm: "Supreme red clay brick 2016" },
    }),
    mc("The Italian design brand Alessi sells this remarkable product, which looks like an alien spaceship on three legs. What is it for?", ["A wifi booster", "A lemon squeezer", "A candle holder", "A doorstop"], 1, {
      explanation: "Philippe Starck's Juicy Salif (1990) is a lemon squeezer.",
      meta: { ...VERIFIED("https://en.wikipedia.org/wiki/Juicy_Salif"), ...photo("Alessi Juicy Salif Philippe Starck", "Show a real product photo before the teams answer.") },
    }),
  ];

  /* ---------------- Round 6: satirical reviews ---------------- */
  const review = (text: string, title: string, accepted: string[], notes = "") =>
    open("What is this review about?", accepted, {
      format: "review",
      review: { title, stars: 1, author: "Anonymous visitor", date: "", text, disclaimer: "Satirical quiz review, written for this quiz: not a real online review." },
      notes,
      meta: { verification: "verified", needs: "image_optional", searchTerm: title, mediaNote: "Answer photo of the location (royalty-free). Appears to the right of the review card at the reveal." },
    });
  const r6 = makeRound({ title: "One Star, Never Again", description: "The Dutch always have something to complain about.", theme: "review", time: { mode: "custom", seconds: 30 } });
  r6.questions = [
    review("Queued for an hour and a half, only to then watch a few fairies for three minutes.", "Droomvlucht – Efteling", ["Droomvlucht", "Droomvlucht Efteling", "De Droomvlucht", "Dream Flight"], "‘Efteling’ without Droomvlucht: count it as correct if you think that's enough."),
    review("Tourists everywhere, it smells of weed and in the evening there are women standing behind the windows. Not recommended for a family day out.", "De Wallen, Amsterdam", ["De Wallen", "Wallen", "De Wallen in Amsterdam", "Red Light District", "The Red Light District", "Red Light District Amsterdam"]),
    review("Drove for an hour only to look at a bunch of flowers my neighbour also has in her garden.", "Keukenhof", ["Keukenhof", "De Keukenhof"]),
    review("Everything here is far too small. For that money I'd rather have visited the real buildings.", "Madurodam", ["Madurodam"]),
    review("You pay to go up, while downstairs you can just see the same city for free.", "Euromast", ["Euromast", "De Euromast"]),
    review("Water everywhere, no normal roads and you even have to steer a boat yourself.", "Giethoorn", ["Giethoorn"]),
    review("Loads of people in orange clothing who start drinking way too early. Apart from that, there's rubbish all over the streets.", "Koningsdag", ["Koningsdag", "King's Day", "Kings Day", "Koninginnedag", "Queen's Day"], "If available, use a photo of King's Day in Eindhoven."),
    review("You go to a museum only to stare for half an hour at a painting of a few people you don't even know.", "De Nachtwacht – Rembrandt", ["De Nachtwacht", "Nachtwacht", "The Night Watch", "Night Watch", "Rijksmuseum"], "‘Rijksmuseum’ is accepted as a variant."),
  ];

  /* ---------------- Round 7: 2026 ---------------- */
  const wk = "https://en.wikipedia.org/wiki/2026_FIFA_World_Cup";
  const r7 = makeRound({ title: "The Big 2026 Reckoning", description: "What did we actually go through this year?", theme: "jaar", time: { mode: "custom", seconds: 30 } });
  r7.questions = [
    withMeta(makeQuestion("number", { text: "How many countries took part in the 2026 FIFA World Cup?", solution: { value: 48, tolerance: 0 } as any }), VERIFIED(wk, "First World Cup with 48 teams.")),
    list("Which three countries jointly hosted the 2026 FIFA World Cup?", ["Canada", "Mexico|Messico", "United States|USA|US|America|United States of America|Verenigde Staten|Stati Uniti"], {
      notes: "All three correct for one point, order doesn't matter.",
      meta: VERIFIED(wk),
    }),
    mc("Michael Jackson made a remarkable comeback on Spotify in 2026. Yet he was not the most streamed artist in the Netherlands. Which Dutch artist was number one according to Spotify Wrapped 2026?", ["Ronnie Flex", "Lil Kleine", "Frenna", "Roxy Dekker"], 1, {
      explanation: "Lil Kleine was the most streamed artist in the Netherlands in Spotify Wrapped 2026, ahead of Frenna and Ronnie Flex. Michael Jackson climbed to number 7.",
      meta: VERIFIED("https://id.nl/huis-en-entertainment/mobiel/smartphone-en-tablet/spotify-wrapped-2026-lil-kleine-is-meest-gestreamde-artiest-michael-jackson-maakt-comeback", "Reported by several Dutch media (id.nl, iCulture, OOR). Category: most streamed artist in the Netherlands, all of 2026."),
    }),
    estimate("How many matches were on the programme of the 2026 FIFA World Cup in total?", 104, "matches", { revealStyle: "scale", meta: VERIFIED(wk) }),
    open("Which well-known person topped the Dutch list of trending people on Google in 2026?", ["Ronald Koeman", "Koeman"], {
      notes: "Check needed: Google's own page lists names without a ranking; Dutch media name Koeman as number one among ‘famous Dutch people’.",
      meta: { verification: "check", sourceUrl: "https://trends.withgoogle.com/year-in-search/2026/nl/", sourceNote: "Ranking differs per outlet; category is ‘famous Dutch people’." },
    }),
    open("In which country were the 2026 Winter Olympics held?", ["Italy", "Italia", "Italië"], {
      explanation: "Milan and Cortina d'Ampezzo, Italy.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/2026_Winter_Olympics"),
    }),
    open("Which actor took over the role of Sinterklaas (the Dutch Saint Nicholas) in 2026?", ["Gijs Naber", "Naber"], {
      explanation: "Gijs Naber succeeded Stefan de Walle as Sinterklaas in Het Sinterklaasjournaal. The broadcaster NTR announced it at the arrival of Sinterklaas on 14 November 2026.",
      meta: VERIFIED("https://en.wikipedia.org/wiki/Het_Sinterklaasjournaal", "Confirmed by several sources, including sinterklaas-nederland.nl."),
    }),
    open("Which Caribbean island made its World Cup debut in 2026?", ["Curaçao", "Curacao", "Korsou"], {
      explanation: "Curaçao qualified on 18 November 2025, under head coach Dick Advocaat. It became the smallest country ever at a World Cup.",
      meta: VERIFIED("https://nos.nl/artikel/2591196-hoe-advocaat-met-curacao-een-voetbalwonder-verrichtte"),
    }),
  ];

  /* ---------------- Round 8: challenges ---------------- */
  const r8 = makeRound({ title: "Bet I Can Do It?", description: "Big mouth? Prove it.", theme: "challenge", time: { mode: "custom", seconds: 30 } });
  r8.questions = [
    challenge("Split the G", {
      criteria: "After one sip, the liquid line runs exactly through the marked spot of the G, with a maximum deviation of 5 millimetres.",
      materials: "Guinness glass, a suitable drink (preferably alcohol-free), a way to measure",
    }, { notes: "Taking part is voluntary. It's about precision, not about drinking fast or a lot.", meta: { prompt: PROMPTS["r8-1-split-the-g"] } }),
    challenge("The Human Stopwatch", {
      criteria: "Stop the stopwatch without looking between 9.5 and 10.5 seconds.",
      materials: "Stopwatch (the app has a blind stopwatch)",
      tool: "stopwatch",
      target: 10,
      min: 9.5,
      max: 10.5,
      unit: "s",
    }, { meta: { prompt: PROMPTS["r8-2-menselijke-stopwatch"] } }),
    challenge("The Professional Crisp Taster", {
      criteria: "Blindfolded, recognise at least four of the five crisp flavours.",
      materials: "Five crisp flavours, five bowls, a blindfold",
      tool: "judges",
      count: 5,
      needed: 4,
      list: ["Plain", "Paprika", "Barbecue", "Bolognese", "Cheese & onion"],
    }, { meta: { prompt: PROMPTS["r8-3-chipsproever"] } }),
    challenge("The Human Wikipedia", {
      criteria: "Within thirty seconds, name eight different countries without red in their national flag. Orange doesn't count as red.",
      materials: "Country list for the quizmaster (in the control panel)",
      tool: "counter",
      target: 8,
      max: 30,
      list: [
        "Argentina", "Bahamas", "Barbados", "Bosnia and Herzegovina", "Botswana", "Brazil", "Cyprus", "Estonia", "Finland", "Gabon", "Greece", "Honduras", "India", "Ireland", "Israel",
        "Ivory Coast", "Jamaica", "Kazakhstan", "Kosovo", "Micronesia", "Nauru", "Niger", "Nigeria", "Ukraine", "Pakistan", "Palau", "Rwanda", "Saint Lucia", "Saudi Arabia", "Sierra Leone", "Somalia", "Tanzania", "Uruguay", "Sweden",
      ],
    }, {
      notes: "List checked against flag descriptions (including coats of arms and emblems). Doubtful cases deliberately left out: e.g. El Salvador, Guatemala, Nicaragua, Fiji and San Marino have red in their coat of arms. In doubt about a country? Let the team name another one.",
      meta: { verification: "check", prompt: PROMPTS["r8-4-menselijke-wikipedia"], sourceNote: "Compiled from flag descriptions, not checked against a single dataset: double-check the list beforehand." },
    }),
    challenge("The Coin Sniper", {
      criteria: "From one metre away, slide a coin across the table. Passed if the coin ends up within two centimetres of the edge without falling off. Maximum three attempts.",
      materials: "Coin, table, tape measure",
      tool: "attempts",
      count: 3,
    }, { meta: { prompt: PROMPTS["r8-5-muntensluipschutter"] } }),
    challenge("The Big Metre", {
      criteria: "Without a tape measure, ruler or any other aid, cut off exactly one metre of ribbon. Passed between 95 and 105 centimetres.",
      materials: "Roll of ribbon, scissors, tape measure (for the jury only)",
      tool: "length",
      target: 100,
      min: 95,
      max: 105,
      unit: "cm",
    }, { meta: { prompt: PROMPTS["r8-6-grote-meter"] } }),
  ];

  return [r1, r2, r3, r4, r5, r6, r7, r8];
}

export function bolognaSettings() {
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
    breakMessage: "Grab a drink, we'll be right back.",
    breakMinutes: 15,
    plannedStart: "20:30",
    volume: 70,
    motion: "full",
    subtitle: BOLOGNA.subtitle,
    edition: "bologna",
    language: "en",
    tiebreakers: [{ text: "How many seconds are there in a year of 365 days?", value: 31536000, unit: "seconds" }],
    mechanics: { joker: false, fiftyFifty: 0, reactions: true, teamPhotos: true, photoRetentionHours: 48, openingAnimation: true, adjes: true, openingTagline: BOLOGNA.tagline, streakAnimation: true },
  });
}

/** Illustraties voor ‘When in Bologna’ (assets/bologna/b2-*.webp, neutrale namen) */
export async function attachBolognaArt(hostId: string, rounds: Round[]) {
  let attached = 0;
  for (const r of rounds)
    for (const q of r.questions) {
      const key = q.meta?.prompt?.startsWith("bologna-art:") ? q.meta.prompt.slice("bologna-art:".length) : null;
      if (!key || q.image) continue;
      const file = path.join(process.cwd(), "assets", "bologna", `${key}.webp`);
      const buf = await readFile(file).catch(() => null);
      if (!buf) continue;
      const m = await storeMedia({ hostId, buf, filename: `art-${attached + 1}.webp`, expect: "image" });
      q.image = m.id;
      attached++;
    }
  return attached;
}

const MEDIA_FIELDS = ["image", "answerImage", "video", "audio", "clip"] as const;

/**
 * Neemt media die de quizmaster in de Nederlandse quiz heeft geüpload (foto's, video's) over op
 * dezelfde plek in de Bologna-quiz. Alleen verwijzingen worden gekopieerd; de Nederlandse quiz
 * wordt alleen gelezen. Ronde 2 wordt overgeslagen (die is vervangen).
 */
export async function copyMediaFromPsmr(hostId: string, rounds: Round[]) {
  const list = await listQuizzes(hostId);
  let copied = 0;
  for (const z of list) {
    if (z.title !== brand.title) continue;
    const src = await loadQuiz(z.id, hostId);
    if (!src || src.settings.edition !== "psmr" || src.rounds.length !== 8) continue;
    rounds.forEach((r, ri) => {
      if (ri === 1) return;
      r.questions.forEach((q, qi) => {
        const from = src.rounds[ri]?.questions[qi];
        if (!from || from.type !== q.type) return;
        for (const f of MEDIA_FIELDS) {
          const val = (from as any)[f];
          if (f === "clip") {
            if (from.video && !q.video && val) (q as any).clip = { ...val };
            continue;
          }
          if (val && !(q as any)[f]) {
            (q as any)[f] = val;
            copied++;
          }
        }
      });
    });
    break; // alleen de meest recent bijgewerkte Nederlandse kopie
  }
  return copied;
}

export async function createBolognaQuiz(hostId: string) {
  const id = await createQuiz(hostId, BOLOGNA.title, "Bologna – 31 December 2026. Eight rounds, 64 items, max. 70 points.");
  const quiz = await loadQuiz(id, hostId);
  if (!quiz) throw new Error("Quiz not found");
  const rounds = bolognaRounds();
  await copyMediaFromPsmr(hostId, rounds);
  await attachPsmrImages(hostId, rounds);
  await attachBolognaArt(hostId, rounds);
  await saveQuiz(hostId, { ...quiz, settings: bolognaSettings(), rounds, status: "draft" });
  return id;
}

export type { Question };
