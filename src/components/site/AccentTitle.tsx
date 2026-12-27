// Titre à mot d'accent : les deux réglages joints par une espace, l'accent en
// `<em>` (specs/06 §11). Sans accent, le titre seul.

export function AccentTitle({ title, accent }: { title: string; accent: string }) {
  const word = accent.trim();
  if (!word) return <>{title}</>;
  return (
    <>
      {title} <em>{word}</em>
    </>
  );
}
