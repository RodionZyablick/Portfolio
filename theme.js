'use strict';

const root = document.documentElement;
try {
  if (localStorage.getItem('portfolio-theme') === 'light') root.dataset.theme = 'light';
} catch { /* Keep the default dark palette when storage is disabled. */ }

document.addEventListener('DOMContentLoaded', () => {
  const theme = document.querySelector('#theme');
  function syncTheme() {
    const dark = root.dataset.theme === 'dark';
    theme.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
    document.querySelector('meta[name="theme-color"]').content = dark ? '#0b1112' : '#f5f8ef';
    const knight = document.querySelector('#knight');
    const scene = dark ? 'media/knight-dusk.webp' : 'media/knight-dawn.webp';
    if (knight.getAttribute('src') !== scene) knight.src = scene;
    knight.alt = dark ? 'Белый кот в рыцарском шлеме у костра на фоне затмения'
                      : 'Белый кот в рыцарском шлеме щурится на рассвете';
  }
  syncTheme();
  theme.hidden = false;
  theme.onclick = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('portfolio-theme', root.dataset.theme); } catch {}
    syncTheme();
  };

  const menu = document.querySelector('#menu');
  const nav = document.querySelector('#nav');
  menu.hidden = false;
  nav.classList.add('collapsible');
  function toggle(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  }
  menu.onclick = () => {
    toggle(!nav.classList.contains('open'));
    if (nav.classList.contains('open')) nav.querySelector('a').focus({preventScroll:true});
  };
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggle(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      toggle(false);
      menu.focus();
    }
  });
  document.querySelector('.masthead').addEventListener('focusout', event => {
    if (!event.currentTarget.contains(event.relatedTarget)) toggle(false);
  });

  const avatar = new Image();
  avatar.onload = () => document.querySelectorAll('.avatar').forEach(img => { img.src = avatar.src; });
  avatar.src = 'https://avatars.githubusercontent.com/u/209146862?v=4&s=240';
});
