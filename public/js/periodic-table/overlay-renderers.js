/* =========================================================
   overlay-renderers.js  –  Visual overlay layers for the
   periodic table. Each renderer draws an SVG overlay group
   on top of the base element grid.

   Renderers:
     balls     – Mass-proportional spheres with physics
     clouds    – Electron cloud + valence lightning
     heatmap   – Electronegativity color gradient
   ========================================================= */

const Overlays = (() => {

  /* ---------------------------------------------------
     Shared helpers
     --------------------------------------------------- */
  const LAYER_CLASS = 'viz-overlay';
  let _activeLayer = null;
  let _animFrame = null;

  function ensureLayer(svg, cellW, cellH, gap, padX, padY) {
    svg.selectAll('.' + LAYER_CLASS).remove();
    const layer = svg.append('g').attr('class', LAYER_CLASS);
    _activeLayer = layer;
    return layer;
  }

  function stopAnimations() {
    if (_animFrame) { cancelAnimationFrame(_animFrame); _animFrame = null; }
  }

  /* Compute center (cx, cy) for each element from positions */
  function centers(elements, positions, cellW, cellH, gap, padX, padY) {
    const map = new Map();
    elements.forEach(el => {
      const p = positions[el.number];
      if (!p) return;
      map.set(el.number, {
        cx: padX + (p.col - 1) * (cellW + gap) + cellW / 2,
        cy: padY + (p.row - 1) * (cellH + gap) + cellH / 2,
        el,
      });
    });
    return map;
  }

  /* Parse hex → {r,g,b} */
  function hexRGB(hex) {
    if (!hex || hex.charAt(0) !== '#') return { r: 150, g: 150, b: 150 };
    const n = parseInt(hex.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  /* ---------------------------------------------------
     1. BALLS OVERLAY
     Radius proportional to atomic mass.
     Subtle radial pulse animation.
     --------------------------------------------------- */
  function renderBalls(svg, elements, positions, ctx) {
    stopAnimations();
    const layer = ensureLayer(svg, ctx.cellW, ctx.cellH, ctx.gap, ctx.padX, ctx.padY);
    const ctrs = centers(elements, positions, ctx.cellW, ctx.cellH, ctx.gap, ctx.padX, ctx.padY);

    const massScale = d3.scaleSqrt()
      .domain(d3.extent(elements, d => d.mass))
      .range([8, Math.min(ctx.cellW, ctx.cellH) / 2 - 2]);

    const defs = svg.append('defs');

    // Radial gradient for each category
    const cats = [...new Set(elements.map(e => e.category))];
    cats.forEach(cat => {
      const color = elements.find(e => e.category === cat)?.color || '#888';
      const { r, g, b } = hexRGB(color);
      const grad = defs.append('radialGradient')
        .attr('id', 'ball-grad-' + cat)
        .attr('cx', '35%').attr('cy', '35%').attr('r', '65%');
      grad.append('stop').attr('offset', '0%')
        .attr('stop-color', `rgba(${Math.min(255, r + 80)},${Math.min(255, g + 80)},${Math.min(255, b + 80)},0.95)`);
      grad.append('stop').attr('offset', '60%')
        .attr('stop-color', color);
      grad.append('stop').attr('offset', '100%')
        .attr('stop-color', `rgba(${Math.max(0, r - 40)},${Math.max(0, g - 40)},${Math.max(0, b - 40)},0.85)`);
    });

    // Shadow filter
    const filter = defs.append('filter').attr('id', 'ball-shadow')
      .attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
    filter.append('feDropShadow')
      .attr('dx', '0').attr('dy', '2').attr('stdDeviation', '4')
      .attr('flood-color', 'rgba(0,0,0,0.4)');

    const sortedByMass = [...elements].sort((a, b) => a.mass - b.mass);

    const balls = layer.selectAll('.viz-ball')
      .data(sortedByMass, d => d.number)
      .join('g')
      .attr('class', 'viz-ball');

    balls.each(function(d) {
      const c = ctrs.get(d.number);
      if (!c) return;
      const r = massScale(d.mass);
      const g = d3.select(this)
        .attr('transform', `translate(${c.cx}, ${c.cy})`)
        .style('opacity', 0);

      // Outer glow
      g.append('circle')
        .attr('r', r + 4)
        .attr('fill', d.color)
        .attr('opacity', 0.12);

      // Main sphere
      g.append('circle')
        .attr('r', r)
        .attr('fill', `url(#ball-grad-${d.category})`)
        .attr('filter', 'url(#ball-shadow)')
        .attr('stroke', 'rgba(255,255,255,0.15)')
        .attr('stroke-width', 0.5);

      // Specular highlight
      g.append('ellipse')
        .attr('cx', -r * 0.2)
        .attr('cy', -r * 0.25)
        .attr('rx', r * 0.35)
        .attr('ry', r * 0.2)
        .attr('fill', 'rgba(255,255,255,0.3)')
        .attr('transform', 'rotate(-20)');

      // Symbol label
      g.append('text')
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'central')
        .attr('fill', '#fff')
        .attr('font-size', Math.max(7, r * 0.7))
        .attr('font-weight', 700)
        .attr('pointer-events', 'none')
        .attr('opacity', r > 10 ? 0.9 : 0)
        .text(d.symbol);

      // Mass label (smaller)
      if (r > 14) {
        g.append('text')
          .attr('text-anchor', 'middle')
          .attr('y', r * 0.5)
          .attr('fill', 'rgba(255,255,255,0.5)')
          .attr('font-size', Math.max(6, r * 0.35))
          .attr('font-weight', 500)
          .attr('pointer-events', 'none')
          .text(d.mass);
      }
    });

    // Staggered entrance
    balls.transition()
      .delay((d, i) => i * 8)
      .duration(500)
      .ease(d3.easeBackOut.overshoot(1.2))
      .style('opacity', 1)
      .selection()
      .selectAll('circle:nth-child(2)')
      .transition()
      .delay((d, i) => i * 8 + 200)
      .duration(2000)
      .ease(d3.easeSinInOut)
      .attrTween('r', function() {
        const base = massScale(d3.select(this.parentNode).datum().mass);
        return t => base + Math.sin(t * Math.PI * 2) * 2;
      });

    // Pulse animation
    let tick = 0;
    function pulse() {
      tick += 0.015;
      layer.selectAll('.viz-ball').each(function(d) {
        const base = massScale(d.mass);
        const offset = Math.sin(tick + d.number * 0.3) * 1.5;
        d3.select(this).select('circle:nth-child(2)')
          .attr('r', base + offset);
      });
      _animFrame = requestAnimationFrame(pulse);
    }
    pulse();

    return layer;
  }

  /* ---------------------------------------------------
     2. CLOUDS + LIGHTNING OVERLAY
     Electron cloud halos + SVG lightning bolts between
     elements sharing the same valence electron count.
     --------------------------------------------------- */
  function renderClouds(svg, elements, positions, ctx) {
    stopAnimations();
    const layer = ensureLayer(svg, ctx.cellW, ctx.cellH, ctx.gap, ctx.padX, ctx.padY);
    const ctrs = centers(elements, positions, ctx.cellW, ctx.cellH, ctx.gap, ctx.padX, ctx.padY);

    const defs = svg.append('defs');

    // Cloud glow filters per category
    const cats = [...new Set(elements.map(e => e.category))];
    cats.forEach(cat => {
      const color = elements.find(e => e.category === cat)?.color || '#888';
      const { r, g, b } = hexRGB(color);
      const filter = defs.append('filter')
        .attr('id', 'cloud-glow-' + cat)
        .attr('x', '-100%').attr('y', '-100%').attr('width', '300%').attr('height', '300%');
      filter.append('feGaussianBlur')
        .attr('in', 'SourceGraphic')
        .attr('stdDeviation', '6')
        .attr('result', 'blur');
      filter.append('feFlood')
        .attr('flood-color', color)
        .attr('flood-opacity', '0.4')
        .attr('result', 'color');
      filter.append('feComposite')
        .attr('in', 'color')
        .attr('in2', 'blur')
        .attr('operator', 'in')
        .attr('result', 'shadow');
      const merge = filter.append('feMerge');
      merge.append('feMergeNode').attr('in', 'shadow');
      merge.append('feMergeNode').attr('in', 'SourceGraphic');
    });

    // Lightning bolt gradient
    const lgGrad = defs.append('linearGradient')
      .attr('id', 'lightning-grad')
      .attr('gradientUnits', 'userSpaceOnUse');
    lgGrad.append('stop').attr('offset', '0%').attr('stop-color', '#C3FFFD').attr('stop-opacity', 0.9);
    lgGrad.append('stop').attr('offset', '50%').attr('stop-color', '#fff').attr('stop-opacity', 1);
    lgGrad.append('stop').attr('offset', '100%').attr('stop-color', '#9B5DE5').attr('stop-opacity', 0.9);

    // Valence electron groups
    function valenceGroup(el) {
      // Approximate valence from group/block
      if (el.block === 's') return el.group; // 1-2
      if (el.block === 'p') return el.group - 10; // 3-8
      if (el.block === 'd') return el.period + 2; // transition metals
      if (el.block === 'f') return 3;
      return 1;
    }

    const groups = {};
    elements.forEach(el => {
      const vg = valenceGroup(el);
      if (!groups[vg]) groups[vg] = [];
      groups[vg].push(el);
    });

    // Draw cloud halos
    const cloudData = elements.filter(el => ctrs.has(el.number));
    layer.selectAll('.cloud-halo')
      .data(cloudData, d => d.number)
      .join('circle')
      .attr('class', 'cloud-halo')
      .attr('cx', d => ctrs.get(d.number).cx)
      .attr('cy', d => ctrs.get(d.number).cy)
      .attr('r', 0)
      .attr('fill', d => d.color)
      .attr('opacity', 0)
      .attr('filter', d => `url(#cloud-glow-${d.category})`)
      .transition()
      .delay((d, i) => i * 10)
      .duration(600)
      .ease(d3.easeCubicOut)
      .attr('r', d => 8 + (el => {
        // Size based on total electrons
        return Math.sqrt(el.number) * 3;
      })(d))
      .attr('opacity', 0.25);

    // Cloud core (brighter center)
    layer.selectAll('.cloud-core')
      .data(cloudData, d => d.number)
      .join('circle')
      .attr('class', 'cloud-core')
      .attr('cx', d => ctrs.get(d.number).cx)
      .attr('cy', d => ctrs.get(d.number).cy)
      .attr('r', 0)
      .attr('fill', '#fff')
      .attr('opacity', 0)
      .transition()
      .delay((d, i) => i * 10 + 200)
      .duration(400)
      .attr('r', d => 2 + Math.sqrt(d.number) * 0.5)
      .attr('opacity', 0.5);

    // Lightning bolts between same-valence elements
    function lightningPath(x1, y1, x2, y2, segments) {
      segments = segments || 6;
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.sqrt(dx * dx + dy * dy);
      const nx = -dy / len, ny = dx / len;
      let path = `M${x1},${y1}`;
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const jitter = (Math.random() - 0.5) * Math.min(30, len * 0.15);
        const px = x1 + dx * t + nx * jitter;
        const py = y1 + dy * t + ny * jitter;
        path += ` L${px},${py}`;
      }
      path += ` L${x2},${y2}`;
      return path;
    }

    const bolts = layer.append('g').attr('class', 'lightning-group');
    const boltData = [];

    Object.values(groups).forEach(members => {
      if (members.length < 2) return;
      // Connect each to the next in sequence
      for (let i = 0; i < members.length - 1; i++) {
        const a = ctrs.get(members[i].number);
        const b = ctrs.get(members[i + 1].number);
        if (!a || !b) continue;
        const dist = Math.sqrt((b.cx - a.cx) ** 2 + (b.cy - a.cy) ** 2);
        if (dist > 300) continue; // skip far apart
        boltData.push({
          d: lightningPath(a.cx, a.cy, b.cx, b.cy),
          color: members[i].color,
          delay: i * 80,
        });
      }
    });

    bolts.selectAll('.lightning-bolt')
      .data(boltData)
      .join('path')
      .attr('class', 'lightning-bolt')
      .attr('d', d => d.d)
      .attr('fill', 'none')
      .attr('stroke', d => d.color)
      .attr('stroke-width', 1.2)
      .attr('stroke-linecap', 'round')
      .attr('opacity', 0)
      .each(function(d) {
        const path = d3.select(this);
        const totalLen = this.getTotalLength();
        path
          .attr('stroke-dasharray', totalLen)
          .attr('stroke-dashoffset', totalLen)
          .transition()
          .delay(d.delay)
          .duration(400)
          .attr('stroke-dashoffset', 0)
          .attr('opacity', 0.5)
          .transition()
          .duration(200)
          .attr('opacity', 0.25);
      });

    // Regenerate lightning periodically for flicker effect
    let tick = 0;
    function flicker() {
      tick++;
      if (tick % 60 === 0) { // every ~1 second
        bolts.selectAll('.lightning-bolt')
          .each(function(d) {
            // Redraw path with new jitter
            const source = boltData.find(b => b === d);
            if (!source) return;
            d3.select(this)
              .transition().duration(100).attr('opacity', 0.08)
              .transition().duration(100).attr('opacity', 0.4)
              .transition().duration(200).attr('opacity', 0.2);
          });
      }
      _animFrame = requestAnimationFrame(flicker);
    }
    flicker();

    return layer;
  }

  /* ---------------------------------------------------
     3. HEATMAP OVERLAY
     Colored bars proportional to electronegativity.
     --------------------------------------------------- */
  function renderHeatmap(svg, elements, positions, ctx) {
    stopAnimations();
    const layer = ensureLayer(svg, ctx.cellW, ctx.cellH, ctx.gap, ctx.padX, ctx.padY);
    const ctrs = centers(elements, positions, ctx.cellW, ctx.cellH, ctx.gap, ctx.padX, ctx.padY);

    const enValues = elements.filter(e => e.electronegativity !== null).map(e => e.electronegativity);
    const enScale = d3.scaleLinear()
      .domain(d3.extent(enValues))
      .range([0, ctx.cellH - 8]);

    const colorScale = d3.scaleSequential(d3.interpolateRdYlBu)
      .domain(d3.extent(enValues).reverse());

    // Colored bar per element
    const heatData = elements.filter(el => ctrs.has(el.number) && el.electronegativity !== null);

    layer.selectAll('.heat-bar')
      .data(heatData, d => d.number)
      .join('rect')
      .attr('class', 'heat-bar')
      .attr('x', d => ctrs.get(d.number).cx - 6)
      .attr('y', d => ctrs.get(d.number).cy + ctx.cellH / 2 - 4)
      .attr('width', 12)
      .attr('height', 0)
      .attr('rx', 3)
      .attr('fill', d => colorScale(d.electronegativity))
      .attr('opacity', 0.85)
      .transition()
      .delay((d, i) => i * 12)
      .duration(600)
      .ease(d3.easeCubicOut)
      .attr('height', d => enScale(d.electronegativity))
      .attr('y', d => ctrs.get(d.number).cy + ctx.cellH / 2 - 4 - enScale(d.electronegativity));

    // Value labels
    layer.selectAll('.heat-label')
      .data(heatData, d => d.number)
      .join('text')
      .attr('class', 'heat-label')
      .attr('x', d => ctrs.get(d.number).cx)
      .attr('y', d => ctrs.get(d.number).cy - ctx.cellH / 2 + 6)
      .attr('text-anchor', 'middle')
      .attr('fill', d => colorScale(d.electronegativity))
      .attr('font-size', 8)
      .attr('font-weight', 700)
      .attr('pointer-events', 'none')
      .attr('opacity', 0)
      .text(d => d.electronegativity)
      .transition()
      .delay((d, i) => i * 12 + 300)
      .duration(300)
      .attr('opacity', 0.8);

    // Pulsing glow on highest electronegativity
    const maxEN = d3.max(enValues);
    layer.selectAll('.heat-bar')
      .filter(d => d.electronegativity === maxEN)
      .attr('filter', 'url(#ball-shadow)');

    return layer;
  }

  /* ---------------------------------------------------
     PUBLIC API
     --------------------------------------------------- */
  return {
    render(svg, elements, positions, vizMode, ctx) {
      switch (vizMode) {
        case 'balls':   return renderBalls(svg, elements, positions, ctx);
        case 'clouds':  return renderClouds(svg, elements, positions, ctx);
        case 'heatmap': return renderHeatmap(svg, elements, positions, ctx);
        default:        return null;
      }
    },

    clear(svg) {
      stopAnimations();
      svg.selectAll('.' + LAYER_CLASS).remove();
      _activeLayer = null;
    },

    stopAnimations,
  };
})();
