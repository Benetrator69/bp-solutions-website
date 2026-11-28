<?php

declare(strict_types=1);

/**
 * Inhalt von <main> der Startseite. $t: Feldname → Text (app/texte/start.php), $karten: projekt_karten() (app/projekte.php).
 * Alle Texte escaped.
 */
function start_seite_html(array $t, array $karten): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    return <<<HTML
<main id="inhalt">
  <section class="rahmen einstieg" aria-labelledby="titel">
    <p class="einstieg-zeile">{$e('zeile')}</p>
    <h1 id="titel"><span>{$e('name1')}</span> <span>{$e('name2')}</span></h1>
    <ul class="einstieg-punkte" role="list">
      <li>{$e('punkt1')}</li>
      <li>{$e('punkt2')}</li>
      <li>{$e('punkt3')}</li>
    </ul>
    <p class="lead">{$e('einleitung')}</p>
    <p class="leise">{$e('absatz')}</p>
    <div class="knopfreihe">
      <a class="knopf knopf-voll" href="/projekte/">{$e('knopf_projekte')}</a>
      <a class="knopf-link" href="/kontakt/">{$e('knopf_kontakt')}</a>
    </div>
  </section>

HTML
    . start_seite_projekte($e, $karten)
    . <<<HTML

  <section class="abschnitt-sand" aria-labelledby="weiter-titel">
    <div class="rahmen">
      <h2 id="weiter-titel" class="abschnitt-kopf">{$e('weiter_titel')}</h2>
      <ul class="karten" role="list">
        <li>
          <article class="karte">
            <h3><a href="/lebenslauf/">{$e('lebenslauf_titel')}</a></h3>
            <p>{$e('lebenslauf_text')}</p>
            <p class="weiter" aria-hidden="true">{$e('lebenslauf_weiter')}</p>
          </article>
        </li>
        <li>
          <article class="karte">
            <h3><a href="/kontakt/">{$e('kontakt_titel')}</a></h3>
            <p>{$e('kontakt_text')}</p>
            <p class="weiter" aria-hidden="true">{$e('kontakt_weiter')}</p>
          </article>
        </li>
      </ul>
    </div>
  </section>
</main>
HTML;
}

function start_seite_projekte(callable $e, array $karten): string
{
    $liste = projekt_karten_html($karten, 3);
    return <<<HTML
  <section class="abschnitt" aria-labelledby="projekte-titel">
    <div class="rahmen">
      <div class="abschnitt-kopf">
        <h2 id="projekte-titel">{$e('projekte_titel')}</h2>
        <p>{$e('projekte_text')}</p>
      </div>
      <ul class="karten" role="list">
{$liste}
      </ul>
      <p class="linie-oben"><a class="mehr" href="/projekte/">{$e('projekte_mehr')}</a></p>
    </div>
  </section>
HTML;
}
