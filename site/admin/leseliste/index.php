<?php

declare(strict_types=1);

// Admin „Leseliste“: Empfehlungen für Besucher, Bücher UND Artikel (Typ), je mit Titel, Autor bzw. Quelle, einem Satz „warum
// lesenswert“ (deutsch, Pflicht; englisch optional) und Link (https; bei Artikeln Pflicht, bei Büchern optional), gespeichert
// als ein Baustein (app/leseliste.php). Erscheint auf /leseliste/ und im 3D-Raum (Zettel bei der Leselampe; die ersten fünf
// Bücher als Buchrücken). Bedienung wie „Lebenslauf“: ohne JavaScript, jeder Knopf sendet das ganze Formular und speichert
// sofort, Enter in einem Feld löst das unsichtbare „Speichern“ aus. JavaScript nur für Zeichenzähler und Rückfragen.
require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../../app/leseliste.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

/** Bezeichnung, Hinweis und Feldart je Feld (mehrzeilig = Textfeld; gespeichert wird trotzdem eine Zeile). */
const LESELISTE_ADMIN_FELDER = [
    'titel' => ['Titel', '', false],
    'autor' => ['Autor bzw. Quelle', 'Bei Büchern der Autor oder die Autorin, bei Artikeln die Quelle (z. B. Zeitung oder Blog).', false],
    'grund' => ['Warum lesenswert (deutsch)', 'Ein kurzer Satz. Zeilenumbrüche werden zu Leerzeichen.', true],
    'grund_en' => ['Warum lesenswert (englisch)', 'Kann leer bleiben. Wird erst mit der englischen Version angezeigt.', true],
    'link' => ['Link', 'Beginnt mit https://. Bei Artikeln Pflicht, bei Büchern optional. Öffnet auf der Seite in einem neuen Tab. Sonderzeichen im Link mit % kodieren.', false],
];

/** Ein Feld mit Bezeichnung, Hinweis, Zeichenzähler und Fehlermeldung (Satz-Felder als Textfeld, dort fügt Enter eine Zeile ein). */
function leseliste_admin_feld(string $feld, string $name, string $id, string $wert, ?string $fehler): string
{
    [$label, $hinweis, $lang] = LESELISTE_ADMIN_FELDER[$feld];
    $max = LESELISTE_FELDER[$feld];
    $beschreibt = trim(($hinweis !== '' ? $id . '-hinweis ' : '') . $id . '-status' . ($fehler !== null ? ' ' . $id . '-fehler' : ''));
    $attribute = 'id="' . h($id) . '" name="' . h($name) . '" maxlength="' . $max . '" data-zaehler aria-describedby="' . h($beschreibt) . '"'
        . ($fehler !== null ? ' aria-invalid="true"' : '');
    return '<div class="texte-feld' . ($lang ? ' lang' : '') . '">'
        . '<label for="' . h($id) . '">' . h($label) . '</label>'
        . ($hinweis !== '' ? '<p class="hint" id="' . h($id) . '-hinweis">' . h($hinweis) . '</p>' : '')
        . ($lang ? '<textarea ' . $attribute . ' rows="2">' . h($wert) . '</textarea>' : '<input type="text" ' . $attribute . ' value="' . h($wert) . '">')
        . '<p class="hint" id="' . h($id) . '-status"><span data-zaehlt="' . h($id) . '">' . mb_strlen($wert) . '</span> / ' . $max . ' Zeichen.</p>'
        . ($fehler !== null ? '<p class="notice error" id="' . h($id) . '-fehler">' . h($fehler) . '</p>' : '')
        . '</div>';
}

