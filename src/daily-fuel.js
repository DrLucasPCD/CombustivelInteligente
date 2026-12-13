import { dailyFuels, readDrivingCost, summarizeDriving } from './daily-fuel-model.js';
import { validDate } from './fuel-log-model.js';

const key = 'combustivel-inteligente-percursos-v1';
const $ = id => document.getElementById(id);
const form = $('daily-fuel-form');
const price = $('daily-price'), efficiency = $('daily-efficiency'), date = $('daily-date'), distance = $('daily-distance');
const monthInput = $('daily-month'), error = $('daily-error'), status = $('daily-status');
const brl = (value, perKm = false) => new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: perKm ? 3 : 2, maximumFractionDigits: perKm ? 6 : 2
}).format(value);
const perLiter = value => new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL', maximumFractionDigits: 3}).format(value);
const number = (value, digits = 2) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits }).format(value);
const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const today = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(value => String(value).padStart(2, '0')).join('-');
};
const choice = () => form.elements['daily-fuel-type'].value;
const inputValues = () => ({ price: price.value, efficiency: efficiency.value, distance: distance.value });
const blank = () => ({ selected: 'common', profiles: {}, entries: [] });
let state = blank(), month = today().slice(0, 7), editing = null;

function message(node, text = '') { node.textContent = text; node.hidden = !text; }
function radio(key) { form.elements['daily-fuel-type'].value = key; }
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null') ?? blank();
    if (!Object.hasOwn(dailyFuels, data.selected) || !data.profiles || typeof data.profiles !== 'object' ||
        !Array.isArray(data.entries) || !data.entries.every(item => item && typeof item.id === 'string' &&
          Object.hasOwn(dailyFuels, item.fuel) && validDate(item.date) && !readDrivingCost(item).field)) throw Error();
    state = data;
    return true;
  } catch {
    message(error, 'Não consegui ler os dados deste navegador. Os registros não foram alterados.');
    return false;
  }
}
function save(next) {
  try { localStorage.setItem(key, JSON.stringify(next)); }
  catch { message(error, 'Não consegui salvar neste navegador. O histórico anterior não foi alterado.'); return false; }
  state = next;
  return true;
}
function element(tag, content, style) {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (style) node.className = style;
  return node;
}
function button(label, accessible, callback, extra = '') {
  const node = element('button', label, 'button-text ' + extra);
  node.type = 'button';
  node.setAttribute('aria-label', accessible);
  node.addEventListener('click', callback);
  return node;
}
function loadProfile(fuel) {
  const profile = state.profiles[fuel];
  price.value = profile?.price ?? '';
  efficiency.value = profile?.efficiency ?? '';
}
function updateLabels() {
  for (const fuel of Object.keys(dailyFuels)) {
    const { price: knownPrice } = readDrivingCost({ price: state.profiles[fuel]?.price, efficiency: 1, distance: 1 });
    $('daily-price-' + fuel).textContent = knownPrice ? perLiter(knownPrice) + '/L' : 'Sem preço salvo';
  }
}
function preview() {
  const result = readDrivingCost(inputValues());
  const rate = readDrivingCost({ ...inputValues(), distance: 1 });
  $('daily-cost').textContent = result.field ? '—' : brl(result.cents / 100);
  $('daily-rate').textContent = rate.field ? 'Preço por litro ÷ consumo = custo por km.'
    : perLiter(rate.price) + '/L ÷ ' + number(rate.efficiency) + ' km/L = ' + brl(rate.perKm, true) + '/km';
  $('daily-formula').textContent = result.field ? 'Custo por km × quilômetros rodados = gasto do dia.'
    : 'Em ' + number(result.distance) + ' km: ' + brl(result.cents / 100) + '. Só o total é arredondado para centavos.';
}
function reset(nextDate = today()) {
  editing = null;
  radio(state.selected);
  loadProfile(state.selected);
  date.value = nextDate;
  distance.value = '';
  $('daily-cancel').hidden = true;
  $('daily-save').textContent = 'Salvar percurso';
  preview();
}
function render() {
  updateLabels();
  const months = [...new Set([today().slice(0,7), month, ...state.entries.map(x => x.date.slice(0,7))])].sort().reverse();
  monthInput.replaceChildren(...months.map(value => {
    const option = element('option', monthLabel.format(new Date(value + '-01')));
    option.value = value;
    return option;
  }));
  monthInput.value = month;
  const result = summarizeDriving(state.entries, month);
  $('daily-month-km').textContent = number(result.hundredthsKm / 100) + ' km';
  $('daily-month-cost').textContent = brl(result.cents / 100);
  const history = $('daily-history');
  history.replaceChildren(...result.days.map(day => {
    const label = day.date.split('-').reverse().join('/');
    const card = element('article', '', 'service-record fuel-day');
    const heading = element('div', '', 'service-record-top');
    heading.append(element('h3', label), element('strong', number(day.hundredthsKm / 100) + ' km · ' + brl(day.cents / 100), 'service-record-cost'));
    const list = element('ol');
    for (const [index, entry] of day.entries.entries()) {
      const item = element('li');
      const details = dailyFuels[entry.fuel] + ' · ' + number(entry.distance) + ' km · ' + brl(entry.cents / 100);
      const labelForAction = ' percurso ' + (index + 1) + ' de ' + label + ': ' + details;
      const actions = element('div', '', 'fuel-entry-actions');
      actions.append(button('Editar', 'Editar' + labelForAction, () => {
        editing = entry.id;
        radio(entry.fuel);
        price.value = String(entry.price).replace('.', ',');
        efficiency.value = String(entry.efficiency).replace('.', ',');
        distance.value = String(entry.distance).replace('.', ',');
        date.value = entry.date;
        $('daily-cancel').hidden = false;
        $('daily-save').textContent = 'Salvar alteração';
        message(error);
        message(status);
        preview();
        date.focus();
      }), button('Excluir', 'Excluir' + labelForAction, () => {
        if (!confirm('Excluir este percurso de ' + label + '?') || !load()) return;
        if (!save({ ...state, entries: state.entries.filter(item => item.id !== entry.id) })) return;
        if (editing === entry.id) reset();
        render();
        monthInput.focus();
        message(error);
        message(status, 'Percurso excluído.');
      }, 'danger-text'));
      item.append(element('span', details), actions);
      list.append(item);
    }
    card.append(heading, list);
    return card;
  }));
  if (!result.days.length) history.append(element('p', 'Nenhum percurso salvo neste mês.', 'history-empty'));
}
function updateProfile() {
  if (editing || !load()) return;
  const fuel = choice();
  const p = price.value;
  const e = efficiency.value;
  const priceValid = !readDrivingCost({ price: p, efficiency: 1, distance: 1 }).field;
  const efficiencyValid = !readDrivingCost({ price: 1, efficiency: e, distance: 1 }).field;
  const existing = state.profiles[fuel];
  if (save({ ...state, selected: fuel, profiles: { ...state.profiles, [fuel]: {
    price: priceValid || !p ? p : existing?.price ?? '', efficiency: efficiencyValid || !e ? e : existing?.efficiency ?? ''
  } } })) updateLabels();
}
form.addEventListener('input', preview);
form.addEventListener('change', event => {
  if (event.target.name === 'daily-fuel-type') {
    loadProfile(choice());
    preview();
  }
  if (event.target.name === 'daily-fuel-type' || event.target === price || event.target === efficiency) updateProfile();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  message(error);
  message(status);
  const result = readDrivingCost(inputValues());
  if (result.field) {
    message(error, result.message);
    ({ price, efficiency, distance })[result.field].focus();
    return;
  }
  if (!validDate(date.value)) { message(error, 'Informe uma data válida.'); date.focus(); return; }
  if (!load()) return;
  if (editing && !state.entries.some(item => item.id === editing)) {
    reset();
    render();
    message(error, 'Este percurso já foi excluído. Preencha os dados para salvar um novo percurso.');
    return;
  }
  const fuel = choice(), values = inputValues();
  const entry = { id: editing ?? (globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random()),
    date: date.value, fuel, price: result.price, efficiency: result.efficiency, distance: result.distance };
  const entries = editing ? state.entries.map(item => item.id === editing ? entry : item) : [...state.entries, entry];
  const preferences = editing ? {} : { selected: fuel, profiles: { ...state.profiles, [fuel]: { price: values.price, efficiency: values.efficiency } } };
  if (!save({ ...state, ...preferences, entries })) return;
  month = entry.date.slice(0, 7);
  reset(entry.date);
  render();
  message(status, 'Percurso salvo: ' + number(entry.distance) + ' km · ' + brl(result.cents / 100) + ' estimados.');
});
$('daily-cancel').addEventListener('click', () => { reset(); message(error); message(status, 'Edição cancelada.'); date.focus(); });
monthInput.addEventListener('change', () => { month = monthInput.value; render(); });
window.addEventListener('storage', event => { if ((event.key === key || event.key === null) && load()) render(); });
load();
reset();
render();
