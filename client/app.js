const API_BASE = 'http://localhost:5001/api';

const CATEGORIES = {
  income: ['Salary', 'Freelance', 'Investment', 'Gift', 'Other Income'],
  expense: ['Food', 'Rent', 'Transport', 'Utilities', 'Shopping', 'Health', 'Entertainment', 'Other Expense'],
};

const el = (id) => document.getElementById(id);
let transactions = [];
let activeFilter = 'all';
let currentType = 'income';
let categoryChart;

// ===== helpers =====
function fmtMoney(n) {
  return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtDate(d) {
  return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error('Can\u2019t reach the server. Is the backend running at ' + API_BASE + '?');
  }
  let data = {};
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// ===== load =====
async function loadAll() {
  el('loadingPanel').style.display = 'flex';
  el('errorPanel').style.display = 'none';
  el('dashboardBody').style.display = 'none';
  try {
    const [txData, summary] = await Promise.all([
      api('/transactions'),
      api('/transactions/summary'),
    ]);
    transactions = txData.transactions;
    renderSummary(summary);
    renderChart(summary.byCategory);
    renderHistory();
    el('loadingPanel').style.display = 'none';
    el('dashboardBody').style.display = 'block';
  } catch (err) {
    el('loadingPanel').style.display = 'none';
    el('errorText').textContent = err.message;
    el('errorPanel').style.display = 'flex';
  }
}
el('retryBtn').addEventListener('click', loadAll);

function renderSummary(summary) {
  el('balanceValue').textContent = fmtMoney(summary.balance);
  el('balanceSub').textContent = `${summary.count} transaction${summary.count !== 1 ? 's' : ''} total`;
  el('incomeValue').textContent = fmtMoney(summary.totalIncome);
  el('expenseValue').textContent = fmtMoney(summary.totalExpense);
}

function renderChart(byCategory) {
  const labels = Object.keys(byCategory);
  const data = Object.values(byCategory);
  const wrap = el('chartWrap');
  const empty = el('chartEmpty');

  // If Chart.js fails to load (for example, CDN blocked), keep the app usable.
  if (typeof Chart === 'undefined') {
    wrap.style.display = 'none';
    empty.style.display = 'flex';
    empty.querySelector('span').textContent = 'Chart unavailable: Chart.js failed to load.';
    el('categorySub').textContent = 'Unavailable';
    return;
  }

  if (labels.length === 0) {
    wrap.style.display = 'none';
    empty.style.display = 'flex';
    el('categorySub').textContent = 'No data';
    return;
  }
  wrap.style.display = 'block';
  empty.style.display = 'none';
  el('categorySub').textContent = `${labels.length} categories`;

  const palette = ['#2be07a', '#ff6a6a', '#ffb84d', '#5c9cff', '#c77dff', '#4dd6c8', '#ff8ac1', '#a8e063'];

  if (categoryChart) categoryChart.destroy();
  categoryChart = new Chart(el('categoryChart'), {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: palette, borderWidth: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { color: '#8b9c93', font: { size: 11 }, padding: 12, usePointStyle: true, pointStyle: 'circle' } },
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${fmtMoney(ctx.parsed)}` } }
      }
    }
  });
}

function renderHistory() {
  const list = el('historyList');
  const filtered = activeFilter === 'all' ? transactions : transactions.filter(t => t.type === activeFilter);
  list.innerHTML = '';

  if (filtered.length === 0) {
    list.style.display = 'none';
    el('historyEmpty').style.display = 'flex';
    return;
  }
  list.style.display = 'flex';
  el('historyEmpty').style.display = 'none';

  filtered.forEach(t => {
    const row = document.createElement('div');
    row.className = 'history-row';
    row.innerHTML = `
      <div class="hist-icon ${t.type}">${t.type === 'income' ? '↑' : '↓'}</div>
      <div class="hist-main">
        <div class="hist-cat">${escapeHtml(t.category)}</div>
        ${t.description ? `<div class="hist-desc">${escapeHtml(t.description)}</div>` : ''}
      </div>
      <div class="hist-right">
        <div class="hist-amount ${t.type}">${t.type === 'income' ? '+' : '-'}${fmtMoney(t.amount)}</div>
        <div class="hist-date">${fmtDate(t.date)}</div>
      </div>
      <button class="hist-delete" title="Delete">✕</button>
    `;
    row.querySelector('.hist-delete').addEventListener('click', () => deleteTransaction(t._id));
    list.appendChild(row);
  });
}

document.querySelectorAll('.filter-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    activeFilter = tab.dataset.filter;
    renderHistory();
  });
});

async function deleteTransaction(id) {
  if (!confirm('Delete this transaction?')) return;
  try {
    await api(`/transactions/${id}`, { method: 'DELETE' });
    showToast('Transaction deleted', 'success');
    loadAll();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ===== modal =====
const overlay = el('modalOverlay');

function populateCategories() {
  const select = el('categoryInput');
  select.innerHTML = CATEGORIES[currentType].map(c => `<option value="${c}">${c}</option>`).join('');
}

function openModal() {
  el('txForm').reset();
  currentType = 'income';
  document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === 'income'));
  populateCategories();
  el('dateInput').value = new Date().toISOString().slice(0, 10);
  el('formError').classList.remove('show');
  overlay.classList.add('open');
}
function closeModal() { overlay.classList.remove('open'); }

el('addBtn').addEventListener('click', openModal);
el('modalClose').addEventListener('click', closeModal);
el('cancelBtn').addEventListener('click', closeModal);
overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal(); });

document.querySelectorAll('.type-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentType = btn.dataset.type;
    document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b === btn));
    populateCategories();
  });
});

el('txForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = el('saveBtn');
  const errorEl = el('formError');
  errorEl.classList.remove('show');

  const amount = parseFloat(el('amountInput').value);
  const category = el('categoryInput').value;
  const date = el('dateInput').value;
  const description = el('descriptionInput').value.trim();

  if (!amount || amount <= 0) {
    errorEl.textContent = 'Enter an amount greater than 0.';
    errorEl.classList.add('show');
    return;
  }

  btn.classList.add('loading'); btn.disabled = true;
  try {
    await api('/transactions', { method: 'POST', body: { type: currentType, amount, category, date, description } });
    showToast('Transaction added', 'success');
    closeModal();
    loadAll();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.add('show');
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
});

// ===== toast =====
let toastTimer;
function showToast(message, type = '') {
  const toast = el('toast');
  toast.textContent = message;
  toast.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    document.head.appendChild(s);
  });
}

async function ensureChartAvailable() {
  if (typeof Chart !== 'undefined') return true;

  const fallbacks = [
    'https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js',
    'https://unpkg.com/chart.js@4.4.3/dist/chart.umd.min.js',
  ];

  for (const src of fallbacks) {
    try {
      await loadScript(src);
      if (typeof Chart !== 'undefined') return true;
    } catch (e) {
      // Try next CDN fallback.
    }
  }
  return false;
}

// ===== boot =====
(async function boot() {
  await ensureChartAvailable();
  loadAll();
})();
