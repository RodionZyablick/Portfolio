'use strict';

// The buffer and the audio context are only requested after a deliberate gesture.
function createPurr(button) {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const key = 'portfolio-purr';
  let enabled = true;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
  let context, gain, sample, source, fadeTimer, stopTimer, until = 0;
  function show() {
    button.hidden = !AudioEngine;
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Выключить мурчание' : 'Включить мурчание';
  }

  function stop() {
    until = 0;
    clearTimeout(fadeTimer);
    clearTimeout(stopTimer);
    button.classList.remove('playing');
    if (source) {
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setTargetAtTime(0,context.currentTime,.018);
      source.stop(context.currentTime + .1);
      source = null;
    }
  }

  function sustain() {
    if (performance.now() >= until || !enabled || document.hidden) return;
    clearTimeout(fadeTimer);
    clearTimeout(stopTimer);
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(.72,now,.065);
    button.classList.add('playing');
    fadeTimer = setTimeout(() => {
      gain.gain.setTargetAtTime(0,context.currentTime,.24);
      stopTimer = setTimeout(stop,1100);
    }, until - performance.now());
  }

  async function start() {
    if (!enabled || !AudioEngine) return;
    until = performance.now() + 2250;
    try {
      if (!context) {
        context = new AudioEngine();
        gain = context.createGain();
        gain.gain.value = 0;
        gain.connect(context.destination);
      }
      if (context.state !== 'running') await context.resume();
      if (!sample) {
        sample = fetch('media/purr.mp3', {credentials:'omit',redirect:'error'})
          .then(response => {
            if (!response.ok) throw new Error('Audio unavailable');
            return response.arrayBuffer();
          }).then(bytes => context.decodeAudioData(bytes));
      }
      const buffer = await sample;
      if (!enabled || document.hidden || performance.now() >= until) return;
      if (!source) {
        source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain);
        source.start();
      }
      sustain();
    } catch {
      sample = null;
      stop();
      button.title = 'Мурчание недоступно. Попробуйте ещё раз';
    }
  }
  function extend() {
    if (until && enabled) {
      until = performance.now() + 2250;
      if (source) sustain();
    }
  }
  button.onclick = () => {
    enabled = !enabled;
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    show();
    if (enabled) start();
    else stop();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide',stop);
  show();
  return {start, extend, stop};
}
