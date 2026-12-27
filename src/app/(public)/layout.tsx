export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#contenu" className="sr-only focus:not-sr-only">
        Aller au contenu
      </a>
      <main id="contenu">{children}</main>
    </>
  );
}
