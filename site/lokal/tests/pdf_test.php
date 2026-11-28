<?php
// php site/lokal/tests/pdf_test.php
declare(strict_types=1);
require __DIR__ . '/../../app/lebenslauf_pdf.php';

$d = sys_get_temp_dir() . '/pdf-test-' . bin2hex(random_bytes(3));
mkdir($d);
file_put_contents("$d/echt.pdf", "%PDF-1.7\n...");
file_put_contents("$d/html.pdf", "<!doctype html><p>404</p>");
file_put_contents("$d/leer.pdf", '');
$faelle = [
    ['echtes PDF', lebenslauf_pdf_vorhanden("$d/echt.pdf"), true],
    ['HTML mit .pdf-Endung', lebenslauf_pdf_vorhanden("$d/html.pdf"), false],
    ['leere Datei', lebenslauf_pdf_vorhanden("$d/leer.pdf"), false],
    ['fehlt', lebenslauf_pdf_vorhanden("$d/fehlt.pdf"), false],
];
$fehler = 0;
foreach ($faelle as [$name, $ist, $soll]) {
    echo ($ist === $soll ? 'ok   ' : 'FAIL ') . $name . "\n";
    $fehler += $ist === $soll ? 0 : 1;
}
exec('rm -rf ' . escapeshellarg($d));
exit($fehler ? 1 : 0);
