import { wholeWords, type Country, type LanguageCode } from "@pickup/core";

type InEachLanguage = Record<LanguageCode, string>;

export interface Trade {
  pattern: RegExp;
  /** The person's trade. */
  trade: InEachLanguage;
  /** The kind of business, used when no name was given. */
  business: InEachLanguage;
  /** The first thing worth asking a caller of this trade. */
  question: InEachLanguage;
}

export const TRADES: Trade[] = [
  {
    pattern: wholeWords("carpent(?:er|ry)|furniture|woodwork(?:er|ing)?|cabinets?|कारपेंटर|बढ़ई|फर्नीचर|फ़र्नीचर|carpinter[oía]+|muebles|barhai"),
    trade: { en: "Carpenter", hi: "कारपेंटर", es: "Carpintero" },
    business: { en: "Carpentry", hi: "फ़र्नीचर", es: "Carpintería" },
    question: { en: "What needs building or fixing?", hi: "क्या बनवाना या ठीक करवाना है?", es: "¿Qué hay que hacer o arreglar?" },
  },
  {
    pattern: wholeWords("plumb(?:er|ing)|प्लंबर|नल|plomer[oía]+|fontaner[oía]+"),
    trade: { en: "Plumber", hi: "प्लंबर", es: "Plomero" },
    business: { en: "Plumbing", hi: "प्लंबिंग", es: "Plomería" },
    question: { en: "What's the problem, and is water leaking now?", hi: "क्या दिक्कत है, और क्या अभी पानी रिस रहा है?", es: "¿Cuál es el problema, y está goteando agua ahora?" },
  },
  {
    pattern: wholeWords("electric(?:ian|al)|wiring|इलेक्ट्रीशियन|बिजली|electricista"),
    trade: { en: "Electrician", hi: "इलेक्ट्रीशियन", es: "Electricista" },
    business: { en: "Electrical", hi: "इलेक्ट्रिकल", es: "Electricidad" },
    question: { en: "What's the electrical problem?", hi: "बिजली की क्या दिक्कत है?", es: "¿Cuál es el problema eléctrico?" },
  },
  {
    pattern: wholeWords("salon|hair ?dress(?:er|ing)|barber(?:shop)?|beautician|parlou?r|सैलून|पार्लर|नाई|peluquer[oía]+|barber[oía]+|salón de belleza"),
    trade: { en: "Salon", hi: "सैलून", es: "Peluquería" },
    business: { en: "Salon", hi: "सैलून", es: "Peluquería" },
    question: { en: "Which service would you like?", hi: "कौन सी सर्विस चाहिए?", es: "¿Qué servicio le gustaría?" },
  },
  {
    pattern: wholeWords("clinic|dentist|dental|doctor|physio(?:therapist)?|क्लिनिक|डॉक्टर|डेंटिस्ट|clínica|dentista|consultorio"),
    trade: { en: "Clinic", hi: "क्लिनिक", es: "Clínica" },
    business: { en: "Clinic", hi: "क्लिनिक", es: "Clínica" },
    question: { en: "What would you like to be seen for?", hi: "किस तकलीफ़ के लिए दिखाना है?", es: "¿Cuál es el motivo de la consulta?" },
  },
  {
    pattern: wholeWords("mechanic|garage|car repair|auto repair|bike repair|मैकेनिक|गैराज|mecánico|taller"),
    trade: { en: "Mechanic", hi: "मैकेनिक", es: "Mecánico" },
    business: { en: "Garage", hi: "गैराज", es: "Taller" },
    question: { en: "Which vehicle is it, and what's wrong?", hi: "कौन सी गाड़ी है, और क्या दिक्कत है?", es: "¿Qué vehículo es y qué le pasa?" },
  },
  {
    pattern: wholeWords("(?:ac|a/c|air ?con(?:ditioning|ditioner)?|fridge|appliance|phone|mobile|laptop) repair|hvac|एसी|मोबाइल रिपेयर|aire acondicionado|reparación"),
    trade: { en: "Repair technician", hi: "रिपेयर टेक्नीशियन", es: "Técnico de reparación" },
    business: { en: "Repairs", hi: "रिपेयर", es: "Reparaciones" },
    question: { en: "What needs repairing, and what's it doing?", hi: "क्या ठीक करवाना है, और क्या दिक्कत है?", es: "¿Qué hay que reparar y qué le pasa?" },
  },
  {
    pattern: wholeWords("clean(?:er|ers|ing)|maid|housekeep(?:er|ing)|सफाई|सफ़ाई|limpieza"),
    trade: { en: "Cleaner", hi: "सफ़ाई सर्विस", es: "Servicio de limpieza" },
    business: { en: "Cleaning", hi: "सफ़ाई सर्विस", es: "Limpieza" },
    question: { en: "What needs cleaning, and how big is it?", hi: "क्या साफ़ करवाना है, और जगह कितनी बड़ी है?", es: "¿Qué hay que limpiar y qué tamaño tiene?" },
  },
  {
    pattern: wholeWords("paint(?:er|ing)|पेंटर|पुताई|pintor[ae]?s?|pintura"),
    trade: { en: "Painter", hi: "पेंटर", es: "Pintor" },
    business: { en: "Painting", hi: "पेंटिंग", es: "Pintura" },
    question: { en: "What would you like painted?", hi: "क्या पेंट करवाना है?", es: "¿Qué quiere pintar?" },
  },
  {
    pattern: wholeWords("tutor|tuition|teacher|coaching|ट्यूशन|कोचिंग|टीचर|profesora?|clases"),
    trade: { en: "Tutor", hi: "ट्यूशन टीचर", es: "Profesor particular" },
    business: { en: "Tutoring", hi: "ट्यूशन", es: "Clases" },
    question: { en: "Which subject, and for what age?", hi: "कौन सा विषय, और किस कक्षा के लिए?", es: "¿Qué materia y de qué edad?" },
  },
];

