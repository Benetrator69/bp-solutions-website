<?php

declare(strict_types=1);

/** Inhalt von <main> der Seite /impressum/. $t: app/texte/impressum.php. Kurze Felder escaped, Abschnittstexte über recht_markdown(). */
function impressum_seite_html(array $t): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    $abschnitte = implode("\n\n", array_map(
        static fn (string $id): string => recht_abschnitt_html($t[recht_feld($id) . '_titel'], $t[recht_feld($id) . '_text']),
        RECHT_ABSCHNITTE['impressum']
    ));
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <h1>{$e('titel')}</h1>
    <p class="lead">{$e('einleitung')}</p>
  </div>

  <div class="rahmen recht">
    <p>{$e('stand')}</p>

{$abschnitte}
  </div>
</main>
HTML;
}

/** Inhalt von <main> der Seite /datenschutz/: Inhaltsverzeichnis aus den Abschnitten, Nummern und feste Sprungmarken. */
function datenschutz_seite_html(array $t): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    $verzeichnis = '';
    $abschnitte = [];
    foreach (RECHT_ABSCHNITTE['datenschutz'] as $i => $id) {
        $f = recht_feld($id);
        $verzeichnis .= '<li><a href="#' . h($id) . '">' . h($t[$f . '_verzeichnis']) . '</a></li>';   // ohne Leerraum dazwischen, wie bisher
        $abschnitte[] = recht_abschnitt_html(($i + 1) . '. ' . $t[$f . '_titel'], $t[$f . '_text'], $id);
    }
    $abschnitte = implode("\n\n", $abschnitte);
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <h1>{$e('titel')}</h1>
    <p class="lead">{$e('einleitung')}</p>
  </div>

  <nav class="rahmen recht-inhalt" aria-label="Inhalt der Datenschutzerklärung">
    <h2 class="nur-bildleser">{$e('inhalt_titel')}</h2>
    <ol role="list">{$verzeichnis}</ol>
  </nav>

  <div class="rahmen recht">
{$abschnitte}
  </div>
</main>
HTML;
}
