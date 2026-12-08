<?php

declare(strict_types=1);

/**
 * Inhalt von <main> der Seite /leseliste/. $t: Texte (app/texte/leseliste.php), $eintraege: leseliste_laden() (app/leseliste.php,
 * nach Typ gruppiert: Bücher, dann Artikel). Alles escaped; ein Link wird nur ausgegeben, wenn er mit „https://“ beginnt
 * (die Prüfung steckt in leseliste_pruefen(); hier zusätzlich, falls die Vorlage je andere Daten bekommt), immer mit
 * target="_blank" rel="noopener noreferrer". Keine weiteren Attribute aus Eingaben. Ohne Einträge steht der Leertext.
 * Klassen wie auf /lebenslauf/ (cv-block, cv-liste), dazu lese-eintrag und lese-autor (assets/schlicht.css).
 */
function leseliste_seite_html(array $t, array $eintraege): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    $titelFeld = ['buch' => 'buecher_titel', 'artikel' => 'artikel_titel'];
    $gruppen = '';
    foreach (array_keys(LESELISTE_TYPEN) as $typ) {
        $punkte = implode('', array_map(static function (array $x): string {
            $titel = h($x['titel']);
            $link = (string) ($x['link'] ?? '');
            if ($link !== '' && leseliste_link_fehler($link, false) === null) {   // zweite, gleich strenge Prüfung wie beim Speichern
                $titel = '<a href="' . h($link) . '" target="_blank" rel="noopener noreferrer">' . $titel . '</a>';
            }
            return "\n        <li class=\"lese-eintrag\">\n"
                . '          <h3>' . $titel . "</h3>\n"
                . '          <p class="lese-autor">' . h($x['autor']) . "</p>\n"
                . '          <p>' . h($x['grund']) . "</p>\n"
                . '        </li>';
        }, array_filter($eintraege, static fn (array $x): bool => $x['typ'] === $typ)));
        if ($punkte === '') {
            continue;
        }
        $gruppen .= "\n  <section class=\"abschnitt\" aria-labelledby=\"leseliste-{$typ}\">\n"
            . "    <div class=\"rahmen cv-block\">\n"
            . '      <h2 id="leseliste-' . $typ . '">' . $e($titelFeld[$typ]) . "</h2>\n"
            . '      <ul class="cv-liste" role="list">' . $punkte . "\n      </ul>\n"
            . "    </div>\n  </section>\n";
    }
    if ($gruppen === '') {
        $gruppen = "\n  <section class=\"abschnitt abschnitt-erst\">\n    <div class=\"rahmen\">\n      <p class=\"lead\">{$e('leer')}</p>\n    </div>\n  </section>\n";
    }
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <h1>{$e('titel')}</h1>
    <p class="lead">{$e('einleitung')}</p>
  </div>
{$gruppen}</main>
HTML;
}
