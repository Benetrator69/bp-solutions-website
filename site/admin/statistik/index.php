<?php

declare(strict_types=1);

// Besucherstatistik (nur lesen): Seitenaufrufe je Tag und Woche, beliebteste Seiten, Aktionen.
// Daten und Regeln: app/statistik.php (Variante A, nur am Server gezählt). Keine fremden Dienste, keine Bibliotheken, Balken nur mit CSS.
require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../../app/statistik.php';
require_once __DIR__ . '/../_layout.php';

require_admin();
$heute = statistik_heute();
try {
    $a = statistik_auswertung($heute);
} catch (Throwable $fehler) {
    error_log('Statistik: Auswertung nicht möglich (' . get_class($fehler) . ')');
    $a = null;
}

admin_header('Statistik');
if ($a === null): ?>
<p class="notice error" role="alert">Die Statistik ist gerade nicht verfügbar (Datenbank nicht erreichbar oder Tabelle fehlt – Migration <code>2026-11-25-statistik.sql</code> ausgeführt?).</p>
<?php else: ?>
<p class="hint statistik-hinweis">Gezählt am Server, ohne Cookies und ohne Skript im Browser: jeder Abruf einer Seite, des Lebenslauf-PDFs, jede beantwortete Chat-Frage und jede gesendete Kontaktnachricht. Besucher werden nicht wiedererkannt – es gibt nur Aufrufe, keine Besucherzahl. Bekannte Bots und Browser mit „Global Privacy Control“ oder „Do Not Track“ werden nicht gezählt. Daten älter als 24 Monate werden automatisch gelöscht.</p>
<section class="grid">
  <article class="card metric">Seitenaufrufe (30 Tage) <strong><?= h(number_format(array_sum($a['tage']), 0, ',', '.')) ?></strong></article>
</section>
<div class="statistik-raster">
<?php
    $tage = [];
    foreach ($a['tage'] as $tag => $n) {
        $tage[] = [statistik_datum($tag), $n];
    }
    $wochen = [];
    foreach ($a['wochen'] as $tag => $n) {
        $wochen[] = ['ab ' . statistik_datum($tag), $n];
    }
    $seiten = [];
    foreach ($a['seiten'] as $pfad => $n) {
        $seiten[] = [(STATISTIK_SEITEN[$pfad] ?? $pfad) . ' (' . $pfad . ')', $n];
    }
    $aktionen = [];
    foreach ($a['aktionen'] as $e => $n) {
        $aktionen[] = [STATISTIK_EREIGNISSE[$e], $n];
    }
    echo statistik_tabelle('Je Tag (letzte 30 Tage)', ['Tag', 'Aufrufe'], $tage);
    echo statistik_tabelle('Je Woche (letzte 12 Wochen)', ['Woche', 'Aufrufe'], $wochen);
    echo statistik_tabelle('Beliebteste Seiten (30 Tage)', ['Seite', 'Aufrufe'], $seiten);
    echo statistik_tabelle('Aktionen (30 Tage)', ['Aktion', 'Anzahl'], $aktionen);
    ?>
</div>
<?php endif;
admin_footer();
