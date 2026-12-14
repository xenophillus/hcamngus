import Phaser from 'phaser';
import Sortable from 'sortablejs';
const $ = (id) => document.getElementById(id),
  rooms = [
    ['MEDBAY', 'Identity scan', 2370, 1250],
    ['ELECTRICAL', 'Reconnect records', 2430, 2150],
    ['ADMIN', 'Personnel assignment', 3880, 1700],
    ['COMMS', 'Emergency meeting', 3890, 2650],
    ['ADMIN · ID READER', 'Swipe Card', 4112, 1648],
    ['STORAGE', 'Download Data', 3152, 2608],
    ['WEAPONS', 'Unlock Manifolds', 4528, 752],
    ['ELECTRICAL · POWER', 'Divert Power', 2480, 1776],
    ['NAVIGATION', 'Chart Course', 5456, 1424],
    ['O2', 'Enter Code', 4240, 1264],
    ['REACTOR', 'Start Reactor', 944, 1072],
    ['UPPER ENGINE', 'Inspect Sample', 1456, 912],
  ];
const crewColors = [
  'banana',
  'black',
  'blue',
  'brown',
  'coral',
  'cyan',
  'gray',
  'green',
  'lime',
  'maroon',
  'orange',
  'pink',
  'purple',
  'red',
  'rose',
  'tan',
  'white',
  'yellow',
];
let crewColor = 'cyan';
try {
  const saved = localStorage.getItem('healthcrew-color');
  if (crewColors.includes(saved)) crewColor = saved;
} catch {}
const RANGE = 150;
let done = [];
try {
  done = JSON.parse(localStorage.getItem('healthcrew-v1') || '[]').filter(
    (v, i, a) => Number.isInteger(v) && v >= 0 && v < 12 && a.indexOf(v) === i,
  );
} catch {}
let scene,
  active = -1,
  sorters = [],
  choice = -1,
  pairs = {},
  drag = null,
  near = -1,
  wireCleanup = () => {};
function inRange(i) {
  return (
    !!scene?.player &&
    Phaser.Math.Distance.Between(scene.player.x, scene.player.y, rooms[i][2], rooms[i][3]) <= RANGE
  );
}
function refresh() {
  $('count').textContent = done.length + ' / ' + rooms.length + ' TASKS COMPLETE';
  $('progress').max = rooms.length;
  $('progress').value = done.length;
  $('status').textContent = done.length === rooms.length ? 'VICTORY — all systems restored!' : '';
  scene?.markers?.forEach((t, i) =>
    t
      .setText(done.includes(i) ? '✓' : '!')
      .setColor(done.includes(i) ? '#8ff5a5' : inRange(i) ? '#fff59d' : '#b0b6bf'),
  );
}
function proximity() {
  let n =
    rooms
      .map((r, i) => ({
        i,
        d: scene?.player ? Math.hypot(scene.player.x - r[2], scene.player.y - r[3]) : Infinity,
      }))
      .filter((r) => r.d <= RANGE)
      .sort((a, b) => a.d - b.d)[0]?.i ?? -1;
  if (n === near) return;
  near = n;
  document.querySelectorAll('[data-room]').forEach((b) => {
    let ready = +b.dataset.room === near;
    b.disabled = !ready;
    b.style.opacity = ready ? '1' : '.4';
    b.style.cursor = ready ? 'pointer' : 'not-allowed';
    b.style.outline = ready ? '2px solid #f7ec8f' : 'none';
  });
  scene?.zones?.forEach((z, i) => {
    if (i === near) z.setInteractive({ useHandCursor: true });
    else z.disableInteractive();
  });
  scene?.rings?.forEach((r, i) => r.setVisible(i === near));
  $('proximity').textContent =
    n >= 0
      ? 'MISSION AVAILABLE: ' + rooms[n][0] + ' — click or press E'
      : 'Walk closer to a mission to unlock it.';
  refresh();
}
const shipData = {
  vents: [
    { x: 3929, y: 863, landing: [3920, 848], name: 'Cafeteria' },
    { x: 4475, y: 435, landing: [4464, 432], name: 'Weapons' },
    { x: 4542, y: 1602, landing: [4528, 1616], name: 'East Hall' },
    { x: 4557, y: 2535, landing: [4560, 2544], name: 'Shields' },
    { x: 3724.7, y: 2015.82, landing: [3728, 2000], name: 'Admin' },
    { x: 2152.45, y: 1327.09, landing: [2160, 1328], name: 'MedBay' },
    { x: 1618, y: 527, landing: [1616, 528], name: 'Upper Engine' },
    { x: 1616, y: 2475, landing: [1616, 2480], name: 'Lower Engine' },
    { x: 2252, y: 1786, landing: [2256, 1776], name: 'Electrical' },
    { x: 962, y: 1695, landing: [976, 1680], name: 'Reactor South' },
    { x: 832, y: 1230, landing: [816, 1232], name: 'Reactor North' },
    { x: 1923, y: 1654, landing: [1936, 1648], name: 'Security' },
    { x: 5334, y: 1213, landing: [5328, 1200], name: 'Navigation North' },
    { x: 5335, y: 1595, landing: [5328, 1584], name: 'Navigation South' },
  ],
  links: [
    [0, 1],
    [2, 3],
    [4, 8],
    [5, 11],
    [6, 10],
    [7, 9],
    [12, 13],
  ],
  cameras: [
    [3320, 1500, 'Cafeteria hall'],
    [1480, 1390, 'West hall'],
    [4890, 1390, 'Navigation hall'],
    [3800, 2250, 'South hall'],
  ],
  systems: [
    {
      name: 'Lights',
      x: 2490,
      y: 1775,
      question: 'Which professional specializes in diagnostic medical images?',
      options: ['Radiologic Technologist', 'Physical Therapist', 'Pharmacist'],
      correct: 0,
    },
    {
      name: 'Reactor',
      x: 950,
      y: 1070,
      question: 'Which pathway includes the development of new medical treatments?',
      options: ['Support Services', 'Biotechnology Research & Development', 'Health Informatics'],
      correct: 1,
    },
    {
      name: 'Oxygen',
      x: 4250,
      y: 1260,
      question: 'Which professional manages mechanical ventilation?',
      options: ['Dietitian', 'Pharmacist', 'Respiratory Therapist'],
      correct: 2,
    },
    {
      name: 'Communications',
      x: 3900,
      y: 2600,
      question: 'Which pathway is responsible for healthcare information management?',
      options: ['Health Informatics', 'Diagnostic Services', 'Therapeutic Services'],
      correct: 0,
    },
  ],
};
let ventIndex = -1,
  camIndex = 0,
  cameraMode = false,
  doorClosed = false,
  sabotage = null,
  meeting = false,
  featureScene = null,
  menuOpen = false,
  clock = 0;
