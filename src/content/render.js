// Draws a mission from the mission engine inside a station panel.
// renderMission(root, mission) returns { read, cleanup }:
//   read()     the student's current response, in the shape checkAnswer expects
//   cleanup()  removes window listeners when the panel closes
// Nothing here knows which station or ship it is drawn in.
import Sortable from 'sortablejs';

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const WIRE_COLORS = ['#e94242', '#427bea', '#e9cc42', '#e56bbe'];
const WIRE_NAMES = ['red', 'blue', 'yellow', 'pink'];

function keyBlock(m) {
  let h = '';
  if (m.clues) h += '<p>' + m.clues.map(esc).join('<br>') + '</p>';
  if (m.key) h += '<p><strong>Reference key</strong><br>' + m.key.map(esc).join('<br>') + '</p>';
  return h ? '<div class="codeclues">' + h + '</div>' : '';
}

const renderers = {
  keypad(root, m) {
    let code = '';
    root.innerHTML =
      keyBlock(m) +
      '<output class="codeout" aria-live="polite">_</output><div class="keypad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'CLR']
        .map((v) => '<button type="button" data-digit="' + v + '">' + v + '</button>')
        .join('') +
      '</div>';
    const out = root.querySelector('.codeout');
    const draw = () => (out.textContent = code ? code.split('').join(' ') : '_');
    const press = (v) => {
      if (v === 'CLR') code = '';
      else if (v === '⌫') code = code.slice(0, -1);
      else if (code.length < m.maxDigits) code += v;
      draw();
    };
    root.querySelectorAll('[data-digit]').forEach((b) => (b.onclick = () => press(b.dataset.digit)));
    const onKey = (e) => {
      if (e.target.closest('input, select, textarea')) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('⌫');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return {
      read: () => code,
      reset: () => ((code = ''), draw()),
      cleanup: () => window.removeEventListener('keydown', onKey),
    };
  },

  order(root, m) {
    let seq = [];
    root.innerHTML =
      keyBlock(m) +
      '<div class="sequence-readout">Sequence: —</div><div class="sequence-grid">' +
      m.items.map((it) => '<button type="button" data-seq="' + esc(it.id) + '"></button>').join('') +
      '</div><button type="button" class="clearseq">Clear sequence</button>';
    const label = Object.fromEntries(m.items.map((it) => [it.id, it.label]));
    const draw = () => {
      root.querySelector('.sequence-readout').textContent =
        'Sequence: ' + (seq.length ? seq.map((id) => label[id]).join(' → ') : '—');
      root.querySelectorAll('[data-seq]').forEach((b) => {
        const pos = seq.indexOf(b.dataset.seq);
        b.disabled = pos >= 0;
        b.textContent = (pos >= 0 ? pos + 1 + '. ' : '') + label[b.dataset.seq];
      });
    };
    root.querySelectorAll('[data-seq]').forEach((b) => (b.onclick = () => (seq.push(b.dataset.seq), draw())));
    root.querySelector('.clearseq').onclick = () => ((seq = []), draw());
    draw();
    return {
      read: () => seq.slice(),
      reset: () => ((seq = []), draw()),
      cleanup() {},
    };
  },

  swipe(root, m) {
    let seq = [],
      chosen = null,
      drag = null;
    root.innerHTML =
      '<div class="career-options">' +
      m.items
        .map((it) => '<button type="button" data-job="' + esc(it.id) + '">' + esc(it.label) + '</button>')
        .join('') +
      '</div><div id="swipe-reader"><div id="swipe-slot"><div id="swipe-card"><strong>CREW ID</strong><span class="cardname">Select a card</span></div></div><div id="swipe-meter">SELECT A CARD, THEN HOLD AND SWIPE →</div></div><div class="sequence-readout">Swiped: —</div><button type="button" class="clearseq">Clear log</button>';
    const label = Object.fromEntries(m.items.map((it) => [it.id, it.label]));
    const card = root.querySelector('#swipe-card'),
      slot = root.querySelector('#swipe-slot'),
      meter = root.querySelector('#swipe-meter');
    const draw = () => {
      root.querySelector('.sequence-readout').textContent =
        'Swiped: ' + (seq.length ? seq.map((id) => label[id]).join(' → ') : '—');
      root.querySelectorAll('[data-job]').forEach((b) => {
        b.disabled = seq.includes(b.dataset.job);
        b.classList.toggle('selected', b.dataset.job === chosen);
      });
      root.querySelector('.cardname').textContent = chosen ? label[chosen] : 'Select a card';
      card.style.transform = 'translateX(0px)';
    };
    root.querySelectorAll('[data-job]').forEach(
      (b) =>
        (b.onclick = () => {
          chosen = b.dataset.job;
          meter.textContent = 'HOLD AND SWIPE →';
          draw();
        }),
    );
    card.onpointerdown = (e) => {
      if (!chosen || e.button !== 0) return;
      e.preventDefault();
      drag = {
        id: e.pointerId,
        x: e.clientX,
        start: performance.now(),
        travel: 0,
      };
      card.setPointerCapture(e.pointerId);
    };
    card.onpointermove = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const max = slot.clientWidth - card.offsetWidth;
      drag.travel = Math.max(0, Math.min(max, e.clientX - drag.x));
      card.style.transform = 'translateX(' + drag.travel + 'px)';
    };
    card.onpointerup = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const max = slot.clientWidth - card.offsetWidth;
      const ms = performance.now() - drag.start;
      const ok = max > 20 && drag.travel >= max * 0.9 && ms >= 180;
      drag = null;
      if (ok) {
        seq.push(chosen);
        meter.textContent = 'CARD READ: ' + label[chosen].toUpperCase();
        chosen = null;
      } else meter.textContent = ms < 180 ? 'TOO FAST. SWIPE AGAIN' : 'BAD READ. SWIPE AGAIN';
      draw();
    };
    card.onpointercancel = () => {
      drag = null;
      draw();
    };
    // Keyboard path: Enter on the card reader logs the selected card.
    card.tabIndex = 0;
    card.onkeydown = (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && chosen) {
        e.preventDefault();
        seq.push(chosen);
        meter.textContent = 'CARD READ: ' + label[chosen].toUpperCase();
        chosen = null;
        draw();
      }
    };
    root.querySelector('.clearseq').onclick = () => ((seq = []), (chosen = null), draw());
    draw();
    return {
      read: () => seq.slice(),
      reset: () => ((seq = []), (chosen = null), draw()),
      cleanup() {},
    };
  },

  switches(root, m) {
    const on = new Set();
    root.innerHTML =
      '<div class="powerboard">' +
      m.items
        .map(
          (it) =>
            '<button type="button" class="power-switch" data-switch="' +
            esc(it.id) +
            '"><span class="switchtrack"><i></i></span><span>' +
            esc(it.label) +
            '</span><b>OFF</b></button>',
        )
        .join('') +
      '</div>';
    const draw = () =>
      root.querySelectorAll('[data-switch]').forEach((b) => {
        const v = on.has(b.dataset.switch);
        b.classList.toggle('on', v);
        b.setAttribute('aria-pressed', v);
        b.querySelector('b').textContent = v ? 'ON' : 'OFF';
      });
    root.querySelectorAll('[data-switch]').forEach(
      (b) =>
        (b.onclick = () => {
          const id = b.dataset.switch;
          on.has(id) ? on.delete(id) : on.add(id);
          draw();
        }),
    );
    draw();
    return {
      read: () => [...on].sort(),
      reset: () => (on.clear(), draw()),
      cleanup() {},
    };
  },

  sort(root, m) {
    let sorters = [],
      token = null;
    const build = () => {
      sorters.forEach((s) => s.destroy());
      root.innerHTML =
        '<div class="slot"><strong>Unfiled records</strong><div class="list" data-bin="">' +
        m.items
          .map(
            (it) =>
              '<div tabindex="0" role="button" class="token" data-item="' +
              esc(it.id) +
              '">' +
              esc(it.label) +
              '</div>',
          )
          .join('') +
        '</div></div>' +
        m.bins
          .map(
            (b) =>
              '<div class="slot"><button type="button" data-dest="' +
              esc(b.id) +
              '">' +
              esc(b.label) +
              '</button><div class="list" data-bin="' +
              esc(b.id) +
              '" style="min-height:32px"></div></div>',
          )
          .join('');
      sorters = [...root.querySelectorAll('.list')].map((el) =>
        Sortable.create(el, {
          group: 'records',
          animation: 180,
          ghostClass: 'ghost',
        }),
      );
      root.querySelectorAll('.token').forEach((t) => {
        t.onclick = () => {
          token = t;
          root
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
      root.querySelectorAll('[data-dest]').forEach(
        (b) =>
          (b.onclick = () => {
            if (!token) return;
            root.querySelector('.list[data-bin="' + CSS.escape(b.dataset.dest) + '"]').append(token);
            token.style.outline = 'none';
            token = null;
          }),
      );
    };
    build();
    return {
      read() {
        const r = {};
        root.querySelectorAll('.list').forEach((l) => {
          if (l.dataset.bin) l.querySelectorAll('.token').forEach((t) => (r[t.dataset.item] = l.dataset.bin));
        });
        return r;
      },
      reset: build,
      cleanup: () => sorters.forEach((s) => s.destroy()),
    };
  },

  route(root, m) {
    root.innerHTML =
      '<div class="routeboard">' +
      m.items
        .map(
          (it) =>
            '<div class="route-row"><strong>' +
            esc(it.label) +
            '</strong><span>→</span><select data-route="' +
            esc(it.id) +
            '" aria-label="Destination for ' +
            esc(it.label) +
            '"><option value="">Choose wing</option>' +
            m.options.map((o) => '<option value="' + esc(o.id) + '">' + esc(o.label) + '</option>').join('') +
            '</select></div>',
        )
        .join('') +
      '</div>';
    return {
      read() {
        const r = {};
        root.querySelectorAll('[data-route]').forEach((s) => s.value && (r[s.dataset.route] = s.value));
        return r;
      },
      reset: () => root.querySelectorAll('[data-route]').forEach((s) => (s.value = '')),
      cleanup() {},
    };
  },

  cables(root, m) {
    let pairs = {},
      drag = null;
    const color = Object.fromEntries(m.left.map((l, i) => [l.id, WIRE_COLORS[i]]));
    root.innerHTML =
      '<div id="cablepanel"><div class="column left">' +
      m.left
        .map(
          (l, i) =>
            '<div class="terminal">' +
            esc(l.label) +
            '<button type="button" class="plug" data-plug="' +
            esc(l.id) +
            '" aria-label="' +
            WIRE_NAMES[i] +
            ' cable for ' +
            esc(l.label) +
            '" style="--wire:' +
            WIRE_COLORS[i] +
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
            '" aria-label="Socket ' +
            (j + 1) +
            '">' +
            esc(r.label) +
            '</button></div>',
        )
        .join('') +
      '</div><svg class="cablelines" aria-hidden="true"></svg></div><button type="button" class="clearwires">Clear wires</button><p class="wirehint" role="status">Hold a colored plug and drag it to the matching duty. Keyboard: press a plug, then a duty.</p>';
    const panel = root.querySelector('#cablepanel'),
      svg = root.querySelector('.cablelines'),
      hint = root.querySelector('.wirehint'),
      sel = (a, v) => root.querySelector('[' + a + '="' + CSS.escape(v) + '"]');
    const center = (el) => {
      const b = el.getBoundingClientRect();
      return {
        x: b.left + b.width / 2,
        y: b.top + b.height / 2,
        r: b.width / 2,
      };
    };
    const targetAt = (x, y) =>
      [...root.querySelectorAll('[data-socket]')].find((el) => {
        const p = center(el);
        return Math.hypot(p.x - x, p.y - y) <= Math.max(p.r, 14);
      });
    function paint() {
      if (!panel.isConnected) return;
      const sb = svg.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + sb.width + ' ' + sb.height);
      const path = (id, p, loose) => {
        const a = center(sel('data-plug', id)),
          x = a.x - sb.left,
          y = a.y - sb.top,
          X = p.x - sb.left,
          Y = p.y - sb.top,
          mid = (x + X) / 2,
          d = 'M' + x + ' ' + y + ' C' + mid + ' ' + y + ',' + mid + ' ' + Y + ',' + X + ' ' + Y;
        return (
          '<path d="' +
          d +
          '" fill="none" stroke="#101622" stroke-width="12" stroke-linecap="round"/><path d="' +
          d +
          '" fill="none" stroke="' +
          color[id] +
          '" stroke-width="7" stroke-linecap="round"/>' +
          (loose
            ? '<circle cx="' +
              X +
              '" cy="' +
              Y +
              '" r="8" fill="' +
              color[id] +
              '" stroke="#101622" stroke-width="3"/>'
            : '')
        );
      };
      svg.innerHTML =
        Object.entries(pairs)
          .map(([i, j]) => path(i, center(sel('data-socket', j)), false))
          .join('') + (drag ? path(drag.id, drag, true) : '');
      const target = drag ? targetAt(drag.x, drag.y) : null;
      root.querySelectorAll('[data-socket]').forEach((s) => {
        s.classList.toggle('target', s === target);
        s.classList.toggle('connected', Object.values(pairs).includes(s.dataset.socket));
      });
    }
    const connect = (plug, socket) => {
      for (const k of Object.keys(pairs)) if (pairs[k] === socket) delete pairs[k];
      pairs[plug] = socket;
      hint.textContent =
        'Cable connected. ' + Object.keys(pairs).length + ' / ' + m.left.length + ' connected.';
    };
    const cancel = () => {
      if (!drag) return;
      drag = null;
      paint();
      hint.textContent = 'Cable released. Hold a plug and try again.';
    };
    let picked = null;
    root.querySelectorAll('[data-plug]').forEach((p) => {
      p.addEventListener('pointerdown', (e) => {
        if (drag || !e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        delete pairs[p.dataset.plug];
        drag = {
          id: p.dataset.plug,
          pid: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          sx: e.clientX,
          sy: e.clientY,
        };
        p.setPointerCapture(e.pointerId);
        hint.textContent = 'Keep holding the cable. Release inside a socket.';
        paint();
      });
      p.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        if (e.pointerType === 'mouse' && !(e.buttons & 1)) return cancel();
        e.preventDefault();
        drag.x = e.clientX;
        drag.y = e.clientY;
        paint();
      });
      p.addEventListener('pointerup', (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        const d = drag,
          t = targetAt(e.clientX, e.clientY);
        drag = null;
        if (t && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 8) connect(d.id, t.dataset.socket);
        else hint.textContent = 'Missed the socket. Drag the plug directly into its center.';
        paint();
      });
      p.addEventListener('pointercancel', cancel);
      p.addEventListener('lostpointercapture', cancel);
      p.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        picked = p.dataset.plug;
        hint.textContent = 'Plug selected. Now choose a duty.';
      });
    });
    root.querySelectorAll('[data-socket-pick]').forEach(
      (b) =>
        (b.onclick = (e) => {
          if (!picked || e.detail > 0) return; // pointer users drag the cable
          connect(picked, b.dataset.socketPick);
          picked = null;
          paint();
        }),
    );
    root.querySelector('.clearwires').onclick = () => {
      drag = null;
      pairs = {};
      paint();
      hint.textContent = 'All cables disconnected.';
    };
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', paint);
    requestAnimationFrame(paint);
    return {
      read: () => (drag ? null : { ...pairs }),
      reset: () => (
        (pairs = {}),
        (drag = null),
        paint(),
        (hint.textContent = 'Cables sparked and dropped out. Reconnect them.')
      ),
      cleanup() {
        window.removeEventListener('blur', cancel);
        window.removeEventListener('resize', paint);
      },
    };
  },
};

export function renderMission(root, mission) {
  const r = renderers[mission.kind];
  if (!r) throw new Error('No renderer for ' + mission.kind);
  return r(root, mission);
}
