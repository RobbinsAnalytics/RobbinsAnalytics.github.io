// Full topology stays visible. Selection exposes the original text without panning.
for (const diagram of document.querySelectorAll('.map-view svg.landscape-map')) {
  diagram.querySelectorAll('[data-route-color]').forEach(e => e.style.setProperty('--edge-color', e.dataset.routeColor));
  diagram.querySelectorAll('[data-role-color]').forEach(e => e.style.setProperty('--badge-color', e.dataset.roleColor));
  diagram.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const panel = diagram.closest('.view-panel');
  const variant = diagram.classList.contains('wide') ? 'wide' : diagram.classList.contains('compact') ? 'compact' : 'single';
  const id = `${panel.id}-${variant}-detail`;
  const reader = document.createElement('div');
  const landscape = diagram.classList.contains('landscape-map');
  reader.className = 'whole-map' + (landscape ? ' landscape-reader' : '');
  reader.dataset.variant = variant;
  const bounds = diagram.getAttribute('viewBox').split(/\s+/).map(Number);
  reader.style.setProperty('--map-ratio', String(bounds[2] / bounds[3]));
  reader.innerHTML = `<div class="whole-map-bar"><strong>Complete map</strong><span>Every connection in view</span></div>
    <div class="whole-map-body"><div class="whole-map-canvas"></div>
    <aside class="map-inspector" aria-label="Map details">
      <label for="${id}-select">Read a card or connection</label>
      <select id="${id}-select"><option value="">Choose a detail…</option></select>
      <div class="map-inspector-copy" aria-live="polite"><strong class="map-detail-title">See the system. Read the detail.</strong><div class="map-detail-copy"><p>Select a card or a numbered connection to read its full description here. The complete map stays in view.</p></div></div>
    </aside></div>`;
  diagram.before(reader);
  reader.querySelector('.whole-map-canvas').append(diagram);
  const select = reader.querySelector('select');
  const title = reader.querySelector('.map-detail-title');
  const copy = reader.querySelector('.map-detail-copy');
  const inspector = reader.querySelector('.map-inspector');
  const entries = new Map();
  let selected;
  const text = element => [...element.childNodes].map(n => n.textContent.trim()).filter(Boolean).join(' ');
  function show(key) {
    selected?.classList.remove('map-selected');
    selected = null;
    const item = entries.get(key);
    if (landscape) {
      diagram.classList.toggle('has-selection', !!item);
      diagram.querySelectorAll('[data-edge-number]').forEach(edge => {
        const active = key.startsWith('connection-') ? edge.dataset.edgeNumber === key.slice(11) : item && (edge.dataset.from === item.element.dataset.node || edge.dataset.to === item.element.dataset.node);
        edge.classList.toggle('map-edge-active', !!active);
      });
    }
    if (!item) {
      title.textContent = 'See the system. Read the detail.';
      copy.replaceChildren(Object.assign(document.createElement('p'), {textContent: 'Select a card or a numbered connection to read its full description here. The complete map stays in view.'}));
      inspector.style.removeProperty('--detail-color');
      return;
    }
    select.value = key;
    selected = item.element;
    selected.classList.add('map-selected');
    title.textContent = item.title;
    copy.replaceChildren(...item.lines.filter(Boolean).map(line => Object.assign(document.createElement('p'), {textContent: line})));
    inspector.style.setProperty('--detail-color', item.color);
  }
  function add(group, key, item) {
    entries.set(key, item);
    group.append(Object.assign(document.createElement('option'), {value: key, textContent: item.label || item.title}));
  }
  const cards = Object.assign(document.createElement('optgroup'), {label: 'Cards and capabilities'});
  const nodes = [...diagram.querySelectorAll('g.node, g.output, g.request-card')];
  nodes.forEach((node, index) => {
    const lines = node.hasAttribute('data-details') ? JSON.parse(node.getAttribute('data-details')) : [...node.querySelectorAll('text')].map(text).filter(Boolean);
    if (!lines.length) return;
    const rect = node.querySelector('rect');
    const color = rect ? getComputedStyle(rect).stroke : '#214c39';
    const key = `card-${index}`;
    add(cards, key, {element: node, title: lines[0], lines: lines.slice(1), color});
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-label', `Read ${lines[0]}`);
    node.addEventListener('click', () => show(key));
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(key); }
    });
  });
  select.append(cards);
  const connections = Object.assign(document.createElement('optgroup'), {label: 'Connections'});
  const badges = [...diagram.querySelectorAll('[data-connector]')].sort((a,b) => a.dataset.connector.localeCompare(b.dataset.connector, undefined, {numeric:true}));
  badges.forEach(badge => {
    const number = badge.dataset.connector;
    const entry = panel.querySelector(`[data-connector-key="${number}"]`);
    if (!entry) return;
    const detail = entry.querySelector('div');
    const heading = detail.querySelector('strong')?.textContent.trim() || '';
    const route = detail.querySelector('.route')?.textContent.trim() || '';
    const extra = [...detail.querySelectorAll('p')].map(p => p.textContent.trim());
    const key = `connection-${number}`;
    add(connections, key, {element: badge, title: `Connection ${number}`, label: `${number} · ${route || heading}`, lines: [heading, route, ...extra], color: badge.dataset.roleColor});
    badge.addEventListener('click', () => show(key));
    badge.addEventListener('focus', () => show(key));
  });
  select.append(connections);
  select.addEventListener('change', () => show(select.value));
  // Existing tooltip keyboard support calls this hook. Selection never changes viewBox.
  diagram.revealConnector = badge => show(`connection-${badge.dataset.connector}`);
  diagram.setAttribute('role', 'group');
}

function sizeWholeMaps() {
  for (const level of document.querySelectorAll('[data-level]')) {
    const tabHeight = level.querySelector('.view-tabs')?.getBoundingClientRect().height || 56;
    level.style.setProperty('--map-stage-height', `${Math.max(200, window.innerHeight - tabHeight - 205)}px`);
  }
}
window.addEventListener('resize', sizeWholeMaps);
new ResizeObserver(sizeWholeMaps).observe(document.querySelector('.view-tabs'));
sizeWholeMaps();
