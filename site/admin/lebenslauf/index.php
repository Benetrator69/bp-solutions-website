<?php

declare(strict_types=1);

// Admin „Lebenslauf“: Inhalt der Seite /lebenslauf/ (Name, Profil, Berufserfahrung, Ausbildung, Kenntnisse, Sprachen), gespeichert
// als ein Baustein (app/lebenslauf.php). Ersetzt seit Schlicht-CMS Teil 4 den alten Bereich, der die Bausteine der früheren
// Website (Seite „lebenslauf“) pflegte; diese bleiben unverändert in der Datenbank, die schlichte Version zeigt sie nicht an.
// Ohne JavaScript bedienbar: Jeder Knopf sendet das ganze Formular und speichert sofort. JavaScript nur für Zeichenzähler und
// Rückfragen. Enter in einem Feld löst den ersten Knopf des Formulars aus – das ist ein unsichtbares „Speichern“.
require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../../app/lebenslauf.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

/** Bezeichnung, Hinweis und Feldart je Feld im Formular (mehrzeilig = Textfeld; gespeichert wird trotzdem ein Absatz). */
const LEBENSLAUF_ADMIN_FELDER = [
    'name' => ['Name (Zeile unter der Überschrift)', '', false],
    'profil' => ['Profil', 'Ein Absatz. Zeilenumbrüche werden zu Leerzeichen.', true],
    'zeitraum' => ['Zeitraum', 'Zum Beispiel 01/2024 – heute, 02/2023 – 08/2023 oder 2014 – 2022. Ein einfacher Bindestrich genügt.', false],
    'titel' => ['Titel bzw. Funktion', '', false],
    'organisation' => ['Organisation', 'Kann leer bleiben.', false],
    'text' => ['Beschreibung', 'Ein Absatz. Zeilenumbrüche werden zu Leerzeichen. Kann leer bleiben.', true],
    'gruppe' => ['Bereich', 'Zum Beispiel Daten & Analyse.', false],
    'punkte' => ['Begriffe', 'Mit Komma getrennt, zum Beispiel SQL, Python, R.', false],
    'sprache' => ['Sprache', '', false],
    'niveau' => ['Niveau', 'Zum Beispiel Muttersprache oder fließend.', false],
];

/** Ein Feld mit Bezeichnung, Hinweis, Zeichenzähler und Fehlermeldung. Nur Profil und Beschreibung als Textfeld (dort fügt Enter
 *  eine Zeile ein), alle anderen einzeilig (dort speichert Enter). */
function lebenslauf_admin_feld(string $feld, string $name, string $id, string $wert, int $max, ?string $fehler): string
{
    [$label, $hinweis, $lang] = LEBENSLAUF_ADMIN_FELDER[$feld];
    $beschreibt = trim(($hinweis !== '' ? $id . '-hinweis ' : '') . $id . '-status' . ($fehler !== null ? ' ' . $id . '-fehler' : ''));
    $attribute = 'id="' . h($id) . '" name="' . h($name) . '" maxlength="' . $max . '" data-zaehler aria-describedby="' . h($beschreibt) . '"'
        . ($fehler !== null ? ' aria-invalid="true"' : '');
    return '<div class="texte-feld' . ($lang ? ' lang' : '') . '">'
        . '<label for="' . h($id) . '">' . h($label) . '</label>'
        . ($hinweis !== '' ? '<p class="hint" id="' . h($id) . '-hinweis">' . h($hinweis) . '</p>' : '')
        . ($lang ? '<textarea ' . $attribute . ' rows="3">' . h($wert) . '</textarea>' : '<input type="text" ' . $attribute . ' value="' . h($wert) . '">')
        . '<p class="hint" id="' . h($id) . '-status"><span data-zaehlt="' . h($id) . '">' . mb_strlen($wert) . '</span> / ' . $max . ' Zeichen.</p>'
        . ($fehler !== null ? '<p class="notice error" id="' . h($id) . '-fehler">' . h($fehler) . '</p>' : '')
        . '</div>';
}

/** onclick-Rückfrage: Text sicher als JavaScript-Zeichenkette im Attribut. */
function lebenslauf_admin_rueckfrage(string $frage): string
{
    return ' onclick="return confirm(' . h((string) json_encode($frage, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT)) . ')"';
}