/** Auswahl des Typs (Buch oder Artikel); ein unbekannter Wert (nur bei verfälschter Eingabe) lässt keine Option gewählt, die Prüfung meldet ihn. */
function leseliste_admin_typ(string $name, string $id, string $wert, ?string $fehler): string
{
    $optionen = '';
    foreach (LESELISTE_TYPEN as $schluessel => $bezeichnung) {
        $optionen .= '<option value="' . h($schluessel) . '"' . ($schluessel === $wert ? ' selected' : '') . '>' . h($bezeichnung) . '</option>';
    }
    return '<div class="texte-feld"><label for="' . h($id) . '">Typ</label>'
        . '<select id="' . h($id) . '" name="' . h($name) . '"' . ($fehler !== null ? ' aria-invalid="true" aria-describedby="' . h($id) . '-fehler"' : '') . '>' . $optionen . '</select>'
        . ($fehler !== null ? '<p class="notice error" id="' . h($id) . '-fehler">' . h($fehler) . '</p>' : '')
        . '</div>';
}

/** onclick-Rückfrage: Text sicher als JavaScript-Zeichenkette im Attribut. */
function leseliste_admin_rueckfrage(string $frage): string
{
    return ' onclick="return confirm(' . h((string) json_encode($frage, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT)) . ')"';
}

$fehler = [];
$eingabe = null;
$speicherfehler = false;

if (request_method() === 'POST') {
    verify_csrf();
    $eingabe = leseliste_aus_formular($_POST);
    [, $fehler] = leseliste_pruefen($eingabe);
    if ($fehler === []) {
        try {
            leseliste_speichern($eingabe);
            redirect('/admin/leseliste/?gespeichert=1' . (leseliste_aktion_lesen($_POST['aktion'] ?? '') !== null ? '#eintraege' : ''));
        } catch (Throwable) {
            error_log('Leseliste: Speichern fehlgeschlagen');   // ohne Meldungstext und ohne Inhalte
            $speicherfehler = true;
        }
    }
}

[$gespeichert, $stand] = leseliste_aus_stand(leseliste_aus_db());
$liste = $eingabe['eintraege'] ?? $gespeichert;
$anzahl = count($liste);
admin_header('Leseliste');
?>
<?php if (isset($_GET['gespeichert'])): ?>
  <p class="notice" role="status">Gespeichert. <a href="<?= h(url_path('/leseliste/')) ?>" target="_blank" rel="noopener">Seite ansehen</a></p>
<?php endif; ?>
<?php if ($speicherfehler): ?>
  <p class="notice error" role="alert">Speichern nicht möglich: Die Datenbank ist nicht erreichbar oder die Migration 2026-11-25-schlicht-texte.sql fehlt.</p>
<?php endif; ?>
<?php if ($fehler !== []): ?>
  <p class="notice error" role="alert">Bitte die markierten Felder prüfen. Es wurde nichts gespeichert.</p>
<?php endif; ?>
<?php if ($stand === 'ungueltig'): ?>
  <p class="notice error" role="alert">Die gespeicherte Leseliste ist beschädigt; Seite und Raum zeigen „Die Leseliste folgt.“. Speichern ersetzt sie.</p>