const feat = {};
function installFeatures(sc) {
  featureScene = sc;
  const p = sc.player;
  const css = document.createElement('style');
  css.textContent =
    '#shiptools{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0}#shiptools button:disabled{opacity:.4;cursor:not-allowed}#shipoverlay{position:fixed;inset:0;background:#030817c9;z-index:999;display:grid;place-items:center;padding:18px}#shipoverlay[hidden]{display:none!important}#shipdialog{max-width:760px;width:100%;max-height:90vh;overflow:auto;background:#233142;border:5px solid #8193a3;border-radius:18px;padding:20px;box-shadow:0 12px 40px #000b}#shipdialog h2{margin:0 0 12px}#shipdialog button{margin:5px}#shipmini{position:relative;aspect-ratio:5792/3168;background:#111a28;overflow:hidden;border:2px solid #8199b3;border-radius:9px}#shipmini img{position:absolute;width:50%;height:50%;object-fit:fill}#shipmini .dot{position:absolute;transform:translate(-50%,-50%);border:2px solid #fff;background:#4de6d1;width:12px;height:12px;border-radius:50%;z-index:2}#shipmini .taskdot{background:#ffe16c;color:#111;border-radius:50%;font-size:12px;font-weight:bold;position:absolute;transform:translate(-50%,-50%);width:18px;height:18px;text-align:center;line-height:18px}#featurestatus{color:#ffe59a;font-weight:700;min-height:22px}#shiptools .alert{background:#8a333e;border-color:#e66c70}';
  document.head.append(css);
  const tools = document.createElement('div');
  tools.id = 'shiptools';
  tools.innerHTML =
    '<button id="fmap">Map [M]</button><button id="fvent" disabled>Vent [V]</button><button id="fmeeting" disabled>Emergency [R]</button><button id="fsecurity" disabled>Security [C]</button><button id="fdoor" disabled>Door [D]</button><button id="fsab">Sabotage drill [F]</button><button id="frepair" disabled>Repair [G]</button>';
  $('game').after(tools);
  const st = document.createElement('p');
  st.id = 'featurestatus';
  tools.after(st);
  const overlay = document.createElement('div');
  overlay.id = 'shipoverlay';
  overlay.hidden = true;
  overlay.innerHTML =
    '<section id="shipdialog" role="dialog" aria-modal="true" aria-label="Ship controls"></section>';
  document.body.append(overlay);
  const controls = {
    fmap: showMap,
    fvent: useVent,
    fmeeting: emergency,
    fsecurity: security,
    fdoor: toggleDoor,
    fsab: startSabotage,
    frepair: repair,
  };
  Object.entries(controls).forEach(
    ([id, fn]) =>
      ($(id).onclick = () => {
        fn();
        $(id).blur();
      }),
  );
  sc.input.keyboard.on('keydown-M', () => {
    if (active < 0 && !cameraMode) showMap();
  });
  sc.input.keyboard.on('keydown-V', () => {
    if (active < 0 && !menuOpen && !cameraMode) useVent();
  });
  sc.input.keyboard.on('keydown-R', () => {
    if (active < 0 && !menuOpen && !cameraMode) emergency();
  });
  sc.input.keyboard.on('keydown-C', () => {
    if (active < 0 && !menuOpen) security();
  });
  sc.input.keyboard.on('keydown-F', () => {
    if (active < 0 && !menuOpen && !cameraMode) startSabotage();
  });
  sc.input.keyboard.on('keydown-G', () => {
    if (active < 0 && !menuOpen && !cameraMode) repair();
  });
  sc.input.keyboard.on('keydown-ESC', () => {
    if (menuOpen) closeOverlay();
    else if (cameraMode) exitSecurity();
    else if (ventIndex >= 0) exitVent();
  });
  // D is already a movement key; doors use the on-screen button only.
  $('fdoor').textContent = 'Door';
  feat.ventMarkers = shipData.vents.map((v) =>
    sc.add.circle(v.x, v.y, 28, 0x59d0e3, 0.1).setStrokeStyle(3, 0x93eaff, 0.7).setDepth(2),
  );
  feat.em = sc.add
    .text(3315, 745, 'EMERGENCY', {
      fontFamily: 'Arial',
      fontSize: '24px',
      fontStyle: 'bold',
      color: '#ffb2b2',
      stroke: '#21202a',
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(3);
  feat.sec = sc.add
    .text(1830, 1140, 'CAMERAS', {
      fontFamily: 'Arial',
      fontSize: '24px',
      fontStyle: 'bold',
      color: '#a1e3ff',
      stroke: '#21202a',
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(3);
  feat.door = sc.add
    .rectangle(3345, 1510, 210, 32, 0xc3bfc2, 1)
    .setStrokeStyle(5, 0x412e3a)
    .setDepth(3)
    .setVisible(false);
  feat.repair = sc.add
    .text(0, 0, '!', {
      fontSize: '56px',
      fontStyle: 'bold',
      color: '#ff696e',
      stroke: '#24202b',
      strokeThickness: 8,
    })
    .setOrigin(0.5)
    .setDepth(4)
    .setVisible(false);
  feat.vision = createVision(sc);
}

// Lights sabotage: a soft round field of view around the player that shrinks
// when the lights go out and grows back once they are repaired.
const VISION = { dark: 340, full: 1100, cover: 2.6, shade: 'rgba(5, 9, 20, 0.92)' };
function createVision(sc) {
  const size = 1024,
    tex = sc.textures.createCanvas('vision-mask', size, size),
    ctx = tex.getContext(),
    c = size / 2,
    // The texture is drawn `cover` times wider than the vision radius so it
    // always fills the camera view; the clear area ends at 55% of the radius.
    grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(5, 9, 20, 0)');
  grad.addColorStop(0.55 / VISION.cover, 'rgba(5, 9, 20, 0)');
  grad.addColorStop(1 / VISION.cover, VISION.shade);
  grad.addColorStop(1, VISION.shade);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
  const image = sc.add.image(0, 0, 'vision-mask').setDepth(20).setVisible(false);
  return { image, radius: VISION.full };
}
function updateVision(delta, dark) {
  const v = feat.vision,
    p = featureScene?.player;
  if (!v || !p) return;
  const target = dark ? VISION.dark : VISION.full;
  // Ease toward the target over roughly one second, like the original game.
  v.radius += (target - v.radius) * Math.min(1, delta / 350);
  if (Math.abs(target - v.radius) < 1) v.radius = target;
  const visible = v.radius < VISION.full;
  v.image.setVisible(visible);
  if (visible)
    v.image.setPosition(p.x, p.y).setDisplaySize(v.radius * 2 * VISION.cover, v.radius * 2 * VISION.cover);
}
function dist(x, y) {
  return featureScene?.player ? Math.hypot(featureScene.player.x - x, featureScene.player.y - y) : Infinity;
}
function nearVent() {
  let a = shipData.vents.map((v, i) => [i, dist(v.x, v.y)]).sort((a, b) => a[1] - b[1])[0];
  return a[1] <= 115 ? a[0] : -1;
}
function stopMove() {
  if (featureScene?.player) {
    featureScene.player.setVelocity(0);
    featureScene.player.anims.stop();
    featureScene.player.setTexture('native-' + crewColor, 0);
  }
}
function openOverlay(html) {
  stopMove();
  menuOpen = true;
  $('shipdialog').innerHTML = html;
  $('shipoverlay').hidden = false;
}
function closeOverlay() {
  if (repairSite >= 0 || repairLoading) {
    closeRepairPanel();
    return;
  }
  if (emergencyState?.lockdown) return;
  menuOpen = false;
  meeting = false;
  $('shipoverlay').hidden = true;
  if (ventIndex >= 0) exitVent();
}
function showMap() {
  if (ventIndex >= 0 || cameraMode) return;
  if (menuOpen) {
    closeOverlay();
    return;
  }
  const p = featureScene.player;
  let tiles = Array.from(
    { length: 4 },
    (_, i) =>
      '<img src="/art/skeld-' +
      i +
      '.png" style="left:' +
      (i % 2) * 50 +
      '%;top:' +
      Math.floor(i / 2) * 50 +
      '%" alt="">',
  ).join('');
  let marks = rooms
    .map(
      (r, i) =>
        '<span class="taskdot" style="left:' +
        (r[2] / 5792) * 100 +
        '%;top:' +
        (r[3] / 3168) * 100 +
        '%">' +
        (done.includes(i) ? '✓' : '!') +
        '</span>',
    )
    .join('');
  if (emergencyState) {
    marks += emergencyState.sites
      .map(
        ([x, y, n], i) =>
          '<span class="taskdot" style="background:' +
          (emergencyState.accepted.has(i) ? '#72ff9d' : '#ff626e') +
          ';left:' +
          (x / 5792) * 100 +
          '%;top:' +
          (y / 3168) * 100 +
          '%" title="' +
          n +
          '">' +
          (emergencyState.accepted.has(i) ? '✓' : '!') +
          '</span>',
      )
      .join('');
    if (emergencyState.type === 'comms')
      marks = marks.replace(/<span class="taskdot" style="left:[^<]*<\/span>/g, '');
  } else if (sabotage)
    marks +=
      '<span class="taskdot" style="background:#ff626e;left:' +
      (sabotage.x / 5792) * 100 +
      '%;top:' +
      (sabotage.y / 3168) * 100 +
      '%">!</span>';
  openOverlay(
    '<h2>Ship map</h2><div id="shipmini">' +
      tiles +
      marks +
      '<span class="dot" style="left:' +
      (p.x / 5792) * 100 +
      '%;top:' +
      (p.y / 3168) * 100 +
      '%"></span></div><p>Cyan marker: your crewmate. Yellow: missions. Red: repair.</p><button id="closef">Close map [Esc]</button>',
  );
  $('closef').onclick = closeOverlay;
}
function useVent() {
  if (!featureScene || cameraMode || menuOpen) return;
  let i = nearVent();
  if (i < 0) return;
  ventIndex = i;
  featureScene.player.setVisible(false);
  stopMove();
  showVent();
}
function showVent() {
  let i = ventIndex,
    links = shipData.links.filter((a) => a.includes(i)).map((a) => (a[0] === i ? a[1] : a[0]));
  openOverlay(
    '<h2>Vent network</h2><p>Inside ' +
      shipData.vents[i].name +
      '. Choose a connected vent.</p>' +
      links
        .map((j) => '<button data-v="' + j + '">Travel to ' + shipData.vents[j].name + '</button>')
        .join('') +
      '<button id="exitv">Exit vent</button>',
  );
  document.querySelectorAll('[data-v]').forEach(
    (b) =>
      (b.onclick = () => {
        ventIndex = +b.dataset.v;
        let v = shipData.vents[ventIndex];
        featureScene.player.setPosition(...v.landing);
        featureScene.cameras.main.centerOn(...v.landing);
        showVent();
      }),
  );
  $('exitv').onclick = exitVent;
}
function exitVent() {
  if (ventIndex < 0) return;
  let v = shipData.vents[ventIndex];
  featureScene.player.setPosition(...v.landing).setVisible(true);
  ventIndex = -1;
  menuOpen = false;
  $('shipoverlay').hidden = true;
  proximity();
}
function emergency() {
  if (dist(3315, 800) > 150 || menuOpen || cameraMode || ventIndex >= 0) return;
  meeting = true;
  let statements = [
    'Health Informatics manages health information.',
    'Diagnostic Services produces information used in diagnosis.',
    'Pharmacists primarily perform diagnostic imaging.',
    'Therapeutic Services provides patient care and treatment.',
  ];
  openOverlay(
    '<h2 style="color:#ff9b9b">EMERGENCY MEETING</h2><p>Practice vote: identify the inaccurate statement.</p>' +
      statements
        .map(
          (s, i) => '<button data-vote="' + i + '" style="display:block;text-align:left">' + s + '</button>',
        )
        .join('') +
      '<p id="votefeed" role="status"></p><button id="closef">Return to ship</button>',
  );
  document.querySelectorAll('[data-vote]').forEach(
    (b) =>
      (b.onclick = () => {
        $('votefeed').textContent =
          +b.dataset.vote === 2
            ? 'Correct. That crewmate was the impostor.'
            : 'Incorrect. Review the career descriptions.';
      }),
  );
  $('closef').onclick = closeOverlay;
}
function security() {
  if (!featureScene || ventIndex >= 0 || menuOpen) return;
  if (cameraMode) {
    exitSecurity();
    return;
  }
  if (dist(1830, 1180) > 160) return;
  cameraMode = true;
  stopMove();
  camIndex = 0;
  featureScene.cameras.main.stopFollow();
  showCamera();
}
function showCamera() {
  let [x, y, n] = shipData.cameras[camIndex];
  featureScene.cameras.main.centerOn(x, y);
  $('featurestatus').textContent = 'SECURITY CAMERA ' + (camIndex + 1) + ' / 4 — ' + n;
  let tools = $('shiptools');
  if (!$('nextcam')) {
    let b = document.createElement('button');
    b.id = 'nextcam';
    b.textContent = 'Next camera';
    b.onclick = () => {
      camIndex = (camIndex + 1) % 4;
      showCamera();
    };
    tools.append(b);
  }
  $('fsecurity').textContent = 'Exit cameras [C]';
}
function exitSecurity() {
  cameraMode = false;
  featureScene.cameras.main.startFollow(featureScene.player, true, 0.16, 0.16);
  $('nextcam')?.remove();
  $('fsecurity').textContent = 'Security [C]';
}
function toggleDoor() {
  if (dist(3345, 1510) > 150 || menuOpen || cameraMode || ventIndex >= 0) return;
  doorClosed = !doorClosed;
  feat.door.setVisible(doorClosed);
  $('featurestatus').textContent = doorClosed ? 'Cafeteria door closed.' : 'Cafeteria door open.';
}
function startSabotage() {
  return;
  if (sabotage || menuOpen || cameraMode || ventIndex >= 0) return;
  openOverlay(
    '<h2>Sabotage training</h2><p>Choose a system to practice repairing. No player is eliminated.</p>' +
      shipData.systems.map((s, i) => '<button data-sab="' + i + '">' + s.name + '</button>').join('') +
      '<button id="closef">Cancel</button>',
  );
  document.querySelectorAll('[data-sab]').forEach(
    (b) =>
      (b.onclick = () => {
        let s = shipData.systems[+b.dataset.sab];
        sabotage = { ...s };
        clock = 90;
        feat.repair.setPosition(s.x, s.y - 80).setVisible(true);
        closeOverlay();
      }),
  );
  $('closef').onclick = closeOverlay;
}
function repair() {
  return;
  if (!sabotage || dist(sabotage.x, sabotage.y) > 160 || menuOpen || cameraMode || ventIndex >= 0) return;
  let s = sabotage;
  openOverlay(
    '<h2>Repair ' +
      s.name +
      '</h2><p>' +
      s.question +
      '</p>' +
      s.options.map((v, i) => '<button data-repair="' + i + '">' + v + '</button>').join('') +
      '<p id="repairfeed" role="status"></p><button id="closef">Back</button>',
  );
  document.querySelectorAll('[data-repair]').forEach(
    (b) =>
      (b.onclick = () => {
        if (+b.dataset.repair !== s.correct) {
          $('repairfeed').textContent = 'Incorrect. Investigate and try again.';
          return;
        }
        sabotage = null;
        feat.repair.setVisible(false);
        $('repairfeed').textContent = 'SYSTEM RESTORED';
        document.querySelectorAll('[data-repair]').forEach((v) => (v.disabled = true));
      }),
  );
  $('closef').onclick = closeOverlay;
}
function featureTick(delta) {
  if (!featureScene) return false;
  let s = featureScene,
    p = s.player,
    locked = active >= 0 || menuOpen || cameraMode || ventIndex >= 0;
  if (sabotage && !locked && !emergencyState) {
    clock = Math.max(0, clock - delta / 1000);
    if (clock === 0) {
      sabotage = null;
      feat.repair.setVisible(false);
      $('featurestatus').textContent = 'Repair drill timed out. Try again.';
    }
  }
  updateVision(delta, sabotage?.name === 'Lights' && !cameraMode && ventIndex < 0);
  $('fvent').disabled = locked || nearVent() < 0;
  $('fmeeting').disabled = locked || dist(3315, 800) > 150;
  $('fsecurity').disabled = cameraMode ? false : locked || dist(1830, 1180) > 160;
  $('fdoor').disabled = locked || dist(3345, 1510) > 150;
  $('fmap').disabled = cameraMode || ventIndex >= 0 || active >= 0;
  $('fsab').disabled = locked || !!sabotage;
  $('frepair').disabled = locked || !sabotage || dist(sabotage.x, sabotage.y) > 160;
  $('fsab').classList.toggle('alert', !!sabotage);
  feat.ventMarkers.forEach((m, i) => m.setAlpha(i === nearVent() ? 1 : 0.45));
  if (!cameraMode)
    $('featurestatus').textContent = sabotage
      ? 'SABOTAGE: ' + sabotage.name + ' — ' + Math.ceil(clock) + 's. Locate the repair station.'
      : ventIndex >= 0
        ? 'Inside vent'
        : nearVent() >= 0
          ? 'Vent available [V]'
          : dist(3315, 800) <= 150
            ? 'Emergency button available [R]'
            : dist(1830, 1180) <= 160
              ? 'Security available [C]'
              : 'Explore the ship. Press M for map.';
  if (emergencyState) renderMapSabotage();
  if (locked) {
    stopMove();
    return true;
  }
  return false;
}
function blocksDoor(x, y) {
  return doorClosed && x >= 3240 && x <= 3450 && Math.abs(y - 1510) < 22;
}

class Ship extends Phaser.Scene {
  constructor() {
    super('ship');
  }
  preload() {
    for (let i = 0; i < 4; i++) this.load.image('skeld' + i, '/art/skeld-' + i + '.png');
    this.load.json('nav', '/art/skeld-nav.json');
    for (const c of crewColors)
      this.load.spritesheet('native-' + c, '/art/crew/' + c + '.png', { frameWidth: 96, frameHeight: 112 });
  }
  create() {
    scene = this;
    this.nav = this.cache.json.get('nav');
    for (let i = 0; i < 4; i++)
      this.add.image((i % 2) * 2896, Math.floor(i / 2) * 1584, 'skeld' + i).setOrigin(0);
    this.markers = [];
    this.zones = [];
    this.rings = [];
    rooms.forEach((r, i) => {
      let [n, s, x, y] = r;
      this.rings.push(
        this.add.circle(x, y, 120, 0xffee88, 0.12).setStrokeStyle(5, 0xffec79).setVisible(false),
      );
      this.markers.push(
        this.add
          .text(x, y - 105, '!', {
            fontFamily: 'Arial',
            fontStyle: 'bold',
            fontSize: '54px',
            color: '#fff0a0',
            stroke: '#181c2c',
            strokeThickness: 9,
          })
          .setOrigin(0.5)
          .setDepth(3),
      );
      let z = this.add
        .zone(x, y, 240, 240)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => open(i));
      z.disableInteractive();
      this.zones.push(z);
    });
    this.player = this.physics.add
      .sprite(3315, 860, 'native-' + crewColor, 0)
      .setOrigin(0.5, 108 / 112)
      .setDepth(5);
    for (const c of crewColors)
      this.anims.create({
        key: 'walk-' + c,
        frames: this.anims.generateFrameNumbers('native-' + c, { start: 1, end: 12 }),
        frameRate: 24,
        repeat: -1,
      });
    this.keys = this.input.keyboard.addKeys('W,A,S,D,E,UP,DOWN,LEFT,RIGHT');
    this.cameras.main.setBounds(0, 0, 5792, 3168);
    this.cameras.main.setZoom(0.68);
    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    installFeatures(this);
    initMapSabotage();
    refresh();
    proximity();
  }
  // Arrow keys are captured by addKeys; Space is captured only while walking
  // the map, so it still presses buttons inside task and repair panels.
  captureSpace(on) {
    if (on === this.spaceCaptured) return;
    this.spaceCaptured = on;
    if (on) this.input.keyboard.addCapture('SPACE');
    else this.input.keyboard.removeCapture('SPACE');
  }
  canWalk(x, y) {
    if (blocksDoor(x, y)) return false;
    const n = this.nav,
      c = Math.floor(x / n.cell),
      r = Math.floor(y / n.cell);
    return c >= 0 && r >= 0 && c < n.cols && r < n.rows && n.grid[r * n.cols + c] === '1';
  }
  update(t, delta) {
    this.captureSpace(
      active < 0 && !menuOpen && !document.activeElement?.closest('input, textarea, select, button, a'),
    );
    if (featureTick(delta)) return;
    if (active >= 0) {
      this.player.setVelocity(0);
      return;
    }
    let k = this.keys,
      x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0),
      y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0),
      p = this.player;
    let len = Math.hypot(x, y) || 1,
      dist = (420 * Math.min(delta, 50)) / 1000,
      steps = Math.max(1, Math.ceil(dist / 6));
    for (let j = 0; j < steps; j++) {
      let dx = ((x / len) * dist) / steps,
        dy = ((y / len) * dist) / steps;
      if (this.canWalk(p.x + dx, p.y)) p.x += dx;
      if (this.canWalk(p.x, p.y + dy)) p.y += dy;
    }
    if (x) p.setFlipX(x < 0);
    if (x || y) p.anims.play('walk-' + crewColor, true);
    else {
      p.anims.stop();
      p.setTexture('native-' + crewColor, 0);
    }
    proximity();
    if (Phaser.Input.Keyboard.JustDown(k.E) && near >= 0) open(near);
  }
}
$('rooms').innerHTML = rooms
  .map(
    (r, i) =>
      '<button disabled style="opacity:.4;cursor:not-allowed" data-room="' + i + '">' + r[0] + '</button>',
  )
  .join('');
document.querySelectorAll('[data-room]').forEach((b) => (b.onclick = () => open(+b.dataset.room)));
const hint = document.createElement('p');
hint.id = 'proximity';
hint.style.color = '#fff0a0';
hint.setAttribute('role', 'status');
hint.textContent = 'Walk closer to a mission to unlock it.';
$('rooms').before(hint);
const intro = $('home').querySelector('p');
if (intro)
  intro.textContent =
    'Move with WASD or arrow keys. Approach a mission, then click its highlighted room or press E.';
const picker = document.createElement('div');
picker.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:12px 0';
picker.innerHTML =
  '<strong>Choose crewmate:</strong>' +
  crewColors
    .map(
      (c) =>
        '<button type=button data-color=' +
        c +
        ' title=' +
        c +
        ' aria-label=' +
        c +
        ' style="padding:3px; margin:0"><img src="/art/crew/' +
        c +
        '-idle.png" alt="' +
        c +
        '" width=35 height=41></button>',
    )
    .join('');
$('game').before(picker);
function markColor() {
  picker.querySelectorAll('button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.color === crewColor));
    b.style.outline = b.dataset.color === crewColor ? '2px solid #fff0a0' : 'none';
  });
}
picker.querySelectorAll('button').forEach(
  (b) =>
    (b.onclick = () => {
      crewColor = b.dataset.color;
      try {
        localStorage.setItem('healthcrew-color', crewColor);
      } catch {}
      if (scene?.player) {
        scene.player.anims.stop();
        scene.player.setTexture('native-' + crewColor, 0);
      }
      markColor();
      b.blur();
    }),
);
markColor();
new Phaser.Game({
  type: Phaser.AUTO,
  width: 1000,
  height: 625,
  parent: 'game',
  physics: { default: 'arcade', arcade: { gravity: { y: 0 } } },
  scene: Ship,
  backgroundColor: '#101427',
});
const careers = ['Radiologic Technologist', 'Physical Therapist', 'Pharmacist', 'Respiratory Therapist'],
  duties = [
    'Helps patients breathe',
    'Dispenses medications',
    'Produces diagnostic images',
    'Restores physical movement',
  ],
  right = [2, 3, 1, 0],
  paths = [
    'Diagnostic Services',
    'Therapeutic Services',
    'Health Informatics',
    'Support Services',
    'Biotechnology Research & Development',
  ],
  jobs = [
    'Radiologic Technologist',
    'Physical Therapist',
    'Medical Records Specialist',
    'Sterile Processing Technician',
    'Biomedical Researcher',
  ],
  colors = ['#e94242', '#427bea', '#e9cc42', '#e56bbe'];
document.head.insertAdjacentHTML(
  'beforeend',
  '<style>#cablepanel{position:relative;display:grid;grid-template-columns:minmax(100px,36%) 1fr minmax(100px,36%);gap:0;padding:18px 12px;background:#202632;border:6px solid #82909e;border-radius:15px;box-shadow:inset 0 0 0 4px #101722;margin:20px 0;touch-action:none;user-select:none}#cablepanel .column{display:grid;gap:16px;z-index:2}#cablepanel .terminal{position:relative;min-height:72px;background:#101b2a;border:2px solid #5f7386;border-radius:8px;display:flex;align-items:center;padding:8px 18px;font-weight:600;font-size:clamp(11px,1.5vw,15px);color:#eef6ff}#cablepanel .left .terminal{padding-right:25px}#cablepanel .right .terminal{padding-left:25px}#cablepanel .plug,#cablepanel .socket{position:absolute;top:50%;transform:translateY(-50%);width:24px;height:24px;display:block;border-radius:50%;margin:0;padding:0;box-shadow:0 0 0 2px #111720;touch-action:none}#cablepanel .plug{right:-12px;border:4px solid #131923;background:var(--wire);cursor:grab}#cablepanel .plug:active{cursor:grabbing}#cablepanel .socket{left:-12px;background:#0a1019;border:4px solid #95a6b5;pointer-events:none}#cablepanel .socket.target{border-color:#e9ffcf;box-shadow:0 0 9px #e9ffcf}#cablepanel .socket.connected{background:#9bb9aa}#cablepanel svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;overflow:visible}</style>',
);
let wireLeft = [0, 1, 2, 3],
  wireRight = [0, 1, 2, 3];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function wireMarkup() {
  wireLeft = shuffle([0, 1, 2, 3]);
  wireRight = shuffle([0, 1, 2, 3]);
  return (
    '<div id="cablepanel"><div class="column left">' +
    wireLeft
      .map(
        (i) =>
          '<div class="terminal">' +
          careers[i] +
          '<button type="button" class="plug" data-plug="' +
          i +
          '" aria-label="Hold and drag cable for ' +
          c +
          '" style="--wire:' +
          colors[i] +
          '"></button></div>',
      )
      .join('') +
    '</div><div></div><div class="column right">' +
    wireRight
      .map(
        (i) =>
          '<div class="terminal"><span class="socket" data-socket="' + i + '"></span>' + duties[i] + '</div>',
      )
      .join('') +
    '</div><svg id="lines" aria-hidden="true"></svg></div><button id="clear">Clear wires</button><p id="wirehint" role="status">Hold a colored plug and drag it to a matching socket.</p>'
  );
}
function center(el) {
  let b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 };
}
function targetAt(x, y) {
  return [...document.querySelectorAll('[data-socket]')].find((el) => {
    let p = center(el);
    return Math.hypot(p.x - x, p.y - y) <= Math.min(p.r, 12);
  });
}
function paint() {
  if (!$('cablepanel')) return;
  let b = $('cablepanel').getBoundingClientRect(),
    svg = $('lines');
  let sb = svg.getBoundingClientRect();
  svg.setAttribute('viewBox', '0 0 ' + sb.width + ' ' + sb.height);
  function path(i, p, loose) {
    let a = center(document.querySelector('[data-plug="' + i + '"]')),
      x = a.x - sb.left,
      y = a.y - sb.top,
      X = p.x - sb.left,
      Y = p.y - sb.top,
      m = (x + X) / 2,
      d = 'M' + x + ' ' + y + ' C' + m + ' ' + y + ',' + m + ' ' + Y + ',' + X + ' ' + Y;
    return (
      '<path d="' +
      d +
      '" fill="none" stroke="#101622" stroke-width="12" stroke-linecap="round"/><path d="' +
      d +
      '" fill="none" stroke="' +
      colors[i] +
      '" stroke-width="7" stroke-linecap="round"/>' +
      (loose
        ? '<circle cx="' +
          X +
          '" cy="' +
          Y +
          '" r="8" fill="' +
          colors[i] +
          '" stroke="#101622" stroke-width="3"/>'
        : '')
    );
  }
  svg.innerHTML =
    Object.entries(pairs)
      .map(([i, j]) => path(i, center(document.querySelector('[data-socket="' + j + '"]')), false))
      .join('') + (drag ? path(drag.i, drag, true) : '');
  let target = drag ? targetAt(drag.x, drag.y) : null;
  document.querySelectorAll('[data-socket]').forEach((s) => {
    s.classList.toggle('target', s === target);
    s.classList.toggle('connected', Object.values(pairs).includes(+s.dataset.socket));
  });
}
function setupWires() {
  let panel = $('cablepanel');
  function cancel() {
    if (!drag) return;
    drag = null;
    paint();
    $('wirehint').textContent = 'Cable released. Hold a plug and try again.';
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) {
      cancel();
      return;
    }
    e.preventDefault();
    drag.x = e.clientX;
    drag.y = e.clientY;
    paint();
  }
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    let d = drag,
      target = targetAt(e.clientX, e.clientY);
    drag = null;
    if (target && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 8) {
      let j = +target.dataset.socket;
      Object.keys(pairs).forEach((k) => {
        if (pairs[k] === j) delete pairs[k];
      });
      pairs[d.i] = j;
      $('wirehint').textContent = 'Cable connected. ' + Object.keys(pairs).length + ' / 4 connected.';
    } else $('wirehint').textContent = 'Missed the socket. Drag the plug directly into its center.';
    paint();
  }
  panel.querySelectorAll('[data-plug]').forEach((p) => {
    p.addEventListener('pointerdown', (e) => {
      if (drag || !e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      let i = +p.dataset.plug;
      delete pairs[i];
      drag = { i, id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
      p.setPointerCapture(e.pointerId);
      $('wirehint').textContent = 'Keep holding the cable. Release inside a socket.';
      paint();
    });
    p.addEventListener('pointermove', move);
    p.addEventListener('pointerup', release);
    p.addEventListener('pointercancel', cancel);
    p.addEventListener('lostpointercapture', cancel);
  });
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', paint);
  $('clear').onclick = () => {
    drag = null;
    pairs = {};
    paint();
    $('wirehint').textContent = 'All cables disconnected.';
  };
  wireCleanup = () => {
    window.removeEventListener('blur', cancel);
    window.removeEventListener('resize', paint);
    drag = null;
  };
  paint();
}
function open(i) {
  if (emergencyState) return;
  if (active >= 0 || menuOpen || cameraMode || ventIndex >= 0 || !inRange(i) || near !== i) return;
  if (i >= 4) {
    openCareerTask(i);
    return;
  }
  active = i;
  scene.player.setVelocity(0);
  choice = -1;
  pairs = {};
  drag = null;
  $('home').hidden = true;
  $('task').hidden = false;
  let body = '',
    prompt = '';
  if (i === 0) {
    prompt = 'Identify the professional who manages mechanical ventilation.';
    body = careers.map((v, j) => '<button data-choice="' + j + '">' + v + '</button>').join('');
  }
  if (i === 1) {
    prompt =
      'Hold down a colored cable plug, drag it to the matching responsibility, and release it precisely inside the socket.';
    body = wireMarkup();
  }
  if (i === 2) {
    prompt =
      'Drag personnel records into their correct pathways, or select a record and click a destination.';
    body =
      '<div class="slot"><strong>Unassigned records</strong><div class="list" id="pool">' +
      [3, 1, 4, 0, 2]
        .map(
          (j) => '<div tabindex="0" role="button" class="token" data-job="' + j + '">' + jobs[j] + '</div>',
        )
        .join('') +
      '</div></div>' +
      paths
        .map(
          (p, j) =>
            '<div class="slot"><button data-dest="' +
            j +
            '">' +
            p +
            '</button><div class="list" id="slot' +
            j +
            '" style="min-height:32px"></div></div>',
        )
        .join('');
  }
  if (i === 3) {
    prompt = 'Vote for the impostor. Which claim is false?';
    body = [
      'A physical therapist restores movement.',
      'A pharmacist manages medications.',
      'A radiologic technologist primarily provides psychotherapy.',
      'A respiratory therapist helps patients breathe.',
    ]
      .map((v, j) => '<button data-choice="' + j + '">' + v + '</button>')
      .join('');
  }
  $('task').innerHTML =
    '<button id="back">← Ship map</button><h2>' +
    rooms[i][1] +
    '</h2><p>' +
    prompt +
    '</p>' +
    body +
    '<p><button id="verify">Verify task</button></p><p id="feedback" role="status"></p>';
  $('back').onclick = home;
  document.querySelectorAll('[data-choice]').forEach(
    (b) =>
      (b.onclick = () => {
        choice = +b.dataset.choice;
        document.querySelectorAll('[data-choice]').forEach((x) => x.classList.toggle('selected', x === b));
      }),
  );
  if (i === 1) setupWires();
  if (i === 2) {
    sorters = [...document.querySelectorAll('.list')].map((el) =>
      Sortable.create(el, { group: 'personnel', animation: 180, ghostClass: 'ghost' }),
    );
    let token = null;
    document.querySelectorAll('.token').forEach((t) => {
      t.onclick = () => {
        token = t;
        document
          .querySelectorAll('.token')
          .forEach((x) => (x.style.outline = x === t ? '2px solid #8fffea' : 'none'));
      };
      t.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          t.click();
        }
      };
    });
    document.querySelectorAll('[data-dest]').forEach(
      (b) =>
        (b.onclick = () => {
          if (token) {
            $('slot' + b.dataset.dest).append(token);
            token.style.outline = 'none';
            token = null;
          }
        }),
    );
  }
  $('verify').onclick = () => {
    let ok =
      i === 0
        ? choice === 3
        : i === 1
          ? !drag && right.every((v, j) => pairs[j] === v)
          : i === 2
            ? jobs.every(
                (_, j) =>
                  $('slot' + j).children.length === 1 &&
                  $('slot' + j).firstElementChild.dataset.job === String(j),
              )
            : choice === 2;
    if (!ok) {
      $('feedback').textContent = 'Check your research and try again.';
      return;
    }
    if (!done.includes(i)) done.push(i);
    try {
      localStorage.setItem('healthcrew-v1', JSON.stringify(done));
    } catch {}
    refresh();
    $('feedback').textContent = 'TASK COMPLETE ✓';
    $('verify').textContent = 'Return to ship';
    $('verify').onclick = home;
  };
  $('back').focus();
}
function home() {
  wireCleanup();
  wireCleanup = () => {};
  sorters.forEach((s) => s.destroy());
  sorters = [];
  active = -1;
  $('task').hidden = true;
  $('home').hidden = false;
  refresh();
}
$('reset').onclick = () => {
  if (confirm('Reset progress?')) {
    done = [];
    try {
      localStorage.removeItem('healthcrew-v1');
    } catch {}
    refresh();
  }
};
refresh();

