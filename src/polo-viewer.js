const $ = id => document.getElementById(id);
const MODEL_URL = new URL('../assets/models/polo-gti-2023.glb', import.meta.url).href;
const LIBRARY_URL = new URL('../assets/vendor/model-viewer-4.4.0.min.js', import.meta.url).href;
const VIEWS = { 'three-quarter': '35deg 75deg 90%', front: '0deg 82deg 90%', side: '90deg 78deg 100%', rear: '180deg 80deg 100%' };
const PAINTS = {
  white: { name: 'Branco', rgba: [0.84, 0.87, 0.90, 1], metallic: 0.15, roughness: 0.23 },
  silver: { name: 'Prata', rgba: [0.38, 0.43, 0.49, 1], metallic: 0.75, roughness: 0.24 },
  black: { name: 'Preto', rgba: [0.018, 0.023, 0.03, 1], metallic: 0.45, roughness: 0.2 },
  red: { name: 'Vermelho', rgba: [0.52, 0.018, 0.027, 1], metallic: 0.3, roughness: 0.22 },
  blue: { name: 'Azul', rgba: [0.025, 0.12, 0.36, 1], metallic: 0.5, roughness: 0.24 }
};
let viewer;
let loading = false;
let paintMaterial;
let ready = false;
let autoRotate = false;
let selectedView = 'three-quarter';
let selectedPaint = 'white';
let loadAttempts = 0;
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const controlButtons = () => document.querySelectorAll('[data-polo-view], [data-polo-color], .polo-camera-tools button, #polo-auto-rotate');

