/* =========================================================
   periodic-table.js  –  D3-powered interactive periodic table
   ========================================================= */

function periodicTable() {
  return {
    // State
    elements: [],
    categories: {},
    groupModes: [
      { id: 'standard',  label: 'Standard',  color: null },
      { id: 'category',  label: 'Category',  color: null },
      { id: 'block',     label: 'Block',      color: '#FFD93D' },
      { id: 'phase',     label: 'Phase',      color: '#5BC0EB' },
      { id: 'electronegativity', label: 'Electronegativity', color: '#9B5DE5' },
      { id: 'discovery', label: 'Discovery Era', color: '#F4845F' },
      { id: 'state',     label: 'State @RT',   color: '#6BCB77' },
    ],
    vizModes: [
      { id: 'none',    label: 'Base',      icon: '◻',  color: '#6B7280' },
      { id: 'balls',   label: 'Mass Spheres', icon: '●',  color: '#FF6B6B' },
      { id: 'clouds',  label: 'Electron Cloud', icon: '◉', color: '#C3FFFD' },
      { id: 'heatmap', label: 'EN Heatmap', icon: '▦',  color: '#9B5DE5' },
    ],
    groupMode: 'standard',
    vizMode: 'none',
    searchQuery: '',
    highlightedCategory: null,
    hoverCategory: null,
    selectedElement: null,
    showLegend: false,
    detailPanelStyle: '',
    physicsActive: false,
    gunActive: false,

    // Layout constants
    CELL_W: 62,
    CELL_H: 72,
    GAP: 4,
    PADDING_X: 40,
    PADDING_Y: 20,

    // D3 selection references
    _svg: null,
    _cells: null,

    init() {
      this.load();
    },

    async load() {
      const resp = await fetch('./js/periodic-table/elements.json');
      const data = await resp.json();
      this.elements = data.elements;
      this.categories = data.categories;
      this.$nextTick(() => this.render());
    },

    /* ---- Standard periodic table grid positions ---- */
    getGridPos(el) {
      // Lanthanides (57-71) -> row 9, cols 3-17
      if (el.number >= 57 && el.number <= 71) {
        return { row: 9, col: el.number - 57 + 3 };
      }
      // Actinides (89-103) -> row 10, cols 3-17
      if (el.number >= 89 && el.number <= 103) {
        return { row: 10, col: el.number - 89 + 3 };
      }
      // Standard: group -> col, period -> row
      return { row: el.period, col: el.group };
    },

    /* ---- Group-mode positions ---- */
    getGroupedPositions(elements, mode) {
      const positions = {};
      const groups = {};

      elements.forEach(el => {
        let key;
        switch (mode) {
          case 'category':
            key = el.category;
            break;
          case 'block':
            key = el.block;
            break;
          case 'phase':
            key = el.phase;
            break;
          case 'electronegativity':
            if (el.electronegativity === null) key = 'unknown';
            else if (el.electronegativity < 1) key = 'very-low';
            else if (el.electronegativity < 1.7) key = 'low';
            else if (el.electronegativity < 2.5) key = 'medium';
            else if (el.electronegativity < 3.3) key = 'high';
            else key = 'very-high';
            break;
          case 'discovery':
            if (el.discovered < 0) key = 'ancient';
            else if (el.discovered < 1800) key = '1700s';
            else if (el.discovered < 1900) key = '1800s';
            else if (el.discovered < 1950) key = '1900s';
            else if (el.discovered < 2000) key = '1950s+';
            else key = '2000s+';
            break;
          case 'state':
            key = el.phase;
            break;
          default:
            key = 'standard';
        }
        if (!groups[key]) groups[key] = [];
        groups[key].push(el);
      });

      if (mode === 'standard') {
        this.elements.forEach(el => {
          const gp = this.getGridPos(el);
          positions[el.number] = gp;
        });
        return { positions, groupLabels: {} };
      }

      // Arrange grouped elements in a grid within each group
      const keys = Object.keys(groups).sort();
      const COLS_PER_GROUP = 9;
      let globalRow = 1;

      const groupLabels = {};
      const maxGroupWidth = Math.max(...keys.map(k => Math.ceil(groups[k].length / COLS_PER_GROUP)));

      keys.forEach((key, gi) => {
        const gEls = groups[key];
        groupLabels[key] = { row: globalRow, col: 1 };

        gEls.forEach((el, i) => {
          const localCol = (i % COLS_PER_GROUP) + 3;
          const localRow = globalRow + Math.floor(i / COLS_PER_GROUP);
          positions[el.number] = { row: localRow, col: localCol };
        });

        const groupRows = Math.ceil(gEls.length / COLS_PER_GROUP);
        globalRow += groupRows + 1; // gap
      });

      return { positions, groupLabels };
    },

    /* ---- Color per group mode ---- */
    getElementColor(el, mode) {
      switch (mode) {
        case 'category':
          return this.categories[el.category]?.color || '#666';
        case 'block': {
          const blockColors = { s: '#E84855', p: '#5BC0EB', d: '#FFD93D', f: '#FF8FA3' };
          return blockColors[el.block] || '#666';
        }
        case 'phase': {
          const phaseColors = { solid: '#6BCB77', liquid: '#5BC0EB', gas: '#C3FFFD' };
          return phaseColors[el.phase] || '#666';
        }
        case 'electronegativity': {
          if (el.electronegativity === null) return '#555';
          const t = el.electronegativity / 4;
          const r = Math.round(150 + 105 * t);
          const g = Math.round(200 - 100 * t);
          const b = Math.round(255 - 100 * t);
          return `rgb(${r},${g},${b})`;
        }
        case 'discovery': {
          if (el.discovered < 0) return '#F4845F';
          if (el.discovered < 1800) return '#FFD93D';
          if (el.discovered < 1900) return '#6BCB77';
          if (el.discovered < 1950) return '#5BC0EB';
          if (el.discovered < 2000) return '#9B5DE5';
          return '#E84855';
        }
        case 'state':
          return el.color;
        default:
          return el.color;
      }
    },

    /* ---- Category labels for detail panel ---- */
    getCategoryLabel(cat) {
      return this.categories[cat]?.label || cat;
    },

    /* ---- Group Mode switch ---- */
    setGroupMode(mode) {
      this.groupMode = mode;
      this.transitionElements();
    },

    /* ---- Viz Mode switch ---- */
    setVizMode(mode) {
      this.vizMode = mode;
      this.applyOverlay();
    },

    /* ---- Build context for overlay renderers ---- */
    getOverlayCtx() {
      return {
        cellW: this.CELL_W,
        cellH: this.CELL_H,
        gap: this.GAP,
        padX: this.PADDING_X,
        padY: this.PADDING_Y,
      };
    },

    /* ---- Apply / clear overlay based on vizMode ---- */
    applyOverlay() {
      if (!this._svg) return;
      if (this.vizMode === 'none') {
        Overlays.clear(this._svg);
        this._cells.classed('viz-dimmed', false);
        return;
      }

      const { positions } = this.getGroupedPositions(this.elements, this.groupMode);
      Overlays.render(this._svg, this.elements, positions, this.vizMode, this.getOverlayCtx());

      // Dim base cells slightly so the overlay pops
      this._cells.classed('viz-dimmed', true);
    },

    /* ---- Toggle physics simulation ---- */
    togglePhysics() {
      this.physicsActive = !this.physicsActive;
      if (this.physicsActive) {
        const { positions } = this.getGroupedPositions(this.elements, this.groupMode);
        PhysicsEngine.init(this._svg, this._cells, this.elements, positions, this.getOverlayCtx());
        PhysicsEngine.start();
      } else {
        PhysicsEngine.stop();
        // Snap elements back to grid positions
        this.transitionElements();
      }
    },

    /* ---- Reset physics positions ---- */
    resetPhysics() {
      if (PhysicsEngine.active) {
        PhysicsEngine.reset();
      }
    },

    /* ---- Toggle electron gun ---- */
    toggleGun() {
      this.gunActive = !this.gunActive;
      if (this.gunActive) {
        // Gun requires physics
        if (!this.physicsActive) this.togglePhysics();
        ElectronGun.activate();
      } else {
        ElectronGun.deactivate();
      }
    },

    /* ---- Search / filter ---- */
    filterElements() {
      const q = this.searchQuery.toLowerCase().trim();
      if (!this._cells) return;

      this._cells.classed('dimmed', d => {
        if (!q) return false;
        return !(
          d.name.toLowerCase().includes(q) ||
          d.symbol.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          String(d.number).includes(q)
        );
      });
      this._cells.classed('highlighted', d => {
        if (!q) return false;
        return (
          d.name.toLowerCase().includes(q) ||
          d.symbol.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          String(d.number).includes(q)
        );
      });
    },

    /* ---- Category highlight from legend ---- */
    highlightCategory(cat) {
      if (this.highlightedCategory === cat) {
        this.highlightedCategory = null;
      } else {
        this.highlightedCategory = cat;
      }
      if (!this._cells) return;

      this._cells.classed('cat-dimmed', d => {
        return this.highlightedCategory && d.category !== this.highlightedCategory;
      });
      this._cells.classed('cat-highlighted', d => {
        return this.highlightedCategory && d.category === this.highlightedCategory;
      });
    },

    /* ---- Main render ---- */
    render() {
      const container = document.getElementById('periodic-table');
      const containerW = container.clientWidth;

      const { positions, groupLabels } = this.getGroupedPositions(this.elements, this.groupMode);

      // Calculate bounds
      let maxRow = 0, maxCol = 0;
      Object.values(positions).forEach(p => {
        maxRow = Math.max(maxRow, p.row);
        maxCol = Math.max(maxCol, p.col);
      });

      const svgW = maxCol * (this.CELL_W + this.GAP) + this.PADDING_X * 2;
      const svgH = maxRow * (this.CELL_H + this.GAP) + this.PADDING_Y * 2 + 50;

      // Scale to fit container
      const scale = Math.min(1, (containerW - 20) / svgW);
      const finalH = svgH * scale;

      d3.select('#periodic-table').selectAll('*').remove();

      const svg = d3.select('#periodic-table')
        .append('svg')
        .attr('width', '100%')
        .attr('viewBox', `0 0 ${svgW} ${svgH}`)
        .attr('preserveAspectRatio', 'xMidYMin meet')
        .style('max-height', finalH + 'px');

      this._svg = svg;

      // Group labels
      if (this.groupMode !== 'standard') {
        const labelData = Object.entries(groupLabels).map(([key, pos]) => ({
          key,
          ...pos,
          label: this.getGroupLabelForMode(key),
        }));

        svg.selectAll('.group-label')
          .data(labelData)
          .join('text')
          .attr('class', 'group-label')
          .attr('x', d => this.PADDING_X + (d.col - 1) * (this.CELL_W + this.GAP) - 4)
          .attr('y', d => this.PADDING_Y + (d.row - 1) * (this.CELL_H + this.GAP) + this.CELL_H / 2)
          .attr('dy', '0.35em')
          .attr('text-anchor', 'end')
          .text(d => d.label)
          .style('fill', d => this.getGroupLabelColor(d.key));
      }

      // Element cells
      const self = this;
      const cells = svg.selectAll('.element-cell')
        .data(this.elements, d => d.number)
        .join('g')
        .attr('class', 'element-cell')
        .attr('data-number', d => d.number);

      cells.each(function(d) {
        const pos = positions[d.number];
        if (!pos) return;
        const x = self.PADDING_X + (pos.col - 1) * (self.CELL_W + self.GAP);
        const y = self.PADDING_Y + (pos.row - 1) * (self.CELL_H + self.GAP);

        const g = d3.select(this)
          .attr('transform', `translate(${x}, ${y})`)
          .attr('width', self.CELL_W)
          .attr('height', self.CELL_H);

        // Background rect
        const color = self.getElementColor(d, self.groupMode);
        g.append('rect')
          .attr('class', 'cell-bg')
          .attr('width', self.CELL_W)
          .attr('height', self.CELL_H)
          .attr('fill', color);

        // Text elements
        g.append('text')
          .attr('class', 'atomic-number')
          .attr('x', 4).attr('y', 12)
          .attr('fill', color)
          .text(d.number);

        g.append('text')
          .attr('class', 'symbol')
          .attr('x', self.CELL_W / 2)
          .attr('y', self.CELL_H / 2 + 1)
          .attr('text-anchor', 'middle')
          .attr('dominant-baseline', 'middle')
          .attr('fill', '#fff')
          .text(d.symbol);

        g.append('text')
          .attr('class', 'name')
          .attr('x', self.CELL_W / 2)
          .attr('y', self.CELL_H / 2 + 14)
          .attr('text-anchor', 'middle')
          .attr('fill', '#fff')
          .text(d.name);

        g.append('text')
          .attr('class', 'mass')
          .attr('x', self.CELL_W / 2)
          .attr('y', self.CELL_H - 6)
          .attr('text-anchor', 'middle')
          .attr('fill', '#fff')
          .text(d.mass);

        // Interactions
        g.on('mouseenter', function(event) {
            if (self.vizMode !== 'none') return;
            self.selectedElement = d;
            self.updateDetailPanel(event);
            self.particleBurst(event, color);

            d3.select(this)
              .raise()
              .transition().duration(200)
              .attr('transform', `translate(${x - 3}, ${y - 3}) scale(1.12)`);
          })
          .on('mousemove', function(event) {
            self.updateDetailPanel(event);
          })
          .on('mouseleave', function() {
            self.selectedElement = null;
            d3.select(this)
              .transition().duration(200)
              .attr('transform', `translate(${x}, ${y}) scale(1)`);
          });
      });

      this._cells = cells;

      // Period labels (left side)
      for (let r = 1; r <= 7; r++) {
        svg.append('text')
          .attr('class', 'period-label')
          .attr('x', this.PADDING_X - 20)
          .attr('y', this.PADDING_Y + (r - 1) * (this.CELL_H + this.GAP) + this.CELL_H / 2)
          .attr('text-anchor', 'middle')
          .attr('dominant-baseline', 'middle')
          .text(r);
      }

      // Re-apply search filter
      if (this.searchQuery) this.filterElements();
      if (this.highlightedCategory) {
        this._cells.classed('cat-dimmed', d => d.category !== this.highlightedCategory);
        this._cells.classed('cat-highlighted', d => d.category === this.highlightedCategory);
      }

      // Re-apply active overlay
      if (this.vizMode !== 'none') this.applyOverlay();
    },

    /* ---- Transition elements (animated regroup) ---- */
    transitionElements() {
      const { positions, groupLabels } = this.getGroupedPositions(this.elements, this.groupMode);

      // Update group labels
      if (this._svg) {
        if (this.groupMode !== 'standard') {
          const labelData = Object.entries(groupLabels).map(([key, pos]) => ({
            key, ...pos,
            label: this.getGroupLabelForMode(key),
          }));

          const labels = this._svg.selectAll('.group-label').data(labelData, d => d.key);
          labels.join(
            enter => enter.append('text')
              .attr('class', 'group-label')
              .attr('x', d => this.PADDING_X + (d.col - 1) * (this.CELL_W + this.GAP) - 4)
              .attr('y', d => this.PADDING_Y + (d.row - 1) * (this.CELL_H + this.GAP) + this.CELL_H / 2)
              .attr('dy', '0.35em')
              .attr('text-anchor', 'end')
              .text(d => d.label)
              .style('fill', d => this.getGroupLabelColor(d.key))
              .style('opacity', 0)
              .call(e => e.transition().duration(600).style('opacity', 0.35)),
            update => update.transition().duration(600)
              .attr('x', d => this.PADDING_X + (d.col - 1) * (this.CELL_W + this.GAP) - 4)
              .attr('y', d => this.PADDING_Y + (d.row - 1) * (this.CELL_H + this.GAP) + this.CELL_H / 2)
              .text(d => d.label)
              .style('fill', d => this.getGroupLabelColor(d.key)),
            exit => exit.transition().duration(300).style('opacity', 0).remove()
          );
        } else {
          this._svg.selectAll('.group-label').transition().duration(300).style('opacity', 0).remove();
        }
      }

      // Transition cells
      const self = this;
      this._cells.each(function(d) {
        const pos = positions[d.number];
        if (!pos) return;
        const x = self.PADDING_X + (pos.col - 1) * (self.CELL_W + self.GAP);
        const y = self.PADDING_Y + (pos.row - 1) * (self.CELL_H + self.GAP);
        const color = self.getElementColor(d, self.groupMode);

        d3.select(this)
          .transition()
          .duration(800)
          .ease(d3.easeCubicInOut)
          .attr('transform', `translate(${x}, ${y})`);

        // Update cell background color
        d3.select(this).select('.cell-bg')
          .transition()
          .duration(800)
          .attr('fill', color);

        // Update text colors
        d3.select(this).select('.atomic-number')
          .transition()
          .duration(800)
          .attr('fill', color);

        d3.select(this).select('.symbol')
          .transition()
          .duration(800)
          .attr('fill', '#fff');
      });

      // Update SVG viewbox
      let maxRow = 0, maxCol = 0;
      Object.values(positions).forEach(p => {
        maxRow = Math.max(maxRow, p.row);
        maxCol = Math.max(maxCol, p.col);
      });
      const svgW = maxCol * (this.CELL_W + this.GAP) + this.PADDING_X * 2;
      const svgH = maxRow * (this.CELL_H + this.GAP) + this.PADDING_Y * 2 + 50;
      if (this._svg) {
        this._svg.transition().duration(800)
          .attr('viewBox', `0 0 ${svgW} ${svgH}`)
          .style('max-height', (svgH * Math.min(1, (document.getElementById('periodic-table').clientWidth - 20) / svgW)) + 'px');
      }

      // Re-apply overlay after group transition settles
      setTimeout(() => this.applyOverlay(), 850);
    },

    /* ---- Group label text by mode ---- */
    getGroupLabelForMode(key) {
      switch (this.groupMode) {
        case 'category':
          return this.categories[key]?.label || key;
        case 'block':
          return key + '-block';
        case 'phase':
          return key.charAt(0).toUpperCase() + key.slice(1);
        case 'electronegativity': {
          const map = {
            'very-low': '< 1.0', 'low': '1.0 – 1.7',
            'medium': '1.7 – 2.5', 'high': '2.5 – 3.3',
            'very-high': '3.3+', 'unknown': 'Unknown'
          };
          return map[key] || key;
        }
        case 'discovery': {
          const map = {
            'ancient': 'Ancient', '1700s': '1700s', '1800s': '1800s',
            '1900s': '1900–1949', '1950s+': '1950–1999', '2000s+': '2000+'
          };
          return map[key] || key;
        }
        case 'state':
          return key.charAt(0).toUpperCase() + key.slice(1);
        default:
          return key;
      }
    },

    getGroupLabelColor(key) {
      switch (this.groupMode) {
        case 'category':
          return this.categories[key]?.color || '#888';
        case 'block': {
          const c = { s: '#E84855', p: '#5BC0EB', d: '#FFD93D', f: '#FF8FA3' };
          return c[key] || '#888';
        }
        default:
          return '#888';
      }
    },

    /* ---- Detail panel positioning ---- */
    updateDetailPanel(event) {
      const x = event.clientX;
      const y = event.clientY;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = x + 20;
      let top = y - 20;
      if (left + 300 > vw) left = x - 300;
      if (top + 300 > vh) top = y - 300;
      if (top < 10) top = 10;
      this.detailPanelStyle = `left: ${left}px; top: ${top}px;`;
    },

    /* ---- Particle burst on hover ---- */
    particleBurst(event, color) {
      if (window.particleSystem) {
        window.particleSystem.burst(event.clientX, event.clientY, color, 12);
      }
    },
  };
}
