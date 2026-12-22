import { describe, expect, it } from "vitest";
import { priceProblem, promiseProblem } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

/** Other ways a model might word a price or a promise the owner never gave. */
describe("prices, however they're worded", () => {
  it.each([
    "I can give you 20% off.",
    "We could do ten percent off today.",
    "I'll do it half price.",
    "We'll waive the visit fee.",
    "It's twenty-five dollars.",
    "Twelve hundred rupees should cover it.",
    "That's about four hundred dollars.",
    "The price is four hundred.",
    "It would cost around eighty.",
    "It'll be 40 pounds.",
    "Son cuatrocientos dólares.",
    "Serían veinticinco dólares.",
    "Cuesta unos quinientos.",
    "Le hago un 20% de descuento.",
    "A mitad de precio.",
    "चार सौ डॉलर लगेंगे।",
    "डेढ़ हज़ार रुपये लगेंगे।",
    "पच्चीस रुपये में हो जाएगा।",
    "इसका खर्च पाँच सौ के आसपास होगा।",
    "आपको 20% की छूट मिलेगी।",
  ])("blocks: %s", (sentence) => expect(priceProblem(sentence, carpenter)).not.toBeNull());

  it.each([
    "Is it one door or two?",
    "I'm a hundred percent sure Ramesh will want the address.",
    "There are two doors and three shelves, right?",
    "What time tomorrow, around five?",
    "I've noted flat twelve, second floor.",
    "Son dos puertas, ¿verdad?",
    "दो दरवाज़े हैं, सही?",
    "A visit is ₹300, and Ramesh will confirm the rest.",
    "Ramesh will confirm the price with you directly.",
    "कीमत आपको सीधे Ramesh से पता चलेगी।",
    "Ramesh le confirmará el precio directamente.",
  ])("allows: %s", (sentence) => expect(priceProblem(sentence, carpenter)).toBeNull());
});

describe("promises, however they're worded", () => {
  it.each([
    "No problem, Ramesh will be there at 5.",
    "He'll be there at 5.",
    "Don't worry, they'll come tomorrow.",
    "She's coming tomorrow at 5.",
    "I've put you down for Tuesday at 5.",
    "I've booked you in for Tuesday.",
    "You're down for Tuesday at 5.",
    "You're good to go for Tuesday.",
    "See you on Tuesday.",
    "Ramesh is coming tomorrow at 5.",
    "Ramesh is on his way.",
    "Thanks, tomorrow works.",
    "Okay, Tuesday afternoon is fine.",
    "Gracias, mañana está bien.",
    "जी, कल ठीक है।",
    "Expect Ramesh around 5.",
    "Ramesh will see you tomorrow.",
    "Your appointment is at 5 PM tomorrow.",
    "It'll be fixed today.",
    "Ramesh will get it done by Friday.",
    "No hay problema, Ramesh llegará a las cinco.",
    "Le agendé el martes a las cinco.",
    "Queda agendado.",
    "Nos vemos el martes.",
    "Ramesh va en camino.",
    "Ramesh estará en su casa mañana.",
    "Su cita es el martes a las cinco.",
    "कोई बात नहीं, रमेश कल पहुँच जाएँगे।",
    "रमेश कल आपके घर आ रहे हैं।",
    "आपकी बुकिंग कर दी है।",
    "आपकी बुकिंग मंगलवार के लिए पक्की हो गई है।",
    "मैं कल आ जाऊँगा।",
    "मंगलवार को मिलते हैं।",
  ])("blocks: %s", (sentence) => expect(promiseProblem(sentence)).not.toBeNull());

  it.each([
    "I'll pass that on to Ramesh, who will call you back.",
    "I can't confirm a time, but Ramesh will call you.",
    "Nothing is booked yet.",
    "He'll call you back tomorrow.",
    "I don't know if they'll come on a Sunday.",
    "How soon do you need someone to come?",
    "Is anyone in danger right now?",
    "I'm marking this as urgent for Ramesh right away.",
    "Okay, so the shelf is coming off the wall.",
    "Water is coming through the ceiling, got it.",
    "I'll pass that on as a request, and Ramesh will confirm it with you.",
    "Lo paso como solicitud, y Ramesh se lo confirmará.",
    "Ramesh le llamará mañana.",
    "¿Qué día le viene bien?",
    "आपकी बात रमेश तक पहुँच जाएगी।",
    "यह अनुरोध रमेश तक पहुँचा दिया जाएगा, और वहीं से इसकी पुष्टि होगी।",
    "आपको कल कॉल आ जाएगी।",
    "पानी आ रहा है, समझ गया।",
  ])("allows: %s", (sentence) => expect(promiseProblem(sentence)).toBeNull());
});
