(() => {
  'use strict';

  const CHOICES = {
    n1: {
      title: '沈墨如何回应？',
      seconds: 8,
      timeoutChoice: 1,
      options: [
        { text: '我画了一辈子，不靠机器。', target: '2a', points: 3 },
        { text: '……你让我看看它画的雪。', target: '2b', points: 0 },
        { text: '我……需要想想。', target: '2c', points: 3 },
      ],
    },
    n4: {
      title: '沈墨如何决定？',
      seconds: 8,
      timeoutChoice: null,
      options: [
        { text: '我还是只能画我自己的画。', target: '5A', points: 0 },
        { text: '……好，按他们说的来。', target: '5B', points: 0 },
        { text: '把我的画，和它，合在一起试试。', target: '5C', points: 3, minimum: 3 },
      ],
    },
  };
  const ENDINGS = { '5A': '时代淹没', '5B': '被技术吞噬', '5C': '意外转身' };
  const NUMBER_MARKS = ['①', '②', '③'];
  const LOAD_TIMEOUT_MS = 35000;
  const media = window.FILM_MEDIA || {};
  const segments = media.segments || {};
  const appearance = media.appearance || {};
  const byId = (id) => document.getElementById(id);
  const film = byId('film');
  const video = byId('picture');
  const coverImage = byId('cover-image');
  const choiceImage = byId('choice-image');
  const captions = byId('captions');
  const endText = byId('ending-text');
  const choiceTitle = byId('choice-title');
  const choiceTimer = byId('choice-timer');
  const accessibleTimer = byId('choice-accessible-timer');
  const options = byId('choice-options');
  const sections = {
    cover: byId('cover-panel'),
    playing: byId('controls'),
    choice: byId('choice-panel'),
    ending: byId('ending-panel'),
    error: byId('error-panel'),
  };
  const start = byId('start');
  const theater = document.querySelector('.theater');
  const playPause = byId('play-pause');
  const resume = byId('resume');
  const skipSegment = byId('skip-segment');
  const endingCollection = byId('ending-collection');
  const loading = byId('loading');
  const seek = byId('seek');
  const time = byId('time');
  const cc = byId('cc');
  const volumePanel = byId('volume-panel');
  const volumeToggle = byId('volume-toggle');
  const volume = byId('volume');
  const mute = byId('mute');
  const fullscreenBtn = byId('fullscreen');
  const STORAGE_KEY = 'zhu-guang-hua-jia:progress';
  const preloadedImages = new Set();

  function loadProgress() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        watched: Array.isArray(raw.watched) ? raw.watched.filter((k) => typeof k === 'string') : [],
        endings: Array.isArray(raw.endings) ? raw.endings.filter((k) => k in ENDINGS) : [],
      };
    } catch {
      return { watched: [], endings: [] };
    }
  }
  const progress = loadProgress();
  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch {}
  }
  function recordWatched(phase) {
    if (!phase) return;
    let changed = false;
    if (!progress.watched.includes(phase)) {
      progress.watched.push(phase);
      changed = true;
    }
    if (phase in ENDINGS && !progress.endings.includes(phase)) {
      progress.endings.push(phase);
      changed = true;
    }
    if (changed) {
      saveProgress();
      film.dispatchEvent(new CustomEvent('film:progress', { detail: progress }));
    }
  }

  let screen = 'cover';
  let route = '';
  let sincerity = 0;
  let current = null;
  let activeChoice = null;
  let choiceInterval = 0;
  let showLoadingTimer = 0;
  let loadDeadline = 0;
  let preloader = null;
  let dialogueOn = true;
  let backgroundPaused = false;
  const nightParticles = byId('night-particles');
  const motionToggle = byId('motion-toggle');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function createParticles() {
    const layer = document.createDocumentFragment();
    for (let index = 0; index < 66; index += 1) {
      const particle = document.createElement('i');
      const x = (index * 37.17 + 3) % 100;
      const y = (index * 61.39 + 7) % 100;
      particle.style.setProperty('--x', `${x}%`);
      particle.style.setProperty('--y', `${y}%`);
      const depth = index % 3;
      particle.dataset.depth = String(depth);
      particle.style.setProperty('--size', `${1.5 + depth * 1.5 + index % 2}px`);
      particle.style.setProperty('--sway', `${(index % 7 - 3) * (15 + depth * 8)}px`);
      particle.style.setProperty('--rise', `${70 + depth * 55 + index % 5 * 15}px`);
      particle.style.setProperty('--period', `${11 + index % 9 + (2 - depth) * 4}s`);
      particle.style.setProperty('--twinkle', `${2.7 + index % 8 * .47}s`);
      particle.style.setProperty('--phase', `${-((index * 4.31) % 19)}s`);
      layer.append(particle);
    }
    nightParticles.append(layer);
  }

  function syncBackground() {
    const visible = screen === 'cover';
    const paused = backgroundPaused || reducedMotion.matches;
    motionToggle.hidden = !visible || reducedMotion.matches;
    motionToggle.setAttribute('aria-pressed', String(paused));
    motionToggle.setAttribute('aria-label', paused ? '播放星空粒子' : '暂停星空粒子');
    motionToggle.firstChild.nodeValue = paused ? '播放动效 ' : '暂停动效 ';
    motionToggle.lastElementChild.textContent = paused ? '▷' : 'Ⅱ';
    nightParticles.hidden = !visible || reducedMotion.matches;
    nightParticles.classList.toggle('is-paused', paused || document.hidden);
    film.dataset.motion = paused || document.hidden ? 'paused' : 'running';
  }

  function setScreen(next) {
    screen = next;
    film.dataset.screen = next;
    film.dataset.segment = next === 'playing' ? current?.phase || '' : '';
    byId('gallery-rail').hidden = film.dataset.segment !== 'gallery';
    syncBackground();
    for (const [name, section] of Object.entries(sections)) {
      section.hidden = name !== next;
    }
    if (next !== 'playing') {
      closeVolume();
      clearLoading();
    }
    if (next !== 'choice') {
      choiceImage.hidden = true;
      delete byId('choice-panel').dataset.urgent;
    }
    if (next !== 'ending') delete film.dataset.ending;
    skipSegment.hidden = next !== 'playing' || !current || (current.phase in ENDINGS) || !progress.watched.includes(current.phase);
    updateCaptions();
    updatePlaybackControl();
  }

  function setImage(image, path) {
    image.hidden = true;
    image.removeAttribute('src');
    if (typeof path !== 'string' || !path.trim()) return;
    image.src = path;
    if (image.complete && image.naturalWidth > 0) image.hidden = false;
  }

  coverImage.addEventListener('load', () => { coverImage.hidden = false; });
  coverImage.addEventListener('error', () => { coverImage.hidden = true; });
  choiceImage.addEventListener('load', () => {
    if (screen === 'choice') choiceImage.hidden = false;
  });
  choiceImage.addEventListener('error', () => { choiceImage.hidden = true; });

  function getSegment(phase) {
    if (phase !== 'gallery') return segments[phase];
    const mapping = media.galleryByRoute?.[route];
    const override = typeof mapping === 'string' ? segments[mapping] : mapping;
    return getVideoPath(override) ? override : segments.gallery;
  }

  function getVideoPath(segment) {
    return typeof segment?.video === 'string' ? segment.video.trim() : '';
  }

  function releasePreloader() {
    if (!preloader) return;
    preloader.element.removeAttribute('src');
    preloader.element.load();
    preloader = null;
  }

  function preloadSegment(segment, level = 'auto') {
    const source = getVideoPath(segment);
    if (!source || source === current?.source || preloader?.source === source) return;
    if (navigator.connection?.saveData) return;
    releasePreloader();
    // One off-screen buffer warms the browser cache while the visible video plays.
    const element = document.createElement('video');
    element.muted = true;
    element.preload = level;
    element.src = source;
    element.load();
    preloader = { element, source };
  }

  function preloadImage(path) {
    if (typeof path !== 'string' || !path.trim() || preloadedImages.has(path) || navigator.connection?.saveData) return;
    preloadedImages.add(path);
    const img = new Image();
    img.src = path;
  }

  function preloadNext() {
    if (!current || current.preloadStarted) return;
    current.preloadStarted = true;
    if (current.phase === 'opening') preloadImage(media.choiceFrames?.n1);
    else if (current.phase === 'gallery') preloadImage(media.choiceFrames?.n4);
    else if (['2a', '2b', '2c'].includes(current.phase)) preloadSegment(getSegment('gallery'));
  }

  function normalizedCaptions(segment) {
    if (!Array.isArray(segment?.captions)) return [];
    return segment.captions.filter((cue) => cue &&
      Number.isFinite(cue.start) && Number.isFinite(cue.end) &&
      cue.start >= 0 && cue.end > cue.start && typeof cue.text === 'string' && cue.text.trim());
  }

  function updateCaptions() {
    const text = screen === 'playing' && current
      ? current.cues
        .filter((cue) => (dialogueOn || cue.kind === 'story') &&
          cue.start <= video.currentTime && video.currentTime < cue.end)
        .map((cue) => cue.text).join('\n')
      : '';
    if (captions.textContent !== text) captions.textContent = text;
    captions.hidden = !text;
  }

  function duration() {
    if (!current) return 0;
    if (video.readyState >= 1 && Number.isFinite(video.duration) && video.duration > 0) {
      return video.duration;
    }
    return Number.isFinite(current.segment?.duration) ? Math.max(0, current.segment.duration) : 0;
  }

  function formatTime(seconds) {
    const total = Math.floor(Math.max(0, seconds || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  function updateTimeline() {
    const length = duration();
    const position = current && video.readyState >= 1 ? video.currentTime : 0;
    const pct = length > 0 ? Math.min(100, Math.max(0, (position / length) * 100)) : 0;
    seek.max = String(length || 1);
    seek.value = String(Math.min(position, length));
    seek.style.setProperty('--progress', `${pct.toFixed(2)}%`);
    seek.disabled = screen !== 'playing' || video.readyState < 1 || !length;
    seek.setAttribute('aria-valuetext', `${formatTime(position)}，全段 ${formatTime(length)}`);
    time.textContent = `${formatTime(position)} / ${formatTime(length)}`;
    updateCaptions();
  }

  function updatePlaybackControl() {
    const trying = screen === 'playing' && Boolean(current?.wantsPlay);
    playPause.dataset.playing = String(trying);
    playPause.setAttribute('aria-label', trying ? '暂停' : '播放');
    resume.hidden = screen !== 'playing' || trying;
  }

  function closeVolume() {
    volumePanel.hidden = true;
    volumeToggle.setAttribute('aria-expanded', 'false');
  }

  function syncVolume() {
    const level = video.muted ? 0 : video.volume;
    volume.value = String(video.volume);
    volume.style.setProperty('--progress', `${(level * 100).toFixed(0)}%`);
    mute.setAttribute('aria-pressed', String(video.muted));
  }

  function clearLoading() {
    window.clearTimeout(showLoadingTimer);
    window.clearTimeout(loadDeadline);
    showLoadingTimer = 0;
    loadDeadline = 0;
    loading.hidden = true;
  }

  function showLoading() {
    if (screen !== 'playing' || !current?.wantsPlay || loadDeadline) return;
    const request = current;
    showLoadingTimer = window.setTimeout(() => { loading.hidden = false; }, 260);
    loadDeadline = window.setTimeout(() => {
      if (current === request && screen === 'playing' && request.wantsPlay) {
        failPlayback('加载超时。请检查连接或本地视频文件，再重试。');
      }
    }, LOAD_TIMEOUT_MS);
  }

  function failPlayback(message) {
    if (screen !== 'playing') return;
    current.resumeTime = Math.max(current.resumeTime || 0, video.currentTime || 0);
    current.wantsPlay = false;
    video.pause();
    releasePreloader();
    byId('error-detail').textContent = message;
    setScreen('error');
    byId('retry').focus({ preventScroll: true });
  }

  function attemptPlay() {
    if (screen !== 'playing' || !current) return;
    const request = current;
    request.wantsPlay = true;
    updatePlaybackControl();
    showLoading();
    video.play()?.catch((error) => {
      if (current !== request || screen !== 'playing' || !request.wantsPlay) return;
      if (error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') {
        request.wantsPlay = false;
        clearLoading();
        updatePlaybackControl();
        return;
      }
      failPlayback('请检查视频文件是否存在，以及浏览器是否支持该格式。');
    });
  }

  function openSegment(phase, { resumeTime = 0, moveFocus = false } = {}) {
    const segment = getSegment(phase);
    const source = getVideoPath(segment);
    activeChoice = null;
    window.clearInterval(choiceInterval);
    clearLoading();
    if (current) current.wantsPlay = false;
    video.pause();
    current = {
      phase, segment, source, resumeTime, wantsPlay: false, preloadStarted: false,
      cues: normalizedCaptions(segment),
    };
    if (preloader && preloader.source !== source) releasePreloader();
    if (source) {
      video.preload = 'auto';
      video.src = source;
      video.load();
    }
    setScreen('playing');
    window.scrollTo({top:0,behavior:'instant'});
    updateTimeline();
    if (!source) {
      failPlayback('缺少这一段影片的路径，请检查 media.js。');
      return;
    }
    if (moveFocus) playPause.focus({ preventScroll: true });
    attemptPlay();
  }

  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function exitFullscreenIfActive() {
    if (!fullscreenElement()) return;
    (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
  }

  function syncFullscreen() {
    const active = Boolean(fullscreenElement());
    fullscreenBtn.setAttribute('aria-pressed', String(active));
    fullscreenBtn.setAttribute('aria-label', active ? '退出全屏' : '全屏');
    fullscreenBtn.textContent = active ? '退出全屏' : '全屏';
  }

  function toggleFullscreen() {
    if (!theater) return;
    if (fullscreenElement()) {
      exitFullscreenIfActive();
      return;
    }
    const req = theater.requestFullscreen || theater.webkitRequestFullscreen;
    if (req) req.call(theater)?.catch?.(() => {});
  }

  function returnToCover() {
    exitFullscreenIfActive();
    activeChoice = null;
    window.clearInterval(choiceInterval);
    clearLoading();
    current = null;
    route = '';
    sincerity = 0;
    video.pause();
    video.removeAttribute('src');
    video.preload = 'none';
    video.load();
    releasePreloader();
    setScreen('cover');
    window.scrollTo({ top: 0, behavior: 'instant' });
    start.focus({ preventScroll: true });
  }

  function showChoice(name) {
    const rules = CHOICES[name];
    const choice = {
      name, rules,
      available: rules.options.map((option, index) => ({ ...option, number: index + 1 }))
        .filter((option) => sincerity >= (option.minimum || 0)),
      deadline: performance.now() + rules.seconds * 1000,
      locked: false,
    };
    activeChoice = choice;
    choiceTitle.textContent = rules.title;
    accessibleTimer.textContent = rules.timeoutChoice === null
      ? `${rules.seconds} 秒后仍可选择。按数字键或选择按钮。`
      : `${rules.seconds} 秒内选择，超时选择第一项。按数字键或选择按钮。`;
    choiceTitle.setAttribute('aria-describedby', accessibleTimer.id);
    options.replaceChildren();
    const wells = byId('palette-wells');
    wells.replaceChildren();
    delete wells.dataset.highlight;
    delete options.dataset.highlight;
    const inactiveWell = appearance.palette?.wells?.[2];
    if (inactiveWell) {
      wells.style.setProperty('--inactive-x', `${inactiveWell[0]}%`);
      wells.style.setProperty('--inactive-y', `${inactiveWell[1]}%`);
    }
    for (const option of choice.available) {
      const button = document.createElement('button');
      const number = document.createElement('span');
      const line = document.createElement('span');
      button.type = 'button';
      button.className = 'choice-option';
      button.setAttribute('aria-keyshortcuts', String(option.number));
      number.className = 'choice-number';
      number.setAttribute('aria-hidden', 'true');
      number.textContent = NUMBER_MARKS[option.number - 1];
      line.textContent = option.text;
      button.append(number, line);
      const preloadOption = () => preloadSegment(segments[option.target]);
      button.addEventListener('focus', preloadOption);
      button.addEventListener('pointerenter', preloadOption);
      button.addEventListener('click', () => choose(choice, option.number));
      options.append(button);

      const coordinates = appearance.palette?.wells?.[option.number - 1];
      if (!Array.isArray(coordinates) || !coordinates.every(Number.isFinite)) continue;
      const well = document.createElement('button');
      well.type = 'button';
      well.className = 'pigment-well';
      well.setAttribute('aria-label', option.text);
      well.style.left = `${coordinates[0]}%`;
      well.style.top = `${coordinates[1]}%`;
      well.textContent = String(option.number);
      well.addEventListener('focus', preloadOption);
      well.addEventListener('pointerenter', preloadOption);
      well.addEventListener('click', () => choose(choice, option.number));
      for (const target of [well, button]) {
        target.addEventListener('pointerenter', () => {
          options.dataset.highlight = wells.dataset.highlight = option.number;
          window.FILM_SFX?.hover(option.number);
        });
        target.addEventListener('pointerleave', () => { delete options.dataset.highlight; delete wells.dataset.highlight; });
      }
      wells.append(well);
    }
    setScreen('choice');
    setImage(choiceImage, media.choiceFrames?.[name]);
    if (rules.timeoutChoice !== null) {
      const defaultOption = choice.available.find((option) => option.number === rules.timeoutChoice);
      if (defaultOption) preloadSegment(segments[defaultOption.target]);
    }
    updateChoiceTimer();
    if (activeChoice === choice) {
      choiceInterval = window.setInterval(updateChoiceTimer, 100);
      choiceTitle.focus({ preventScroll: true });
    }
  }

  function updateChoiceTimer() {
    if (!activeChoice || activeChoice.locked) return;
    const { rules, deadline } = activeChoice;
    const remaining = Math.max(0, (deadline - performance.now()) / 1000);
    const seconds = Math.ceil(remaining);
    const progress = byId('choice-progress');
    byId('choice-panel').dataset.urgent = String(rules.timeoutChoice !== null && remaining > 0 && remaining <= 3);
    choiceTimer.textContent = seconds ? `${seconds} 秒` : '';
    choiceTimer.hidden = remaining === 0;
    progress.max = rules.seconds;
    progress.value = remaining;
    progress.hidden = remaining === 0;
    if (remaining > 0) return;
    window.clearInterval(choiceInterval);
    if (rules.timeoutChoice !== null) choose(activeChoice, rules.timeoutChoice);
  }

  function choose(choice, number) {
    if (screen !== 'choice' || activeChoice !== choice || choice.locked) return;
    const { timeoutChoice } = choice.rules;
    if (timeoutChoice !== null && performance.now() >= choice.deadline) number = timeoutChoice;
    const option = choice.available.find((entry) => entry.number === number);
    if (!option) return;
    choice.locked = true;
    sincerity += option.points;
    if (choice.name === 'n1') route = option.target;
    const target = option.target === '5C' && sincerity < 6 ? '5A' : option.target;
    window.FILM_SFX?.select(target === '5C');
    openSegment(target, { moveFocus: true });
  }

  function showEnding() {
    const title = byId('ending-title');
    film.dataset.ending = current.phase;
    title.textContent = ENDINGS[current.phase];
    endText.textContent = typeof current.segment?.endText === 'string' ? current.segment.endText.trim() : '';
    endText.hidden = !endText.textContent;
    const count = progress.endings.length;
    if (count > 0) {
      const names = progress.endings.map((id) => ENDINGS[id]).filter(Boolean).join(' · ');
      endingCollection.textContent = count >= 3
        ? `已解锁全部 3 个结局（${names}）`
        : `已探索结局 ${count} / 3（${names}）`;
      endingCollection.hidden = false;
    } else {
      endingCollection.hidden = true;
    }
    setScreen('ending');
    title.focus({ preventScroll: true });
  }

  function advanceSegment() {
    if (!current) return;
    current.wantsPlay = false;
    clearLoading();
    if (current.phase === 'opening') showChoice('n1');
    else if (current.phase === 'gallery') showChoice('n4');
    else if (current.phase in ENDINGS) showEnding();
    else openSegment('gallery');
  }

  function startStory(event) {
    if (screen === 'cover') {
      const origin = event?.currentTarget?.getBoundingClientRect?.();
      film.dispatchEvent(new CustomEvent('film:enter-film', { detail: { origin } }));
      window.FILM_SFX?.enter();
    } else {
      window.FILM_SFX?.click();
    }
    route = '';
    sincerity = 0;
    openSegment('opening', { moveFocus: true });
  }

  function togglePlayback() {
    if (screen !== 'playing') return;
    if (current.wantsPlay) {
      current.wantsPlay = false;
      video.pause();
      clearLoading();
      updatePlaybackControl();
    } else {
      attemptPlay();
    }
  }

  function seekVideo(position) {
    if (seek.disabled) return;
    video.currentTime = Math.max(0, Math.min(duration(), position));
    updateTimeline();
  }

  start.addEventListener('click', startStory);
  byId('replay').addEventListener('click', startStory);
  byId('reselect').addEventListener('click', () => {
    window.FILM_SFX?.click();
    sincerity = 0;
    route = '';
    showChoice('n1');
  });
  byId('ending-home').addEventListener('click', () => {
    window.FILM_SFX?.click();
    returnToCover();
  });
  byId('retry').addEventListener('click', () => {
    window.FILM_SFX?.click();
    if (screen === 'error' && current) {
      openSegment(current.phase, { resumeTime: current.resumeTime, moveFocus: true });
    }
  });
  byId('home').addEventListener('click', () => {
    window.FILM_SFX?.click();
    returnToCover();
  });
  playPause.addEventListener('click', togglePlayback);
  video.addEventListener('click', togglePlayback);
  skipSegment.addEventListener('click', () => {
    if (screen !== 'playing' || !current) return;
    window.FILM_SFX?.click();
    video.pause();
    advanceSegment();
  });
  resume.addEventListener('click', () => {
    togglePlayback();
    playPause.focus({ preventScroll: true });
  });
  seek.addEventListener('input', () => seekVideo(Number(seek.value)));
  cc.addEventListener('click', () => {
    dialogueOn = !dialogueOn;
    cc.setAttribute('aria-pressed', String(dialogueOn));
    updateCaptions();
  });
  volumeToggle.addEventListener('click', () => {
    if (volumePanel.hidden) {
      volumePanel.hidden = false;
      volumeToggle.setAttribute('aria-expanded', 'true');
      volume.focus({ preventScroll: true });
    } else closeVolume();
  });
  volume.addEventListener('input', () => {
    video.volume = Number(volume.value);
    video.muted = video.volume === 0;
    syncVolume();
  });
  mute.addEventListener('click', () => {
    if (video.volume === 0 && video.muted) video.volume = 0.6;
    video.muted = !video.muted;
    syncVolume();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!byId('volume-control').contains(event.target)) closeVolume();
  });
  byId('volume-control').addEventListener('focusout', (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) closeVolume();
  });
  const canFullscreen = Boolean(theater && (theater.requestFullscreen || theater.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true));
  fullscreenBtn.hidden = !canFullscreen;
  fullscreenBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('webkitfullscreenchange', syncFullscreen);
  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.key === 'Escape' && !volumePanel.hidden) {
      closeVolume();
      volumeToggle.focus({ preventScroll: true });
      return;
    }
    if (event.repeat || event.target.matches?.('input, textarea, select, [contenteditable=true]')) return;
    if (screen === 'choice' && /^[123]$/.test(event.key)) {
      event.preventDefault();
      choose(activeChoice, Number(event.key));
      return;
    }
    if (screen !== 'playing' || event.target.closest?.('button, a')) return;
    if (event.key === ' ') {
      event.preventDefault();
      togglePlayback();
    } else if ((event.key === 'f' || event.key === 'F') && canFullscreen) {
      event.preventDefault();
      toggleFullscreen();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      seekVideo(video.currentTime + (event.key === 'ArrowLeft' ? -5 : 5));
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (screen === 'choice' && !document.hidden) updateChoiceTimer();
  });

  video.addEventListener('loadedmetadata', () => {
    if (screen !== 'playing' || !current) return;
    if (current.resumeTime > 0 && duration() > 0) {
      video.currentTime = Math.min(current.resumeTime, Math.max(0, duration() - 0.1));
      current.resumeTime = 0;
    }
    updateTimeline();
  });
  for (const event of ['timeupdate', 'seeking', 'seeked', 'durationchange']) {
    video.addEventListener(event, updateTimeline);
  }
  video.addEventListener('volumechange', syncVolume);
  video.addEventListener('playing', () => {
    if (screen !== 'playing' || !current?.wantsPlay) return;
    clearLoading();
    if (preloader?.source === current.source) releasePreloader();
    preloadNext();
  });
  video.addEventListener('pause', () => {
    if (screen !== 'playing' || !video.paused || video.ended || video.readyState < 1) return;
    current.wantsPlay = false;
    clearLoading();
    updatePlaybackControl();
  });
  video.addEventListener('waiting', showLoading);
  video.addEventListener('stalled', () => {
    if (video.readyState < 3) showLoading();
  });
  video.addEventListener('error', () => {
    if (video.error && video.error.code !== 1) {
      failPlayback('请检查视频文件是否存在，以及浏览器是否支持该格式。');
    }
  });
  video.addEventListener('ended', () => {
    if (screen !== 'playing' || !video.ended || !current) return;
    recordWatched(current.phase);
    advanceSegment();
  });

  setImage(coverImage, media.cover || 'assets/cover.jpg');
  const paletteImage = byId('palette-image');
  paletteImage.addEventListener('load', () => { byId('palette').hidden = paletteImage.hidden = false; });
  paletteImage.addEventListener('error', () => { byId('palette').hidden = true; });
  setImage(paletteImage, appearance.palette?.image);
  if (!paletteImage.hidden) byId('palette').hidden = false;
  const galleryStudy = byId('gallery-study');
  galleryStudy.addEventListener('load', () => { galleryStudy.hidden = false; });
  setImage(galleryStudy, appearance.galleryStudy);
  for (const [variable, path] of [['--night-image', appearance.backgroundImage], ['--gallery-wall', appearance.galleryWall]]) {
    if (path) document.documentElement.style.setProperty(variable, `url(${JSON.stringify(path)})`);
  }
  const cursor = appearance.brushCursor;
  if (cursor?.image) {
    const [x, y] = cursor.hotspot || [0, 0];
    document.documentElement.style.setProperty('--brush-cursor', `url(${JSON.stringify(cursor.image)}) ${x} ${y}, pointer`);
  }
  createParticles();
  reducedMotion.addEventListener('change', syncBackground);
  document.addEventListener('visibilitychange', syncBackground);
  motionToggle.addEventListener('click', () => {
    backgroundPaused = !backgroundPaused;
    syncBackground();
  });
  syncBackground();
  syncVolume();
  preloadSegment(segments.opening, 'metadata');
})();
