// Markiert, dass JavaScript läuft (Handy-Menü). Als eigene Datei statt Inline-Skript, damit eine
// Content-Security-Policy ohne 'unsafe-inline' für Skripte möglich ist. Synchron im <head> geladen.
document.documentElement.classList.add('js');

// Übergang aus dem Raum (web/src/seitenwechsel.js setzt den Schlüssel): Seite blendet weich ein, nur einmal.
try {
  if (sessionStorage.getItem('bp-wechsel') === '1') {
    sessionStorage.removeItem('bp-wechsel');
    document.documentElement.classList.add('wechsel-ein');
    // Sicherung: Läuft die Animation nicht (z. B. Hintergrund-Tab), ist die Seite nach spätestens 1 s trotzdem sichtbar.
    setTimeout(function () { document.documentElement.classList.remove('wechsel-ein'); }, 1000);
  }
} catch (e) { /* ohne Speicher: normales Laden */ }