<?php endif; ?>
<p class="hint texte-hinweis">Die Liste (Empfehlungen für Besucher) erscheint auf <a href="<?= h(url_path('/leseliste/')) ?>" target="_blank" rel="noopener">/leseliste/</a> und im 3D-Raum (Zettel bei der Leselampe; die ersten fünf Bücher stehen mit dem Titel auf den Buchrücken des Stapels, Artikel nur auf dem Zettel). Solange sie leer ist, steht dort „Die Leseliste folgt.“. Jeder Knopf (Speichern, Nach oben, Nach unten, Entfernen) speichert sofort alle Änderungen auf dieser Seite. Die Liste ist nach Typ geordnet (erst Bücher, dann Artikel); verschieben lässt sich ein Eintrag nur innerhalb seines Typs, den Typ wählen Sie im Feld „Typ“. Ein neuer Eintrag steht am Ende seines Typs. Artikel brauchen einen Link, bei Büchern ist er freiwillig; Links müssen mit https:// beginnen. Überschriften und Seitentitel ändern Sie unter <a href="<?= h(url_path('/admin/texte/?seite=leseliste')) ?>">Texte → Leseliste</a>.</p>
<form class="texte-form" method="post" action="<?= h(url_path('/admin/leseliste/')) ?>">
  <?= csrf_field() ?>
  <button type="submit" name="aktion" value="speichern" class="enter-speichert" tabindex="-1" aria-hidden="true">Speichern</button>
  <fieldset class="panel" id="eintraege"><legend>Einträge (<?= $anzahl ?> von <?= LESELISTE_HOECHSTENS ?>)</legend>
    <?php if (isset($fehler['eintraege'])): ?><p class="notice error" role="alert"><?= h($fehler['eintraege']) ?></p><?php endif; ?>
    <?php if ($anzahl < LESELISTE_HOECHSTENS): ?>
    <fieldset class="lebenslauf-eintrag lebenslauf-neu"><legend>Neuer Eintrag (erscheint am Ende seines Typs; leer lassen, wenn nichts dazukommt)</legend><div class="texte-felder">
      <?= leseliste_admin_typ('neu[typ]', 'neu-typ', 'buch', null) ?>
      <?php foreach (array_keys(LESELISTE_FELDER) as $feld): ?>
      <?= leseliste_admin_feld($feld, "neu[$feld]", "neu-$feld", '', null) ?>
      <?php endforeach; ?>
    </div></fieldset>
    <?php endif; ?>
    <?php foreach ($liste as $nr => $eintrag):
        $bezeichnung = 'Eintrag ' . ($nr + 1) . ($eintrag['titel'] !== '' ? ': ' . $eintrag['titel'] : '');
        $obenFrei = $nr > 0 && $liste[$nr - 1]['typ'] === $eintrag['typ'];
        $untenFrei = $nr < $anzahl - 1 && $liste[$nr + 1]['typ'] === $eintrag['typ']; ?>
    <fieldset class="lebenslauf-eintrag" id="<?= h("buch-$nr") ?>"><legend><?= h($bezeichnung) ?></legend><div class="texte-felder">
      <?= leseliste_admin_typ("e[$nr][typ]", "e-$nr-typ", $eintrag['typ'], $fehler["eintraege.$nr.typ"] ?? null) ?>
      <?php foreach (array_keys(LESELISTE_FELDER) as $feld): ?>
      <?= leseliste_admin_feld($feld, "e[$nr][$feld]", "e-$nr-$feld", $eintrag[$feld], $fehler["eintraege.$nr.$feld"] ?? null) ?>
      <?php endforeach; ?>
      </div>
      <div class="actions">
        <button type="submit" name="aktion" value="<?= h("hoch:$nr") ?>" class="secondary" aria-label="<?= h('Nach oben: ' . $bezeichnung) ?>"<?= $obenFrei ? '' : ' disabled' ?>>Nach oben</button>
        <button type="submit" name="aktion" value="<?= h("runter:$nr") ?>" class="secondary" aria-label="<?= h('Nach unten: ' . $bezeichnung) ?>"<?= $untenFrei ? '' : ' disabled' ?>>Nach unten</button>
        <button type="submit" name="aktion" value="<?= h("entfernen:$nr") ?>" class="secondary" aria-label="<?= h('Entfernen: ' . $bezeichnung) ?>"<?= leseliste_admin_rueckfrage('„' . $bezeichnung . '“ entfernen? Das wird sofort gespeichert, zusammen mit allen anderen Änderungen auf dieser Seite.') ?>>Entfernen</button>
      </div>
    </fieldset>
    <?php endforeach; ?>
    <?php if ($anzahl === 0): ?><p class="hint">Noch kein Eintrag. Mit „Neuer Eintrag“ oben beginnen.</p><?php endif; ?>
  </fieldset>
  <div class="speichern-leiste"><button type="submit" name="aktion" value="speichern">Speichern</button></div>
</form>
<script>
document.querySelectorAll('[data-zaehler]').forEach(f => {
  const z = document.querySelector('[data-zaehlt="' + f.id + '"]');
  f.addEventListener('input', () => { z.textContent = f.value.length; });
});
</script>
<?php
admin_footer();
