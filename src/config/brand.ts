/**
 * Huisstijl van de applicatie: De Grote Huize PSMR Oud & Nieuw Pubquiz 2026.
 *
 * Het PSMR-woordmerk is een TIJDELIJK, zelf getekend tekstlogo. Het is geen officieel logo
 * of officiële huisstijl. Een eigen logo kan per quiz worden geüpload (Quizinstellingen → Logo)
 * of als bestand in /public worden gezet en hieronder bij logoUrl worden ingevuld.
 */
export const brand = {
  name: "PSMR",
  appName: "Huize PSMR Pubquiz",
  title: "De Grote Huize PSMR Oud & Nieuw Pubquiz 2026",
  subtitle: "Eindhoven – 31 december 2026",
  tagline: "Eén huis. Acht rondes. Geen excuses.",
  logoUrl: "" as string,
  colors: {
    red: "#E60026",
    offwhite: "#F7F5F0",
    anthracite: "#111111",
    grey: "#242424",
    gold: "#F5C542",
    good: "#2BD16B",
    bad: "#FF3347",
  },
};

/** Kleuren en vormen van de antwoordopties A-D (kleur + vorm + letter = kleurenblindvriendelijk) */
export const ANSWER_STYLES = [
  { letter: "A", color: "#E60026", deep: "#8F0018", shape: "chevron", name: "rode V" },
  { letter: "B", color: "#2457E6", deep: "#14348F", shape: "circle", name: "blauwe cirkel" },
  { letter: "C", color: "#E89A00", deep: "#8F5E00", shape: "triangle", name: "oranje driehoek" },
  { letter: "D", color: "#0E8FA8", deep: "#065565", shape: "square", name: "blauwgroen vierkant" },
] as const;
