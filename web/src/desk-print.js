// R2 (C3): eigener Aufdruck der Schreibtischunterlage, „Excel-Spickzettel“. Eigenes Layout in Palettenfarben, kein
// Nachbau einer fremden Infografik. Inhalt und Lage (Anteile der Druckfläche, x nach rechts, y nach hinten = oben im
// Bild; Anteile ab der linken oberen Ecke, oben = hinten) stehen hier, gezeichnet wird in desk-materials.js. Die Mitte bleibt frei: dort liegen Tastatur und Handballenauflage.
import {PALETTE as P} from './surfaces.js';

export const CHEATSHEET = {
  title: 'EXCEL SPICKZETTEL',
  subtitle: 'die Formeln, die man immer wieder sucht',
  boxes: [
    {title: 'GRUNDFUNKTIONEN', color: P.tuerkis, rect: [.01, .03, .20, .46], rows: [
      ['=SUMME(A1:A9)', 'addiert'], ['=MITTELWERT(…)', 'Durchschnitt'], ['=ANZAHL(…)', 'zählt Zahlen'], ['=WENN(B2>0;"ja";"nein")', '']]},
    {title: 'NACHSCHLAGEN', color: P.magenta, rect: [.01, .52, .20, .45], rows: [
      ['=SVERWEIS(W;Ber;2;FALSCH)', ''], ['=XVERWEIS(W;Suche;Erg)', ''], ['=INDEX(…;VERGLEICH(…))', '']]},
    {title: 'TEXT', color: P.sonnengelb, rect: [.76, .64, .23, .33], rows: [
      ['=LINKS(A2;3)', 'Anfang'], ['=RECHTS(A2;4)', 'Ende'], ['=VERKETTEN(A2;" ";B2)', '']]},
    {title: 'DATUM', color: P.gebranntesOrange, rect: [.76, .03, .23, .30], rows: [
      ['=HEUTE()', 'heutiges Datum'], ['=DATEDIF(A2;B2;"M")', 'Monate'], ['=HEUTE()-A2', 'Tage seit']]},
    {title: 'PIVOT IN 4 ZÜGEN', color: P.oliv, rect: [.235, .14, .51, .125], rows: [
      ['1 markieren › 2 Einfügen › PivotTable', ''], ['3 Felder ziehen › 4 Werte: Summe', '']]},
    {title: 'TASTENKÜRZEL', color: P.nachtblau, rect: [.235, .835, .51, .14], rows: [
      ['Strg+C / Strg+V kopieren · Strg+Z zurück', ''], ['Strg+Shift+L  Filter an/aus', '']]},
  ],
};

export const NOTE_LINE = 'Schreib mir';
