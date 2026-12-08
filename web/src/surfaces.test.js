import test from 'node:test';
import assert from 'node:assert/strict';
import {surfacesRequested, surfaceLevel, surfaceRule, skipsSurface, PALETTE, SCARF_RED, LEAF_LIGHT, LEAF_DEEP, BACK_WALL_COLOR, BACK_WALL_LIGHT} from './surfaces.js';
import {displayColor, hexToLinear} from './lit-color.js';
import {PARKETT} from './parkett.js';

test('Oberflächen Stufe 3 ist Standard, ?flaechen=0 schaltet sie ab, 1 und 2 bleiben möglich', () => {
  assert.equal(surfaceLevel(''), 3);
  assert.equal(surfaceLevel('?licht=gebacken'), 3);
  assert.equal(surfaceLevel('?flaechen=1'), 1);
  assert.equal(surfaceLevel('?flaechen=2&view=desk'), 2);
  assert.equal(surfaceLevel('?flaechen=3'), 3);
  assert.equal(surfaceLevel('?flaechen=0'), 0);
  assert.equal(surfaceLevel('?flaechen=4'), 3);
  assert.equal(surfaceLevel('?flaechen=abc'), 3);
  assert.equal(surfacesRequested(''), true);
  assert.equal(surfacesRequested('?flaechen=2'), true);
  assert.equal(surfacesRequested('?flaechen=0'), false);
});

test('große Flächen bekommen ihre Abendgold-Rolle', () => {
  // L1: Die Rückwand bekommt eine ausgeglichene Grundfarbe, die unter dem gebackenen Tageslicht wie Rostbraun aussieht
  assert.equal(surfaceRule('wall_back', 'bw_plaster').color, BACK_WALL_COLOR);
  assert.equal(surfaceRule('w_front.001', 'cream').color, PALETTE.pfirsich);
  assert.equal(surfaceRule('ceiling', 'ceiling').color, PALETTE.creme);
  assert.equal(surfaceRule('floor', 'floor').color, PARKETT.base);   // R1: Fischgrät-Parkett, Honig bis Kastanie
  assert.equal(surfaceRule('desk_top', 'wood').color, PALETTE.bernstein);
  assert.equal(surfaceRule('bw_top_shelf', 'bw_walnut').color, PALETTE.nussholz);
});

test('Objektname schlägt Materialname (Tastenkappen bleiben keine Wand)', () => {
  assert.notEqual(surfaceRule('keycap003', 'cream').surface, 'plaster');
  assert.equal(surfaceRule('keycap004', 'wood').color, PALETTE.bernstein);
  assert.equal(surfaceRule('keycap.003', 'cream').color, PALETTE.creme);
});

test('je Holzton eine eigene Textur', () => {
  const kinds = ['desk_top', 'floor', 'bw_top_shelf'].map((n, i) => surfaceRule(n, ['wood', 'floor', 'bw_walnut'][i]).surface);
  assert.equal(new Set(kinds).size, 3);
});

test('kein reines Schwarz oder Weiß in der Palette', () => {
  for (const value of Object.values(PALETTE)) assert.ok(!['#000000', '#ffffff'].includes(value.toLowerCase()), value);
});

test('Leuchtflächen, Bilder und Landschaft bleiben unberührt', () => {
  assert.equal(surfaceRule('bulb.003', 'fairy'), null);
  assert.equal(surfaceRule('lake_hills', 'lake_hills'), null);
  assert.equal(surfaceRule('bw_art_moon', 'bw_paper', {hasMap: true}), null);
});

