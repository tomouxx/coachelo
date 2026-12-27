// Titre et chapeau d'un écran de réglages.

export default function ScreenHeader({ title, intro }: { title: string; intro: string }) {
  return (
    <header className="mb-8">
      <h1 className="type-h2 text-ink">{title}</h1>
      <p className="mt-2 text-taupe">{intro}</p>
    </header>
  );
}
