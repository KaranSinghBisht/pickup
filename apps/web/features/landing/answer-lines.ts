/** What Rosa hears for each of Dana's answers. The product writes these in callback-lines.ts, and a test keeps the two the same. */
export const ANSWER_LINES = {
  accept: {
    button: "Take the job",
    spanish: "Dana puede hacer el trabajo y piensa ir el sábado a las 9:00 a.m. ¿Le parece bien?",
    english: "Dana can take the job and plans to come on Saturday at 9:00 AM. Does that work for you?",
  },
  call_back: {
    button: "I’ll call them back",
    spanish: "Dana le llamará el sábado a las 9:00 a.m. ¿Le parece bien?",
    english: "Dana will phone you on Saturday at 9:00 AM. Does that work for you?",
  },
  decline: {
    button: "Turn it down",
    spanish: "Lo siento, Dana no puede hacer este trabajo. Gracias por llamar. ¿Quiere dejar algún mensaje?",
    english: "I’m sorry, Dana can’t take this one on. Thank you for calling. Is there anything you’d like me to pass on?",
  },
} as const;
