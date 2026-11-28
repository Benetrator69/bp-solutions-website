#!/usr/bin/env bash
# Stellt den Upload-Ordner für bp-solutions.at zusammen. Lädt nichts hoch.
# Aufruf: tools/upload/zusammenstellen.sh <Zielordner>
#   Zielordner: außerhalb des Repos, neu oder leer. upload-liste.txt entsteht im übergeordneten Ordner, nicht im Upload.
# Ablauf: Demos prüfen → web bauen (nach tmp, nie nach web/dist) → site/ kopieren → Ausschlussliste → Raum und Demos
#   darüberlegen → Weiterleitungen aktivieren → Sperrprüfung → Liste.
# Für Tests überschreibbar: UPLOAD_WEB_PUBLIC, UPLOAD_WEB_DIST (Orte der Demo-Builds).
set -euo pipefail

HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO="$(cd "$HIER/../.." && pwd -P)"
WEB_PUBLIC="${UPLOAD_WEB_PUBLIC:-$REPO/web/public}"
WEB_DIST="${UPLOAD_WEB_DIST:-$REPO/web/dist}"
APPS="marie stundenaufzeichnung lernapp"

fehler() { echo "FEHLER: $*" >&2; exit 1; }
schritt() { echo; echo "== $*"; }

[ $# -eq 1 ] || { echo "Aufruf: $0 <Zielordner>   (außerhalb des Repos, neu oder leer)" >&2; exit 2; }

# Pfad auflösen, auch wenn er noch nicht existiert (nächster vorhandener Elternordner wird per pwd -P aufgelöst)
aufloesen() {
  local p="$1" rest=""
  case "$p" in /*) ;; *) p="$PWD/$p" ;; esac
  case "$p" in */../*|*/..|*/./*|*/.) fehler "Zielpfad bitte ohne . und .. angeben: $1" ;; esac
  while [ ! -e "$p" ]; do rest="/$(basename "$p")$rest"; p="$(dirname "$p")"; done
  printf '%s%s' "$(cd "$p" && pwd -P)" "$rest"
}
ZIEL="$(aufloesen "$1")"
ZIEL="${ZIEL%/}"
case "$ZIEL/" in "$REPO"/*) fehler "Der Zielordner muss außerhalb des Repos liegen ($REPO)." ;; esac
case "$REPO/" in "$ZIEL"/*) fehler "Der Zielordner darf das Repo nicht enthalten." ;; esac
if [ -e "$ZIEL" ]; then
  [ -d "$ZIEL" ] || fehler "$ZIEL ist kein Ordner."
  [ -z "$(ls -A "$ZIEL")" ] || fehler "Der Zielordner muss leer sein (oder neu): $ZIEL"
fi
LISTE="$(dirname "$ZIEL")/upload-liste.txt"

# ---------- 1. Demos prüfen (vor dem Bauen, damit ein Fehlen sofort auffällt) ----------
schritt "Demos prüfen"
declare -a DEMO_QUELLE=()
for app in $APPS; do
  if [ -f "$WEB_PUBLIC/demos/$app/index.html" ]; then q="$WEB_PUBLIC/demos/$app"
  elif [ -f "$WEB_DIST/demos/$app/index.html" ]; then q="$WEB_DIST/demos/$app"
  else fehler "Demo fehlt: demos/$app (weder $WEB_PUBLIC/demos/$app noch $WEB_DIST/demos/$app). Die Demo-Builds müssen lokal unter web/public/demos/ liegen."
  fi
  DEMO_QUELLE+=("$q")
  echo "  demos/$app  <-  ${q#"$REPO"/}"
done

TMP="$(mktemp -d "${TMPDIR:-/tmp}/upload-bau.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# ---------- 2. Raum bauen (nach tmp, nicht nach web/dist) ----------
schritt "web bauen (vite build → tmp)"
( cd "$REPO/web" && npx vite build --outDir "$TMP/web" --emptyOutDir ) > "$TMP/vite.log" 2>&1 || { tail -30 "$TMP/vite.log" >&2; fehler "vite build fehlgeschlagen"; }
tail -4 "$TMP/vite.log"
[ -f "$TMP/web/index.html" ] || fehler "Build enthält keine index.html"

# ---------- 3. site/ unverändert kopieren ----------
schritt "site/ kopieren"
mkdir -p "$ZIEL"
rsync -a "$REPO/site/" "$ZIEL/"

# ---------- 4. Ausschlussliste ----------
schritt "Ausschlussliste anwenden"
OMIT="$TMP/weggelassen.txt"; : > "$OMIT"
weg() { # <relativer Pfad>: Datei oder Ordner entfernen und merken
  if [ -e "$ZIEL/$1" ]; then rm -rf "${ZIEL:?}/$1"; echo "$1" >> "$OMIT"; fi
}
# nie hochladen
for p in setup.php .env.php .env.example.php LOKAL.md SETUP.md composer.json composer.lock package.json .gitignore \
         lokal database node_modules vendor storage uploads; do weg "$p"; done
# alte Dateien der bisherigen Seite (index.html: der Raum gewinnt)
for p in index.html start.html script.js cms.js site-data.js chat-answers.js style.css pages.css apps.html leistungen.html \
         lebenslauf.html coming-soon.html impressum.html datenschutz.html; do weg "$p"; done
find "$ZIEL" \( -name .DS_Store -o -name errorlog.txt -o -iname '*.rtf' \) -print -delete | sed "s#^$ZIEL/##" >> "$OMIT"

# ---------- 5. Raum darüberlegen (Raum-index.html gewinnt) ----------
schritt "Raum zusammenführen"
kollisionen=0
while IFS= read -r f; do
  rel="${f#"$TMP/web"/}"
  if [ -e "$ZIEL/$rel" ]; then echo "KOLLISION: $rel liegt in site/ und im Raum-Build" >&2; kollisionen=1; fi
done < <(find "$TMP/web" -type f ! -name .DS_Store)
[ "$kollisionen" -eq 0 ] || fehler "Dateinamen in site/ und web-Build dürfen sich nicht überschneiden."
rsync -a --exclude .DS_Store "$TMP/web/" "$ZIEL/"
cmp -s "$TMP/web/index.html" "$ZIEL/index.html" || fehler "index.html ist nicht die des Raums"

# ---------- 6. Demos (exakt wie die lokalen Builds) ----------
schritt "App-Demos übernehmen"
i=0
for app in $APPS; do
  mkdir -p "$ZIEL/demos/$app"
  rsync -a --delete --exclude .marie-demo-build --exclude .DS_Store "${DEMO_QUELLE[$i]}/" "$ZIEL/demos/$app/"
  i=$((i + 1))
  echo "  demos/$app: $(find "$ZIEL/demos/$app" -type f | wc -l | tr -d ' ') Dateien"
done

# ---------- 7. Weiterleitungen ----------
schritt "Weiterleitungen in .htaccess aktivieren"
node "$HIER/htaccess-aktivieren.mjs" "$ZIEL/.htaccess"

# ---------- 8. Verweise auf weggelassene Dateien ----------
schritt "Verweise auf weggelassene Dateien prüfen"
VERWEISE="$(grep -rInE "[\"'(/](style\.css|pages\.css|script\.js|cms\.js|site-data\.js|start\.html|coming-soon\.html)[\"')?]" "$ZIEL" \
  --include='*.html' --include='*.php' --include='*.js' --include='*.css' 2>/dev/null | grep -v "/assets/geteilt/" | grep -vE "^$ZIEL/demos/(marie|stundenaufzeichnung|lernapp)/" || true)"
if [ -n "$VERWEISE" ]; then echo "$VERWEISE" | sed "s#$ZIEL/##" >&2; fehler "Dateien verweisen auf weggelassene Altdateien."; fi
echo "  keine"

# ---------- 9. Sperrprüfung ----------
schritt "Sperrprüfung"
bash "$HIER/sperrpruefung.sh" "$ZIEL" || fehler "Sperrprüfung fehlgeschlagen. Der Ordner $ZIEL darf nicht hochgeladen werden."

# ---------- 10. Liste ----------
schritt "Dateiliste"
{
  echo "Upload-Ordner: $ZIEL"
  echo "Stand: $(date '+%Y-%m-%d %H:%M')"
  echo
  ( cd "$ZIEL" && find . -type f -print | LC_ALL=C sort | while IFS= read -r f; do printf '%12d  %s\n' "$(wc -c < "$f" | tr -d ' ')" "${f#./}"; done )
} > "$LISTE.tmp"
ANZAHL="$(grep -cE '^ *[0-9]+  ' "$LISTE.tmp")"
GESAMT="$(awk '/^ *[0-9]+  /{s+=$1} END{print s+0}' "$LISTE.tmp")"
{
  cat "$LISTE.tmp"
  echo
  printf 'Dateien: %s   Gesamtgröße: %s Bytes (%s MB)\n' "$ANZAHL" "$GESAMT" "$(awk -v b="$GESAMT" 'BEGIN{printf "%.1f", b/1048576}')"
  echo
  echo "Weggelassen (nicht im Upload):"
  LC_ALL=C sort -u "$OMIT" | sed 's/^/  /'
} > "$LISTE"
rm -f "$LISTE.tmp"
tail -n +4 "$LISTE" | sort -rn | head -12 | sed 's/^/  /' || true
echo
echo "Weggelassen: $(LC_ALL=C sort -u "$OMIT" | tr '\n' ' ')"
echo "Dateien: $ANZAHL, Gesamtgröße: $(awk -v b="$GESAMT" 'BEGIN{printf "%.1f", b/1048576}') MB"
echo "Liste: $LISTE"
echo "Fertig: $ZIEL"
