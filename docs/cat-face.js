'use strict';

// Coordinates follow a 2× detail of the head. The face and helmet stay fixed.
// Each ear pivots behind its own opening in the helmet.
function createCatFace(canvas, photo) {
  const ctx = canvas.getContext('2d');
  const ears = [
    {
      pivot:[385,255],
      opening:new Path2D('M0 14H396V236L380 255C300 322 219 380 159 466L122 478H0Z'),
      ear:new Path2D('M161 467L134 449 151 449 123 420 145 427 121 383 139 391 124 351 137 365 104 300 125 319 112 249 118 253 108 192 116 197 103 159 114 172 105 137 118 147 116 109 146 125 141 116 183 141 172 124 213 151 207 145 253 174 247 167 290 197 283 185 332 217 318 198 361 228 385 255Q267 389 161 467Z')
    },
    {
      pivot:[786,218],
      opening:new Path2D('M785 16H1160V360H1070L1050 403C947 300 850 274 790 218L800 202Z'),
      ear:new Path2D('M785 220L814 166 813 180 860 131 853 153 912 87 905 104 944 68 942 77 975 46 969 55 1008 26 1004 37 1034 19 1046 63 1047 55 1056 99 1060 98 1066 164 1069 151 1071 223 1077 218 1071 307 1080 301 1073 364 1051 410Q926 388 785 220Z')
    }
  ];
  let day = false;
  let ready = false;
  let lastState = '';

  function ear(index, angle) {
    if (Math.abs(angle) < .003) return;
    const {pivot:[x,y],opening,ear} = ears[index];
    ctx.save();
    ctx.clip(opening);
    // Only the thin wedge of sky uncovered by a moving ear needs a backdrop.
    const sky = ctx.createLinearGradient(0,70,day && !index ? -90 : 0,440);
    const colors = day
      ? (index ? ['#f6f1dd','#f6eacb'] : ['#ffb133','#fff9c2'])
      : (index ? ['#090d0e','#2f463d'] : ['#0b0909','#080908']);
    sky.addColorStop(0,colors[0]);
    if (day && !index) sky.addColorStop(.18,'#ffcd59');
    sky.addColorStop(1,colors[1]);
    ctx.fillStyle = ctx.strokeStyle = sky;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.fill(ear);
    ctx.stroke(ear);
    ctx.globalAlpha = .35;
    ctx.lineWidth = 15;
    ctx.stroke(ear);
    ctx.globalAlpha = 1;
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.translate(-x,-y);
    ctx.clip(ear);
    ctx.drawImage(photo,553,0,580,392,0,16,1160,784);
    ctx.restore();
  }

  // Each cubic runs from the outside corner of an eye to the tear duct.
  // Eyelids move independently, meeting on the same arc at full closure.
  const nightEyes = [
    {
      upper:[363,604, 399,586, 471,618, 518,630, 526,634, 526,651, 534,663],
      lower:[363,604, 366,675, 393,735, 477,699, 504,687, 524,665, 534,663],
      shut:[363,604, 400,651, 452,681, 503,664, 519,661, 526,659, 534,663],
      pupil:[453,635], shade:['#896853','#ddba9e','#eaceb2']
    },
    {
      upper:[879,526, 839,519, 762,565, 721,592, 707,604, 716,622, 704,642],
      lower:[879,526, 879,615, 855,670, 779,662, 739,658, 729,642, 704,642],
      shut:[879,526, 853,595, 789,644, 739,636, 728,636, 714,635, 704,642],
      pupil:[790,590], shade:['#644c39','#c6a892','#ead0bb']
    }
  ];
  const dayEyes = [
    {
      upper:[328,662, 371,601, 415,581, 475,611, 498,622, 502,647, 504,661],
      lower:[328,662, 358,717, 433,728, 480,688, 496,677, 497,668, 504,661],
      shut:[328,662, 361,646, 408,608, 467,640, 485,647, 495,654, 504,661],
      pupil:[424,648]
    },
    {
      upper:[873,581, 822,527, 739,554, 705,594, 695,605, 694,617, 692,630],
      lower:[873,581, 868,662, 782,685, 726,653, 709,643, 698,633, 692,630],
      shut:[873,581, 818,561, 745,571, 717,604, 705,615, 699,622, 692,630],
      pupil:[784,604]
    }
  ];

  function lidPath(points) {
    const path = new Path2D();
    path.moveTo(points[0],points[1]);
    path.bezierCurveTo(...points.slice(2,8));
    path.bezierCurveTo(...points.slice(8,14));
    return path;
  }

  const mix = (a,b,t) => a + (b - a) * t;
  function aperture(eye,closed) {
    const top = eye.upper.map((v,i) => mix(v,eye.shut[i],closed));
    const bottom = eye.lower.map((v,i) => mix(v,eye.shut[i],closed));
    const area = lidPath(top);
    for (let i = 10; i > 0; i -= 6) {
      area.bezierCurveTo(bottom[i],bottom[i+1],bottom[i-2],bottom[i-1],bottom[i-4],bottom[i-3]);
    }
    area.closePath();
    return {area,top:lidPath(top)};
  }

  // Stipple and fur on the closed lids are fixed in head space.
  const fur = document.createElement('canvas');
  fur.width = canvas.width;
  fur.height = canvas.height;
  const skin = fur.getContext('2d');
  nightEyes.forEach((eye,i) => {
    const {area} = aperture(eye,0);
    const [x,y] = eye.pupil;
    const sign = i ? -1 : 1;
    const gradient = skin.createLinearGradient(x - sign * 82,y - 60,x + sign * 58,y + 42);
    eye.shade.forEach((color,n) => gradient.addColorStop(n/2,color));
    skin.strokeStyle = skin.fillStyle = gradient;
    skin.lineWidth = 12;
    skin.lineJoin = 'round';
    skin.fill(area);
    skin.stroke(area);
    skin.save();
    skin.clip(area);
    for (let n = 0; n < 680; n++) {
      const px = x - 105 + Math.random()*210;
      const py = y - 77 + Math.random()*155;
      skin.strokeStyle = n % 2 ? '#ffefcb3c' : '#67402628';
      skin.lineWidth = .5 + Math.random();
      skin.beginPath();
      skin.moveTo(px,py);
      skin.lineTo(px + sign*(2+Math.random()*13),py+Math.random()*9);
      skin.stroke();
    }
    skin.restore();
  });

  function oval(x,y,rx,ry,fill,angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawEye(eye,index,closed,gx,gy) {
    const {area,top} = aperture(eye,closed);
    const [cx,cy] = eye.pupil;
    const px = cx + gx * 33;
    const py = cy + gy * 19;
    const light = day ? '#d7e99d' : '#c7d399';
    const dark = day ? '#376357' : '#16332c';
    if (closed < .995) {
      ctx.save();
      ctx.clip(area);
      const iris = ctx.createRadialGradient(px,py+56,8,px,py+20,111);
      iris.addColorStop(0,light);
      iris.addColorStop(.55,day ? '#8eb881' : '#779666');
      iris.addColorStop(1,dark);
      ctx.fillStyle = iris;
      ctx.fillRect(cx-150,cy-108,300,220);
      for (let i=0; i<100; i++) {
        const a = i * Math.PI / 50;
        const radius = 32 + (i * 17) % 27;
        ctx.strokeStyle = i%2 ? '#1b45261a' : '#ffffc725';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px+Math.cos(a)*radius,py+Math.sin(a)*radius);
        ctx.lineTo(px+Math.cos(a)*(radius+19),py+Math.sin(a)*(radius+19));
        ctx.stroke();
      }
      const pupil = ctx.createLinearGradient(px,py,px,py+44);
      pupil.addColorStop(0,'#060d0e');
      pupil.addColorStop(1,'#315647');
      const width = (day ? 30 : 34) * (1-.11*gx*gx);
      oval(px,py,width,43,pupil,-.095);
      oval(px+2,py+3,4,42,'#081810aa',-.08);
      const shadow = ctx.createLinearGradient(cx,cy-44,cx,cy+24);
      shadow.addColorStop(0,day ? '#281d0dd1' : '#010608eb');
      shadow.addColorStop(1,'#0a120d00');
      ctx.fillStyle = shadow;
      ctx.fillRect(cx-132,cy-108,264,220);
      // The corneal reflection stays close to the fire, even when the pupil moves.
      oval(cx-27+gx*10,cy-5+gy*9,7.5,7,'#fffbed');
      oval(cx-38+gx*10,cy-1+gy*9,3.2,3,'#fff8d3');
      oval(cx+44+gx*8,cy-12+gy*7,2.5,2.5,'#fff4a0');
      ctx.restore();
      ctx.strokeStyle = day ? '#38271d' : '#15110f';
      ctx.lineWidth = day ? 5 : 4;
      ctx.stroke(area);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = day ? '#3c2614' : '#100e0d';
    ctx.lineWidth = day ? 10 : 7;
    ctx.stroke(top);
  }

  let x = 0, y = 0, xAim = 0, yAim = 0, gazeUntil = 0;
  let last = 0, nextBlink = 0, nextFlick = 0, halfClosed = 0;
  let blinkAt = -3000, patUntil = -3000, leftAt = -3000, rightAt = -3000;
  const clamp = t => Math.min(1,Math.max(0,t));
  const smooth = t => { t=clamp(t); return t*t*(3-2*t); };
  function flick(t) {
    if (t < 0 || t >= 520) return 0;
    if (t < 100) return smooth(t/100);
    if (t < 280) return 1-smooth((t-100)/180);
    return .22*Math.sin(Math.PI*(t-280)/240)**2;
  }
  function look(clientX,clientY) {
    const bounds = photo.getBoundingClientRect();
    const dx = (clientX-bounds.left)/bounds.width-.552;
    const dy = ((clientY-bounds.top)/bounds.height-.294)*.67;
    const distance = Math.hypot(dx,dy,.155);
    xAim = dx/distance;
    yAim = dy/distance;
    gazeUntil = performance.now() + 3700;
  }
  function pet() {
    const now = performance.now();
    patUntil = now + 760;
    leftAt = now;
    rightAt = now + 90;
    nextFlick = now + 3300;
  }
  function reset() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    x = y = xAim = yAim = gazeUntil = last = 0;
    lastState = '';
  }
  function loaded() {
    ready = photo.complete && !!photo.naturalWidth;
    day = photo.currentSrc.includes('dawn');
    halfClosed = day ? 1 : 0;
    reset();
  }
  function draw(now) {
    if (!ready || !photo.complete) return;
    const dt = Math.min(80, now-last);
    if (!last) {
      nextBlink = now + 1800;
      nextFlick = now + 1150;
    }
    last = now;
    if (now > nextBlink) {
      blinkAt = now;
      nextBlink = now + 2400 + Math.random()*3800;
    }
    if (now > nextFlick) {
      if (Math.random() < .5) leftAt = now;
      else rightAt = now;
      nextFlick = now + 2450 + Math.random()*3200;
    }
    const blinking = now - blinkAt;
    const blink = smooth(blinking/88) * (1-smooth((blinking-115)/140));
    const attending = now < gazeUntil;
    const petting = now < patUntil;
    const relax = petting || (day && !attending);
    halfClosed = mix(halfClosed,relax ? 1 : 0,1-Math.exp(-dt/(relax ? 60 : 84)));
    const closed = Math.max(blink,halfClosed);
    const follow = 1-Math.exp(-dt/82);
    x = mix(x,attending ? xAim : 0,follow);
    y = mix(y,attending ? yAim : 0,follow);
    const left = -.158*flick(now-leftAt);
    const right = .156*flick(now-rightAt);
    const state = [left,right,closed,x,y].map(v => Math.round(v*500)).join(',');
    if (state === lastState) return;
    lastState = state;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ear(0,left);
    ear(1,right);
    // The painted original is the exact resting pose for each theme.
    if (day && closed > .995) return;
    if (!day && closed < .002 && Math.abs(x)+Math.abs(y)<.005) return;
    if (!day) {
      // Blend from the painted eyes as tracking starts, and back as the gaze settles.
      ctx.globalAlpha = smooth(Math.max(closed*8,Math.hypot(x,y)*5));
      ctx.drawImage(fur,0,0);
    }
    (day ? dayEyes : nightEyes).forEach((eye,i) => drawEye(eye,i,closed,x,y));
    ctx.globalAlpha = 1;
  }
  photo.addEventListener('load',loaded);
  photo.addEventListener('error', () => { ready = false; reset(); });
  loaded();
  return {look,pet,draw,reset,lookAway:() => {gazeUntil=0;}};
}
