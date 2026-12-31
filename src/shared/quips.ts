/** Huize PSMR-teksten voor de passende momenten. De keuze is vast per vraag (seed), zodat alle schermen hetzelfde tonen. */
export const QUIPS = {
  correct: ["Toch niet voor niks gestudeerd.", "Lekker gewerkt, pik.", "Eindhoven de gekste!", "Kijk hem gaan.", "Er zit blijkbaar toch iets in dat hoofd."],
  wrong: ["Pijnlijk.", "De hbo-opleiding heeft hier weinig aan geholpen.", "Dit had je moeder nog geweten.", "Misschien iets beter overleggen.", "Volgende keer beter."],
  timeUp: ["TIJD IS OM!", "Te laat, vriend.", "Grote mond, weinig antwoord."],
  challengePass: ["GOAT STATUS.", "Grote klasse.", "Eredivisieniveau.", "Wat een wereldprestatie."],
  challengeFail: ["Veel praatjes, weinig prestaties.", "Amateurklasse.", "Dit wordt morgen nog besproken."],
} as const;

/** La Grande Notte (Bologna): Engels met Italiaanse uitroepen */
export const QUIPS_BOLOGNA: Record<keyof typeof QUIPS, readonly string[]> = {
  correct: ["BELLISSIMO!", "ANDIAMO!", "YOUR NONNA WOULD BE PROUD", "ABSOLUTE CINEMA", "THAT'S AMORE!", "ANOTHER ERASMUS SUCCESS STORY"],
  wrong: ["MAMMA MIA!", "CHE DISASTRO!", "STRAIGHT TO ITALIAN JAIL", "ACADEMICALLY QUESTIONABLE", "ARRIVEDERCI, POINTS"],
  timeUp: ["TIME'S UP!", "ARRIVEDERCI!", "MAMMA MIA, TOO LATE!"],
  challengePass: ["BELLISSIMO!", "ABSOLUTE CINEMA", "YOUR NONNA WOULD BE PROUD", "THAT'S AMORE!"],
  challengeFail: ["CHE DISASTRO!", "STRAIGHT TO ITALIAN JAIL", "MAMMA MIA!", "ACADEMICALLY QUESTIONABLE"],
};

export type QuipKind = keyof typeof QUIPS;
export type Edition = "psmr" | "bologna";

export function quip(kind: QuipKind, seed: string, edition: Edition = "psmr") {
  let h = 2166136261;
  for (const c of seed + kind) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const list = edition === "bologna" ? QUIPS_BOLOGNA[kind] : QUIPS[kind];
  return list[h % list.length];
}

/** de vaste kop bij ‘tijd is om’ per editie */
export const TIME_UP_HEAD: Record<Edition, string> = { psmr: "TIJD IS OM!", bologna: "TIME'S UP!" };
