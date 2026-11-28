<?php
// php site/lokal/tests/recht_hilfe_test.php  ·  Jedes Beispiel der Formatierungshilfe (app/recht_hilfe.php) verhält sich genau wie beschrieben
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/recht.php';
require __DIR__ . '/../../app/recht_hilfe.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$bsp = recht_hilfe_beispiele();
pruefe('Datensatz nicht leer, eindeutige Schlüssel', $bsp !== [] && count($bsp) === count(array_unique(array_keys($bsp))));
foreach ($bsp as $id => $b) {
    $meldung = recht_fehler($b['eingabe']);
    $html = recht_markdown($b['eingabe']);
    if ($b['fehler']) {
        pruefe("$id: Fehler wie beschrieben", $meldung !== null, 'kein Fehler gemeldet');
        continue;
    }
    pruefe("$id: kein Fehler", $meldung === null, (string) $meldung);
    pruefe("$id: enthält {$b['enthaelt']}", str_contains($html, $b['enthaelt']), $html);
    if (isset($b['ohne'])) {
        pruefe("$id: enthält nicht {$b['ohne']}", !str_contains($html, $b['ohne']), $html);
    }
}
// Die Hilfe beschreibt diese Fälle ausdrücklich: sie müssen im Datensatz stehen
foreach (['https', 'mailto', 'tel', 'begriff', 'liste', 'kasten', 'mischfall', 'nicht-jede-zeile', 'http', 'leerzeichen', 'backtick', 'klammern', 'html', 'spitze-klammern'] as $id) {
    pruefe("Datensatz enthält $id", isset($bsp[$id]));
}
// Der Mischfall bleibt eine einfache Liste ohne Kästchen
pruefe('Mischfall: <ul> ohne rechte', isset($bsp['mischfall']) && str_starts_with(recht_markdown($bsp['mischfall']['eingabe']), '<ul>') && !str_contains(recht_markdown($bsp['mischfall']['eingabe']), 'rechte'));
// Doppelpunkt vor den Sternchen ist keine Begriffsliste
pruefe('Doppelpunkt vor den Sternchen: einfache Liste', !str_contains(recht_markdown("- **Auskunft:** Text\n- **Löschung:** Text"), 'rechte'));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
