<?php

declare(strict_types=1);

// /projekte/marie/ – Projektseite der schlichten Version. Texte aus dem CMS (Admin „Texte“), sonst Vorgaben (app/texte/projekt-marie.php).
require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../../app/texte.php';
require_once __DIR__ . '/../../app/projekte.php';
require_once __DIR__ . '/../../app/seite.php';
require_once __DIR__ . '/../../app/seiten/projekt.php';

projekt_seite_senden('marie');
