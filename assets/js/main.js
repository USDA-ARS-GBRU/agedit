document.documentElement.classList.add('js');

/* ---------- mobile menu ---------- */
const toggle = document.querySelector('.nav-toggle');
const links = document.getElementById('nav-links');
const setMenu = open => {
  links.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
};
toggle.addEventListener('click', () => setMenu(!links.classList.contains('open')));
links.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); toggle.focus(); }
});

/* ---------- hero double helix ---------- */
(() => {
  const svg = document.getElementById('helix');
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    svg.appendChild(el);
    return el;
  };

  const rungs = 30, top = 20, step = 15.5, cx = 220, amp = 105;
  const guide = i => i >= 8 && i <= 19;   // schematic, not to scale
  const pam = i => i >= 20 && i <= 22;
  const cut = 17;

  const strands = [
    make('path', { fill: 'none', stroke: '#f8f4ea', 'stroke-width': 2.5, opacity: .35 }),
    make('path', { fill: 'none', stroke: '#9fd9a6', 'stroke-width': 2.5, opacity: .45 }),
  ];
  const parts = [];
  for (let i = 0; i < rungs; i++) {
    parts.push({
      line: make('line', { 'stroke-width': guide(i) || pam(i) ? 5 : 3, 'stroke-linecap': 'round' }),
      a: make('circle', {}),
      b: make('circle', {}),
    });
  }
  const cutLine = make('line', { stroke: '#e8694a', 'stroke-width': 4, 'stroke-dasharray': '10 7', 'stroke-linecap': 'round' });
  const y = top + (cut - .5) * step;
  cutLine.setAttribute('x1', cx - amp - 45);
  cutLine.setAttribute('x2', cx + amp + 45);
  cutLine.setAttribute('y1', y);
  cutLine.setAttribute('y2', y);

  const draw = phase => {
    strands.forEach((path, n) => {
      const points = parts.map((_, i) => `${cx + (n ? -amp : amp) * Math.sin(i * .36 + phase)},${top + i * step}`);
      path.setAttribute('d', 'M' + points.join('L'));
    });
    parts.forEach((p, i) => {
      const t = i * .36 + phase;
      const s = Math.sin(t), depth = Math.cos(t);
      const x1 = cx + amp * s, x2 = cx - amp * s, yy = top + i * step;
      const color = guide(i) ? '#f4bb2a' : pam(i) ? '#9fd9a6' : '#4f8a6c';
      p.line.setAttribute('x1', x1); p.line.setAttribute('x2', x2);
      p.line.setAttribute('y1', yy); p.line.setAttribute('y2', yy);
      p.line.setAttribute('stroke', color);
      p.line.setAttribute('opacity', guide(i) || pam(i) ? 1 : .55);
      [[p.a, x1, depth, guide(i) ? '#f4bb2a' : '#f8f4ea'], [p.b, x2, -depth, '#9fd9a6']].forEach(([c, x, d, fill]) => {
        c.setAttribute('cx', x);
        c.setAttribute('cy', yy);
        c.setAttribute('r', 5.5 + 2.5 * d);
        c.setAttribute('fill', fill);
        c.setAttribute('opacity', .7 + .3 * d);
      });
    });
  };

  draw(.6);

  // Motion can be paused (WCAG 2.2.2) and starts paused if the visitor prefers reduced motion.
  const button = document.getElementById('helix-toggle');
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = true, request = null, last = null, phase = .6;
  const frame = now => {
    if (last !== null) phase += (now - last) * .00035;
    last = now;
    draw(phase);
    request = requestAnimationFrame(frame);
  };
  const update = () => {
    button.textContent = playing ? 'Pause animation' : 'Play animation';
    if (playing && visible) {
      if (request === null) request = requestAnimationFrame(frame);
    } else if (request !== null) {
      cancelAnimationFrame(request);
      request = last = null;
    }
  };
  button.hidden = false;
  button.addEventListener('click', () => { playing = !playing; update(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(svg);
  update();
})();

/* ---------- target-site explorer ---------- */
(() => {
  // Each string is one aligned column per character; "-" is a gap. The last three are the PAM.
  // The guide is shown in the same sense as the DNA strand it matches (U in place of T).
  const CASES = {
    on: {
      guide: 'GACUGGAUCCAGUACGAUCA',
      site:  'GACTGGATCCAGTACGATCATGG',
      title: 'On-target: the site you meant to edit',
      text: 'The guide matches the site at every position, next to a PAM the nuclease recognizes. How often this site is actually edited still varies from guide to guide. That is what on-target models predict.',
    },
    mm: {
      guide: 'GACUGGAUCCAGUACGAUCA',
      site:  'GAATGGAGCCAGTACGATCAAGG',
      title: 'Off-target with mismatches',
      text: 'Elsewhere in the genome, a site differs from the guide at a few positions (here, two) and may still be cut. How much a mismatch matters depends on where it falls and what it is.',
    },
    dna: {
      guide: 'GACUGGAUC-CAGUACGAUCA',
      site:  'GACTGGATCACAGTACGATCATGG',
      title: 'Off-target with a DNA bulge',
      text: 'The DNA site carries an extra base with no partner in the guide, so it loops out. Models that only count mismatches can miss sites like this.',
    },
    rna: {
      guide: 'GACUGGAUCCAGUACGAUCA',
      site:  'GACTGGATCCA-TACGATCATGG',
      title: 'Off-target with an RNA bulge',
      text: 'The guide carries a base with no partner in the DNA, so the RNA loops out. Bulge-aware off-target models are built to score these cases.',
    },
  };

  const box = document.getElementById('alignment');
  const panel = document.getElementById('panel');
  const cell = (box, cls, text, col, row, span = 1) => {
    const el = document.createElement('div');
    el.className = cls;
    el.textContent = text;
    el.style.gridArea = `${row} / ${col} / auto / span ${span}`;
    box.appendChild(el);
  };

  const differences = (guide, site) => {
    const found = [...guide].flatMap((g, i) => {
      const d = site[i];
      if (g === '-') return [`extra DNA base ${d} at column ${i + 1}`];
      if (d === '-') return [`extra RNA base ${g} at column ${i + 1}`];
      return g.replace('U', 'T') === d ? [] : [`mismatch at column ${i + 1}, ${g} against ${d}`];
    });
    return found.length ? `Differences: ${found.join('; ')}.` : 'Every position matches.';
  };

  const drawAlignment = (box, key) => {
    const { guide, site, title, text } = CASES[key];
    const n = guide.length;
    box.textContent = '';
    box.style.setProperty('--cols', site.length);
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', `${title}. Guide RNA ${guide}. DNA site ${site.slice(0, n)}, PAM ${site.slice(n)}. ${differences(guide, site)}`);
    cell(box, 'label', 'Guide RNA', 1, 1);
    cell(box, 'label', 'DNA site', 1, 3);
    [...site].forEach((d, i) => {
      const col = i + 2;
      if (i >= n) { cell(box, 'base pam', d, col, 3); return; }
      const g = guide[i];
      const gap = g === '-' || d === '-';
      const match = !gap && g.replace('U', 'T') === d;
      cell(box, `base ${g === '-' ? 'bulge' : d === '-' ? 'bulge' : 'guide'}`, g, col, 1);
      cell(box, 'pair', match ? '|' : '', col, 2);
      cell(box, `base ${gap ? 'bulge' : match ? '' : 'diff'}`, d, col, 3);
    });
    // The roughly 10 bases next to the PAM form the seed region.
    cell(box, 'region', 'PAM-distal', 2, 4, n - 10);
    cell(box, 'region', 'Seed region (approx.)', n - 8, 4, 10);
    cell(box, 'region', 'PAM', n + 2, 4, 3);
  };

  const render = key => {
    drawAlignment(box, key);
    document.getElementById('case-title').textContent = CASES[key].title;
    document.getElementById('case-text').textContent = CASES[key].text;
  };

  // Paper has no tabs, so build a copy of every case that only the print stylesheet shows.
  const printed = document.createElement('div');
  printed.className = 'print-cases';
  Object.entries(CASES).forEach(([key, { title, text }]) => {
    const item = document.createElement('div');
    const heading = document.createElement('h3');
    const alignment = document.createElement('div');
    const description = document.createElement('p');
    heading.textContent = title;
    alignment.className = 'alignment';
    description.textContent = text;
    drawAlignment(alignment, key);
    item.append(heading, alignment, description);
    printed.appendChild(item);
  });
  panel.after(printed);

  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const select = tab => {
    tabs.forEach(t => {
      t.setAttribute('aria-selected', t === tab);
      t.tabIndex = t === tab ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tab.id);
    render(tab.dataset.case);
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', e => {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!move) return;
      const next = tabs[(i + move + tabs.length) % tabs.length];
      next.focus();
      select(next);
    });
  });
  render('on');
})();

/* ---------- join email ---------- */
(() => {
  const area = document.getElementById('area');
  const mail = document.getElementById('mail');
  const update = () => {
    const label = area.options[area.selectedIndex].text;
    const subject = `Joining AgEdit: ${label}`;
    const body = `Hello,\n\nI'm interested in joining AgEdit.\n\nArea: ${label}\nSpecies:\nCells or tissues we can edit:\nLab and institution:\n`;
    mail.href = `mailto:Adam.Rivers@usda.gov?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };
  area.addEventListener('change', update);
  update();
})();

/* ---------- printing: expand the FAQ, then put it back ---------- */
let openedForPrint = [];
addEventListener('beforeprint', () => {
  openedForPrint = [...document.querySelectorAll('details:not([open])')];
  openedForPrint.forEach(d => { d.open = true; });
});
addEventListener('afterprint', () => openedForPrint.forEach(d => { d.open = false; }));
