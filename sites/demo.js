// Everything that belongs to ONE customer location. A new customer = a copy of this file.
// Metres. x = west to east, z = north to south. The hall runs from 0,0 to size.x,size.z.
export default {
  id: 'demo',
  name: 'Demo DC',
  logoText: 'DEMO DC',
  accent: '#ffd21f',
  demo: true,                  // tells visitors that this is a demo; take it out for a real customer
  // FILL IN: shown on the last screen, under the certificate, for a warehouse manager who wants this too.
  // Anything between [ ] is still a placeholder. Leave a line out and it is not shown; contact: null hides the whole block.
  contact: {
    name: 'Jaro Tiebosch',
    email: 'jaro@proefronde.nl',
    phone: '0657752219',
  },
  languages: ['nl', 'en', 'pl', 'ro', 'bg', 'uk', 'es', 'tr'],   // most spoken by agency workers first; uk = Ukrainian, shown as UA. Eight fit in two rows

  size: { x: 44, z: 34, h: 8.6 },
  racks: { rowsX: [4.0, 9.8, 15.6, 21.4, 27.2, 33.0], z0: 5, bays: 5, bay: 2.8, depth: 1.05, gap: 0.1, levels: [0, 1.95, 3.75, 5.5] },
  lanes: [{ id: 'rear', z0: 2.1, z1: 5.0 }, { id: 'main', z0: 20.6, z1: 24.2 }],
  docks: [{ x: 10, state: 'closed' }, { x: 18, state: 'closed' }, { x: 26, state: 'trailer' }, { x: 34, state: 'open' }],

  // The walk: you follow it by itself. `free` = how far you may step left and right of it (metres), standard 0.45.
  // At a pick the free side is smaller: there must be room to stand between the rack and the cart.
  // Named points are used by the situations below.
  path: [
    { id: 'start', x: 1.6, z: 32.7 }, { id: 'gear', x: 1.6, z: 31.4, free: [-0.12, 0.45] }, { id: 'film', x: 1.6, z: 29.5 }, { id: 'line1', x: 1.6, z: 24.9 }, { id: 'c1', x: 1.6, z: 22.4 },
    { x: 1.6, z: 19.8 }, { x: 8, z: 19.8, free: [0.4, 0.2] }, { id: 'pick1', x: 8, z: 15.2, free: [0.85, 0.35] }, { id: 'rack', x: 8, z: 10.9, free: [0.85, 0.85] }, { id: 'pick2', x: 8, z: 9.2, free: [0.35, 0.85] },
    { id: 'line2', x: 8, z: 5.5, free: [0.85, 0.85] }, { id: 'c2', x: 8, z: 3.5 }, { x: 8, z: 1.6 }, { id: 'exit', x: 12.5, z: 1.6, free: [0.1, 0.3] }, { id: 'pick3', x: 17.2, z: 1.6, free: [-0.08, 0.15] },
    { x: 19.6, z: 1.6, free: [0.2, 0.3] }, { id: 'pick4', x: 19.6, z: 10.635, free: [0.1, 0.1] }, { id: 'load', x: 19.6, z: 14.8, free: [0.85, 0.85] }, { id: 'line3', x: 19.6, z: 20.1, free: [0.85, 0.85] }, { id: 'c3', x: 19.6, z: 22.4 },
    { x: 19.6, z: 25.8 }, { id: 'line4', x: 23.2, z: 25.8 }, { id: 'c4', x: 26, z: 25.8 }, { x: 31.4, z: 25.8 },
    { id: 'pick5', x: 34, z: 29 }, { id: 'desk', x: 38.4, z: 26.4 },
  ],

  // Crossings: a forklift starts when the walker is `lead` metres before the crossing point.
  crossings: [
    { id: 'cross1', line: 'line1', at: 'c1', lead: 6.2, speed: 3.2, route: [[16.5, 22.1], [-5, 22.1]], load: false, parked: true },
    { id: 'corner', line: 'line2', at: 'c2', lead: 5.4, speed: 3.1, route: [[40, 3.2], [-5, 3.2]], load: true, blue: true, scored: true },
    { id: 'cross3', line: 'line3', at: 'c3', lead: 7.6, speed: 3.1, route: [[-5, 22.7], [49, 22.7]], load: true },
    { id: 'reverse', line: 'line4', at: 'c4', lead: 7.4, speed: 1.55, route: [[26, 33], [26, 21.9]], load: true, reversing: true, parked: true, scored: true },
  ],
  // Before you go in: what hangs at the entrance, in this order. ok = you must wear it here.
  gear: { x: 0, z: 31.4, hang: [{ id: 'coat' }, { id: 'vest', ok: true }, { id: 'phones' }], floor: [{ id: 'sneakers' }, { id: 'boots', ok: true }] },
  lift: { alone: 23 },         // kilos: above this nobody lifts alone. 23 is the most the NIOSH method allows in ideal conditions; use the customer's own rule

  passBehind: { at: 'pick3', speed: 4, route: [[-1, 3.5], [49, 3.5]] },

  picks: [
    { id: 'pick1', label: 'A-12', row: 1, side: 0, bay: 3, slot: 1 },
    { id: 'pick2', label: 'A-07', row: 0, side: 1, bay: 1, slot: 1, kg: 9, low: true },
    { id: 'pick3', label: 'W-01', shelf: { x: 17.2 }, count: 3 },
    { id: 'pick4', label: 'C-09', row: 3, side: 0, bay: 2, slot: 1, kg: 28 },
    { id: 'pick5', label: 'D-34', dock: { x: 34, z: 34.66, floor: 32.7 } },
  ],
  hazards: {
    film: { x: 1.6, z: 27.2 },
    rack: { row: 1, side: 0, z: 10.6, scored: true },
    load: { row: 2, side: 1, bay: 3, slot: 1, scored: true },   // a pallet hanging out of the rack
    exit: { x: 12.5, scored: true },
    dock: { x: 34, scored: true },        // the truck is not locked to the dock: red light, and it drives off while you take the box
  },
  fine: [   // things you can check that are in order
    { key: 'Ext', x: 0.14, y: 1.05, z: 27 }, { key: 'Rack', x: 6.2, y: 1, z: 13.4 }, { key: 'Mirror', x: 6.3, y: 2.95, z: 4.8 }, { key: 'Ext', x: 10.2, y: 1.05, z: 0.14 },
    { key: 'Ext', x: 22, y: 1.05, z: 0.14 }, { key: 'Rack', x: 17.8, y: 1, z: 7.8 }, { key: 'Load', x: 21.4, y: 2.7, z: 8.8 }, { key: 'Mirror', x: 21.3, y: 2.95, z: 19.2 }, { key: 'Dock', x: 18, y: 1.6, z: 33.9 }, { key: 'Dock', x: 26, y: 1.6, z: 33.9 },
  ],
  scored: ['rack', 'lift', 'corner', 'exit', 'load', 'reverse', 'dock'],
};
