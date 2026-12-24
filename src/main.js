import { initLiveInsightCard } from './insightCard.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';

import { buildScourDiorama } from './sceneBuilder.js';
import { evaluateScour } from './scourMath.js';
import { formatFt, formatIn, formatVel, formatFlow } from './units.js';
import { ShowcaseRecorder } from './recorder.js';

const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
const isMobileViewport = () => window.innerWidth <= 780;

// =========================================================================
// 1. STATE & PRESETS
// =========================================================================
const PRESETS = {
  armored: { surgeElFt: 3.2, flowVelFps: 6.2,  riprapD50In: 18, pumpRateGpm: 850,  filterFabric: true,  filterBag: true },
  scour:   { surgeElFt: 5.4, flowVelFps: 13.4, riprapD50In: 8,  pumpRateGpm: 950,  filterFabric: false, filterBag: true },
  burst:   { surgeElFt: 4.8, flowVelFps: 8.6,  riprapD50In: 16, pumpRateGpm: 1850, filterFabric: true,  filterBag: false },
};

const state = {
  ...PRESETS.armored,
  showTags: true,
  unitSystem: 'us',
};

// =========================================================================
// 2. RENDERER, SCENE & ORTHOGRAPHIC ISOMETRIC CAMERA
// =========================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const BASE_FRUSTUM = 39;
function getEffectiveFrustum(aspect) {
  return aspect < 1 ? BASE_FRUSTUM / Math.max(0.56, aspect) : BASE_FRUSTUM;
}

const initAspect = window.innerWidth / window.innerHeight;
const initFrustum = getEffectiveFrustum(initAspect);
const camera = new THREE.OrthographicCamera(
  (-initFrustum * initAspect) / 2,
  (initFrustum * initAspect) / 2,
  initFrustum / 2,
  -initFrustum / 2,
  0.1,
  240
);
camera.position.set(30, 26, 36);

function updateFrustum(aspect) {
  const f = getEffectiveFrustum(aspect);
  camera.left = (-f * aspect) / 2;
  camera.right = (f * aspect) / 2;
  camera.top = f / 2;
  camera.bottom = -f / 2;
  camera.updateProjectionMatrix();
}

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.maxPolarAngle = Math.PI / 2.08;
controls.minPolarAngle = 0.18;
controls.minZoom = 0.65;
controls.maxZoom = 2.6;
controls.target.set(0.0, 2.2, 0.0);
controls.update();

const elLoadingScreen = document.getElementById('loading-screen');
const elLoadingSub = document.getElementById('loading-sub');
if (elLoadingSub) elLoadingSub.textContent = 'Building shoreline & riprap…';

const diorama = buildScourDiorama(scene, { isMobile: isCoarsePointer });
diorama.update(state, evaluateScour(state), 0);
renderer.shadowMap.needsUpdate = true;

if (elLoadingSub) elLoadingSub.textContent = 'Compiling shaders…';
renderer.compile(scene, camera);

// =========================================================================
// 3. DOM BINDINGS & 3D PROJECTED TAGS
// =========================================================================
const elStatusPill = document.getElementById('status-pill');
const elStatusText = document.getElementById('status-text');
const elMetricD50 = document.getElementById('metric-d50');
const elMetricVel = document.getElementById('metric-vel');
const elMetricSurge = document.getElementById('metric-surge');
const elMetricPump = document.getElementById('metric-pump');
const elMetricTurb = document.getElementById('metric-turb');
const elAdvisory = document.getElementById('panel-advisory');

const calloutLayer = document.getElementById('callout-layer');
const tags = {
  riprap: document.getElementById('tag-riprap'),
  flow: document.getElementById('tag-flow'),
  bag: document.getElementById('tag-bag'),
  surge: document.getElementById('tag-surge'),
};

const ctrlSurge = document.getElementById('ctrl-surge');
const ctrlVel = document.getElementById('ctrl-vel');
const ctrlD50 = document.getElementById('ctrl-d50');
const ctrlPump = document.getElementById('ctrl-pump');

const valSurge = document.getElementById('val-surge');
const valVel = document.getElementById('val-vel');
const valD50 = document.getElementById('val-d50');
const valPump = document.getElementById('val-pump');

const chkFabric = document.getElementById('chk-fabric');
const chkBag = document.getElementById('chk-bag');
const chkTags = document.getElementById('chk-tags');

