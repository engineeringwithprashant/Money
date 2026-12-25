const KEY = 'moneyTracker.expenses';
const $ = id => document.getElementById(id);

let expenses = load();
let view = 'day';
let current = new Date();
let showEntries = false;

// Older saved entries used "note" and "category", so turn them into "name"
function normalize(e) {
  return { id: e.id, amount: e.amount, name: e.name || e.note || e.category, date: e.date };
}

function isValid(e) {
  return e && typeof e.id === 'string' && typeof e.amount === 'number' && e.amount > 0 &&
    typeof (e.name || e.note || e.category) === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date);
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(data) ? data.filter(isValid).map(normalize) : [];
  } catch {
    return [];
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(expenses));
  } catch {
    alert('Could not save. Browser storage is full or blocked.');
  }
}

// Local date as YYYY-MM-DD (toISOString would use UTC and can give the wrong day)
function toDateString(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const money = n => 'Rs ' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const shortDate = s => new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// textContent keeps typed text from ever running as HTML
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function periodKey() {
  const full = toDateString(current);
  return view === 'day' ? full : view === 'month' ? full.slice(0, 7) : full.slice(0, 4);
}

function periodLabel() {
  if (view === 'year') return String(current.getFullYear());
  if (view === 'month') return current.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  if (periodKey() === toDateString(new Date())) return 'Today';
  return current.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Same name in different capitals ("Momo", "momo") counts as one
function groupByName(items) {
  const groups = new Map();
  items.forEach(e => {
    const key = e.name.toLowerCase();
    const group = groups.get(key) || { name: e.name, amount: 0 };
    group.amount += e.amount;
    groups.set(key, group);
  });
  return [...groups.values()].sort((a, b) => b.amount - a.amount);
}

function entryRow(e) {
  const row = el('li');
  const info = el('div', 'info');
  info.append(el('span', 'title', e.name));
  if (view !== 'day') info.append(el('span', 'muted', shortDate(e.date)));
  const remove = el('button', 'remove', '×');
  remove.type = 'button';
  remove.setAttribute('aria-label', 'Delete ' + e.name);
  remove.onclick = () => {
    if (!confirm(`Delete "${e.name}"?`)) return;
    expenses = expenses.filter(x => x.id !== e.id);
    save();
    render();
  };
  row.append(info, el('span', 'value', money(e.amount)), remove);
  return row;
}

function groupRow(group, total) {
  const row = el('li');
  const info = el('div', 'info');
  const bar = el('div', 'bar');
  const fill = el('div');
  fill.style.width = (group.amount / total * 100) + '%';
  bar.append(fill);
  const top = el('div', 'top');
  top.append(el('span', 'title', group.name), el('span', 'value', money(group.amount)));
  info.append(top, bar);
  row.append(info);
  return row;
}

function render() {
  const shown = expenses
    .filter(e => e.date.startsWith(periodKey()))
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = shown.reduce((sum, e) => sum + e.amount, 0);
  const summary = view !== 'day';

  $('periodLabel').textContent = periodLabel();
  $('total').textContent = money(total);
  $('count').textContent = shown.length === 1 ? '1 expense' : `${shown.length} expenses`;

  $('breakdown').replaceChildren(...groupByName(shown).map(g => groupRow(g, total)));
  $('list').replaceChildren(...shown.map(entryRow));
  $('toggle').textContent = showEntries ? 'Hide entries' : 'Show all entries';

  $('breakdownSection').hidden = !summary || !shown.length;
  $('listSection').hidden = !shown.length || (summary && !showEntries);
  $('empty').hidden = shown.length > 0;
}

// Quick buttons made from the names you have typed before
function renderChips() {
  const names = [...new Map(expenses.slice().reverse().map(e => [e.name.toLowerCase(), e.name])).values()];
  $('chips').replaceChildren(...names.slice(0, 6).map(name => {
    const chip = el('button', '', name);
    chip.type = 'button';
    chip.onclick = () => $('name').value = name;
    return chip;
  }));
}

$('add').onclick = () => {
  $('form').reset();
  $('date').value = toDateString(view === 'day' ? current : new Date());
  renderChips();
  $('sheet').showModal();
  $('amount').focus();
};
$('close').onclick = () => $('sheet').close();

$('form').onsubmit = event => {
  event.preventDefault();
  const amount = Number($('amount').value);
  const name = $('name').value.trim();
  if (!(amount > 0) || !name) return;
  expenses.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    amount,
    name,
    date: $('date').value
  });
  save();
  current = new Date($('date').value + 'T00:00');
  $('sheet').close();
  render();
};

document.querySelectorAll('[data-view]').forEach(button => {
  button.onclick = () => {
    view = button.dataset.view;
    showEntries = false;
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b === button));
    render();
  };
});

function move(step) {
  const y = current.getFullYear(), m = current.getMonth(), d = current.getDate();
  if (view === 'day') current = new Date(y, m, d + step);
  else if (view === 'month') current = new Date(y, m + step, 1);
  else current = new Date(y + step, 0, 1);
  render();
}
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);
$('toggle').onclick = () => {
  showEntries = !showEntries;
  render();
};

$('export').onclick = () => {
  const link = el('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(expenses)], { type: 'application/json' }));
  link.download = `money-backup-${toDateString(new Date())}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

$('importBtn').onclick = () => $('importFile').click();

$('importFile').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data) || !data.every(isValid)) throw new Error('bad file');
    if (confirm('Replace your current data with this backup?')) {
      expenses = data.map(normalize);
      save();
      render();
    }
  } catch {
    alert('That is not a valid backup file.');
  }
  event.target.value = '';
};

render();