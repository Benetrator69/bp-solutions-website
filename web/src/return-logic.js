// D: Gummiband und „vom Platz weg“. Zurück nur, wenn der letzte Schritt gestoppt wurde.
export const RETURN = {afterMs: 1500, tol: 0.15, heightTol: 0.01};
export const shouldReturn = ({stuck, idleMs, doorOpen}) => Boolean(stuck && !doorOpen && idleMs >= RETURN.afterMs);
export const offSpot = (p, spot) => Math.hypot(p.x - spot.x, p.z - spot.z) > RETURN.tol || Math.abs(p.y - spot.y) > RETURN.heightTol;
