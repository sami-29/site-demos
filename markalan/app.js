/* Markalan · maquette. Aucun framework, aucune dépendance.
   1. Hero : mèches de laiton en WebGL, qui s’écartent sous le curseur comme sous un peigne
   2. Le titre coupé net : géométrie de la coupe calculée sur la vraie boîte du titre
   3. Moteur de défilement unique (progression, défilé, titres qui se referment, phrase qui s’allume)
   4. Révélations « coup de ciseaux » et motifs génératifs dans les emplacements photo
   5. Boutons magnétiques, curseur ciseaux, horaire du jour */
(() => {
  'use strict';
  const doc = document.documentElement;
  doc.classList.add('app');
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = mqReduce.matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ───────────────────────── 1. Shader ───────────────────────── */
  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('strands');
  const shader = (() => {
    const gl = canvas && (canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false }));
    if (!gl) return null;

    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `
precision highp float;
uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uPush;uniform float uScroll;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<4;i++){v+=a*n(p);p=r*p*2.03;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y);
  float t=uTime*.05;
  /* peigne : le curseur écarte les mèches */
  vec2 m=vec2(uMouse.x*asp,uMouse.y);vec2 d=p-m;float r=length(d);
  float fall=exp(-r*r*10.);
  p+=normalize(d+1e-5)*fall*(.035+.09*uPush);
  p.y+=uScroll*.3;
  /* mèches longues et peignées : peu de turbulence, une direction dominante */
  vec2 dir=normalize(vec2(.86,.5));vec2 along=vec2(-dir.y,dir.x);
  float warp=fbm(p*.75+vec2(t*.6,-t*.35));
  float w=dot(p,dir)+.34*warp+.05*fbm(p*2.6-t);
  float a=dot(p,along);
  float fine=.5+.5*sin(w*150.+5.*n(vec2(w*18.,a*.7)));
  float lock=.5+.5*sin(w*36.+2.6*n(vec2(w*5.,a*.45+t)));
  float body=.1+.75*lock*mix(.3,1.,fine);
  /* bande de brillance qui traverse les cheveux (comme un reflet de lampe) */
  float bp=a+.16*sin(w*5.+warp*4.);
  float c0=.55+.28*sin(t*1.7)+(uMouse.y-.5)*.25;
  float sheen=exp(-pow((bp-c0)*4.2,2.))+.45*exp(-pow((bp-c0+.62)*6.,2.));
  vec3 deep=vec3(.04,.028,.02);
  vec3 bronze=vec3(.3,.19,.08);
  vec3 brass=vec3(.82,.62,.32);
  vec3 hi=vec3(1.,.9,.7);
  vec3 c=mix(deep,bronze,body);
  c=mix(c,brass*mix(.55,1.15,fine),clamp(sheen*(.3+.7*lock),0.,1.));
  c+=hi*pow(clamp(sheen,0.,1.),2.)*fine*lock*.85;
  c+=brass*fall*uPush*.22*fine;
  /* zones sombres pour le texte : à gauche sur écran large, en bas sur mobile */
  float wide=smoothstep(.0,.75,uv.x)*smoothstep(.0,.6,uv.y+.15);
  float tall=smoothstep(.12,.8,uv.y);
  float shade=mix(tall,wide,step(1.,asp));
  c*=mix(.22,1.,shade);
  /* grain léger */
  c+=(h(gl_FragCoord.xy+uTime)-.5)*.025;
  gl_FragColor=vec4(c,1.);
}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const uRes = U('uRes'), uTime = U('uTime'), uMouse = U('uMouse'), uPush = U('uPush'), uScroll = U('uScroll');

    // Résolution réduite : le motif est flou par nature, on économise le GPU.
    let scale = 0.6;
    const mouse = { x: .72, y: .55, tx: .72, ty: .55, push: 0, last: 0 };
    let visible = true, running = false, raf = 0, t0 = performance.now(), tAcc = 0, lastT = 0, scrollV = 0;
    let frames = 0, slowSince = 0;

    function resize() {
      const w = canvas.clientWidth, hgt = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr * scale));
      canvas.height = Math.max(1, Math.round(hgt * dpr * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      if (!running) draw(tAcc);
    }
    function draw(time) {
      gl.uniform1f(uTime, time);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uPush, mouse.push);
      gl.uniform1f(uScroll, scrollV);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function frame(now) {
      raf = 0;
      if (!running) return;
      const dt = Math.min(64, now - (lastT || now));
      lastT = now;
      tAcc += dt / 1000;
      mouse.x = lerp(mouse.x, mouse.tx, .08);
      mouse.y = lerp(mouse.y, mouse.ty, .08);
      mouse.push *= .955;
      // Garde-fou 60 i/s : si les images durent trop, on baisse la résolution.
      if (dt > 24) { if (!slowSince) slowSince = now; else if (now - slowSince > 1200 && scale > .35) { scale -= .1; slowSince = 0; resize(); } }
      else slowSince = 0;
      draw(tAcc);
      raf = requestAnimationFrame(frame);
    }
    function start() { if (running || reduced || !visible || document.hidden) return; running = true; lastT = 0; raf = requestAnimationFrame(frame); }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }, { threshold: 0 }).observe(hero);
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width, ny = 1 - (e.clientY - r.top) / r.height;
      const v = Math.hypot(nx - mouse.tx, ny - mouse.ty);
      mouse.tx = nx; mouse.ty = ny;
      mouse.push = clamp(mouse.push + v * 6, 0, 1);
      if (!running && reduced) return;
    }, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    tAcc = 7.3; // une première image déjà belle (aussi l’image fixe en mouvement réduit)
    resize();
    return {
      start, stop, resize,
      setScroll(v) { scrollV = v; if (!running) { /* image fixe : pas de redessin */ } },
      setReduced(r) { if (r) { stop(); draw(tAcc); } else start(); }
    };
  })();
  if (!shader && canvas) canvas.remove(); // repli CSS : dégradés laiton du .hero

  /* ───────────────────── 2. Le titre coupé ───────────────────── */
  const cut = document.querySelector('.cut');
  function layoutCut() {
    if (!cut) return;
    const w = cut.offsetWidth, hgt = cut.offsetHeight;
    const cs = getComputedStyle(cut);
    const y1 = parseFloat(cs.getPropertyValue('--y1')) / 100, y2 = parseFloat(cs.getPropertyValue('--y2')) / 100;
    const ang = Math.atan2((y2 - y1) * hgt, w);
    cut.style.setProperty('--ang', ang + 'rad');
    // La moitié haute glisse le long de la coupe, d’environ 5 % du corps.
    const s = parseFloat(cs.fontSize) * 0.075;
    cut.style.setProperty('--dx', (Math.cos(ang) * s).toFixed(2) + 'px');
    cut.style.setProperty('--dy', (Math.sin(ang) * s).toFixed(2) + 'px');
    // Report de la coupe dans le repère de chaque ligne.
    const Y1 = y1 * hgt, Y2 = y2 * hgt;
    cut.querySelectorAll('.ln').forEach(ln => {
      const T = ln.offsetTop, H = ln.offsetHeight || 1;
      ln.style.setProperty('--ly1', ((Y1 - T) / H * 100).toFixed(2) + '%');
      ln.style.setProperty('--ly2', ((Y2 - T) / H * 100).toFixed(2) + '%');
    });
  }
  layoutCut();

  const startIntro = () => {
    doc.classList.add('ready');
    // Une fois l’intro jouée, on coupe les transitions pour que le défilement pilote la coupe sans retard.
    setTimeout(() => doc.classList.add('settled'), 2300);
  };
  (document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]) : Promise.resolve())
    .then(() => { layoutCut(); requestAnimationFrame(startIntro); });

  /* ─────────────────── 3. Moteur de défilement ─────────────────── */
  const bar = document.querySelector('.progress');
  const track = document.querySelector('.marquee-track');
  const marquee = document.querySelector('.marquee');
  const converge = [...document.querySelectorAll('.converge')];
  const dock = document.querySelector('.dock');

  // Phrase des avis : un <span> par mot, qui s’allume au fil du défilement.
  const lightup = document.querySelector('.lightup');
  let words = [];
  if (lightup) {
    const wrap = node => {
      [...node.childNodes].forEach(ch => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
            else { const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s); }
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) {
          if (ch.tagName === 'EM') { ch.classList.add('w'); } else wrap(ch);
        }
      });
    };
    wrap(lightup);
    words = [...lightup.querySelectorAll('.w')];
  }

  let mqX = 0, mqHalf = 0, mqVisible = true, lastY = scrollY, vel = 0, loopRaf = 0, lastLoop = 0;
  const measure = () => { mqHalf = track ? track.firstElementChild.offsetWidth : 0; };
  measure();
  if (marquee) new IntersectionObserver(([e]) => { mqVisible = e.isIntersecting; kick(); }).observe(marquee);

  function update(now) {
    loopRaf = 0;
    const dt = Math.min(64, now - (lastLoop || now)); lastLoop = now;
    const y = scrollY, vh = innerHeight;
    const max = doc.scrollHeight - vh;
    const dy = y - lastY; lastY = y;
    vel = lerp(vel, dy, .2);

    if (bar) bar.style.transform = `scaleX(${max > 0 ? (y / max).toFixed(4) : 0})`;
    if (dock) dock.classList.toggle('away', innerWidth >= 760 && (y < vh * 0.6 || y > max - vh * 0.85));

    if (!reduced) {
      // Hero : la coupe s’ouvre à mesure qu’on descend.
      const hp = clamp(y / vh, 0, 1);
      if (cut && doc.classList.contains('settled')) cut.style.setProperty('--k', (1 + hp * 7).toFixed(3));
      if (shader) shader.setScroll(hp);

      // Défilé : vitesse de base + vitesse de défilement, le sens suit le geste.
      if (track && mqVisible && mqHalf) {
        mqX -= (0.045 * dt) + vel * 0.9;
        if (mqX <= -mqHalf) mqX += mqHalf;
        if (mqX > 0) mqX -= mqHalf;
        track.style.transform = `translate3d(${mqX.toFixed(2)}px,0,0)`;
      }

      // Titres en ciseaux : les deux moitiés se rejoignent.
      converge.forEach(el => {
        const r = el.getBoundingClientRect();
        const p = clamp((vh - r.top) / (vh * 0.7), 0, 1);
        const e = 1 - Math.pow(1 - p, 3);
        el.querySelectorAll('[data-from]').forEach(s => {
          s.style.transform = `translate3d(${((1 - e) * 28 * +s.dataset.from).toFixed(2)}vw,0,0)`;
        });
      });

      // Phrase qui s’allume, mot par mot.
      if (words.length) {
        const r = lightup.getBoundingClientRect();
        const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
        const lit = p * (words.length + 2);
        words.forEach((w, i) => w.style.setProperty('--o', clamp(lit - i, 0.58, 1).toFixed(2)));
      }
    }
    // On continue tant que le défilé est visible ou que la vitesse n’est pas retombée.
    if ((!reduced && mqVisible && !document.hidden) || Math.abs(vel) > .05) loopRaf = requestAnimationFrame(update);
  }
  function kick() { if (!loopRaf) loopRaf = requestAnimationFrame(update); }
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { measure(); layoutCut(); kick(); }, { passive: true });
  document.addEventListener('visibilitychange', kick);
  kick();

  /* ─────────── 4. Emplacements photo : motif + coupe d’entrée ─────────── */
  function rng(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
  function paintStrands(fig) {
    const c = fig.querySelector('canvas');
    if (!c || fig.classList.contains('photo-ok')) return;
    const w = c.clientWidth, hgt = c.clientHeight;
    if (!w || !hgt) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = Math.round(w * dpr); c.height = Math.round(hgt * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const seed = +fig.dataset.seed || 1, R = rng(seed);
    const bg = g.createLinearGradient(0, 0, w, hgt);
    bg.addColorStop(0, '#1a140f'); bg.addColorStop(1, '#0c0a09');
    g.fillStyle = bg; g.fillRect(0, 0, w, hgt);
    const a1 = R() * 6.28, a2 = R() * 6.28, f1 = 1.2 + R() * 1.6, f2 = 2 + R() * 2.5, tilt = (R() - .5) * 1.2;
    const field = (x, y) => tilt + Math.sin(x / w * f1 * 3.14 + a1) * .9 + Math.cos(y / hgt * f2 * 3.14 + a2) * .7;
    const n = Math.round((w * hgt) / 380);
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      let x = R() * w, y = R() * hgt;
      const len = 30 + R() * 90, lum = R();
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < len; k++) {
        const a = field(x, y) + Math.PI / 2.4;
        x += Math.cos(a) * 2; y += Math.sin(a) * 2;
        g.lineTo(x, y);
      }
      const hi = lum > .93;
      g.strokeStyle = hi ? `rgba(240,212,154,${.35 + R() * .3})` : `rgba(207,164,90,${.05 + lum * .16})`;
      g.lineWidth = hi ? .9 : .6 + R() * .6;
      g.stroke();
    }
    // coupe nette en signature : une ligne en biais
    g.strokeStyle = 'rgba(241,233,220,.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, hgt * (.62 + R() * .2)); g.lineTo(w, hgt * (.3 + R() * .2)); g.stroke();
  }
  const shots = [...document.querySelectorAll('.shot')];
  const shotsBox = document.querySelector('.shots');
  const available = new Set(((shotsBox && shotsBox.dataset.photos) || '').split(/\s+/).filter(Boolean));
  shots.forEach(fig => {
    const img = fig.querySelector('img[data-src]');
    if (!img || !available.has(img.dataset.photo)) return; // motif génératif conservé
    img.addEventListener('load', () => { img.alt = img.dataset.alt || ''; img.classList.add('ok'); fig.classList.remove('empty'); fig.classList.add('photo-ok'); }, { once: true });
    fig.dataset.pending = '1';
  });
  const loadPhoto = fig => {
    const img = fig.querySelector('img[data-src]');
    if (fig.dataset.pending && img) { delete fig.dataset.pending; img.src = img.dataset.src; }
  };
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      paintStrands(e.target);
      loadPhoto(e.target);
      // petit décalage en escalier, plafonné
      const i = shots.indexOf(e.target);
      setTimeout(() => e.target.classList.add('in'), reduced ? 0 : Math.min(i % 3, 2) * 110);
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px 15% 0px' });
  shots.forEach(s => io.observe(s));
  let rsT = 0;
  addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => shots.filter(s => s.classList.contains('in')).forEach(paintStrands), 250); }, { passive: true });

  /* ───────────────────── 5. Magnétisme et curseur ───────────────────── */
  if (finePointer && !reduced) {
    document.querySelectorAll('.magnetic').forEach(btn => {
      const label = btn.querySelector('span');
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        btn.style.transform = `translate(${(x * .25).toFixed(1)}px,${(y * .35).toFixed(1)}px)`;
        if (label) label.style.transform = `translate(${(x * .12).toFixed(1)}px,${(y * .15).toFixed(1)}px)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1),background-color .25s';
        btn.style.transform = ''; if (label) label.style.transform = '';
        setTimeout(() => { btn.style.transition = ''; }, 600);
      });
    });

    const sc = document.querySelector('.scissors');
    if (sc) {
      doc.classList.add('has-cursor');
      let shown = false;
      addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse' || (!e.clientX && !e.clientY)) return;
        sc.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
        if (!shown) { sc.style.opacity = 1; shown = true; }
        sc.classList.toggle('hot', !!e.target.closest('a,button'));
      }, { passive: true });
      document.addEventListener('pointerleave', () => { sc.style.opacity = 0; shown = false; });
      addEventListener('pointerdown', () => sc.classList.add('snip'));
      addEventListener('pointerup', () => setTimeout(() => sc.classList.remove('snip'), 90));
      // Le clavier reprend la main : on rend le curseur système dès qu’on tabule.
      addEventListener('keydown', e => { if (e.key === 'Tab') { doc.classList.remove('has-cursor'); } });
      addEventListener('mousemove', () => doc.classList.add('has-cursor'), { passive: true });
    }
  }

  /* ───────────────────── Horaire du jour ───────────────────── */
  const today = new Date().getDay();
  const row = document.querySelector(`.hours tr[data-day="${today}"]`);
  if (row) row.classList.add('today');

  /* Changement de préférence à chaud */
  mqReduce.addEventListener && mqReduce.addEventListener('change', e => {
    reduced = e.matches;
    doc.classList.toggle('motion', !reduced);
    if (shader) shader.setReduced(reduced);
    if (reduced) {
      if (track) track.style.transform = '';
      if (cut) cut.style.setProperty('--k', '1');
      converge.forEach(el => el.querySelectorAll('[data-from]').forEach(s => { s.style.transform = ''; }));
    }
    kick();
  });
})();
