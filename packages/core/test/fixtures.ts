import { BusinessProfile } from "../src/index.ts";

export const carpenter = BusinessProfile.parse({
  name: "Sharma Furniture",
  ownerName: "Ramesh",
  trade: "Carpenter",
  area: "Pune",
  country: "IN",
  timezone: "Asia/Kolkata",
  currency: "INR",
  services: [
    { name: "Home visit", price: 300, priceNote: "per visit" },
    { name: "Wardrobe repair", price: null, priceNote: "" },
  ],
  hours: "Mon to Sat, 9 AM to 7 PM",
  questions: ["What needs doing?", "Where are you?"],
  notes: ["Free delivery within Pune"],
  languages: ["en", "hi", "es"],
  ownerLanguage: "hi",
});