function status(message, error = false) {
  $('polo-status').textContent = message;
  $('polo-status').classList.toggle('is-error', error);
  $('polo-status').setAttribute('role', error ? 'alert' : 'status');
}
function setView(name) {
  if (!ready || !Object.hasOwn(VIEWS, name)) return;
  selectedView = name;
  viewer.cameraTarget = 'auto auto auto';
  viewer.cameraOrbit = VIEWS[name];
  viewer.fieldOfView = '30deg';
  if (motionPreference.matches) viewer.jumpCameraToGoal();
  document.querySelectorAll('[data-polo-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.poloView === name)));
}
function setPaint(name) {
  if (!ready || !paintMaterial || !Object.hasOwn(PAINTS, name)) return;
  const paint = PAINTS[name];
  paintMaterial.pbrMetallicRoughness.setBaseColorFactor(paint.rgba);
  paintMaterial.pbrMetallicRoughness.setMetallicFactor(paint.metallic);
  paintMaterial.pbrMetallicRoughness.setRoughnessFactor(paint.roughness);
  selectedPaint = name;
  $('polo-color-name').textContent = paint.name;
  document.querySelectorAll('[data-polo-color]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.poloColor === name)));
}
function setRotation(enabled) {
  autoRotate = enabled && ready;
  if (viewer) viewer.autoRotate = autoRotate;
  $('polo-auto-rotate').setAttribute('aria-pressed', String(autoRotate));
  $('polo-auto-rotate').innerHTML = `<span aria-hidden="true">${autoRotate ? 'Ⅱ' : '↻'}</span> ${autoRotate ? 'Pausar rotação' : 'Girar automaticamente'}`;
}
function fail() {
  if ($('polo-stage').classList.contains('is-expanded')) expand(false);
  delete $('polo-stage').dataset.ready;
  loading = false; ready = false; paintMaterial = null;
  viewer?.remove(); viewer = null;
  controlButtons().forEach(button => { button.disabled = true; });
  $('polo-model-mount').hidden = true;
  $('polo-loading').hidden = true;
  $('polo-poster').hidden = false;
  $('load-polo').disabled = false;
  $('load-polo').textContent = 'Tentar abrir novamente ↗';
  status('Não foi possível abrir o 3D. Confira sua conexão e se o navegador permite gráficos 3D (WebGL). Você pode tentar novamente; a calculadora e as revisões continuam funcionando.', true);
}
async function loadModel() {
  if (loading || ready) return;
  loading = true;
  const attempt = loadAttempts++;
  $('load-polo').disabled = true;
  $('polo-loading').hidden = false;
  $('polo-progress').value = 0;
  $('polo-loading-text').textContent = 'Preparando o visualizador…';
  status('Carregando o Polo. O primeiro acesso baixa o modelo de 13,7 MB.');
  try {
    // A unique retry URL avoids a browser's cached failed module/model promise.
    if (!customElements.get('model-viewer')) await import(attempt ? `${LIBRARY_URL}?retry=${attempt}` : LIBRARY_URL);
    if (!customElements.get('model-viewer')) throw new Error('Visualizador indisponível');
    customElements.get('model-viewer').modelCacheSize = 1;
    viewer = document.createElement('model-viewer');
    viewer.id = 'polo-model';
    viewer.tabIndex = 0;
    viewer.setAttribute('alt', 'Modelo 3D do Volkswagen Polo GTI 2023. Arraste para girar; use a pinça, o zoom ou as setas do teclado para explorar.');
    viewer.setAttribute('camera-controls', '');
    viewer.setAttribute('touch-action', 'pan-y');
    viewer.setAttribute('disable-pan', '');
    viewer.setAttribute('camera-orbit', VIEWS['three-quarter']);
    viewer.setAttribute('min-camera-orbit', 'auto 10deg 45%');
    viewer.setAttribute('max-camera-orbit', 'auto 90deg 180%');
    viewer.setAttribute('field-of-view', '30deg');
    viewer.setAttribute('min-field-of-view', '15deg');
    viewer.setAttribute('max-field-of-view', '45deg');
    viewer.setAttribute('environment-image', 'neutral');
    viewer.setAttribute('shadow-intensity', '1.2');
    viewer.setAttribute('shadow-softness', '0.9');
    viewer.setAttribute('exposure', '1.1');
    viewer.setAttribute('interaction-prompt', 'none');
    viewer.setAttribute('loading', 'eager');
    viewer.setAttribute('reveal', 'auto');
    viewer.setAttribute('rotation-per-second', '16deg');
    viewer.setAttribute('auto-rotate-delay', '1600');
    viewer.addEventListener('error', fail);
    viewer.addEventListener('progress', event => {
      const progress = Math.min(100, Math.round(event.detail.totalProgress * 100));
      $('polo-progress').value = progress;
      $('polo-loading-text').textContent = progress < 95 ? `Carregando o Polo… ${progress}%` : 'Preparando materiais e iluminação…';
    });
    viewer.addEventListener('load', async () => {
      ready = true; loading = false;
      paintMaterial = viewer.model.materials.find(material => material.name === '2023_Volkswagen_Polo_GTI_Carpaint_Simple_Onyx21');
      $('polo-poster').hidden = true;
      $('polo-loading').hidden = true;
      controlButtons().forEach(button => { button.disabled = false; });
      if (!paintMaterial) document.querySelectorAll('[data-polo-color]').forEach(button => { button.disabled = true; });
      setPaint(selectedPaint); setView(selectedView); setRotation(false);
      $('polo-stage').dataset.ready = 'true';
      status('Polo pronto. Arraste para girar e use a pinça ou os botões para aproximar.');
      try {
        if (await caches.match(MODEL_URL)) status('Polo pronto e disponível offline neste navegador. Arraste para girar e aproxime para ver os detalhes.');
      } catch { /* Offline storage is optional. */ }
    }, { once: true });
    $('polo-model-mount').replaceChildren(viewer);
    $('polo-model-mount').hidden = false;
    viewer.src = attempt ? `${MODEL_URL}?retry=${attempt}` : MODEL_URL;
  } catch { fail(); }
}

$('load-polo').addEventListener('click', loadModel);
document.querySelectorAll('[data-polo-view]').forEach(button => button.addEventListener('click', () => { setRotation(false); setView(button.dataset.poloView); }));
document.querySelectorAll('[data-polo-color]').forEach(button => button.addEventListener('click', () => setPaint(button.dataset.poloColor)));
$('polo-zoom-in').addEventListener('click', () => { if (ready) viewer.zoom(1); });
$('polo-zoom-out').addEventListener('click', () => { if (ready) viewer.zoom(-1); });
$('polo-reset').addEventListener('click', () => { if (ready) { setRotation(false); setView('three-quarter'); } });
$('polo-auto-rotate').addEventListener('click', () => setRotation(!autoRotate));
motionPreference.addEventListener('change', event => { if (event.matches) setRotation(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) setRotation(false); });

let focusBeforeExpanded;
function expand(enabled) {
  $('polo-stage').classList.toggle('is-expanded', enabled);
  document.body.classList.toggle('polo-expanded', enabled);
  $('polo-fullscreen').setAttribute('aria-pressed', String(enabled));
  $('polo-fullscreen').setAttribute('aria-label', enabled ? 'Fechar visualizador ampliado' : 'Ampliar visualizador do Polo');
  if (enabled) {
    focusBeforeExpanded = document.activeElement;
    $('polo-stage').setAttribute('role', 'dialog'); $('polo-stage').setAttribute('aria-modal', 'true');
    $('polo-stage').setAttribute('aria-label', 'Visualizador ampliado do Polo. Pressione Escape para fechar.');
    $('polo-fullscreen').focus();
  } else {
    $('polo-stage').removeAttribute('role'); $('polo-stage').removeAttribute('aria-modal'); $('polo-stage').removeAttribute('aria-label');
    focusBeforeExpanded?.focus();
  }
}
$('polo-fullscreen').addEventListener('click', () => expand(!$('polo-stage').classList.contains('is-expanded')));
document.addEventListener('keydown', event => {
  if (!$('polo-stage').classList.contains('is-expanded')) return;
  if (event.key === 'Escape') { event.preventDefault(); expand(false); }
  if (event.key === 'Tab') {
    const buttons = [...$('polo-stage').querySelectorAll('model-viewer, button:not(:disabled)')];
    const first = buttons[0], last = buttons.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});

// A local poster loads without downloading the GLB or initializing WebGL.
const preview = $('polo-preview');
preview.addEventListener('load', () => { preview.hidden = false; });
preview.addEventListener('error', () => { preview.hidden = true; });
if (preview.complete && preview.naturalWidth) preview.hidden = false;
