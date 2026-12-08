/* Serp: el joc de la serp dels mòbils de sempre. Fletxes o 2/4/6/8; amb el dit, llisca o toca el costat. */
const W = 16, H = 16;
export default {
  id: 'serp', name: 'Serp', version: 1, api: 1,
  desc: 'El joc de la serp de tota la vida. Fletxes o 2, 4, 6 i 8.',
  icon: { bg: '#5f9e2f', pal: { a: '#1f3a0b', g: '#9be05a', r: '#e23b2e', w: '#ffffff' }, px: [
    '................',
    '................',
    '..........rr....',
    '..........rr....',
    '................',
    '..aaaaaaa.......',
    '..aggggga.......',
    '..aaaaaga.......',
    '......aga..aaaa.',
    '......agaaaagwa.',
    '......aggggggga.',
    '......aaaaaaaaa.',
    '................',
    '................',
    '................',
    '................'] },

  open(h) {
    const { el } = h;
    let s, cvs, ctx, scoreEl, loop = null, best = h.store.get('best', 0);
    let speed = h.store.get('speed', 1);
    const reset = () => { s = { body: [[5, 8], [4, 8], [3, 8]], dir: [1, 0], next: [1, 0], food: null, score: 0, over: false, paused: true }; food(); };
    const food = () => { do { s.food = [Math.floor(Math.random() * W), Math.floor(Math.random() * H)]; } while (s.body.some(p => p[0] === s.food[0] && p[1] === s.food[1])); };
    reset();
    const col = () => { const cs = getComputedStyle(document.body); return { fg: cs.getPropertyValue('--fg').trim() || '#000', acc: cs.getPropertyValue('--accent').trim(), lcd: h.theme() === 'lcd' }; };
    function draw() {
      if (!ctx) return;
      const c = col(), k = cvs.width / W;
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      ctx.fillStyle = c.fg;
      s.body.forEach(([x, y], i) => ctx.fillRect(x * k + 1, y * k + 1, k - 2, k - 2));
      if (!c.lcd) { ctx.fillStyle = c.acc; const [x, y] = s.body[0]; ctx.fillRect(x * k + 1, y * k + 1, k - 2, k - 2); }
      ctx.fillStyle = c.lcd ? c.fg : '#e23b2e';
      const [fx, fy] = s.food; ctx.beginPath(); ctx.arc(fx * k + k / 2, fy * k + k / 2, k / 2 - 2, 0, 7); ctx.fill();
      scoreEl.textContent = `Punts: ${s.score}   Rècord: ${best}` + (s.over ? '   · Fi!' : s.paused ? '   · Pausa' : '');
    }
    function step() {
      if (s.paused || s.over) return;
      s.dir = s.next;
      const [hx, hy] = s.body[0], nx = (hx + s.dir[0] + W) % W, ny = (hy + s.dir[1] + H) % H;
      if (s.body.slice(0, -1).some(p => p[0] === nx && p[1] === ny)) {
        s.over = true; navigator.vibrate?.(200);
        if (s.score > best) { best = s.score; h.store.set('best', best); h.toast('Rècord nou: ' + best + '! 🏆', 3000); }
        setK(); draw(); return;
      }
      s.body.unshift([nx, ny]);
      if (nx === s.food[0] && ny === s.food[1]) { s.score += speed + 1; food(); navigator.vibrate?.(15); } else s.body.pop();
      draw();
    }
    const start = () => { clearInterval(loop); loop = setInterval(step, [220, 150, 100, 70][speed]); };
    const turn = d => { if (s.over) return; if (d[0] === -s.dir[0] && d[1] === -s.dir[1]) return; s.next = d; if (s.paused) { s.paused = false; setK(); } };
    const toggle = () => { if (s.over) { reset(); draw(); setK(); return; } s.paused = !s.paused; setK(); draw(); };
    const setK = () => h.setKeys({ left: ['Opcions', opts], center: [s.over ? 'Nova' : s.paused ? 'Juga' : 'Pausa', toggle] });
    const opts = () => { s.paused = true; h.menu('Serp', [
      { label: 'Velocitat', sub: ['Lenta', 'Normal', 'Ràpida', 'Molt ràpida'][speed], fn: () => h.menu('Velocitat', ['Lenta', 'Normal', 'Ràpida', 'Molt ràpida'].map((n, i) => ({ label: (i === speed ? '● ' : '○ ') + n, fn: () => { speed = i; h.store.set('speed', i); start(); } }))) },
      { label: 'Partida nova', fn: () => { reset(); } },
      { label: 'Com es juga', fn: () => h.info('Serp', 'Menja les pomes i no et mosseguis la cua. Les parets no maten: surts per l\'altra banda.\n\nFletxes o 2, 4, 6, 8: gira.\nOK o 5: pausa.\nAmb el dit: llisca cap on vulguis girar.') }]); };
    const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], 2: [0, -1], 8: [0, 1], 4: [-1, 0], 6: [1, 0] };
    return {
      title: 'Serp',
      render(b) {
        scoreEl = el('div', { class: 'pad center small' });
        const side = Math.min(innerWidth - 24, 340, innerHeight - 190);
        cvs = el('canvas', { width: W * 20, height: H * 20, style: `display:block;margin:0 auto;width:${side}px;height:${side}px;border:2px solid var(--fg);touch-action:none` });
        ctx = cvs.getContext('2d');
        let p0 = null;
        cvs.addEventListener('pointerdown', e => (p0 = [e.clientX, e.clientY]));
        cvs.addEventListener('pointerup', e => {
          if (!p0) return; const dx = e.clientX - p0[0], dy = e.clientY - p0[1]; p0 = null;
          if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {   // toc: gira cap al costat tocat
            const r = cvs.getBoundingClientRect(), [hx, hy] = s.body[0], k = r.width / W;
            const tx = e.clientX - r.left - (hx + .5) * k, ty = e.clientY - r.top - (hy + .5) * k;
            if (s.paused && !s.over) return toggle();
            return turn(Math.abs(tx) > Math.abs(ty) ? [Math.sign(tx), 0] : [0, Math.sign(ty)]);
          }
          turn(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
        });
        b.append(scoreEl, cvs);
        draw(); start(); setTimeout(setK);
      },
      onKey(e) {
        if (DIRS[e.key]) { turn(DIRS[e.key]); return true; }
        if (e.key === '5' || e.key === ' ') { toggle(); return true; }
      },
      onClose() { clearInterval(loop); },
      onBack() { clearInterval(loop); return false; },
      keys: { left: ['Opcions'], center: ['Juga'] },
    };
  },
};
