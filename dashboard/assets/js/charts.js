/* ===================================================================
   Mini chart library - khong can thu vien ngoaii (offline-safe)
   Ho tro: line (nhieu series), bar ngang, donut/progress ring
   =================================================================== */
(function (global) {
  "use strict";

  const FONT = '10px "Nunito", "Segoe UI", sans-serif';
  const GRID = "rgba(17,17,17,.10)";
  const AXIS = "#8A8371";

  function dpr() { return global.devicePixelRatio || 1; }

  function setup(canvas) {
    const ratio = dpr();
    const w = canvas.clientWidth || canvas.width;
    const h = canvas.clientHeight || Number(canvas.getAttribute("height")) || 200;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function niceMax(value) {
    if (value <= 0) return 10;
    const exp = Math.pow(10, Math.floor(Math.log10(value)));
    const frac = value / exp;
    let mult;
    if (frac <= 1) mult = 1;
    else if (frac <= 2) mult = 2;
    else if (frac <= 5) mult = 5;
    else mult = 10;
    return mult * exp;
  }

  /* ---------------------------------------------------------- line */
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{labels:string[], series:{name:string,color:string,data:number[]}[], min?:number, max?:number, yLabel?:string}} cfg
   */
  function lineChart(canvas, cfg) {
    const { ctx, w, h } = setup(canvas);
    const pad = { l: 38, r: 12, t: 12, b: 22 };
    const iw = w - pad.l - pad.r;
    const ih = h - pad.t - pad.b;
    const series = cfg.series || [];
    const labels = cfg.labels || [];
    if (!series.length || !ih) return;

    let min = cfg.min != null ? cfg.min : Infinity;
    let max = cfg.max != null ? cfg.max : -Infinity;
    if (cfg.min == null || cfg.max == null) {
      series.forEach(s => s.data.forEach(v => {
        if (v == null) return;
        if (cfg.min == null && v < min) min = v;
        if (cfg.max == null && v > max) max = v;
      }));
    }
    if (!isFinite(min)) min = 0;
    if (!isFinite(max)) max = 1;
    if (max - min < 1e-6) max = min + 1;
    const padY = (max - min) * 0.12;
    min -= padY; max += padY;
    if (min < 0 && cfg.min == null) min = 0;

    const x = i => pad.l + (labels.length <= 1 ? iw / 2 : (iw * i) / (labels.length - 1));
    const y = v => pad.t + ih - ((v - min) / (max - min)) * ih;

    // grid + Y labels
    ctx.font = FONT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const val = min + ((max - min) * i) / steps;
      const py = Math.round(y(val)) + 0.5;
      ctx.strokeStyle = GRID;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(w - pad.r, py); ctx.stroke();
      ctx.fillStyle = AXIS;
      ctx.fillText(Math.round(val) + (cfg.unit || ""), pad.l - 6, py);
    }

    // X labels
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const stepX = Math.max(1, Math.ceil(labels.length / 7));
    labels.forEach((lb, i) => {
      if (i % stepX !== 0 && i !== labels.length - 1) return;
      ctx.fillStyle = AXIS;
      ctx.fillText(lb, x(i), pad.t + ih + 6);
    });

    // series
    series.forEach(s => {
      const pts = s.data.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
      if (pts.length < 1) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      if (s.fill !== false && pts.length > 1) {
        const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ih);
        grad.addColorStop(0, s.color + "40");
        grad.addColorStop(1, s.color + "00");
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pad.t + ih);
        pts.forEach(p => ctx.lineTo(p[0], p[1]));
        ctx.lineTo(pts[pts.length - 1][0], pad.t + ih);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
      const last = pts[pts.length - 1];
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(last[0], last[1], 3, 0, Math.PI * 2); ctx.fill();
    });
  }

  /* ------------------------------------------------------------ bar */
  /** @param {{items:{label:string,value:number,color?:string}[]}} cfg */
  function barChart(canvas, cfg) {
    const { ctx, w, h } = setup(canvas);
    const items = (cfg.items || []).slice(0, 8);
    if (!items.length) return;
    const pad = { l: 84, r: 30, t: 6, b: 6 };
    const iw = w - pad.l - pad.r;
    const max = niceMax(Math.max.apply(null, items.map(i => i.value)) || 1);
    const rowH = (h - pad.t - pad.b) / items.length;

    ctx.font = FONT;
    items.forEach((it, i) => {
      const cy = pad.t + rowH * i + rowH / 2;
      const bw = Math.max(2, (it.value / max) * iw);

      ctx.fillStyle = AXIS;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const label = it.label.length > 13 ? it.label.slice(0, 12) + "..." : it.label;
      ctx.fillText(label, pad.l - 7, cy);

      ctx.fillStyle = "rgba(17,17,17,.08)";
      roundRect(ctx, pad.l, cy - rowH / 2 + 3, iw, rowH - 6, 4);
      ctx.fill();

      const grad = ctx.createLinearGradient(pad.l, 0, pad.l + bw, 0);
      grad.addColorStop(0, it.color || "#111111");
      grad.addColorStop(1, (it.color || "#111111") + "aa");
      ctx.fillStyle = grad;
      roundRect(ctx, pad.l, cy - rowH / 2 + 3, bw, rowH - 6, 4);
      ctx.fill();

      ctx.fillStyle = "#111111";
      ctx.textAlign = "left";
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.fillText(it.value, pad.l + bw + 5, cy);
      ctx.font = FONT;
    });
  }

  /* ---------------------------------------------------------- ring */
  /** @param {{value:number, total:number, color:string, track?:string}} cfg */
  function ringChart(canvas, cfg) {
    const { ctx, w, h } = setup(canvas);
    const cx = w / 2, cy = h / 2;
    const r = Math.min(w, h) / 2 - 11;
    const total = cfg.total || 100;
    const pct = Math.max(0, Math.min(100, (cfg.value / total) * 100 || 0));
    const start = -Math.PI / 2;

    ctx.lineWidth = 13;
    ctx.lineCap = "round";
    ctx.strokeStyle = cfg.track || "rgba(17,17,17,.12)";
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, cfg.color);
    grad.addColorStop(1, cfg.color + "66");
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + (pct / 100) * Math.PI * 2);
    ctx.stroke();

    // ticks
    ctx.lineWidth = 1;
    ctx.strokeStyle = GRID;
    for (let i = 0; i <= 10; i++) {
      const a = start + (i / 10) * Math.PI * 2;
      const inner = i % 5 === 0 ? r - 19 : r - 16;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
      ctx.stroke();
    }
    return pct;
  }

  /* ------------------------------------------------------- sparkline */
  function sparkline(canvas, values, color) {
    const { ctx, w, h } = setup(canvas);
    const vals = (values || []).filter(v => v != null);
    if (vals.length < 2) return;
    const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    const span = max - min || 1;
    ctx.beginPath();
    vals.forEach((v, i) => {
      const px = (w * i) / (vals.length - 1);
      const py = h - ((v - min) / span) * (h - 2) - 1;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  global.Charts = { line: lineChart, bar: barChart, ring: ringChart, spark: sparkline };
})(window);
