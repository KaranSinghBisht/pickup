import type { LanguageCode } from "@pickup/core";

export interface ExampleLine {
  who: "pickup" | "rosa";
  lang: LanguageCode;
  text: string;
  /** What an English-speaking owner reads under it. */
  english?: string;
  /** Seconds into the recording. */
  from: number;
  to: number;
}

/** From a practice call where Claude answered typed lines, shortened, then read out by two AI voices. */
export const EXAMPLE_LINES: ExampleLine[] = [
  { who: "pickup", lang: "en", text: "Hi, you've reached Austin Plumbing. I'm Dana's AI assistant, and this call is transcribed.", from: 0.2, to: 5.73 },
  { who: "pickup", lang: "es", text: "También puede hablar en español.", english: "You can also speak in Spanish.", from: 5.88, to: 7.73 },
  { who: "rosa", lang: "es", text: "Hola, hay agua goteando debajo del fregadero. ¿Cuánto cobra por venir?", english: "Hello, there's water dripping under the sink. How much do you charge to come out?", from: 8.28, to: 12.29 },
  { who: "pickup", lang: "es", text: "La visita a domicilio cuesta $95. Dana le confirmará cualquier otro detalle del precio cuando devuelva la llamada. ¿En qué zona de Austin se encuentra?", english: "The home visit costs $95. Dana will confirm anything else about the price on the call back. Which part of Austin are you in?", from: 12.84, to: 21.76 },
  { who: "rosa", lang: "es", text: "Me llamo Rosa Medina, estoy en la calle 7 este.", english: "My name is Rosa Medina, I'm on East 7th Street.", from: 22.31, to: 25.27 },
  { who: "pickup", lang: "es", text: "Gracias, Rosa. Ya tengo su nombre y la zona. ¿Cuándo le gustaría que fuera la visita?", english: "Thank you, Rosa. I have your name and the area now. When would you like the visit?", from: 25.82, to: 30.45 },
  { who: "rosa", lang: "es", text: "Hoy después de las cuatro.", english: "Today after four.", from: 31, to: 32.53 },
  { who: "pickup", lang: "es", text: "Perfecto, anoto que le gustaría una visita hoy después de las cuatro. Dana se comunicará con usted para confirmarlo.", english: "Perfect, I'm noting that you'd like a visit today after four. Dana will be in touch to confirm it.", from: 33.08, to: 39.46 },
];

export const EXAMPLE_LENGTH = 39.8;

/** What Pickup knows, and the moment Rosa says it. */
export const EXAMPLE_FIELDS = [
  { label: "From", value: "Rosa Medina", at: 23.8 },
  { label: "About", value: "Water dripping under the sink", at: 11 },
  { label: "Where", value: "East 7th Street", at: 25.3 },
  { label: "Best time", value: "Today after 4", at: 32.6 },
];

export const EXAMPLE_MESSAGE = { text: "Water is dripping under her sink. She asked what a visit costs, and was told $95.", at: 38 };

/** The line being said, or the last one said in a pause between two. */
export function lineAt(seconds: number): number {
  const next = EXAMPLE_LINES.findIndex((line) => line.from > seconds);
  return next === -1 ? EXAMPLE_LINES.length - 1 : Math.max(0, next - 1);
}
