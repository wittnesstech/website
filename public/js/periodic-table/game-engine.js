/* =========================================================
   game-engine.js  –  Elemental Space Battle
   Physics sandbox game with destructible elements.
   ========================================================= */

function game() {
  return {
    /* ---- Alpine state ---- */
    state: 'menu', // 'menu' | 'select' | 'play' | 'results'
    elements: [],
    categories: {},
    selectedCategories: [],

    // Game stats
    alive: 0,
    shots: 0,
    hits: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    chainReactions: 0,

    // Canvas
    _canvas: null,
    _ctx: null,
    _animFrame: null,

    // Entities
    _boids: [],
    _projectiles: [],
    _fragments: [],
    _shockwaves: [],
    _particles: [],

    // Mouse
    _mouse: { x: 0, y: 0 },
    _charging: false,
    _chargeStart: 0,
    _chargeLevel: 1,

    // Combo timer
    _comboTimer: null,
    _lastHitTime: 0,

    /* ---- Init ---- */
    async init() {
      const resp = await fetch('./js/periodic-table/elements.json');
      const data = await resp.json();
      this.elements = data.elements;
      this.categories = data.categories;

      this._canvas = document.getElementById('game-canvas');
      this._ctx = this._canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());

      this._canvas.addEventListener('mousemove', e => {
        this._mouse.x = e.clientX;
        this._mouse.y = e.clientY;
      });
      this._canvas.addEventListener('mousedown', e => {
        if (this.state !== 'play' || e.button !== 0) return;
        this._charging = true;
        this._chargeStart = Date.now();
        this._chargeLevel = 1;
      });
      this._canvas.addEventListener('mouseup', e => {
        if (this.state !== 'play' || e.button !== 0) return;
        if (this._charging) {
          const holdTime = (Date.now() - this._chargeStart) / 1000;
          this._chargeLevel = Math.min(3, 1 + Math.floor(holdTime * 2));
          this.fire();
        }
        this._charging = false;
      });
      this._canvas.addEventListener('contextmenu', e => e.preventDefault());
    },

    resize() {
      if (!this._canvas) return;
      this._canvas.width = window.innerWidth;
      this._canvas.height = window.innerHeight;
    },

    /* ---- Selection helpers ---- */
    toggleCategory(key) {
      const idx = this.selectedCategories.indexOf(key);
      if (idx >= 0) this.selectedCategories.splice(idx, 1);
      else this.selectedCategories.push(key);
    },
    selectAll() {
      this.selectedCategories = Object.keys(this.categories);
    },
    selectNone() {
      this.selectedCategories = [];
    },
    selectCategory(type) {
      this.selectedCategories = [];
      const metalCats = ['alkali-metal', 'alkaline-earth', 'transition-metal', 'post-transition-metal', 'lanthanide', 'actinide', 'metalloid'];
      const nonmetalCats = ['nonmetal', 'halogen', 'noble-gas'];
      const cats = type === 'metals' ? metalCats : nonmetalCats;
      cats.forEach(c => { if (this.categories[c]) this.selectedCategories.push(c); });
    },
    getSelectedCount() {
      return this.getSelectedElements().length;
    },
    getSelectedElements() {
      return this.elements.filter(el => this.selectedCategories.includes(el.category));
    },

    /* ---- Start game ---- */
    startGame() {
      const selected = this.getSelectedElements();
      if (selected.length === 0) return;

      // Reset stats
      this.alive = selected.length;
      this.shots = 0;
      this.hits = 0;
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.chainReactions = 0;
      this._lastHitTime = 0;

      // Create boids
      this._boids = [];
      this._projectiles = [];
      this._fragments = [];
      this._shockwaves = [];
      this._particles = [];

      const W = this._canvas.width;
      const H = this._canvas.height;
      const margin = 80;

      selected.forEach((el, i) => {
        const x = margin + Math.random() * (W - margin * 2);
        const y = margin + Math.random() * (H - margin * 2);
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 2;
        this._boids.push(new GameBoid(el, x, y, angle, speed));
      });

      this.state = 'play';
      this.tick();
    },

    /* ---- Fire projectile ---- */
    fire() {
      const speed = 18 * (0.7 + this._chargeLevel * 0.45);
      const angle = Math.atan2(this._mouse.y - this._canvas.height / 2, this._mouse.x - this._canvas.width / 2);

      // Fire from cursor toward center-ish area (spread)
      const spread = (Math.random() - 0.5) * 0.15;
      const vx = Math.cos(angle + spread) * speed;
      const vy = Math.sin(angle + spread) * speed;

      this._projectiles.push({
        x: this._mouse.x, y: this._mouse.y,
        vx, vy,
        radius: 3 + this._chargeLevel * 1.5,
        life: 160,
        charge: this._chargeLevel,
        trail: [],
      });

      // Muzzle particles
      for (let i = 0; i < 6; i++) {
        const a = angle + (Math.random() - 0.5) * 0.8;
        const s = 2 + Math.random() * 3;
        this._particles.push(makeParticle(this._mouse.x, this._mouse.y, Math.cos(a) * s, Math.sin(a) * s, '#fff', 40));
      }

      this.shots++;
    },

    /* ---- Destroy a boid ---- */
    destroyBoid(boid, impactX, impactY, impactVx, impactVy) {
      boid.alive = false;
      this.alive--;
      this.hits++;

      // Combo
      const now = Date.now();
      if (now - this._lastHitTime < 1500) {
        this.combo++;
      } else {
        this.combo = 1;
      }
      this._lastHitTime = now;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      // Score: base + combo + mass bonus
      const massBonus = Math.floor(boid.mass);
      const comboMultiplier = this.combo;
      const points = (10 + massBonus) * comboMultiplier;
      this.score += points;

      // Shockwave
      this._shockwaves.push({
        x: impactX, y: impactY,
        radius: 5,
        maxRadius: 60 + boid.mass * 3,
        alpha: 0.7,
        color: boid.color,
      });

      // Burst particles
      for (let i = 0; i < 14 + this.combo * 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 2 + Math.random() * 5;
        this._particles.push(makeParticle(impactX, impactY, Math.cos(a) * s, Math.sin(a) * s, boid.color, 60 + Math.random() * 40));
      }

      // Chain-reaction splitting: spawn fragments
      if (boid.mass > 12) {
        this.spawnFragments(boid, impactX, impactY, impactVx, impactVy);
        this.chainReactions++;
      }

      // Check win
      if (this._boids.every(b => !b.alive) && this._fragments.every(f => !f.alive)) {
        setTimeout(() => this.endGame(), 1200);
      }
    },

    /* ---- Spawn fragments from destroyed boid ---- */
    spawnFragments(parent, x, y, ivx, ivy) {
      const count = 2 + Math.floor(Math.random() * 2);
      const childMass = parent.mass / (count + 1);

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 / count) * i + (Math.random() - 0.5) * 0.5;
        const speed = 3 + Math.random() * 4;
        const vx = Math.cos(angle) * speed + (ivx || 0) * 0.3;
        const vy = Math.sin(angle) * speed + (ivy || 0) * 0.3;

        this._fragments.push({
          x, y, vx, vy,
          mass: childMass,
          radius: Math.max(4, Math.sqrt(childMass) * 1.5),
          color: parent.color,
          symbol: parent.symbol,
          name: parent.name,
          life: 300 + Math.floor(Math.random() * 200),
          alive: true,
          opacity: 1,
        });
      }
    },

    /* ---- End game ---- */
    endGame() {
      if (this.state !== 'play') return;
      this.state = 'results';
      if (this._animFrame) cancelAnimationFrame(this._animFrame);
    },

    getResultMessage() {
      const accuracy = this.shots > 0 ? this.hits / this.shots : 0;
      if (accuracy > 0.8) return 'Sharpshooter! Precision destruction.';
      if (accuracy > 0.5) return 'Solid aim. The elements never stood a chance.';
      if (accuracy > 0.2) return 'Chaotic but effective. Room to improve.';
      return 'Spray and pray strategy detected.';
    },

    /* ---- Main game loop ---- */
    tick() {
      if (this.state !== 'play') return;
      const ctx = this._ctx;
      const W = this._canvas.width;
      const H = this._canvas.height;

      // Clear
      ctx.fillStyle = 'rgba(5, 5, 8, 0.4)';
      ctx.fillRect(0, 0, W, H);

      // Update & draw boids
      for (const boid of this._boids) {
        if (!boid.alive) continue;
        boid.flock(this._boids, W, H);
        boid.update(W, H);
        boid.draw(ctx);
      }

      // Update & draw fragments
      for (let i = this._fragments.length - 1; i >= 0; i--) {
        const f = this._fragments[i];
        if (!f.alive) { this._fragments.splice(i, 1); continue; }
        f.life--;
        f.opacity = Math.min(1, f.life / 60);
        f.vx *= 0.995;
        f.vy *= 0.995;
        f.x += f.vx;
        f.y += f.vy;
        // Wrap
        if (f.x < -20) f.x = W + 20;
        if (f.x > W + 20) f.x = -20;
        if (f.y < -20) f.y = H + 20;
        if (f.y > H + 20) f.y = -20;
        if (f.life <= 0) { f.alive = false; continue; }

        // Fragment can also be hit
        ctx.globalAlpha = f.opacity;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();

        // Tiny symbol
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(7, f.radius)}px system-ui`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.symbol, f.x, f.y);
        ctx.globalAlpha = 1;
      }

      // Update & draw projectiles
      for (let i = this._projectiles.length - 1; i >= 0; i--) {
        const p = this._projectiles[i];
        p.trail.push({ x: p.x, y: p.y, age: 0 });
        if (p.trail.length > 10) p.trail.shift();
        p.trail.forEach(t => t.age++);

        p.x += p.vx;
        p.y += p.vy;
        p.life--;

        // Draw trail
        for (const t of p.trail) {
          const a = (1 - t.age / 10) * 0.35;
          const r = p.radius * (1 - t.age / 10) * 0.5;
          ctx.globalAlpha = a;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw core
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
        grad.addColorStop(0, 'rgba(255,255,255,0.9)');
        grad.addColorStop(0.5, 'rgba(255,255,255,0.5)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = Math.min(1, p.life / 20);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Collision vs boids
        for (const boid of this._boids) {
          if (!boid.alive) continue;
          const dx = p.x - boid.x;
          const dy = p.y - boid.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < boid.radius + p.radius) {
            this.destroyBoid(boid, p.x, p.y, p.vx, p.vy);
            p.life = 0;
            break;
          }
        }

        // Collision vs fragments
        for (const f of this._fragments) {
          if (!f.alive) continue;
          const dx = p.x - f.x;
          const dy = p.y - f.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < f.radius + p.radius) {
            f.alive = false;
            this.score += 5;
            p.life = 0;
            // Small burst
            for (let j = 0; j < 6; j++) {
              const a = Math.random() * Math.PI * 2;
              const s = 1 + Math.random() * 3;
              this._particles.push(makeParticle(f.x, f.y, Math.cos(a) * s, Math.sin(a) * s, f.color, 30));
            }
            break;
          }
        }

        if (p.life <= 0 || p.x < -50 || p.x > W + 50 || p.y < -50 || p.y > H + 50) {
          this._projectiles.splice(i, 1);
        }
      }

      // Draw shockwaves
      for (let i = this._shockwaves.length - 1; i >= 0; i--) {
        const s = this._shockwaves[i];
        s.radius += (s.maxRadius - s.radius) * 0.12;
        s.alpha *= 0.9;
        if (s.alpha < 0.01) { this._shockwaves.splice(i, 1); continue; }

        let rgb = '255,255,255';
        if (s.color && s.color.startsWith('#')) {
          const n = parseInt(s.color.slice(1), 16);
          rgb = `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${s.alpha * 0.7})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Draw particles
      for (let i = this._particles.length - 1; i >= 0; i--) {
        const p = this._particles[i];
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        p.opacity = Math.max(0, (p.life / p.maxLife) * p.baseOpacity);
        if (p.life <= 0) { this._particles.splice(i, 1); continue; }

        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw charge beam while charging
      if (this._charging) {
        const chargeRatio = this._chargeLevel / 3;
        ctx.save();
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.08 + chargeRatio * 0.15})`;
        ctx.lineWidth = 0.8 + chargeRatio;
        ctx.beginPath();
        ctx.moveTo(this._mouse.x, this._mouse.y);
        ctx.lineTo(this._mouse.x + (W / 2 - this._mouse.x) * 0.4, this._mouse.y + (H / 2 - this._mouse.y) * 0.4);
        ctx.stroke();
        ctx.restore();

        // Charge ring
        ctx.beginPath();
        ctx.arc(this._mouse.x, this._mouse.y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.3 + chargeRatio * 0.6})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Crosshair
      const cx = this._mouse.x, cy = this._mouse.y;
      const ch = 10;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - ch, cy); ctx.lineTo(cx - 3, cy);
      ctx.moveTo(cx + 3, cy);  ctx.lineTo(cx + ch, cy);
      ctx.moveTo(cx, cy - ch); ctx.lineTo(cx, cy - 3);
      ctx.moveTo(cx, cy + 3);  ctx.lineTo(cx, cy + ch);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, ch + 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.stroke();

      this._animFrame = requestAnimationFrame(() => this.tick());
    },
  };
}

/* ---- Boid class ---- */
class GameBoid {
  constructor(el, x, y, angle, speed) {
    this.element = el;
    this.number = el.number;
    this.symbol = el.symbol;
    this.name = el.name;
    this.color = el.color;
    this.category = el.category;
    this.mass = el.mass || 50;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.ax = 0;
    this.ay = 0;
    this.radius = Math.max(14, Math.min(28, Math.sqrt(this.mass) * 1.8));
    this.maxSpeed = 2.5 + Math.random();
    this.maxForce = 0.06;
    this.alive = true;
  }

  applyForce(fx, fy) {
    this.ax += fx;
    this.ay += fy;
  }

  flock(boids, W, H) {
    // Separation
    let sepX = 0, sepY = 0, sepCount = 0;
    // Alignment
    let aliX = 0, aliY = 0, aliCount = 0;
    // Cohesion
    let cohX = 0, cohY = 0, cohCount = 0;

    for (const other of boids) {
      if (other === this || !other.alive) continue;
      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Separation
      if (dist < 50 && dist > 0) {
        sepX += dx / dist / dist;
        sepY += dy / dist / dist;
        sepCount++;
      }

      // Alignment (same category)
      if (dist < 120 && other.category === this.category) {
        aliX += other.vx;
        aliY += other.vy;
        aliCount++;
      }

      // Cohesion (same category)
      if (dist < 160 && other.category === this.category) {
        cohX += other.x;
        cohY += other.y;
        cohCount++;
      }
    }

    // Separation force
    if (sepCount > 0) {
      sepX /= sepCount;
      sepY /= sepCount;
      const mag = Math.sqrt(sepX * sepX + sepY * sepY);
      if (mag > 0) {
        sepX = (sepX / mag * this.maxSpeed - this.vx) * 1.5;
        sepY = (sepY / mag * this.maxSpeed - this.vy) * 1.5;
        this.applyForce(clamp(sepX, -this.maxForce, this.maxForce), clamp(sepY, -this.maxForce, this.maxForce));
      }
    }

    // Alignment force
    if (aliCount > 0) {
      aliX = aliX / aliCount;
      aliY = aliY / aliCount;
      const mag = Math.sqrt(aliX * aliX + aliY * aliY);
      if (mag > 0) {
        aliX = (aliX / mag * this.maxSpeed - this.vx) * 0.5;
        aliY = (aliY / mag * this.maxSpeed - this.vy) * 0.5;
        this.applyForce(clamp(aliX, -this.maxForce * 0.5, this.maxForce * 0.5), clamp(aliY, -this.maxForce * 0.5, this.maxForce * 0.5));
      }
    }

    // Cohesion force
    if (cohCount > 0) {
      cohX = cohX / cohCount - this.x;
      cohY = cohY / cohCount - this.y;
      const mag = Math.sqrt(cohX * cohX + cohY * cohY);
      if (mag > 0) {
        cohX = (cohX / mag * this.maxSpeed - this.vx) * 0.3;
        cohY = (cohY / mag * this.maxSpeed - this.vy) * 0.3;
        this.applyForce(clamp(cohX, -this.maxForce * 0.3, this.maxForce * 0.3), clamp(cohY, -this.maxForce * 0.3, this.maxForce * 0.3));
      }
    }
  }

  update(W, H) {
    this.vx += this.ax;
    this.vy += this.ay;
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speed > this.maxSpeed) {
      this.vx = (this.vx / speed) * this.maxSpeed;
      this.vy = (this.vy / speed) * this.maxSpeed;
    }
    this.x += this.vx;
    this.y += this.vy;
    this.ax = 0;
    this.ay = 0;

    // Wrap (toroidal)
    if (this.x < -this.radius) this.x = W + this.radius;
    if (this.x > W + this.radius) this.x = -this.radius;
    if (this.y < -this.radius) this.y = H + this.radius;
    if (this.y > H + this.radius) this.y = -this.radius;
  }

  draw(ctx) {
    if (!this.alive) return;

    // Glow
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = this.color + '15';
    ctx.fill();

    // Body
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color + '30';
    ctx.fill();
    ctx.strokeStyle = this.color + '60';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Symbol
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(10, this.radius * 0.7)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.symbol, this.x, this.y);

    // Small name below
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = `${Math.max(7, this.radius * 0.35)}px system-ui`;
    ctx.fillText(this.name, this.x, this.y + this.radius * 0.6);
  }
}

/* ---- Helpers ---- */
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function makeParticle(x, y, vx, vy, color, life) {
  return {
    x, y, vx, vy,
    color,
    radius: 1 + Math.random() * 2,
    life,
    maxLife: life,
    baseOpacity: 0.4 + Math.random() * 0.4,
    opacity: 0.5,
  };
}
