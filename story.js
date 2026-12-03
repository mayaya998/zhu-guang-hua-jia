(() => {
  'use strict';
  const film = document.getElementById('film');
  const exhibition = document.getElementById('story-exhibition');
  const intro = document.getElementById('story-intro');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const images = window.FILM_MEDIA?.storyImages || {};
  document.querySelectorAll('[data-story-image]').forEach(img => {
    const path = images[img.dataset.storyImage];
    if (path) img.src = path;
    img.addEventListener('error', () => {img.hidden=true;});
  });
  const revealNodes = Array.from(exhibition.querySelectorAll('.reveal'));
  let observer;
  function observeReveals() {
    observer?.disconnect();
    if (reduced.matches || !('IntersectionObserver' in window)) {
      revealNodes.forEach(node => node.classList.add('is-visible')); return;
    }
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {entry.target.classList.add('is-visible');observer.unobserve(entry.target);}
      });
    }, {threshold:.09,rootMargin:'0px 0px -25px 0px'});
    revealNodes.forEach(node => {if (!node.classList.contains('is-visible'))observer.observe(node);});
  }
  exhibition.classList.add('reveal-ready');
  observeReveals();
  reduced.addEventListener('change', observeReveals);

  const musicDock = document.getElementById('music-dock');
  const musicToggle = document.getElementById('music-toggle');
  const musicPanel = document.getElementById('music-panel');
  const musicFrame = document.getElementById('music-frame');
  const songId = String(window.FILM_MEDIA?.onlineMusic?.songId || '');
  musicDock.hidden = !/^\d+$/.test(songId);
  document.getElementById('music-link').href = `https://music.163.com/#/song?id=${encodeURIComponent(songId)}`;
  function closeMusic() {
    musicFrame.replaceChildren();
    musicPanel.hidden = true;
    musicToggle.setAttribute('aria-expanded', 'false');
    musicToggle.textContent = '♫ 开启音乐';
  }
  function openMusic() {
    if (!/^\d+$/.test(songId) || !['cover','ending'].includes(film.dataset.screen)) return;
    const iframe = document.createElement('iframe');
    iframe.title = '网易云音乐播放器';
    iframe.width = '330'; iframe.height = '86';
    iframe.allow = 'autoplay';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.src = `https://music.163.com/outchain/player?type=2&id=${encodeURIComponent(songId)}&auto=1&height=66`;
    musicFrame.replaceChildren(iframe);
    musicPanel.hidden = false;
    musicToggle.setAttribute('aria-expanded', 'true');
    musicToggle.textContent = '停止音乐 ×';
  }
  musicToggle.addEventListener('click', () => {
    window.FILM_SFX?.click();
    if (!musicPanel.hidden) closeMusic();
    else openMusic();
  });

  const lightbox = document.getElementById('lightbox');
  const lightboxImage = document.getElementById('lightbox-image');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');
  let lightboxTrigger = null;
  function getCaptionForImage(img) {
    const figure = img.closest('figure');
    const figcaption = figure?.querySelector('figcaption')?.textContent?.trim();
    if (figcaption) return figcaption;
    const cardTitle = img.closest('.person, .memory-note')?.querySelector('h3')?.textContent?.trim();
    return cardTitle ? `${cardTitle} — ${img.alt}` : img.alt;
  }
  function openLightbox(img) {
    if (!lightbox || img.hidden || !img.src) return;
    window.FILM_SFX?.paper();
    lightboxTrigger = img;
    lightboxImage.src = img.currentSrc || img.src;
    lightboxImage.alt = img.alt;
    lightboxCaption.textContent = getCaptionForImage(img);
    if (typeof lightbox.showModal === 'function') lightbox.showModal();
    else lightbox.setAttribute('open', '');
    lightboxClose.focus({ preventScroll: true });
  }
  function closeLightbox() {
    if (!lightbox) return;
    if (typeof lightbox.close === 'function' && lightbox.open) lightbox.close();
    else lightbox.removeAttribute('open');
  }
  lightbox?.addEventListener('close', () => {
    lightboxImage.removeAttribute('src');
    lightboxTrigger?.focus({ preventScroll: true });
    lightboxTrigger = null;
  });
  lightbox?.addEventListener('click', (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  lightboxClose?.addEventListener('click', closeLightbox);
  document.querySelectorAll('[data-story-image]').forEach(img => {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', `${img.alt}（点击查看大图）`);
    img.addEventListener('click', () => openLightbox(img));
    img.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openLightbox(img);
      }
    });
  });

  const secretChip = document.getElementById('secret-ending-chip');
  function syncSecretEnding(progress) {
    if (!secretChip) return;
    let unlocked = Boolean(progress?.endings?.includes('5C'));
    if (!unlocked) {
      try {
        const saved = JSON.parse(localStorage.getItem('zhu-guang-hua-jia:progress') || '{}');
        unlocked = Array.isArray(saved.endings) && saved.endings.includes('5C');
      } catch {}
    }
    if (unlocked) {
      secretChip.classList.add('is-revealed');
      secretChip.setAttribute('aria-expanded', 'true');
      const hint = secretChip.querySelector('small');
      if (hint) hint.textContent = '隐藏结局 · 已解锁';
    }
  }
  if (secretChip) {
    const toggleSecret = () => {
      window.FILM_SFX?.paper();
      const revealed = secretChip.classList.toggle('is-revealed');
      secretChip.setAttribute('aria-expanded', String(revealed));
    };
    secretChip.addEventListener('click', toggleSecret);
    secretChip.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleSecret();
      }
    });
    syncSecretEnding();
    film.addEventListener('film:progress', (event) => syncSecretEnding(event.detail));
  }

  let lastScreen = film.dataset.screen;
  function changed() {
    const screen = film.dataset.screen;
    if (screen === lastScreen) return;
    lastScreen = screen;
    const browsing = screen === 'cover' || screen === 'ending';
    exhibition.hidden = !browsing;
    musicDock.hidden = !browsing || !/^\d+$/.test(songId);
    if (!browsing) {
      closeMusic();
      closeLightbox();
    }
    if (screen === 'ending') {
      const title = document.getElementById('ending-title').textContent;
      const text = document.getElementById('ending-text').textContent;
      document.getElementById('after-film').hidden = false;
      document.getElementById('after-film-result').textContent = `你走到了「${title}」。${text.replace(/\n/g,'')}`;
      intro.classList.add('is-visible');
    } else if (screen === 'cover') {
      document.getElementById('after-film').hidden = true;
    } else if (screen === 'playing' || screen === 'choice' || screen === 'error') {
      // Ensure restarting from the bottom of the exhibition brings the film back into view.
      window.scrollTo({top:0,behavior:'instant'});
    }
  }
  new MutationObserver(changed).observe(film,{attributes:true,attributeFilter:['data-screen']});
  const go = id => {
    window.scrollTo({top:0,behavior:'instant'});
    document.getElementById(id).click();
  };
  const storyNav = exhibition.querySelector('.story-nav');
  const navLinks = Array.from(storyNav?.querySelectorAll('a[href^="#"]') || []);
  const navSections = navLinks.map(link => ({ link, section: document.querySelector(link.getAttribute('href')) })).filter(item => item.section);
  let scrollRaf = 0;
  function syncExhibitionNav() {
    scrollRaf = 0;
    if (exhibition.hidden || !storyNav) return;
    const rect = exhibition.getBoundingClientRect();
    const total = Math.max(1, rect.height - window.innerHeight);
    const ratio = Math.max(0, Math.min(1, -rect.top / total));
    storyNav.style.setProperty('--read-progress', `${(ratio * 100).toFixed(2)}%`);
    const probe = window.innerHeight * 0.35;
    let current = navSections[0];
    for (const entry of navSections) {
      if (entry.section.getBoundingClientRect().top <= probe) current = entry;
    }
    for (const entry of navSections) {
      const active = entry === current;
      entry.link.classList.toggle('is-active', active);
      if (active) entry.link.setAttribute('aria-current', 'location');
      else entry.link.removeAttribute('aria-current');
    }
  }
  const scheduleNavSync = () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(syncExhibitionNav); };
  addEventListener('scroll', scheduleNavSync, { passive: true });
  addEventListener('resize', scheduleNavSync, { passive: true });
  syncExhibitionNav();

  document.querySelectorAll('.ending-details summary, .credits-details summary').forEach(node => {
    node.addEventListener('click', () => window.FILM_SFX?.paper());
  });
  navLinks.forEach(link => {
    link.addEventListener('click', () => window.FILM_SFX?.click());
  });
  document.getElementById('story-replay').addEventListener('click',()=>go('replay'));
  document.getElementById('story-reselect').addEventListener('click',()=>go('reselect'));
  document.getElementById('story-home').addEventListener('click',()=>go('ending-home'));
  document.getElementById('exhibition-watch').addEventListener('click',()=>go(film.dataset.screen==='ending'?'replay':'start'));
})();
