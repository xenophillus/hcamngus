import { preloadLights, lightsUI } from './lights.js';
import { preloadDoors, doorUI } from './doors.js';
import { codeRepairUI } from './code-repair.js';
import { preloadTaskArt, taskUI } from './task-panels.js';
import { SoundBank } from './audio.js';
const $ = (id) => document.getElementById(id),
  root = $('panel'),
  state = { time: 0, sabotage: null, closedDoors: {} },
  names = {
    lights: 'Lights',
    reactor: 'Reactor',
    oxygen: 'Oxygen',
    comms: 'Communications',
    doors: 'Doors',
    seismic: 'Seismic instability',
    power: 'Power failure',
  };
let cleanup = null,
  station = 0,
  locked = false,
  deadline = 0,
  holds = [false, false],
  holdStart = 0,
  ready = false,
  epoch = performance.now();
const bank = new SoundBank();
const sound = (n, v, o) => bank.play(n, v, o || {});
document.addEventListener('pointerdown', () => bank.unlock(), { once: true });
const code = () => String(10000 + Math.floor(Math.random() * 90000));
function close() {
  cleanup?.();
  cleanup = null;
  root.innerHTML = '<p>Choose a repair station to reopen its panel.</p>';
}
function restore() {
  close();
  state.sabotage = null;
  state.closedDoors = {};
  locked = false;
  holds = [false, false];
  $('stations').innerHTML = '';
  root.innerHTML = '<h2>SYSTEMS RESTORED</h2><p>Both players can resume their missions.</p>';
  sound('complete');
  render();
}
function action(a, d) {
  let s = state.sabotage;
  if (!s || locked) return false;
  if (a === 'lightSwitch') {
    s.switches[d.index] = !s.switches[d.index];
    if (s.switches.every(Boolean)) queueMicrotask(restore);
    return true;
  }
  if (a === 'doorSwitch') {
    let x = state.closedDoors.main;
    x.switches[d.index] = !x.switches[d.index];
    if (x.switches.every(Boolean)) queueMicrotask(restore);
    return true;
  }
  if (a === 'panelCode') {
    if (String(d.code) !== s.codes.value) return false;
    s.codes.accepted[station] = state.time + 10;
    if (Object.values(s.codes.accepted).filter((v) => v > state.time).length === 2) queueMicrotask(restore);
    return true;
  }
  return false;
}
function open(i = 0) {
  if (!state.sabotage || locked) return;
  close();
  station = i;
  let s = state.sabotage;
  const api = {
    getState: () => state,
    getPlayer: () => ({ id: 'player' + (i + 1) }),
    action,
    onClose: close,
    sound,
  };
  if (s.type === 'lights' || s.type === 'power') {
    let proxy = { ...api, getState: () => ({ ...state, sabotage: { ...state.sabotage, type: 'lights' } }) };
    cleanup = lightsUI(root, proxy);
  } else if (s.type === 'doors') {
    cleanup = doorUI(root, 'main', api);
  } else if (s.type === 'comms' || s.type === 'oxygen') {
    cleanup = codeRepairUI(root, api);
    if (s.type === 'oxygen') {
      let observer = new MutationObserver(() => {
        const h = root.querySelector('h2');
        if (h && h.textContent !== 'Restore Oxygen') h.textContent = 'Restore Oxygen';
      });
      observer.observe(root, { subtree: true, childList: true });
      const old = cleanup;
      cleanup = () => {
        observer.disconnect();
        old?.();
      };
    }
  } else {
    root.innerHTML =
      '<h2>Dual scanner repair</h2><p>Simulate two players holding separate scanners simultaneously. Use the two pointer controls or hold keys 1 and 2 together for three seconds.</p><div class="scanner-grid"><button class="scanner" data-h="0"><span>✋</span>Scanner A</button><button class="scanner" data-h="1"><span>✋</span>Scanner B</button></div><p id="holdstatus">Waiting for both players</p>';
    const buttons = [...root.querySelectorAll('[data-h]')];
    function set(i, v) {
      holds[i] = v;
      buttons[i]?.classList.toggle('held', v);
      if (!holds.every(Boolean)) holdStart = 0;
    }
    buttons.forEach((b, i) => {
      b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        set(i, true);
      };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => set(i, false);
    });
    const down = (e) => {
        if (e.key === '1' || e.key === '2') set(+e.key - 1, true);
      },
      up = (e) => {
        if (e.key === '1' || e.key === '2') set(+e.key - 1, false);
      },
      blur = () => {
        set(0, false);
        set(1, false);
      };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    cleanup = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      blur();
    };
  }
}
function trigger(type) {
  if (!ready) return;
  close();
  locked = false;
  holds = [false, false];
  holdStart = 0;
  state.closedDoors = {};
  let s = { type, switches: [true, false, true, false, false] };
  if (type === 'oxygen' || type === 'comms') s.codes = { value: code(), accepted: {}, next: state.time + 10 };
  if (type === 'doors')
    state.closedDoors.main = { switches: [true, false, true, false, false, true, false, true] };
  state.sabotage = s;
  deadline = state.time + Number($('duration').value);
  $('stations').innerHTML = '';
  const labels =
    type === 'oxygen'
      ? ['O2 panel', 'Admin panel']
      : type === 'comms'
        ? ['Communications panel A', 'Communications panel B']
        : ['Open repair panel'];
  labels.forEach((n, i) => {
    const b = document.createElement('button');
    b.textContent = n;
    b.onclick = () => open(i);
    $('stations').append(b);
  });
  open();
  sound('alarm', 0.45);
  render();
}
function render() {
  state.time = (performance.now() - epoch) / 1000;
  let s = state.sabotage;
  const el = $('state');
  el.classList.toggle('emergency', !!s);
  el.textContent = s
    ? locked
      ? 'LOCKDOWN — teacher restore required'
      : names[s.type] +
        ' SABOTAGED — ' +
        Math.max(0, Math.ceil(deadline - state.time)) +
        's — ALL MISSIONS LOCKED'
    : 'SYSTEMS NORMAL — missions available';
  document
    .querySelectorAll('.missionstate')
    .forEach((v) => (v.textContent = s ? 'Missions locked' : 'Missions available'));
  if (!s || locked) return;
  if (state.time >= deadline) {
    locked = true;
    close();
    root.innerHTML = '<h2>LOCKDOWN</h2><p>Time expired. Teacher restoration required.</p>';
    render();
    return;
  }
  if (s.codes && state.time >= s.codes.next) {
    s.codes.value = code();
    s.codes.accepted = {};
    s.codes.next = state.time + 10;
  }
  if ((s.type === 'reactor' || s.type === 'seismic') && holds.every(Boolean)) {
    holdStart ||= state.time;
    const elapsed = state.time - holdStart;
    if ($('holdstatus'))
      $('holdstatus').textContent =
        'Both scanners active: ' + Math.min(100, Math.floor((elapsed / 3) * 100)) + '%';
    if (elapsed >= 3) restore();
  } else if ($('holdstatus')) $('holdstatus').textContent = 'Waiting for both players';
}
document.querySelectorAll('[data-s]').forEach((b) => {
  b.disabled = true;
  b.onclick = () => trigger(b.dataset.s);
});
$('restore').onclick = restore;
try {
  await Promise.all([preloadLights(), preloadDoors(), preloadTaskArt()]);
  ready = true;
  document.querySelectorAll('[data-s]').forEach((b) => (b.disabled = false));
  render();
  setInterval(render, 80);
} catch (e) {
  $('state').textContent = 'Repair artwork failed to load: ' + e.message;
}
