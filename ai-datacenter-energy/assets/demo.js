/* dcflex live demo: replay the study's simulated facilities hour by hour.
 *
 * Reads assets/demo.json (six of the study's worlds under every controller, hour by hour, written by
 * experiments/export_demo.py) and assets/model.json (the study's summary tables, written by
 * experiments/build_site.py). On load it recomputes every run's 28-day emissions per unit of work
 * from the hourly data. Embedded JSON also supports a local copy opened without a server.
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const MINUS = "\u2212";
  const num = (x, d = 1) => (x == null || !isFinite(x)) ? "–" : x.toFixed(d).replace("-", MINUS);
  const sgn = (x, d = 1) => (x == null || !isFinite(x)) ? "–" : (x >= 0 ? "+" : MINUS) + Math.abs(x).toFixed(d);
  const big = (x) => (x == null || !isFinite(x)) ? "–" : Math.round(x).toLocaleString("en-US").replace("-", MINUS);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SVGNS = "http://www.w3.org/2000/svg";
  const DAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const LAYERS = ["inf", "lv0", "lv1", "lv2", "lv3"];

  let DEMO = null, MODEL = null;
  const state = { world: 0, a: "asap", b: "smpc", week: 2, top: "carbon", vworld: 0 };

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const label = (list, key) => key === "oracle" ? "Perfect-foresight benchmark" :
    (list.find((x) => x.key === key) || { label: key }).label;
  const worldName = (w) => `${DEMO.scenarios[w.scenario]}, facility ${w.rep + 1}`;

  // ------------------------------------------------------------------------------------------
  // the check: recompute 28-day emissions per unit of work from the hourly data
  // ------------------------------------------------------------------------------------------
  function recompute(w, ctrl) {
    const r = w.runs[ctrl], f = DEMO.levels.map((u) => Math.pow(u, w.alpha));
    let carbon = 0, useful = 0;
    for (let h = 0; h < DEMO.hours; h++) {
      carbon += r.kw[h] * w.carbon[h] / 1000;                         // kWh × kg/MWh → kg
      let work = Math.min(w.infer[h], DEMO.n_gpu);
      for (let k = 0; k < f.length; k++) work += r.gpus[k][h] * f[k];
      useful += work;
    }
    return carbon / useful;
  }

  function runCheck() {
    let worst = 0, n = 0, referenceCount = 0;
    for (const w of DEMO.worlds) {
      for (const c of DEMO.controllers) {
        const replay = w.runs[c.key];
        const mine = recompute(w, c.key);
        const hasStudy = Number.isFinite(replay.study_intensity);
        const target = hasStudy ? replay.study_intensity : replay.kpi.intensity;
        if (hasStudy) referenceCount++;
        worst = Math.max(worst, Math.abs(mine / target - 1));
        n++;
      }
    }
    const p = $("check");
    const valid = n > 0 && Number.isFinite(worst) && (referenceCount === 0 || referenceCount === n);
    const ok = valid && worst < 0.0001;
    p.className = "note " + (ok ? "check-ok" : "check-bad");
    const source = referenceCount ? "study results" : "exported replay totals";
    const delta = worst > 0 && worst < 0.000001 ? "less than 0.0001%" : num(100 * worst, 4) + "%";
    p.textContent = valid ? (ok ? "Replay check passed. " : "Replay check failed. ") +
      `The browser used the rounded hourly data from all ${n} runs to recompute emissions per unit of work. ` +
      `The largest relative difference from the ${source} was ${delta}.` :
      "The replay check could not verify every run. Check the exported hourly data and totals.";
  }

  // ------------------------------------------------------------------------------------------
  // 1. a week in one facility
  // ------------------------------------------------------------------------------------------
  const W = 960, L = 58, R = 12, PANELS = [[26, 146], [190, 340], [384, 534]];
  const xs = (h) => L + h * (W - L - R) / 168;

  function drawWeek() {
    const w = DEMO.worlds[state.world];
    const svg = $("wk-chart");
    svg.innerHTML = "";
    svg.classList.add("wk");
    const h0 = 24 * 7 * (state.week - 1), H = 168;
    const wLabel = `Week ${state.week}, days ${h0 / 24 + 1} to ${h0 / 24 + 7}`;
    $("wk-week").setAttribute("aria-valuetext", wLabel);
    const top = { carbon: [w.carbon, "Marginal carbon intensity of the grid, kg CO₂/MWh"],
                  price: [w.price, "Electricity price, $/MWh"],
                  temp: [w.temp, "Outside temperature, °C"] }[state.top];
    svg.setAttribute("aria-label", `${worldName(w)}. ${wLabel}. ${top[1]} and accelerators in use for ${label(DEMO.controllers, state.a)} and ${label(DEMO.controllers, state.b)}. Inspect any hour with the slider below the chart.`);
    const series = top[0].slice(h0, h0 + H);
    let lo = Math.min(0, ...series), hi = Math.max(...series);
    hi = hi + 0.06 * (hi - lo || 1);
    // day separators and labels
    for (let d = 0; d <= 7; d++) {
      el("line", { x1: xs(24 * d), x2: xs(24 * d), y1: PANELS[0][0], y2: PANELS[2][1], class: "daysep" }, svg);
      if (d < 7) {
        const day = (h0 / 24) + d;
        const t = el("text", { x: xs(24 * d + 12), y: 552, class: "tick", "text-anchor": "middle" }, svg);
        t.textContent = `${DAY[(day + DEMO.start_weekday) % 7]} · day ${day + 1}`;
      }
    }
    // top panel
    const [y0, y1] = PANELS[0];
    const ys = (v) => y1 - (v - lo) / (hi - lo) * (y1 - y0);
    el("text", { x: L, y: y0 - 10, class: "ptitle" }, svg).textContent = top[1];
    for (const v of niceTicks(lo, hi, 4)) {
      el("line", { x1: L, x2: W - R, y1: ys(v), y2: ys(v), class: "grid" }, svg);
      el("text", { x: L - 6, y: ys(v) + 4, class: "tick", "text-anchor": "end" }, svg).textContent = num(v, 0);
    }
    let d = "";
    series.forEach((v, i) => { d += (i ? "L" : "M") + xs(i).toFixed(1) + "," + ys(v).toFixed(1) + "L" + xs(i + 1).toFixed(1) + "," + ys(v).toFixed(1); });
    el("path", { d, class: "series" }, svg);
    // stacked panels
    [[state.a, PANELS[1]], [state.b, PANELS[2]]].forEach(([ctrl, [p0, p1]]) => {
      const r = w.runs[ctrl];
      const yv = (v) => p1 - v / DEMO.n_gpu * (p1 - p0);
      el("text", { x: L, y: p0 - 10, class: "ptitle" }, svg).textContent = label(DEMO.controllers, ctrl);
      const k = r.kpi;
      el("text", { x: W - R, y: p0 - 10, class: "pnote", "text-anchor": "end" }, svg).textContent =
        `28 days: ${num(1000 * k.intensity, 0)} kg CO₂ and $${num(k.cost_unit, 0)} per 1000 accelerator-hours`;
      for (const v of [0, 500, 1000]) {
        el("line", { x1: L, x2: W - R, y1: yv(v), y2: yv(v), class: "grid" }, svg);
        el("text", { x: L - 6, y: yv(v) + 4, class: "tick", "text-anchor": "end" }, svg).textContent = String(v);
      }
      const cum = new Float64Array(H);
      const layers = [w.infer.slice(h0, h0 + H)].concat(r.gpus.map((g) => g.slice(h0, h0 + H)));
      layers.forEach((vals, li) => {
        let up = "", down = "";
        for (let i = 0; i < H; i++) {
          const b = cum[i], t = b + vals[i];
          up += (i ? "L" : "M") + xs(i).toFixed(1) + "," + yv(t).toFixed(1) + "L" + xs(i + 1).toFixed(1) + "," + yv(t).toFixed(1);
          down = "L" + xs(i + 1).toFixed(1) + "," + yv(b).toFixed(1) + "L" + xs(i).toFixed(1) + "," + yv(b).toFixed(1) + down;
          cum[i] = t;
        }
        el("path", { d: up + down + "Z", class: LAYERS[li] }, svg);
      });
    });
    el("text", { x: 14, y: (PANELS[1][0] + PANELS[2][1]) / 2, class: "axis", transform: `rotate(-90 14 ${(PANELS[1][0] + PANELS[2][1]) / 2})`, "text-anchor": "middle" }, svg).textContent = "accelerators in use";
    // hover
    const hair = el("line", { x1: 0, x2: 0, y1: PANELS[0][0], y2: PANELS[2][1], class: "hair", visibility: "hidden" }, svg);
    const hit = el("rect", { x: L, y: PANELS[0][0], width: W - L - R, height: PANELS[2][1] - PANELS[0][0], class: "hit" }, svg);
    const tip = $("wk-tip");
    const hideTip = () => {
      tip.classList.remove("on");
      hair.setAttribute("visibility", "hidden");
    };
    hideTip();
    const indexAt = (ev) => {
      const box = svg.getBoundingClientRect();
      const sx = (ev.clientX - box.left) / box.width * W;
      return Math.max(0, Math.min(H - 1, Math.floor((sx - L) / (W - L - R) * H)));
    };
    const hourInfo = (i) => {
      const t = h0 + i;
      hair.setAttribute("x1", xs(i + 0.5)); hair.setAttribute("x2", xs(i + 0.5)); hair.setAttribute("visibility", "visible");
      const day = Math.floor(t / 24);
      const row = (ctrl) => {
        const r = w.runs[ctrl], g = r.gpus.map((x) => x[t]), tot = g.reduce((a, b) => a + b, 0);
        const capped = g[0] + g[1] + g[2];
        return `<b>${esc(label(DEMO.controllers, ctrl))}</b>: ${num(tot,1)} training accelerators` +
          (tot ? ` (${num(capped,1)} capped)` : "") + `, ${big(r.kw[t])} kW`;
      };
      return `<b>${DAY[(day + DEMO.start_weekday) % 7]}, day ${day + 1}, ${String(t % 24).padStart(2, "0")}:00</b><br>` +
        `Grid: <b>${num(w.carbon[t], 1)}</b> kg CO₂/MWh, <b>$${num(w.price[t], 0)}</b>/MWh, ${num(w.temp[t], 1)} °C<br>` +
        `Inference: ${num(w.infer[t],1)} accelerators<br>${row(state.a)}<br>${row(state.b)}`;
    };
    const box2 = svg.parentElement;
    const move = (ev) => {
      if (ev.pointerType === "touch") return;
      tip.innerHTML = hourInfo(indexAt(ev));
      const wrap = box2.getBoundingClientRect(), sl = box2.scrollLeft;
      tip.style.maxWidth = Math.min(320, box2.clientWidth) + "px";
      const px = ev.clientX - wrap.left, py = ev.clientY - wrap.top;
      tip.classList.add("on");
      const tw = tip.offsetWidth;
      tip.style.left = sl + Math.max(0, Math.min(wrap.width - tw, px + (px > wrap.width / 2 ? -tw - 14 : 14))) + "px";
      tip.style.top = Math.max(0, Math.min(box2.clientHeight - tip.offsetHeight, py - 20)) + "px";
    };
    hit.addEventListener("pointermove", move);
    const slider = $("wk-hour");
    const inspect = (follow) => {
      const i = +slider.value;
      hideTip();
      $("wk-detail").innerHTML = hourInfo(i);
      slider.setAttribute("aria-valuetext", $("wk-detail").firstElementChild.textContent);
      if (follow) {
        const pos = xs(i + 0.5) / W * svg.clientWidth;
        if (pos < box2.scrollLeft || pos > box2.scrollLeft + box2.clientWidth) box2.scrollLeft = pos - box2.clientWidth / 2;
      }
    };
    hit.addEventListener("pointerleave", () => { hideTip(); if ($("wk-inspect").open) inspect(false); });
    hit.addEventListener("click", (ev) => {
      slider.value = String(indexAt(ev));
      $("wk-inspect").open = true;
      inspect(false);
    });
    slider.oninput = () => inspect(true);
    $("wk-inspect").ontoggle = () => $("wk-inspect").open ? inspect(true) : hideTip();
    if ($("wk-inspect").open) inspect(false);
    // Keep the week range independent of the selected hour.
    $("wk-week-out").textContent = `${state.week} (days ${7 * (state.week - 1) + 1} to ${7 * state.week})`;
    weekTable(w);
  }

  function niceTicks(lo, hi, n) {
    const span = hi - lo, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || 10 * mag;
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v);
    return out;
  }

  function weekTable(w) {
    const A = w.runs[state.a].kpi, B = w.runs[state.b].kpi;
    const rows = [
      ["Emissions per 1000 accelerator-hours of work, kg CO₂", 1000 * A.intensity, 1000 * B.intensity, 0, true],
      ["Electricity cost per 1000 accelerator-hours, $", A.cost_unit, B.cost_unit, 0, true],
      ["Facility energy per accelerator-hour, kWh", A.energy_unit, B.energy_unit, 3, true],
      ["Emissions over 28 days, t CO₂", A.carbon_t, B.carbon_t, 1, true],
      ["Electricity cost over 28 days, $", A.cost, B.cost, 0, true],
      ["Training work done, accelerator-hours at full power", A.work, B.work, 0, false],
      ["Late jobs among those due during the 28 days", 100 * A.late_share, 100 * B.late_share, 2, null, "%"],
      ["Training work done under a power cap", 100 * A.capped_share, 100 * B.capped_share, 0, null, "%"],
      ["Power usage effectiveness (facility ÷ IT energy)", A.pue, B.pue, 3, null],
    ];
    const body = rows.map(([name, a, b, d, lower, unit]) => {
      let ch = "", cls = "";
      if (lower !== null && lower !== undefined) {
        const c = 100 * (b / a - 1);
        ch = sgn(c, 1) + "%";
        if (lower && Math.abs(c) >= 0.05) cls = c < 0 ? "good" : "bad";
      } else {
        ch = sgn(b - a, d) + (unit === "%" ? " points" : "");
      }
      const f = (x) => (d === 0 && Math.abs(x) >= 1000 ? big(x) : num(x, d)) + (unit || "");
      return `<tr><th scope="row">${name}</th><td class="num">${f(a)}</td><td class="num">${f(b)}</td><td class="num ${cls}">${ch}</td></tr>`;
    }).join("");
    $("wk-table").innerHTML = `<table><thead><tr><th>Over the 28 days</th><th class="num">${esc(label(DEMO.controllers, state.a))}</th>` +
      `<th class="num">${esc(label(DEMO.controllers, state.b))}</th><th class="num">Change</th></tr></thead><tbody>${body}</tbody></table>` +
      '<p class="note">Useful work includes inference and training. Some training may carry over beyond day 28. Compare rates per unit of work when the two controllers finish different amounts.</p>';
  }

  // ------------------------------------------------------------------------------------------
  // 2. verification designs
  // ------------------------------------------------------------------------------------------
  function drawForest() {
    const ws = DEMO.worlds.filter((w) => w.verify);
    const w = ws[state.vworld];
    const v = w.verify, des = DEMO.designs;
    const vals = des.flatMap((d) => [v.designs[d.key].lo, v.designs[d.key].hi, v.designs[d.key].estimate]).concat([v.truth, 0]).map((x) => 100 * x);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = Math.max(1, 0.08 * (hi - lo)); lo -= pad; hi += pad;
    const Wf = 760, Lf = 250, Rf = 22, row = 30, top = 24, Hf = top + row * des.length + 36;
    const xs2 = (x) => Lf + (x - lo) / (hi - lo) * (Wf - Lf - Rf);
    const svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${Wf} ${Hf}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Estimates of the change in emissions per unit of work from six verification designs, with 90% intervals, against the true change of ${num(100 * v.truth, 1)}%.`);
    for (const t of niceTicks(lo, hi, 6)) {
      el("line", { x1: xs2(t), x2: xs2(t), y1: top - 6, y2: top + row * des.length, class: t === 0 ? "axis0" : "grid" }, svg);
      el("text", { x: xs2(t), y: top + row * des.length + 16, class: "tick" }, svg).textContent = num(t, 0) + "%";
    }
    el("text", { x: (Lf + Wf - Rf) / 2, y: Hf - 4, class: "axlab" }, svg).textContent = "estimated change in emissions per unit of work";
    el("line", { x1: xs2(100 * v.truth), x2: xs2(100 * v.truth), y1: top - 10, y2: top + row * des.length, class: "truth" }, svg);
    el("text", { x: Math.max(Lf + 52, Math.min(Wf - 62, xs2(100 * v.truth))), y: top - 12, class: "tick" }, svg).textContent = `true change ${num(100 * v.truth, 1)}%`;
    let detailRows = "";
    des.forEach((d, i) => {
      const e = v.designs[d.key], y = top + row * i + row / 2 + 4;
      const miss = !(e.lo <= v.truth && v.truth <= e.hi);
      el("text", { x: Lf - 10, y: y + 4, class: "lab" }, svg).textContent = d.label;
      el("line", { x1: xs2(100 * e.lo), x2: xs2(100 * e.hi), y1: y, y2: y, class: "ci-r" + (miss ? " miss" : "") }, svg);
      el("circle", { cx: xs2(100 * e.estimate), cy: y, r: 5.5, class: "pt-r" + (miss ? " miss" : "") }, svg);
      if (miss) svg.lastChild.previousElementSibling.setAttribute("stroke-dasharray", "5 4");
      detailRows += `<tr><th scope="row">${esc(d.label)}</th><td class="num">${sgn(100 * e.estimate, 2)}%</td>` +
        `<td class="num">${sgn(100 * e.lo, 2)}% to ${sgn(100 * e.hi, 2)}%</td><td>${miss ? "No" : "Yes"}</td></tr>`;
      const t = el("title", {}, svg.lastChild);
      t.textContent = `${d.label}: ${num(100 * e.estimate, 1)}% (90% interval ${num(100 * e.lo, 1)}% to ${num(100 * e.hi, 1)}%)`;
    });
    $("vf-forest").innerHTML = "";
    $("vf-forest").appendChild(svg);
    $("vf-detail-summary").textContent = `Simulated change ${sgn(100 * v.truth, 2)}%. Show the six estimates and intervals`;
    $("vf-detail-table").innerHTML = '<table><thead><tr><th scope="col">Design</th><th scope="col" class="num">Estimate</th>' +
      '<th scope="col" class="num">90% interval</th><th scope="col">Contains true change?</th></tr></thead><tbody>' + detailRows + '</tbody></table>';
  }

  function drawDesignStudy() {
    const s = $("vf-scenario").value;
    const rows = MODEL.designs.filter((r) => r.scenario === s);
    const truth = rows.length ? rows[0].truth : NaN;
    $("vf-table").innerHTML = `<table><thead><tr><th>Design</th><th class="num">Mean error, points</th><th class="num">Typical error (RMSE)</th>` +
      `<th class="num">90% intervals that contain the truth</th><th class="num">Interval width</th><th class="num">Within 2 points</th></tr></thead><tbody>` +
      rows.map((r) => `<tr${r.design === "pod_split" ? ' class="hl"' : ""}><th scope="row">${esc(label(DEMO.designs, r.design))}</th>` +
        `<td class="num">${sgn(r.bias, 1)}</td><td class="num">${num(r.rmse, 1)}</td>` +
        `<td class="num${r.coverage < 80 ? " lowcov" : ""}">${num(r.coverage, 0)}%</td><td class="num">${num(r.width, 1)}</td>` +
        `<td class="num">${num(r.within_2pt, 0)}%</td></tr>`).join("") + "</tbody></table>";
    // strip of every facility's error
    const errs = DEMO.errors[s] || {};
    const des = DEMO.designs;
    const all = des.flatMap((d) => errs[d.key] || []);
    const lim = Math.max(2, ...all.map(Math.abs)) * 1.05;
    const Wf = 760, Lf = 250, Rf = 56, row = 28, top = 8, Hf = top + row * des.length + 34;
    const xs2 = (x) => Lf + (x + lim) / (2 * lim) * (Wf - Lf - Rf);
    const svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${Wf} ${Hf}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "One dot per simulated facility: each design's estimate minus the true change, in percentage points. The table above summarises them.");
    for (const t of niceTicks(-lim, lim, 6)) {
      el("line", { x1: xs2(t), x2: xs2(t), y1: top, y2: top + row * des.length, class: t === 0 ? "axis0" : "grid" }, svg);
      el("text", { x: xs2(t), y: top + row * des.length + 14, class: "tick" }, svg).textContent = sgn(t, 0).replace("+0", "0");
    }
    el("text", { x: (Lf + Wf - Rf) / 2, y: Hf - 4, class: "axlab" }, svg).textContent = "estimate minus true change, percentage points";
    const cov = Object.fromEntries(rows.map((r) => [r.design, r.coverage]));
    des.forEach((d, i) => {
      const e = errs[d.key] || [], y = top + row * i + row / 2;
      el("text", { x: Lf - 10, y: y + 4, class: "lab" }, svg).textContent = d.label;
      e.forEach((x, j) => {
        const jit = ((j * 0.6180339887) % 1 - 0.5) * row * 0.6;
        el("circle", { cx: xs2(x), cy: y + jit, r: 2.6, class: "dot" + (d.key === "pod_split" ? " prop" : "") }, svg);
      });
      if (e.length) {
        const sorted = e.slice().sort((a, b) => a - b);
        const m = (sorted[Math.floor((e.length - 1) / 2)] + sorted[Math.floor(e.length / 2)]) / 2;
        el("line", { x1: xs2(m), x2: xs2(m), y1: y - row * 0.38, y2: y + row * 0.38, class: "med" }, svg);
      }
      el("text", { x: Wf - 4, y: y + 4, class: "cov" }, svg).textContent = cov[d.key] != null ? num(cov[d.key], 0) + "%" : "";
    });
    $("vf-strip").innerHTML = "";
    $("vf-strip").appendChild(svg);
    const n = (errs[des[0].key] || []).length;
    $("vf-note").textContent = `${n} simulated facilities, ${DEMO.scenarios[s]}: the proposed controller's true change in emissions per ` +
      `unit of work averaged ${num(truth, 1)}%. Dots show individual errors, bars mark medians and the right column shows the share of 90% intervals that contain the truth.`;
  }

  // ------------------------------------------------------------------------------------------
  // 3. scale-up illustration
  // ------------------------------------------------------------------------------------------
  function ctrlRow(s, c) { return MODEL.controllers.find((r) => r.scenario === s && r.controller === c); }

  function calcDefaults() {
    const s = $("cc-scenario").value, g = MODEL.grid[s];
    $("cc-ef").value = Math.round(g.carbon);
    $("cc-price").value = Math.round(g.price);
  }

  function calc() {
    const s = $("cc-scenario").value, c = $("cc-ctrl").value, r = ctrlRow(s, c);
    const fields = ["cc-mw", "cc-ef", "cc-price"].map($);
    const errors = [];
    for (const field of fields) {
      const invalid = field.value === "" || !Number.isFinite(field.valueAsNumber) || !field.validity.valid;
      field.setAttribute("aria-invalid", String(invalid));
      if (invalid) {
        const name = field.closest("label").textContent.trim();
        errors.push(`${name} must be between ${field.min} and ${field.max} in steps of ${field.step}.`);
      }
    }
    if (errors.length) {
      $("cc-stats").className = "note check-bad";
      $("cc-stats").textContent = errors.join(" ");
      $("cc-note").textContent = "";
      return;
    }
    const [mw, ef, pr] = fields.map((field) => field.valueAsNumber);
    const mwh = mw * 8760, t0 = mwh * ef / 1000, usd0 = mwh * pr;
    const tC = -t0 * r.carbon_change / 100, tLo = -t0 * r.carbon_change_p90 / 100, tHi = -t0 * r.carbon_change_p10 / 100;
    const uC = -usd0 * r.cost_change / 100, uLo = -usd0 * r.cost_change_p90 / 100, uHi = -usd0 * r.cost_change_p10 / 100;
    const eC = -mwh * r.energy_change / 100;
    const savings = (x, pos, neg) => Math.round(Math.abs(x)) === 0 ? "net change" : x > 0 ? pos : neg;
    const dollars = (x) => (x < -0.5 ? MINUS : "") + "$" + big(Math.abs(x));
    $("cc-stats").className = "stats two";
    $("cc-stats").innerHTML = [
      [big(Math.abs(tC)), `t CO₂ per year ${savings(tC, "avoided", "added")} · ${sgn(r.carbon_change)}% emissions per unit of work. Net savings range from ${big(tLo)} to ${big(tHi)} t.`, true],
      ["$" + big(Math.abs(uC)), `per year ${savings(uC, "saved", "added")} on electricity · ${sgn(r.cost_change)}% cost per unit of work. Net savings range from ${dollars(uLo)} to ${dollars(uHi)}.`, false],
      [big(Math.abs(eC)), `MWh per year ${savings(eC, "saved", "added")} · ${sgn(r.energy_change)}% energy per unit of work.`, false],
      [(r.late_share > 0 && r.late_share < 0.01 ? "&lt;0.01%" : num(r.late_share, 2) + "%"), "of training jobs due in the simulated month were late. Status quo " + num(ctrlRow(s, "asap").late_share, 2) + "%.", false],
    ].map(([v, t, hl]) => `<div class="stat${hl ? " hl" : ""}"><strong>${v}</strong><span>${t}</span></div>`).join("");
    $("cc-note").textContent = `Baseline: ${big(mwh)} MWh, ${big(t0)} t CO₂ and $${big(usd0)} a year at your inputs. ` +
      `The defaults are the simulated grid's average marginal intensity and price in this scenario. The relative changes are ` +
      `means over ${MODEL.reps[s]} simulated facilities with annual useful work held fixed. The ranges span the 10th to 90th percentiles. Negative savings indicate increases.`;
  }

  // ------------------------------------------------------------------------------------------
  // 4. the whole study
  // ------------------------------------------------------------------------------------------
  function drawStudy() {
    const s = $("st-scenario").value;
    const rows = MODEL.controllers.filter((r) => r.scenario === s && r.controller !== "asap");
    const pm = (m, se) => `${sgn(m, 1)}%` +
      (Number.isFinite(se) ? ` <span class="ci">± ${num(1.96 * se, 2)} pp</span>` : "");
    $("st-table").innerHTML = `<table><thead><tr><th>Controller</th><th class="num">Emissions per unit of work</th>` +
      `<th class="num">Cost per unit of work</th><th class="num">Energy per unit of work</th><th class="num">Jobs late</th>` +
      `<th class="num">Share of the perfect-foresight saving</th></tr></thead><tbody>` +
      rows.map((r) => `<tr${r.controller === "smpc" ? ' class="hl"' : ""}${r.controller === "oracle" ? ' class="bench"' : ""}>` +
        `<th scope="row">${esc(label(DEMO.controllers, r.controller))}</th><td class="num">${pm(r.carbon_change, r.carbon_change_se)}</td>` +
        `<td class="num">${pm(r.cost_change, r.cost_change_se)}</td><td class="num">${sgn(r.energy_change, 1)}%</td>` +
        `<td class="num">${(r.late_share > 0 && r.late_share < 0.01 ? "&lt;0.01" : num(r.late_share, 2))}%</td><td class="num">${r.controller === "oracle" ? "–" : num(r.oracle_share, 0) + "%"}</td></tr>`).join("") +
      "</tbody></table>";
    const a = ctrlRow(s, "asap");
    $("st-note").textContent = `${MODEL.reps[s]} simulated months, 28 days each. Changes are against the status quo on the same ` +
      `month. The ± figures are half-widths of approximate 95% Monte Carlo intervals in percentage points (pp). The status quo averaged ${num(1000 * a.intensity, 0)} kg CO₂ and $${num(a.cost_unit, 0)} per 1000 ` +
      `accelerator-hours, with ${num(a.late_share, 2)}% of jobs late. The last column is the median over months ` +
      `of the controller's cut in emissions per unit of work as a share of the perfect-foresight benchmark. This share can exceed 100%.`;
  }

  // ------------------------------------------------------------------------------------------
  function fill(sel, items, value) {
    sel.innerHTML = items.map(([k, t]) => `<option value="${esc(k)}"${k === value ? " selected" : ""}>${esc(t)}</option>`).join("");
  }

  async function init() {
    const status = document.querySelector(".demo .status");
    try {
      const load = async (id, url) => {
        const embedded = $(id);
        if (embedded) return JSON.parse(embedded.textContent);
        const r = await fetch(url);
        if (!r.ok) throw new Error(`${url} returned status ${r.status}`);
        return r.json();
      };
      [DEMO, MODEL] = await Promise.all([load("dcflex-replay", "assets/demo.json"), load("dcflex-study", "assets/model.json")]);
    } catch (err) {
      status.setAttribute("role", "alert");
      status.textContent = location.protocol === "file:" ?
        "Demo data unavailable. Use the self-contained copy or open this site through a local web server." :
        "The demo data could not be loaded (" + err.message + "). Refresh to try again.";
      return;
    }
    status.hidden = true;
    const ctrls = DEMO.controllers.map((c) => [c.key, label(DEMO.controllers, c.key)]);
    const controls = {
      "wk-world": "Replay facility", "wk-a": "First controller", "wk-b": "Second controller",
      "wk-week": "Replay week", "vf-world": "Verification facility", "vf-scenario": "Verification scenario",
      "cc-scenario": "Calculator scenario", "cc-ctrl": "Calculator controller", "st-scenario": "Study scenario"
    };
    for (const [id, name] of Object.entries(controls)) $(id).setAttribute("aria-label", name);
    $("wk-week").value = String(state.week);
    $("wk-top").value = state.top;
    $("wk-chart").parentElement.insertAdjacentHTML("afterend",
      '<details id="wk-inspect"><summary>Inspect an hour by tapping the chart or using the slider</summary>' +
      '<label>Hour of the week<input type="range" id="wk-hour" min="0" max="167" value="0"></label>' +
      '<div class="note" id="wk-detail" aria-live="polite"></div></details>');
    $("vf-forest").insertAdjacentHTML("afterend",
      '<details><summary id="vf-detail-summary"></summary><div class="table-scroll" id="vf-detail-table" aria-live="polite"></div></details>');
    for (const id of ["wk-table", "vf-forest", "vf-strip", "vf-detail-table", "vf-table", "st-table"]) $(id).tabIndex = 0;
    for (const id of ["cc-mw", "cc-ef", "cc-price"]) $(id).required = true;
    // Dismiss the floating tooltip independently of the selected hour.
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        $("wk-tip").classList.remove("on");
        $("wk-chart").querySelector(".hair")?.setAttribute("visibility", "hidden");
      }
    });
    fill($("wk-world"), DEMO.worlds.map((w, i) => [String(i), worldName(w)]), "0");
    fill($("wk-a"), ctrls, state.a);
    fill($("wk-b"), ctrls, state.b);
    $("wk-world").addEventListener("change", (e) => { state.world = +e.target.value; drawWeek(); });
    $("wk-a").addEventListener("change", (e) => { state.a = e.target.value; drawWeek(); });
    $("wk-b").addEventListener("change", (e) => { state.b = e.target.value; drawWeek(); });
    $("wk-top").addEventListener("change", (e) => { state.top = e.target.value; drawWeek(); });
    $("wk-week").addEventListener("input", (e) => { state.week = +e.target.value; drawWeek(); });
    $("tool-week").hidden = false;
    drawWeek();
    runCheck();

    const vw = DEMO.worlds.filter((w) => w.verify);
    if (vw.length) {
      fill($("vf-world"), vw.map((w, i) => [String(i), worldName(w)]), "0");
      $("vf-world").addEventListener("change", (e) => { state.vworld = +e.target.value; drawForest(); });
      const vs = Object.keys(DEMO.errors);
      fill($("vf-scenario"), vs.map((s) => [s, DEMO.scenarios[s]]), vs[0]);
      $("vf-scenario").addEventListener("change", drawDesignStudy);
      $("tool-verify").hidden = false;
      drawForest();
      drawDesignStudy();
    }

    const scen = Object.keys(MODEL.reps);
    fill($("cc-scenario"), scen.map((s) => [s, MODEL.scenarios[s]]), scen[0]);
    fill($("cc-ctrl"), DEMO.controllers.filter((c) => !["asap", "oracle"].includes(c.key)).map((c) => [c.key, c.label]), "smpc");
    calcDefaults();
    $("cc-scenario").addEventListener("change", () => { calcDefaults(); calc(); });
    $("cc-ctrl").addEventListener("change", calc);
    for (const id of ["cc-mw", "cc-ef", "cc-price"]) $(id).addEventListener("input", calc);
    $("tool-calc").hidden = false;
    calc();

    fill($("st-scenario"), scen.map((s) => [s, MODEL.scenarios[s]]), scen[0]);
    $("st-scenario").addEventListener("change", drawStudy);
    $("tool-study").hidden = false;
    drawStudy();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
