"use strict";

// ---------- Состояние ----------
const state = {
  original: [], edges: [], vertices: [],
  matrix: ident(), opMatrix: ident(),
  yaw: -0.6, pitch: 0.35, dist: 18,
};

function ident() {
  return [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];
}

const $ = id => document.getElementById(id);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const num = id => parseFloat($(id).value) || 0;

// ---------- Подготовка canvas ----------
function fit(canvas) {
  const r = canvas.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  canvas.width = Math.round(r.width * d);
  canvas.height = Math.round(r.height * d);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return { ctx, w: r.width, h: r.height };
}

function arrow(ctx, x0, y0, x1, y1, color) {
  ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0), s = 8;
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - s * Math.cos(a - 0.4), y1 - s * Math.sin(a - 0.4));
  ctx.lineTo(x1 - s * Math.cos(a + 0.4), y1 - s * Math.sin(a + 0.4));
  ctx.closePath(); ctx.fill();
}

// ---------- 3D-вид (перспектива, камера вокруг начала координат) ----------
function project(p, w, h) {
  const [x, y, z] = p, cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
  const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
  const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
  const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
  const zc = z2 + state.dist;
  if (zc < 0.3) return null;
  const f = Math.min(w, h) * 1.1, k = f / zc;
  return [w / 2 + x1 * k, h / 2 - y2 * k, zc];
}

function line3d(ctx, a, b, w, h) {
  const p = project(a, w, h), q = project(b, w, h);
  if (!p || !q) return;
  ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
}

function draw3d() {
  const { ctx, w, h } = fit($("main3d"));
  const bg = ctx.createRadialGradient(w / 2, h * 0.45, 20, w / 2, h / 2, Math.max(w, h) * 0.7);
  bg.addColorStop(0, "#1a2750"); bg.addColorStop(1, "#080c18");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  // сетка Oxz, затухающая к краям
  ctx.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    ctx.strokeStyle = `rgba(110,150,255,${Math.max(0.06, 0.4 - Math.abs(i) / 8 * 0.34)})`;
    line3d(ctx, [i, 0, -8], [i, 0, 8], w, h);
    line3d(ctx, [-8, 0, i], [8, 0, i], w, h);
  }
  // оси со свечением
  const axes = [[[9,0,0], "X", "--x"], [[0,9,0], "Y", "--y"], [[0,0,9], "Z", "--z"]];
  ctx.font = "bold 14px sans-serif";
  for (const [end, name, c] of axes) {
    const o = project([0,0,0], w, h), e = project(end, w, h);
    if (!o || !e) continue;
    ctx.shadowColor = css(c); ctx.shadowBlur = 8;
    arrow(ctx, o[0], o[1], e[0], e[1], css(c));
    ctx.fillText(name, e[0] + 6, e[1] - 6);
    ctx.shadowBlur = 0;
    for (let t = 1; t <= 8; t++) {
      const tp = project(end.map(v => v ? t : 0), w, h);
      if (tp) { ctx.beginPath(); ctx.arc(tp[0], tp[1], 2, 0, 7); ctx.fill(); }
    }
  }
  // ось вращения
  if ($("showAxis").checked) {
    const P = [num("px"), num("py"), num("pz")], d = [num("dx"), num("dy"), num("dz")];
    const L = Math.hypot(...d);
    if (L > 1e-9) {
      ctx.strokeStyle = "#ffc247"; ctx.shadowColor = "#ffc247"; ctx.shadowBlur = 10;
      ctx.setLineDash([6, 4]); ctx.lineWidth = 1.6;
      line3d(ctx, P.map((v, i) => v - d[i] / L * 9), P.map((v, i) => v + d[i] / L * 9), w, h);
      ctx.setLineDash([]); ctx.shadowBlur = 0;
    }
  }
  // полупрозрачные грани, от дальних к ближним
  const V = state.vertices, n = V.length / 2, idx = [...Array(n).keys()];
  const faces = [idx, idx.map(i => i + n)];
  for (let i = 0; i < n; i++) faces.push([i, (i + 1) % n, n + (i + 1) % n, n + i]);
  const items = faces.map((f, k) => {
    const pts = f.map(i => project(V[i], w, h));
    if (pts.some(p => !p)) return null;
    return { pts, k, z: pts.reduce((s, p) => s + p[2], 0) / pts.length };
  }).filter(Boolean).sort((a, b) => b.z - a.z);
  for (const it of items) {
    ctx.beginPath();
    it.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.closePath();
    const hue = it.k < 2 ? 200 : 190 + (it.k - 2) * 22;
    ctx.fillStyle = `hsla(${hue},95%,62%,${it.k < 2 ? 0.2 : 0.14})`;
    ctx.fill();
  }
  // неоновый каркас: цвет зависит от глубины
  ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.shadowBlur = 12;
  for (const [i, j] of state.edges) {
    const p = project(V[i], w, h), q = project(V[j], w, h);
    if (!p || !q) continue;
    const t = Math.max(0, Math.min(1, ((p[2] + q[2]) / 2 - (state.dist - 4)) / 8));
    ctx.strokeStyle = ctx.shadowColor = `hsl(${185 + t * 120},100%,${72 - t * 8}%)`;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // вершины
  V.forEach((v, i) => {
    const p = project(v, w, h); if (!p) return;
    ctx.fillStyle = "#fff"; ctx.shadowColor = "#4de1ff"; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    if ($("showIdx").checked) { ctx.fillStyle = css("--muted"); ctx.font = "11px sans-serif"; ctx.fillText(i, p[0] + 6, p[1] - 6); }
  });
}

