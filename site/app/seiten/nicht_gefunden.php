<?php

declare(strict_types=1);

/** Inhalt von <main> der Fehlerseite (404). $t: app/texte/nicht-gefunden.php. Alles escaped. */
function nicht_gefunden_html(array $t): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <p class="kicker">{$e('zeile')}</p>
    <h1>{$e('titel')}</h1>
    <p class="lead">{$e('einleitung')}</p>
    <div class="knopfreihe">
      <a class="knopf knopf-voll" href="/start/">{$e('knopf_start')}</a>
      <a class="knopf-link" href="/projekte/">{$e('link_projekte')}</a>
    </div>
  </div>
</main>
HTML;
}