const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
const camBtns = Array.from(document.querySelectorAll('.cam-btn'));
const unitBtns = Array.from(document.querySelectorAll('.unit-toggle button'));
const controlPanel = document.getElementById('control-panel');
const btnPanelToggle = document.getElementById('btn-panel-toggle');

if (isMobileViewport()) {
  controlPanel.classList.add('is-collapsed');
  btnPanelToggle.setAttribute('aria-expanded', 'false');
}
btnPanelToggle.addEventListener('click', () => {
  const collapsed = controlPanel.classList.toggle('is-collapsed');
  btnPanelToggle.setAttribute('aria-expanded', String(!collapsed));
});

const CAM_VIEWS = {
  overview: { pos: new THREE.Vector3(30, 26, 36), target: new THREE.Vector3(0.0, 2.2, 0.0), zoom: 1.0 },
  riprap:   { pos: new THREE.Vector3(24, 14, 16), target: new THREE.Vector3(3.5, 2.0, -1.0), zoom: 1.65 },
  dewater:  { pos: new THREE.Vector3(-18, 18, 20), target: new THREE.Vector3(-8.5, 5.2, -2.5), zoom: 1.6 },
};
let camTransition = null;
controls.addEventListener('start', () => { camTransition = null; });
camBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = CAM_VIEWS[btn.dataset.cam];
    if (!view) return;
    camBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    camTransition = view;
  });
});

function syncReadouts() {
  const evalRes = evaluateScour(state);
  valSurge.textContent = formatFt(state.surgeElFt, state.unitSystem);
  valVel.textContent = formatVel(state.flowVelFps, state.unitSystem);
  valD50.textContent = formatIn(state.riprapD50In, state.unitSystem);
  valPump.textContent = formatFlow(state.pumpRateGpm, state.unitSystem);

  elMetricD50.textContent = formatIn(state.riprapD50In, state.unitSystem);
  elMetricVel.textContent = `${formatVel(state.flowVelFps, state.unitSystem)} / ${formatVel(evalRes.vCritFps, state.unitSystem)}`;
  elMetricSurge.textContent = formatFt(state.surgeElFt, state.unitSystem);
  elMetricPump.textContent = formatFlow(state.pumpRateGpm, state.unitSystem);
  elMetricTurb.textContent = `${Math.round(evalRes.turbidity * 100)}%`;
}

function clearPresets() { presetBtns.forEach((b) => b.classList.remove('is-active')); }
function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  Object.assign(state, p);
  ctrlSurge.value = String(state.surgeElFt);
  ctrlVel.value = String(state.flowVelFps);
  ctrlD50.value = String(state.riprapD50In);
  ctrlPump.value = String(state.pumpRateGpm);
  chkFabric.checked = state.filterFabric;
  chkBag.checked = state.filterBag;
  presetBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.preset === name));
  renderer.shadowMap.needsUpdate = true;
  syncReadouts();
}

presetBtns.forEach((b) => b.addEventListener('click', () => applyPreset(b.dataset.preset)));
ctrlSurge.addEventListener('input', () => { state.surgeElFt = Number(ctrlSurge.value); clearPresets(); syncReadouts(); });
ctrlVel.addEventListener('input', () => { state.flowVelFps = Number(ctrlVel.value); clearPresets(); syncReadouts(); });
ctrlD50.addEventListener('input', () => { state.riprapD50In = Number(ctrlD50.value); clearPresets(); renderer.shadowMap.needsUpdate = true; syncReadouts(); });
ctrlPump.addEventListener('input', () => { state.pumpRateGpm = Number(ctrlPump.value); clearPresets(); syncReadouts(); });
chkFabric.addEventListener('change', () => { state.filterFabric = chkFabric.checked; clearPresets(); renderer.shadowMap.needsUpdate = true; syncReadouts(); });
chkBag.addEventListener('change', () => { state.filterBag = chkBag.checked; clearPresets(); renderer.shadowMap.needsUpdate = true; syncReadouts(); });
chkTags.addEventListener('change', () => {
  state.showTags = chkTags.checked;
  calloutLayer.style.display = state.showTags ? 'block' : 'none';
});

unitBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.unitSystem = btn.dataset.unit;
    unitBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    syncReadouts();
  });
});

syncReadouts();

// =========================================================================
// 4. FPS PILL & DISCREET VIDEO RECORDER
// =========================================================================
const fpsPill = document.getElementById('fps-pill');
const fpsDot = document.getElementById('fps-dot');
const fpsText = document.getElementById('fps-text');
fpsPill.addEventListener('click', () => fpsPill.classList.toggle('is-minimized'));

