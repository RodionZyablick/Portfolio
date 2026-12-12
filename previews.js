'use strict';

// Play only visible previews. A manual choice overrides the motion preference for a single card.
const previews = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = new Map();
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = entry.target;
      if (!cards.has(card)) continue;
      if (entry.intersectionRatio >= .45) visible.add(card);
      else visible.delete(card);
      update(card);
    }
  }, {threshold: [0, .45]});

  function update(card) {
    const state = cards.get(card);
    const {media, url, video, control} = state;
    const enabled = state.enabled ?? !(reduced.matches || navigator.connection?.saveData);
    const label = enabled ? 'Остановить анимацию' : 'Включить анимацию';
    control.setAttribute('aria-label', label);
    control.title = label;
    control.replaceChildren(icon(enabled ? 'pause' : 'play'));
    const show = enabled && visible.has(card) && !document.hidden && !document.querySelector('dialog[open]');
    if (!show) {
      if (video) media.pause();
      else media.removeAttribute('src');
      card.classList.remove('playing');
      return;
    }
    if (!media.hasAttribute('src')) media.src = url;
    if (video) media.play().catch(error => {
      if (error.name === 'NotAllowedError' && cards.has(card)) {
        state.enabled = false;
        update(card);
      }
    });
  }

  function add(card, url) {
    const video = url.endsWith('.mp4');
    const media = document.createElement(video ? 'video' : 'img');
    const control = document.createElement('button');
    media.className = 'motion';
    media.setAttribute('aria-hidden', 'true');
    if (video) {
      media.muted = media.loop = media.playsInline = true;
      media.preload = 'none';
    } else media.alt = '';
    media.addEventListener(video ? 'playing' : 'load', () => {
      if (visible.has(card) && (video ? !media.paused : media.hasAttribute('src'))) card.classList.add('playing');
    });
    media.onerror = () => {
      if (media.hasAttribute('src')) {
        card.classList.remove('playing');
        control.hidden = true;
      }
    };
    control.className = 'round playback';
    control.onclick = () => {
      const state = cards.get(card);
      state.enabled = !(state.enabled ?? !(reduced.matches || navigator.connection?.saveData));
      update(card);
    };
    cards.set(card, {media, control, video, url});
    (card.querySelector('.case-img') || card).append(media);
    card.append(control);
    observer.observe(card);
    update(card);
  }
  function removeCards(parent) {
    for (const [card, {media, video}] of cards) {
      if (!parent.contains(card)) continue;
      observer.unobserve(card);
      if (video) media.pause();
      visible.delete(card);
      cards.delete(card);
    }
  }
  const refresh = () => cards.forEach((_, card) => update(card));
  reduced.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  return {add, removeCards, refresh};
})();
