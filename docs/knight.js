'use strict';

(() => {
  const art = document.querySelector('.art');
  const pet = art.querySelector('#pet');
  const fire = art.querySelector('#bonfire');
  const message = art.querySelector('.blessing');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = art.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const replies = [
    'Мур-р-р… Удача +1',
    'За ушком. Чуть левее.',
    'Шлем не сниму. Я на службе.',
    'У меня девять жизней. Одну тебе.'
  ];
  let pats = 0;
  let rested = false;
  let clearMessage;
  function say(text) {
    clearTimeout(clearMessage);
    message.textContent = text;
    clearMessage = setTimeout(() => { message.textContent = ''; }, 3200);
  }

  pet.hidden = fire.hidden = false;
  pet.onclick = () => {
    say(replies[pats++ % replies.length]);
    burst(0.59, 0.27, true);
  };
  fire.onclick = () => {
    say(rested ? 'Фляги пополнены' : 'Костёр зажжён');
    rested = !rested;
    burst(0.31, 0.8, false);
  };
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') message.textContent = '';
  });

  const sparks = [];
  let frame, last, visible = false;
  function burst(x, y, hearts) {
    if (!ctx || reduced.matches) return;
    for (let i = 0; i < (hearts ? 5 : 24); i++) {
      const dx = (Math.random() - .5) * .3;
      sparks.push({x, y, vx:dx, vy:-.12 - Math.random() * .23, age:0,
        span:.7 + Math.random() * .6, size:hearts ? 15 + Math.random() * 10 : Math.random() * 2 + 1, hearts});
    }
    if (sparks.length > 100) sparks.splice(0, sparks.length - 100);
  }

  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (now - last < 1000 / 30) return;
    const dt = Math.min(.08, (now - last) / 1000);
    last = now;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (Math.random() < dt * 9) {
      sparks.push({x:.3 + Math.random() * .064 - .032, y:.818,
        vx:Math.random() * .07 - .02, vy:-.1 - Math.random() * .13,
        age:0, span:.6 + Math.random() * 2, size:Math.random() * 1.6 + .7});
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += dt;
      if (s.age >= s.span) {
        sparks.splice(i,1);
        continue;
      }
      s.x += dt * (s.vx + Math.sin(9 * s.age + s.size) * .022);
      s.y += dt * s.vy;
      ctx.globalAlpha = Math.sin(s.age / s.span * Math.PI);
      if (s.hearts) {
        ctx.fillStyle = '#fa715c';
        ctx.font = Math.round(s.size * w / 800) + 'px serif';
        ctx.fillText('♥',s.x * w,s.y * h);
      } else {
        ctx.fillStyle = s.size > 1.4 ? '#ffd27b' : '#ff8d36';
        const width = s.size * w / 800;
        ctx.fillRect(s.x * w, s.y * h, width, width * 1.8);
      }
    }
  }

  function animate() {
    cancelAnimationFrame(frame);
    if (!ctx) return;
    if (!visible || reduced.matches || document.hidden) {
      sparks.length = 0;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(paint);
  }
  new ResizeObserver(() => {
    canvas.width = Math.min(1536, Math.ceil(canvas.clientWidth * devicePixelRatio));
    canvas.height = Math.round(canvas.width * 2 / 3);
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    animate();
  }).observe(art);
  reduced.addEventListener('change', animate);
  document.addEventListener('visibilitychange', animate);
})();
