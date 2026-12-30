/** Huize PSMR-teksten voor de passende momenten. De keuze is vast per vraag (seed), zodat alle schermen hetzelfde tonen. */
export const QUIPS = {
  correct: ["Toch niet voor niks gestudeerd.", "Lekker gewerkt, pik.", "Eindhoven de gekste!", "Kijk hem gaan.", "Er zit blijkbaar toch iets in dat hoofd."],
  wrong: ["Pijnlijk.", "De hbo-opleiding heeft hier weinig aan geholpen.", "Dit had je moeder nog geweten.", "Misschien iets beter overleggen.", "Volgende keer beter."],
  timeUp: ["TIJD IS OM!", "Te laat, vriend.", "Grote mond, weinig antwoord."],
  challengePass: ["GOAT STATUS.", "Grote klasse.", "Eredivisieniveau.", "Wat een wereldprestatie."],
  challengeFail: ["Veel praatjes, weinig prestaties.", "Amateurklasse.", "Dit wordt morgen nog besproken."],
} as const;

export type QuipKind = keyof typeof QUIPS;

export function quip(kind: QuipKind, seed: string) {
  let h = 2166136261;
  for (const c of seed + kind) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const list = QUIPS[kind];
  return list[h % list.length];
}
