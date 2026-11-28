<?php

declare(strict_types=1);

/**
 * Inhalt von <main> der Seite /lebenslauf/. $t: Texte (app/texte/lebenslauf.php), $cv: lebenslauf_laden() (app/lebenslauf.php).
 * Alles escaped; Zeitraum über lebenslauf_zeitraum_html() (<time datetime>). Leerraum wie auf der früheren statischen Seite
 * (abgesichert durch main_roh() im Test): zwischen den <li> der Kenntnisse und Sprachen steht keiner.
 * Fest im Code: PDF-Knopf und -Hinweis (assets/schlicht.js tauscht sie gegen den Download-Link, sobald /lebenslauf.pdf ein
 * PDF ist) und die E-Mail-Adresse im Abschnitt Kontakt.
 */
function lebenslauf_seite_html(array $t, array $cv): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    $name = h($cv['name']);
    $profil = h($cv['profil']);
    $beruf = lebenslauf_eintraege_html($cv['beruf']);
    $ausbildung = lebenslauf_eintraege_html($cv['ausbildung']);
    $kenntnisse = implode('', array_map(static fn (array $g): string => "\n        <div>\n          <h3>" . h($g['gruppe']) . "</h3>\n"
        . '          <ul class="merkmale" role="list">' . implode('', array_map(static fn (string $b): string => '<li>' . h($b) . '</li>', lebenslauf_begriffe($g['punkte']))) . "</ul>\n"
        . '        </div>', $cv['kenntnisse']));
    $sprachen = implode('', array_map(static fn (array $s): string => '<li><strong>' . h($s['sprache']) . '</strong> · ' . h($s['niveau']) . '</li>', $cv['sprachen']));
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <h1>{$e('titel')}</h1>
    <p class="lead" data-cv-name>{$name}</p>
  </div>

  <section class="abschnitt abschnitt-erst" aria-labelledby="cv-profil">
    <div class="rahmen cv-block">
      <h2 id="cv-profil">{$e('profil_titel')}</h2>
      <div>
        <p class="lead">{$profil}</p>
        <div class="knopfreihe">
          <button class="knopf knopf-rand" type="button" disabled data-pdf>PDF folgt</button>
        </div>
        <p class="hinweis-klein" data-pdf-hinweis>PDF folgt: Die Datei liegt noch nicht auf dieser Seite.</p>
      </div>
    </div>
  </section>

  <section class="abschnitt" aria-labelledby="cv-beruf">
    <div class="rahmen cv-block">
      <h2 id="cv-beruf">{$e('beruf_titel')}</h2>
      <ul class="cv-liste" role="list">{$beruf}
      </ul>
    </div>
  </section>

  <section class="abschnitt" aria-labelledby="cv-ausbildung">
    <div class="rahmen cv-block">
      <h2 id="cv-ausbildung">{$e('ausbildung_titel')}</h2>
      <ul class="cv-liste" role="list">{$ausbildung}
      </ul>
    </div>
  </section>

  <section class="abschnitt" aria-labelledby="cv-kenntnisse">
    <div class="rahmen cv-block">
      <h2 id="cv-kenntnisse">{$e('kenntnisse_titel')}</h2>
      <div class="cv-gruppen">{$kenntnisse}
      </div>
    </div>
  </section>

  <section class="abschnitt" aria-labelledby="cv-sprachen">
    <div class="rahmen cv-block">
      <h2 id="cv-sprachen">{$e('sprachen_titel')}</h2>
      <ul class="cv-kurz" role="list">{$sprachen}</ul>
    </div>
  </section>

  <section class="abschnitt" aria-labelledby="cv-kontakt">
    <div class="rahmen cv-block">
      <h2 id="cv-kontakt">{$e('kontakt_titel')}</h2>
      <ul class="cv-kurz" role="list">
        <li>E-Mail: <a href="mailto:office@bp-solutions.at">office@bp-solutions.at</a></li>
        <li>{$e('kontakt_ort')}</li>
        <li><a href="/kontakt/">{$e('kontakt_link')}</a></li>
      </ul>
    </div>
  </section>
</main>
HTML;
}

/** Einträge von Berufserfahrung bzw. Ausbildung; Organisation und Beschreibung entfallen, wenn leer. */
function lebenslauf_eintraege_html(array $eintraege): string
{
    return implode('', array_map(static fn (array $e): string => "\n        <li class=\"cv-eintrag\">\n"
        . '          <p class="cv-zeit">' . lebenslauf_zeitraum_html($e['zeitraum']) . "</p>\n"
        . "          <div>\n"
        . '            <h3>' . h($e['titel']) . "</h3>\n"
        . ($e['organisation'] !== '' ? '            <p class="cv-org">' . h($e['organisation']) . "</p>\n" : '')
        . ($e['text'] !== '' ? '            <p>' . h($e['text']) . "</p>\n" : '')
        . "          </div>\n"
        . '        </li>', $eintraege));
}