// ---------- Ортографические проекции ----------
function drawOrtho(id, ia, ib, la, lb, ca, cb) {
  const { ctx, w, h } = fit($(id));
  const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.75);
  g.addColorStop(0, "#16224a"); g.addColorStop(1, "#080c18");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  let R = 6;
  for (const v of state.vertices) R = Math.max(R, Math.abs(v[ia]) * 1.15, Math.abs(v[ib]) * 1.15);
  R = Math.ceil(R);
  const k = Math.min(w, h) / 2 / (R + 1), cx = w / 2, cy = h / 2;
  const X = a => cx + a * k, Y = b => cy - b * k;
  ctx.strokeStyle = css("--line"); ctx.lineWidth = 1;
  for (let i = -R; i <= R; i++) {
    ctx.beginPath(); ctx.moveTo(X(i), Y(-R)); ctx.lineTo(X(i), Y(R)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(-R), Y(i)); ctx.lineTo(X(R), Y(i)); ctx.stroke();
  }
  arrow(ctx, X(-R), Y(0), X(R + 0.7), Y(0), css(ca));
  arrow(ctx, X(0), Y(-R), X(0), Y(R + 0.7), css(cb));
  ctx.font = "bold 13px sans-serif";
  ctx.fillStyle = css(ca); ctx.fillText(la, X(R + 0.7) - 12, Y(0) - 8);
  ctx.fillStyle = css(cb); ctx.fillText(lb, X(0) + 8, Y(R + 0.7) + 10);
  ctx.strokeStyle = "#7df9ff"; ctx.shadowColor = "#4de1ff"; ctx.shadowBlur = 10; ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (const [i, j] of state.edges) {
    const p = state.vertices[i], q = state.vertices[j];
    ctx.moveTo(X(p[ia]), Y(p[ib])); ctx.lineTo(X(q[ia]), Y(q[ib]));
  }
  ctx.stroke(); ctx.shadowBlur = 0;
}

// ---------- Матрицы ----------
function showMatrix(id, m) {
  $(id).innerHTML = m.map(r => "<tr>" + r.map(v => `<td>${(Math.abs(v) < 5e-10 ? 0 : v).toFixed(3)}</td>`).join("") + "</tr>").join("");
}

function render() {
  draw3d();
  drawOrtho("pXY", 0, 1, "x", "y", "--x", "--y");
  drawOrtho("pXZ", 0, 2, "x", "z", "--x", "--z");
  drawOrtho("pYZ", 1, 2, "y", "z", "--y", "--z");
  showMatrix("mTotal", state.matrix);
  showMatrix("mOp", state.opMatrix);
}

// ---------- Взаимодействие с API ----------
async function applyOp(type) {
  const op = { type };
  if (type === "scale") Object.assign(op, { x: num("sx"), y: num("sy"), z: num("sz") });
  if (type === "translate") Object.assign(op, { x: num("tx"), y: num("ty"), z: num("tz") });
  if (type === "rotate") Object.assign(op, {
    point: [num("px"), num("py"), num("pz")],
    axis: [num("dx"), num("dy"), num("dz")], angle: num("ang"),
  });
  $("error").textContent = "";
  try {
    const r = await fetch("/api/transform", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matrix: state.matrix, operation: op }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Проверьте введённые значения");
    state.matrix = data.matrix; state.opMatrix = data.op_matrix; state.vertices = data.vertices;
    render();
  } catch (e) { $("error").textContent = e.message; }
}

async function init() {
  const m = await (await fetch("/api/model")).json();
  state.original = m.vertices; state.edges = m.edges; state.vertices = m.vertices.map(v => v.slice());
  render();
}

document.querySelectorAll("button[data-op]").forEach(b => b.addEventListener("click", () => applyOp(b.dataset.op)));
$("reset").addEventListener("click", () => {
  state.matrix = ident(); state.opMatrix = ident();
  state.vertices = state.original.map(v => v.slice()); $("error").textContent = ""; render();
});
["showAxis", "showIdx", "auto", "px", "py", "pz", "dx", "dy", "dz"].forEach(id => $(id).addEventListener("input", render));

// Управление камерой
const cv = $("main3d"); let drag = null;
cv.addEventListener("pointerdown", e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
cv.addEventListener("pointerup", () => drag = null);
cv.addEventListener("pointermove", e => {
  if (!drag) return;
  state.yaw += (e.clientX - drag[0]) * 0.01;
  state.pitch = Math.max(-1.5, Math.min(1.5, state.pitch + (e.clientY - drag[1]) * 0.01));
  drag = [e.clientX, e.clientY]; render();
});
cv.addEventListener("wheel", e => {
  e.preventDefault();
  state.dist = Math.max(6, Math.min(50, state.dist * (e.deltaY > 0 ? 1.08 : 0.92))); render();
}, { passive: false });
window.addEventListener("resize", render);
$("auto").addEventListener("input", () => { if ($("auto").checked) requestAnimationFrame(spin); });
function spin() {
  if (!$("auto").checked) return;
  if (!drag) { state.yaw += 0.006; draw3d(); }
  requestAnimationFrame(spin);
}
init();
