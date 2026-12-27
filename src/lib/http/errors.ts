// Table des erreurs : specs/07 §5.3. Le code d'une erreur est le nom de sa classe.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = code;
  }
}

export class Unauthorized extends ApiError {
  constructor() {
    super(401, "Unauthorized", "Session expirée. Reconnecte-toi.");
  }
}

export class ForbiddenOrigin extends ApiError {
  constructor() {
    super(403, "ForbiddenOrigin", "Requête refusée.");
  }
}

export class ValidationFailed extends ApiError {
  constructor(fields?: Record<string, string>, message = "Certains champs sont invalides.") {
    super(400, "ValidationFailed", message, fields);
  }
}

export class RateLimited extends ApiError {
  constructor(retryAfterSeconds: number) {
    const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
    const minutes = Math.max(1, Math.ceil(seconds / 60));
    super(
      429,
      "RateLimited",
      `Trop de demandes. Réessaie dans ${minutes} minute${minutes > 1 ? "s" : ""}.`,
      undefined,
      { "Retry-After": String(seconds) },
    );
  }
}

export class NotFound extends ApiError {
  constructor() {
    super(404, "NotFound", "Élément introuvable.");
  }
}

export class InvalidCredentials extends ApiError {
  constructor() {
    super(401, "InvalidCredentials", "E-mail ou mot de passe incorrect.");
  }
}

export class AccountLocked extends ApiError {
  constructor() {
    super(429, "AccountLocked", "Trop de tentatives. Réessaie dans 15 minutes.");
  }
}

export class WeakPassword extends ApiError {
  constructor(
    fields?: Record<string, string>,
    message = "Le mot de passe doit compter 12 caractères au moins.",
  ) {
    super(400, "WeakPassword", message, fields);
  }
}

export class LastAccount extends ApiError {
  constructor() {
    super(409, "LastAccount", "Ce compte ne peut pas être supprimé.");
  }
}

export class UnknownSetting extends ApiError {
  constructor(key: string) {
    super(400, "UnknownSetting", `Réglage inconnu : ${key}.`);
  }
}

export class InvalidSettingValue extends ApiError {
  constructor(label: string, fields?: Record<string, string>) {
    super(400, "InvalidSettingValue", `Valeur invalide pour ${label}.`, fields);
  }
}

export class SlotTaken extends ApiError {
  constructor() {
    super(409, "SlotTaken", "Ce créneau vient d'être pris. Choisis-en un autre.");
  }
}

export class SlotUnavailable extends ApiError {
  constructor() {
    super(409, "SlotUnavailable", "Ce créneau n'est pas disponible.");
  }
}

export class FormulaNotBookable extends ApiError {
  constructor() {
    super(400, "FormulaNotBookable", "Cette formule ne se réserve pas en ligne.");
  }
}

export class FormulaNotFound extends ApiError {
  constructor() {
    super(404, "FormulaNotFound", "Cette formule n'existe plus.");
  }
}

export class BookingKindMismatch extends ApiError {
  constructor(mode: "SLOT" | "REQUEST") {
    const how = mode === "SLOT" ? "sur un créneau" : "sur demande";
    super(422, "BookingKindMismatch", `Cette formule se réserve ${how}.`);
  }
}

export class BookingNotFound extends ApiError {
  constructor() {
    super(404, "BookingNotFound", "Réservation introuvable.");
  }
}

export class PriceInvalid extends ApiError {
  constructor(fields?: Record<string, string>) {
    super(400, "PriceInvalid", "Certains prix sont invalides.", fields);
  }
}

export class StaleData extends ApiError {
  constructor() {
    super(409, "StaleData", "Ces tarifs ont été modifiés ailleurs. Recharge la page.");
  }
}

export class CatalogItemInUse extends ApiError {
  constructor() {
    super(
      409,
      "CatalogItemInUse",
      "Des réservations utilisent cet élément. Masque-le plutôt que de le supprimer.",
    );
  }
}

export class UnsupportedMedia extends ApiError {
  constructor() {
    super(415, "UnsupportedMedia", "Format non pris en charge. Utilise une image JPG, PNG ou WebP.");
  }
}

export class MediaTooLarge extends ApiError {
  constructor() {
    super(413, "MediaTooLarge", "Image trop lourde (4 Mo au plus).");
  }
}

export class MediaInUse extends ApiError {
  constructor(places: string[]) {
    super(409, "MediaInUse", `Cette image est encore utilisée : ${places.join(", ")}.`);
  }
}

export class Internal extends ApiError {
  constructor() {
    super(500, "Internal", "Une erreur est survenue.");
  }
}
