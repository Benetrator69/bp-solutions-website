<?php

declare(strict_types=1);

/**
 * Inhalt von <main> der Seite /kontakt/. $t: app/texte/kontakt.php. Alles escaped.
 * Formular-Markup, Beschriftungen und data-kontakt-*-Marken (für assets/kontakt.js) bleiben unverändert im Code.
 */
function kontakt_seite_html(array $t): string
{
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <h1>{$e('titel')}</h1>
    <p class="lead">{$e('einleitung')}</p>
  </div>

  <section class="abschnitt abschnitt-erst" aria-labelledby="formular-titel">
    <div class="rahmen spalten">
      <div>
        <h2 id="formular-titel" class="nur-bildleser">{$e('formular_titel')}</h2>
        <noscript><p class="notiz">Das Formular braucht JavaScript. Bitte schreiben Sie direkt an <a href="mailto:office@bp-solutions.at">office@bp-solutions.at</a>.</p></noscript>
        <form class="kontakt-formular" data-kontakt-formular novalidate>
          <div class="feld">
            <label for="kontakt-name">Name</label>
            <input id="kontakt-name" name="name" type="text" maxlength="100" autocomplete="name" required aria-describedby="kontakt-name-fehler">
            <p class="fehler" id="kontakt-name-fehler" hidden></p>
          </div>
          <div class="feld">
            <label for="kontakt-email">E-Mail</label>
            <input id="kontakt-email" name="email" type="email" maxlength="254" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required aria-describedby="kontakt-email-fehler">
            <p class="fehler" id="kontakt-email-fehler" hidden></p>
          </div>
          <div class="feld">
            <label for="kontakt-message">Nachricht</label>
            <textarea id="kontakt-message" name="message" rows="7" maxlength="2000" required aria-describedby="kontakt-message-fehler kontakt-zaehler"></textarea>
            <p class="hinweis" id="kontakt-zaehler" data-kontakt-zaehler aria-live="off">2000 Zeichen übrig</p>
            <p class="fehler" id="kontakt-message-fehler" hidden></p>
          </div>
          <div class="honigtopf" aria-hidden="true">
            <label for="kontakt-website">Website (bitte leer lassen)</label>
            <input id="kontakt-website" name="website" type="text" tabindex="-1" autocomplete="off">
          </div>
          <p class="hinweis-klein">Die Angaben werden nur zur Beantwortung der Nachricht verwendet. <a href="/datenschutz/">Datenschutz</a></p>
          <div class="knopfreihe">
            <button class="knopf knopf-voll" type="submit">{$e('knopf_senden')}</button>
          </div>
          <p class="kontakt-status" data-kontakt-status role="status"></p>
          <p class="kontakt-status" data-kontakt-alarm role="alert"></p>
        </form>
        <div class="kontakt-fertig" data-kontakt-fertig tabindex="-1" hidden>
          <h2>{$e('danke_titel')}</h2>
          <p>{$e('danke_text')}</p>
          <p><button class="knopf knopf-rand" type="button" data-kontakt-neu>{$e('knopf_neu')}</button></p>
        </div>
      </div>
      <aside class="demo-kasten" aria-labelledby="direkt-titel">
        <h2 id="direkt-titel">{$e('direkt_titel')}</h2>
        <p>E-Mail: <a href="mailto:office@bp-solutions.at" data-cms-email>office@bp-solutions.at</a></p>
        <dl class="kontakt-fakten">
          <div><dt>Schwerpunkt</dt><dd>{$e('schwerpunkt')}</dd></div>
          <div><dt>Standort</dt><dd>{$e('standort')}</dd></div>
          <div><dt>Antwort</dt><dd>{$e('antwort')}</dd></div>
        </dl>
      </aside>
    </div>
  </section>
</main>
HTML;
}

/** Skript des Formulars, im Kopf direkt vor </head> wie bis 24.11.2026. */
const KONTAKT_KOPF = '<script type="module" src="/assets/kontakt.js"></script>';
