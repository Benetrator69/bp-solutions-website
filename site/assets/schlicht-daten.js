// Maskieren von Text für HTML, genutzt von lokal/lebenslauf-pdf.mjs.
// Projektkarten und Status erzeugt seit Schlicht-CMS Teil 2 der Server (app/projekte.php).
const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const esc = t => String(t ?? '').replace(/[&<>"']/g, z => ESC[z]);
