import { Check } from "lucide-react";

// Conditions avant réservation, communes à /offres et au détail d'une famille
// (specs/06 §6.1 bloc 5, §6.2 bloc 5 ; US-46).

export interface ConditionsProps {
  title: string;
  items: string[];
}

export function Conditions({ title, items }: ConditionsProps) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="conditions-titre" className="bg-nude py-20 sm:py-24">
      <div className="container-site">
        <h2 id="conditions-titre" className="type-h2 text-center">
          {title}
        </h2>
        <ul className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <li key={item} className="flex gap-3 rounded-card bg-ivory p-6 shadow-card">
              <Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-terracotta-deep" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
