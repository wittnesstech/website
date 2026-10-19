/* =========================================================
   physics-engine.js  –  D3-force physics simulation
   Elements jiggle within their row/group boundaries.
   Strong spring-home forces keep the periodic table shape.
   ========================================================= */

const PhysicsEngine = (() => {
  let _simulation = null;
  let _svg = null;
  let _cells = null;
  let _elements = [];
  let _positions = {};
  let _ctx = {};
  let _active = false;
  let _dragging = false;

  /* ---- Compute center point + row bounds for each element ---- */
  function getNodes(elements, positions, ctx) {
    return elements.map(el => {
      const p = positions[el.number];
      if (!p) return null;
      const cx = ctx.padX + (p.col - 1) * (ctx.cellW + ctx.gap) + ctx.cellW / 2;
      const cy = ctx.padY + (p.row - 1) * (ctx.cellH + ctx.gap) + ctx.cellH / 2;
      return {
        id: el.number,
        symbol: el.symbol,
        name: el.name,
        color: el.color,
        category: el.category,
        mass: el.mass,
        number: el.number,
        row: p.row,
        col: p.col,
        x: cx, y: cy,
        homeX: cx,
        homeY: cy,
        // Row bounds — element cannot leave its row vertically
        rowTop: cy - ctx.cellH / 2 - 4,
        rowBottom: cy + ctx.cellH / 2 + 4,
        // Col bounds — element cannot leave its group horizontally
        colLeft: cx - ctx.cellW / 2 - 4,
        colRight: cx + ctx.cellW / 2 + 4,
        r: Math.min(ctx.cellW, ctx.cellH) / 2 - 1,
      };
    }).filter(Boolean);
  }

  function getViewBox(elements, ctx) {
    let maxRow = 0, maxCol = 0;
    elements.forEach(el => {
      const p = _positions[el.number];
      if (!p) return;
      maxRow = Math.max(maxRow, p.row);
      maxCol = Math.max(maxCol, p.col);
    });
    return {
      w: maxCol * (ctx.cellW + ctx.gap) + ctx.padX * 2,
      h: maxRow * (ctx.cellH + ctx.gap) + ctx.padY * 2 + 50,
    };
  }

  /* ---- Tick: push SVG cells to match simulation nodes ---- */
  function tick() {
    if (!_active || !_cells) return;
    _cells.each(function(d) {
      const node = _simulation.nodes().find(n => n.id === d.number);
      if (!node) return;
      d3.select(this)
        .attr('transform', `translate(${node.x - _ctx.cellW / 2}, ${node.y - _ctx.cellH / 2})`);
    });
  }

  /* ---- Drag behavior ---- */
  function dragBehavior() {
    return d3.drag()
      .on('start', function(event, d) {
        if (!_active) return;
        _dragging = true;
        if (!event.active) _simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
        d3.select(this).raise().style('cursor', 'grabbing');
      })
      .on('drag', function(event, d) {
        if (!_active || !_dragging) return;
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', function(event, d) {
        if (!_active) return;
        _dragging = false;
        if (!event.active) _simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
        d3.select(this).style('cursor', 'grab');
      });
  }

  /* ---- Coulomb repulsion (weaker, only between neighbors) ---- */
  function forceCoulomb(strength) {
    let nodes;
    function force(alpha) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let dist = Math.sqrt(dx * dx + dy * dy) || 1;
          // Only repel if very close (within 3 cell widths)
          if (dist > _ctx.cellW * 3) continue;
          const chargeA = Math.sqrt(a.number);
          const chargeB = Math.sqrt(b.number);
          const force = strength * chargeA * chargeB / (dist * dist);
          const fx = (dx / dist) * force * alpha;
          const fy = (dy / dist) * force * alpha;
          if (!a.fx) { a.vx -= fx; a.x -= fx; }
          if (!a.fy) { a.vy -= fy; a.y -= fy; }
          if (!b.fx) { b.vx += fx; b.x += fx; }
          if (!b.fy) { b.vy += fy; b.y += fy; }
        }
      }
    }
    force.initialize = function(_) { nodes = _; };
    return force;
  }

  /* ---- Row lock: keep elements confined to their row ---- */
  function forceRowLock() {
    let nodes;
    function force() {
      nodes.forEach(n => {
        if (n.fx != null) return;
        // Hard clamp vertical to row bounds
        if (n.y < n.rowTop) { n.y = n.rowTop; n.vy *= -0.3; }
        if (n.y > n.rowBottom) { n.y = n.rowBottom; n.vy *= -0.3; }
        // Soft clamp horizontal — allow some drift but pull home
        if (n.x < n.colLeft - _ctx.cellW * 2) { n.x = n.colLeft - _ctx.cellW * 2; n.vx *= -0.3; }
        if (n.x > n.colRight + _ctx.cellW * 2) { n.x = n.colRight + _ctx.cellW * 2; n.vx *= -0.3; }
      });
    }
    force.initialize = function(_) { nodes = _; };
    return force;
  }

  /* ---- Apply impulse to a single node ---- */
  function applyImpulse(nodeId, fx, fy) {
    if (!_simulation) return;
    const node = _simulation.nodes().find(n => n.id === nodeId);
    if (!node) return;
    node.vx += fx;
    node.vy += fy;
    _simulation.alphaTarget(0.1).restart();
    setTimeout(() => { if (_simulation) _simulation.alphaTarget(0); }, 500);
  }

  /* ---- Apply impulse to all nodes in radius ---- */
  function applyAreaImpulse(cx, cy, radius, strength) {
    if (!_simulation) return;
    _simulation.nodes().forEach(node => {
      const dx = node.x - cx;
      const dy = node.y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < radius && dist > 0) {
        const factor = (1 - dist / radius) * strength;
        node.vx += (dx / dist) * factor;
        node.vy += (dy / dist) * factor;
      }
    });
    _simulation.alphaTarget(0.15).restart();
    setTimeout(() => { if (_simulation) _simulation.alphaTarget(0); }, 800);
  }

  /* ---- PUBLIC API ---- */
  return {
    get active() { return _active; },

    init(svg, cells, elements, positions, ctx) {
      _svg = svg;
      _cells = cells;
      _elements = elements;
      _positions = positions;
      _ctx = ctx;
    },

    start() {
      if (_active) return;
      _active = true;

      const nodes = getNodes(_elements, _positions, _ctx);

      // Strong springs hold elements near home, row lock keeps rows intact
      _simulation = d3.forceSimulation(nodes)
        // Collision — elements can't overlap
        .force('collide', d3.forceCollide()
          .radius(d => d.r + 1)
          .strength(0.9)
          .iterations(3))
        // Weak Coulomb — only nudge neighbors apart
        .force('coulomb', forceCoulomb(120))
        // STRONG spring home — elements want to return to grid position
        .force('x', d3.forceX(d => d.homeX).strength(0.18))
        .force('y', d3.forceY(d => d.homeY).strength(0.18))
        // Row lock — hard vertical clamp
        .force('rowLock', forceRowLock())
        .alphaDecay(0.03)
        .velocityDecay(0.35)
        .on('tick', tick);

      // Apply drag to cells
      if (_cells) {
        _cells.call(dragBehavior());
        _cells.style('cursor', 'grab');
      }
      return _simulation;
    },

    stop() {
      _active = false;
      if (_simulation) {
        _simulation.stop();
        _simulation = null;
      }
      _dragging = false;
    },

    reset() {
      if (!_simulation || !_active) return;
      _simulation.nodes().forEach(n => {
        n.fx = null;
        n.fy = null;
        n.vx = 0;
        n.vy = 0;
        n.x = n.homeX;
        n.y = n.homeY;
      });
      _simulation.alpha(1).restart();
      setTimeout(() => {
        if (_simulation) _simulation.alphaTarget(0);
        tick();
      }, 1000);
    },

    applyImpulse,
    applyAreaImpulse,

    getNodes() {
      return _simulation ? _simulation.nodes() : [];
    },

    getSVG() { return _svg; },
    getCtx() { return _ctx; },
  };
})();
