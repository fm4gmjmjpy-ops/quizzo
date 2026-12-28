/**
 * Huisstijl van de applicatie. Pas hier naam, slogan en kleuren aan.
 * Wil je een eigen logo-afbeelding? Zet het bestand in /public (bijv. /public/logo.svg)
 * en vul logoUrl in. Per quiz kun je bovendien een eigen logo uploaden in de quizinstellingen.
 */
export const brand = {
  name: "QUIZZO",
  tagline: "De pubquiz die voelt als een tv-show",
  logoUrl: "" as string,
  colors: {
    ink: "#090B24",
    plum: "#21134D",
    volt: "#7847FF",
    cyan: "#20DBFF",
    pink: "#FF4081",
    gold: "#FFD344",
    good: "#2EE59D",
    bad: "#FF4D5E",
  },
};

/** Kleuren en vormen van de antwoordopties A-D (kleur + vorm + letter = kleurenblindvriendelijk) */
export const ANSWER_STYLES = [
  { letter: "A", color: "#FF4081", deep: "#B3124F", shape: "spark", name: "roze ster" },
  { letter: "B", color: "#3F7BFF", deep: "#1C3FB0", shape: "circle", name: "blauwe cirkel" },
  { letter: "C", color: "#FFB020", deep: "#B86E00", shape: "triangle", name: "gele driehoek" },
  { letter: "D", color: "#12C9A4", deep: "#06806A", shape: "square", name: "groen vierkant" },
] as const;
