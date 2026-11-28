// Dinge, die im Raummodell noch stecken, aber nicht mehr gezeigt werden (Wunsch des Nutzers). Beim nächsten
// Blender-Durchgang werden sie an der Quelle entfernt (room_details.py), dann kann der Eintrag hier weg.
const REMOVED = [/^sticky_note(\.?\d{3})?$/];   // vier Haftnotizen vor den Bildschirmen (19.11.2026)
export const isRemovedObject = name => REMOVED.some(pattern => pattern.test(name));
