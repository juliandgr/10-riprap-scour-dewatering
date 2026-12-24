import { formatIn, formatVel, formatFlow } from './units.js';

const PRESETS = {
  '1:1': {
    '1080p': { w: 1080, h: 1080, fps: 30, bps: 10_000_000 },
    '2k':    { w: 1440, h: 1440, fps: 30, bps: 18_000_000 },
    '4k':    { w: 2160, h: 2160, fps: 30, bps: 30_000_000 },
  },
  '16:9': {
    '1080p': { w: 1920, h: 1080, fps: 30, bps: 10_000_000 },
    '2k':    { w: 2560, h: 1440, fps: 30, bps: 18_000_000 },
    '4k':    { w: 3840, h: 2160, fps: 30, bps: 30_000_000 },
  },
};

function pickMimeType() {
  const candidates = [
    'video/webm;codecs=h264',
    'video/mp4;codecs=avc1.42E01E',
    'video/webm;codecs=vp8',
    'video/webm;codecs=vp9',
    'video/webm',
    'video/mp4',
  ];
  for (const m of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

export class ShowcaseRecorder {
  constructor({ renderer, onProgress, onComplete, onError }) {
    this.renderer = renderer;
    this.onProgress = onProgress;
    this.onComplete = onComplete;
    this.onError = onError;
    this.recording = false;
    this._lastCaptureMs = 0;
    this.durationSec = 30;
    this._mediaRecorder = null;
    this._chunks = [];
    this._compCanvas = null;
    this._compCtx = null;
    this._saved = null;
    this._startTime = 0;
    this._aspectMode = '1:1';
    this._resMode = '2k';
    this._cfg = PRESETS['1:1']['2k'];
  }

  getPresetConfig(aspectMode, resMode) {
    return (PRESETS[aspectMode] || PRESETS['1:1'])[resMode] || PRESETS['1:1']['2k'];
  }

  start({ aspectMode, resMode = '2k', camera, controls, updateFrustum }) {
    if (this.recording) return;
    const mimeType = pickMimeType();
    if (!mimeType) {
      this.onError?.('MediaRecorder is not supported in this browser.');
      return;
    }

    this._aspectMode = aspectMode;
    this._resMode = resMode;
    this._cfg = this.getPresetConfig(aspectMode, resMode);
    const { w, h, fps, bps } = this._cfg;

    this._saved = {
      width: window.innerWidth,
      height: window.innerHeight,
      pixelRatio: this.renderer.getPixelRatio(),
      camPos: camera.position.clone(),
      target: controls.target.clone(),
      zoom: camera.zoom,
      controlsEnabled: controls.enabled,
    };

    this._compCanvas = document.createElement('canvas');
    this._compCanvas.width = w;
    this._compCanvas.height = h;
    this._compCtx = this._compCanvas.getContext('2d', { alpha: false });

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    updateFrustum(w / h);
    camera.zoom = aspectMode === '1:1' ? 0.92 : 1.02;
    camera.updateProjectionMatrix();
    controls.enabled = false;

    const stream = this._compCanvas.captureStream(fps);
    this._chunks = [];
    try {
      this._mediaRecorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bps });
    } catch {
      this._mediaRecorder = new MediaRecorder(stream);
    }

    this._mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) this._chunks.push(ev.data);
    };
    this._mediaRecorder.onstop = () => {
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(this._chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `riprap-scour-dewatering-${aspectMode.replace(':', 'x')}-${resMode}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.onComplete?.();
    };

    this._startTime = performance.now();
    this.recording = true;
    this._mediaRecorder.start(1000);
  }

  tick({ camera, controls, scene, state, evalRes, updateFrustum }) {
    if (!this.recording) return;
    const _nowCap = performance.now();
    if (this._lastCaptureMs && _nowCap - this._lastCaptureMs < 32) return;
    this._lastCaptureMs = _nowCap;
    const elapsed = (performance.now() - this._startTime) / 1000;
    const p = Math.min(1, elapsed / this.durationSec);
    this.onProgress?.(p);

    const startAz = Math.PI * 0.25;
    const az = startAz + p * Math.PI * 1.45;
    const r = 52;
    const y = 30 + Math.sin(p * Math.PI * 2) * 2.8;
    controls.target.set(0, 1.8, 0);
    camera.position.set(Math.sin(az) * r, y, Math.cos(az) * r);
    camera.lookAt(controls.target);

    this.renderer.render(scene, camera);

    const ctx = this._compCtx;
    const { w, h } = this._cfg;
    ctx.drawImage(this.renderer.domElement, 0, 0, w, h);

    const s = h / 1080;
    ctx.save();
    ctx.fillStyle = 'rgba(16, 22, 29, 0.88)';
    ctx.beginPath();
    ctx.roundRect(28 * s, 26 * s, 540 * s, 88 * s, 12 * s);
    ctx.fill();
    ctx.fillStyle = '#F2F6FA';
    ctx.font = `600 ${Math.round(24 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillText('Riprap Scour & Dewatering', 48 * s, 64 * s);
    ctx.fillStyle = '#9FB3C8';
    ctx.font = `500 ${Math.round(16 * s)}px "IBM Plex Mono", monospace`;
    ctx.fillText(
      `D50 ${formatIn(state.riprapD50In, state.unitSystem)}  ·  ${formatVel(state.flowVelFps, state.unitSystem)}  ·  ${formatFlow(state.pumpRateGpm, state.unitSystem)}`,
      48 * s,
      94 * s
    );
    ctx.restore();

    if (p >= 1) this.stop({ camera, controls, updateFrustum });
  }

  stop({ camera, controls, updateFrustum }) {
    if (!this.recording) return;
    this.recording = false;
    this._lastCaptureMs = 0;
    if (this._mediaRecorder && this._mediaRecorder.state !== 'inactive') {
      this._mediaRecorder.stop();
    }
    if (this._saved) {
      this.renderer.setPixelRatio(this._saved.pixelRatio);
      this.renderer.setSize(this._saved.width, this._saved.height, true);
      updateFrustum(this._saved.width / this._saved.height);
      camera.position.copy(this._saved.camPos);
      controls.target.copy(this._saved.target);
      camera.zoom = this._saved.zoom;
      camera.updateProjectionMatrix();
      controls.enabled = this._saved.controlsEnabled;
      controls.update();
    }
  }
}
