/* Shaltz audio player — preserves the original playlist and R2 host. */
(() => {
  'use strict';
  const STORAGE_KEY = 'shaltz_player_state_v1';
  const PLAYER_ID = 'shaltz-audio-player';
  const playlist = ['Jump.mp3', 'Long Time.mp3', 'Miss The Rage.mp3'];
  const srcFor = f => 'https://pub-500beda4f7d8434ebcd5206ad2a71701.r2.dev/' + encodeURIComponent(f);
  const clamp = (v, min, max, fallback) => Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : fallback;
  function init() {
    if (document.getElementById(PLAYER_ID)) return;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch {}
    let idx = Math.floor(clamp(saved.index, 0, playlist.length - 1, 0));
    let volume = clamp(saved.volume, 0, 1, .8);
    let muted = !!saved.muted;
    let resumeAt = Math.max(0, Number(saved.currentTime) || 0);
    let loadedIndex = -1;
    const dom = document.createElement('section');
    dom.id = PLAYER_ID;
    dom.setAttribute('aria-label', 'Music player');
    dom.innerHTML = `
      <div class="sh-mini">
        <button type="button" class="sh-btn sh-play" aria-label="Play">▶</button>
        <div class="sh-track-title" aria-live="polite"></div>
        <button type="button" class="sh-btn sh-expand" aria-label="Show player controls"
          aria-expanded="false" aria-controls="sh-player-controls">⌃</button>
      </div>
      <div id="sh-player-controls" class="sh-controls" hidden>
        <button type="button" class="sh-btn sh-back" aria-label="Previous track">◀◀</button>
        <button type="button" class="sh-btn sh-next" aria-label="Next track">▶▶</button>
        <button type="button" class="sh-btn sh-mute" aria-label="Mute" aria-pressed="false">🔈</button>
        <input class="sh-volume" type="range" min="0" max="1" step="0.01" value="0.8" aria-label="Volume">
      </div>
      <p class="sh-status" role="status"></p>
      <audio class="sh-audio" preload="none"></audio>
    `;
    document.body.append(dom); document.body.classList.add('has-sh-player');
    function reserveSpace() { document.body.style.setProperty('--sh-player-height', Math.ceil(dom.getBoundingClientRect().height) + 'px'); }
    reserveSpace();
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(reserveSpace).observe(dom);
    else window.addEventListener('resize', reserveSpace);
    const audio = dom.querySelector('audio');
    const title = dom.querySelector('.sh-track-title');
    const play = dom.querySelector('.sh-play');
    const expand = dom.querySelector('.sh-expand');
    const controls = dom.querySelector('.sh-controls');
    const mute = dom.querySelector('.sh-mute');
    const slider = dom.querySelector('.sh-volume');
    const status = dom.querySelector('.sh-status');
    // Let iOS listeners use the device's hardware volume control.
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) slider.hidden = true;
    function persist() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({index:idx,currentTime:loadedIndex === idx && Number.isFinite(audio.currentTime) ? audio.currentTime : resumeAt,isPlaying:!audio.paused,volume,muted})); } catch {}
    }
    function sync() {
      title.textContent = playlist[idx].replace(/\.mp3$/i, '') + ' · ' + (idx + 1) + '/' + playlist.length;
      const paused = audio.paused || audio.ended;
      play.textContent = paused ? '▶' : '❚❚';
      play.setAttribute('aria-label', paused ? 'Play' : 'Pause');
      mute.textContent = muted ? '🔇' : '🔊';
      mute.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
      mute.setAttribute('aria-pressed', String(muted));
      slider.value = volume;
    }
    function applyVolume() {
      try { audio.volume = volume; } catch {}
      audio.muted = muted; sync(); persist();
    }
    function ensureTrack() {
      if (loadedIndex === idx && !audio.error) return;
      audio.src = srcFor(playlist[idx]); loadedIndex = idx;
      audio.load();
    }
    async function start() {
      status.textContent = '';
      ensureTrack();
      try { await audio.play(); }
      catch(err) { if (err.name !== 'AbortError') status.textContent = 'Could not play this track. Tap play to retry.'; }
      sync(); persist();
    }
    function setTrack(i, autoplay = false) {
      audio.pause(); idx = (i + playlist.length) % playlist.length; loadedIndex = -1; resumeAt = 0;
      audio.removeAttribute('src'); audio.load(); status.textContent = '';
      sync(); persist();
      if (autoplay) start();
    }
    function toggle() { if (audio.paused || audio.ended) start(); else audio.pause(); }
    function setExpanded(expanded) {
      controls.hidden = !expanded;
      expand.textContent = expanded ? '⌄' : '⌃';
      expand.setAttribute('aria-expanded', String(expanded));
      expand.setAttribute('aria-label', expanded ? 'Hide player controls' : 'Show player controls');
      reserveSpace();
    }
    function updateReadingView() {
      dom.classList.toggle('sh-away-from-top', window.scrollY > 24);
    }
    window.addEventListener('scroll', updateReadingView, { passive: true });
    window.addEventListener('pageshow', updateReadingView);
    updateReadingView();
    play.addEventListener('click', toggle);
    expand.addEventListener('click', () => setExpanded(controls.hidden));
    dom.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || controls.hidden) return;
      setExpanded(false);
      expand.focus();
    });
    dom.querySelector('.sh-next').addEventListener('click', () => setTrack(idx+1,true));
    dom.querySelector('.sh-back').addEventListener('click', () => setTrack(idx-1,true));
    mute.addEventListener('click', () => { muted = !muted; applyVolume(); });
    slider.addEventListener('input', () => { volume = Number(slider.value); if (volume > 0) muted = false; applyVolume(); });
    audio.addEventListener('loadedmetadata', () => { if (resumeAt && Number.isFinite(audio.duration)) { try { audio.currentTime = Math.min(resumeAt,Math.max(0,audio.duration-.1)); } catch {} } resumeAt = 0; persist(); });
    audio.addEventListener('play', () => { status.textContent = ''; sync(); persist(); });
    audio.addEventListener('pause', () => { sync(); persist(); });
    audio.addEventListener('ended', () => setTrack(idx+1,true));
    audio.addEventListener('error', () => { status.textContent = 'Could not load this track. Tap play to retry.'; sync(); });
    audio.addEventListener('timeupdate', () => { if (Math.floor(audio.currentTime) % 5 === 0) persist(); });
    window.addEventListener('pagehide', persist);
    applyVolume(); sync();
    // Start only on a real user press, including after navigation, for mobile autoplay policies.
    window.__SHALTZ_PLAYER = {audio, play:start, pause:()=>audio.pause(), next:()=>setTrack(idx+1,true), back:()=>setTrack(idx-1,true), setTrack, toggle, getState:()=>({index:idx,isPlaying:!audio.paused,volume,muted})};
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