const extraAssets = [
  'assets-tasks-card.png',
  'assets-task-ui-v7.png',
  'assets-tasks-reactor.png',
  'assets-tasks-power.png',
  'assets-tasks-steering.png',
  'assets-task-native-idcode.png',
  'assets-tasks-reactor.png',
  'assets-native-scan-front.png',
];
function finishCareer(i) {
  if (!done.includes(i)) done.push(i);
  try {
    localStorage.setItem('healthcrew-v1', JSON.stringify(done));
  } catch {}
  refresh();
  $('career-feedback').textContent = 'TASK COMPLETE ✓';
  $('career-feedback').style.color = '#8ff5a5';
  $('career-verify').textContent = 'Return to ship';
  $('career-verify').onclick = home;
  $('career-body')
    .querySelectorAll('button,input,select')
    .forEach((b) => (b.disabled = true));
}
function openCareerTask(i) {
  active = i;
  scene.player.setVelocity(0);
  $('home').hidden = true;
  $('task').hidden = false;
  let n = i - 4,
    title = rooms[i][1],
    state = {};
  $('task').innerHTML =
    '<button id="back">← Ship map</button><div class="native-career-head"><div><small>CAREER REVIEW • ' +
    rooms[i][0] +
    '</small><h2>' +
    title +
    '</h2></div><img src="/task-assets/' +
    extraAssets[n] +
    '" alt=""></div><p id="career-prompt"></p><a href="https://healthcare-career-explorer.vercel.app/" target="_blank" rel="noopener">Investigate Career Explorer ↗</a><div id="career-body"></div><button id="career-verify">Verify task</button><p id="career-feedback" role="status"></p>';
  $('back').onclick = home;
  const body = $('career-body'),
    prompt = $('career-prompt'),
    feedback = $('career-feedback');
  const option = (a) =>
    a
      .map((v, j) => '<button type="button" class="career-option" data-answer="' + j + '">' + v + '</button>')
      .join('');
  const single = (q, a, correct) => {
    prompt.textContent = q;
    const order = shuffle(a.map((v, j) => ({ v, j })));
    body.innerHTML = '<div class="career-options">' + option(order.map((o) => o.v)) + '</div>';
    body.querySelectorAll('[data-answer]').forEach(
      (b) =>
        (b.onclick = () => {
          state.answer = order[+b.dataset.answer].j;
          body.querySelectorAll('[data-answer]').forEach((x) => x.classList.toggle('selected', x === b));
        }),
    );
    return () => state.answer === correct;
  };
  function sequence(q, items) {
    prompt.textContent = q;
    let order = shuffle(items.map((v, j) => ({ v, j })));
    state.seq = [];
    body.innerHTML =
      '<div class="sequence-readout" id="seqout">Sequence: —</div><div class="sequence-grid">' +
      order.map((o, j) => '<button type="button" data-seq="' + j + '">' + o.v + '</button>').join('') +
      '</div><button id="clearseq">Clear sequence</button>';
    function draw() {
      $('seqout').textContent = 'Sequence: ' + state.seq.map((k) => items[k]).join(' → ');
      body.querySelectorAll('[data-seq]').forEach((b) => {
        let pos = state.seq.indexOf(order[+b.dataset.seq].j);
        b.disabled = pos >= 0;
        b.textContent = (pos >= 0 ? pos + 1 + '. ' : '') + order[+b.dataset.seq].v;
      });
    }
    body.querySelectorAll('[data-seq]').forEach(
      (b) =>
        (b.onclick = () => {
          state.seq.push(order[+b.dataset.seq].j);
          draw();
        }),
    );
    $('clearseq').onclick = () => {
      state.seq = [];
      draw();
    };
    return () => items.every((_, j) => state.seq[j] === j) && state.seq.length === items.length;
  }
  let verify;
  if (n === 0) {
    prompt.textContent =
      'Find the professional whose entry-level education is typically a Doctor of Pharmacy (PharmD). Select their ID, then hold and swipe it across the reader.';
    const opts = shuffle([
      'Pharmacist',
      'Physical Therapist',
      'Radiologic Technologist',
      'Medical Records Specialist',
    ]);
    state.job = '';
    state.swiped = false;
    body.innerHTML =
      '<div class="career-options">' +
      opts.map((v) => '<button data-job="' + v + '">' + v + '</button>').join('') +
      '</div><div id="swipe-reader"><div id="swipe-slot"><div id="swipe-card"><strong>CREW ID</strong><span id="cardname">Select a career</span></div></div><div id="swipe-meter">HOLD AND SWIPE →</div></div>';
    const card = $('swipe-card'),
      slot = $('swipe-slot');
    body.querySelectorAll('[data-job]').forEach(
      (b) =>
        (b.onclick = () => {
          state.job = b.dataset.job;
          state.swiped = false;
          card.style.transform = 'translateX(0px)';
          $('cardname').textContent = state.job;
          $('swipe-meter').textContent = 'HOLD AND SWIPE →';
          body.querySelectorAll('[data-job]').forEach((x) => x.classList.toggle('selected', x === b));
        }),
    );
    let drag = null;
    card.onpointerdown = (e) => {
      if (!state.job || e.button !== 0) return;
      e.preventDefault();
      drag = { id: e.pointerId, x: e.clientX, start: performance.now(), travel: 0 };
      card.setPointerCapture(e.pointerId);
    };
    card.onpointermove = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      let max = slot.clientWidth - card.offsetWidth;
      drag.travel = Math.max(0, Math.min(max, e.clientX - drag.x));
      card.style.transform = 'translateX(' + drag.travel + 'px)';
    };
    card.onpointerup = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      let max = slot.clientWidth - card.offsetWidth;
      state.swiped = max > 20 && drag.travel >= max * 0.9 && performance.now() - drag.start >= 180;
      drag = null;
      $('swipe-meter').textContent = state.swiped ? 'CARD READ' : 'SWIPE AGAIN';
      if (!state.swiped) card.style.transform = 'translateX(0px)';
    };
    card.onpointercancel = () => {
      drag = null;
      state.swiped = false;
      card.style.transform = 'translateX(0px)';
    };
    verify = () => state.job === 'Pharmacist' && state.swiped;
  }
  if (n === 1) {
    prompt.textContent =
      'Research the respiratory therapist career profile. Select all three duties that belong to this profession, then hold Download until the transfer completes.';
    const records = shuffle([
      { v: 'Monitor mechanical ventilation', ok: true },
      { v: 'Assess breathing and oxygenation', ok: true },
      { v: 'Administer respiratory treatments', ok: true },
      { v: 'Prepare dental impressions', ok: false },
      { v: 'Dispense prescription medications', ok: false },
    ]);
    state.selected = new Set();
    state.transfer = false;
    body.innerHTML =
      '<div class="career-options">' +
      records.map((r, j) => '<button data-record="' + j + '">' + r.v + '</button>').join('') +
      '</div><div class="transferbar"><div id="transferfill"></div></div><button id="download">Hold to download</button>';
    let start = 0,
      raf = 0;
    const reset = () => {
      cancelAnimationFrame(raf);
      start = 0;
      if (!state.transfer) $('transferfill').style.width = '0%';
    };
    body.querySelectorAll('[data-record]').forEach(
      (b) =>
        (b.onclick = () => {
          let j = +b.dataset.record;
          if (state.selected.has(j)) state.selected.delete(j);
          else state.selected.add(j);
          b.classList.toggle('selected', state.selected.has(j));
          state.transfer = false;
          reset();
          $('transferfill').style.width = '0%';
        }),
    );
    const dl = $('download');
    dl.onpointerdown = (e) => {
      if (e.button !== 0) return;
      dl.setPointerCapture(e.pointerId);
      start = performance.now();
      state.transfer = false;
      const tick = () => {
        if (!start || !dl.isConnected) return;
        let f = Math.min(1, (performance.now() - start) / 1200);
        $('transferfill').style.width = f * 100 + '%';
        if (f < 1) raf = requestAnimationFrame(tick);
        else {
          state.transfer = true;
          start = 0;
          feedback.textContent = 'Transfer complete.';
        }
      };
      tick();
    };
    dl.onpointerup = reset;
    dl.onpointercancel = reset;
    dl.onlostpointercapture = reset;
    verify = () => state.transfer && records.every((r, j) => state.selected.has(j) === r.ok);
  }
  if (n === 2) {
    verify = sequence(
      'Use the Career Explorer to compare the typical annual pay of these professions. Select them from lowest to highest. Use the same salary measure for all three.',
      ['Nursing Assistant', 'Registered Nurse', 'Physician (Anesthesiologist)'],
    );
  }
  if (n === 3) {
    prompt.textContent =
      'Divert power to Therapeutic Services. Turn on every switch for a career in that pathway and leave the other switches off.';
    const records = shuffle([
      { v: 'Physical Therapist', ok: true },
      { v: 'Respiratory Therapist', ok: true },
      { v: 'Pharmacist', ok: true },
      { v: 'Radiologic Technologist', ok: false },
      { v: 'Medical Records Specialist', ok: false },
    ]);
    state.on = new Set();
    body.innerHTML =
      '<div class="powerboard">' +
      records
        .map(
          (r, j) =>
            '<button class="power-switch" data-switch="' +
            j +
            '"><span class="switchtrack"><i></i></span><span>' +
            r.v +
            '</span><b>OFF</b></button>',
        )
        .join('') +
      '</div>';
    body.querySelectorAll('[data-switch]').forEach(
      (b) =>
        (b.onclick = () => {
          let j = +b.dataset.switch;
          if (state.on.has(j)) state.on.delete(j);
          else state.on.add(j);
          b.classList.toggle('on', state.on.has(j));
          b.querySelector('b').textContent = state.on.has(j) ? 'ON' : 'OFF';
        }),
    );
    verify = () => records.every((r, j) => state.on.has(j) === r.ok);
  }
  if (n === 4) {
    prompt.textContent = 'Route each crewmate to the workplace most directly associated with their duties.';
    const rec = shuffle([
      { career: 'Dental Hygienist', place: 'Dental office' },
      { career: 'Medical Laboratory Scientist', place: 'Clinical laboratory' },
      { career: 'Pharmacy Technician', place: 'Pharmacy' },
      { career: 'Emergency Medical Technician', place: 'Ambulance service' },
    ]);
    const places = shuffle(rec.map((r) => r.place));
    state.routes = {};
    body.innerHTML =
      '<div class="routeboard">' +
      rec
        .map(
          (r, j) =>
            '<div class="route-row"><strong>' +
            r.career +
            '</strong><span>→</span><select data-route="' +
            j +
            '"><option value="">Choose destination</option>' +
            places.map((v) => '<option>' + v + '</option>').join('') +
            '</select></div>',
        )
        .join('') +
      '</div>';
    verify = () => rec.every((r, j) => body.querySelector('[data-route="' + j + '"]').value === r.place);
  }
  if (n === 5) {
    prompt.textContent =
      'Investigate the typical entry-level education for each career. Use the reference key to convert the three answers into a numeric code, in the listed order.';
    body.innerHTML =
      '<div class="codeclues"><p>1. Registered Nurse (associate-degree entry route)<br>2. Physical Therapist<br>3. Pharmacy Technician (typical minimum education)</p><p>Reference key: high school diploma = 1 · associate degree = 2 · bachelor’s degree = 3 · professional doctorate = 4</p></div><output id="codeout" class="codeout">_ _ _</output><div class="keypad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'CLR']
        .map((v) => '<button data-digit="' + v + '">' + v + '</button>')
        .join('') +
      '</div>';
    state.code = '';
    body.querySelectorAll('[data-digit]').forEach(
      (b) =>
        (b.onclick = () => {
          let v = b.dataset.digit;
          if (v === 'CLR') state.code = '';
          else if (v === '⌫') state.code = state.code.slice(0, -1);
          else if (state.code.length < 3) state.code += v;
          $('codeout').textContent = state.code.padEnd(3, '_').split('').join(' ');
        }),
    );
    verify = () => state.code === '241';
  }
  if (n === 6) {
    verify = sequence(
      'Restore the reactor by putting the common U.S. physician training milestones in chronological order.',
      ['Complete undergraduate education', 'Complete medical school', 'Complete residency training'],
    );
  }
  if (n === 7) {
    verify = single(
      'Inspect the candidate profiles. Which career is most directly associated with diagnostic imaging, patient positioning, and operating X-ray equipment, rather than providing rehabilitation or dispensing medications?',
      ['Physical Therapist', 'Radiologic Technologist', 'Pharmacist', 'Respiratory Therapist'],
      1,
    );
  }
  $('career-verify').onclick = () => {
    if (verify()) finishCareer(i);
    else {
      feedback.style.color = '#ffd0ae';
      feedback.textContent = 'Task incomplete. Check your research and try again.';
    }
  };
  $('back').focus();
}

