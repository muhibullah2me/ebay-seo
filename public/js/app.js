/* ── eBay Scout — Frontend App ── */

const API = '';  // same-origin; change to http://localhost:3000 for local dev
let charts = {};
let trendingData = [];
let keywordsData = [];
let oppsData = [];

// ── Navigation ──────────────────────────────────────────────────────────────
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    const tab = item.dataset.tab;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    item.classList.add('active');
    document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
    document.getElementById('tab-' + tab).classList.add('active');
    if (tab === 'charts' && trendingData.length) renderCharts();
    closeSidebar();
  });
});

// Sidebar toggle (mobile)
const sidebar = document.getElementById('sidebar');
document.getElementById('menuToggle').addEventListener('click', () => sidebar.classList.toggle('open'));
function closeSidebar() { sidebar.classList.remove('open'); }

// Category filter & refresh
document.getElementById('categoryFilter').addEventListener('change', loadAll);
document.getElementById('globalRefresh').addEventListener('click', loadAll);

// ── Toast ────────────────────────────────────────────────────────────────────
function toast(msg, dur = 2800) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), dur);
}

// ── API helpers ──────────────────────────────────────────────────────────────
async function apiFetch(endpoint) {
  const cat = document.getElementById('categoryFilter').value;
  const url = API + endpoint + (cat ? (endpoint.includes('?') ? '&' : '?') + 'category=' + cat : '');
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

// ── Health check ─────────────────────────────────────────────────────────────
async function checkHealth() {
  const dot  = document.querySelector('.dot');
  const text = document.getElementById('apiStatusText');
  try {
    const d = await fetch(API + '/api/health').then(r => r.json());
    if (d.status === 'ok') {
      dot.className  = 'dot dot-ok';
      text.textContent = 'API connected';
    }
  } catch {
    dot.className  = 'dot dot-error';
    text.textContent = 'API offline';
  }
}

// ── Competition helpers ───────────────────────────────────────────────────────
function compBadge(level) {
  const cls = { Low: 'badge-low', Medium: 'badge-med', High: 'badge-high' }[level] || 'badge-blue';
  return `<span class="badge ${cls}">${level}</span>`;
}
function scoreBar(pct, color) {
  return `<div class="score-bar"><div class="score-fill" style="width:${pct}%;background:${color};"></div></div>`;
}
function compColor(level) {
  return { Low: '#16a34a', Medium: '#d97706', High: '#dc2626' }[level] || '#9ca3af';
}
function demandPct(total) { return Math.min(100, Math.round((total / 5000) * 100)); }
function compPct(level) { return { Low: 20, Medium: 55, High: 90 }[level] || 50; }
function oppStars(score) {
  if (score >= 80) return '★★★';
  if (score >= 50) return '★★';
  return '★';
}
function numFmt(n) { return n >= 1000 ? (n / 1000).toFixed(1) + 'K' : n; }

// ── Load all data ─────────────────────────────────────────────────────────────
async function loadAll() {
  toast('Refreshing data…');
  setMetricsSkeleton();
  await checkHealth();
  await Promise.all([loadTrending(), loadKeywords(), loadOpportunities()]);
  toast('Data updated ✓');
}

// ── Metrics skeleton ──────────────────────────────────────────────────────────
function setMetricsSkeleton() {
  document.getElementById('dashMetrics').innerHTML = `
    <div class="metric-card skeleton"></div>
    <div class="metric-card skeleton"></div>
    <div class="metric-card skeleton"></div>
    <div class="metric-card skeleton"></div>`;
}

// ── Trending ─────────────────────────────────────────────────────────────────
async function loadTrending() {
  document.getElementById('trendingContent').innerHTML = '<div class="loading-placeholder"><i class="fa-solid fa-circle-notch fa-spin"></i> Fetching from eBay…</div>';
  document.getElementById('dashTrendList').innerHTML   = '<div class="loading-placeholder"><i class="fa-solid fa-circle-notch fa-spin"></i> Loading…</div>';
  try {
    const data = await apiFetch('/api/trending');
    if (!data.success) throw new Error(data.error);
    trendingData = data.products;
    renderTrending();
    renderDashMetrics();
  } catch(e) {
    const msg = `<div class="error-box"><i class="fa-solid fa-circle-exclamation"></i> ${e.message}. Make sure the server is running.</div>`;
    document.getElementById('trendingContent').innerHTML = msg;
    document.getElementById('dashTrendList').innerHTML   = msg;
  }
}

function renderTrending() {
  const sorted = [...trendingData].sort((a, b) => b.total - a.total);
  const rows = sorted.map((p, i) => {
    const level = p.total < 500 ? 'Low' : p.total < 3000 ? 'Medium' : 'High';
    const dp = demandPct(p.total);
    return `<div class="product-row">
      <div class="row-rank">${i + 1}</div>
      <div class="row-info">
        <div class="row-name">${cap(p.keyword)}</div>
        <div class="row-meta">${numFmt(p.total)} listings · avg $${p.avgPrice}</div>
      </div>
      <div class="row-right">
        ${scoreBar(dp, '#0064D2')}
        ${compBadge(level)}
      </div>
    </div>`;
  }).join('');
  document.getElementById('trendingContent').innerHTML = rows || '<div class="empty-state">No data</div>';
  // Dashboard quick view (top 5)
  document.getElementById('dashTrendList').innerHTML = sorted.slice(0, 5).map((p, i) => {
    const level = p.total < 500 ? 'Low' : p.total < 3000 ? 'Medium' : 'High';
    return `<div class="product-row">
      <div class="row-rank">${i + 1}</div>
      <div class="row-info">
        <div class="row-name">${cap(p.keyword)}</div>
        <div class="row-meta">${numFmt(p.total)} listings · $${p.avgPrice}</div>
      </div>
      <div class="row-right">${compBadge(level)}</div>
    </div>`;
  }).join('');
}

function renderDashMetrics() {
  if (!trendingData.length) return;
  const sorted = [...trendingData].sort((a, b) => b.total - a.total);
  const top = sorted[0];
  const totalAvg = Math.round(trendingData.reduce((s, p) => s + p.total, 0) / trendingData.length);
  const priceAvg = (trendingData.reduce((s, p) => s + parseFloat(p.avgPrice), 0) / trendingData.length).toFixed(2);
  const lowComp  = trendingData.filter(p => p.total < 500).length;

  document.getElementById('dashMetrics').innerHTML = `
    <div class="metric-card">
      <div class="metric-icon">🔥</div>
      <div class="metric-label">Top trending</div>
      <div class="metric-value" style="font-size:18px">${cap(top.keyword)}</div>
      <div class="metric-sub metric-up">${numFmt(top.total)} listings</div>
    </div>
    <div class="metric-card">
      <div class="metric-icon">👥</div>
      <div class="metric-label">Avg listings</div>
      <div class="metric-value">${numFmt(totalAvg)}</div>
      <div class="metric-sub">per keyword</div>
    </div>
    <div class="metric-card">
      <div class="metric-icon">💰</div>
      <div class="metric-label">Avg price</div>
      <div class="metric-value">$${priceAvg}</div>
      <div class="metric-sub">across trending</div>
    </div>
    <div class="metric-card">
      <div class="metric-icon">🏆</div>
      <div class="metric-label">Opportunities</div>
      <div class="metric-value metric-up">${lowComp}</div>
      <div class="metric-sub">low competition niches</div>
    </div>`;
}

// ── Keywords ──────────────────────────────────────────────────────────────────
async function loadKeywords() {
  document.getElementById('keywordsContent').innerHTML = '<div class="loading-placeholder"><i class="fa-solid fa-circle-notch fa-spin"></i> Loading keywords…</div>';
  try {
    const data = await apiFetch('/api/keywords');
    if (!data.success) throw new Error(data.error);
    keywordsData = data.keywords;
    renderKeywords();
  } catch(e) {
    document.getElementById('keywordsContent').innerHTML = `<div class="error-box">${e.message}</div>`;
  }
}

function renderKeywords() {
  const grid = keywordsData.map(k => `
    <div class="kw-card">
      <div class="kw-name">${cap(k.keyword)}</div>
      <div class="kw-vol">${numFmt(k.volume)} listings</div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        ${scoreBar(k.competitionPct, compColor(k.level))}
        ${compBadge(k.level)}
      </div>
    </div>`).join('');
  document.getElementById('keywordsContent').innerHTML = `<div class="kw-grid">${grid}</div>`;
}

// ── Opportunities ─────────────────────────────────────────────────────────────
async function loadOpportunities() {
  document.getElementById('oppsContent').innerHTML = '<div class="loading-placeholder"><i class="fa-solid fa-circle-notch fa-spin"></i> Analyzing market…</div>';
  document.getElementById('dashOppList').innerHTML  = '<div class="loading-placeholder"><i class="fa-solid fa-circle-notch fa-spin"></i> Loading…</div>';
  try {
    const data = await apiFetch('/api/opportunities');
    if (!data.success) throw new Error(data.error);
    oppsData = data.opportunities;
    renderOpps();
  } catch(e) {
    document.getElementById('oppsContent').innerHTML = `<div class="error-box">${e.message}</div>`;
    document.getElementById('dashOppList').innerHTML  = `<div class="error-box">${e.message}</div>`;
  }
}

function renderOpps() {
  const rows = oppsData.map(o => `
    <tr>
      <td><strong>${cap(o.keyword)}</strong></td>
      <td>${numFmt(o.total)}</td>
      <td>$${o.avgPrice}</td>
      <td>${compBadge(o.compLevel)}</td>
      <td>
        <div class="opp-score">
          <span class="stars">${oppStars(o.opportunityScore)}</span>
          <span style="font-size:12px;color:${compColor(o.compLevel === 'Low' ? 'Low' : 'Medium')};font-weight:600">
            ${o.opportunityScore}%
          </span>
        </div>
      </td>
    </tr>`).join('');

  document.getElementById('oppsContent').innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Niche / keyword</th><th>Listings</th><th>Avg price</th>
          <th>Competition</th><th>Opportunity score</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;

  // Dashboard quick view
  document.getElementById('dashOppList').innerHTML = oppsData.slice(0, 5).map(o => `
    <div class="product-row">
      <div class="row-info">
        <div class="row-name">${cap(o.keyword)}</div>
        <div class="row-meta">${numFmt(o.total)} listings · $${o.avgPrice}</div>
      </div>
      <div class="row-right">
        <span class="stars" style="font-size:13px;">${oppStars(o.opportunityScore)}</span>
        ${compBadge(o.compLevel)}
      </div>
    </div>`).join('');
}

// ── Product search ────────────────────────────────────────────────────────────
document.getElementById('searchBtn').addEventListener('click', doSearch);
document.getElementById('searchInput').addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

async function doSearch() {
  const q = document.getElementById('searchInput').value.trim();
  if (!q) return;
  const cat = document.getElementById('categoryFilter').value;
  document.getElementById('searchResult').innerHTML = '<div class="loading-placeholder"><i class="fa-solid fa-circle-notch fa-spin"></i> Searching eBay…</div>';
  try {
    let url = `/api/search?q=${encodeURIComponent(q)}&limit=15`;
    if (cat) url += '&category=' + cat;
    const data = await fetch(API + url).then(r => r.json());
    if (!data.success) throw new Error(data.error);
    const level = data.total < 500 ? 'Low' : data.total < 3000 ? 'Medium' : 'High';
    const summary = `
      <div class="result-summary">
        <div class="result-metric"><div class="label">Total listings</div><div class="value">${numFmt(data.total)}</div></div>
        <div class="result-metric"><div class="label">Competition</div><div class="value">${compBadge(level)}</div></div>
        <div class="result-metric"><div class="label">Avg price</div><div class="value">$${data.avgPrice}</div></div>
        <div class="result-metric"><div class="label">Price range</div><div class="value" style="font-size:14px">$${data.minPrice}–$${data.maxPrice}</div></div>
      </div>`;
    const items = (data.items || []).slice(0, 12).map(it => {
      const price = it.price ? '$' + parseFloat(it.price.value).toFixed(2) : 'N/A';
      const cond  = it.condition || '';
      const img   = it.image?.imageUrl || '';
      return `<div class="item-row">
        ${img
          ? `<img class="item-img" src="${img}" alt="" loading="lazy" />`
          : `<div class="item-img-placeholder"><i class="fa-regular fa-image"></i></div>`}
        <div class="item-info">
          <div class="item-title">${it.title}</div>
          <div style="margin-top:4px;">
            <span class="item-price">${price}</span>
            ${cond ? `<span class="item-cond">${cond}</span>` : ''}
          </div>
        </div>
        ${it.itemWebUrl ? `<a class="item-link" href="${it.itemWebUrl}" target="_blank" rel="noopener">View <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:10px"></i></a>` : ''}
      </div>`;
    }).join('');

    document.getElementById('searchResult').innerHTML = summary + `<div style="margin-top:4px;font-size:13px;font-weight:600;color:var(--gray-600);margin-bottom:8px;">Top listings</div>` + items;
  } catch(e) {
    document.getElementById('searchResult').innerHTML = `<div class="error-box"><i class="fa-solid fa-circle-exclamation"></i> ${e.message}</div>`;
  }
}

// ── Charts ────────────────────────────────────────────────────────────────────
function renderCharts() {
  if (!trendingData.length && !keywordsData.length) return;

  // Competition vs demand
  const labels   = trendingData.map(p => cap(p.keyword));
  const listings = trendingData.map(p => p.total);
  const demand   = trendingData.map(p => demandPct(p.total));

  if (charts.comp) charts.comp.destroy();
  charts.comp = new Chart(document.getElementById('compChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Listings', data: listings, backgroundColor: '#0064D2', yAxisID: 'y' },
        { label: 'Demand score', data: demand, backgroundColor: '#f59e0b', type: 'line', yAxisID: 'y2', tension: .35, pointRadius: 4, borderColor: '#f59e0b', borderWidth: 2 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top', labels: { font: { size: 12 } } } },
      scales: {
        x: { ticks: { font: { size: 11 }, maxRotation: 35, autoSkip: false } },
        y: { title: { display: true, text: 'Listings', font: { size: 11 } } },
        y2: { position: 'right', min: 0, max: 100, title: { display: true, text: 'Demand %', font: { size: 11 } }, grid: { drawOnChartArea: false } }
      }
    }
  });

  // Price distribution
  const prices = trendingData.map(p => parseFloat(p.avgPrice));
  const ranges = ['$0–25', '$25–50', '$50–100', '$100–200', '$200+'];
  const counts = [0, 0, 0, 0, 0];
  prices.forEach(p => {
    if (p < 25) counts[0]++;
    else if (p < 50) counts[1]++;
    else if (p < 100) counts[2]++;
    else if (p < 200) counts[3]++;
    else counts[4]++;
  });

  if (charts.price) charts.price.destroy();
  charts.price = new Chart(document.getElementById('priceChart'), {
    type: 'bar',
    data: { labels: ranges, datasets: [{ label: 'Products', data: counts, backgroundColor: ['#0064D2','#1d8cf8','#16a34a','#d97706','#dc2626'] }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { ticks: { stepSize: 1 } } }
    }
  });

  // Keyword volume
  if (keywordsData.length) {
    const kwLabels = keywordsData.map(k => cap(k.keyword));
    const kwVols   = keywordsData.map(k => k.volume);
    const kwColors = keywordsData.map(k => compColor(k.level));

    if (charts.kw) charts.kw.destroy();
    charts.kw = new Chart(document.getElementById('kwChart'), {
      type: 'bar',
      data: { labels: kwLabels, datasets: [{ label: 'Volume', data: kwVols, backgroundColor: kwColors }] },
      options: {
        indexAxis: 'y',
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { ticks: { font: { size: 11 } } }, y: { ticks: { font: { size: 12 } } } }
      }
    });
  }
}

// ── Util ──────────────────────────────────────────────────────────────────────
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

// ── Init ─────────────────────────────────────────────────────────────────────
loadAll();
