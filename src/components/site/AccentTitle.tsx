// Titre en deux réglages joints par une espace (specs/06 §11). Avec `accent`,
// la fin du titre est en `<em>`, que les classes `accent-on-*` écrivent en
// italique de couleur : réservé au titre d'ouverture de l'accueil, pour que le
// procédé reste un geste et non un tic répété sur chaque page. Ailleurs, la fin
// du titre s'écrit comme le reste.

export function AccentTitle({ title, accent, emphasis = false }: { title: string; accent: string; emphasis?: boolean }) {
  const word = accent.trim();
  if (!word) return <>{title}</>;
  if (!emphasis) return <>{`${title} ${word}`}</>;
  return (
    <>
      {title} <em>{word}</em>
    </>
  );
}
