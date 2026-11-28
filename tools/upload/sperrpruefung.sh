#!/usr/bin/env bash
# Sperrprüfung für den Upload-Ordner: bricht mit Exit 1 ab, wenn etwas drin liegt, das nie auf den Webspace darf.
# Aufruf: sperrpruefung.sh <Upload-Ordner>. Nennt Pfade und Gründe, nie Inhalte (keine Geheimnisse in der Ausgabe).
set -u
ROOT="${1:-}"
[ -n "$ROOT" ] && [ -d "$ROOT" ] || { echo "Aufruf: $0 <Upload-Ordner>" >&2; exit 2; }
ROOT="$(cd "$ROOT" && pwd -P)"
fund=0
melde() { echo "GESPERRT: $*" >&2; fund=1; }
rel() { printf '%s' "${1#"$ROOT"/}"; }

# Dateinamen: Konfiguration, Geheimnisse, Setup, Dumps, Dokumentation
while IFS= read -r f; do melde "$(rel "$f") (verbotener Dateiname)"; done < <(
  find "$ROOT" \( -iname '.env*.php' -o -iname '*.rtf' -o -iname 'setup.php' -o -iname '*.sql' -o -iname '*.sql.gz' \
    -o -iname '*.md' -o -name 'errorlog.txt' -o -name '.DS_Store' \) 2>/dev/null)

# Ordner, die nie hochgeladen werden
while IFS= read -r d; do melde "$(rel "$d")/ (verbotener Ordner)"; done < <(
  { find "$ROOT" -type d \( -name lokal -o -name node_modules \) -prune
    find "$ROOT" -maxdepth 1 -type d \( -name database -o -name vendor \); } 2>/dev/null)

# storage/ und uploads/ bleiben auf dem Server: leer wäre erlaubt, mit Inhalt nicht
while IFS= read -r d; do
  if [ -n "$(find "$d" -mindepth 1 -print -quit 2>/dev/null)" ]; then melde "$(rel "$d")/ hat Inhalt (Laufzeitdaten)"; fi
done < <(find "$ROOT" -type d \( -name storage -o -name uploads \) 2>/dev/null)

# Dateien über 15 MB
while IFS= read -r f; do melde "$(rel "$f") (über 15 MB)"; done < <(find "$ROOT" -type f -size +15M 2>/dev/null)

# index.html und index.php im selben Ordner: Apache liefert index.html (DirectoryIndex), die PHP-Vorlage bliebe unsichtbar
while IFS= read -r f; do
  d="$(dirname "$f")"
  if [ -f "$d/index.php" ]; then melde "$(rel "$d")/ (index.html und index.php zugleich)"; fi
done < <(find "$ROOT" -type f -name index.html 2>/dev/null)

# Zeichenfolgen (nur Textdateien; -l zeigt nur den Pfad)
suche() { # <Grund> <Muster>
  while IFS= read -r f; do melde "$(rel "$f") ($1)"; done < <(grep -rIlE -e "$2" "$ROOT" 2>/dev/null)
}
suche 'tips_api_key mit Wert' "tips_api_key['\"]?[[:space:]]*(=>|=|:)[[:space:]]*['\"][^'\"[:space:]]+"
suche 'sk-ant-' 'sk-ant-'
suche 'privater Schlüssel' 'BEGIN ([A-Z]+ )*PRIVATE KEY'

if [ "$fund" -ne 0 ]; then echo "Sperrprüfung FEHLGESCHLAGEN: nichts hochladen." >&2; exit 1; fi
echo "Sperrprüfung bestanden: $ROOT"
