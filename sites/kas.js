// Second example: a greenhouse with its yard. Built by js/greenhouse.js. It shows that a round can be any place, not only a warehouse.
// Metres. x = west to east, z = north to south. The greenhouse is z 0 to `facade`, the yard lies south of it.
import { GREENHOUSE } from '../js/i18n-greenhouse.js';
export default {
  id: 'kas',
  place: 'greenhouse',
  texts: GREENHOUSE,           // replaces texts of js/i18n.js: crates instead of boxes, and the situations of this place
  name: 'Demo kas',
  logoText: 'DEMO KAS',
  accent: '#ff9b3d',
  demo: true,
  contact: {
    name: 'Jaro Tiebosch',
    email: 'jaro@proefronde.nl',
    phone: '0657752219',
  },
  languages: ['nl', 'en', 'pl', 'ro', 'bg', 'uk', 'es', 'tr'],
  menu: { x: 13.6, y: 2.0, z: 18.6, yaw: 0.72, pitch: -0.1 },
  light: { sky: '#bfe3f6', fog: ['#c9e6f3', 70, 240], sun: '#ffe9bf', power: 3.2, from: [-13, 24, 15], above: '#dff0ff', below: '#8a9a62', fill: 0.95, birds: true },

  size: { x: 39, z: 32 },
  facade: 19.75,               // the glass front between yard and greenhouse
  eave: 3.75,                  // height of the gutters
  sorter: { x0: 5.6, x1: 11.2, z: 15.9 },                      // belt with tomatoes; the drive has no guard
  washer: { x0: 16.8, x1: 25.25, z: 14.2 },                    // belt into the crate washer; here a crate is stuck
  rail: { x0: 4.6, x1: 19.6, z: 10.6 },                        // tables with flowers move along this rail

  path: [
    { id: 'start', x: 1.6, z: 30.7 }, { id: 'gear', x: 1.6, z: 29.4, free: [-0.12, 0.45] }, { id: 'film', x: 1.6, z: 27.6 }, { id: 'line1', x: 1.6, z: 24.1 }, { id: 'c1', x: 1.6, z: 21.7 },
    { x: 1.6, z: 18.4 }, { id: 'pick1', x: 4.4, z: 18.4, free: [0.6, 0.5] }, { id: 'guard', x: 9.4, z: 18.4, free: [0.6, 0.5] }, { x: 12.6, z: 18.4 }, { id: 'pick2', x: 12.6, z: 15.4, free: [0.6, 0.4] },
    { id: 'line2', x: 12.6, z: 13.0 }, { id: 'c2', x: 12.6, z: 10.6 }, { id: 'glass', x: 12.6, z: 7.2 }, { x: 12.6, z: 1.6 }, { x: 16.5, z: 1.6, free: [0.1, 0.3] }, { id: 'pick3', x: 21.0, z: 1.6, free: [-0.08, 0.15] },
    { x: 23.4, z: 1.6, free: [0.2, 0.3] }, { x: 27, z: 1.6, free: [0.2, 0.3] }, { id: 'line3', x: 27, z: 1.75 }, { id: 'c3', x: 27, z: 4.2 }, { id: 'height', x: 27, z: 9.2, free: [0.2, 0.1] }, { id: 'pick4', x: 27, z: 10, free: [0.1, 0.1] }, { id: 'pick5', x: 27, z: 14.3, free: [0.4, 0.4] },
    { x: 27, z: 18.4 }, { id: 'desk', x: 34.6, z: 18.4 },
  ],

  // Things that cross your path start when you are `lead` metres before the crossing point. kind: what it is (js/garden.js), without it a forklift.
  crossings: [
    { id: 'cross1', kind: 'tractor', line: 'line1', at: 'c1', lead: 6.2, speed: 3.1, route: [[16.5, 21.6], [-48, 21.6]], load: false, parked: true },
    { id: 'hoist', kind: 'hoist', line: 'line2', at: 'c2', lead: 4.3, speed: 1.3, route: [[5.6, 10.6], [18.3, 10.6]], load: false, parked: true, scored: true },
    { id: 'corner', kind: 'tug', line: 'line3', at: 'c3', lead: 5.2, speed: 2.9, route: [[37.6, 4.2], [-40, 4.2]], load: false, parked: true, scored: true },
  ],
  gear: { x: 0.03, z: 29.4, hang: [{ id: 'coat' }, { id: 'shirt', ok: true }, { id: 'gloves', ok: true }], floor: [{ id: 'sneakers' }, { id: 'boots', ok: true }] },
  lift: { alone: 23 },         // use the customer's own rule

  slots: [[0, 0.225, -0.585], [0, 0.225, -0.965], [0, 0.53, -0.775], [0, 0.225, -1.345], [0, 0.38, -1.345]],   // where the crates go on your cart
  picks: [   // kind: 0 tomatoes, 1 peppers, 2 cucumbers · bags = plant food in bags · pallet = next to the path, out = the side you stand · table = against the north wall · jam = stuck in the washer
    { id: 'pick1', label: 'S-01', kind: 0, pallet: { x: 4.4, z: 16.11, out: [0, 1] } },
    { id: 'pick2', label: 'K-12', kind: 1, pallet: { x: 14.89, z: 15.4, out: [-1, 0] }, kg: 9, low: true },
    { id: 'pick3', label: 'W-03', kind: 2, table: { x: 21.0 }, wall: true },
    { id: 'pick4', label: 'M-04', bags: { x: 29.29, z: 10, out: [-1, 0] }, kg: 25 },
    { id: 'pick5', label: 'M-02', kind: 0, jam: true },
  ],
  hazards: {
    film: { x: 1.6, z: 25.5 },        // the hose you practise reporting with
    guard: { x: 9.5 }, glass: { x: 12.95, z: 6.9 }, height: { x: 24.7, z: 10.75 }, jam: {},   // height: a colleague on a high trolley with its gate open. Also possible: chem: { x: 16.5 }, crop spray in a drinking bottle
  },
  bench: { x: 16.5 },
  fine: [   // things you can check that are in order
    { key: 'Ext', x: 0.14, y: 1.05, z: 27.6 }, { key: 'Guard', x: 6.6, y: 0.75, z: 16.35 }, { key: 'Ext', x: 14.1, y: 1.05, z: 0.2 }, { key: 'Exit', x: 18.8, y: 1.3, z: 0.2 }, { key: 'Ext', x: 24.6, y: 1.05, z: 0.2 },
  ],
  scored: ['guard', 'lift', 'hoist', 'glass', 'corner', 'height', 'jam'],
};
