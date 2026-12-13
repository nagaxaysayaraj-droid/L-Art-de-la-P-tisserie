(() => {
  const params = new URLSearchParams(window.location.search);
  const isScreenshot = params.get('screenshot') === '1';
  const isReducedMotion =
    params.get('reducedMotion') === '1' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  const loader = document.getElementById('stage-loader');
  const header = document.getElementById('site-header');
  const sceneRail = document.getElementById('scene-rail');
  const railDots = Array.from(document.querySelectorAll('.rail-dot'));
  const coverTitle = document.getElementById('cover-title');
  const scrollTrack = document.getElementById('scroll-track');

  const CHAPTER_STOPS = [0.0, 0.28, 0.48, 0.68, 0.90];
  const DESSERT_DOSSIERS = {
    macaron: {
      title: 'Le Macaron Parisien',
      origin: 'Paris, 1930s · Perfected by Pierre Desfontaines at Maison Ladurée',
      history:
        'Originally brought from Renaissance Italy as single almond cookies and baked in French convents such as Nancy, the modern Parisian macaron was born when Pierre Desfontaines joined two meringue shells with rich chocolate ganache.',
      technique:
        'Aged egg whites are whipped into glossy Italian meringue and folded with finely milled almond flour (macaronnage) until the batter ribbons, then rested for 45 minutes so each shell rises with its signature ruffled pied.',
      ingredients:
        'Blanched almond meal, confectioners sugar, aged egg whites, Iranian pistachio paste, Damask rose essence, Tahitian vanilla bean, and Valrhona ganache.',
      pairing:
        'First-flush Darjeeling tea, jasmine pearl infusion, or a chilled demi-sec Champagne.',
    },
    tatin: {
      title: 'La Tarte Tatin',
      origin: 'Lamotte-Beuvron, Sologne, 1880s · Created by Stéphanie & Caroline Tatin',
      history:
        'Legend holds that Stéphanie Tatin, rushing during hunting season at Hotel Tatin, left apples caramelizing in butter and sugar too long. She covered the pan with pastry, baked it, and inverted it warm to acclaim that reached Maxim’s in Paris.',
      technique:
        'Apples are packed tightly upright in a heavy copper or cast-iron pan with salted Normandy butter and sugar, reduced into deep amber caramel before sealing under pâte feuilletée and flipping onto a platter.',
      ingredients:
        'Firm Golden Delicious or Reine des Reinettes apples, granulated cane sugar, cultured salted Normandy butter, Madagascar vanilla bean, and crisp puff pastry.',
      pairing:
        'Crème fraîche d’Isigny on the side with aged Calvados Pays d’Auge or late-harvest Chenin Blanc.',
    },
    millefeuille: {
      title: 'Le Mille-Feuille',
      origin: 'Paris, 19th Century · Codified by Master Pâtissier Antoine Carême',
      history:
        'Literally meaning "a thousand leaves," this architectural pastry evolved from Mediterranean layered cakes before Antoine Carême refined French lamination (feuilletage) into crisp, weightless pastry sheets.',
      technique:
        'Dough is wrapped around a cold butter block and folded through six precise turns, docked and baked flat under weighted trays for uniform shatter, then layered with pastry cream and combed fondant.',
      ingredients:
        'High-fat cultured butter, stone-ground pastry flour, Bourbon vanilla bean crème pâtissière, glossy sugar fondant, and dark chocolate feathering.',
      pairing:
        'Single-origin Ethiopian espresso, café crème, or a lightly oaked Sauternes.',
    },
  };

  const scenes = [
    { id: 1, el: document.getElementById('scene-1'), start: 0.0, end: 0.20, transStart: 0.0, transEnd: 0.0 },
    { id: 2, el: document.getElementById('scene-2'), start: 0.16, end: 0.40, transStart: 0.16, transEnd: 0.20 },
    { id: 3, el: document.getElementById('scene-3'), start: 0.36, end: 0.60, transStart: 0.36, transEnd: 0.40 },
    { id: 4, el: document.getElementById('scene-4'), start: 0.56, end: 0.80, transStart: 0.56, transEnd: 0.60 },
    { id: 5, el: document.getElementById('scene-5'), start: 0.76, end: 1.01, transStart: 0.76, transEnd: 0.80 },
  ].map((s) => ({
    ...s,
    zScene: s.el.querySelector('.z-scene'),
    zMid: s.el.querySelector('.z-mid'),
    zNear: s.el.querySelector('.z-near'),
    copy: s.el.querySelector('.story-copy'),
  }));

  let pointerX = 0;
  let pointerY = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  let currentProgress = 0;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };

  function getScrollProgress() {
    const paramP = params.get('p');
    if (paramP !== null && !Number.isNaN(Number(paramP))) {
      return clamp01(Number(paramP));
    }
    const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function applySceneTransforms(scene, p, px, py) {
    const { id, el, zScene, zMid, zNear, copy, start, end, transStart, transEnd } = scene;
    const isVisible = p >= start && p < end;

    if (!isVisible) {
      el.classList.remove('is-active');
      el.style.visibility = 'hidden';
      el.style.clipPath = 'none';
      if (zScene) { zScene.style.willChange = 'auto'; zScene.style.filter = 'none'; }
      if (zMid) { zMid.style.willChange = 'auto'; zMid.style.filter = 'none'; }
      if (zNear) { zNear.style.willChange = 'auto'; zNear.style.filter = 'none'; }
      return;
    }

    el.classList.add('is-active');
    el.style.visibility = 'visible';
    el.style.zIndex = String(10 + id);

    // One-way wipe/reveal strictly inside [transStart, transEnd]
    if (id > 1 && p < transEnd) {
      const wt = smoothstep(transStart, transEnd, p);
      if (id === 2) {
        const inset = (1 - wt) * 48;
        el.style.clipPath = `inset(${inset}% ${inset}% ${inset}% ${inset}% round ${Math.round((1 - wt) * 28)}px)`;
      } else if (id === 3) {
        el.style.clipPath = `inset(0 0 0 ${((1 - wt) * 100).toFixed(2)}%)`;
      } else if (id === 4) {
        el.style.clipPath = `inset(${((1 - wt) * 100).toFixed(2)}% 0 0 0)`;
      } else if (id === 5) {
        const side = (1 - wt) * 50;
        el.style.clipPath = `inset(0 ${side.toFixed(2)}% 0 ${side.toFixed(2)}%)`;
      }
    } else {
      el.style.clipPath = 'none';
    }

    const localT = clamp01((p - start) / Math.max(0.01, end - start));
    const motionScale = isReducedMotion ? 0 : 1;

    // Distinct depth speeds: z-scene (slow), z-mid (medium), z-near (fast + opposing pointer)
    const sceneScale = 1 + localT * 0.06 * motionScale;
    const midTx = lerp(-1.2, 1.2, localT) * motionScale;
    const midTy = (id === 5 ? 6 : lerp(1.5, -1.5, localT)) * motionScale;
    const nearScale = 1 + localT * 0.18 * motionScale;
    const nearTx = (id === 3 ? 2.5 : id === 4 ? -2.0 : 0) + px * -18 * motionScale;
    const nearTy = py * -12 * motionScale;

    if (zScene) {
      zScene.style.transform = `translate3d(${(px * 4 * motionScale).toFixed(2)}px, ${(py * 3 * motionScale).toFixed(2)}px, 0) scale(${sceneScale.toFixed(4)})`;
    }
    if (zMid) {
      const baseMidTy = id === 5 ? 8 : 0;
      zMid.style.transform = `translate3d(${(midTx + px * -9 * motionScale).toFixed(2)}%, ${(baseMidTy + midTy * 0.4 + py * -6 * motionScale).toFixed(2)}%, 0) scale(${(1 + localT * 0.09 * motionScale).toFixed(4)})`;
    }
    if (zNear) {
      const baseNearTy = id === 2 ? -140 : 0;
      const baseNearTx = id === 2 ? -60 : 0;
      zNear.style.transform = `translate3d(${(baseNearTx + nearTx).toFixed(2)}px, ${(baseNearTy + nearTy).toFixed(2)}px, 0) scale(${nearScale.toFixed(4)})`;

      // Selective optical rack-focus on near-lens elements during entry/exit
      if (!isReducedMotion && !isScreenshot) {
        const edgeDist = Math.min(localT, 1 - localT);
        const blurPx = edgeDist < 0.14 ? (1 - edgeDist / 0.14) * 3.2 : 0;
        zNear.style.filter = blurPx >= 0.25 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
      } else {
        zNear.style.filter = 'none';
      }
    }

    // Cover title Z-sandwiched drift
    if (id === 1 && coverTitle) {
      const titleFade = 1 - smoothstep(0.08, 0.17, p);
      const titleY = localT * -48 * motionScale;
      coverTitle.style.opacity = titleFade.toFixed(3);
      coverTitle.style.transform = `translate3d(0, ${titleY.toFixed(2)}px, 0)`;
    }

    // Chapter copy fade inside rest window
    if (copy) {
      const inT = smoothstep(transStart + 0.02, transEnd + 0.03, p);
      const outT = id === 5 ? 1 : 1 - smoothstep(end - 0.05, end - 0.01, p);
      copy.style.opacity = Math.min(inT, outT).toFixed(3);
    }
  }

  function render(p) {
    currentProgress = p;
    const showHeader = p > 0.08;
    header.classList.toggle('is-visible', showHeader);
    header.inert = !showHeader;
    if (sceneRail) {
      sceneRail.classList.toggle('is-visible', showHeader);
      sceneRail.inert = !showHeader;
      let activeIdx = 0;
      if (p >= 0.76) activeIdx = 4;
      else if (p >= 0.56) activeIdx = 3;
      else if (p >= 0.36) activeIdx = 2;
      else if (p >= 0.16) activeIdx = 1;
      railDots.forEach((dot, idx) => {
        dot.classList.toggle('is-current', idx === activeIdx);
      });
    }

    for (const scene of scenes) {
      applySceneTransforms(scene, p, pointerX, pointerY);
    }
  }

  function populateQaBoxes() {
    const boxes = [];
    const candidates = document.querySelectorAll(
      '.cover-title, .cover-subtitle, .story-copy .chapter-title, .story-copy .chapter-body, .chapter-cta, .btn-primary, .btn-secondary, .site-header.is-visible .brand-wordmark, .site-header.is-visible .nav-cta'
    );
    for (const el of candidates) {
      const style = window.getComputedStyle(el);
      if (style.visibility === 'hidden' || parseFloat(style.opacity) < 0.2) continue;
      const sceneEl = el.closest('.scene');
      if (sceneEl && window.getComputedStyle(sceneEl).visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      boxes.push({
        label: (el.textContent || '').trim().slice(0, 40),
        color: style.color,
        fontSize: parseFloat(style.fontSize) || 16,
        fontWeight: style.fontWeight,
        x0: Math.round(r.left),
        y0: Math.round(r.top),
        x1: Math.round(r.right),
        y1: Math.round(r.bottom),
      });
    }
    window.__QA_TEXT_BOXES__ = boxes;
  }

  function tick() {
    if (!isReducedMotion && !isCoarsePointer && !isScreenshot) {
      pointerX = lerp(pointerX, targetPointerX, 0.08);
      pointerY = lerp(pointerY, targetPointerY, 0.08);
    } else {
      pointerX = 0;
      pointerY = 0;
    }
    render(getScrollProgress());
    if (isScreenshot) populateQaBoxes();
    requestAnimationFrame(tick);
  }

  if (!isReducedMotion && !isCoarsePointer && !isScreenshot) {
    window.addEventListener('pointermove', (e) => {
      targetPointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetPointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  // Scroll jump & Dialog triggers
  document.querySelectorAll('[data-scroll-to]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetP = Number(btn.getAttribute('data-scroll-to')) || 0;
      const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
      window.scrollTo({ top: targetP * maxScroll, behavior: isReducedMotion ? 'auto' : 'smooth' });
    });
  });

  document.querySelectorAll('[data-open-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-open-dialog');
      const dlg = document.getElementById(id);
      if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
    });
  });

  const dossierDialog = document.getElementById('dialog-dossier');
  document.querySelectorAll('[data-open-dossier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-open-dossier');
      const data = DESSERT_DOSSIERS[key];
      if (!data || !dossierDialog) return;
      document.getElementById('dossier-heading').textContent = data.title;
      document.getElementById('dossier-origin').textContent = data.origin;
      document.getElementById('dossier-history').textContent = data.history;
      document.getElementById('dossier-technique').textContent = data.technique;
      document.getElementById('dossier-ingredients').textContent = data.ingredients;
      document.getElementById('dossier-pairing').textContent = data.pairing;
      dossierDialog.showModal();
    });
  });

  window.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key !== 'ArrowDown' && e.key !== 'PageDown' && e.key !== 'ArrowUp' && e.key !== 'PageUp') return;
    e.preventDefault();
    const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
    let nearest = 0;
    let bestDist = Infinity;
    CHAPTER_STOPS.forEach((stop, idx) => {
      const d = Math.abs(currentProgress - stop);
      if (d < bestDist) { bestDist = d; nearest = idx; }
    });
    const nextIdx =
      e.key === 'ArrowDown' || e.key === 'PageDown'
        ? Math.min(CHAPTER_STOPS.length - 1, nearest + 1)
        : Math.max(0, nearest - 1);
    window.scrollTo({
      top: CHAPTER_STOPS[nextIdx] * maxScroll,
      behavior: isReducedMotion ? 'auto' : 'smooth',
    });
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = btn.closest('dialog');
      if (dlg) dlg.close();
    });
  });

  document.querySelectorAll('dialog.salon-dialog').forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  // Boot Gate on Scene 1 images
  const scene1Imgs = Array.from(document.querySelectorAll('#scene-1 img'));
  function waitForImg(img) {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      setTimeout(done, 4000);
    });
  }

  async function boot() {
    render(getScrollProgress());
    if (isScreenshot) {
      loader.style.display = 'none';
    }
    await Promise.all(scene1Imgs.map(waitForImg));
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    if (isScreenshot) {
      render(getScrollProgress());
      populateQaBoxes();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.body.id = 'screenshot-ready';
        });
      });
    } else {
      loader.classList.add('is-hidden');
      // Warm-decode remaining 4K layers asynchronously
      document.querySelectorAll('#scene-2 img, #scene-3 img, #scene-4 img, #scene-5 img').forEach((img) => {
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {});
        }
      });
    }
    requestAnimationFrame(tick);
  }

  boot();
})();
