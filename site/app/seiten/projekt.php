<?php

declare(strict_types=1);

/**
 * Inhalt von <main> einer Projektseite /projekte/<slug>/ (Markup wie bis 24.11.2026 aus lokal/projektseiten.mjs).
 * $t: Texte der Seite (app/texte/projekt-<slug>.php), $g: gemeinsame Texte (app/texte/projektseite.php),
 * $kopf: ['titel', 'satz', 'jahr'] aus projekt_kopf(). Bilddateien und Demo-Adresse aus projekte_fest(). Alles escaped.
 */
function projekt_seite_html(string $slug, array $t, array $g, array $kopf): string
{
    $p = projekte_fest()[$slug];
    $e = static fn (string $feld): string => h($t[$feld] ?? '');
    $ge = static fn (string $feld): string => h($g[$feld] ?? '');
    $titel = h($kopf['titel']);
    $satz = h($kopf['satz']);
    $jahr = h($kopf['jahr']);
    $abschnitt = static fn (string $ueberschrift, string $inhalt): string => "      <h2>$ueberschrift</h2>\n$inhalt\n";
    $punkte = '';
    for ($i = 1; isset($t['kann' . $i]); $i++) {
        $punkte .= '        <li>' . $e('kann' . $i) . "</li>\n";
    }
    $text = $abschnitt($ge('titel_worum'), '      <p>' . $e('einleitung') . '</p>')
        . $abschnitt($ge('titel_kann'), "      <ul>\n" . $punkte . '      </ul>')
        . $abschnitt($ge('titel_entstanden'), '      <p>' . $e('entstanden') . '</p>')
        . $abschnitt($ge('titel_stand'), '      <p>' . $e('stand') . '</p>');
    $merkmale = implode('', array_map(static fn (string $m): string => '<li>' . h($m) . '</li>', projekt_merkmale($t['merkmale'] ?? '')));
    $demo = $p['demo'] === null ? '' : "\n    <aside class=\"demo-kasten\" aria-labelledby=\"demo-titel\">\n"
        . '      <h2 id="demo-titel">' . $ge('titel_demo') . "</h2>\n"
        . '      <p>' . $e('demo_hinweis') . "</p>\n"
        . '      <p><a class="knopf knopf-voll" href="' . h($p['demo']) . '">' . $ge('knopf_demo') . "</a></p>\n"
        . '    </aside>';
    $bilder = '';
    foreach ($p['bilder'] as $i => $b) {
        $n = $i + 1;
        $bilder .= "\n        <figure class=\"bildschirm" . ($b['breite'] > $b['hoehe'] ? ' bildschirm-breit' : '') . "\">\n"
            . '          <img src="' . h($b['src']) . '" width="' . $b['breite'] . '" height="' . $b['hoehe']
            . '" loading="lazy" decoding="async" alt="' . $e("bild{$n}_alt") . "\">\n"
            . '          <figcaption class="leise">' . $e("bild{$n}_text") . "</figcaption>\n"
            . '        </figure>';
    }
    return <<<HTML
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <nav class="pfad" aria-label="Pfad"><a href="/projekte/">Projekte</a> <span aria-hidden="true">/</span> <span aria-current="page">{$titel}</span></nav>
    <h1>{$titel}</h1>
    <p class="lead">{$satz}</p>
    <dl class="eckdaten">
      <div><dt>Art</dt><dd>{$e('art')}</dd></div>
      <div><dt>Status</dt><dd>{$e('status')}</dd></div>
      <div><dt>Seit</dt><dd>{$jahr}</dd></div>
    </dl>
  </div>

  <section class="abschnitt" aria-label="Beschreibung">
    <div class="rahmen spalten">
    <div>
{$text}      <ul class="merkmale" role="list" aria-label="Merkmale">{$merkmale}</ul>
    </div>{$demo}
    </div>
  </section>

  <section class="abschnitt" aria-labelledby="bilder-titel">
    <div class="rahmen">
      <h2 id="bilder-titel">{$ge('titel_bilder')}</h2>
      <p class="leise">{$e('bild_hinweis')}</p>
      <div class="galerie">{$bilder}
      </div>
    </div>
  </section>

  <div class="rahmen">
    <p class="linie-oben"><a class="mehr mehr-zurueck" href="/projekte/">{$ge('link_alle')}</a></p>
  </div>
</main>
HTML;
}

/** Ganze Seite senden: Texte (CMS oder Vorgabe), Kopf aus der Tabelle projects (oder Rückfallwerte), Rahmen. */
function projekt_seite_senden(string $slug): void
{
    $seite = 'projekt-' . $slug;
    $t = texte_laden($seite);
    if (projekt_merkmale($t['merkmale']) === []) {   // z. B. nur Kommas gespeichert: nie eine leere Merkmal-Liste
        $t['merkmale'] = texte_liste($seite)['felder']['merkmale']['vorgabe'];
    }
    $kopf = projekt_kopf($slug, projekt_zeilen());
    send_security_headers();
    header('Content-Type: text/html; charset=utf-8');
    echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/projekte/' . $slug . '/')
        . projekt_seite_html($slug, $t, texte_laden('projektseite'), $kopf)
        . schlicht_seite_ende();
}
