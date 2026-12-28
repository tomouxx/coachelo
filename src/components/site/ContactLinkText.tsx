import type { ContactLink } from "./contact-links";

// Une coordonnée de contactLinks : un lien quand elle en a un (Instagram
// s'ouvre dans un nouvel onglet), sinon son texte.

export function ContactLinkText({
  link,
  linkClassName,
  textClassName,
}: {
  link: ContactLink;
  linkClassName?: string;
  textClassName?: string;
}) {
  if (!link.href) return <span className={textClassName}>{link.label}</span>;
  const external = link.kind === "instagram" ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return (
    <a href={link.href} className={linkClassName} {...external}>
      {link.label}
    </a>
  );
}
