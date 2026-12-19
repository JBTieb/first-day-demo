// Every situation the demo knows. A site file chooses which ones it uses (`scored`).
//   pic = icon · key = its texts (n.. name, p..Ok / p..No / p..Luck said during the replay, r.. after reporting) · r = size of the ring in the replay
//   pass = something you walk past: so many metres after its point in the path it counts as missed · cross = something that crosses your path
//   act, said = other words than 'report' and 'reported', for something you do yourself
//   high = the ring is drawn at the height of the thing itself · see = the text when you stopped but did not see it coming
export const SPOTS = {
  lift: { pic: 'lift', key: 'Lift', r: 0.9 },
  rack: { pic: 'rack', key: 'Rack', r: 1.1, pass: 9 },
  exit: { pic: 'exit', key: 'Exit', r: 1.5, pass: 8 },
  load: { pic: 'load', key: 'Load', r: 1.2, pass: 7, high: true },
  corner: { pic: 'corner', key: 'Corner', cross: true, see: 'seeX' },
  reverse: { pic: 'truck', key: 'Reverse', cross: true, see: 'seeX' },
  dock: { pic: 'dock', key: 'Dock', r: 1.6 },
  guard: { pic: 'gears', key: 'Guard', r: 1.0, pass: 5, high: true },
  glass: { pic: 'glass', key: 'Glass', r: 1.3, pass: 5 },
  chem: { pic: 'bottle', key: 'Chem', r: 0.9, pass: 5, high: true },
  height: { pic: 'height', key: 'Height', r: 1.1, pass: 5, high: true, far: 12 },
  hoist: { pic: 'hoist', key: 'Hoist', cross: true, see: 'seeHoist' },
  jam: { pic: 'hand', key: 'Jam', r: 1.0, high: true, act: 'toPress', said: 'stopped' },
};