$fehler = [];
$eingabe = null;
$speicherfehler = false;

if (request_method() === 'POST') {
    verify_csrf();
    if (isset($_POST['zuruecksetzen'])) {
        try {
            lebenslauf_zuruecksetzen();
            redirect('/admin/lebenslauf/?zurueckgesetzt=1');
        } catch (Throwable) {
            error_log('Lebenslauf: Zurücksetzen fehlgeschlagen');   // ohne Meldungstext und ohne Inhalte
            $speicherfehler = true;
        }
    } else {
        $eingabe = lebenslauf_aus_formular($_POST);
        [, $fehler] = lebenslauf_pruefen($eingabe);
        if ($fehler === []) {
            try {
                lebenslauf_speichern($eingabe);
                $aktion = lebenslauf_aktion_lesen($_POST['aktion'] ?? '');
                redirect('/admin/lebenslauf/?gespeichert=1' . ($aktion !== null ? '#liste-' . $aktion['liste'] : ''));
            } catch (Throwable) {
                error_log('Lebenslauf: Speichern fehlgeschlagen');
                $speicherfehler = true;
            }
        }
    }
}

[$gespeichert, $stand] = lebenslauf_aus_stand(lebenslauf_aus_db());
$cv = $eingabe ?? $gespeichert;
admin_header('Lebenslauf');
?>
<?php if (isset($_GET['gespeichert']) || isset($_GET['zurueckgesetzt'])): ?>
  <p class="notice" role="status"><?= isset($_GET['zurueckgesetzt']) ? 'Auf die Vorgabe zurückgesetzt.' : 'Gespeichert.' ?> <a href="<?= h(url_path('/lebenslauf/')) ?>" target="_blank" rel="noopener">Seite ansehen</a></p>
<?php endif; ?>
<?php if ($speicherfehler): ?>
  <p class="notice error" role="alert">Speichern nicht möglich: Die Datenbank ist nicht erreichbar oder die Migration 2026-11-25-schlicht-texte.sql fehlt.</p>
<?php endif; ?>
<?php if ($fehler !== []): ?>
  <p class="notice error" role="alert">Bitte die markierten Felder prüfen. Es wurde nichts gespeichert.</p>
<?php endif; ?>
<?php if ($stand === 'ungueltig'): ?>
  <p class="notice error" role="alert">Der gespeicherte Lebenslauf ist beschädigt; die Seite zeigt die Vorgabe. Speichern ersetzt ihn.</p>
