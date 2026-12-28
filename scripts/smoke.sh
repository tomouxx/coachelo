#!/usr/bin/env bash
# Fumée HTTP (specs/08 §6, specs/06 §10) sur un serveur lancé avec une base
# initialisée. Usage : npm run smoke [-- <base>], base par défaut
# http://localhost:3100. Une ligne « ok » ou « ÉCHEC » par contrôle, code 1
# au premier échec.
set -u

BASE="${1:-http://localhost:3100}"
BASE="${BASE%/}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

BODY="$WORK/body"
HEADERS="$WORK/headers"

fail() {
  echo "ÉCHEC  $1"
  exit 1
}

# fetch <chemin> [en-tête curl] : remplit BODY, HEADERS et STATUS.
fetch() {
  local path="$1"
  shift
  STATUS="$(curl -sS --max-time 180 -o "$BODY" -D "$HEADERS" -w '%{http_code}' "$@" "$BASE$path" 2>"$WORK/err")" ||
    fail "GET $path : $(cat "$WORK/err")"
}

location() {
  tr -d '\r' <"$HEADERS" | awk 'tolower($1) == "location:" { print $2 }' | tail -n 1
}

# expect <chemin> <statut> [en-tête curl]
expect() {
  local path="$1" want="$2"
  shift 2
  fetch "$path" "$@"
  [ "$STATUS" = "$want" ] || fail "GET $path : $STATUS au lieu de $want"
  echo "ok     GET $path $want"
}

# redirect <chemin> <statut> <destination> [en-tête curl]
redirect() {
  local path="$1" want="$2" target="$3"
  shift 3
  fetch "$path" "$@"
  [ "$#" -gt 0 ] && path="$path ($2)"
  local loc
  loc="$(location)"
  loc="${loc#"$BASE"}"
  [ "$STATUS" = "$want" ] || fail "GET $path : $STATUS au lieu de $want"
  case "$loc" in
    "$target" | "$target?"*) ;;
    *) fail "GET $path : redirige vers « $loc » au lieu de $target" ;;
  esac
  echo "ok     GET $path $want vers $target"
}

contains() {
  grep -qF -- "$2" "$BODY" || fail "GET $1 : « $2 » absent"
  echo "ok     GET $1 contient « $2 »"
}

lacks() {
  if grep -qiF -- "$2" "$BODY"; then fail "GET $1 : « $2 » présent"; fi
  echo "ok     GET $1 ne contient pas « $2 »"
}

expect / 200
contains / "Coach sportive"
lacks / "Personal Trainer"
lacks / "domicile"

for path in /offres /offres/sport /offres/nutrition /offres/hybride; do
  expect "$path" 200
done

for path in /offres/inconnue /blog; do
  expect "$path" 404
done

# Page 404 rendue par le serveur, lisible sans JavaScript (specs/06 §1,
# règle 1). `contains` lit la réponse du dernier `expect`.
expect /offres/a-la-carte 404
contains /offres/a-la-carte "Page introuvable</h1>"
expect /offres/inconnu 404
contains /offres/inconnu "Page introuvable</h1>"
contains /offres/inconnu "Retour à l&#x27;accueil"

expect /rien 404
contains /rien "Page introuvable</h1>"
contains /rien "Aller au contenu"

redirect /services 308 /offres
redirect /tarifs 308 /offres
redirect /nutrition 308 /offres/nutrition

for path in /reservation /contact /a-propos /cgv /mentions-legales /confidentialite; do
  expect "$path" 200
done

for path in /admin /admin/tarifs /admin/reservations; do
  redirect "$path" 307 /admin/login
done
redirect /admin/reservations 307 /admin/login \
  -H "x-middleware-subrequest: middleware:middleware:middleware:middleware:middleware"

expect /api/admin/settings 401

# Formule SLOT : premier lien « Réserver » de /offres/nutrition qui donne des créneaux.
fetch /offres/nutrition
IDS="$(grep -oE '/reservation\?formule=[A-Za-z0-9_-]+' "$BODY" | sed 's/.*=//' | awk '!seen[$0]++')"
[ -n "$IDS" ] || fail "GET /offres/nutrition : aucun lien de réservation"
MONDAY="$(node -e '
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (((8 - d.getUTCDay()) % 7) || 7));
  console.log(d.toISOString().slice(0, 10));
')"
FOUND=""
for id in $IDS; do
  fetch "/api/availability?day=$MONDAY&formule=$id"
  if [ "$STATUS" = "200" ]; then
    FOUND="$id"
    break
  fi
done
[ -n "$FOUND" ] || fail "GET /api/availability?day=$MONDAY : aucune formule SLOT ne répond 200"
grep -q '"slots"' "$BODY" || fail "GET /api/availability?day=$MONDAY&formule=$FOUND : pas de clé slots"
echo "ok     GET /api/availability?day=$MONDAY&formule=$FOUND 200 avec slots"

expect /media/inconnu 404
