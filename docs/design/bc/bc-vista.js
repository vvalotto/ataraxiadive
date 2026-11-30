/*
 * Renderer de las páginas de arquitectura de un BC. Lee window.BCDATA[BC_ID] (bc-datos.js) y dibuja
 * dos vistas del mismo modelo: hexagonal (puertos y adaptadores) y en capas (pila con inversión de dependencia).
 */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const D = window.BCDATA, B = D[BC_ID];
  const IDX = D.orden.indexOf(BC_ID);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const COLOR_PERSIST = { "Event Sourcing": "#ffd479", "CRUD": "#9fb4ff" };
  const COLOR_TIPO = { "Core Domain": "#ff9f43", "Supporting": "#5fd38a", "Generic": "#98a1b8" };

  // ---------------------------------------------------------------- cabecera
  const prev = D.orden[(IDX + D.orden.length - 1) % D.orden.length], next = D.orden[(IDX + 1) % D.orden.length];
  document.title = "BC " + B.nombre + " · arquitectura";
  document.getElementById("cab").innerHTML = `
    <div class="migas"><a href="index.html">← Todos los bounded contexts</a><a href="${prev}.html">‹ ${esc(D[prev].nombre)}</a><a href="${next}.html">${esc(D[next].nombre)} ›</a><a href="../mapa-bc-dependencias.html">Mapa de dependencias entre BC</a></div>
    <h1>BC ${esc(B.nombre)} <span class="insig" style="background:${COLOR_TIPO[B.tipo]}">${esc(B.tipo)}</span><span class="insig" style="background:${COLOR_PERSIST[B.persist]}">${esc(B.persist)}</span></h1>
    <p>${esc(B.resumen)}</p>
    <p><b>Evidencia en el código:</b> ${esc(B.evidencia)}</p>`;

  const NOMBRE_VISTA = { hex: "Hexagonal (puertos y adaptadores)", capas: "En capas (propuesta)" };
  const vistasEl = document.getElementById("vistas");
  vistasEl.innerHTML = '<span style="color:var(--suave)">Vista:</span>';
  ["hex", "capas"].forEach(v => {
    const b = document.createElement("button");
    b.textContent = NOMBRE_VISTA[v] + (B.vista === v ? " · recomendada" : "");
    b.onclick = () => mostrar(v);
    b.dataset.v = v; vistasEl.appendChild(b);
  });

  document.getElementById("notas").innerHTML = (B.notas || []).map(n => `<div class="nota"><b class="tit">${n.t}</b>${n.h}</div>`).join("");

  // ---------------------------------------------------------------- primitivas SVG
  const svg = document.getElementById("lienzo");
  const el = (tag, attrs, padre) => { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); (padre || svg).appendChild(e); return e; };
  const txt = (t, attrs, padre) => { const e = el("text", attrs, padre); e.textContent = t; return e; };
  const hex = (cx, cy, W, H) => `${cx},${cy - H} ${cx + W},${cy - H / 2} ${cx + W},${cy + H / 2} ${cx},${cy + H} ${cx - W},${cy + H / 2} ${cx - W},${cy - H / 2}`;
  const ajustar = (t, ancho, base, min) => {
    let size = Math.min(base, ancho / (t.length * 0.6));
    if (size >= min) return { t, size };
    const max = Math.floor(ancho / (min * 0.6));
    return { t: t.slice(0, Math.max(3, max - 1)) + "…", size: min };
  };

  // ---------------------------------------------------------------- modelo de nodos (compartido por las dos vistas)
  let nodos, porId, aristas, grupoNodos, grupoAristas, capaRel, sel = null;

  function nuevoNodo(id, cls, t, s, x, y, w, h, d) { const n = { id, cls, t, s, x, y, w, h, d: d || {} }; nodos.push(n); porId[id] = n; return n; }

  function construirNodos(layout) {
    nodos = []; porId = {}; aristas = [];
    const L = layout;
    B.actores.forEach((a, i) => nuevoNodo(a.id, "ext", a.t, a.s, L.actor(i).x, L.actor(i).y, L.actor(i).w, L.actor(i).h, { desc: a.d, kind: "actor externo" }));
    B.conductores.forEach((c, i) => nuevoNodo(c.id, "adp" + (c.warn ? " warn" : ""), c.t, c.s, L.cond(i).x, L.cond(i).y, L.cond(i).w, L.cond(i).h, { file: c.file, desc: c.d, items: c.items, warn: c.warn, kind: "adaptador conductor" }));
    nuevoNodo("pin_cmd", "port", B.entrada.cmd.t, B.entrada.cmd.s, L.pin(0).x, L.pin(0).y, L.pin(0).w, L.pin(0).h, { desc: "Puerto de entrada de escritura. Cada Command es un dataclass y su *Handler es el caso de uso: no hay interfaz abstracta separada.", kind: "puerto de entrada (implícito)" });
    nuevoNodo("pin_qry", "port", B.entrada.qry.t, B.entrada.qry.s, L.pin(1).x, L.pin(1).y, L.pin(1).w, L.pin(1).h, { desc: B.consultas.length ? "Puerto de entrada de lectura. Cada Query devuelve un DTO." : "Este BC no tiene casos de uso de lectura.", kind: "puerto de entrada (implícito)" });
    B.comandos.forEach((g, i) => nuevoNodo(g.id, "app" + (g.warn ? " warn" : ""), g.t, g.s, L.cmd(i).x, L.cmd(i).y, L.cmd(i).w, L.cmd(i).h, { file: g.file, desc: g.d, items: g.items, uses: g.uses, warn: g.warn, entrada: "pin_cmd", kind: "casos de uso (escritura)" }));
    B.consultas.forEach((g, i) => nuevoNodo(g.id, "app" + (g.warn ? " warn" : ""), g.t, g.s, L.qry(i).x, L.qry(i).y, L.qry(i).w, L.qry(i).h, { file: g.file, desc: g.d, items: g.items, uses: g.uses, warn: g.warn, entrada: "pin_qry", kind: "casos de uso (lectura)" }));
    B.dominio.forEach((g, i) => nuevoNodo(g.id, "dom" + (g.warn ? " warn" : ""), g.t, g.s, L.dom(i).x, L.dom(i).y, L.dom(i).w, L.dom(i).h, { file: g.file, desc: g.d, items: g.items, warn: g.warn, kind: "dominio" }));
    B.puertos.forEach((r, i) => {
      const hook = r.p.kind === "hook";
      nuevoNodo(r.p.id, "port" + (hook ? " hook" : "") + (r.p.warn ? " warn" : ""), r.p.t, r.p.s, L.puerto(i).x, L.puerto(i).y, L.puerto(i).w, L.puerto(i).h, { file: r.p.file || "domain/ports/", desc: r.p.d, warn: r.p.warn, kind: hook ? "puerto de salida (callable inyectado)" : "puerto de salida" });
      nuevoNodo(r.a.id, "adp" + (r.a.warn ? " warn" : ""), r.a.t, r.a.s, L.adap(i).x, L.adap(i).y, L.adap(i).w, L.adap(i).h, { file: r.a.file, desc: r.a.d, warn: r.a.warn, impl: r.p.id, kind: "adaptador conducido" });
      aristas.push([r.p.id, r.a.id, "impl"]);
    });
    // externos: filas consecutivas con la misma clave comparten un nodo
    let i = 0;
    while (i < B.puertos.length) {
      const k = B.puertos[i].x; let j = i;
      while (j + 1 < B.puertos.length && B.puertos[j + 1].x === k) j++;
      const e = B.externos[k], pos = L.externo(i, j);
      nuevoNodo("x_" + k + "_" + i, "ext" + (e.warn ? " warn" : ""), e.t, e.s, pos.x, pos.y, pos.w, pos.h, { desc: e.d, cyl: e.cyl, warn: e.warn ? "Dependencia con otro bounded context o con una base ajena." : null, kind: "externo" });
      for (let r = i; r <= j; r++) aristas.push([B.puertos[r].a.id, "x_" + k + "_" + i, ""]);
      i = j + 1;
    }
    // conexiones fijas del lado conductor
    const primero = B.conductores[0].id;
    B.actores.forEach(a => aristas.push([a.id, primero, ""]));
    aristas.push([primero, "pin_cmd", ""], [primero, "pin_qry", ""]);
  }

  // ---------------------------------------------------------------- layout hexagonal
  const CX = 880, CY = 480;
  function layoutHex() {
    const nA = B.actores.length, nC = B.conductores.length, nCmd = B.comandos.length, nQ = B.consultas.length, nD = B.dominio.length, nP = B.puertos.length;
    const rows = Math.ceil(nD / 2);
    return {
      W: 1760, H: 960,
      actor: i => ({ x: 20, y: CY - (nA * 72 - 16) / 2 + i * 72, w: 150, h: 56 }),
      cond: i => ({ x: 195, y: CY - (nC * 66 - 10) / 2 + i * 66, w: 150, h: 56 }),
      pin: i => ({ x: 356, y: i === 0 ? CY - 58 : CY + 10, w: 108, h: 48 }),
      cmd: i => ({ x: 530, y: CY - (nCmd * 58 - 10) / 2 + i * 58, w: 140, h: 48 }),
      qry: i => ({ x: 1090, y: CY - (Math.max(nQ, 1) * 60 - 12) / 2 + i * 60 + 5, w: 140, h: 48 }),
      dom: i => { const col = i < rows ? 0 : 1, r = col === 0 ? i : i - rows; return { x: col === 0 ? 700 : 890, y: CY - (rows * 45 - 11) / 2 + r * 45, w: 180, h: 34 }; },
      puerto: i => ({ x: 1292, y: CY - (nP * 42 - 2) / 2 + i * 42, w: 116, h: 40 }),
      adap: i => ({ x: 1420, y: CY - (nP * 42 - 2) / 2 + i * 42, w: 150, h: 40 }),
      externo: (i, j) => { const y0 = CY - (nP * 42 - 2) / 2; return { x: 1600, y: y0 + i * 42, w: 140, h: (j - i) * 42 + 40 }; }
    };
  }
  function fondoHex() {
    el("polygon", { points: hex(CX, CY, 470, 430), fill: "var(--hex-out)", stroke: "var(--port)", "stroke-width": 3 });
    el("polygon", { points: hex(CX, CY, 360, 330), fill: "var(--hex-mid)", stroke: "var(--app)", "stroke-width": 2.5 });
    el("polygon", { points: hex(CX, CY, 200, 190), fill: "var(--hex-dom)", stroke: "var(--dom)", "stroke-width": 2.5 });
    const rot = (t, x, y, c) => txt(t, { x, y, "text-anchor": "middle", class: "capa-t", fill: c });
    rot("Dominio", CX, 340, "var(--dom)"); rot("Aplicación", CX, 210, "var(--app)"); rot("Puertos · frontera del hexágono", CX, 95, "var(--port)");
    const col = (t, x, y) => txt(t, { x, y, "text-anchor": "middle", class: "col-t" });
    col("ACTORES", 95, 245); col("CONDUCTORES", 270, 245); col("ENTRADA", 410, 245); col("SALIDA", 1350, 245); col("CONDUCIDOS", 1495, 245); col("EXTERNOS", 1670, 245);
    [["adaptadores", 270], ["puertos", 410], ["puertos", 1350], ["adaptadores", 1495]].forEach(([t, x]) => txt(t, { x, y: 262, "text-anchor": "middle", class: "col-t", "font-size": 10 }));
    txt("Casos de uso · escritura", { x: 600, y: 308, "text-anchor": "middle", class: "col-t", "font-size": 11 });
    if (B.consultas.length) txt("Casos de uso · lectura", { x: 1160, y: 368, "text-anchor": "middle", class: "col-t", "font-size": 11 });
  }

  // ---------------------------------------------------------------- layout en capas
  function layoutCapas() {
    const BX = 150, BW = 1560, GAP = 16;
    const nP = B.puertos.length;
    const wP = Math.min(150, Math.floor((BW - 40) / nP) - 10), hP = 56;
    const filaX = (n, w, gap) => i => BX + (BW - (n * w + (n - 1) * gap)) / 2 + i * (w + gap);
    const px = i => filaX(nP, wP, 10)(i);
    const nCmd = B.comandos.length, nQ = B.consultas.length, nD = B.dominio.length, nC = B.conductores.length, nA = B.actores.length;
    const y = {}; let cur = 20;
    y.act = cur; cur += 56 + 40;
    y.api = cur; y.apiH = 112; cur += y.apiH + 36;
    y.app = cur; y.appH = (nQ ? 190 : 110); cur += y.appH + 36;
    y.dom = cur; y.domH = 96 + 40 + 96; cur += y.domH + 36;
    y.inf = cur; y.infH = 118; cur += y.infH + 36;
    y.ext = cur; y.extH = 112; cur += y.extH + 30;
    const wDom = Math.min(190, Math.floor((BW - 60) / nD) - 12);
    return {
      W: 1760, H: cur, y, BX, BW,
      actor: i => ({ x: filaX(nA, 220, 20)(i), y: y.act, w: 220, h: 56 }),
      cond: i => ({ x: filaX(nC, 230, 20)(i), y: y.api + 38, w: 230, h: 60 }),
      pin: i => ({ x: -999, y: -999, w: 1, h: 1 }),
      cmd: i => ({ x: filaX(nCmd, 230, 16)(i), y: y.app + 38, w: 230, h: 56 }),
      qry: i => ({ x: filaX(nQ, 230, 16)(i), y: y.app + 112, w: 230, h: 56 }),
      dom: i => ({ x: filaX(nD, wDom, 12)(i), y: y.dom + 34, w: wDom, h: 56 }),
      puerto: i => ({ x: px(i), y: y.dom + 140, w: wP, h: hP }),
      adap: i => ({ x: px(i), y: y.inf + 40, w: wP, h: hP + 12 }),
      externo: (i, j) => ({ x: px(i), y: y.ext + 38, w: px(j) + wP - px(i), h: 60 })
    };
  }
  function fondoCapas(L) {
    const y = L.y, BX = L.BX, BW = L.BW;
    const banda = (nombre, y0, h, fill, stroke) => {
      el("rect", { x: BX, y: y0, width: BW, height: h, rx: 14, fill: `var(${fill})`, stroke: `var(${stroke})`, "stroke-width": 2 });
      const t = txt(nombre, { x: BX + 12, y: y0 + 22, class: "capa-t", fill: `var(${stroke})` });
      return t;
    };
    banda("Presentación · API", y.api, y.apiH, "--b-api", "--api");
    banda("Aplicación · casos de uso", y.app, y.appH, "--b-app", "--app");
    banda("Dominio", y.dom, y.domH, "--b-dom", "--dom");
    banda("Infraestructura · adaptadores", y.inf, y.infH, "--b-inf", "--adp");
    banda("Externos", y.ext, y.extH, "--b-ext", "--ext");
    txt("Actores", { x: BX + 12, y: y.act + 33, class: "col-t" });
    txt("Comandos", { x: BX + 14, y: y.app + 66, class: "col-t", "font-size": 11, transform: `rotate(0)` });
    if (B.consultas.length) txt("Consultas", { x: BX + 14, y: y.app + 140, class: "col-t", "font-size": 11 });
    // franja de puertos dentro del dominio
    el("rect", { x: BX + 10, y: y.dom + 106, width: BW - 20, height: 118, rx: 10, fill: "none", stroke: "var(--port)", "stroke-width": 2, "stroke-dasharray": "8 5" });
    txt("Puertos de salida: interfaces que define el dominio", { x: BX + 22, y: y.dom + 126, class: "col-t", fill: "var(--port)", "font-size": 11 });
    // flechas de dependencia entre bandas
    const flecha = (x, y1, y2, etiqueta, dash) => {
      el("path", { d: `M${x},${y1} L${x},${y2}`, stroke: "var(--suave)", "stroke-width": 2.4, fill: "none", "stroke-dasharray": dash || "", "marker-end": "url(#fl)" });
      if (etiqueta) txt(etiqueta, { x: x + 10, y: (y1 + y2) / 2 + 4, class: "col-t", "font-size": 11 });
    };
    flecha(BX - 40, y.act + 56, y.api - 2, "usa");
    flecha(BX - 40, y.api + y.apiH, y.app - 2, "");
    flecha(BX - 40, y.app + y.appH, y.dom - 2, "");
    el("path", { d: `M${BX - 40},${y.inf + 40} L${BX - 40},${y.dom + y.domH}`, stroke: "var(--port)", "stroke-width": 2.4, fill: "none", "stroke-dasharray": "6 4", "marker-end": "url(#fl2)" });
    txt("implementa", { x: BX - 112, y: y.inf - 8, class: "col-t", "font-size": 11, fill: "var(--port)" });
    txt("La infraestructura depende del dominio (inversión de dependencia)", { x: BX + BW - 12, y: y.inf + 22, "text-anchor": "end", class: "col-t", "font-size": 11 });
  }

  // ---------------------------------------------------------------- dibujo
  function dibujar(vista) {
    svg.replaceChildren();
    const L = vista === "hex" ? layoutHex() : layoutCapas();
    svg.setAttribute("viewBox", `0 0 ${L.W} ${L.H}`);
    const defs = el("defs");
    [["fl", "var(--suave)"], ["fl2", "var(--port)"]].forEach(([id, c]) => { const m = el("marker", { id, viewBox: "0 0 10 10", refX: 8, refY: 5, markerUnits: "userSpaceOnUse", markerWidth: 14, markerHeight: 14, orient: "auto" }, defs); el("path", { d: "M0,0 L10,5 L0,10 z", fill: c }, m); });
    if (vista === "hex") fondoHex(); else fondoCapas(L);
    construirNodos(L);
    // conectores fijos
    grupoAristas = el("g");
    aristas.forEach(([a, b, tipo]) => {
      const A = porId[a], Bn = porId[b]; if (!A || !Bn || A.x < -500 || Bn.x < -500) return;
      let d;
      if (vista === "hex") {
        const izq = A.x < Bn.x, x1 = izq ? A.x + A.w : A.x, y1 = A.y + A.h / 2, x2 = izq ? Bn.x : Bn.x + Bn.w, y2 = Bn.y + Bn.h / 2;
        d = `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
      } else {
        const abajo = A.y < Bn.y, x1 = A.x + A.w / 2, y1 = abajo ? A.y + A.h : A.y, x2 = Bn.x + Bn.w / 2, y2 = abajo ? Bn.y : Bn.y + Bn.h;
        d = `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`;
      }
      const p = el("path", { d, class: "conector " + (tipo || ""), }, grupoAristas); p.dataset.a = a; p.dataset.b = b;
    });
    capaRel = el("g");
    // nodos
    grupoNodos = el("g");
    nodos.forEach(n => {
      if (n.x < -500) return;
      const g = el("g", { class: "nodo " + n.cls, tabindex: 0 }, grupoNodos); n.g = g;
      if (n.d.cyl) {
        const r = 9; el("path", { d: `M${n.x},${n.y + r} a${n.w / 2},${r} 0 0 1 ${n.w},0 v${n.h - 2 * r} a${n.w / 2},${r} 0 0 1 -${n.w},0 z` }, g);
        el("path", { d: `M${n.x},${n.y + r} a${n.w / 2},${r} 0 0 0 ${n.w},0`, fill: "none" }, g);
      } else el("rect", { x: n.x, y: n.y, width: n.w, height: n.h, rx: 9 }, g);
      const cy = n.y + n.h / 2, tt = ajustar(n.t, n.w - 10, 13.5, 9.5);
      txt(tt.t, { x: n.x + n.w / 2, y: cy - (n.s ? 3 : -4), "text-anchor": "middle", class: "t", "font-size": tt.size.toFixed(1) }, g);
      if (n.s) { const ss = ajustar(n.s, n.w - 10, 11, 8.5); txt(ss.t, { x: n.x + n.w / 2, y: cy + 11, "text-anchor": "middle", class: "s", "font-size": ss.size.toFixed(1) }, g); }
      if (n.cls.includes("warn")) txt("⚠", { x: n.x + n.w - 6, y: n.y + 13, "text-anchor": "end", fill: "var(--warn)", "font-size": 12 }, g);
      g.addEventListener("click", ev => { ev.stopPropagation(); seleccionar(n.id); });
      g.addEventListener("keydown", ev => { if (ev.key === "Enter") seleccionar(n.id); });
    });
    svg.onclick = () => seleccionar(null);
    sel = null; aplicar(); cerrarPanel();
  }

  // ---------------------------------------------------------------- selección
  const panel = document.getElementById("detalle"), principal = document.getElementById("principal");
  const NOMBRE_CAPA = { dom: "Dominio", app: "Aplicación", port: "Puerto", adp: "Adaptador", ext: "Externo" };
  function relacionados(id) {
    const n = porId[id], set = new Set([id]);
    (n.d.uses || []).forEach(u => porId[u] && set.add(u)); if (n.d.entrada) set.add(n.d.entrada); if (n.d.impl) set.add(n.d.impl);
    nodos.forEach(m => { if ((m.d.uses || []).includes(id) || m.d.impl === id || m.d.entrada === id) set.add(m.id); });
    aristas.forEach(([a, b]) => { if (a === id) set.add(b); if (b === id) set.add(a); });
    return set;
  }
  function aplicar() {
    const rel = sel ? relacionados(sel) : null;
    nodos.forEach(n => { if (!n.g) return; n.g.classList.toggle("sel", n.id === sel); n.g.classList.toggle("dim", !!rel && !rel.has(n.id)); });
    grupoAristas.querySelectorAll(".conector").forEach(c => c.classList.toggle("dim", !!rel && !(rel.has(c.dataset.a) && rel.has(c.dataset.b))));
    capaRel.replaceChildren();
    if (!sel) return;
    const curva = (a, b) => {
      const A = porId[a], Bn = porId[b]; if (!A || !Bn || A.x < -500 || Bn.x < -500) return;
      const x1 = A.x + A.w / 2, y1 = A.y + A.h / 2, x2 = Bn.x + Bn.w / 2, y2 = Bn.y + Bn.h / 2, arriba = (y1 + y2) / 2 < CY ? -1 : 1;
      const capas = vistaActual === "capas";
      el("path", { d: capas ? `M${x1},${A.y + A.h} C${x1},${(A.y + A.h + Bn.y) / 2} ${x2},${(A.y + A.h + Bn.y) / 2} ${x2},${Bn.y}` : `M${x1},${y1} Q${(x1 + x2) / 2},${(y1 + y2) / 2 + arriba * 70} ${x2},${y2}`, class: "relacion" }, capaRel);
    };
    const n = porId[sel];
    (n.d.uses || []).forEach(u => curva(sel, u));
    nodos.forEach(m => { if ((m.d.uses || []).includes(sel)) curva(m.id, sel); });
  }
  function cerrarPanel() { panel.style.display = "none"; principal.classList.remove("con-panel"); }
  window.seleccionar = function (id) {
    sel = id; aplicar();
    if (!id) { cerrarPanel(); return; }
    const n = porId[id];
    let h = '<button onclick="seleccionar(null)">×</button>';
    h += `<h2>${esc(n.t)}</h2><div class="meta">${NOMBRE_CAPA[n.cls.split(" ")[0]]}${n.d.kind ? " · " + esc(n.d.kind) : ""}${n.d.file ? "<br>" + esc(n.d.file) : ""}</div>`;
    if (n.d.desc) h += `<div>${esc(n.d.desc)}</div>`;
    if (n.d.items) h += `<h3>Componentes</h3><ul>${n.d.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`;
    const usa = (n.d.uses || []).map(u => porId[u]).filter(Boolean);
    if (usa.length) h += `<h3>Depende de (puertos)</h3><ul>${usa.map(u => `<li><a onclick="seleccionar('${u.id}')">${esc(u.t)}</a></li>`).join("")}</ul>`;
    const usado = nodos.filter(m => (m.d.uses || []).includes(id));
    if (usado.length) h += `<h3>Usado por (casos de uso)</h3><ul>${usado.map(m => `<li><a onclick="seleccionar('${m.id}')">${esc(m.t)}</a></li>`).join("")}</ul>`;
    if (n.d.impl) h += `<h3>Implementa</h3><ul><li><a onclick="seleccionar('${n.d.impl}')">${esc(porId[n.d.impl].t)}</a></li></ul>`;
    const impl = nodos.filter(m => m.d.impl === id);
    if (impl.length) h += `<h3>Implementado por</h3><ul>${impl.map(m => `<li><a onclick="seleccionar('${m.id}')">${esc(m.t)}</a></li>`).join("")}</ul>`;
    if (n.d.warn) h += `<div class="aviso">⚠ ${esc(n.d.warn)}</div>`;
    panel.innerHTML = h; panel.style.display = "block"; principal.classList.add("con-panel");
  };

  let vistaActual = null;
  function mostrar(v) {
    vistaActual = v;
    vistasEl.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
    document.getElementById("leyenda").innerHTML = v === "hex"
      ? `<span><i style="border-color:var(--dom)"></i>Dominio</span><span><i style="border-color:var(--app)"></i>Aplicación</span><span><i style="border-color:var(--port)"></i>Puertos</span><span><i style="border-color:var(--adp)"></i>Adaptadores</span><span><i style="border-color:var(--ext);border-style:dashed"></i>Externo</span><span><i style="border-color:var(--warn);border-style:dashed"></i>Desviación</span><span>Izquierda: lo que maneja al BC · derecha: lo que el BC maneja</span>`
      : `<span><i style="border-color:var(--api)"></i>Presentación</span><span><i style="border-color:var(--app)"></i>Aplicación</span><span><i style="border-color:var(--dom)"></i>Dominio</span><span><i style="border-color:var(--port)"></i>Puertos (borde punteado)</span><span><i style="border-color:var(--adp)"></i>Infraestructura</span><span><i style="border-color:var(--ext);border-style:dashed"></i>Externo</span><span><i style="border-color:var(--warn);border-style:dashed"></i>Desviación</span><span>Las flechas bajan: cada capa usa la de abajo, salvo la infraestructura, que implementa los puertos del dominio</span>`;
    dibujar(v);
  }
  mostrar(B.vista);
})();
