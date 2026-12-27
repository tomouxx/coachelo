import { z } from "zod";

export const SESSION_SECRET_MESSAGE =
  "SESSION_SECRET manquant ou trop court (32 caractères au moins)";

const optional = z.string().trim().min(1).optional();

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL manquant"),
  SESSION_SECRET: z.string({ error: SESSION_SECRET_MESSAGE }).min(32, SESSION_SECRET_MESSAGE),
  SITE_URL: z.url().default("http://localhost:3000").transform((u) => u.replace(/\/+$/, "")),
  ADMIN_EMAILS: z
    .string()
    .default("")
    .transform((v) =>
      v
        .split(",")
        .map((e) => e.trim())
        .filter(Boolean),
    ),
  MAIL_TRANSPORT: z.enum(["smtp", "fake"]).optional(),
  SMTP_HOST: optional,
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_SECURE: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  SMTP_USER: optional,
  SMTP_PASSWORD: optional,
  SMTP_FROM: optional,
  UPLOAD_DIR: z.string().default("./storage/uploads"),
  OUTBOX_DIR: z.string().default("./storage/outbox"),
  SEED_ADMIN_EMAIL: optional,
  SEED_ADMIN_NAME: optional,
  SEED_ADMIN_PASSWORD: optional,
  BREVO_API_KEY: optional,
  BREVO_LIST_ID: optional,
  PLAUSIBLE_DOMAIN: optional,
});

export type Env = Omit<z.output<typeof schema>, "MAIL_TRANSPORT"> & {
  MAIL_TRANSPORT: "smtp" | "fake";
};

/** Valide un jeu de variables. Une valeur vide compte comme absente. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, v]) => v !== undefined && v !== ""),
  );
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const issue = result.error.issues[0];
    if (issue.path[0] === "SESSION_SECRET") throw new Error(SESSION_SECRET_MESSAGE);
    throw new Error(`Variable d'environnement invalide : ${issue.path.join(".")} (${issue.message})`);
  }
  const data = result.data;
  const mail =
    data.MAIL_TRANSPORT ?? (data.NODE_ENV === "production" ? "smtp" : "fake");
  return { ...data, MAIL_TRANSPORT: mail };
}

let current: Env | undefined;

/** Variables du processus, validées au premier accès. */
export function getEnv(): Env {
  current ??= parseEnv(process.env);
  return current;
}