export const GENERIC_TRADE: Trade = {
  pattern: /$^/,
  trade: { en: "Local service", hi: "लोकल सर्विस", es: "Servicio local" },
  business: { en: "Services", hi: "सर्विस", es: "Servicios" },
  question: { en: "What do you need done?", hi: "क्या काम करवाना है?", es: "¿Qué trabajo necesita?" },
};

export interface Place {
  pattern: RegExp;
  name: string;
  /** Null for towns we only know in Latin letters. */
  hindiName: string | null;
  country: Country;
  timezone: string;
}

const place = (words: string, name: string, country: Country, timezone: string): Place => ({
  pattern: wholeWords(words),
  name,
  hindiName: words.split("|").find((word) => /\p{Script=Devanagari}/u.test(word)) ?? null,
  country,
  timezone,
});

const INDIA = "Asia/Kolkata";

export const PLACES: Place[] = [
  place("pune|पुणे", "Pune", "IN", INDIA),
  place("mumbai|मुंबई", "Mumbai", "IN", INDIA),
  place("new delhi|delhi|दिल्ली", "Delhi", "IN", INDIA),
  place("bangalore|bengaluru|बेंगलुरु|बैंगलोर", "Bengaluru", "IN", INDIA),
  place("hyderabad|हैदराबाद", "Hyderabad", "IN", INDIA),
  place("chennai|चेन्नई", "Chennai", "IN", INDIA),
  place("kolkata|कोलकाता", "Kolkata", "IN", INDIA),
  place("jaipur|जयपुर", "Jaipur", "IN", INDIA),
  place("lucknow|लखनऊ", "Lucknow", "IN", INDIA),
  place("ahmedabad|अहमदाबाद", "Ahmedabad", "IN", INDIA),
  place("austin", "Austin", "US", "America/Chicago"),
  place("houston", "Houston", "US", "America/Chicago"),
  place("dallas", "Dallas", "US", "America/Chicago"),
  place("san antonio", "San Antonio", "US", "America/Chicago"),
  place("chicago", "Chicago", "US", "America/Chicago"),
  place("new york|brooklyn|queens", "New York", "US", "America/New_York"),
  place("miami", "Miami", "US", "America/New_York"),
  place("boston", "Boston", "US", "America/New_York"),
  place("los angeles", "Los Angeles", "US", "America/Los_Angeles"),
  place("san francisco", "San Francisco", "US", "America/Los_Angeles"),
  place("san diego", "San Diego", "US", "America/Los_Angeles"),
  place("seattle", "Seattle", "US", "America/Los_Angeles"),
  place("phoenix", "Phoenix", "US", "America/Phoenix"),
  place("denver", "Denver", "US", "America/Denver"),
  place("london", "London", "GB", "Europe/London"),
  place("manchester", "Manchester", "GB", "Europe/London"),
  place("mexico city|ciudad de méxico|cdmx", "Ciudad de México", "MX", "America/Mexico_City"),
  place("guadalajara", "Guadalajara", "MX", "America/Mexico_City"),
  place("madrid", "Madrid", "ES", "Europe/Madrid"),
  place("barcelona", "Barcelona", "ES", "Europe/Madrid"),
];

