// Mots de passe du back-office : specs/07 §2.1.
import bcrypt from "bcryptjs";

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 200;
const COST = 12;

/** Hachage d'un secret aléatoire jeté, comparé quand l'e-mail est inconnu. */
export const DUMMY_HASH = "$2a$12$WHlF8oG5vMA7vU3XnEqwse6h8UmhcyzFSduGjTFq78l9jmkXeDJhq";

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function isAcceptablePassword(plain: string): boolean {
  return plain.length >= MIN_PASSWORD_LENGTH && plain.length <= MAX_PASSWORD_LENGTH;
}
