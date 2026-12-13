// Austin Pets live demo: talks to /api/* (Netlify Function mirroring the Django API).
// If the API is unreachable (e.g. opened as a plain static file) it falls back to an
// in-browser store with the same behaviour so the page still works.
(() => {
  const $ = (sel) => document.querySelector(sel);
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const params = new URLSearchParams(location.search);
  const API = (params.get('api') || '/api').replace(/\/$/, '');
  let offline = false;
  let pets = [];
  let chart;

  // ---------- offline fallback (same rules as the serverless API) ----------
  const SEED = [
    ['Rex', 'Beagle', 3, false, 1200], ['Milo', 'Labrador', 5, true, 1500], ['Luna', 'Poodle', 2, false, 1000],
    ['Bella', 'German Shepherd', 4, false, 1650], ['Charlie', 'Labrador', 1, false, 1350], ['Daisy', 'Beagle', 6, true, 1100],
    ['Max', 'Boxer', 3, false, 1400], ['Coco', 'Poodle', 7, true, 1250],
  ];
  const seed = () => SEED.map(([name, breed, age, adopted, b], i) => ({
    id: i + 1, name, breed, age, adopted, monthly_rent_budget: b,
    created_at: new Date(Date.now() - (SEED.length - i) * 3600e3).toISOString(),
  }));
  const local = {
    read() { try { return JSON.parse(localStorage.getItem('austin-pets')) || seed(); } catch { return seed(); } },
    write(list) { localStorage.setItem('austin-pets', JSON.stringify(list)); },
  };
  function localRequest(method, path, body) {
    let list = local.read();
    const m = path.match(/^\/pets\/(\d+)\/$/);
    if (path === '/pets/' && method === 'GET') return [200, [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))];
    if (path === '/pets/' && method === 'POST') {
      if (!body.name || !String(body.name).trim()) return [400, { name: ['This field is required.'] }];
      const pet = { id: list.reduce((x, p) => Math.max(x, p.id), 0) + 1, name: String(body.name).trim(), breed: body.breed || '', age: +body.age || 0,
        adopted: !!body.adopted, monthly_rent_budget: +body.monthly_rent_budget || 0, created_at: new Date().toISOString() };
      list.push(pet); local.write(list); return [201, pet];
    }
    if (m) {
      const idx = list.findIndex((p) => p.id === +m[1]);
      if (idx < 0) return [404, { detail: 'No Pet matches the given query.' }];
      if (method === 'GET') return [200, list[idx]];
      if (method === 'DELETE') { list.splice(idx, 1); local.write(list); return [204, null]; }
      if (method === 'PATCH' || method === 'PUT') { list[idx] = { ...list[idx], ...body }; local.write(list); return [200, list[idx]]; }
    }
    if (path === '/stats/breeds/') return [200, breedStats(list)];
    if (path === '/reset' && method === 'POST') { list = seed(); local.write(list); return [200, { reset: true, count: list.length }]; }
    if (path.startsWith('/weather/')) return [503, { detail: 'OPENWEATHER_API_KEY not configured' }];
    return [404, { detail: 'Not found.' }];
  }

  async function request(method, path, body) {
    if (!offline) {
      try {
        const res = await fetch(API + path, {
          method,
          headers: body ? { 'content-type': 'application/json' } : {},
          body: body ? JSON.stringify(body) : undefined,
        });
        const type = res.headers.get('content-type') || '';
        if (res.status === 204) return { status: 204, data: null };
        if (type.includes('application/json')) return { status: res.status, data: await res.json() };
        throw new Error('non-JSON response');
      } catch (e) {
        offline = true;
        const banner = $('#mode-banner');
        banner.hidden = false;
        banner.textContent = 'The live API is not reachable from this page, so it is running on an in-browser copy of the data. Deployed on Netlify, the same page talks to the serverless API.';
      }
    }
    const [status, data] = localRequest(method, path, body);
    return { status, data };
  }

  function breedStats(list) {
    const groups = new Map();
    for (const p of list) {
      const k = p.breed || 'Unknown';
      const g = groups.get(k) || { total: 0, count: 0 };
      g.total += p.monthly_rent_budget; g.count += 1; groups.set(k, g);
    }
    const rows = [...groups].map(([breed, g]) => ({ breed, avg_budget: Math.trunc(g.total / g.count), count: g.count }))
      .sort((a, b) => b.avg_budget - a.avg_budget);
    return { labels: rows.map((r) => r.breed), data: rows.map((r) => r.avg_budget), rows };
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- rendering ----------
  function renderTiles() {
    const adopted = pets.filter((p) => p.adopted).length;
    const avg = pets.length ? pets.reduce((s, p) => s + p.monthly_rent_budget, 0) / pets.length : 0;
    $('#t-total').textContent = pets.length;
    $('#t-adopted').textContent = `${adopted} / ${pets.length}`;
    $('#t-budget').textContent = usd.format(avg);
    $('#t-breeds').textContent = new Set(pets.map((p) => p.breed || 'Unknown')).size;
    $('#breed-list').innerHTML = [...new Set(pets.map((p) => p.breed).filter(Boolean))].map((b) => `<option value="${esc(b)}">`).join('');
  }

  function renderTable() {
    const q = $('#filter').value.trim().toLowerCase();
    const rows = pets.filter((p) => !q || p.name.toLowerCase().includes(q) || (p.breed || '').toLowerCase().includes(q));
    $('#pet-rows').innerHTML = rows.length ? rows.map((p) => `
      <tr>
        <td class="muted">#${p.id}</td>
        <td><strong>${esc(p.name)}</strong></td>
        <td>${esc(p.breed || '—')}</td>
        <td class="num">${p.age}</td>
        <td class="num">${usd.format(p.monthly_rent_budget)}</td>
        <td>${p.adopted ? '<span class="badge adopted">✓ Adopted</span>' : '<span class="badge">Available</span>'}</td>
        <td class="muted small">${new Date(p.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td>
        <td><div class="actions">
          <button class="btn small" data-toggle="${p.id}" data-adopted="${p.adopted}">${p.adopted ? 'Mark available' : 'Mark adopted'}</button>
          <button class="btn small danger" data-delete="${p.id}" aria-label="Delete ${esc(p.name)}">Delete</button>
        </div></td>
      </tr>`).join('') : `<tr><td colspan="8" class="muted">${pets.length ? 'No pets match the filter.' : 'No pets yet. Add one above.'}</td></tr>`;
  }

  async function renderChart() {
    const { data: stats } = await request('GET', '/stats/breeds/');
    $('#breed-rows').innerHTML = stats.rows.map((r) => `<tr><td>${esc(r.breed)}</td><td class="num">${r.count}</td><td class="num">${usd.format(r.avg_budget)}</td></tr>`).join('');
    if (!window.Chart) return;
    const css = getComputedStyle(document.documentElement);
    const color = (v) => css.getPropertyValue(v).trim();
    const cfg = {
      type: 'bar',
      data: { labels: stats.labels, datasets: [{ label: 'Avg rent budget (USD)', data: stats.data, backgroundColor: color('--series-1'), borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: 'bottom', maxBarThickness: 42 }] },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 300 },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => ` ${usd.format(ctx.parsed.y)} average · ${stats.rows[ctx.dataIndex].count} pet(s)` } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: color('--text-2') }, border: { color: color('--border') } },
          y: { beginAtZero: true, grid: { color: color('--grid') }, border: { display: false }, ticks: { color: color('--text-2'), callback: (v) => usd.format(v) } },
        },
      },
    };
    if (chart) { chart.data = cfg.data; chart.update(); } else { chart = new Chart($('#rentChart'), cfg); }
  }

  async function refresh() {
    const { data } = await request('GET', '/pets/');
    pets = Array.isArray(data) ? data : [];
    renderTiles();
    renderTable();
    await renderChart();
  }

  // ---------- events ----------
  $('#pet-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = {
      name: f.name.value, breed: f.breed.value, age: Number(f.age.value || 0),
      monthly_rent_budget: Number(f.monthly_rent_budget.value || 0), adopted: f.adopted.checked,
    };
    const btn = f.querySelector('button'); btn.disabled = true;
    const { status, data } = await request('POST', '/pets/', body);
    btn.disabled = false;
    if (status === 201) {
      $('#form-errors').textContent = '';
      f.reset(); f.age.value = 1; f.monthly_rent_budget.value = 1200;
      await refresh();
    } else {
      $('#form-errors').textContent = Object.entries(data || {}).map(([k, v]) => `${k}: ${[].concat(v).join(' ')}`).join(' · ') || `Request failed (${status})`;
    }
  });

  $('#pet-rows').addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    t.disabled = true;
    if (t.dataset.delete) await request('DELETE', `/pets/${t.dataset.delete}/`);
    if (t.dataset.toggle) await request('PATCH', `/pets/${t.dataset.toggle}/`, { adopted: t.dataset.adopted !== 'true' });
    await refresh();
  });

  $('#filter').addEventListener('input', renderTable);

  $('#reset').addEventListener('click', async () => {
    if (!confirm('Restore the sample pets? Everything added in the demo will be removed.')) return;
    await request('POST', '/reset');
    await refresh();
  });

  document.querySelectorAll('.ep').forEach((b) => b.addEventListener('click', async () => {
    const path = b.dataset.path.replace(/^\/api/, '');
    const body = b.dataset.body ? JSON.parse(b.dataset.body) : undefined;
    $('#api-out').textContent = `${b.dataset.method} ${b.dataset.path} …`;
    const { status, data } = await request(b.dataset.method, path, body);
    $('#api-out').textContent = `${b.dataset.method} ${b.dataset.path}\nHTTP ${status}\n\n${JSON.stringify(data, null, 2)}`;
    if (b.dataset.method !== 'GET' && status < 300) refresh();
  }));

  refresh();
})();
