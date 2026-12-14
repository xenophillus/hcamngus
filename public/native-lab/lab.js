import { preloadNativeTasks, nativeTaskUI, NATIVE_TASK_TYPES } from './native-task-runtime.js';
import { preloadTaskArt, taskUI } from './task-panels.js';
import { SoundBank } from './audio.js';
const tasks = [
    ['wires', 'Fix Wiring', 'Electrical'],
    ['card', 'Swipe Card', 'Admin'],
    ['power', 'Divert Power', 'Electrical'],
    ['accept', 'Accept Power', 'Navigation'],
    ['course', 'Chart Course', 'Navigation'],
    ['numbers', 'Unlock Manifolds', 'Reactor'],
    ['sequence', 'Start Reactor', 'Reactor'],
    ['download', 'Download Data', 'Communications'],
    ['upload', 'Upload Data', 'Admin'],
    ['sample', 'Inspect Sample — start', 'MedBay'],
    ['sample-result', 'Inspect Sample — return', 'MedBay'],
    ['scan', 'Submit Scan', 'MedBay'],
    ['records', 'Sort Records', 'Records'],
    ['idcode', 'Enter ID Code', 'Admin'],
    ['align', 'Align Engine Output', 'Upper Engine'],
    ['distributor', 'Calibrate Distributor', 'Electrical'],
    ['filter', 'Clean O2 Filter', 'O2'],
    ['garbage', 'Empty Garbage', 'Storage'],
    ['ventclean', 'Clean Vent', 'Electrical'],
    ['steering', 'Stabilize Steering', 'Navigation'],
    ['shields', 'Prime Shields', 'Shields'],
    ['fuel', 'Fuel Engines', 'Storage'],
    ['asteroids', 'Clear Asteroids', 'Weapons'],
    ['lights', 'Fix Lights', 'Electrical'],
    ['oxygen', 'Restore Oxygen', 'O2'],
    ['repair', 'Reactor Hand Scanner', 'Reactor'],
    ['canisters', 'Fill Canisters', 'O2'],
    ['weather', 'Record Temperature / Weather', 'Outside'],
    ['diagnostics', 'Run Diagnostics', 'Launchpad'],
    ['plants', 'Water Plants', 'Greenhouse'],
    ['artifacts', 'Store Artifacts', 'Specimen'],
    ['safe', 'Unlock Safe', 'Cargo Bay'],
    ['breakers', 'Reset Breakers', 'Electrical'],
    ['fans', 'Start Fans', 'Ventilation'],
    ['photos', 'Develop Photos', 'Darkroom'],
    ['ruby', 'Polish Ruby', 'Vault'],
    ['toilet', 'Clean Toilet', 'Lounge'],
    ['mannequin', 'Dress Mannequin', 'Vault'],
    ['tapes', 'Rewind Tapes', 'Security'],
    ['shower', 'Fix Shower', 'Showers'],
    ['towels', 'Pick Up Towels', 'Showers'],
    ['burger', 'Make Burger', 'Kitchen'],
    ['beverage', 'Buy Beverage', 'Cafeteria'],
    ['process', 'Process Data', 'Office'],
    ['sort', 'Sort Samples', 'Laboratory'],
    ['assemble', 'Assemble Artifact', 'Laboratory'],
    ['decon', 'Decontaminate', 'Main Hall'],
  ],
  $ = (id) => document.getElementById(id),
  root = $('taskroot'),
  status = $('labstatus');
let cleanup = null;
let loaded = false;
const bank = new SoundBank(() => $('sound').checked);
function cue(n, v, o) {
  return bank.play(n, v, o || {});
}
document.addEventListener('pointerdown', () => bank.unlock(), { once: true });
$('taskselect').innerHTML = tasks
  .map((t, i) => '<option value="' + i + '">' + t[1] + ' · ' + t[2] + '</option>')
  .join('');
function open() {
  if (!loaded) return;
  cleanup?.();
  cleanup = null;
  root.innerHTML = '';
  const [type, name, room] = tasks[+$('taskselect').value];
  let saved = {};
  let t = {
    type,
    name,
    room,
    id: 'lab-' + type,
    stage: type === 'sample-result' ? 1 : 0,
    stages: type === 'sample' || type === 'sample-result' ? 2 : 1,
    playerColor: 'CYAN',
  };
  status.textContent = 'Playing: ' + name;
  try {
    const finish = () => {
      status.textContent = 'TASK COMPLETED — ' + name;
    };
    const failure = () => {
      status.textContent = 'Try again — ' + name;
    };
    cleanup = NATIVE_TASK_TYPES[type]
      ? nativeTaskUI(root, t, finish, cue, saved, failure, () => {})
      : taskUI(root, t, finish, cue, saved, failure, () => {});
    root.querySelector('.close-modal')?.addEventListener('click', () => {
      cleanup?.();
      cleanup = null;
      root.innerHTML = '<p>Select a task and press Open task.</p>';
      status.textContent = 'Task closed.';
    });
  } catch (e) {
    cleanup?.();
    root.textContent = 'Task could not open: ' + e.message;
    status.textContent = 'Task error';
    console.error(e);
  }
}
$('launch').onclick = $('replay').onclick = open;
$('taskselect').onchange = open;
try {
  await Promise.all([preloadNativeTasks(), preloadTaskArt()]);
  loaded = true;
  status.textContent = 'Ready — ' + tasks.length + ' original task variants';
  open();
} catch (e) {
  status.textContent = 'Asset loading failed: ' + e.message;
  console.error(e);
}
