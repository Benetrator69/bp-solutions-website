// Block B „Rückwand“: neue Motive auf den bestehenden Bildflächen (bw_art_<kind>). Die Objektnamen bleiben, damit
// Rahmen, Schiefe (formen.py) und die Vergilbung in surfaces.js (notes/memo/ticket) weiter greifen. Ein GLB mit
// Block B enthält das leere Markerobjekt BLOCK_B_MARKER (build_room.py --rueckwand).
export const BLOCK_B_MARKER = 'bw_block_b';
const BLOCK_B = {
  mountains: 'gaisberg', botanical: 'chart', record: 'tactics', moon: 'oldtimer',
  sketch: 'app', notes: 'training', polaroid: 'timesheet', memo: 'flashcard', postcard: 'lake_postcard',
};
// Schriftzug auf dem Schal (Fläche bw_art_lfc gibt es nur mit Block B).
export const motifFor = (kind, blockB) => (blockB && BLOCK_B[kind]) || kind;
