<?php
// php site/lokal/tests/settings_oeffentlich_test.php  ·  /api/public/site/ gibt nur freigegebene Gruppen aus (R4, Übergabe 01.12.2026), ohne Datenbank.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$alle = ['legal' => ['x' => 1], 'mail' => ['smtp_pass' => 'geheim'], 'seo' => ['t' => 2], 'site' => ['email' => 'a@b.at'], 'api' => ['key' => 'k']];
$aus = oeffentliche_settings($alle);
pruefe('nur site, seo, legal', array_keys($aus) === ['legal', 'seo', 'site'], json_encode(array_keys($aus)));
pruefe('Inhalte der freigegebenen Gruppen unverändert', $aus['site'] === ['email' => 'a@b.at'] && $aus['seo'] === ['t' => 2]);
pruefe('neue Gruppen (z. B. Schlüssel) nie öffentlich', !str_contains((string) json_encode($aus), 'geheim') && !isset($aus['api']));
pruefe('fehlende Gruppen bleiben weg, kein Fehler', oeffentliche_settings(['site' => []]) === ['site' => []]);
pruefe('Endpunkt nutzt den Filter', str_contains((string) file_get_contents(__DIR__ . '/../../api/public/site/index.php'), 'oeffentliche_settings(get_settings())'));
echo $fehler === 0 ? "ALLE OK\n" : "$fehler FEHLER\n";
exit($fehler === 0 ? 0 : 1);
