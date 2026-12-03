(() => {
  'use strict';
  const film = document.getElementById('film');
  const ambient = document.getElementById('ambient');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const settings = window.FILM_MEDIA?.appearance?.motion || {};
  const strength = Math.max(0, Math.min(1.5, Number(settings.parallax ?? 1)));
  const canvas = document.createElement('canvas');
  canvas.id = 'ink-trail';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  let width = 0, height = 0, ratio = 1;
  let raf = 0, previous = 0, lastPointer = null;
  let px = 0, py = 0, targetX = 0, targetY = 0;
  let pressing = false;
  let strokeId = 0;
  let strokeHue = 0;
  const trail = [];
  const blooms = [];
  let transitionAnimations = [];
  let curtain = null;
  let pendingEnter = null;
  let echoNode = null;
  let echoAnim = null;
  const enabled = () => !reduced.matches && !document.hidden && film.dataset.motion !== 'paused';
  const cover = () => film.dataset.screen === 'cover';
  const gallery = () => film.dataset.segment === 'gallery';

  function resize() {
    width = innerWidth; height = innerHeight;
    ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function tick(now) {
    raf = 0;
    if (!enabled()) { reset(); return; }
    const dt = Math.min(48, previous ? now - previous : 16); previous = now;
    const ease = 1 - Math.exp(-dt / 115);
    px += (targetX - px) * ease; py += (targetY - py) * ease;
    ambient.style.setProperty('--look-x', `${px.toFixed(3)}px`);
    ambient.style.setProperty('--look-y', `${py.toFixed(3)}px`);
    film.style.setProperty('--art-x', `${(-px * .22).toFixed(3)}px`);
    film.style.setProperty('--art-y', `${(-py * .18).toFixed(3)}px`);
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = blooms.length - 1; i >= 0; i--) {
        const b = blooms[i];
        b.age += dt;
        if (b.age >= b.life) { blooms.splice(i, 1); continue; }
        const t = b.age / b.life;
        const r = b.r0 + (b.r1 - b.r0) * (1 - Math.pow(1 - t, 2.3));
        const fade = Math.pow(1 - t, 1.6) * b.alpha;
        const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
        grad.addColorStop(0, `rgba(${b.color},${fade})`);
        grad.addColorStop(0.45, `rgba(${b.color},${fade * 0.52})`);
        grad.addColorStop(1, `rgba(${b.color},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, r, r * b.aspect, b.angle, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].age += dt;
        if (trail[i].age >= trail[i].life) trail.splice(i, 1);
      }

      for (let i = 1; i < trail.length; i++) {
        const p0 = trail[i - 1];
        const p1 = trail[i];
        if (p0.strokeId !== p1.strokeId) continue;
        const t = Math.max(p0.age / p0.life, p1.age / p1.life);
        const fade = Math.pow(1 - t, 1.55) * p1.alpha;
        if (fade <= 0.004) continue;
        const p2 = trail[i + 1]?.strokeId === p1.strokeId ? trail[i + 1] : null;
        const sx = i >= 2 && trail[i - 2].strokeId === p0.strokeId ? (trail[i - 2].x + p0.x) / 2 : p0.x;
        const sy = i >= 2 && trail[i - 2].strokeId === p0.strokeId ? (trail[i - 2].y + p0.y) / 2 : p0.y;
        const ex = p2 ? (p1.x + p2.x) / 2 : p1.x;
        const ey = p2 ? (p1.y + p2.y) / 2 : p1.y;
        const w = p1.w * (1 - t * 0.35);

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
        ctx.quadraticCurveTo(p1.x, p1.y, ex, ey);

        ctx.lineWidth = w * 2.7;
        ctx.strokeStyle = `rgba(${p1.color},${fade * 0.14})`;
        ctx.stroke();

        ctx.lineWidth = w;
        ctx.strokeStyle = `rgba(${p1.color},${fade * 0.42})`;
        ctx.stroke();

        if (w > 2.4) {
          ctx.lineWidth = w * 0.34;
          ctx.strokeStyle = `rgba(255,244,218,${fade * 0.22})`;
          ctx.stroke();
        }
      }
      ctx.restore();
      if (curtain) {
        const elapsed = now - curtain.start;
        const p = Math.min(1, elapsed / curtain.duration);
        const veilAlpha = p < 0.36 ? p / 0.36 : Math.pow(1 - (p - 0.36) / 0.64, 1.45);
        for (const c of curtain.clouds) {
          const cp = Math.max(0, Math.min(1, (p - c.delay) / (1 - c.delay)));
          if (cp <= 0) continue;
          const easeOut = 1 - Math.pow(1 - cp, 2.4);
          const rad = c.r0 + (c.r1 - c.r0) * easeOut;
          const a = veilAlpha * c.opacity * (1 - cp * 0.25);
          if (a <= 0.004) continue;
          const grad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, rad);
          grad.addColorStop(0, `rgba(${c.color},${a})`);
          grad.addColorStop(0.45, `rgba(${c.color},${a * 0.62})`);
          grad.addColorStop(0.8, `rgba(${c.color},${a * 0.18})`);
          grad.addColorStop(1, `rgba(${c.color},0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, rad, rad * c.aspect, c.angle, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const s of curtain.sparks) {
          const sp = Math.min(1, p / s.life);
          if (sp >= 1) continue;
          const dist = s.speed * (1 - Math.pow(1 - sp, 2.2));
          const sx = s.x + Math.cos(s.dir) * dist;
          const sy = s.y + Math.sin(s.dir) * dist - sp * 18;
          const sa = (1 - sp) * s.opacity;
          ctx.fillStyle = `rgba(255,232,168,${sa})`;
          ctx.beginPath();
          ctx.arc(sx, sy, s.size * (1 - sp * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
        if (p >= 1) curtain = null;
      }
    }
    canvas.dataset.active = String(trail.length > 0 || blooms.length > 0 || Boolean(curtain));
    if (trail.length || blooms.length || curtain || Math.abs(px-targetX) + Math.abs(py-targetY) > .05) raf = requestAnimationFrame(tick);
    else previous = 0;
  }
  function schedule() { if (!raf && enabled()) raf = requestAnimationFrame(tick); }
  function clearCurtain() {
    curtain = null;
    echoAnim?.cancel();
    echoAnim = null;
    echoNode?.remove();
    echoNode = null;
  }
  function reset({ keepCurtain = false } = {}) {
    if (!keepCurtain) {
      cancelAnimationFrame(raf); raf = 0; previous = 0;
      clearCurtain();
      ctx?.clearRect(0, 0, width, height); canvas.dataset.active = 'false';
    }
    trail.length = 0; blooms.length = 0; lastPointer = null; pressing = false;
    targetX = targetY = px = py = 0;
    ambient.style.setProperty('--look-x', '0px'); ambient.style.setProperty('--look-y', '0px');
    film.style.setProperty('--art-x', '0px'); film.style.setProperty('--art-y', '0px');
  }
  function strokeColor(isPressing) {
    if (isPressing) return '232,198,132';
    return strokeHue % 3 === 0 ? '211,171,96' : '96,174,202';
  }
  function spawnBloom(x, y, scale = 1) {
    const colors = ['232,198,132', '96,174,202'];
    for (let i = 0; i < 2; i++) {
      blooms.push({
        x: x + (Math.random() - 0.5) * 8 * scale,
        y: y + (Math.random() - 0.5) * 8 * scale,
        r0: 4 * scale,
        r1: (28 + i * 16) * scale,
        age: 0,
        life: 820 + i * 240,
        color: colors[(strokeHue + i) % 2],
        alpha: (0.26 - i * 0.08) * Math.min(1.3, scale),
        aspect: 0.78 + Math.random() * 0.25,
        angle: Math.random() * Math.PI,
      });
    }
    if (blooms.length > 24) blooms.splice(0, blooms.length - 24);
  }
  function isDrawableTarget(target) {
    if (settings.inkTrail === false) return false;
    if (target.closest?.('button,input,a,.cover-content,.choice-card,.ending-content,.controls,.music-dock,.story-nav,details')) return false;
    if (!cover() && target.closest?.('#stage')) return false;
    return true;
  }
  function move(event) {
    if (!enabled() || !fine.matches || event.pointerType === 'touch') return;
    const now = performance.now();
    if (cover() || gallery()) {
      targetX = (event.clientX / width - .5) * 34 * strength;
      targetY = (event.clientY / height - .5) * 23 * strength;
    }
    const point = { x: event.clientX, y: event.clientY, time: now };
    const old = lastPointer;
    lastPointer = point;
    if (!isDrawableTarget(event.target)) {
      strokeId += 1;
      schedule();
      return;
    }
    if (old) {
      const dt = Math.max(1, now - old.time);
      const dist = Math.hypot(point.x - old.x, point.y - old.y);
      if (dt > 95 || dist > 140) {
        strokeId += 1;
        strokeHue += 1;
      }
      if (dist >= 2 && dist <= 140) {
        const speed = dist / dt;
        const baseW = pressing ? 11.5 : 6.4;
        const w = Math.max(1.8, Math.min(baseW, baseW / (1 + speed * 0.45)));
        trail.push({
          x: point.x, y: point.y, w, age: 0,
          life: pressing ? 1250 : 780,
          color: strokeColor(pressing),
          alpha: pressing ? 0.85 : 0.56,
          strokeId,
        });
        if (trail.length > 130) trail.splice(0, trail.length - 130);
        if (pressing && Math.random() < 0.22) spawnBloom(point.x, point.y, 0.55);
      }
    }
    schedule();
  }
  document.addEventListener('pointerdown', (event) => {
    if (!enabled() || !fine.matches || event.button !== 0 || event.pointerType === 'touch') return;
    if (!isDrawableTarget(event.target)) return;
    pressing = true;
    strokeId += 1;
    strokeHue += 1;
    lastPointer = { x: event.clientX, y: event.clientY, time: performance.now() };
    spawnBloom(event.clientX, event.clientY, 1.1);
    trail.push({
      x: event.clientX, y: event.clientY, w: 10.5, age: 0, life: 1200,
      color: '232,198,132', alpha: 0.82, strokeId,
    });
    schedule();
  }, { passive: true });
  addEventListener('pointerup', () => { pressing = false; }, { passive: true });
  addEventListener('pointercancel', () => { pressing = false; }, { passive: true });
  function startEnterTransition(enter) {
    clearCurtain();
    const ox = enter.origin ? enter.origin.left + enter.origin.width / 2 : width * 0.32;
    const oy = enter.origin ? enter.origin.top + enter.origin.height / 2 : height * 0.62;
    const ax = enter.artRect?.width ? enter.artRect.left + enter.artRect.width / 2 : width * 0.64;
    const ay = enter.artRect?.height ? enter.artRect.top + enter.artRect.height / 2 : height * 0.45;
    const maxR = Math.hypot(width, height) * 0.62;
    const palette = ['232,201,146', '18,28,54', '82,144,174', '211,171,96', '14,20,38'];
    const clouds = [
      { x: ox, y: oy, r0: 24, r1: maxR * 0.9, delay: 0, opacity: 0.72, color: '232,201,146', aspect: 0.85, angle: 0.3 },
      { x: ax, y: ay, r0: 60, r1: maxR * 1.05, delay: 0.04, opacity: 0.82, color: '18,28,54', aspect: 0.78, angle: -0.2 },
    ];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
      const d = 80 + Math.random() * (Math.min(width, height) * 0.45);
      clouds.push({
        x: width * 0.5 + Math.cos(a) * d * 0.9,
        y: height * 0.5 + Math.sin(a) * d * 0.65,
        r0: 36 + Math.random() * 40,
        r1: maxR * (0.48 + Math.random() * 0.36),
        delay: 0.03 + Math.random() * 0.14,
        opacity: 0.45 + Math.random() * 0.32,
        color: palette[i % palette.length],
        aspect: 0.68 + Math.random() * 0.42,
        angle: Math.random() * Math.PI,
      });
    }
    const sparks = [];
    for (let i = 0; i < 28; i++) {
      sparks.push({
        x: ox + (Math.random() - 0.5) * 32,
        y: oy + (Math.random() - 0.5) * 18,
        dir: Math.random() * Math.PI * 2,
        speed: 65 + Math.random() * 190,
        size: 1.5 + Math.random() * 2.4,
        life: 0.45 + Math.random() * 0.4,
        opacity: 0.55 + Math.random() * 0.4,
      });
    }
    curtain = { start: performance.now(), duration: 940, clouds, sparks };
    if (enter.artRect && enter.artRect.width > 30) {
      const stageRect = document.getElementById('stage')?.getBoundingClientRect();
      echoNode = document.createElement('div');
      echoNode.className = 'painting-echo';
      echoNode.setAttribute('aria-hidden', 'true');
      echoNode.style.left = `${enter.artRect.left}px`;
      echoNode.style.top = `${enter.artRect.top}px`;
      echoNode.style.width = `${enter.artRect.width}px`;
      echoNode.style.height = `${enter.artRect.height}px`;
      if (enter.artSrc) echoNode.style.backgroundImage = `url(${JSON.stringify(enter.artSrc)})`;
      document.body.append(echoNode);
      const tx = stageRect ? (stageRect.left + stageRect.width / 2) - (enter.artRect.left + enter.artRect.width / 2) : 0;
      const ty = stageRect ? (stageRect.top + stageRect.height / 2) - (enter.artRect.top + enter.artRect.height / 2) : 0;
      const sx = stageRect ? Math.min(1.35, stageRect.width / enter.artRect.width) : 1.15;
      echoAnim = echoNode.animate(
        [
          { transform: 'translate3d(0,0,0) scale(1)', opacity: 0.9, filter: 'blur(0px)' },
          { transform: `translate3d(${tx * 0.55}px,${ty * 0.55}px,0) scale(${(1 + sx) / 2})`, opacity: 0.55, filter: 'blur(1px)', offset: 0.45 },
          { transform: `translate3d(${tx}px,${ty}px,0) scale(${sx})`, opacity: 0, filter: 'blur(6px)' },
        ],
        { duration: 760, easing: 'cubic-bezier(.22,.75,.25,1)', fill: 'forwards' }
      );
      echoAnim.onfinish = () => {
        echoNode?.remove();
        echoNode = null;
        echoAnim = null;
      };
    }
    schedule();
  }
  film.addEventListener('film:enter-film', (event) => {
    if (!enabled()) return;
    const artNode = film.querySelector('.cover-mat');
    const artImg = document.getElementById('cover-image');
    pendingEnter = {
      origin: event.detail?.origin || document.getElementById('start')?.getBoundingClientRect(),
      artRect: artNode?.getBoundingClientRect(),
      artSrc: artImg && !artImg.hidden ? (artImg.currentSrc || artImg.src) : '',
    };
  });
  function reveal() {
    const enter = film.dataset.screen === 'playing' ? pendingEnter : null;
    pendingEnter = null;
    reset({ keepCurtain: Boolean(enter) });
    transitionAnimations.forEach(animation => animation.cancel());
    transitionAnimations = [];
    if (!enabled()) return;
    if (enter) startEnterTransition(enter);
    const screen = film.dataset.screen;
    const targets = screen === 'cover' ? ['.cover-content','.cover-art'] :
      screen === 'choice' ? ['.choice-card','.palette'] :
      screen === 'ending' ? ['.ending-content'] : screen === 'error' ? ['.error-card'] : ['.theater','#gallery-rail'];
    targets.forEach((selector,index) => {
      const node = film.querySelector(selector);
      if (node && node.getClientRects().length) {
        const delay = enter && selector === '.theater' ? 240 : index * 65;
        const duration = enter && selector === '.theater' ? 660 : 520;
        transitionAnimations.push(node.animate(
          [{opacity:0,translate:'0 12px',filter:'blur(3px)'},{opacity:1,translate:'0 0',filter:'blur(0)'}],
          {duration,delay,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'}));
      }
    });
  }
  const observer = new MutationObserver(records => {
    if (records.some(r => r.attributeName === 'data-screen')) reveal();
    else if (!enabled()) reset();
  });
  observer.observe(film,{attributes:true,attributeFilter:['data-screen','data-motion']});
  document.addEventListener('pointermove', move, {passive:true});
  document.documentElement.addEventListener('pointerleave', () => {lastPointer=null;targetX=targetY=0;schedule();});
  document.addEventListener('visibilitychange', () => reset());
  addEventListener('resize', resize, {passive:true});
  reduced.addEventListener('change', () => {reset();if(reduced.matches)transitionAnimations.forEach(a=>a.cancel());});
  resize(); reveal();
})();
