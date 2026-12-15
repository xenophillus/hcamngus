// Mini games for career missions.
//
// renderMission(root, mission, ctx) draws the mini game for a mission from the
// mission engine and returns { read, reset, cleanup }:
//   read()     the student's current response, in the shape checkAnswer expects
//   reset()    puts the game back to its starting state after a wrong answer
//   cleanup()  stops animation and removes window listeners when the panel closes
// ctx.submit()  is called by the game when the student finishes its action
//               (pulls the handle, connects the last line, files the last box…)
// ctx.locked()  is true while the station is cooling down or already complete;
//               games ignore input then.
//
// Every game is original artwork drawn with HTML, CSS and SVG. The career fact
// a student looks up in the Career Explorer decides the right move; the game
// itself never shows the answer.
import { EDU_SHORT, GAME_FOR } from './games.js';

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const q = (root, attr, v) => root.querySelector('[' + attr + '="' + CSS.escape(v) + '"]');
const LINE_COLORS = ['#2ec4b6', '#ff9f1c', '#b388ff', '#a7d948'];
const LINE_NAMES = ['teal', 'orange', 'violet', 'lime'];
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function frame(root, game, html, hint) {
  root.innerHTML =
    '<div class="mg mg-game-' +
    game +
    '">' +
    html +
    '<p class="mg-hint" role="status">' +
    esc(hint) +
    '</p></div>';
  const g = root.querySelector('.mg');
  return { g, hint: (t) => (g.querySelector('.mg-hint').textContent = t) };
}

// requestAnimationFrame loop with a capped time step in seconds.
function loop(step) {
  let raf = 0,
    last = performance.now(),
    on = true;
  const f = (t) => {
    if (!on) return;
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;
    step(dt);
    raf = requestAnimationFrame(f);
  };
  raf = requestAnimationFrame(f);
  return () => {
    on = false;
    cancelAnimationFrame(raf);
  };
}

// Pointer drag with capture. Handlers get the pointer event.
function draggable(el, { start, move, end }) {
  let id = null;
  el.addEventListener('pointerdown', (e) => {
    if (id !== null || !e.isPrimary || e.button !== 0) return;
    if (start(e) === false) return;
    e.preventDefault();
    id = e.pointerId;
    el.setPointerCapture(id);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    e.preventDefault();
    move(e);
  });
  const stop = (e, ok) => {
    if (e.pointerId !== id) return;
    id = null;
    end(e, ok);
  };
  el.addEventListener('pointerup', (e) => stop(e, true));
  el.addEventListener('pointercancel', (e) => stop(e, false));
}

// A button the student holds down for `ms` to finish the game.
function holdButton(btn, ms, ctx, onDone) {
  let t0 = 0,
    raf = 0;
  const paint = (f) => btn.style.setProperty('--fill', (f * 100).toFixed(1) + '%');
  const stop = () => {
    cancelAnimationFrame(raf);
    t0 = 0;
    paint(0);
  };
  const begin = () => {
    if (t0 || ctx.locked() || btn.disabled) return;
    t0 = performance.now();
    const step = () => {
      if (!t0 || !btn.isConnected) return;
      const f = Math.min(1, (performance.now() - t0) / ms);
      paint(f);
      if (f < 1) raf = requestAnimationFrame(step);
      else {
        t0 = 0;
        onDone();
        setTimeout(() => paint(0), 300);
      }
    };
    step();
  };
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    btn.setPointerCapture(e.pointerId);
    begin();
  });
  btn.addEventListener('pointerup', stop);
  btn.addEventListener('pointercancel', stop);
  btn.addEventListener('lostpointercapture', stop);
  btn.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault();
      begin();
    }
  });
  btn.addEventListener('keyup', (e) => (e.key === 'Enter' || e.key === ' ') && stop());
  return stop;
}

function keyBlock(m) {
  return m.key
    ? '<details class="mg-key"><summary>Education key</summary><p>' +
        m.key.map(esc).join('<br>') +
        '</p></details>'
    : '';
}

// Lays out loose items in rows inside a stage without overlap.
function scatter(items, w, h, iw, ih, rand = Math.random) {
  const cols = Math.max(1, Math.floor(w / (iw + 20)));
  const rows = Math.ceil(items.length / cols);
  return items.map((_, k) => {
    const c = k % cols,
      r = Math.floor(k / cols);
    const cw = w / cols,
      rh = h / rows;
    return {
      x: c * cw + (cw - iw) * (0.2 + 0.6 * rand()),
      y: r * rh + Math.max(0, rh - ih) * (0.2 + 0.6 * rand()),
    };
  });
}

