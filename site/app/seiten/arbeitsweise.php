<?php

declare(strict_types=1);

/** Inhalt von <main> der Seite /arbeitsweise/. $t: app/texte/arbeitsweise.php, $grundsaetze: leistungen_laden(). Alles escaped. */
function arbeitsweise_seite_html(array $t, array $grundsaetze): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    $liste = implode("\n", array_map(
        static fn (array $g): string => '        <li><h3>' . h($g['title']) . '</h3><p>' . h($g['description']) . '</p></li>',
        $grundsaetze
    ));
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <h1>{$e('titel')}</h1>
    <p class="lead">{$e('einleitung')}</p>
  </div>

  <section class="abschnitt" aria-labelledby="grundsaetze-titel">
    <div class="rahmen">
      <h2 id="grundsaetze-titel" class="abschnitt-kopf">{$e('grundsaetze_titel')}</h2>
      <ol class="grundsaetze" role="list">
{$liste}
      </ol>
    </div>
  </section>

  <section class="abschnitt abschnitt-sand" aria-labelledby="ablauf-titel">
    <div class="rahmen">
      <div class="abschnitt-kopf">
        <h2 id="ablauf-titel">{$e('ablauf_titel')}</h2>
        <p>{$e('ablauf_text')}</p>
      </div>
      <ol class="ablauf" role="list">
        <li><h3>{$e('schritt1_titel')}</h3><p>{$e('schritt1_text')}</p></li>
        <li><h3>{$e('schritt2_titel')}</h3><p>{$e('schritt2_text')}</p></li>
        <li><h3>{$e('schritt3_titel')}</h3><p>{$e('schritt3_text')}</p></li>
        <li><h3>{$e('schritt4_titel')}</h3><p>{$e('schritt4_text')}</p></li>
        <li><h3>{$e('schritt5_titel')}</h3><p>{$e('schritt5_text')}</p></li>
      </ol>
    </div>
  </section>

  <section class="abschnitt" aria-labelledby="blick-titel">
    <div class="rahmen">
      <div class="notiz">
        <h2 id="blick-titel" class="nur-bildleser">{$e('blick_titel')}</h2>
        <p>{$e('blick_text')}</p>
        <p><a class="mehr" href="/projekte/">{$e('blick_link')}</a></p>
      </div>
    </div>
  </section>
</main>
HTML;
}
