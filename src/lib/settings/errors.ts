// Erreurs des réglages (specs/07 §5.3). Classes autonomes, à rattacher à
// ApiError de src/lib/http/errors.ts lors de l'intégration.

export class UnknownSetting extends Error {
  readonly status = 400;
  readonly code = "UnknownSetting";
  constructor(readonly key: string) {
    super(`Réglage inconnu : ${key}.`);
    this.name = "UnknownSetting";
  }
}

export class InvalidSettingValue extends Error {
  readonly status = 400;
  readonly code = "InvalidSettingValue";
  constructor(readonly label: string) {
    super(`Valeur invalide pour ${label}.`);
    this.name = "InvalidSettingValue";
  }
}
