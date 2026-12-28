// Contrôles avant mise en ligne : specs/09 T8.6, guide deploy/README.md.
// Lit seulement l'environnement du processus. Variables dans un fichier :
//   node --env-file=.env scripts/predeploy-check.mjs
// Une ligne par contrôle, code 1 au premier manque.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const MIN_NODE = [20, 9, 0];
export const MIN_SECRET = 32;
const BASE_VARS = ["DATABASE_URL", "SESSION_SECRET", "SITE_URL", "ADMIN_EMAILS", "UPLOAD_DIR"];
const SMTP_VARS = ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"];

const filled = (env, name) => typeof env[name] === "string" && env[name].trim() !== "";

/** Variables obligatoires absentes ou vides. SMTP sauf si MAIL_TRANSPORT vaut fake. */
export function missingVars(env) {
  const names = env.MAIL_TRANSPORT === "fake" ? BASE_VARS : [...BASE_VARS, ...SMTP_VARS];
  return names.filter((name) => !filled(env, name));
}

export function nodeIsRecent(version) {
  const parts = version.replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < MIN_NODE.length; i += 1) {
    if ((parts[i] ?? 0) !== MIN_NODE[i]) return (parts[i] ?? 0) > MIN_NODE[i];
  }
  return true;
}

/** Message d'erreur sans identifiants : retire tout « utilisateur:mot-de-passe@ ». */
function neutral(err) {
  const text = err instanceof Error ? err.message : String(err);
  const useful = text
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && !/^(Invalid `|-->|\||\d+ \||Validation Error Count)/.test(l));
  return (useful ?? "erreur inconnue").replace(/\/\/[^@\s/]*@/g, "//***@");
}

async function checkDatabase() {
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    await prisma.$queryRaw`SELECT 1`;
  } finally {
    await prisma.$disconnect();
  }
}

function checkUploadDir(dir) {
  const target = resolve(dir);
  mkdirSync(target, { recursive: true });
  const probe = join(target, `.predeploy-${process.pid}`);
  writeFileSync(probe, "ok");
  rmSync(probe);
  return target;
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @param {(line: string) => void} [log]
 */
export async function main(env = process.env, log = console.log) {
  const ok = (label) => log(`ok      ${label}`);
  const fail = (label) => {
    log(`MANQUE  ${label}`);
    return 1;
  };

  if (!nodeIsRecent(process.version)) {
    return fail(`Node ${process.version}, il faut ${MIN_NODE.join(".")} ou plus récent`);
  }
  ok(`Node ${process.version}`);

  const missing = missingVars(env);
  if (missing.length > 0) return fail(`variables absentes ou vides : ${missing.join(", ")}`);
  ok("variables obligatoires présentes");

  if (env.SESSION_SECRET.length < MIN_SECRET) {
    return fail(`SESSION_SECRET trop court (${env.SESSION_SECRET.length} caractères, ${MIN_SECRET} au moins)`);
  }
  ok(`SESSION_SECRET de ${env.SESSION_SECRET.length} caractères`);

  try {
    await checkDatabase();
  } catch (err) {
    return fail(`connexion à la base impossible : ${neutral(err)}`);
  }
  ok("connexion à la base");

  try {
    ok(`écriture dans UPLOAD_DIR (${checkUploadDir(env.UPLOAD_DIR)})`);
  } catch (err) {
    return fail(`écriture impossible dans UPLOAD_DIR : ${neutral(err)}`);
  }

  log("Tous les contrôles sont passés.");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().then((code) => {
    process.exitCode = code;
  });
}