const recordModal = document.getElementById('record-modal');
const recordBanner = document.getElementById('record-banner');
const recordStatusText = document.getElementById('record-status-text');
const mobileRecHint = document.getElementById('mobile-rec-hint');
const btnFooterRec = document.getElementById('btn-footer-rec');
const btnRecordClose = document.getElementById('btn-record-close');
const btnRecordCancel = document.getElementById('btn-record-cancel');
const btnRecordStart = document.getElementById('btn-record-start');
const btnRecordStop = document.getElementById('btn-record-stop');
const aspectBtns = Array.from(document.querySelectorAll('.aspect-btn'));
const resBtns = Array.from(document.querySelectorAll('.res-btn'));
const lblAspect1x1 = document.getElementById('lbl-aspect-1x1');
const lblAspect16x9 = document.getElementById('lbl-aspect-16x9');

let selectedAspect = '1:1';
let selectedRes = '1080p';
if (isCoarsePointer) mobileRecHint.hidden = false;

const recorder = new ShowcaseRecorder({
  renderer,
  onProgress(p) {
    recordStatusText.textContent = `Recording ${selectedAspect} ${selectedRes.toUpperCase()} orbit… ${Math.round(p * 100)}%`;
  },
  onComplete() { recordBanner.hidden = true; },
  onError(msg) { recordBanner.hidden = true; elAdvisory.textContent = msg; },
});

function syncAspectLabels() {
  const c1 = recorder.getPresetConfig('1:1', selectedRes);
  const c16 = recorder.getPresetConfig('16:9', selectedRes);
  lblAspect1x1.textContent = `${c1.w} × ${c1.h}`;
  lblAspect16x9.textContent = `${c16.w} × ${c16.h}`;
}
syncAspectLabels();

function openRecordModal() {
  if (recorder.recording) {
    recorder.stop({ camera, controls, updateFrustum });
    recordBanner.hidden = true;
    return;
  }
  recordModal.hidden = false;
}
function closeRecordModal() { recordModal.hidden = true; }

aspectBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedAspect = btn.dataset.aspect;
    aspectBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});
resBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedRes = btn.dataset.res;
    resBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    syncAspectLabels();
  });
});

btnFooterRec?.addEventListener('click', openRecordModal);
btnRecordClose.addEventListener('click', closeRecordModal);
btnRecordCancel.addEventListener('click', closeRecordModal);
recordModal.addEventListener('click', (ev) => { if (ev.target === recordModal) closeRecordModal(); });
btnRecordStart.addEventListener('click', () => {
  closeRecordModal();
  recordBanner.hidden = false;
  recordStatusText.textContent = `Recording ${selectedAspect} ${selectedRes.toUpperCase()} orbit… 0%`;
  recorder.start({ aspectMode: selectedAspect, resMode: selectedRes, camera, controls, updateFrustum });
});
btnRecordStop.addEventListener('click', () => {
  recorder.stop({ camera, controls, updateFrustum });
  recordBanner.hidden = true;
});

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'r' || ev.key === 'R') {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    openRecordModal();
  } else if (ev.key === 'Escape' && !recordModal.hidden) {
    closeRecordModal();
  }
});

window.addEventListener('resize', () => {
  if (recorder.recording) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  updateFrustum(w / h);
  if (!isMobileViewport() && controlPanel.classList.contains('is-collapsed')) {
    controlPanel.classList.remove('is-collapsed');
    btnPanelToggle.setAttribute('aria-expanded', 'true');
  }
});

// =========================================================================
// 5. MAIN LOOP + PROJECTED 3D TAGS
// =========================================================================
const _proj = new THREE.Vector3();
function updateTag(el, anchor, text, status) {
  if (!el || !state.showTags) return;
  _proj.copy(anchor).project(camera);
  const x = (_proj.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-_proj.y * 0.5 + 0.5) * window.innerHeight;
  el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  el.textContent = text;
  el.classList.toggle('is-warn', status === 'warn');
  el.classList.toggle('is-fail', status === 'fail');
}

let lastHudTick = 0;
let fpsFrames = 0;
let fpsSampleStart = performance.now();
let warmupFrames = 0;

