/* =========================================================
   particles.js  –  particles.js-inspired ambient layer.
   White dots, line links, grab-on-hover, push-on-click.
   Clean dark background aesthetic.
   ========================================================= */

(function () {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let W, H;
  const particles = [];
  const MOUSE = { x: -9999, y: -9999, px: -9999, py: -9999 };

  // ---- Config (particles.js style) ----
  const CFG = {
    count: 70,
    color: '#ffffff',
    sizeMin: 1,
    sizeMax: 3.5,
    opacityMin: 0.1,
    opacityMax: 0.35,
    speed: 1.2,
    lineDistance: 140,
    lineOpacity: 0.15,
    lineWidth: 0.8,
    grabDistance: 180,
    grabLineOpacity: 0.25,
    grabLineWidth: 1,
    pushCount: 3,
    mouseRepulse: true,
    repulseDistance: 100,
    repulseStrength: 0.06,
  };

  const PALETTE = [
    '#ffffff', '#ffffff', '#ffffff',
    '#5BC0EB', '#C3FFFD', '#9B5DE5',
    '#FFD93D', '#6BCB77', '#FF8FA3',
  ];

  /* ---- Resize ---- */
  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---- Particle ---- */
  class Particle {
    constructor(x, y, opts = {}) {
      this.x = x ?? Math.random() * W;
      this.y = y ?? Math.random() * H;
      this.vx = opts.vx ?? (Math.random() - 0.5) * 1.2;
      this.vy = opts.vy ?? (Math.random() - 0.5) * 1.2;
      this.radius = opts.radius ?? (0.8 + Math.random() * 2);
      this.baseRadius = this.radius;
      this.color = opts.color ?? PALETTE[Math.floor(Math.random() * PALETTE.length)];
      this.opacity = opts.opacity ?? (0.1 + Math.random() * 0.3);
      this.baseOpacity = this.opacity;
      this.type = opts.type ?? 'ambient'; // 'ambient' | 'pushed'
      this.life = opts.life ?? Infinity;
      this.maxLife = this.life;
    }

    update() {
      if (this.type === 'pushed') {
        this.life--;
        this.opacity = Math.max(0, (this.life / this.maxLife) * this.baseOpacity);
        this.radius = this.baseRadius * (this.life / this.maxLife);
      }

      // Mouse repulse
      if (MOUSE.x > 0 && MOUSE.repulsing) {
        const dx = this.x - MOUSE.x;
        const dy = this.y - MOUSE.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < CFG.repulseDistance && dist > 0) {
          const force = (1 - dist / CFG.repulseDistance) * CFG.repulseStrength;
          this.vx += (dx / dist) * force;
          this.vy += (dy / dist) * force;
        }
      }

      // Velocity dampening
      this.vx *= 0.995;
      this.vy *= 0.995;

      this.x += this.vx;
      this.y += this.vy;

      // Wrap around edges
      if (this.x < -20) this.x = W + 20;
      if (this.x > W + 20) this.x = -20;
      if (this.y < -20) this.y = H + 20;
      if (this.y > H + 20) this.y = -20;
    }

    draw() {
      if (this.opacity <= 0.005) return;
      ctx.globalAlpha = this.opacity;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    isDead() {
      return this.type === 'pushed' && this.life <= 0;
    }
  }

  /* ---- Init ambient particles ---- */
  function initAmbient() {
    for (let i = 0; i < 70; i++) {
      particles.push(new Particle());
    }
  }

  /* ---- Draw line links between close particles ---- */
  function drawLinks() {
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      if (a.type !== 'ambient') continue;

      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        if (b.type !== 'ambient') continue;

        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < CFG.lineDistance) {
          const alpha = (1 - dist / CFG.lineDistance) * CFG.lineOpacity;
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = a.color;
          ctx.lineWidth = CFG.lineWidth;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
  }

  /* ---- Draw grab lines from mouse to nearby particles ---- */
  function drawGrabLines() {
    if (MOUSE.x < 0) return;

    for (const p of particles) {
      if (p.type !== 'ambient') continue;
      const dx = p.x - MOUSE.x;
      const dy = p.y - MOUSE.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < CFG.grabDistance) {
        const alpha = (1 - dist / CFG.grabDistance) * CFG.grabLineOpacity;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = CFG.grabLineWidth;
        ctx.beginPath();
        ctx.moveTo(MOUSE.x, MOUSE.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }
  }

  /* ---- Push particles on click ---- */
  function pushParticles(x, y, color) {
    const count = CFG.pushCount;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
      const speed = 1.5 + Math.random() * 3;
      particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1 + Math.random() * 1.5,
        color: color || '#ffffff',
        opacity: 0.3 + Math.random() * 0.3,
        type: 'pushed',
        life: 180 + Math.floor(Math.random() * 120),
      }));
    }

    // Cap total particles
    while (particles.length > 200) {
      const idx = particles.findIndex(p => p.type === 'pushed');
      if (idx >= 0) particles.splice(idx, 1);
      else break;
    }
  }

  /* ---- Burst effect (for electron gun impacts etc.) ---- */
  function burst(x, y, color, count) {
    count = count || 14;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + (Math.random() - 0.5) * 0.6;
      const speed = 2 + Math.random() * 5;
      particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.5 + Math.random() * 2.5,
        color: color || '#ffffff',
        opacity: 0.5 + Math.random() * 0.4,
        type: 'pushed',
        life: 60 + Math.floor(Math.random() * 80),
      }));
    }
  }

  /* ---- Main loop ---- */
  function tick() {
    ctx.clearRect(0, 0, W, H);

    // Update mouse state
    MOUSE.repulsing = false;

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      particles[i].update();
      particles[i].draw();
      if (particles[i].isDead()) {
        particles.splice(i, 1);
      }
    }

    // Links
    drawLinks();
    drawGrabLines();

    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  }

  /* ---- Events ---- */
  document.addEventListener('mousemove', e => {
    MOUSE.px = MOUSE.x;
    MOUSE.py = MOUSE.y;
    MOUSE.x = e.clientX;
    MOUSE.y = e.clientY;
    MOUSE.repulsing = true;
  });

  document.addEventListener('mouseleave', () => {
    MOUSE.x = -9999;
    MOUSE.y = -9999;
  });

  document.addEventListener('click', e => {
    // Push particles on click (if not on interactive element)
    if (e.target.closest('button, input, a, .element-cell')) return;
    pushParticles(e.clientX, e.clientY);
  });

  /* ---- Public API ---- */
  window.particleSystem = { burst, pushParticles };

  /* ---- Start ---- */
  initAmbient();
  tick();
})();
