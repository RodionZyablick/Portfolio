'use strict';

(() => {
  const art = document.querySelector('.art');
  const pet = art.querySelector('#pet');
  const fire = art.querySelector('#bonfire');
  const message = art.querySelector('.blessing');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const face = createCatFace(art.querySelector('#expression'),art.querySelector('#knight'));
  const purr = createPurr(art.querySelector('#sound'));
  const canvas = art.querySelector('#embers');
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
  let holding = null;
  let touchOrigin = null;
  let lastStroke = -Infinity;
  function stroke() {
    face.pet();
    purr.start();
    lastStroke = performance.now();
  }
  pet.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    holding = event.pointerId;
    touchOrigin = event.pointerType === 'touch' ? event.clientX : null;
    pet.setPointerCapture(holding);
    // Let a vertical touch scroll naturally before treating it as a stroke.
    if (event.pointerType !== 'touch') stroke();
  });
  pet.addEventListener('pointermove', event => {
    if (event.pointerId !== holding || !event.buttons) return;
    if (touchOrigin !== null && Math.abs(event.clientX - touchOrigin) < 8) return;
    touchOrigin = null;
    if (performance.now() - lastStroke > 600) stroke();
    else purr.extend();
  });
  pet.addEventListener('lostpointercapture', () => { holding = touchOrigin = null; });
  window.addEventListener('pointermove', event => {
    if (visible && !reduced.matches && !document.querySelector('dialog[open]')) {
      face.look(event.clientX,event.clientY);
    }
  }, {passive:true});
  window.addEventListener('pointerdown', event => {
    if (visible && !reduced.matches) face.look(event.clientX,event.clientY);
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', face.lookAway);
  pet.onclick = event => {
    if (!event.detail || event.pointerType === 'touch' || performance.now()-lastStroke > 600) stroke();
    else purr.extend();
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
    face.draw(now);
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
    const inactive = !visible || document.hidden || document.querySelector('dialog[open]');
    if (inactive) purr.stop();
    if (!ctx) return;
    if (inactive || reduced.matches) {
      face.reset();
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
  const dialogs = new MutationObserver(animate);
  document.querySelectorAll('dialog').forEach(panel => {
    dialogs.observe(panel,{attributes:true,attributeFilter:['open']});
  });
  document.addEventListener('visibilitychange', animate);
})();