function animate(nowMs) {
  requestAnimationFrame(animate);
  const timeSec = nowMs * 0.001;

  fpsFrames++;
  const fpsElapsed = nowMs - fpsSampleStart;
  if (fpsElapsed >= 500) {
    const fps = Math.round((fpsFrames * 1000) / fpsElapsed);
    fpsFrames = 0;
    fpsSampleStart = nowMs;
    fpsText.textContent = `${fps} FPS`;
    fpsDot.classList.toggle('is-warn', fps >= 30 && fps < 50);
    fpsDot.classList.toggle('is-low', fps < 30);
  }

  const evalRes = evaluateScour(state);
  diorama.update(state, evalRes, timeSec);

  if (nowMs - lastHudTick > 90) {
    lastHudTick = nowMs;
    elStatusPill.classList.remove('is-clear', 'is-caution', 'is-danger');
    if (evalRes.overallStatus === 'fail') {
      elStatusPill.classList.add('is-danger');
      if (evalRes.riprapStatus === 'fail' && evalRes.bagStatus === 'fail') {
        elStatusText.textContent = 'Scour & Turbidity Alert';
        elAdvisory.textContent = 'Undersized riprap is dislodging and dewatering sediment is bypassing into the waterway. Increase D50, add geotextile fabric, and restore filter bag.';
      } else if (evalRes.riprapStatus === 'fail') {
        elStatusText.textContent = 'Riprap Scour Failure';
        elAdvisory.textContent = `Flow (${formatVel(state.flowVelFps, state.unitSystem)}) exceeds critical stability (${formatVel(evalRes.vCritFps, state.unitSystem)}). Stones are rolling downstream exposing bank soil.`;
      } else {
        elStatusText.textContent = 'Turbidity Plume Burst';
        elAdvisory.textContent = !state.filterBag
          ? 'No dewatering filter bag installed — muddy sump discharge is releasing a sediment plume into the receiving channel.'
          : 'Pump rate exceeds conceptual 1,200 gpm filter bag capacity, causing seam bypass and turbidity plume.';
      }
    } else if (evalRes.overallStatus === 'warn') {
      elStatusPill.classList.add('is-caution');
      elStatusText.textContent = 'Monitor Bank & Bag';
      elAdvisory.textContent = evalRes.pipingRisk
        ? 'Missing geotextile filter fabric risks subsurface soil piping beneath the riprap during surge.'
        : 'Approaching conceptual stone stability or dewatering bag capacity threshold.';
    } else {
      elStatusPill.classList.add('is-clear');
      elStatusText.textContent = 'Armored & Contained';
      elAdvisory.textContent = `Riprap D50 (${formatIn(state.riprapD50In, state.unitSystem)}) with filter fabric resists current flow; dewatering bag is filtering discharge cleanly.`;
    }
  }

  if (recorder.recording) {
    recorder.tick({ camera, controls, scene, state, evalRes, updateFrustum });
  } else {
    if (camTransition) {
      camera.position.lerp(camTransition.pos, 0.12);
      controls.target.lerp(camTransition.target, 0.12);
      camera.zoom = THREE.MathUtils.lerp(camera.zoom, camTransition.zoom, 0.12);
      camera.updateProjectionMatrix();
      if (camera.position.distanceTo(camTransition.pos) < 0.12 && Math.abs(camera.zoom - camTransition.zoom) < 0.02) {
        camTransition = null;
      }
    }
    controls.update();
    renderer.render(scene, camera);

    updateTag(tags.riprap, diorama.anchors.riprap, `D50 ${formatIn(state.riprapD50In, state.unitSystem)}`, evalRes.riprapStatus);
    updateTag(tags.flow, diorama.anchors.flow, `Flow ${formatVel(state.flowVelFps, state.unitSystem)}`, evalRes.riprapStatus);
    updateTag(tags.bag, diorama.anchors.bag, state.filterBag ? (evalRes.bagOverloaded ? 'Bag Bypass' : 'Filter Bag OK') : 'No Filter Bag', evalRes.bagStatus);
    updateTag(tags.surge, diorama.anchors.surge, `Surge +${formatFt(state.surgeElFt, state.unitSystem)}`, state.surgeElFt > 5.0 ? 'warn' : 'ok');
  }

  if (warmupFrames < 3) {
    warmupFrames++;
    if (warmupFrames === 2 && elLoadingScreen) elLoadingScreen.classList.add('is-hidden');
  }
}

requestAnimationFrame(animate);

initLiveInsightCard();
