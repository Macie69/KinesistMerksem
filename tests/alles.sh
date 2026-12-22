#!/usr/bin/env bash
# Alle tests in één keer (ongeveer een halve minuut):  bash tests/alles.sh
# Op Windows: dubbelklik op tests/test.cmd, of in VS Code: Terminal → Run Task → ✅ Alles testen
cd "$(dirname "$0")/.." || exit 1
export MSYS_NO_PATHCONV=1
CONTAINER="${CONTAINER:-mphysio-dev}"
fout=0

echo "=== 1. Pagina's, formulier, mails, beheer en beveiliging ==="
if command -v php >/dev/null && command -v mailpit >/dev/null; then
    XDEBUG_MODE=off php tests/server.php || fout=1
elif docker exec "$CONTAINER" true 2>/dev/null; then
    docker exec -e XDEBUG_MODE=off "$CONTAINER" php /workspace/tests/server.php || fout=1
else
    echo "NIET UITGEVOERD: start eerst Docker Desktop en de container $CONTAINER."
    fout=1
fi

echo
echo "=== 2. De site in Chrome, op pc en gsm ==="
if command -v node >/dev/null; then
    node tests/browser.mjs
    code=$?
    if [ $code -eq 2 ]; then overgeslagen=1; elif [ $code -ne 0 ]; then fout=1; fi
else
    echo "Overgeslagen: Node is niet geïnstalleerd, de browsertests zijn NIET uitgevoerd."
    overgeslagen=1
fi

echo
if [ $fout -ne 0 ]; then
    echo "❌ Er is iets mis. Zoek hierboven naar FOUT."
elif [ -n "$overgeslagen" ]; then
    echo "⚠️  Deel 1 is goed. Deel 2 (Chrome) is overgeslagen."
else
    echo "✅ Alles werkt."
fi
exit $fout
