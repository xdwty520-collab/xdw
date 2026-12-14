/* =========================================================
   CCD LAB — 2000s 数码相机滤镜
   纯 Canvas 2D 处理管线，无任何依赖
   ========================================================= */
(() => {
  'use strict';

  const MAX_SIDE = 1600;          // 处理最长边，兼顾速度与画质
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

  /* ---------- 预设：cool = 0.5 为中性，<0.5 偏暖，>0.5 偏冷 ---------- */
  const PRESETS = {
    day:    { exposure: 0.06, grain: 0.35, cool: 0.50, vignette: 0.20, soften: 0.20, contrast: -0.05 },
    dusk:   { exposure: 0.02, grain: 0.45, cool: 0.20, vignette: 0.35, soften: 0.25, contrast: 0.06 },
    indoor: { exposure: 0.16, grain: 0.50, cool: 0.55, vignette: 0.40, soften: 0.15, contrast: 0.10 },
    night:  { exposure: 0.26, grain: 0.68, cool: 0.62, vignette: 0.55, soften: 0.12, contrast: 0.22 },
  };
  const KEYS = ['exposure', 'grain', 'cool', 'vignette', 'soften', 'contrast'];

  const state = {
    img: null,
    settings: { ...PRESETS.day },
    preset: 'day',
  };

  /* ---------- DOM ---------- */
  const $ = (sel) => document.querySelector(sel);
  const els = {
    frame: $('#frame'),
    before: $('#beforeCanvas'),
    after: $('#afterCanvas'),
    emptyHint: $('#emptyHint'),
    stateLabel: $('#stateLabel'),
    fileName: $('#fileName'),
    dimsLabel: $('#dimsLabel'),
    presets: $('#presets'),
    sliders: $('#sliders'),
    loadBtn: $('#loadBtn'),
    sampleBtn: $('#sampleBtn'),
    downloadBtn: $('#downloadBtn'),
    resetBtn: $('#resetBtn'),
    fileInput: $('#fileInput'),
    split: $('#split'),
    testOut: $('#test-output'),
  };

  /* ---------- offscreen buffers ---------- */
  const base = document.createElement('canvas');   // 原图缩放后
  const work = document.createElement('canvas');   // 调色后
  const bloom = document.createElement('canvas');  // 高光泛光
  const baseCtx = base.getContext('2d', { willReadFrequently: true });
  const workCtx = work.getContext('2d', { willReadFrequently: true });
  const bloomCtx = bloom.getContext('2d');

  /* ---------- 状态 ---------- */
  function setState(text, isError) {
    els.stateLabel.textContent = text;
    els.stateLabel.classList.toggle('is-error', !!isError);
  }
  function syncOutputs() {
    const fmt = {
      exposure: (v) => (v >= 0 ? '+' : '') + v.toFixed(2),
      grain: (v) => v.toFixed(2),
      cool: (v) => v.toFixed(2),
      vignette: (v) => v.toFixed(2),
      soften: (v) => v.toFixed(2),
      contrast: (v) => (v >= 0 ? '+' : '') + v.toFixed(2),
    };
    KEYS.forEach((k) => {
      const input = document.querySelector('[data-key="' + k + '"]');
      const out = document.getElementById('out' + k[0].toUpperCase() + k.slice(1));
      if (input) input.value = state.settings[k];
      if (out) out.textContent = fmt[k](state.settings[k]);
    });
  }

  /* ---------- 图片载入 ---------- */
  function loadFile(file) {
    if (!file || !/^image\//.test(file.type)) return;
    const url = URL.createObjectURL(file);
    loadImage(url, file.name);
  }

  function loadImage(url, name) {
    setState('LOADING / 读取中');
    const img = new Image();
    img.onload = () => {
      state.img = img;
      els.fileName.textContent = name || 'IMAGE';
      const w = img.naturalWidth, h = img.naturalHeight;
      els.dimsLabel.textContent = w + ' × ' + h + ' PX';
      els.frame.classList.add('has-image');
      els.downloadBtn.disabled = false;
      prepare();
      setState('READY / 就绪');
    };
    img.onerror = () => setState('LOAD FAILED / 载入失败', true);
    img.src = url;
  }

  /* ---------- 缩放到工作尺寸 ---------- */
  function prepare() {
    const img = state.img;
    if (!img) return;
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    [base, work, bloom].forEach((c) => { c.width = w; c.height = h; });
    [els.before, els.after].forEach((c) => { c.width = w; c.height = h; });
    baseCtx.drawImage(img, 0, 0, w, h);
    // 原图直接铺到 before 层
    els.before.getContext('2d').drawImage(base, 0, 0);
    render();
  }

  /* ---------- 核心：CCD 处理管线 ---------- */
  function render() {
    if (!state.img) return;
    const w = base.width, h = base.height;
    if (!w || !h) return;

    const s = state.settings;
    const src = baseCtx.getImageData(0, 0, w, h);
    const data = src.data;

    /* 参数换算 */
    const gain = Math.pow(2, s.exposure);          // 曝光/闪光增益
    const contrast = 1 + s.contrast;               // 对比
    const tint = (s.cool - 0.5) * 2;               // -1 暖 … +1 冷
    const coolR = 1 - 0.10 * tint;
    const coolB = 1 + 0.16 * tint;
    const grain = s.grain * 40;
    const vignette = s.vignette * 0.62;
    const blackLift = 4 + s.soften * 8;            // CCD 灰雾感
    const cx = w / 2, cy = h / 2;
    const maxD = Math.hypot(cx, cy);

    for (let i = 0, n = data.length; i < n; i += 4) {
      let r = data[i], g = data[i + 1], b = data[i + 2];
      const lum0 = (r * 0.299 + g * 0.587 + b * 0.114) / 255;

      /* 曝光（闪光灯打亮） */
      r *= gain; g *= gain; b *= gain;

      /* 冷调 / 暖调 */
      r *= coolR; b *= coolB;

      /* 对比 S 曲线 */
      r = 128 + (r - 128) * contrast;
      g = 128 + (g - 128) * contrast;
      b = 128 + (b - 128) * contrast;

      /* CCD 阴影灰雾：抬黑 */
      r = r * (1 - 0.03) + blackLift;
      g = g * (1 - 0.03) + blackLift;
      b = b * (1 - 0.035) + blackLift;

      /* 彩色颗粒：暗部更明显 */
      if (grain > 0) {
        const amp = grain * (1 - Math.min(1, lum0) * 0.55);
        r += (Math.random() - 0.5) * amp;
        g += (Math.random() - 0.5) * amp;
        b += (Math.random() - 0.5) * amp;
      }

      /* 暗角 */
      if (vignette > 0) {
        const dx = (i / 4 % w) - cx, dy = ((i / 4 / w) | 0) - cy;
        const d = Math.sqrt(dx * dx + dy * dy) / maxD;
        const v = 1 - vignette * d * d;
        r *= v; g *= v; b *= v;
      }

      data[i] = clamp(r);
      data[i + 1] = clamp(g);
      data[i + 2] = clamp(b);
    }
    workCtx.putImageData(src, 0, 0);

    /* 高光泛光：模拟闪光灯下的溢光 */
    bloomCtx.clearRect(0, 0, w, h);
    bloomCtx.filter = 'brightness(1.35) contrast(1.9) blur(' + Math.max(1, Math.round(w / 160)) + 'px)';
    bloomCtx.drawImage(work, 0, 0);
    bloomCtx.filter = 'none';

    /* 合成输出 */
    const out = els.after.getContext('2d');
    out.clearRect(0, 0, w, h);
    if (s.soften > 0.001) {
      out.filter = 'blur(' + (s.soften * 0.9).toFixed(2) + 'px)';
    }
    out.drawImage(work, 0, 0);
    out.filter = 'none';
    out.globalAlpha = 0.18 + s.exposure * 0.35;
    out.globalCompositeOperation = 'screen';
    out.drawImage(bloom, 0, 0);
    out.globalAlpha = 1;
    out.globalCompositeOperation = 'source-over';

    /* 轻微 JPEG 压缩感：轻微降饱和 + 提亮中间调 */
    out.filter = 'saturate(0.94)';
    out.drawImage(els.after, 0, 0, w, h, 0, 0, w, h);
    out.filter = 'none';
  }

  /* ---------- 预设 ---------- */
  function applyPreset(name) {
    if (!PRESETS[name]) return;
    state.preset = name;
    state.settings = { ...PRESETS[name] };
    document.querySelectorAll('.preset').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.preset === name);
    });
    syncOutputs();
    render();
  }

  /* ---------- 滑杆 ---------- */
  function bindSliders() {
    KEYS.forEach((k) => {
      const input = document.querySelector('[data-key="' + k + '"]');
      if (!input) return;
      input.addEventListener('input', () => {
        state.settings[k] = parseFloat(input.value);
        state.preset = 'custom';
        document.querySelectorAll('.preset').forEach((b) => b.classList.remove('is-active'));
        syncOutputs();
        requestRender();
      });
    });
  }
  let rafId = 0;
  function requestRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => { rafId = 0; render(); });
  }

  /* ---------- 对比中线 ---------- */
  function bindSplit() {
    let dragging = false;
    const setSplit = (clientX) => {
      const rect = els.frame.getBoundingClientRect();
      let pct = ((clientX - rect.left) / rect.width) * 100;
      pct = Math.max(2, Math.min(98, pct));
      els.frame.style.setProperty('--split', pct + '%');
      els.split.setAttribute('aria-valuenow', Math.round(pct));
    };
    els.split.addEventListener('pointerdown', (e) => {
      dragging = true;
      els.split.setPointerCapture(e.pointerId);
      setSplit(e.clientX);
    });
    els.split.addEventListener('pointermove', (e) => { if (dragging) setSplit(e.clientX); });
    els.split.addEventListener('pointerup', () => { dragging = false; });
    els.split.addEventListener('keydown', (e) => {
      const cur = parseFloat(els.split.getAttribute('aria-valuenow')) || 50;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const next = Math.max(2, Math.min(98, cur + (e.key === 'ArrowLeft' ? -4 : 4)));
        els.frame.style.setProperty('--split', next + '%');
        els.split.setAttribute('aria-valuenow', String(next));
        e.preventDefault();
      }
    });
  }

  /* ---------- 下载 ---------- */
  function download() {
    if (!state.img) return;
    els.after.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      a.href = URL.createObjectURL(blob);
      a.download = 'ccd-lab-' + ts + '.jpg';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/jpeg', 0.9);
  }

  /* ---------- 拖拽 / 粘贴 ---------- */
  function bindDrop() {
    ['dragenter', 'dragover'].forEach((ev) =>
      els.frame.addEventListener(ev, (e) => {
        e.preventDefault();
        els.frame.classList.add('is-drag');
      })
    );
    ['dragleave', 'drop'].forEach((ev) =>
      els.frame.addEventListener(ev, (e) => {
        e.preventDefault();
        els.frame.classList.remove('is-drag');
      })
    );
    els.frame.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) loadFile(file);
    });
    document.addEventListener('paste', (e) => {
      const item = [...(e.clipboardData ? e.clipboardData.items : [])].find((it) => it.type.startsWith('image/'));
      if (item) loadFile(item.getAsFile());
    });
  }

  /* ---------- 初始化 ---------- */
  function init() {
    bindSliders();
    bindSplit();
    bindDrop();
    els.presets.addEventListener('click', (e) => {
      const btn = e.target.closest('.preset');
      if (btn) applyPreset(btn.dataset.preset);
    });
    els.loadBtn.addEventListener('click', () => els.fileInput.click());
    els.fileInput.addEventListener('change', () => {
      if (els.fileInput.files[0]) loadFile(els.fileInput.files[0]);
      els.fileInput.value = '';
    });
    els.sampleBtn.addEventListener('click', () => loadImage('assets/sample-street.jpg', 'SAMPLE_STREET.JPG'));
    els.downloadBtn.addEventListener('click', download);
    els.resetBtn.addEventListener('click', () => applyPreset(state.preset === 'custom' ? 'day' : state.preset));
    syncOutputs();
    setState('STANDBY / 待机');

    /* ---------- 自检模式：index.html?test=1 时自动跑一张示例并输出统计 ---------- */
    if (/[?&]test=1/.test(location.search)) {
      const runTest = () => {
        prepare();
        render();
        const ctx = els.after.getContext('2d');
        const d = ctx.getImageData(0, 0, els.after.width, els.after.height).data;
        let r = 0, g = 0, b = 0, n = 0, h = 0;
        for (let i = 0; i < d.length; i += 4 * 97) {
          r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
          h = (h * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) >>> 0;
        }
        els.testOut.hidden = false;
        els.testOut.textContent = JSON.stringify({
          ok: true,
          width: els.after.width,
          height: els.after.height,
          mean: [Math.round(r / n), Math.round(g / n), Math.round(b / n)],
          hash: h,
          preset: state.preset,
        });
        setState('TEST / 自检完成');
      };
      applyPreset('day');
      loadImage('assets/sample-street.jpg', 'SAMPLE_STREET.JPG');
      const timer = setInterval(() => {
        if (state.img) { clearInterval(timer); setTimeout(runTest, 120); }
      }, 80);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
