// Inhalt des Lebenslauf-Buchs (W6). Nur Fakten aus der bisherigen Lebenslauf-Seite (L) und den Angaben des Chat-Assistenten (P);
// nichts erfunden. Der Text bleibt neutral (kein „du“).
const L = 'lebenslauf.html', P = 'chat_persona.php';
export const CV = {
  name: 'Benedikt Raphael Pirker, BSc',
  // L (Profil) und P (Fakten): Rolle, Studium, Schwerpunkt
  profile: 'Demo & Stock Specialist bei Mercedes-Benz Österreich, daneben Master in Data Science an der Universität Salzburg. Schwerpunkt: Daten, KI und die Automatisierung manueller Abläufe.',
  profileSource: `${L}, ${P}`,
  experience: [
    {period: '01/2024 – heute', title: 'Demo & Stock Specialist', org: 'Mercedes-Benz Österreich GmbH', source: `${L}, ${P}`,
      text: 'Management der gesamten Vorführwagenflotte in Österreich. Reporting, Datenaufbereitung, strategische Planung und Systemverantwortung. Automatisierung manueller Kontroll- und Reportingabläufe.'},
    {period: '02/2023 – 08/2023', title: 'Praktikum Marketing', org: 'Porsche Holding GmbH (Škoda Österreich)', source: `${L}, ${P}`,
      text: 'Marketingkommunikation, Handelsmarketing, CRM und Sponsoring. Planung und Umsetzung österreichweiter Marketingprojekte.'},
    {period: '05/2022 – 01/2024', title: 'Kaufmännischer Angestellter (Teilzeit)', org: 'Alfred Gerold Pirker e.U.', source: `${L}, ${P}`,
      text: 'Laufende Buchhaltung und Rechnungslegung.'},
    {period: '2014 – 2022', title: 'Ferialpraktika', org: 'u. a. Porsche Holding, Palfinger, Strabag, Post AG', source: `${L}, ${P}`,
      text: 'Distribution, Assistenz Einkauf, Bauassistenz und Festivallogistik.'},
  ],
  education: [
    {period: '03/2026 – heute', title: 'Master Wirtschaftswissenschaften / Data Science', org: 'Paris Lodron Universität Salzburg', source: `${L}, ${P}`, text: 'Neben dem Vollzeitjob.'},
    {period: '10/2019 – 06/2023', title: 'Bachelor Betriebswirtschaftslehre', org: 'Wirtschaftsuniversität Wien', source: `${L}, ${P}`,
      text: 'Spezialisierung Marketing-Management. Bachelorarbeit: Personal Branding im Profifußball.'},
    {period: '09/2010 – 06/2018', title: 'Matura', org: 'Privatgymnasium der Herz-Jesu-Missionare', source: L, text: 'Humanistischer Zweig.'},
  ],
  skills: [   // L (Fähigkeiten), P (Kenntnisse)
    {group: 'Daten & Analyse', items: ['SQL', 'Python', 'R', 'Power BI']},
    {group: 'Systeme & Tools', items: ['SAP', 'MS Office (VBA)']},
    {group: 'KI & Automatisierung', items: ['Claude', 'ChatGPT', 'Gemini', 'KI-Agenten', 'Prozessautomatisierung']},
  ],
  languages: [{name: 'Deutsch', level: 'Muttersprache'}, {name: 'Englisch', level: 'fließend'}],   // L, P
  contact: {mail: 'office@bp-solutions.at', place: 'Österreich'},                                    // L, P
};

// Doppelseite: links Profil und Berufserfahrung, rechts Ausbildung, Kenntnisse, Sprachen, Kontakt.
export const cvPages = () => [['profile', 'experience'], ['education', 'skills', 'languages', 'contact']];

// „10/2019 – 06/2023“ → Teile für <time datetime>; „heute“ hat kein Datum.
export function periodParts(period) {
  return period.split('–').map(s => s.trim()).map(text => {
    const m = /^(\d{2})\/(\d{4})$/.exec(text);
    if (m) return {text, datetime: `${m[2]}-${m[1]}`};
    if (/^\d{4}$/.test(text)) return {text, datetime: text};
    return {text};
  });
}

// Das PDF liefert der Nutzer später. Bis dahin ist der Knopf sichtbar, aber deaktiviert.
export const PDF_PENDING_TEXT = 'PDF folgt: Die Datei liegt noch nicht auf dieser Seite.';
export const pdfReachable = ({status, contentType = ''} = {}) => status === 200 && /application\/pdf/i.test(contentType);
