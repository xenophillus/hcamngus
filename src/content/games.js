// Which mini game draws each mission, and the names shown for each game.
// Shared by the game (render.js, main.js) and the Node scripts.

export const GAMES = {
  lock: 'Crack the pay vault',
  lever: 'Set the growth throttle',
  valves: 'Set the pressure valves',
  blaster: 'Clear the asteroid field',
  swipe: 'Scan crew badges',
  claw: 'Grab sample capsules',
  stack: 'Stack the cargo',
  catcher: 'Catch supply drops',
  sorter: 'Sort supply packages',
  route: 'Launch the shuttles',
  cables: 'Connect IV lines',
};

export function GAME_FOR(m) {
  switch (m.template) {
    case 'payEntry':
      return 'lock';
    case 'growthEntry':
      return 'lever';
    case 'eduCode':
      return 'valves';
    case 'payOrder':
      return m.kind === 'swipe' ? 'swipe' : 'blaster';
    case 'growthOrder':
      return 'claw';
    case 'eduOrder':
      return 'stack';
    case 'pathwaySwitches':
      return 'catcher';
    case 'pathwaySort':
      return 'sorter';
    case 'pathwayRoute':
      return 'route';
    case 'dutyCables':
      return 'cables';
  }
  return null;
}

// Short gauge labels for the education levels in the career bank.
export const EDU_SHORT = {
  1: 'Training / certificate',
  2: 'Associate',
  3: "Bachelor's",
  4: "Master's",
  5: 'Doctoral / professional',
};
