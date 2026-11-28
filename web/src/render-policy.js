// W8: Leistung am Handy ohne Verlust am Desktop. Reine Entscheidungen, die main.js und navigation.js benutzen.
export const PHONE_MAX_RATIO = 1.5;   // Handys haben oft 3 Bildpunkte je CSS-Pixel; 1,5 spart gegenüber 2 etwa 44 % der Pixel bei kaum sichtbarem Unterschied
export const DESKTOP_MAX_RATIO = 2;
export const PHONE_MAX_WIDTH = 650;

export const pixelRatioFor = ({devicePixelRatio, phone}) => Math.min(devicePixelRatio || 1, phone ? PHONE_MAX_RATIO : DESKTOP_MAX_RATIO);
export const isPhoneLayout = ({width, coarse}) => Boolean(coarse) && width < PHONE_MAX_WIDTH;
// Chat (0), Desktop (1) und Handy-Simulator (2) überdecken den Raum auf schmalen Bildschirmen vollständig und undurchsichtig.
export const roomCovered = ({openIndex, width}) => width < PHONE_MAX_WIDTH && openIndex >= 0 && openIndex <= 2;
// W9: kleines Touch-Gerät in beliebiger Lage (kürzere Seite unter 650 px): Pixeldeckel wie am Handy, auch im Querformat.
export const smallTouch = ({width, height, coarse}) => Boolean(coarse) && Math.min(width, height) < PHONE_MAX_WIDTH;