test('Block B: neue Rückwand-Materialien bekommen Palettenfarben', () => {
  assert.equal(surfaceRule('bw_scarf_stripe', 'bw_scarf_a').color, SCARF_RED);   // Nachbesserung: Rot/Weiß (Fanschal)
  assert.equal(surfaceRule('bw_scarf_stripe.003', 'bw_scarf_b').color, PALETTE.creme);
  assert.equal(surfaceRule('bw_globe_ball', 'bw_globe_sea').color, PALETTE.tuerkis);
  assert.equal(surfaceRule('bw_car_body', 'bw_car').color, PALETTE.weinrot);
  assert.equal(surfaceRule('bw_cap_crown', 'bw_cap').color, PALETTE.sonnengelb);   // Abschluss: heller, hebt sich von der Lochplatte ab
  assert.equal(surfaceRule('bw_medal_ribbon', 'bw_ribbon').color, PALETTE.magenta);
  // Messingfiguren und Fuß aus bestehenden Materialien
  assert.equal(surfaceRule('bw_bull_body', 'brass').metal, .55);
  assert.equal(surfaceRule('bw_figure_base', 'bw_walnut').color, PALETTE.nussholz);
});

test('Block B Nachbesserung: kräftiges Schalrot, helle Blattspitzen, Hängepflanzen über Materialregeln', () => {
  assert.match(SCARF_RED, /^#[0-9A-F]{6}$/);
  assert.notEqual(SCARF_RED, PALETTE.weinrot);
  assert.equal(surfaceRule('bw_ivy_1', 'bw_leaf_light').color, LEAF_LIGHT);
  assert.equal(surfaceRule('bw_ivy_2', 'leaf_dark').color, LEAF_DEEP);   // Abschluss: heller als Tannengrün, hebt sich vom Rostbraun ab
  assert.notEqual(LEAF_DEEP, PALETTE.tannengruen);
  assert.equal(surfaceRule('bw_bloom', 'bw_bloom_orange').color, PALETTE.gebranntesOrange);
  assert.equal(surfaceRule('bw_bloom.002', 'bw_bloom_magenta').color, PALETTE.magenta);
  assert.equal(surfaceRule('bw_gamepad_body', 'white').color, PALETTE.creme);
});

test('Hängepflanzen-Blätter matt (kein silbriger Glanz), andere Pflanzen unverändert', () => {
  assert.equal(surfaceRule('bw_ivy_1', 'leaf').rough, .9);
  assert.equal(surfaceRule('bw_ivy', 'leaf_dark').rough, .9);
  assert.equal(surfaceRule('bw_bloom_2', 'bw_leaf_light').rough, .9);
  assert.equal(surfaceRule('leaf.003', 'leaf').rough, undefined);
});

test('Abschluss Rückwand: Schraubglas glasig, Kaktus grün, Stiftebecher', () => {
  const glass = surfaceRule('bw_glass_jar', 'bw_glass');
  assert.equal(glass.color, PALETTE.creme);
  assert.ok(glass.rough < .2);
  assert.equal(surfaceRule('bw_cactus', 'leaf').color, PALETTE.oliv);
  assert.equal(surfaceRule('bw_pen_cup', 'bw_olive').color, PALETTE.tannengruen);
});

test('R1 Hülle: Balken, Tür und Zarge in Nussholz mit Maserung, Beschläge Messing', () => {
  for (const name of ['ceiling_beam', 'ceiling_beam.001', 'door_casing.002', 'door_jamb', 'door_stop', 'interactive_door'])
    assert.deepEqual([surfaceRule(name, 'walnut_door').color, surfaceRule(name, 'walnut_door').surface], [PALETTE.nussholz, 'walnut'], name);
  assert.equal(surfaceRule('door_handle', 'brass').metal, .55);
  assert.equal(surfaceRule('door_hinge.001', 'brass').metal, .55);
});

test('anklickbare Dinge aus dem Raum bekommen Farbe, nur Bildschirmflächen aus dem Browser nicht', () => {
  for (const name of ['interactive_door', 'interactive_football', 'interactive_climbing_shoes', 'interactive_notebook_page',
    'interactive_headphones', 'interactive_gamepad', 'interactive_globe', 'interactive_bull_bear', 'interactive_fairy_lights', 'interactive_scarf'])
    assert.equal(skipsSurface(name), false, name);
  assert.equal(skipsSurface('interactive_monitor_screen'), true);
  assert.equal(skipsSurface('interactive_monitor_screen001'), true);
  assert.equal(skipsSurface('interactive_phone_screen'), true);
  assert.equal(skipsSurface('desk_top'), false);
});

test('R1 Dinge am Boden: Fußball Creme/Anthrazit, Kletterschuhe Türkis mit Sonnengelb (Papierlampen seit R4 entfallen)', () => {
  assert.equal(surfaceRule('interactive_football', 'ball_cream').color, PALETTE.creme);
  assert.equal(surfaceRule('football_patches', 'ball_dark').color, PALETTE.anthrazit);
  assert.equal(surfaceRule('interactive_climbing_shoes', 'shoe_upper').color, PALETTE.tuerkis);
  assert.equal(surfaceRule('shoe_strap.001', 'shoe_strap').color, PALETTE.sonnengelb);
  assert.equal(surfaceRule('shoe_sole', 'shoe_rubber').color, PALETTE.anthrazit);
});

test('R1 Teppich: dicke Wolle statt glattem Gewebe, Borte bleibt Tannengrün', () => {
  assert.equal(surfaceRule('woven_rug', 'rug').surface, 'wool');
  assert.equal(surfaceRule('rug_border.001', 'linen').color, PALETTE.tannengruen);
  assert.equal(surfaceRule('rug_border.001', 'linen').surface, 'wool');
});

test('R2 Schreibtisch: Tastatur Anthrazit/Creme, wenige Bernstein-Akzente, eine Magenta-Taste, Handballenauflage Nussholz', () => {
  assert.equal(surfaceRule('keyboard', 'black').color, PALETTE.anthrazit);
  assert.equal(surfaceRule('keycap', 'cream').color, PALETTE.creme);
  assert.equal(surfaceRule('keycap_accent', 'key_amber').color, PALETTE.bernstein);
  assert.equal(surfaceRule('keycap_esc', 'key_magenta').color, PALETTE.magenta);
  assert.deepEqual([surfaceRule('wrist_rest', 'wood_dark').color, surfaceRule('wrist_rest', 'wood_dark').surface], [PALETTE.nussholz, 'walnut']);
  assert.equal(surfaceRule('mouse', 'charcoal').color, PALETTE.anthrazit);
});

test('R2: Handy Nachtblau im Holzständer, Notizbuch Weinrot, Kleinkram in Palettenfarben', () => {
  assert.equal(surfaceRule('phone', 'phone_case').color, PALETTE.nachtblau);
  assert.equal(surfaceRule('phone_stand', 'wood_dark').surface, 'walnut');
  assert.equal(surfaceRule('notebook_cover', 'notebook_cover').color, PALETTE.weinrot);
  assert.equal(surfaceRule('notebook_block', 'paper').color, PALETTE.creme);
  assert.equal(surfaceRule('notebook_ribbon', 'notebook_ribbon').color, PALETTE.sonnengelb);
  assert.equal(surfaceRule('desk_mat', 'desk_mat').color, PALETTE.tannengruen);
  assert.equal(surfaceRule('calculator', 'charcoal').color, PALETTE.anthrazit);
  assert.equal(surfaceRule('ruler', 'wood').surface, 'amber');
  assert.equal(surfaceRule('plate', 'plate').color, PALETTE.creme);
  assert.equal(surfaceRule('cookie', 'cookie').color, PALETTE.bernstein);
  assert.equal(surfaceRule('charging_cable', 'cable').color, PALETTE.creme);
  assert.equal(surfaceRule('coin.002', 'brass').metal, .55);
});

test('R2 Stuhl: Polster mit Stoff, Gestell Anthrazit', () => {
  for (const name of ['ch_seat', 'ch_back', 'ch_armpad']) assert.equal(surfaceRule(name, 'charcoal').surface, 'fabric', name);
  for (const name of ['ch_leg', 'ch_post', 'ch_arm', 'ch_spine', 'ch_mech', 'ch_caster']) assert.equal(surfaceRule(name, 'black').color, PALETTE.anthrazit, name);
});

test('C1 Bankdecke: eine Decke \'blanket\' als Stoff in Creme', () => {
  const r = surfaceRule('blanket', 'rug');
  assert.equal(r.surface, 'fabric'); assert.equal(r.color, PALETTE.creme);
});

test('C2 neu gebacken: keine Regeln mehr für drawer_box, drawer_paper, blanket_fold', () => {
  for (const [name, mat] of [['drawer_box', 'wood_dark'], ['drawer_paper', 'paper'], ['blanket_fold', 'rug'], ['blanket_fold.014', 'rug']])
    assert.doesNotMatch(surfaceRule(name, mat)?.key ?? '', /drawer_box|drawer_paper|_fold/, name);
});

test('R3 Regal: Korpus Nussholz mit dunkler Rückwand, Buchblöcke Creme, Lebenslauf-Buch Weinrot mit Gold', () => {
  assert.equal(surfaceRule('shelf_body', 'white').surface, 'walnut');
  assert.equal(surfaceRule('shelf_back', 'wood_dark').color, PALETTE.espresso);
  assert.equal(surfaceRule('book_pages', 'paper').color, PALETTE.creme);
  assert.equal(surfaceRule('interactive_cv_book', 'cv_linen').color, PALETTE.weinrot);
  assert.equal(surfaceRule('cv_book_cover', 'cv_linen').color, PALETTE.weinrot);
  assert.equal(surfaceRule('cv_book_gold', 'cv_gold').metal, .55);
  assert.equal(surfaceRule('book_end', 'black').color, PALETTE.anthrazit);
  assert.equal(surfaceRule('shelf_box', 'wood').surface, 'amber');
  assert.equal(surfaceRule('shelf_file_box', 'file_box').color, PALETTE.tannengruen);
});

test('R3 Pflanzen: matte Blätter in drei Grüntönen wie die Hängepflanzen', () => {
  assert.equal(surfaceRule('plant_monstera', 'leaf_dark').color, LEAF_DEEP);
  assert.equal(surfaceRule('plant_monstera', 'leaf').rough, .9);
  assert.equal(surfaceRule('plant_sill', 'bw_leaf_light').color, LEAF_LIGHT);
});

test('R3 rechts: Kassettenfronten, Füße Holz, Untersetzer, Brille, aufgeschlagenes Buch', () => {
  assert.equal(surfaceRule('drawer_front', 'wood_dark').surface, 'walnut');
  assert.equal(surfaceRule('drawer_foot', 'wood_dark').surface, 'walnut');
  assert.equal(surfaceRule('coaster', 'coaster').color, PALETTE.tannengruen);
  assert.equal(surfaceRule('reading_glasses', 'black').color, PALETTE.anthrazit);
  assert.equal(surfaceRule('open_book_cover', 'open_book_cover').color, PALETTE.nachtblau);
  assert.equal(surfaceRule('reading_book.002', 'reading_cover').color, PALETTE.creme);
});

test('R4 Schal unter interactive_scarf: Teile behalten Rot/Creme über ihr Material', () => {
  assert.equal(skipsSurface('interactive_scarf'), false);
  assert.equal(surfaceRule('bw_scarf_stripe.004', 'bw_scarf_a').color, SCARF_RED);
  assert.equal(surfaceRule('bw_scarf_fringe', 'bw_scarf_b').color, PALETTE.creme);
});

test('L1: Rückwand zeigt unter dem Tageslicht den Farbton von Rostbraun statt Rot', () => {
  const shown = displayColor(hexToLinear(BACK_WALL_COLOR), BACK_WALL_LIGHT, 2 ** 0.7, true), want = hexToLinear(PALETTE.rostbraun);
  const before = displayColor(want, BACK_WALL_LIGHT, 2 ** 0.7, true);
  assert.ok(Math.abs(shown[1] / shown[0] / (want[1] / want[0]) - 1) < 0.06, `G/R ${shown[1] / shown[0]} statt ${want[1] / want[0]}`);
  assert.ok(before[1] / before[0] < 0.5 * want[1] / want[0], 'ohne Ausgleich deutlich röter');
});
