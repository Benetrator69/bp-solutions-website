<?php

declare(strict_types=1);

require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../../app/texte.php';
require_once __DIR__ . '/../../app/recht_hilfe.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

$seite = (string) ($_GET['seite'] ?? 'start');
if (!in_array($seite, TEXTE_SEITEN, true)) {
    http_response_code(404);
    exit('Unbekannte Seite');
}
$liste = texte_liste($seite);
$fehler = [];
$eingabe = null;

$speicherfehler = false;

if (request_method() === 'POST') {
    verify_csrf();
    $zurueck = (string) ($_POST['zuruecksetzen'] ?? '');
    if ($zurueck !== '') {
        try {
            texte_zuruecksetzen($seite, $zurueck);
            redirect('/admin/texte/?seite=' . rawurlencode($seite) . '&gespeichert=1');
        } catch (Throwable) {
            error_log('Texte: Speichern fehlgeschlagen');   // ohne Meldungstext: er könnte Zugangsdaten enthalten
            $speicherfehler = true;
        }
    } else {
        // Das Formular sendet immer alle Felder der Textliste; ein fehlendes Feld zählt als leer (= Vorgabe).
        $roh = is_array($_POST['felder'] ?? null) ? $_POST['felder'] : [];
        [$werte, $fehler] = texte_pruefen($liste['felder'], $roh);
        $eingabe = $werte;
        if ($fehler === []) {
            // leere Felder = Vorgabe; Felder, die der Vorgabe gleichen, nicht speichern (spätere Vorgaben greifen dann)
            $zuSpeichern = $werte;
            foreach ($zuSpeichern as $feld => $wert) {
                if ($wert === $liste['felder'][$feld]['vorgabe']) {
                    $zuSpeichern[$feld] = '';
                }
            }
            try {
                texte_speichern($seite, $zuSpeichern);
                redirect('/admin/texte/?seite=' . rawurlencode($seite) . '&gespeichert=1');
            } catch (Throwable) {
                error_log('Texte: Speichern fehlgeschlagen');
                $speicherfehler = true;
            }
        }
    }
}

$gespeichert = texte_aus_db($seite);
admin_header('Texte');
?>
<nav class="texte-seiten" aria-label="Seite wählen">
  <?php foreach (texte_gruppen() as $gruppe => $seiten): ?>
  <div class="texte-gruppe">
    <span class="texte-gruppe-name"><?= h($gruppe) ?>:</span>
    <?php foreach ($seiten as $s): ?>
    <a href="<?= h(url_path('/admin/texte/?seite=' . $s)) ?>"<?= $s === $seite ? ' aria-current="page"' : '' ?>><?= h(texte_liste($s)['titel']) ?></a>
    <?php endforeach; ?>
  </div>
  <?php endforeach; ?>
</nav>
<?php if (isset($_GET['gespeichert'])): ?>
  <p class="notice" role="status">Gespeichert. <a href="<?= h(url_path($liste['pfad'])) ?>" target="_blank" rel="noopener">Seite ansehen</a></p>
<?php endif; ?>
<?php if ($speicherfehler): ?>
  <p class="notice error" role="alert">Speichern nicht möglich: Die Datenbank ist nicht erreichbar oder die Migration 2026-11-25-schlicht-texte.sql fehlt.</p>
<?php endif; ?>
<?php if ($fehler !== []): ?>
  <p class="notice error" role="alert">Bitte die markierten Felder kürzen. Es wurde nichts gespeichert.</p>
<?php endif; ?>
<p class="hint texte-hinweis">In jedem Feld steht der Text, der gerade auf der Seite zu sehen ist; leer lassen oder zurücksetzen stellt die Vorgabe wieder her.<?php if (isset($liste['hinweis'])): ?> <?= h($liste['hinweis']) ?><?php endif; ?> Seite: <a href="<?= h(url_path($liste['pfad'])) ?>" target="_blank" rel="noopener"><?= h($liste['titel']) ?> (<?= h($liste['pfad']) ?>)</a></p>
<?php if (in_array('formatiert', array_column($liste['felder'], 'art'), true)):
    $hilfeOffen = false;   // nach einem Formatierungsfehler aufgeklappt (Längenfehler allein reichen nicht)
    foreach ($liste['felder'] as $feld => $def) {
        if (($def['art'] ?? 'kurz') === 'formatiert' && isset($fehler[$feld]) && recht_fehler((string) ($eingabe[$feld] ?? '')) !== null) { $hilfeOffen = true; }
    } ?>