const repairDefs = {
  lights: { name: 'Lights', sites: [[2490, 1775, 'Electrical']], timed: false },
  reactor: {
    name: 'Reactor',
    sites: [
      [944, 1072, 'Reactor north'],
      [976, 1680, 'Reactor south'],
    ],
    timed: true,
  },
  oxygen: {
    name: 'Oxygen',
    sites: [
      [4240, 1264, 'O2'],
      [4112, 1648, 'Admin'],
    ],
    timed: true,
  },
  comms: { name: 'Communications', sites: [[3888, 2608, 'Communications']], timed: false },
  doors: { name: 'Doors', sites: [[3312, 1456, 'Cafeteria corridor']], timed: false },
  power: {
    name: 'Power failure',
    sites: [
      [2480, 1776, 'Electrical'],
      [3984, 1744, 'Admin'],
    ],
    timed: false,
  },
};
let emergencyState = null,
  repairCleanup = null,
  repairModules = null,
  repairLoading = false,
  repairMarkers = [],
  repairSite = -1,
  repairHoldTimer = null;
function repairNearest() {
  if (!emergencyState) return -1;
  let best = emergencyState.sites.map((a, i) => ({ i, d: dist(a[0], a[1]) })).sort((a, b) => a.d - b.d)[0];
  return best?.d <= 180 ? best.i : -1;
}
async function loadRepairModules() {
  if (repairModules) return repairModules;
  const base = '/native-lab/';
  const [l, d, c] = await Promise.all(
    ['lights.js', 'doors.js', 'code-repair.js'].map((f) => import(/* @vite-ignore */ base + f)),
  );
  await Promise.all([l.preloadLights(), d.preloadDoors()]);
  repairModules = { l, d, c };
  return repairModules;
}
function initMapSabotage() {
  const bar = $('shiptools');
  const control = document.createElement('details');
  control.id = 'teacher-test';
  control.style.cssText =
    'margin:12px 0;padding:12px;border:1px solid #8295aa;border-radius:10px;background:#233142';
  control.innerHTML =
    '<summary>Teacher sabotage controls — local test</summary><p>Choose an emergency, then travel to the repair station. Regular tasks stay locked.</p><div style="display:flex;gap:6px;flex-wrap:wrap">' +
    Object.entries(repairDefs)
      .map(([k, d]) => '<button data-emergency="' + k + '">' + d.name + '</button>')
      .join('') +
    '<label>Timer <select id="repairduration"><option>45</option><option>60</option><option>90</option></select> s</label><button id="teacherrestore">Restore systems</button></div><p id="teacherrepairstatus"></p>';
  bar.after(control);
  control
    .querySelectorAll('[data-emergency]')
    .forEach((b) => (b.onclick = () => triggerMapSabotage(b.dataset.emergency)));
  $('teacherrestore').onclick = restoreMapSabotage;
  $('fsab').hidden = true;
  $('fsab').style.display = 'none';
  $('frepair').onclick = () => {
    repairMap();
    $('frepair').blur();
  };
  featureScene.input.keyboard.on('keydown-G', () => {
    if (active < 0 && !menuOpen && !cameraMode) repairMap();
  });
  loadRepairModules().catch((e) => console.warn('Repair preload:', e));
}
function closeRepairPanel() {
  repairCleanup?.();
  repairCleanup = null;
  clearInterval(repairHoldTimer);
  repairHoldTimer = null;
  repairSite = -1;
  menuOpen = false;
  $('shipoverlay').hidden = true;
}
function triggerMapSabotage(type) {
  if (!featureScene || emergencyState) return;
  if (active >= 0) home();
  if (cameraMode) exitSecurity();
  if (ventIndex >= 0) exitVent();
  if (menuOpen) closeOverlay();
  let d = repairDefs[type];
  if (!d) return;
  emergencyState = {
    ...d,
    type,
    deadline: performance.now() + Number($('repairduration').value) * 1000,
    accepted: new Set(),
    switches: [true, false, true, false, false],
    doorSwitches: [true, false, true, false, false, true, false, true],
    code: String(10000 + Math.floor(Math.random() * 90000)),
    lockdown: false,
  };
  sabotage = { name: d.name, x: d.sites[0][0], y: d.sites[0][1] };
  clock = Number($('repairduration').value);
  feat.repair.setVisible(false);
  repairMarkers = d.sites.map(([x, y, n]) => ({
    ring: featureScene.add.circle(x, y, 42, 0xff3333, 0.18).setStrokeStyle(5, 0xff6666).setDepth(6),
    label: featureScene.add
      .text(x, y - 72, '! ' + n, {
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ff9a9a',
        stroke: '#15151a',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(7),
  }));
  if (type === 'doors') {
    doorClosed = true;
    feat.door.setVisible(true);
  }
  document.body.classList.add('ship-emergency');
  renderMapSabotage();
}
function restoreMapSabotage() {
  if (!emergencyState) return;
  closeRepairPanel();
  repairMarkers.forEach((o) => {
    o.ring.destroy();
    o.label.destroy();
  });
  repairMarkers = [];
  emergencyState = null;
  sabotage = null;
  doorClosed = false;
  feat.door.setVisible(false);
  document.body.classList.remove('ship-emergency');
  $('teacherrepairstatus').textContent = 'SYSTEMS RESTORED — missions unlocked';
  $('featurestatus').textContent = 'Systems restored. Continue your missions.';
  proximity();
}
function markRepair(i) {
  let e = emergencyState;
  if (!e) return;
  e.accepted.add(i);
  repairMarkers[i]?.ring.setStrokeStyle(5, 0x72ff9d);
  repairMarkers[i]?.label.setColor('#72ff9d');
  if (e.accepted.size >= e.sites.length) {
    restoreMapSabotage();
    return;
  }
  closeRepairPanel();
  renderMapSabotage();
}
async function repairMap() {
  let e = emergencyState,
    i = repairNearest();
  if (!e || e.lockdown || i < 0 || e.accepted.has(i) || repairLoading || menuOpen) return;
  repairLoading = true;
  openOverlay('<h2>Loading repair equipment…</h2>');
  try {
    let mods = await loadRepairModules();
    if (emergencyState !== e || !menuOpen) return;
    let root = $('shipdialog');
    repairSite = i;
    const getState = () => ({
      time: performance.now() / 1000,
      sabotage: { type: 'lights', switches: e.switches },
      closedDoors: { main: { switches: e.doorSwitches } },
    });
    const action = (a, d) => {
      if (emergencyState !== e || e.lockdown) return false;
      if (a === 'lightSwitch') {
        e.switches[d.index] = !e.switches[d.index];
        if (e.switches.every(Boolean)) queueMicrotask(() => markRepair(i));
        return true;
      }
      if (a === 'doorSwitch') {
        e.doorSwitches[d.index] = !e.doorSwitches[d.index];
        if (e.doorSwitches.every(Boolean)) queueMicrotask(() => markRepair(i));
        return true;
      }
      return false;
    };
    const api = { getState, action, onClose: closeRepairPanel, sound: () => {} };
    if (e.type === 'lights' || e.type === 'power') {
      repairCleanup = mods.l.lightsUI(root, api);
      if (e.type === 'power' && i === 0) {
        const old = repairCleanup;
        repairCleanup = () => {
          old();
          e.switches = [false, true, false, true, false];
        };
      }
    } else if (e.type === 'doors') {
      repairCleanup = mods.d.doorUI(root, 'main', api);
    } else if (e.type === 'reactor') {
      root.innerHTML =
        '<h2>Reactor hand scanner</h2><p>Local test: repair both scanner stations in sequence. Multiplayer will require two players simultaneously.</p><button id="shiphold" style="width:180px;height:180px;touch-action:none;font-size:28px">✋<br>HOLD</button><p id="holdread">Hold for 3 seconds</p><button id="repairclose">Close</button>';
      let b = $('shiphold'),
        start = 0;
      function end() {
        start = 0;
        clearInterval(repairHoldTimer);
        repairHoldTimer = null;
        b.style.background = '';
        if ($('holdread')) $('holdread').textContent = 'Hold for 3 seconds';
      }
      b.onpointerdown = (ev) => {
        ev.preventDefault();
        b.setPointerCapture(ev.pointerId);
        start = performance.now();
        b.style.background = '#206743';
        repairHoldTimer = setInterval(() => {
          let n = (performance.now() - start) / 3000;
          if ($('holdread')) $('holdread').textContent = Math.min(100, Math.floor(n * 100)) + '%';
          if (n >= 1) {
            clearInterval(repairHoldTimer);
            repairHoldTimer = null;
            markRepair(i);
          }
        }, 50);
      };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = end;
      $('repairclose').onclick = closeRepairPanel;
    } else if (e.type === 'oxygen' || e.type === 'comms') {
      root.innerHTML =
        '<h2>' +
        e.name +
        ' repair</h2><p>' +
        e.sites[i][2] +
        '</p><output style="font: bold 36px monospace;color:#a9ffa9">' +
        e.code +
        '</output><p id="repairentry" style="font: bold 30px monospace">_ _ _ _ _</p><div style="display:grid;grid-template-columns:repeat(3,65px);gap:8px">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 'CLR', 0, 'OK']
          .map((v) => '<button data-key="' + v + '" style="padding:12px">' + v + '</button>')
          .join('') +
        '</div><p id="repairmessage"></p><button id="repairclose">Close</button>';
      let value = '';
      root.querySelectorAll('[data-key]').forEach(
        (b) =>
          (b.onclick = () => {
            let k = b.dataset.key;
            if (k === 'OK') {
              if (value === e.code) markRepair(i);
              else {
                $('repairmessage').textContent = 'Incorrect code';
                value = '';
              }
            } else if (k === 'CLR') value = '';
            else if (value.length < 5) value += k;
            if ($('repairentry')) $('repairentry').textContent = value.padEnd(5, '_').split('').join(' ');
          }),
      );
      $('repairclose').onclick = closeRepairPanel;
    }
  } catch (err) {
    $('shipdialog').textContent = 'Repair panel could not load: ' + err.message;
    const b = document.createElement('button');
    b.textContent = 'Close';
    b.onclick = closeRepairPanel;
    $('shipdialog').append(b);
  } finally {
    repairLoading = false;
  }
}
function renderMapSabotage() {
  let e = emergencyState;
  if (!e) return;
  clock = e.timed ? Math.max(0, (e.deadline - performance.now()) / 1000) : 999999;
  if (e.timed && clock <= 0 && !e.lockdown) {
    e.lockdown = true;
    closeRepairPanel();
    openOverlay('<h2>LOCKDOWN</h2><p>Time expired. Teacher restoration required.</p>');
  }
  const status = e.lockdown
    ? 'LOCKDOWN — teacher restoration required'
    : e.name.toUpperCase() +
      ' SABOTAGED — ' +
      (e.timed ? Math.ceil(clock) + 's — ' : '') +
      e.accepted.size +
      '/' +
      e.sites.length +
      ' stations repaired — REGULAR MISSIONS LOCKED';
  $('teacherrepairstatus').textContent = status;
  $('featurestatus').textContent = status;
  $('frepair').disabled =
    e.lockdown ||
    menuOpen ||
    cameraMode ||
    ventIndex >= 0 ||
    repairNearest() < 0 ||
    e.accepted.has(repairNearest());
  $('fmeeting').disabled = true;
  $('fsab').disabled = true;
  if (e.type === 'comms') $('fsecurity').disabled = true;
}

function mountMissionHUD() {
  const game = document.getElementById('game'),
    progress = document.getElementById('progress');
  if (!game || !progress) return;
  let wrapper = progress.parentElement;
  let label = [...wrapper.querySelectorAll('*')].find(
    (el) => el !== progress && el.children.length === 0 && /TASKS COMPLETE/i.test(el.textContent),
  );
  if (!label) {
    label = [...document.querySelectorAll('header *')].find(
      (el) => el.children.length === 0 && /TASKS COMPLETE/i.test(el.textContent),
    );
  }
  const hud = document.createElement('div');
  hud.id = 'mission-hud';
  if (label) hud.append(label);
  else {
    let fallback = document.createElement('span');
    fallback.textContent = done.length + ' / ' + rooms.length + ' TASKS COMPLETE';
    hud.append(fallback);
    new MutationObserver(() => {
      fallback.textContent = progress.value + ' / ' + progress.max + ' TASKS COMPLETE';
    }).observe(progress, { attributes: true });
  }
  hud.append(progress);
  game.append(hud);
}
if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', mountMissionHUD, { once: true });
else mountMissionHUD();
