import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

const PRESETS = {
  '1:1': {
    '1080p': { w: 1080, h: 1080, fps: 30, bps: 8_000_000 },
    '2k':    { w: 1440, h: 1440, fps: 30, bps: 14_000_000 },
    '4k':    { w: 2160, h: 2160, fps: 30, bps: 22_000_000 },
  },
  '16:9': {
    '1080p': { w: 1920, h: 1080, fps: 30, bps: 8_000_000 },
    '2k':    { w: 2560, h: 1440, fps: 30, bps: 14_000_000 },
    '4k':    { w: 3840, h: 2160, fps: 30, bps: 22_000_000 },
  },
};

const APP_TITLE = 'Riprap Scour & Dewatering';
const FILE_SLUG = 'riprap-scour-dewatering';
const ORBIT_R = 50;
const ORBIT_Y = 30;
const ORBIT_TARGET = [0, 1.8, 0];
const ARC_START = Math.PI * -0.18;
const ARC_SWEEP = Math.PI * 0.62;

async function pickH264Config(w, h, fps, bps) {
  const px = w * h;
  const codecs =
    px > 4_000_000
      ? ['avc1.640034', 'avc1.640033', 'avc1.4d0033', 'avc1.420033', 'avc1.640032']
      : px > 2_200_000
        ? ['avc1.640033', 'avc1.640032', 'avc1.4d0032', 'avc1.420032', 'avc1.4d002a']
        : ['avc1.4d002a', 'avc1.42002a', 'avc1.64002a', 'avc1.640028', 'avc1.42001f'];
  for (const codec of codecs) {
    for (const hw of ['no-preference', 'prefer-software']) {
      const cfg = {
        codec,
        width: w,
        height: h,
        bitrate: bps,
        framerate: fps,
        hardwareAcceleration: hw,
        avc: { format: 'avc' },
      };
      try {
        const sup = await VideoEncoder.isConfigSupported(cfg);
        if (sup.supported) return cfg;
      } catch {}
    }
  }
  return null;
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
    this._ready = false;
    this._stopping = false;
    this._frameIdx = 0;
    this._totalFrames = 900;
    this._muxer = null;
    this._target = null;
    this._encoder = null;
    this._compCanvas = null;
    this._compCtx = null;
    this._saved = null;
    this._aspectMode = '1:1';
    this._resMode = '1080p';
    this._cfg = PRESETS['1:1']['1080p'];
  }

  getPresetConfig(aspectMode, resMode = '1080p') {
    return (PRESETS[aspectMode] || PRESETS['1:1'])[resMode] || PRESETS['1:1']['1080p'];
  }

  async start({ aspectMode, resMode = '1080p', camera, controls, updateFrustum }) {
    if (this.recording) return;
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
      this.onError?.('WebCodecs MP4 export requires modern Chrome, Edge, or Safari.');
      return;
    }

    this._aspectMode = aspectMode;
    this._resMode = resMode;
    this._cfg = this.getPresetConfig(aspectMode, resMode);
    const { w, h, fps, bps } = this._cfg;
    this._totalFrames = this.durationSec * fps;
    this._frameIdx = 0;
    this._stopping = false;
    this._ready = false;

    let encConfig = await pickH264Config(w, h, fps, bps);
    if (!encConfig && resMode !== '1080p') {
      // Auto-fallback to 1080p instead of cancelling!
      this._resMode = '1080p';
      this._cfg = this.getPresetConfig(aspectMode, '1080p');
      encConfig = await pickH264Config(this._cfg.w, this._cfg.h, this._cfg.fps, this._cfg.bps);
    }
    if (!encConfig) {
      this.onError?.('H.264 MP4 encoding is not supported in this browser.');
      return;
    }
    const { w: cw, h: ch } = this._cfg;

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
    this._compCanvas.width = cw;
    this._compCanvas.height = ch;
    this._compCtx = this._compCanvas.getContext('2d', { alpha: false });

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(cw, ch, false);
    updateFrustum(cw / ch);
    camera.zoom = aspectMode === '1:1' ? 0.92 : 1.02;
    camera.updateProjectionMatrix();
    controls.enabled = false;

    this._target = new ArrayBufferTarget();
    this._muxer = new Muxer({
      target: this._target,
      video: { codec: 'avc', width: cw, height: ch },
      fastStart: 'in-memory',
    });

    this._encoder = new VideoEncoder({
      output: (chunk, meta) => this._muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        console.error('MP4 VideoEncoder error:', err);
        this.onError?.('MP4 encoding failed — try 1080p.');
        this.stop({ camera, controls, updateFrustum });
      },
    });
    this._encoder.configure(encConfig);

    this.recording = true;
    this._ready = true;
  }

  tick({ camera, controls, scene, updateFrustum }) {
    if (!this.recording || !this._ready || this._stopping) return;
    // Backpressure: wait a frame if encoder queue is full so zero frames are dropped!
    if (this._encoder.encodeQueueSize > 4) return;

    const p = Math.min(1, this._frameIdx / this._totalFrames);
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
    const { w, h, fps } = this._cfg;
    ctx.drawImage(this.renderer.domElement, 0, 0, w, h);

    // Composite clean top title + broadcast-grade bottom Live Field Insight card onto every MP4 frame!
    const s = h / 1080;
    const pad = Math.round(28 * s);
    const insight = window.__liveInsight || {};
    const mode = insight.mode || 'ok';
    const accent = mode === 'fail' ? '#E54E42' : mode === 'warn' ? '#EAB238' : '#3FD6A4';
    const todTag = window.__todLabel ? `  ·  ${window.__todLabel.toUpperCase()}` : '';

    ctx.save();
    // Top-left title badge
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

    // Bottom Live Field Insight & Phenomenon Card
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

    // Live parameter chips line
    const chipsLine = (insight.chipPairs || []).slice(0, 5).join('  ·  ');
    ctx.fillStyle = '#B8CBE0';
    ctx.font = `500 ${Math.round(13.5 * s)}px "IBM Plex Mono", monospace`;
    ctx.fillText(chipsLine, pad + 24 * s, boxY + 68 * s);

    // Live 2-line plain-English phenomenon explanation
    ctx.fillStyle = '#DDE7F0';
    ctx.font = `400 ${Math.round(15 * s)}px "Space Grotesk", sans-serif`;
    const lines = wrapText(ctx, insight.body || '', boxW - 48 * s, 2);
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, pad + 24 * s, boxY + (96 + idx * 20) * s);
    });

    // Bottom-right disclaimer & credit
    const credit = 'Educational visualization only  ·  Created by Julian Gomez';
    ctx.fillStyle = 'rgba(184, 203, 224, 0.72)';
    ctx.font = `500 ${Math.round(11.5 * s)}px "IBM Plex Mono", monospace`;
    ctx.fillText(credit, w - pad - 20 * s - ctx.measureText(credit).width, boxY + boxH - 10 * s);
    ctx.restore();

    // Encode deterministic 30.00 FPS H.264 VideoFrame
    const frameDurUs = Math.round(1_000_000 / fps);
    const vf = new VideoFrame(this._compCanvas, {
      timestamp: this._frameIdx * frameDurUs,
      duration: frameDurUs,
    });
    this._encoder.encode(vf, { keyFrame: this._frameIdx % 60 === 0 });
    vf.close();

    this._frameIdx++;
    if (this._frameIdx >= this._totalFrames) {
      this.stop({ camera, controls, updateFrustum });
    }
  }

  async stop({ camera, controls, updateFrustum }) {
    if (!this.recording || this._stopping) return;
    this._stopping = true;
    this.recording = false;
    this._ready = false;

    try {
      if (this._encoder && this._encoder.state !== 'closed') {
        await this._encoder.flush();
        this._encoder.close();
      }
      if (this._muxer && this._target) {
        this._muxer.finalize();
        const blob = new Blob([this._target.buffer], { type: 'video/mp4' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${FILE_SLUG}-${this._aspectMode.replace(':', 'x')}-${this._resMode}.mp4`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
    } catch (err) {
      console.error('MP4 finalize error:', err);
      this.onError?.('Failed to finalize MP4 file.');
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
    this._stopping = false;
    this.onComplete?.();
  }
}