<details class="panel texte-hilfe"<?= $hilfeOffen ? ' open' : '' ?>>
  <summary>So formatieren Sie die Abschnittstexte</summary>
  <ul>
    <li><strong>Absatz:</strong> eine Leerzeile zwischen zwei Absätzen: <?= recht_hilfe_code('absatz') ?></li>
    <li><strong>Neue Zeile im selben Absatz</strong> (z. B. in einer Anschrift): ein einfacher Zeilenumbruch: <?= recht_hilfe_code('zeilenumbruch') ?></li>
    <li><strong>Fett:</strong> <?= recht_hilfe_code('fett') ?></li>
    <li><strong>Schreibmaschinenschrift:</strong> <?= recht_hilfe_code('code') ?></li>
    <li><strong>Liste:</strong> jede Zeile beginnt mit <code>- </code> (Bindestrich, Leerzeichen): <?= recht_hilfe_code('liste') ?></li>
    <li><strong>Begriffsliste</strong> (Kästchen wie bei „Ihre Rechte“): jede Zeile hat die Form <code>- **Begriff**: Text</code>. Der Doppelpunkt steht hinter den Sternchen: <?= recht_hilfe_code('begriff') ?></li>
    <li><strong>Grauer Kasten</strong> (wie die Anschrift im Impressum): jede Zeile beginnt mit <code>&gt; </code>: <?= recht_hilfe_code('kasten') ?></li>
    <li><strong>Links:</strong> Webseite <?= recht_hilfe_code('https') ?>, E-Mail <?= recht_hilfe_code('mailto') ?>, Telefon <?= recht_hilfe_code('tel') ?>. In der Adresse keine runden Klammern, keine Leerzeichen und kein Rückwärts-Hochkomma. Diese Links lehnt das Speichern mit einer Fehlermeldung ab: <?= recht_hilfe_code('http') ?> (http ohne s), <?= recht_hilfe_code('leerzeichen') ?> (Leerzeichen), <?= recht_hilfe_code('backtick') ?> (Rückwärts-Hochkomma), <?= recht_hilfe_code('klammern') ?> (runde Klammern in der Adresse).</li>
    <li><strong>Mischen:</strong> Eine Begriffsliste entsteht nur, wenn <em>jede</em> Zeile die Form <code>- **Begriff**: Text</code> hat. Mischen Sie Begriffszeilen mit normalen Listenzeilen (alle beginnen mit <code>- </code>), entsteht eine einfache Liste ohne Kästchen: <?= recht_hilfe_code('mischfall') ?> Beginnt nicht jede Zeile mit <code>- </code> bzw. <code>&gt; </code>, entsteht ein normaler Absatz: <?= recht_hilfe_code('nicht-jede-zeile') ?> Lassen Sie zwischen verschiedenen Formen eine Leerzeile.</li>
    <li><strong>Nicht erlaubt</strong> (Speichern meldet einen Fehler): HTML wie <?= recht_hilfe_code('html') ?> und spitze Klammern wie <?= recht_hilfe_code('spitze-klammern') ?> (Adressen ohne spitze Klammern schreiben). Überschrift und Nummer jedes Abschnitts stehen in eigenen Feldern bzw. kommen automatisch; die Sprungmarke (z. B. /datenschutz/#ki-assistent) ist fest und ändert sich nie.</li>
  </ul>
</details>
<?php endif; ?>
<form class="texte-form" method="post" action="<?= h(url_path('/admin/texte/?seite=' . $seite)) ?>">
  <?= csrf_field() ?>
  <?php $bereich = null; foreach ($liste['felder'] as $feld => $def):
      if ($def['bereich'] !== $bereich):
          if ($bereich !== null) { echo "</div></fieldset>\n"; }
          $bereich = $def['bereich']; ?>
  <fieldset class="panel"><legend><?= h($bereich) ?></legend><div class="texte-felder">
  <?php endif;
      $eigen = isset($gespeichert[$feld]);
      $wert = $eingabe[$feld] ?? ($gespeichert[$feld] ?? $def['vorgabe']);
      $id = 'feld-' . $feld;
      $beschreibt = trim((isset($def['hinweis']) ? $id . '-hinweis ' : '') . $id . '-status' . (isset($fehler[$feld]) ? ' ' . $id . '-fehler' : ''));
      $lang = $def['max'] > 80;
      $formatiert = ($def['art'] ?? 'kurz') === 'formatiert';
      $ausschnitt = trim((string) preg_replace('/\s+/u', ' ', $def['vorgabe'])); ?>
    <div class="texte-feld<?= $lang ? ' lang' : '' ?>">
      <label for="<?= h($id) ?>"><?= h($def['label']) ?></label>
      <?php if (isset($def['hinweis'])): ?><p class="hint" id="<?= h($id) ?>-hinweis"><?= h($def['hinweis']) ?></p><?php endif; ?>
      <?php if ($lang): ?>
      <textarea id="<?= h($id) ?>" name="felder[<?= h($feld) ?>]" maxlength="<?= (int) $def['max'] ?>" rows="<?= $formatiert ? 12 : 3 ?>" data-zaehler aria-describedby="<?= h($beschreibt) ?>"<?= isset($fehler[$feld]) ? ' aria-invalid="true"' : '' ?>><?= h($wert) ?></textarea>
      <?php else: ?>
      <input type="text" id="<?= h($id) ?>" name="felder[<?= h($feld) ?>]" maxlength="<?= (int) $def['max'] ?>" value="<?= h($wert) ?>" data-zaehler aria-describedby="<?= h($beschreibt) ?>"<?= isset($fehler[$feld]) ? ' aria-invalid="true"' : '' ?>>
      <?php endif; ?>
      <p class="hint" id="<?= h($id) ?>-status"><span data-zaehlt="<?= h($id) ?>"><?= mb_strlen($wert) ?></span> / <?= (int) $def['max'] ?> Zeichen.
        <?php if ($eigen): ?>Eigener Text. Vorgabe: <?= h(mb_strlen($ausschnitt) > 80 ? mb_substr($ausschnitt, 0, 80) . '…' : $ausschnitt) ?><?php else: ?>Vorgabe<?php endif; ?></p>
      <?php if (isset($fehler[$feld])): ?><p class="notice error" id="<?= h($id) ?>-fehler"><?= h($fehler[$feld]) ?></p><?php endif; ?>
      <?php if ($eigen): ?>
        <div class="actions"><button type="submit" form="zurueck-<?= h($feld) ?>" class="secondary" formnovalidate
          onclick="return confirm('<?= h(addslashes($def['label'])) ?> auf die Vorgabe zurücksetzen? Ungespeicherte Änderungen in anderen Feldern gehen verloren.')">Auf Vorgabe zurücksetzen</button></div>
      <?php endif; ?>
    </div>
  <?php endforeach; ?>
  </div></fieldset>
  <div class="speichern-leiste"><button type="submit">Speichern</button></div>
</form>
<?php foreach ($liste['felder'] as $feld => $def): if (!isset($gespeichert[$feld])) { continue; } ?>
<form id="zurueck-<?= h($feld) ?>" method="post" action="<?= h(url_path('/admin/texte/?seite=' . $seite)) ?>">
  <?= csrf_field() ?>
  <input type="hidden" name="zuruecksetzen" value="<?= h($feld) ?>">
</form>
<?php endforeach; ?>
<script>
document.querySelectorAll('[data-zaehler]').forEach(f => {
  const z = document.querySelector('[data-zaehlt="' + f.id + '"]');
  f.addEventListener('input', () => { z.textContent = f.value.length; });
});
</script>
<?php
admin_footer();