const games = {
  // ---- Pay vault: roll three number wheels, then pull the handle ----------
  lock(root, m, ctx) {
    const n = m.maxDigits;
    let digits = Array(n).fill(0);
    const wheel = (i) =>
      '<div class="mg-wheel" data-wheel="' +
      i +
      '" tabindex="0" role="spinbutton" aria-valuemin="0" aria-valuemax="9" aria-label="Wheel ' +
      (i + 1) +
      '"><button type="button" class="mg-roll" data-roll="' +
      i +
      ':1" aria-label="Wheel ' +
      (i + 1) +
      ' up">▲</button><div class="mg-window"><div class="mg-strip">' +
      [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => '<span>' + d + '</span>').join('') +
      '</div></div><button type="button" class="mg-roll" data-roll="' +
      i +
      ':-1" aria-label="Wheel ' +
      (i + 1) +
      ' down">▼</button></div>';
    const { g, hint } = frame(
      root,
      'lock',
      '<div class="mg-vault"><div class="mg-door"><div class="mg-wheels"><span class="mg-unit">$</span>' +
        Array.from({ length: n }, (_, i) => wheel(i)).join('') +
        '<span class="mg-unit">,000</span></div><div class="mg-bolts"><i></i><i></i><i></i><i></i></div></div>' +
        '<div class="mg-handle-track"><button type="button" class="mg-handle" data-handle aria-label="Pull the vault handle"><span>PULL</span></button></div></div>',
      'Roll each wheel (drag it, or tap ▲ ▼), then drag the handle all the way down.',
    );
    const draw = () =>
      digits.forEach((d, i) => {
        const w = q(g, 'data-wheel', String(i));
        w.setAttribute('aria-valuenow', d);
        w.querySelector('.mg-strip').style.transform = 'translateY(' + -(d + 1) * 1.2 + 'em)';
      });
    const roll = (i, by) => {
      if (ctx.locked()) return;
      digits[i] = (digits[i] + by + 10) % 10;
      draw();
    };
    g.querySelectorAll('[data-roll]').forEach((b) => {
      const [i, by] = b.dataset.roll.split(':').map(Number);
      b.onclick = () => roll(i, by);
    });
    g.querySelectorAll('[data-wheel]').forEach((w) => {
      const i = +w.dataset.wheel;
      const win = w.querySelector('.mg-window');
      let y0 = 0;
      draggable(win, {
        start: (e) => ((y0 = e.clientY), !ctx.locked()),
        move: (e) => {
          const steps = Math.trunc((y0 - e.clientY) / 22);
          if (steps) {
            roll(i, steps > 0 ? 1 : -1);
            y0 = e.clientY;
          }
        },
        end() {},
      });
      w.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          roll(i, e.key === 'ArrowUp' ? 1 : -1);
        } else if (/^[0-9]$/.test(e.key)) {
          digits[i] = +e.key;
          draw();
        }
      });
    });
    const handle = g.querySelector('[data-handle]'),
      track = g.querySelector('.mg-handle-track');
    let pull = 0;
    const setPull = (f) => {
      pull = Math.max(0, Math.min(1, f));
      handle.style.setProperty('--pull', pull.toFixed(3));
    };
    let hy = 0;
    const release = () => {
      const pulled = pull > 0.88;
      setPull(0);
      if (pulled) {
        hint('Handle pulled. Checking the combination…');
        ctx.submit();
      } else hint('Pull the handle all the way down to open the vault.');
    };
    draggable(handle, {
      start: (e) => ((hy = e.clientY), !ctx.locked()),
      move: (e) => setPull((e.clientY - hy) / (track.clientHeight - handle.offsetHeight)),
      end: (e, ok) => (ok ? release() : setPull(0)),
    });
    handle.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !ctx.locked()) {
        e.preventDefault();
        setPull(1);
        setTimeout(release, 200);
      }
    });
    draw();
    return {
      read: () => String(parseInt(digits.join(''), 10)),
      reset: () => {
        digits = Array(n).fill(0);
        draw();
        hint('The vault stayed shut. Check the pay benchmark and roll the wheels again.');
      },
      cleanup() {},
    };
  },

  // ---- Growth throttle: push a lever to a percent, then hold Ignite --------
  lever(root, m, ctx) {
    const MAX = 30;
    let value = 0;
    const ticks = Array.from({ length: MAX + 1 }, (_, v) =>
      v % 5 === 0
        ? '<span class="mg-tick major" style="--v:' + v + '"><b>' + v + '%</b></span>'
        : '<span class="mg-tick" style="--v:' + v + '"></span>',
    ).join('');
    const { g, hint } = frame(
      root,
      'lever',
      '<div class="mg-engine"><div class="mg-throttle" data-throttle style="--max:' +
        MAX +
        '"><div class="mg-scale">' +
        ticks +
        '</div><div class="mg-slot"></div><div class="mg-knob" data-knob tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="' +
        MAX +
        '" aria-label="Throttle, percent growth"></div></div><div class="mg-console"><div class="mg-readout"><small>GROWTH 2025–2035</small><output data-readout>0%</output></div><div class="mg-flame" aria-hidden="true"><i></i><i></i><i></i></div><button type="button" class="mg-hold" data-ignite>Hold to ignite</button></div></div>',
      'Drag the throttle to the percent, then hold Ignite until the bar fills.',
    );
    const thr = g.querySelector('[data-throttle]'),
      knob = g.querySelector('[data-knob]');
    const draw = () => {
      thr.style.setProperty('--val', value);
      knob.setAttribute('aria-valuenow', value);
      g.querySelector('[data-readout]').textContent = value + '%';
      g.style.setProperty('--power', value / MAX);
    };
    const fromY = (y) => {
      const r = thr.querySelector('.mg-slot').getBoundingClientRect();
      return Math.round(((r.bottom - y) / r.height) * MAX);
    };
    const set = (v) => {
      if (ctx.locked()) return;
      value = Math.max(0, Math.min(MAX, v));
      draw();
    };
    draggable(thr, {
      start: (e) => !ctx.locked() && set(fromY(e.clientY)) !== false,
      move: (e) => set(fromY(e.clientY)),
      end() {},
    });
    knob.addEventListener('keydown', (e) => {
      const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
      if (by) {
        e.preventDefault();
        set(value + by);
      }
    });
    const stopHold = holdButton(g.querySelector('[data-ignite]'), 1200, ctx, () => {
      hint('Ignition at ' + value + '%. Checking…');
      ctx.submit();
    });
    draw();
    return {
      read: () => String(value),
      reset: () => {
        stopHold();
        value = 0;
        draw();
        hint('Engine stalled. Check the projected growth and set the throttle again.');
      },
      cleanup: stopHold,
    };
  },

  // ---- Education valves: turn three valves to a level, then hold Open ------
  valves(root, m, ctx) {
    const n = m.careers.length;
    let lv = Array(n).fill(0);
    const titles = m.clues.map((c) => c.replace(/^\d+\.\s*/, ''));
    const spokes = [0, 60, 120]
      .map((a) => '<rect x="-4" y="-44" width="8" height="88" rx="4" transform="rotate(' + a + ')"/>')
      .join('');
    const { g, hint } = frame(
      root,
      'valves',
      '<div class="mg-pipes">' +
        titles
          .map(
            (t, i) =>
              '<div class="mg-valve-unit"><div class="mg-tag">' +
              (i + 1) +
              '. ' +
              esc(t) +
              '</div><div class="mg-valve" data-valve="' +
              i +
              '" tabindex="0" role="spinbutton" aria-valuemin="0" aria-valuemax="5" aria-label="Valve for ' +
              esc(t) +
              '"><svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="44" class="rim"/><g class="spokes">' +
              spokes +
              '</g><circle r="12" class="hub"/></svg></div><div class="mg-gauge"><div class="mg-pips">' +
              [1, 2, 3, 4, 5].map((k) => '<i data-pip="' + k + '"></i>').join('') +
              '</div><output data-level="' +
              i +
              '">CLOSED</output></div></div>',
          )
          .join('') +
        '</div>' +
        keyBlock(m) +
        '<button type="button" class="mg-hold" data-open>Hold to open main line</button>',
      'Turn each valve (drag around it, or tap it) until its gauge shows the education route, then hold Open.',
    );
    const draw = () =>
      lv.forEach((v, i) => {
        const el = q(g, 'data-valve', String(i));
        el.setAttribute('aria-valuenow', v);
        el.querySelector('.spokes').style.transform = 'rotate(' + v * 72 + 'deg)';
        const unit = el.closest('.mg-valve-unit');
        unit.querySelectorAll('[data-pip]').forEach((p) => p.classList.toggle('on', +p.dataset.pip <= v));
        unit.querySelector('output').textContent = v ? v + ' · ' + EDU_SHORT[v] : 'CLOSED';
      });
    const turn = (i, by) => {
      if (ctx.locked()) return;
      lv[i] = (lv[i] + by + 6) % 6;
      draw();
    };
    g.querySelectorAll('[data-valve]').forEach((el) => {
      const i = +el.dataset.valve;
      let a0 = 0,
        acc = 0,
        moved = false;
      const ang = (e) => {
        const r = el.getBoundingClientRect();
        return (
          (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI
        );
      };
      draggable(el, {
        start: (e) => {
          if (ctx.locked()) return false;
          a0 = ang(e);
          acc = 0;
          moved = false;
        },
        move: (e) => {
          const a = ang(e);
          let d = a - a0;
          if (d > 180) d -= 360;
          if (d < -180) d += 360;
          a0 = a;
          acc += d;
          if (Math.abs(acc) >= 55) {
            moved = true;
            const by = acc > 0 ? 1 : -1;
            if (lv[i] + by >= 0 && lv[i] + by <= 5) turn(i, by);
            acc = 0;
          }
        },
        end: (e, ok) => ok && !moved && turn(i, 1),
      });
      el.addEventListener('keydown', (e) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (by && lv[i] + by >= 0 && lv[i] + by <= 5) {
          e.preventDefault();
          turn(i, by);
        }
      });
    });
    const stopHold = holdButton(g.querySelector('[data-open]'), 1000, ctx, () => {
      if (lv.some((v) => !v)) return hint('Every valve must be open to some level first.');
      hint('Main line opening. Checking pressure…');
      ctx.submit();
    });
    draw();
    return {
      read: () => lv.join(''),
      reset: () => {
        stopHold();
        lv = Array(n).fill(0);
        draw();
        hint('Pressure dropped. Check each Preparation summary and set the valves again.');
      },
      cleanup: stopHold,
    };
  },

  // ---- Asteroid field: shoot career asteroids in order of pay --------------
  blaster(root, m, ctx) {
    let seq = [];
    const label = Object.fromEntries(m.items.map((it) => [it.id, it.label]));
    const { g, hint } = frame(
      root,
      'blaster',
      '<div class="mg-space" data-space><svg class="mg-laser" aria-hidden="true"></svg>' +
        m.items
          .map(
            (it) =>
              '<button type="button" class="mg-rock" data-rock="' +
              esc(it.id) +
              '"><span>' +
              esc(it.label) +
              '</span></button>',
          )
          .join('') +
        '<div class="mg-turret" aria-hidden="true"></div></div><div class="mg-log" data-log>Destroyed: —</div>',
      'Tap an asteroid to fire. Destroy them in order from lowest to highest pay.',
    );
    const space = g.querySelector('[data-space]');
    const rocks = m.items.map((it) => ({
      id: it.id,
      el: q(g, 'data-rock', it.id),
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    }));
    const place = () => {
      const w = space.clientWidth || 800,
        h = space.clientHeight - 90;
      const spots = scatter(rocks, w, h, 170, 70);
      rocks.forEach((r, k) => {
        r.x = spots[k].x;
        r.y = spots[k].y;
        const a = Math.random() * Math.PI * 2,
          s = reduceMotion() ? 0 : 22 + Math.random() * 16;
        r.vx = Math.cos(a) * s;
        r.vy = Math.sin(a) * s;
        r.el.classList.remove('hit');
        r.el.disabled = false;
      });
    };
    const stop = loop((dt) => {
      const w = space.clientWidth,
        h = space.clientHeight - 80;
      for (const r of rocks) {
        if (seq.includes(r.id)) continue;
        const rw = r.el.offsetWidth,
          rh = r.el.offsetHeight;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        if (r.x < 0 || r.x > w - rw) ((r.vx *= -1), (r.x = Math.max(0, Math.min(w - rw, r.x))));
        if (r.y < 0 || r.y > h - rh) ((r.vy *= -1), (r.y = Math.max(0, Math.min(h - rh, r.y))));
      }
      // Asteroids bounce off each other so one never hides another.
      const live = rocks.filter((r) => !seq.includes(r.id));
      for (let i = 0; i < live.length; i++)
        for (let j = i + 1; j < live.length; j++) {
          const A = live[i],
            B = live[j];
          const ox = Math.min(A.x + A.el.offsetWidth, B.x + B.el.offsetWidth) - Math.max(A.x, B.x),
            oy = Math.min(A.y + A.el.offsetHeight, B.y + B.el.offsetHeight) - Math.max(A.y, B.y);
          if (ox <= 0 || oy <= 0) continue;
          if (ox < oy) {
            const s = A.x < B.x ? -1 : 1;
            A.x += (s * ox) / 2;
            B.x -= (s * ox) / 2;
            [A.vx, B.vx] = [B.vx, A.vx];
          } else {
            const s = A.y < B.y ? -1 : 1;
            A.y += (s * oy) / 2;
            B.y -= (s * oy) / 2;
            [A.vy, B.vy] = [B.vy, A.vy];
          }
        }
      for (const r of live) r.el.style.transform = 'translate(' + r.x + 'px,' + r.y + 'px)';
    });
    const log = () =>
      (g.querySelector('[data-log]').textContent =
        'Destroyed: ' + (seq.length ? seq.map((id, k) => k + 1 + '. ' + label[id]).join('  ·  ') : '—'));
    const laser = g.querySelector('.mg-laser');
    rocks.forEach((r) =>
      r.el.addEventListener('click', () => {
        if (ctx.locked() || seq.includes(r.id)) return;
        const sb = space.getBoundingClientRect(),
          rb = r.el.getBoundingClientRect();
        laser.setAttribute('viewBox', '0 0 ' + sb.width + ' ' + sb.height);
        laser.innerHTML =
          '<line x1="' +
          sb.width / 2 +
          '" y1="' +
          (sb.height - 40) +
          '" x2="' +
          (rb.left - sb.left + rb.width / 2) +
          '" y2="' +
          (rb.top - sb.top + rb.height / 2) +
          '"/>';
        setTimeout(() => (laser.innerHTML = ''), 160);
        seq.push(r.id);
        r.el.classList.add('hit');
        r.el.disabled = true;
        log();
        if (seq.length === rocks.length) {
          hint('Field cleared. Checking the firing order…');
          setTimeout(() => ctx.submit(), 450);
        }
      }),
    );
    requestAnimationFrame(place);
    log();
    return {
      read: () => seq.slice(),
      reset: () => {
        seq = [];
        place();
        log();
        hint('Asteroids regrouped. Compare the pay benchmarks and fire again, lowest first.');
      },
      cleanup: stop,
    };
  },

  // ---- Badge scanner: slide each badge through at the right speed ----------
  swipe(root, m, ctx) {
    let seq = [],
      chosen = null,
      drag = null;
    const label = Object.fromEntries(m.items.map((it) => [it.id, it.label]));
    const { g, hint } = frame(
      root,
      'swipe',
      '<div class="mg-rack">' +
        m.items
          .map(
            (it) =>
              '<button type="button" class="mg-badge-pick" data-badge="' +
              esc(it.id) +
              '"><i aria-hidden="true"></i>' +
              esc(it.label) +
              '</button>',
          )
          .join('') +
        '</div><div class="mg-scanner"><div class="mg-arch" aria-hidden="true"><b></b></div><div class="mg-lane" data-lane><div class="mg-badge" data-card tabindex="0"><small>CREW BADGE</small><span data-cardname>Pick a badge</span></div></div><div class="mg-speed" aria-hidden="true"><i data-speed></i></div></div><div class="mg-log" data-log>Scanned: —</div>',
      'Pick a badge, then slide it steadily through the scanner (not too fast, not too slow).',
    );
    const card = g.querySelector('[data-card]'),
      lane = g.querySelector('[data-lane]'),
      speed = g.querySelector('[data-speed]');
    const draw = () => {
      g.querySelector('[data-log]').textContent =
        'Scanned: ' + (seq.length ? seq.map((id, k) => k + 1 + '. ' + label[id]).join('  ·  ') : '—');
      g.querySelectorAll('[data-badge]').forEach((b) => {
        b.disabled = seq.includes(b.dataset.badge);
        b.classList.toggle('selected', b.dataset.badge === chosen);
      });
      g.querySelector('[data-cardname]').textContent = chosen ? label[chosen] : 'Pick a badge';
      card.classList.toggle('ready', !!chosen);
      card.style.transform = 'translateX(0px)';
    };
    const accept = () => {
      seq.push(chosen);
      hint('Badge accepted: ' + label[chosen] + '.');
      chosen = null;
      draw();
      if (seq.length === m.items.length) {
        hint('All badges scanned. Checking the order…');
        setTimeout(() => ctx.submit(), 400);
      }
    };
    g.querySelectorAll('[data-badge]').forEach(
      (b) =>
        (b.onclick = () => {
          if (ctx.locked()) return;
          chosen = b.dataset.badge;
          hint('Now slide the badge through the scanner →');
          draw();
        }),
    );
    draggable(card, {
      start: (e) => {
        if (!chosen || ctx.locked()) return false;
        drag = { x: e.clientX, t: performance.now(), travel: 0 };
      },
      move: (e) => {
        const max = lane.clientWidth - card.offsetWidth;
        drag.travel = Math.max(0, Math.min(max, e.clientX - drag.x));
        card.style.transform = 'translateX(' + drag.travel + 'px)';
        const ms = performance.now() - drag.t;
        speed.style.width = Math.min(100, (drag.travel / Math.max(1, max)) * 100) + '%';
        speed.className = ms < 350 && drag.travel > max * 0.6 ? 'fast' : '';
      },
      end: (e, ok) => {
        const max = lane.clientWidth - card.offsetWidth,
          ms = performance.now() - drag.t,
          far = drag.travel >= max * 0.9;
        drag = null;
        speed.style.width = '0';
        if (!ok || !far) hint('Bad read: slide the badge all the way through.');
        else if (ms < 350) hint('Too fast. Slide it again a little slower.');
        else if (ms > 2000) hint('Too slow. Slide it again in one smooth motion.');
        else return accept();
        draw();
      },
    });
    card.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && chosen && !ctx.locked()) {
        e.preventDefault();
        accept();
      }
    });
    draw();
    return {
      read: () => seq.slice(),
      reset: () => {
        seq = [];
        chosen = null;
        draw();
        hint('Scanner log wiped. Compare the pay benchmarks and scan again, lowest first.');
      },
      cleanup() {},
    };
  },

  // ---- Sample conveyor: grab capsules in order of growth -------------------
  claw(root, m, ctx) {
    let seq = [],
      busy = false;
    const label = Object.fromEntries(m.items.map((it) => [it.id, it.label]));
    const { g, hint } = frame(
      root,
      'claw',
      '<div class="mg-belt-stage" data-stage><div class="mg-claw" data-claw aria-hidden="true"><i></i><b></b></div><div class="mg-zone" aria-hidden="true"></div>' +
        m.items
          .map(
            (it) => '<div class="mg-capsule" data-capsule="' + esc(it.id) + '">' + esc(it.label) + '</div>',
          )
          .join('') +
        '<div class="mg-belt" aria-hidden="true"></div></div><div class="mg-controls"><button type="button" class="mg-big" data-grab>GRAB <small>(Space)</small></button></div><div class="mg-log" data-log>Collected: —</div>',
      'Press GRAB when a capsule is under the claw. Collect them from lowest to highest projected growth.',
    );
    const stage = g.querySelector('[data-stage]'),
      claw = g.querySelector('[data-claw]');
    const caps = m.items.map((it) => ({ id: it.id, el: q(g, 'data-capsule', it.id) }));
    let offset = 0;
    const speed = reduceMotion() ? 45 : 75;
    const geo = () => {
      const w = stage.clientWidth,
        cw = 160;
      const L = Math.max(w + cw, caps.length * (cw + 110));
      return { w, cw, L };
    };
    const xOf = (k, { cw, L }) => ((((offset + (k * L) / caps.length) % L) + L) % L) - cw;
    const stop = loop((dt) => {
      offset += speed * dt;
      const G = geo();
      caps.forEach((c, k) => {
        c.el.style.transform = 'translateX(' + xOf(k, G) + 'px)';
      });
    });
    const log = () =>
      (g.querySelector('[data-log]').textContent =
        'Collected: ' + (seq.length ? seq.map((id, k) => k + 1 + '. ' + label[id]).join('  ·  ') : '—'));
    const grab = () => {
      if (busy || ctx.locked()) return;
      busy = true;
      claw.classList.add('down');
      const G = geo(),
        cx = G.w / 2;
      const hit = caps.find((c, k) => !seq.includes(c.id) && Math.abs(xOf(k, G) + G.cw / 2 - cx) <= G.cw / 2);
      setTimeout(() => {
        if (hit) {
          seq.push(hit.id);
          hit.el.classList.add('taken');
          hint('Collected ' + label[hit.id] + '.');
          log();
        } else hint('Missed. Wait until a capsule is under the claw.');
        claw.classList.remove('down');
        setTimeout(() => {
          busy = false;
          if (hit && seq.length === caps.length) {
            hint('All capsules collected. Checking the order…');
            ctx.submit();
          }
        }, 250);
      }, 250);
    };
    g.querySelector('[data-grab]').onclick = grab;
    const onKey = (e) => {
      if (e.code !== 'Space' || e.target.closest('input, select, textarea, button')) return;
      e.preventDefault();
      grab();
    };
    window.addEventListener('keydown', onKey);
    log();
    return {
      read: () => seq.slice(),
      reset: () => {
        seq = [];
        caps.forEach((c) => c.el.classList.remove('taken'));
        log();
        hint('Capsules returned to the belt. Compare projected growth and collect again, lowest first.');
      },
      cleanup: () => {
        stop();
        window.removeEventListener('keydown', onKey);
      },
    };
  },

  // ---- Cargo stairs: stack crates by education, bottom step first ----------
  stack(root, m, ctx) {
    const n = m.items.length;
    let steps = Array(n).fill(null),
      picked = null;
    const label = Object.fromEntries(m.items.map((it) => [it.id, it.label]));
    const { g, hint } = frame(
      root,
      'stack',
      '<div class="mg-dock"><div class="mg-bay" data-bay><small>LOADING BAY</small></div><div class="mg-stairs">' +
        Array.from(
          { length: n },
          (_, k) =>
            '<div class="mg-step" data-step="' +
            k +
            '" style="--h:' +
            (k + 1) +
            '" role="button" tabindex="0" aria-label="Step ' +
            (k + 1) +
            (k === 0 ? ', least education' : k === n - 1 ? ', most education' : '') +
            '"><div class="mg-spot"></div><span>STEP ' +
            (k + 1) +
            (k === 0 ? '<br>least' : k === n - 1 ? '<br>most' : '') +
            '</span></div>',
        ).join('') +
        '</div></div>' +
        keyBlock(m),
      'Drag each crate onto a step: least formal education on the bottom step, most on the top step.',
    );
    const bay = g.querySelector('[data-bay]');
    const crates = Object.fromEntries(
      m.items.map((it) => {
        const c = document.createElement('div');
        c.className = 'mg-crate';
        c.dataset.crate = it.id;
        c.tabIndex = 0;
        c.setAttribute('role', 'button');
        c.textContent = it.label;
        return [it.id, c];
      }),
    );
    const draw = () => {
      m.items.forEach((it) => {
        const k = steps.indexOf(it.id);
        const host = k >= 0 ? q(g, 'data-step', String(k)).querySelector('.mg-spot') : bay;
        if (crates[it.id].parentElement !== host) host.append(crates[it.id]);
        crates[it.id].classList.toggle('selected', picked === it.id);
        crates[it.id].style.transform = '';
      });
    };
    const put = (id, k) => {
      const from = steps.indexOf(id);
      if (from >= 0) steps[from] = null;
      if (k >= 0) {
        if (steps[k] && from >= 0) steps[from] = steps[k];
        steps[k] = id;
      }
      picked = null;
      draw();
      if (steps.every(Boolean)) {
        hint('Cargo stacked. Checking the load…');
        setTimeout(() => ctx.submit(), 400);
      } else hint(steps.filter(Boolean).length + ' of ' + n + ' crates stacked.');
    };
    const stepAt = (x, y) =>
      [...g.querySelectorAll('[data-step]')].find((s) => {
        const r = s.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top - 80 && y <= r.bottom;
      });
    Object.values(crates).forEach((c) => {
      let sx = 0,
        sy = 0,
        moved = false;
      draggable(c, {
        start: (e) => {
          if (ctx.locked()) return false;
          sx = e.clientX;
          sy = e.clientY;
          moved = false;
          c.classList.add('dragging');
        },
        move: (e) => {
          moved ||= Math.hypot(e.clientX - sx, e.clientY - sy) > 6;
          c.style.transform = 'translate(' + (e.clientX - sx) + 'px,' + (e.clientY - sy) + 'px)';
        },
        end: (e, ok) => {
          c.classList.remove('dragging');
          if (!moved) {
            picked = picked === c.dataset.crate ? null : c.dataset.crate;
            hint(picked ? 'Now tap the step for ' + label[picked] + '.' : '');
            return draw();
          }
          const s = ok && stepAt(e.clientX, e.clientY);
          if (s) put(c.dataset.crate, +s.dataset.step);
          else if (ok && bay.contains(document.elementFromPoint(e.clientX, e.clientY)))
            put(c.dataset.crate, -1);
          else draw();
        },
      });
      c.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (ctx.locked()) return;
        picked = c.dataset.crate;
        draw();
      });
    });
    g.querySelectorAll('[data-step]').forEach((s) => {
      const go = () => !ctx.locked() && picked && put(picked, +s.dataset.step);
      s.addEventListener('click', (e) => (e.target === s || !e.target.closest('.mg-crate') ? go() : null));
      s.addEventListener(
        'keydown',
        (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go()),
      );
    });
    draw();
    return {
      read: () => steps.slice(),
      reset: () => {
        steps = Array(n).fill(null);
        picked = null;
        draw();
        hint(
          'The stack toppled. Check each Preparation summary and stack again, least education at the bottom.',
        );
      },
      cleanup() {},
    };
  },

  // ---- Supply drop: catch canisters for one pathway, then seal the hold ---
  catcher(root, m, ctx) {
    const label = Object.fromEntries(m.items.map((it) => [it.id, it.label]));
    let caught = new Set(),
      queue = [],
      falling = [],
      trayX = 0.5,
      keyDir = 0;
    const { g, hint } = frame(
      root,
      'catcher',
      '<div class="mg-sky" data-sky>' +
        m.items
          .map((it) => '<div class="mg-can" data-can="' + esc(it.id) + '"><b></b>' + esc(it.label) + '</div>')
          .join('') +
        '<div class="mg-tray" data-tray aria-hidden="true"><span>CARGO HOLD</span></div></div><div class="mg-holdlist"><strong>In the hold:</strong> <span data-held>empty</span></div><button type="button" class="mg-big" data-seal>Seal the cargo hold</button>',
      'Move the hold (mouse, finger or ← →) to catch only the ' +
        m.pathway +
        ' careers. Tap a caught career to throw it back. Then seal the hold.',
    );
    const sky = g.querySelector('[data-sky]'),
      tray = g.querySelector('[data-tray]');
    const cans = Object.fromEntries(m.items.map((it) => [it.id, q(g, 'data-can', it.id)]));
    const order = m.items.map((it) => it.id);
    const refill = () => {
      queue = order.filter((id) => !caught.has(id) && !falling.some((f) => f.id === id));
    };
    const drawHeld = () => {
      const held = g.querySelector('[data-held]');
      held.innerHTML = caught.size
        ? [...caught]
            .map(
              (id) =>
                '<button type="button" class="mg-chip" data-eject="' +
                esc(id) +
                '" title="Throw back">' +
                esc(label[id]) +
                ' ✕</button>',
            )
            .join('')
        : 'empty';
      held.querySelectorAll('[data-eject]').forEach(
        (b) =>
          (b.onclick = () => {
            if (ctx.locked()) return;
            caught.delete(b.dataset.eject);
            drawHeld();
          }),
      );
    };
    const fallSpeed = reduceMotion() ? 55 : 85;
    let gap = 0;
    const stop = loop((dt) => {
      const W = sky.clientWidth,
        H = sky.clientHeight;
      trayX = Math.max(0, Math.min(1, trayX + keyDir * dt * 0.7));
      const tw = tray.offsetWidth,
        tl = trayX * (W - tw);
      tray.style.transform = 'translateX(' + tl + 'px)';
      gap -= dt;
      if (!queue.length) refill();
      const last = falling[falling.length - 1];
      if (gap <= 0 && queue.length && (!last || last.y > H * 0.45)) {
        const id = queue.shift();
        const cw = cans[id].offsetWidth || 140;
        falling.push({ id, x: Math.random() * (W - cw), y: -60 });
        gap = 0.6;
      }
      const trayTop = H - tray.offsetHeight;
      falling = falling.filter((f) => {
        f.y += fallSpeed * dt;
        const el = cans[f.id],
          ch = el.offsetHeight,
          cw = el.offsetWidth;
        el.style.transform = 'translate(' + f.x + 'px,' + f.y + 'px)';
        el.style.visibility = 'visible';
        if (f.y + ch >= trayTop && f.y + ch <= trayTop + 26) {
          const mid = f.x + cw / 2;
          if (mid >= tl && mid <= tl + tw && !ctx.locked()) {
            caught.add(f.id);
            el.style.visibility = 'hidden';
            drawHeld();
            return false;
          }
        }
        if (f.y > H) {
          el.style.visibility = 'hidden';
          return false;
        }
        return true;
      });
    });
    sky.addEventListener('pointermove', (e) => {
      const r = sky.getBoundingClientRect(),
        tw = tray.offsetWidth;
      trayX = Math.max(0, Math.min(1, (e.clientX - r.left - tw / 2) / Math.max(1, r.width - tw)));
    });
    sky.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') sky.setPointerCapture(e.pointerId);
    });
    const onKey = (e) => {
      if (e.target.closest('input, select, textarea')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        keyDir = e.type === 'keyup' ? 0 : e.key === 'ArrowLeft' ? -1 : 1;
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    g.querySelector('[data-seal]').onclick = () => {
      if (ctx.locked()) return;
      if (!caught.size) return hint('The hold is empty. Catch the ' + m.pathway + ' careers first.');
      hint('Hold sealed. Checking the cargo…');
      ctx.submit();
    };
    Object.values(cans).forEach((el) => (el.style.visibility = 'hidden'));
    drawHeld();
    return {
      read: () => [...caught].sort(),
      reset: () => {
        caught = new Set();
        falling.forEach((f) => (cans[f.id].style.visibility = 'hidden'));
        falling = [];
        queue = [];
        drawHeld();
        hint('Cargo dumped. Check each career’s pathway and catch only the ' + m.pathway + ' careers.');
      },
      cleanup: () => {
        stop();
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('keyup', onKey);
      },
    };
  },

  // ---- Package sorter: open the right chute as each package passes ---------
  sorter(root, m, ctx) {
    let filed = {},
      cur = 0,
      x = -200,
      dropping = false;
    const open = {};
    const label = Object.fromEntries(m.items.map((it) => [it.id, it.label]));
    const { g, hint } = frame(
      root,
      'sorter',
      '<div class="mg-line" data-line><div class="mg-conveyor" aria-hidden="true"></div><div class="mg-pkg" data-pkg></div><div class="mg-chutes">' +
        m.bins
          .map(
            (b, k) =>
              '<button type="button" class="mg-chute" data-chute="' +
              esc(b.id) +
              '"><span class="mg-gate"></span><b>' +
              (k + 1) +
              '</b>' +
              esc(b.label) +
              '<span class="mg-count" data-count="' +
              esc(b.id) +
              '"></span></button>',
          )
          .join('') +
        '</div></div>',
      'When a package rides over its pathway’s chute, tap that chute (or press 1–5) to open the gate.',
    );
    const line = g.querySelector('[data-line]'),
      pkg = g.querySelector('[data-pkg]');
    const ids = m.items.map((it) => it.id);
    const speed = reduceMotion() ? 60 : 95;
    const show = () => {
      pkg.textContent = cur < ids.length ? label[ids[cur]] : '';
      pkg.dataset.pkg = cur < ids.length ? ids[cur] : '';
      pkg.className = 'mg-pkg';
      m.bins.forEach((b) => {
        const k = Object.values(filed).filter((v) => v === b.id).length;
        q(g, 'data-count', b.id).textContent = k ? '×' + k : '';
      });
    };
    const chuteUnder = () => {
      const lr = line.getBoundingClientRect(),
        mid = lr.left + x + pkg.offsetWidth / 2;
      return [...g.querySelectorAll('[data-chute]')].find((c) => {
        const r = c.getBoundingClientRect();
        return mid >= r.left && mid <= r.right;
      });
    };
    const stop = loop((dt) => {
      if (cur >= ids.length || dropping) return;
      x += speed * dt;
      if (x > line.clientWidth) x = -pkg.offsetWidth;
      pkg.style.transform = 'translateX(' + x + 'px)';
      const c = chuteUnder();
      if (c && open[c.dataset.chute] > performance.now()) {
        dropping = true;
        pkg.classList.add('drop');
        filed[ids[cur]] = c.dataset.chute;
        setTimeout(() => {
          cur++;
          x = -pkg.offsetWidth - 20;
          dropping = false;
          show();
          if (cur === ids.length) {
            hint('All packages filed. Checking the drawers…');
            ctx.submit();
          } else hint(cur + ' of ' + ids.length + ' packages filed.');
        }, 420);
      }
    });
    const gate = (c) => {
      if (ctx.locked() || dropping) return;
      open[c.dataset.chute] = performance.now() + 650;
      c.classList.add('open');
      setTimeout(() => c.classList.remove('open'), 650);
    };
    g.querySelectorAll('[data-chute]').forEach((c) => (c.onclick = () => gate(c)));
    const onKey = (e) => {
      if (e.target.closest('input, select, textarea')) return;
      const k = +e.key;
      if (k >= 1 && k <= m.bins.length) {
        e.preventDefault();
        gate(g.querySelectorAll('[data-chute]')[k - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    show();
    return {
      read: () => ({ ...filed }),
      reset: () => {
        filed = {};
        cur = 0;
        x = -200;
        dropping = false;
        show();
        hint('Drawers emptied. Check each career’s pathway and sort the packages again.');
      },
      cleanup: () => {
        stop();
        window.removeEventListener('keydown', onKey);
      },
    };
  },

  // ---- Star chart: plot each shuttle to a pathway wing, then launch -------
  route(root, m, ctx) {
    let routes = {},
      drag = null,
      picked = null,
      flying = false;
    const { g, hint } = frame(
      root,
      'route',
      '<div class="mg-chart" data-chart><div class="mg-ships">' +
        m.items
          .map(
            (it) =>
              '<button type="button" class="mg-ship" data-ship="' +
              esc(it.id) +
              '"><i aria-hidden="true"></i><span>' +
              esc(it.label) +
              '</span></button>',
          )
          .join('') +
        '</div><div></div><div class="mg-planets">' +
        m.options
          .map(
            (o, k) =>
              '<button type="button" class="mg-planet" data-planet="' +
              esc(o.id) +
              '" style="--hue:' +
              k * 67 +
              '"><i aria-hidden="true"></i><span>' +
              esc(o.label) +
              '</span></button>',
          )
          .join('') +
        '</div><svg class="mg-paths" aria-hidden="true"></svg></div><button type="button" class="mg-big" data-launch disabled>Launch shuttles</button>',
      'Drag a line from each shuttle to the wing of its career pathway (or tap a shuttle, then a wing). Then launch.',
    );
    const chart = g.querySelector('[data-chart]'),
      svg = g.querySelector('.mg-paths'),
      launch = g.querySelector('[data-launch]');
    const center = (el, side) => {
      const b = el.querySelector('i').getBoundingClientRect(),
        c = chart.getBoundingClientRect();
      return { x: b.left - c.left + b.width / 2, y: b.top - c.top + b.height / 2 };
    };
    const paint = (t = 0) => {
      if (!chart.isConnected) return;
      const c = chart.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + c.width + ' ' + c.height);
      const seg = (a, b, cls) => {
        const mx = (a.x + b.x) / 2;
        return (
          '<path class="' +
          cls +
          '" d="M' +
          a.x +
          ' ' +
          a.y +
          ' C' +
          mx +
          ' ' +
          a.y +
          ',' +
          mx +
          ' ' +
          b.y +
          ',' +
          b.x +
          ' ' +
          b.y +
          '"/>'
        );
      };
      let h = '';
      for (const [s, p] of Object.entries(routes)) {
        const a = center(q(g, 'data-ship', s)),
          b = center(q(g, 'data-planet', p));
        h += seg(a, b, 'set');
        if (t) {
          // Cubic Bézier point for the flying shuttle.
          const mx = (a.x + b.x) / 2,
            u = 1 - t;
          const px = u * u * u * a.x + 3 * u * u * t * mx + 3 * u * t * t * mx + t * t * t * b.x;
          const py = u * u * u * a.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t * t * t * b.y;
          h += '<circle class="craft" cx="' + px + '" cy="' + py + '" r="7"/>';
        }
      }
      if (drag) h += seg(center(q(g, 'data-ship', drag.id)), drag, 'live');
      svg.innerHTML = h;
      g.querySelectorAll('[data-ship]').forEach((s) => {
        s.classList.toggle('routed', !!routes[s.dataset.ship]);
        s.classList.toggle('selected', picked === s.dataset.ship);
      });
      launch.disabled = flying || Object.keys(routes).length !== m.items.length;
    };
    const planetAt = (x, y) =>
      [...g.querySelectorAll('[data-planet]')].find((p) => {
        const r = p.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      });
    g.querySelectorAll('[data-ship]').forEach((s) => {
      let sx = 0,
        sy = 0;
      draggable(s, {
        start: (e) => {
          if (ctx.locked() || flying) return false;
          sx = e.clientX;
          sy = e.clientY;
          drag = null;
        },
        move: (e) => {
          const c = chart.getBoundingClientRect();
          if (!drag && Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return;
          drag = { id: s.dataset.ship, x: e.clientX - c.left, y: e.clientY - c.top };
          paint();
        },
        end: (e, ok) => {
          const d = drag;
          drag = null;
          if (!d) {
            picked = picked === s.dataset.ship ? null : s.dataset.ship;
            hint(picked ? 'Now tap the wing for this shuttle.' : '');
            return paint();
          }
          const p = ok && planetAt(e.clientX, e.clientY);
          if (p) routes[d.id] = p.dataset.planet;
          else hint('Release the line on a wing to plot the course.');
          paint();
        },
      });
    });
    g.querySelectorAll('[data-planet]').forEach(
      (p) =>
        (p.onclick = () => {
          if (!picked || ctx.locked() || flying) return;
          routes[picked] = p.dataset.planet;
          picked = null;
          paint();
        }),
    );
    let stopFly = null;
    launch.onclick = () => {
      if (ctx.locked() || flying) return;
      flying = true;
      paint();
      hint('Shuttles away…');
      let t = 0;
      stopFly = loop((dt) => {
        t = Math.min(1, t + dt / (reduceMotion() ? 0.3 : 1.2));
        paint(t);
        if (t >= 1) {
          stopFly();
          flying = false;
          ctx.submit();
          paint();
        }
      });
    };
    window.addEventListener('resize', paint);
    requestAnimationFrame(() => paint());
    return {
      read: () => ({ ...routes }),
      reset: () => {
        routes = {};
        picked = null;
        paint();
        hint('Shuttles turned back. Check each career’s pathway and plot new courses.');
      },
      cleanup: () => {
        stopFly?.();
        window.removeEventListener('resize', paint);
      },
    };
  },

  // ---- IV lines: drag each career's line to its quoted duty ----------------
  cables(root, m, ctx) {
    let pairs = {},
      drag = null,
      picked = null;
    const color = Object.fromEntries(m.left.map((l, i) => [l.id, LINE_COLORS[i]]));
    const { g, hint } = frame(
      root,
      'cables',
      '<div id="cablepanel"><div class="column left">' +
        m.left
          .map(
            (l, i) =>
              '<div class="terminal"><span class="mg-bag" style="--wire:' +
              LINE_COLORS[i] +
              '" aria-hidden="true"></span>' +
              esc(l.label) +
              '<button type="button" class="plug" data-plug="' +
              esc(l.id) +
              '" aria-label="' +
              LINE_NAMES[i] +
              ' line for ' +
              esc(l.label) +
              '" style="--wire:' +
              LINE_COLORS[i] +
              '"></button></div>',
          )
          .join('') +
        '</div><div></div><div class="column right">' +
        m.right
          .map(
            (r, j) =>
              '<div class="terminal"><span class="socket" data-socket="' +
              esc(r.id) +
              '"></span><button type="button" class="socket-pick" data-socket-pick="' +
              esc(r.id) +
              '" aria-label="Port ' +
              (j + 1) +
              '">' +
              esc(r.label) +
              '</button></div>',
          )
          .join('') +
        '</div><svg class="cablelines" aria-hidden="true"></svg></div>',
      'Hold a line’s connector and drag it into the port for that career’s duty. Keyboard: press a connector, then a duty.',
    );
    const panel = g.querySelector('#cablepanel'),
      svg = g.querySelector('.cablelines');
    const center = (el) => {
      const b = el.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 };
    };
    const targetAt = (x, y) =>
      [...g.querySelectorAll('[data-socket]')].find((el) => {
        const p = center(el);
        return Math.hypot(p.x - x, p.y - y) <= Math.max(p.r, 18);
      });
    function paint() {
      if (!panel.isConnected) return;
      const sb = svg.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + sb.width + ' ' + sb.height);
      const path = (id, p, loose) => {
        const a = center(q(g, 'data-plug', id)),
          x = a.x - sb.left,
          y = a.y - sb.top,
          X = p.x - sb.left,
          Y = p.y - sb.top,
          sag = Math.min(60, Math.abs(X - x) * 0.25),
          d =
            'M' +
            x +
            ' ' +
            y +
            ' C' +
            (x + 60) +
            ' ' +
            (y + sag) +
            ',' +
            (X - 60) +
            ' ' +
            (Y + sag) +
            ',' +
            X +
            ' ' +
            Y;
        return (
          '<path d="' +
          d +
          '" fill="none" stroke="#e8f4f8" stroke-opacity=".55" stroke-width="11" stroke-linecap="round"/><path d="' +
          d +
          '" fill="none" stroke="' +
          color[id] +
          '" stroke-width="5" stroke-linecap="round" stroke-dasharray="' +
          (loose ? '10 6' : '0') +
          '"/>' +
          (loose
            ? '<circle cx="' +
              X +
              '" cy="' +
              Y +
              '" r="9" fill="' +
              color[id] +
              '" stroke="#e8f4f8" stroke-width="3"/>'
            : '')
        );
      };
      svg.innerHTML =
        Object.entries(pairs)
          .map(([i, j]) => path(i, center(q(g, 'data-socket', j)), false))
          .join('') + (drag ? path(drag.id, drag, true) : '');
      const target = drag ? targetAt(drag.x, drag.y) : null;
      g.querySelectorAll('[data-socket]').forEach((s) => {
        s.classList.toggle('target', s === target);
        s.classList.toggle('connected', Object.values(pairs).includes(s.dataset.socket));
      });
    }
    const connect = (plug, socket) => {
      for (const k of Object.keys(pairs)) if (pairs[k] === socket) delete pairs[k];
      pairs[plug] = socket;
      const k = Object.keys(pairs).length;
      hint('Line connected. ' + k + ' / ' + m.left.length + ' connected.');
      if (k === m.left.length) {
        hint('All lines connected. Checking flow…');
        setTimeout(() => ctx.submit(), 350);
      }
    };
    g.querySelectorAll('[data-plug]').forEach((p) => {
      let sx = 0,
        sy = 0;
      draggable(p, {
        start: (e) => {
          if (ctx.locked()) return false;
          delete pairs[p.dataset.plug];
          sx = e.clientX;
          sy = e.clientY;
          drag = { id: p.dataset.plug, x: e.clientX, y: e.clientY };
          hint('Keep holding. Release inside a port.');
          paint();
        },
        move: (e) => {
          drag.x = e.clientX;
          drag.y = e.clientY;
          paint();
        },
        end: (e, ok) => {
          const d = drag,
            t = ok && targetAt(e.clientX, e.clientY);
          drag = null;
          if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) connect(d.id, t.dataset.socket);
          else hint('Missed the port. Drag the connector right into its center.');
          paint();
        },
      });
      p.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        picked = p.dataset.plug;
        hint('Connector selected. Now choose a duty.');
      });
    });
    g.querySelectorAll('[data-socket-pick]').forEach(
      (b) =>
        (b.onclick = (e) => {
          if (!picked || e.detail > 0 || ctx.locked()) return; // pointer users drag the line
          connect(picked, b.dataset.socketPick);
          picked = null;
          paint();
        }),
    );
    window.addEventListener('resize', paint);
    requestAnimationFrame(paint);
    return {
      read: () => (drag ? null : { ...pairs }),
      reset: () => {
        pairs = {};
        drag = null;
        paint();
        hint('Lines clamped off. Re-read the Duties and Responsibilities and reconnect them.');
      },
      cleanup: () => window.removeEventListener('resize', paint),
    };
  },
};

export function gameFor(mission) {
  return GAME_FOR(mission);
}

export function renderMission(root, mission, ctx) {
  const name = GAME_FOR(mission);
  const r = games[name];
  if (!r) throw new Error('No mini game for ' + mission.template);
  root.dataset.game = name;
  return r(root, mission, ctx);
}
