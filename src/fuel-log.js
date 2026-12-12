import { parsePaidCents, summarize, validDate } from './fuel-log-model.js';

const $ = id => document.getElementById(id);
const storageKey = 'combustivel-inteligente-abastecimentos-v1';
const money = cents => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const today = () => {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};
const form = $('fuel-log-form'), dateInput = $('fuel-log-date'), amount = $('fuel-log-amount');
const monthSelect = $('fuel-log-month'), cancel = $('fuel-log-cancel'), save = $('fuel-log-save');
const status = $('fuel-log-status'), error = $('fuel-log-error');
let editing = null;
let month = today().slice(0, 7);
let entries = [];
let storageReady = true;
function showError(message = '') { error.textContent = message; error.hidden = !message; }
function announce(message) { status.textContent = message; status.hidden = !message; }
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(data) || !data.every(item => item && typeof item.id === 'string' && validDate(item.date)
      && Number.isSafeInteger(item.cents) && item.cents > 0 && item.cents <= 99999999)) throw new Error();
    storageReady = true;
    return data;
  } catch {
    storageReady = false;
    showError('Não foi possível ler o histórico salvo. Os dados não foram alterados.');
    return entries;
  }
}
function write(next) {
  try { localStorage.setItem(storageKey, JSON.stringify(next)); }
  catch { showError('Não foi possível salvar neste navegador. Seu histórico anterior não foi alterado.'); return false; }
  entries = next;
  return true;
}
function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}
function action(text, label, onClick, extra = '') {
  const button = el('button', text, 'button-text ' + extra);
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onClick);
  return button;
}
function resetForm() {
  editing = null;
  dateInput.value = today();
  amount.value = '';
  cancel.hidden = true;
  save.textContent = 'Salvar abastecimento';
  showError();
}
function render() {
  const months = [...new Set([today().slice(0, 7), month, ...entries.map(entry => entry.date.slice(0, 7))])].sort().reverse();
  monthSelect.replaceChildren(...months.map(key => {
    const option = el('option', monthLabel.format(new Date(key + '-01')));
    option.value = key;
    return option;
  }));
  monthSelect.value = month;
  const result = summarize(entries, month);
  $('fuel-log-total').textContent = money(result.monthCents);
  $('fuel-log-all').textContent = money(result.allCents);
  $('fuel-log-days').replaceChildren(...result.days.map(day => {
    const dateLabel = day.date.split('-').reverse().join('/');
    const card = el('article', '', 'service-record fuel-day');
    const header = el('div', '', 'service-record-top');
    header.append(el('h3', dateLabel), el('strong', 'Total do dia: ' + money(day.cents), 'service-record-cost'));
    const list = el('ol');
    day.entries.forEach((entry, index) => {
      const item = el('li');
      const label = 'abastecimento ' + (index + 1) + ' de ' + dateLabel + ', ' + money(entry.cents);
      const buttons = el('div', '', 'fuel-entry-actions');
      buttons.append(action('Editar', 'Editar ' + label, () => {
        editing = entry.id;
        dateInput.value = entry.date;
        amount.value = (entry.cents / 100).toFixed(2).replace('.', ',');
        cancel.hidden = false;
        save.textContent = 'Salvar alteração';
        announce('');
        showError();
        dateInput.focus();
      }), action('Excluir', 'Excluir ' + label, () => {
        if (!window.confirm('Excluir este abastecimento de ' + money(entry.cents) + '?')) return;
        const latest = load();
        if (!storageReady || !write(latest.filter(item => item.id !== entry.id))) return;
        if (editing === entry.id) resetForm();
        render();
        monthSelect.focus();
        announce('Abastecimento excluído.');
      }, 'danger-text'));
      item.append(el('span', money(entry.cents)), buttons);
      list.append(item);
    });
    card.append(header, list);
    return card;
  }));
  if (!result.days.length) $('fuel-log-days').append(el('p', 'Nenhum abastecimento registrado neste mês.', 'history-empty'));
}

form.addEventListener('submit', event => {
  event.preventDefault();
  announce('');
  if (!validDate(dateInput.value)) { showError('Informe uma data válida.'); dateInput.focus(); return; }
  const cents = parsePaidCents(amount.value);
  if (!cents) { showError('Informe um valor pago maior que zero, como 75,90.'); amount.focus(); return; }
  const latest = load();
  if (!storageReady) return;
  if (editing && !latest.some(item => item.id === editing)) {
    resetForm();
    render();
    showError('Este registro já foi excluído. Informe os dados para adicionar outro.');
    return;
  }
  const entry = { id: editing ?? (globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random()), date: dateInput.value, cents };
  const next = editing ? latest.map(item => item.id === editing ? entry : item) : [...latest, entry];
  if (!write(next)) return;
  month = entry.date.slice(0, 7);
  resetForm();
  render();
  announce('Abastecimento salvo.');
});
cancel.addEventListener('click', () => { resetForm(); dateInput.focus(); announce('Edição cancelada.'); });
monthSelect.addEventListener('change', () => { month = monthSelect.value; render(); });
window.addEventListener('storage', event => { if (event.key === storageKey || event.key === null) { entries = load(); render(); } });
resetForm();
entries = load();
render();