export const COUNTRY_DEFAULTS: Record<Country, { timezone: string; currency: string; languages: LanguageCode[] }> = {
  IN: { timezone: INDIA, currency: "INR", languages: ["hi", "en"] },
  US: { timezone: "America/New_York", currency: "USD", languages: ["en", "es"] },
  GB: { timezone: "Europe/London", currency: "GBP", languages: ["en"] },
  MX: { timezone: "America/Mexico_City", currency: "MXN", languages: ["es", "en"] },
  ES: { timezone: "Europe/Madrid", currency: "EUR", languages: ["es", "en"] },
  OTHER: { timezone: "UTC", currency: "USD", languages: ["en"] },
};

export interface DraftLines {
  owner: string;
  unnamedService: string;
  noServiceName: string;
  closed: string;
  questions: [where: string, when: string];
  noName: string;
  noOwner: string;
  noArea: string;
  noHours: string;
  noPrice: string;
  noTrade: string;
  languages: string;
}

export const DRAFT_LINES: Record<LanguageCode, DraftLines> = {
  en: {
    owner: "the office",
    unnamedService: "Service",
    noServiceName: "You gave a price but not what it's for. Name that service.",
    closed: "Closed on Sundays",
    questions: ["Where is it?", "How soon do you need it?"],
    noName: "You didn't mention a business name, so we made one up. Change it to yours.",
    noOwner: "We don't know your name yet, so the line says \"the office\" will call back.",
    noArea: "We couldn't tell where you work. Add your area and check the country.",
    noHours: "Add your opening hours so the line can tell callers.",
    noPrice: "You didn't give any prices, so the line tells callers you'll confirm them.",
    noTrade: "We weren't sure what kind of work you do. Check the trade.",
    languages: "We picked the languages your line answers in. Add or remove any.",
  },
  hi: {
    owner: "ऑफ़िस",
    unnamedService: "सर्विस",
    noServiceName: "आपने दाम बताया, पर यह नहीं कि किस काम का है। उस सर्विस का नाम लिखिए।",
    closed: "रविवार को बंद",
    questions: ["काम किस जगह पर है?", "काम कब तक चाहिए?"],
    noName: "आपने बिज़नेस का नाम नहीं बताया, इसलिए एक नाम रख दिया है। इसे बदल लीजिए।",
    noOwner: "आपका नाम पता नहीं है, इसलिए लाइन कहेगी कि कॉल \"ऑफ़िस\" से आएगी।",
    noArea: "आपका इलाका समझ नहीं आया। इलाका लिखिए और देश देख लीजिए।",
    noHours: "काम का समय लिखिए, ताकि लाइन कॉल करने वालों को बता सके।",
    noPrice: "आपने कोई दाम नहीं बताया, इसलिए लाइन कहेगी कि दाम आप बताएँगे।",
    noTrade: "काम का प्रकार पक्का समझ नहीं आया। इसे देख लीजिए।",
    languages: "लाइन की भाषाएँ हमने चुनी हैं। चाहें तो बदल लीजिए।",
  },
  es: {
    owner: "la oficina",
    unnamedService: "Servicio",
    noServiceName: "Dio un precio, pero no dijo de qué es. Póngale nombre a ese servicio.",
    closed: "Cerrado los domingos",
    questions: ["¿Dónde es?", "¿Para cuándo lo necesita?"],
    noName: "No mencionó el nombre del negocio, así que pusimos uno. Cámbielo por el suyo.",
    noOwner: "Aún no sabemos su nombre, así que la línea dice que llamará \"la oficina\".",
    noArea: "No supimos dónde trabaja. Agregue su zona y revise el país.",
    noHours: "Agregue su horario para que la línea lo diga.",
    noPrice: "No dio precios, así que la línea dirá que usted los confirma.",
    noTrade: "No estamos seguros de su oficio. Revíselo.",
    languages: "Elegimos los idiomas de su línea. Agregue o quite los que quiera.",
  },
};
