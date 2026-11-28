<?php

declare(strict_types=1);

/** Inhalt von <main> der Projektübersicht /projekte/. $t: app/texte/projekte.php, $karten: projekt_karten(). Alles escaped. */
function projekte_seite_html(array $t, array $karten): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    $liste = projekt_karten_html($karten, 2, $t['karten_weiter'] ?? '');
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <h1>{$e('titel')}</h1>
    <p class="lead">{$e('einleitung')}</p>
  </div>

  <section class="abschnitt" aria-label="Apps">
    <div class="rahmen">
      <ul class="karten" role="list">
{$liste}
      </ul>
    </div>
  </section>

</main>
HTML;
}
