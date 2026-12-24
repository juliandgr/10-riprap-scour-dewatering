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

const APP_TITLE = 'Riprap Scour & Dewatering';
const FILE_SLUG = 'riprap-scour-dewatering';
const ORBIT_R = 50;
const ORBIT_Y = 30;
const ORBIT_TARGET = [0, 1.8, 0];
const ARC_START = Math.PI * -0.18;
const ARC_SWEEP = Math.PI * 0.62;

function pickMimeType() {
  const candidates = [
    'video/webm;codecs=vp8',
    'video/webm;codecs=h264',
    'video/webm;codecs=vp9',
    'video/webm',
  ];
  for (const m of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

function wrapText(ctx, text, maxWidth, maxLines = 2) {
  const words = (text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

export class ShowcaseRecorder {
  constructor({ renderer, onProgress, onComplete, onError }) {
    this.renderer = renderer;
    this.onProgress = onProgress;
    this.onComplete = onComplete;
    this.onError = onError;
    this.recording = false;
    this.durationSec = 30;
    this._mediaRecorder = null;
    this._chunks = [];
    this._compCanvas = null;
    this._compCtx = null;
    this._saved = null;
    this._startTime = 0;
    this._lastCaptureMs = 0;
    this._aspectMode = '1:1';
    this._resMode = '1080p';
    this._cfg = PRESETS['1:1']['1080p'];
  }

  getPresetConfig(aspectMode, resMode = '1080p') {
    return (PRESETS[aspectMode] || PRESETS['1:1'])[resMode] || PRESETS['1:1']['1080p'];
  }

  start({ aspectMode, resMode = '1080p', camera, controls, updateFrustum }) {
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
      const blob = new Blob(this._chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${FILE_SLUG}-${aspectMode.replace(':', 'x')}-${resMode}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.onComplete?.();
    };

    this._startTime = performance.now();
    this._lastCaptureMs = 0;
    this.recording = true;
    this._mediaRecorder.start(1000);
  }

  tick({ camera, controls, scene, updateFrustum }) {
    if (!this.recording) return;
    const now = performance.now();
    if (this._lastCaptureMs && now - this._lastCaptureMs < 32) return;
    this._lastCaptureMs = now;

    const elapsed = (now - this._startTime) / 1000;
    const p = Math.min(1, elapsed / this.durationSec);
    this.onProgress?.(p);

    const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
    const az = ARC_START + ease * ARC_SWEEP;
    const y = ORBIT_Y + Math.sin(p * Math.PI * 2) * 2.5;
    controls.target.set(ORBIT_TARGET[0], ORBIT_TARGET[1], ORBIT_TARGET[2]);
    camera.position.set(
      ORBIT_TARGET[0] + Math.sin(az) * ORBIT_R,
      y,
      ORBIT_TARGET[2] + Math.cos(az) * ORBIT_R
    );
    camera.lookAt(controls.target);

    this.renderer.render(scene, camera);

    const ctx = this._compCtx;
    const { w, h } = this._cfg;
    ctx.drawImage(this.renderer.domElement, 0, 0, w, h);

    // Composite top title + bottom Live Field Insight card onto the WebM clip
    const s = h / 1080;
    const pad = Math.round(28 * s);
    const insight = window.__liveInsight || {};
    const mode = insight.mode || 'ok';
    const accent = mode === 'fail' ? '#E54E42' : mode === 'warn' ? '#EAB238' : '#3FD6A4';
    const todTag = window.__todLabel ? `  ·  ${window.__todLabel.toUpperCase()}` : '';

    ctx.save();
    ctx.fillStyle = 'rgba(15, 22, 30, 0.90)';
    ctx.beginPath();
    ctx.roundRect(pad, pad, 530 * s, 90 * s, 12 * s);
    ctx.fill();
    ctx.fillStyle = '#9FB3C8';
    ctx.font = `600 ${Math.round(13 * s)}px "IBM Plex Mono", monospace`;
    ctx.fillText(`CONCEPTUAL FIELD SIMULATION${todTag}`, pad + 20 * s, pad + 30 * s);
    ctx.fillStyle = '#F2F6FA';
    ctx.font = `700 ${Math.round(25 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillText(APP_TITLE, pad + 20 * s, pad + 66 * s);

    const boxH = Math.round(148 * s);
    const boxY = h - pad - boxH;
    const boxW = w - pad * 2;
    ctx.fillStyle = mode === 'fail' ? 'rgba(38, 16, 18, 0.94)' : mode === 'warn' ? 'rgba(28, 24, 16, 0.94)' : 'rgba(15, 22, 30, 0.92)';
    ctx.beginPath();
    ctx.roundRect(pad, boxY, boxW, boxH, 14 * s);
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.fillRect(pad, boxY + 12 * s, 6 * s, boxH - 24 * s);
    ctx.beginPath();
    ctx.arc(pad + 26 * s, boxY + 34 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F3F7FA';
    ctx.font = `700 ${Math.round(20 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillText(insight.title || insight.statusLabel || APP_TITLE, pad + 42 * s, boxY + 41 * s);

    const chipsLine = (insight.chipPairs || []).slice(0, 5).join('  ·  ');
    ctx.fillStyle = '#B8CBE0';
    ctx.font = `500 ${Math.round(13.5 * s)}px "IBM Plex Mono", monospace`;
    ctx.fillText(chipsLine, pad + 24 * s, boxY + 68 * s);

    ctx.fillStyle = '#DDE7F0';
    ctx.font = `400 ${Math.round(15 * s)}px "Space Grotesk", sans-serif`;
    const lines = wrapText(ctx, insight.body || '', boxW - 48 * s, 2);
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, pad + 24 * s, boxY + (96 + idx * 20) * s);
    });

    const credit = 'Educational visualization only  ·  Created by Julian Gomez';
    ctx.fillStyle = 'rgba(184, 203, 224, 0.72)';
    ctx.font = `500 ${Math.round(11.5 * s)}px "IBM Plex Mono", monospace`;
    ctx.fillText(credit, w - pad - 20 * s - ctx.measureText(credit).width, boxY + boxH - 10 * s);
    ctx.restore();

    if (p >= 1) this.stop({ camera, controls, updateFrustum });
  }

  stop({ camera, controls, updateFrustum }) {
    if (!this.recording) return;
    this.recording = false;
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
