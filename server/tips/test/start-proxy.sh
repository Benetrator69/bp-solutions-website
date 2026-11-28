#!/bin/sh
# Startet den Vermittler lokal auf 127.0.0.1:8099 im Testmodus gegen die Nachbildung auf 127.0.0.1:8098.
# Der Testmodus (http nur zu 127.0.0.1) greift ausschließlich mit dem eingebauten PHP-Server.
DIR="$(cd "$(dirname "$0")/.." && pwd)"
export TIPS_TEST_MODE=1
export TIPS_API_URL=http://127.0.0.1:8098
export TIPS_API_KEY="$(cat "$DIR/test/test-key.txt")"
export TIPS_CACHE_DIR="${TIPS_CACHE_DIR:-${TMPDIR:-/tmp}/tips-cache-test}"
exec /opt/homebrew/bin/php -S 127.0.0.1:8099 -t "$DIR" "$DIR/test/router.php"
