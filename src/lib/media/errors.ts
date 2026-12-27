// Erreurs des médias (specs/07 §5.3). Classes autonomes, à rattacher à
// ApiError de src/lib/http/errors.ts lors de l'intégration.

export class UnsupportedMedia extends Error {
  readonly status = 415;
  readonly code = "UnsupportedMedia";
  constructor() {
    super("Format non pris en charge. Utilise une image JPG, PNG ou WebP.");
    this.name = "UnsupportedMedia";
  }
}

export class MediaTooLarge extends Error {
  readonly status = 413;
  readonly code = "MediaTooLarge";
  constructor() {
    super("Image trop lourde (4 Mo au plus).");
    this.name = "MediaTooLarge";
  }
}

export class MediaInUse extends Error {
  readonly status = 409;
  readonly code = "MediaInUse";
  constructor(readonly places: string[]) {
    super(`Cette image est encore utilisée : ${places.join(", ")}.`);
    this.name = "MediaInUse";
  }
}