<?php endif; ?>
<p class="hint texte-hinweis">Auf der Seite <a href="<?= h(url_path('/lebenslauf/')) ?>" target="_blank" rel="noopener">/lebenslauf/</a> steht gerade <?= $stand === 'eigen' ? 'Ihr gespeicherter Lebenslauf' : 'die Vorgabe' ?>. Jeder Knopf (Speichern, Nach oben, Nach unten, Entfernen) speichert sofort alle Änderungen auf dieser Seite. Ein neuer Eintrag erscheint ganz oben in seiner Liste. Überschriften, Seitentitel und den Abschnitt „Kontakt“ ändern Sie unter <a href="<?= h(url_path('/admin/texte/?seite=lebenslauf')) ?>">Texte → Lebenslauf</a>. Das PDF (/lebenslauf.pdf) und der Lebenslauf im 3D-Raum ändern sich dadurch nicht; ein neues PDF wird per FTP ausgetauscht.</p>
<form class="texte-form" method="post" action="<?= h(url_path('/admin/lebenslauf/')) ?>">
  <?= csrf_field() ?>
  <button type="submit" name="aktion" value="speichern" class="enter-speichert" tabindex="-1" aria-hidden="true">Speichern</button>
  <fieldset class="panel" id="liste-profil"><legend>Profil</legend><div class="texte-felder">
    <?php foreach (LEBENSLAUF_KOPF as $feld => $max): ?>
    <?= lebenslauf_admin_feld($feld, $feld, 'feld-' . $feld, $cv[$feld], $max, $fehler[$feld] ?? null) ?>
    <?php endforeach; ?>
  </div></fieldset>
  <?php foreach (LEBENSLAUF_LISTEN as $liste => $def): $anzahl = count($cv[$liste]); ?>
  <fieldset class="panel" id="liste-<?= h($liste) ?>"><legend><?= h($def['bezeichnung']) ?></legend>
    <?php if (isset($fehler[$liste])): ?><p class="notice error" role="alert"><?= h($fehler[$liste]) ?></p><?php endif; ?>
    <?php if ($anzahl < $def['hoechstens']): ?>
    <fieldset class="lebenslauf-eintrag lebenslauf-neu"><legend><?= h($def['neu']) ?> (erscheint ganz oben; leer lassen, wenn nichts dazukommt)</legend><div class="texte-felder">
      <?php foreach ($def['felder'] as $feld => $max): ?>
      <?= lebenslauf_admin_feld($feld, "neu[$liste][$feld]", "neu-$liste-$feld", '', $max, null) ?>
      <?php endforeach; ?>
    </div></fieldset>
    <?php endif; ?>
    <?php foreach ($cv[$liste] as $nr => $eintrag):
        $bezeichnung = $def['eintrag'] . ' ' . ($nr + 1) . ($eintrag[$def['anzeige']] !== '' ? ': ' . $eintrag[$def['anzeige']] : ''); ?>
    <fieldset class="lebenslauf-eintrag" id="<?= h("$liste-$nr") ?>"><legend><?= h($bezeichnung) ?></legend><div class="texte-felder">
      <?php foreach ($def['felder'] as $feld => $max): ?>
      <?= lebenslauf_admin_feld($feld, "{$liste}[$nr][$feld]", "$liste-$nr-$feld", $eintrag[$feld], $max, $fehler["$liste.$nr.$feld"] ?? null) ?>
      <?php endforeach; ?>
      </div>
      <div class="actions">
        <button type="submit" name="aktion" value="<?= h("hoch:$liste:$nr") ?>" class="secondary" aria-label="<?= h('Nach oben: ' . $bezeichnung) ?>"<?= $nr === 0 ? ' disabled' : '' ?>>Nach oben</button>
        <button type="submit" name="aktion" value="<?= h("runter:$liste:$nr") ?>" class="secondary" aria-label="<?= h('Nach unten: ' . $bezeichnung) ?>"<?= $nr === $anzahl - 1 ? ' disabled' : '' ?>>Nach unten</button>
        <?php if ($anzahl > 1): ?>
        <button type="submit" name="aktion" value="<?= h("entfernen:$liste:$nr") ?>" class="secondary" aria-label="<?= h('Entfernen: ' . $bezeichnung) ?>"<?= lebenslauf_admin_rueckfrage('„' . $bezeichnung . '“ entfernen? Das wird sofort gespeichert, zusammen mit allen anderen Änderungen auf dieser Seite.') ?>>Entfernen</button>
        <?php endif; ?>
      </div>
    </fieldset>
    <?php endforeach; ?>
  </fieldset>
  <?php endforeach; ?>
  <div class="speichern-leiste"><button type="submit" name="aktion" value="speichern">Speichern</button></div>
</form>
<?php if ($stand !== 'vorgabe'): ?>
<form class="panel lebenslauf-zuruecksetzen" method="post" action="<?= h(url_path('/admin/lebenslauf/')) ?>">
  <?= csrf_field() ?>
  <input type="hidden" name="zuruecksetzen" value="1">
  <p class="hint">Stellt den ganzen Lebenslauf auf die Vorgabe (Stand 25.11.2026) zurück. Alle eigenen Einträge gehen dabei verloren.</p>
  <div class="actions"><button type="submit" class="secondary"<?= lebenslauf_admin_rueckfrage('Den ganzen Lebenslauf auf die Vorgabe zurücksetzen? Alle eigenen Einträge gehen verloren.') ?>>Ganzen Lebenslauf auf Vorgabe zurücksetzen</button></div>
</form>
<?php endif; ?>
<script>
document.querySelectorAll('[data-zaehler]').forEach(f => {
  const z = document.querySelector('[data-zaehlt="' + f.id + '"]');
  f.addEventListener('input', () => { z.textContent = f.value.length; });
});
</script>
<?php
admin_footer();
