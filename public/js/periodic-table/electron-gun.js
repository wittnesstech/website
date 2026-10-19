/* =========================================================
   electron-gun.js  –  Zapper-style electron gun.
   Click anywhere on screen — projectile fires FROM cursor
   TOWARD the periodic table. Hold to charge, release to fire.
   ========================================================= */

const ElectronGun = (() => {
  let _canvas = null;
  let _ctx = null;
  let _active = false;
  let _projectiles = [];
  let _shockwaves = [];
  let _muzzleFlash = null;
  let _animFrame = null;
  let _mousePos = { x: 0, y: 0 };
  let _chargeLevel = 1;
  let _charging = false;
  let _chargeStart = 0;

  const MAX_CHARGE = 3;
  const PROJECTILE_SPEED = 22;
  const PROJECTILE_RADIUS = 4;
  const PROJECTILE_LIFETIME = 200;
  const IMPACT_RADIUS = 90;
  const IMPACT_FORCE = 14;
  const TRAIL_LENGTH = 14;
  const TRAIL_RATE = 2;

  /* ---- Init canvas ---- */
  function init() {
    _canvas = document.getElementById('gun-canvas');
    if (!_canvas) return;
    _ctx = _canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!_canvas) return;
    _canvas.width = window.innerWidth;
    _canvas.height = window.innerHeight;
  }

  /* ---- Get table center in screen coords ---- */
  function getTableCenter() {
    const svgEl = document.querySelector('#periodic-table svg');
    if (!svgEl) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const rect = svgEl.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  /* ---- Projectile class ---- */
  class Projectile {
    constructor(x, y, vx, vy, charge) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.charge = charge;
      this.life = PROJECTILE_LIFETIME;
      this.radius = PROJECTILE_RADIUS + charge * 1.5;
      this.trail = [];
      this.alive = true;
    }

    update() {
      if (!this.alive) return;

      // Trail
      if (this.life % TRAIL_RATE === 0) {
        this.trail.push({ x: this.x, y: this.y, age: 0 });
        if (this.trail.length > TRAIL_LENGTH) this.trail.shift();
      }
      this.trail.forEach(t => t.age++);

      this.x += this.vx;
      this.y += this.vy;
      this.life--;

      if (this.life <= 0 || this.x < -80 || this.x > _canvas.width + 80 ||
          this.y < -80 || this.y > _canvas.height + 80) {
        this.alive = false;
      }
    }

    draw() {
      if (!this.alive) return;
      const alpha = Math.min(1, this.life / 30);

      // Trail
      this.trail.forEach((t) => {
        const tAlpha = (1 - t.age / TRAIL_LENGTH) * alpha * 0.4;
        const tRadius = this.radius * (1 - t.age / TRAIL_LENGTH) * 0.6;
        _ctx.beginPath();
        _ctx.arc(t.x, t.y, tRadius, 0, Math.PI * 2);
        _ctx.fillStyle = `rgba(255, 255, 255, ${tAlpha})`;
        _ctx.fill();
      });

      // Outer glow
      _ctx.beginPath();
      _ctx.arc(this.x, this.y, this.radius * 3, 0, Math.PI * 2);
      _ctx.fillStyle = `rgba(255, 255, 255, ${0.06 * alpha})`;
      _ctx.fill();

      // Core
      const grad = _ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${0.7 * alpha})`);
      grad.addColorStop(1, `rgba(255, 255, 255, ${0.2 * alpha})`);
      _ctx.beginPath();
      _ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      _ctx.fillStyle = grad;
      _ctx.fill();
    }
  }

  /* ---- Shockwave class ---- */
  class Shockwave {
    constructor(x, y, color, strength) {
      this.x = x;
      this.y = y;
      this.color = color;
      this.radius = 5;
      this.maxRadius = IMPACT_RADIUS * (0.8 + strength * 0.4);
      this.alpha = 0.8;
      this.alive = true;
    }

    update() {
      this.radius += (this.maxRadius - this.radius) * 0.12;
      this.alpha *= 0.91;
      if (this.alpha < 0.01) this.alive = false;
    }

    draw() {
      if (!this.alive) return;
      let rgb = '255, 255, 255';
      if (this.color && this.color.startsWith('#')) {
        const n = parseInt(this.color.slice(1), 16);
        rgb = `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
      }

      _ctx.beginPath();
      _ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      _ctx.strokeStyle = `rgba(${rgb}, ${this.alpha * 0.8})`;
      _ctx.lineWidth = 1.5;
      _ctx.stroke();

      _ctx.beginPath();
      _ctx.arc(this.x, this.y, this.radius * 0.4, 0, Math.PI * 2);
      _ctx.fillStyle = `rgba(${rgb}, ${this.alpha * 0.08})`;
      _ctx.fill();
    }
  }

  /* ---- Check collision with physics nodes (screen coords) ---- */
  function checkCollisions(proj) {
    if (!PhysicsEngine.active) return;
    const nodes = PhysicsEngine.getNodes();
    if (!nodes.length) return;

    const svgEl = document.querySelector('#periodic-table svg');
    if (!svgEl) return;

    const svgRect = svgEl.getBoundingClientRect();
    const vb = svgEl.getAttribute('viewBox')?.split(' ').map(Number) || [0, 0, 1000, 600];
    const sx = svgRect.width / vb[2];
    const sy = svgRect.height / vb[3];

    for (const node of nodes) {
      const screenX = svgRect.left + node.x * sx;
      const screenY = svgRect.top + node.y * sy;
      const nodeR = (node.r || 30) * Math.min(sx, sy);

      const dx = proj.x - screenX;
      const dy = proj.y - screenY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < proj.radius + nodeR) {
        proj.alive = false;

        // Momentum transfer in the direction the projectile is moving
        const speed = Math.sqrt(proj.vx * proj.vx + proj.vy * proj.vy);
        const force = IMPACT_FORCE * proj.charge * (speed / PROJECTILE_SPEED);
        const angle = Math.atan2(proj.vy, proj.vx);

        PhysicsEngine.applyImpulse(node.id,
          Math.cos(angle) * force,
          Math.sin(angle) * force
        );
        PhysicsEngine.applyAreaImpulse(screenX, screenY, IMPACT_RADIUS * proj.charge, force * 0.4);

        // Effects at impact point
        _shockwaves.push(new Shockwave(proj.x, proj.y, node.color || '#ffffff', proj.charge));
        if (window.particleSystem) {
          window.particleSystem.burst(proj.x, proj.y, node.color || '#ffffff', 20 + Math.floor(proj.charge * 10));
        }
        _muzzleFlash = { x: proj.x, y: proj.y, alpha: 1, radius: 22 * proj.charge };
        break; // one hit per frame
      }
    }
  }

  /* ---- Draw crosshair at cursor ---- */
  function drawCrosshair() {
    const cx = _mousePos.x, cy = _mousePos.y;
    const ch = 12;
    const chargeRatio = _chargeLevel / MAX_CHARGE;
    const intensity = 0.3 + chargeRatio * 0.5;

    _ctx.strokeStyle = `rgba(255, 255, 255, ${intensity})`;
    _ctx.lineWidth = 1;

    // Cross
    _ctx.beginPath();
    _ctx.moveTo(cx - ch, cy); _ctx.lineTo(cx - 3, cy);
    _ctx.moveTo(cx + 3, cy);  _ctx.lineTo(cx + ch, cy);
    _ctx.moveTo(cx, cy - ch); _ctx.lineTo(cx, cy - 3);
    _ctx.moveTo(cx, cy + 3);  _ctx.lineTo(cx, cy + ch);
    _ctx.stroke();

    // Outer circle
    _ctx.beginPath();
    _ctx.arc(cx, cy, ch + 2, 0, Math.PI * 2);
    _ctx.strokeStyle = `rgba(255, 255, 255, ${intensity * 0.3})`;
    _ctx.stroke();
  }

  /* ---- Draw aim beam while charging ---- */
  function drawChargeBeam() {
    if (!_charging) return;

    const table = getTableCenter();
    const dx = table.x - _mousePos.x;
    const dy = table.y - _mousePos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 10) return;

    const chargeRatio = _chargeLevel / MAX_CHARGE;

    // Beam from cursor toward table
    _ctx.save();
    _ctx.setLineDash([3, 5]);
    _ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 + chargeRatio * 0.2})`;
    _ctx.lineWidth = 0.8 + chargeRatio;
    _ctx.beginPath();
    _ctx.moveTo(_mousePos.x, _mousePos.y);
    _ctx.lineTo(_mousePos.x + dx * 0.6, _mousePos.y + dy * 0.6);
    _ctx.stroke();
    _ctx.restore();

    // Charge ring around cursor
    _ctx.beginPath();
    _ctx.arc(_mousePos.x, _mousePos.y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
    _ctx.strokeStyle = `rgba(255, 107, 107, ${0.4 + chargeRatio * 0.6})`;
    _ctx.lineWidth = 2;
    _ctx.stroke();

    // Pulsing charge circle
    const pulse = Math.sin(Date.now() * 0.01) * 2.5 * chargeRatio;
    _ctx.beginPath();
    _ctx.arc(_mousePos.x, _mousePos.y, 22 + pulse, 0, Math.PI * 2);
    _ctx.strokeStyle = `rgba(255, 255, 255, ${0.04 + chargeRatio * 0.08})`;
    _ctx.lineWidth = 0.8;
    _ctx.stroke();
  }

  /* ---- Muzzle flash at impact/fire point ---- */
  function drawMuzzleFlash() {
    if (!_muzzleFlash) return;
    _muzzleFlash.alpha *= 0.86;
    _muzzleFlash.radius *= 1.06;
    if (_muzzleFlash.alpha < 0.01) { _muzzleFlash = null; return; }

    const grad = _ctx.createRadialGradient(
      _muzzleFlash.x, _muzzleFlash.y, 0,
      _muzzleFlash.x, _muzzleFlash.y, _muzzleFlash.radius
    );
    grad.addColorStop(0, `rgba(255, 255, 255, ${_muzzleFlash.alpha})`);
    grad.addColorStop(0.4, `rgba(255, 255, 255, ${_muzzleFlash.alpha * 0.4})`);
    grad.addColorStop(1, `rgba(255, 255, 255, 0)`);
    _ctx.beginPath();
    _ctx.arc(_muzzleFlash.x, _muzzleFlash.y, _muzzleFlash.radius, 0, Math.PI * 2);
    _ctx.fillStyle = grad;
    _ctx.fill();
  }

  /* ---- Charge indicator HUD ---- */
  function drawChargeIndicator() {
    const x = _canvas.width - 40;
    const y = _canvas.height - 40;

    // Outer ring
    _ctx.beginPath();
    _ctx.arc(x, y, 18, 0, Math.PI * 2);
    _ctx.fillStyle = 'rgba(15, 15, 20, 0.6)';
    _ctx.fill();
    _ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    _ctx.lineWidth = 1;
    _ctx.stroke();

    // Charge segments
    for (let i = 0; i < MAX_CHARGE; i++) {
      const start = -Math.PI / 2 + (i * Math.PI * 2 / MAX_CHARGE);
      const end = start + (Math.PI * 2 / MAX_CHARGE) - 0.12;
      _ctx.beginPath();
      _ctx.arc(x, y, 13, start, end);
      _ctx.strokeStyle = _chargeLevel > i
        ? `rgba(255, 255, 255, ${0.6 + (_chargeLevel - i) * 0.1})`
        : 'rgba(255, 255, 255, 0.08)';
      _ctx.lineWidth = 2.5;
      _ctx.stroke();
    }

    // Center dot
    _ctx.beginPath();
    _ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    _ctx.fillStyle = _charging ? 'rgba(255, 107, 107, 0.85)' : 'rgba(255, 255, 255, 0.5)';
    _ctx.fill();

    // Label
    _ctx.font = '8px system-ui, sans-serif';
    _ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    _ctx.textAlign = 'center';
    _ctx.fillText('e\u207B', x, y + 28);
  }

  /* ---- Animation loop ---- */
  function tick() {
    if (!_active || !_ctx) return;
    _ctx.clearRect(0, 0, _canvas.width, _canvas.height);

    drawCrosshair();
    drawChargeBeam();

    _projectiles = _projectiles.filter(p => p.alive);
    _projectiles.forEach(p => {
      p.update();
      checkCollisions(p);
      p.draw();
    });

    _shockwaves = _shockwaves.filter(s => s.alive);
    _shockwaves.forEach(s => { s.update(); s.draw(); });

    drawMuzzleFlash();
    drawChargeIndicator();

    _animFrame = requestAnimationFrame(tick);
  }

  /* ---- FIRE from cursor toward table ---- */
  function fire() {
    if (!_active || !_canvas) return;

    const table = getTableCenter();
    const dx = table.x - _mousePos.x;
    const dy = table.y - _mousePos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 10) return;

    const speed = PROJECTILE_SPEED * (0.8 + _chargeLevel * 0.4);
    const vx = (dx / dist) * speed;
    const vy = (dy / dist) * speed;

    // Projectile launches FROM mouse position
    _projectiles.push(new Projectile(_mousePos.x, _mousePos.y, vx, vy, _chargeLevel));

    // Flash at cursor (the "gun barrel")
    _muzzleFlash = { x: _mousePos.x, y: _mousePos.y, alpha: 0.9, radius: 16 * _chargeLevel };

    // Particle burst at cursor
    if (window.particleSystem) {
      window.particleSystem.burst(_mousePos.x, _mousePos.y, '#ffffff', 10);
    }

    _chargeLevel = 1;
    _charging = false;
  }

  /* ---- PUBLIC API ---- */
  return {
    get active() { return _active; },

    init() { init(); },

    activate() {
      if (_active) return;
      _active = true;
      if (!_canvas) init();
      if (!_canvas) return;

      _canvas.style.pointerEvents = 'auto';
      _canvas.style.cursor = 'none'; // we draw our own crosshair

      _canvas.addEventListener('mousemove', onMouseMove);
      _canvas.addEventListener('mousedown', onMouseDown);
      _canvas.addEventListener('mouseup', onMouseUp);
      _canvas.addEventListener('contextmenu', onCtxMenu);

      tick();
    },

    deactivate() {
      _active = false;
      if (_canvas) {
        _canvas.style.pointerEvents = 'none';
        _canvas.style.cursor = 'default';
        _canvas.removeEventListener('mousemove', onMouseMove);
        _canvas.removeEventListener('mousedown', onMouseDown);
        _canvas.removeEventListener('mouseup', onMouseUp);
        _canvas.removeEventListener('contextmenu', onCtxMenu);
        _ctx.clearRect(0, 0, _canvas.width, _canvas.height);
      }
      _projectiles = [];
      _shockwaves = [];
      _muzzleFlash = null;
      _charging = false;
      _chargeLevel = 1;
    },
  };

  function onMouseMove(e) {
    _mousePos.x = e.clientX;
    _mousePos.y = e.clientY;
  }

  function onMouseDown(e) {
    if (e.button !== 0) return;
    _charging = true;
    _chargeStart = Date.now();
    _chargeLevel = 1;
  }

  function onMouseUp(e) {
    if (e.button !== 0) return;
    if (_charging) {
      const holdTime = (Date.now() - _chargeStart) / 1000;
      _chargeLevel = Math.min(MAX_CHARGE, Math.floor(1 + holdTime * 2));
      fire();
    }
    _charging = false;
  }

  function onCtxMenu(e) { e.preventDefault(); }
})();
