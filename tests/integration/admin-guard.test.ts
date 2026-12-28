// Garde du back-office (specs/07 §8) : parcourt toutes les routes sous
// src/app/api/admin, y compris celles ajoutées après ce test.
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { beforeEach, describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import type { NextRequest } from "next/server";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, ctx, jsonRequest, readJson } from "../helpers/http";

const ROOT = resolve(__dirname, "../..");
const API_ADMIN = join(ROOT, "src/app/api/admin");
const ADMIN_PAGES = join(ROOT, "src/app/admin");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const SITE = process.env.SITE_URL!;

type RouteHandler = (req: NextRequest, c: ReturnType<typeof ctx>) => Promise<Response>;

function walk(dir: string, name: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return walk(path, name);
    return entry.name === name ? [path] : [];
  });
}

interface Route {
  file: string;
  url: string;
  params: Record<string, string>;
  handlers: [string, RouteHandler][];
}

async function loadRoutes(): Promise<Route[]> {
  const routes: Route[] = [];
  for (const file of walk(API_ADMIN, "route.ts").sort()) {
    const segments = relative(join(ROOT, "src/app"), file).split(sep).slice(0, -1);
    const params: Record<string, string> = {};
    const url = segments
      .filter((s) => !/^\(.*\)$/.test(s))
      .map((s) => {
        const match = /^\[(?:\.\.\.)?(.+)\]$/.exec(s);
        if (!match) return s;
        params[match[1]] = "inconnu";
        return "inconnu";
      })
      .join("/");
    const mod = (await import(pathToFileURL(file).href)) as Record<string, unknown>;
    const handlers = METHODS.filter((m) => typeof mod[m] === "function").map(
      (m) => [m, mod[m] as RouteHandler] as [string, RouteHandler],
    );
    routes.push({ file: relative(ROOT, file), url: `/${url}`, params, handlers });
  }
  return routes;
}

describe("garde du back-office", () => {
  beforeEach(resetDb);

  it("trouve les routes d'administration", async () => {
    const files = (await loadRoutes()).map((r) => r.file.split(sep).join("/"));
    assert.ok(files.includes("src/app/api/admin/users/route.ts"));
    assert.ok(files.includes("src/app/api/admin/users/[id]/route.ts"));
    assert.ok(files.includes("src/app/api/admin/account/password/route.ts"));
    for (const route of await loadRoutes()) {
      assert.ok(route.handlers.length > 0, `${route.file} n'exporte aucune méthode`);
    }
  });

  it("toute méthode sans cookie répond 401 Unauthorized", async () => {
    for (const route of await loadRoutes()) {
      for (const [method, handler] of route.handlers) {
        const body = method === "GET" ? undefined : {};
        const req = jsonRequest(method, route.url, body, { origin: SITE });
        const res = await handler(req, ctx(route.params));
        assert.equal(res.status, 401, `${method} ${route.file}`);
        assert.equal((await readJson(res)).code, "Unauthorized", `${method} ${route.file}`);
      }
    }
  });

  it("toute écriture d'une origine étrangère répond 403, base inchangée", async () => {
    for (const route of await loadRoutes()) {
      for (const [method, handler] of route.handlers) {
        if (method === "GET") continue;
        const req = await adminRequest(method, route.url, {}, { origin: "https://ailleurs.example" });
        const before = await prisma.user.findMany({ orderBy: { id: "asc" } });
        const res = await handler(req, ctx(route.params));
        assert.equal(res.status, 403, `${method} ${route.file}`);
        assert.equal((await readJson(res)).code, "ForbiddenOrigin", `${method} ${route.file}`);
        assert.deepEqual(await prisma.user.findMany({ orderBy: { id: "asc" } }), before);
      }
    }
  });

  it("aucun middleware.ts ni proxy.ts", () => {
    for (const dir of [ROOT, join(ROOT, "src")]) {
      for (const name of ["middleware", "proxy"]) {
        for (const ext of [".ts", ".js", ".mjs", ".tsx"]) {
          assert.ok(!existsSync(join(dir, name + ext)), `${relative(ROOT, join(dir, name + ext))}`);
        }
      }
    }
  });

  it("toute page du back-office passe par (protected) ou login", () => {
    for (const page of walk(ADMIN_PAGES, "page.tsx")) {
      const first = relative(ADMIN_PAGES, page).split(sep)[0];
      assert.ok(first === "(protected)" || first === "login", relative(ROOT, page));
    }
    const layout = readFileSync(join(ADMIN_PAGES, "(protected)/layout.tsx"), "utf8");
    assert.match(layout, /requireAdminPage\(/);
  });
});
