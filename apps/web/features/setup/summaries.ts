import { formatPrice, LANGUAGES, type BusinessProfile } from "@pickup/core";

const filled = (values: string[]) => values.filter((value) => value.trim());

export function basicsSummary({ name, ownerName, trade, area }: BusinessProfile): string {
  return filled([name, ownerName, trade, area]).join(", ");
}

export function servicesSummary({ services, currency }: BusinessProfile): string {
  return services
    .filter((service) => service.name.trim())
    .map(({ name, price }) => (price === null ? `${name} (you confirm the price)` : `${name} ${formatPrice(price, currency)}`))
    .join(", ");
}

export function listSummary(values: string[]): string {
  return filled(values).join(" ");
}

export function languagesSummary({ languages, ownerLanguage }: BusinessProfile): string {
  const answers = languages.map((code) => LANGUAGES[code].label).join(", ");
  return `Answers in ${answers}. Messages in ${LANGUAGES[ownerLanguage].label}.`;
}
