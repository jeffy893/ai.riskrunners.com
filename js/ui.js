/* UI layer: reads inputs, calls Core, draws SVG charts and tables. No libraries. */
(function () {
  'use strict';
  const C = window.Core;
  const $ = id => document.getElementById(id);
  const num = id => parseFloat($(id).value);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = (x, d = 2) => (x === Infinity ? '∞' : (x == null || isNaN(x)) ? '–' : Number(x).toFixed(d));
  const money = x => (x < 0 ? '-$' : '$') + Math.abs(Math.round(x)).toLocaleString('en-US');
  const debounce = (fn, ms = 250) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };

  const COL = { red: '#8a1c2b', blue: '#1f4e79', orange: '#d9822b', green: '#2e7d32', grey: '#555', black: '#111', sky: '#2f93e6' };

  /* ---------- tiny SVG chart ---------- */
  function niceStep(span, n) {
    const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
  }
  function chart(o) {
    const narrow = window.innerWidth < 640, W = o.w || (narrow ? 360 : 680), H = o.h || (narrow ? 250 : 270), m = { l: 58, r: 16, t: 14, b: 44 };
    const series = o.series || [], bands = o.bands || [];
    // legend laid out in rows above the plot area
    const legend = [...series, ...bands].filter(s => s.label), lay = []; let lx = m.l, lrow = 0;
    const maxC = Math.max(8, Math.floor((W - m.l - m.r - 42) / 6.1)); legend.forEach(s => { if (s.label.length > maxC) s.label = s.label.slice(0, maxC - 1) + '…'; });
    legend.forEach(s => { const w = 42 + s.label.length * 6.1; if (lx + w > W - m.r && lx > m.l) { lx = m.l; lrow++; } lay.push([s, lx, lrow]); lx += w + 10; });
    if (legend.length) m.t = 16 + (lrow + 1) * 17;
    const pts = []; series.forEach(s => pts.push(...s.pts)); bands.forEach(b => { pts.push(...b.upper, ...b.lower); });
    if (!pts.length) return '';
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]).filter(isFinite);
    let x0 = o.xmin ?? Math.min(...xs), x1 = o.xmax ?? Math.max(...xs);
    let y0 = o.ymin ?? Math.min(...ys), y1 = o.ymax ?? Math.max(...ys);
    if (o.ymax == null) y1 += (y1 - y0) * 0.06 || 1;
    if (x1 === x0) x1 = x0 + 1; if (y1 === y0) y1 = y0 + 1;
    const sx = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r), sy = y => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
    let g = '';
    const ty = niceStep(y1 - y0, 5), tx = niceStep(x1 - x0, narrow ? 4 : 6);
    for (let v = Math.ceil(y0 / ty) * ty; v <= y1 + 1e-9; v += ty) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(v)}" y2="${sy(v)}" stroke="#eee"/><text x="${m.l - 6}" y="${sy(v) + 4}" font-size="11" text-anchor="end">${+v.toPrecision(4)}</text>`;
    for (let v = Math.ceil(x0 / tx) * tx; v <= x1 + 1e-9; v += tx) g += `<text x="${sx(v)}" y="${H - m.b + 16}" font-size="11" text-anchor="middle">${+v.toPrecision(4)}</text>`;
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="#333"/><line x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${H - m.b}" stroke="#333"/>`;
    bands.forEach(b => {
      const d = b.upper.map(p => `${sx(p[0])},${sy(p[1])}`).concat(b.lower.slice().reverse().map(p => `${sx(p[0])},${sy(p[1])}`)).join(' ');
      g += `<polygon points="${d}" fill="${b.color}" opacity="${b.opacity || 0.18}"/>`;
    });
    (o.hlines || []).forEach(h => { g += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(h.y)}" y2="${sy(h.y)}" stroke="${h.color || '#b00'}" stroke-dasharray="5 4"/><text x="${W - m.r - 4}" y="${sy(h.y) - 4}" font-size="11" text-anchor="end" fill="${h.color || '#b00'}">${esc(h.label || '')}</text>`; });
    series.forEach(s => {
      const d = s.pts.filter(p => isFinite(p[1])).map((p, i) => (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1)).join('');
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2}" ${s.dash ? 'stroke-dasharray="' + s.dash + '"' : ''}/>`;
    });
    lay.forEach(([s, x, row]) => {
      const y = 14 + row * 17;
      g += `<line x1="${x}" x2="${x + 22}" y1="${y}" y2="${y}" stroke="${s.color}" stroke-width="3" ${s.dash ? 'stroke-dasharray="5 3"' : ''}/><text x="${x + 27}" y="${y + 4}" font-size="11">${esc(s.label)}</text>`;
    });
    if (o.xlabel) g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" font-size="12" text-anchor="middle">${esc(o.xlabel)}</text>`;
    if (o.ylabel) g += `<text transform="rotate(-90)" x="${-(m.t + H - m.b) / 2}" y="14" font-size="12" text-anchor="middle">${esc(o.ylabel)}</text>`;
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'chart')}">${g}</svg>${o.cap ? `<div class="cap">${o.cap}</div>` : ''}</div>`;
  }
  function density(samples, lo, hi, bins) {
    const w = (hi - lo) / bins, cnt = new Array(bins).fill(0);
    samples.forEach(v => { const k = Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / w))); cnt[k]++; });
    return cnt.map((c, i) => [lo + (i + 0.5) * w, c / samples.length / w]);
  }
  function thin(a, max) { if (a.length <= max) return a; const k = Math.ceil(a.length / max); return a.filter((_, i) => i % k === 0); }
  function table(head, rows, opt) {
    opt = opt || {};
    return `<table class="${opt.cls || ''}"><thead><tr>${head.map((h, i) => `<th class="${i && !opt.left ? 'n' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr class="${r.cls || ''}">${(r.cells || r).map((c, i) => `<td class="${i && !opt.left ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  const cards = a => `<div class="cards">${a.map(c => `<div class="card ${c[3] || ''}"><span>${c[0]}</span><b>${c[1]}</b><span style="text-transform:none;letter-spacing:0">${c[2] || ''}</span></div>`).join('')}</div>`;

  /* ---------- tabs ---------- */
  const renderers = {};
  function show(id) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === id));
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
    if (renderers[id]) renderers[id]();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
  document.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); show(a.dataset.go); }));

  const COL2 = { good: '#2e7d32', poor: '#d9822b', untested: '#555' };
  const pct = x => (100 * x).toFixed(0) + '%';
  const opt = (arr, sel) => arr.map(v => `<option${v === sel ? ' selected' : ''}>${v}</option>`).join('');
  const plain = t => `<div class="callout plain"><b>In plain English</b>${t}</div>`;
  /* ======================= STEP 1: Log4AI schema ======================= */
  const S1 = { v: '1.0' };
  function buildRecord() {
    const v = $('s1v').value, g = id => $(id).value.trim();
    const rec = { trace_id: 'tr-0001', span_id: 'sp-0001', tenant: 'demo-tenant', time: '2026-11-27T18:52:00Z', schema: 'log4ai/' + v, severity: g('s1sev'), event: g('s1ev'),
      model: { vendor: g('s1ven'), name: g('s1mn'), version: g('s1mv') } };
    if (v === '1.1') rec.region = 'us-east';
    if (g('s1from') !== '-') { rec.state = { from: g('s1from'), to: g('s1to') }; if (rec.state.to === '-') rec.state.to = ''; }
    if (g('s1ca')) rec.correction = { action: g('s1ca'), policy: g('s1cp') };
    if (g('s1hd') !== '-') rec.human = { id: 'u-17', role: g('s1hr') === '-' ? '' : g('s1hr'), decision: g('s1hd') };
    if (g('s1hr') !== '-' && !rec.human) rec.human = { id: 'u-17', role: g('s1hr') };
    const body = JSON.stringify(rec);
    rec.integrity = { prev_hash: '0'.repeat(64), hash: C.sha256(body) };
    return rec;
  }
  function drawS1() {
    const v = $('s1v').value, rec = buildRecord(), errs = C.validate(rec, v);
    $('s1json').textContent = JSON.stringify(rec, null, 2);
    $('s1val').innerHTML = errs.length ? `<div class="callout warn"><b>${errs.length} problem${errs.length > 1 ? 's' : ''} found</b><ul>${errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>` : '<div class="callout ok"><b>Valid</b>This record passes every Log4AI ' + v + ' rule. A reader in any tool can interpret it the same way.</div>';
  }
  function drawFields() {
    const v = $('s1v').value, fs = C.fieldsFor(v);
    $('s1tbl').innerHTML = `<div class="tscroll"><table class="compact"><thead><tr><th>Field</th><th>Group</th><th>Type</th><th>Req.</th><th>Since</th><th>Meaning</th></tr></thead><tbody>${fs.map(f => `<tr class="${f.since !== '1.0' ? 'ok' : ''}"><td><code>${f.path.replace(/([._])/g, '$1<wbr>')}</code></td><td>${f.group}</td><td>${f.type}</td><td>${f.required ? 'yes' : ''}</td><td>${f.since}</td><td>${f.meaning}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function drawEvo() {
    const kind = $('evk').value, path = $('evp').value.trim(), req = $('evr').checked;
    const r = C.checkEvolution(C.fieldsFor('1.1'), { kind, path, required: req });
    $('evo').innerHTML = `<div class="callout ${r.ok ? 'ok' : 'warn'}"><b>${r.ok ? 'Allowed' : 'Rejected'}</b>${esc(r.why)}</div>`;
  }
  renderers.t1 = function () {
    if (!$('s1form').dataset.built) {
      const E = C.ENUMS;
      $('s1form').dataset.built = 1;
      $('s1form').innerHTML = `
        <label>Schema version<select id="s1v"><option>1.0</option><option>1.1</option></select></label>
        <label>Event<select id="s1ev">${opt(E.event, 'state_transition')}</select></label>
        <label>Severity<select id="s1sev">${opt(E.severity, 'warn')}</select></label>
        <label>Vendor<input id="s1ven" value="ExampleAI"></label>
        <label>Model name<input id="s1mn" value="example-model"></label>
        <label>Model version<input id="s1mv" value="2026-11-01"></label>
        <label>State from<select id="s1from"><option>-</option>${opt(E.state, 'S3')}</select></label>
        <label>State to<select id="s1to"><option>-</option>${opt(E.state, 'S1')}</select></label>
        <label>Correction action<input id="s1ca" placeholder="e.g. reset_context"></label>
        <label>Correction policy<input id="s1cp" placeholder="e.g. P-114"></label>
        <label>Human role (RACI)<select id="s1hr"><option>-</option>${opt(E.role)}</select></label>
        <label>Human decision<select id="s1hd"><option>-</option>${opt(E.decision)}</select></label>`;
      $('s1form').querySelectorAll('input,select').forEach(el => el.addEventListener('input', () => { drawS1(); if (el.id === 's1v') drawFields(); }));
      $('s1bad').addEventListener('click', () => { $('s1from').value = 'S3'; $('s1to').value = 'S1'; $('s1ca').value = ''; $('s1cp').value = ''; $('s1hd').value = 'override'; $('s1hr').value = '-'; drawS1(); });
      $('s1good').addEventListener('click', () => { $('s1from').value = 'S3'; $('s1to').value = 'S1'; $('s1ca').value = 'reset_context'; $('s1cp').value = 'P-114'; $('s1hd').value = 'approve'; $('s1hr').value = 'A'; drawS1(); });
      ['evk', 'evp', 'evr'].forEach(id => $(id).addEventListener('input', drawEvo));
    }
    drawS1(); drawFields(); drawEvo();
  };
  /* ======================= STEP 2: crosswalk ======================= */
  renderers.t2 = function () {
    const cv = C.coverage(), flt = $('xw').value;
    const rows = C.CROSSWALK.filter(r => flt === 'all' || r.status === flt);
    const bar = `<div class="chart"><svg viewBox="0 0 680 70" role="img" aria-label="coverage bar"><g>
      <rect x="20" y="14" width="${640 * cv.covered / cv.n}" height="26" fill="#2e7d32"/><rect x="${20 + 640 * cv.covered / cv.n}" y="14" width="${640 * cv.partial / cv.n}" height="26" fill="#d9822b"/><rect x="${20 + 640 * (cv.covered + cv.partial) / cv.n}" y="14" width="${640 * cv.gap / cv.n}" height="26" fill="#8a1c2b"/>
      <text x="22" y="62" font-size="12">${cv.covered} covered</text><text x="${20 + 640 * cv.covered / cv.n}" y="62" font-size="12">${cv.partial} partial</text><text x="${20 + 640 * (cv.covered + cv.partial) / cv.n}" y="62" font-size="12">${cv.gap} gaps: what Log4AI must add</text></g></svg><div class="cap">Share of Log4AI field groups already expressible in OpenTelemetry GenAI conventions or W3C PROV.</div></div>`;
    $('o2').innerHTML = cards([['Field groups', cv.n, 'in the Log4AI draft'], ['Covered', cv.covered, 'use as-is', 'good'], ['Partial', cv.partial, 'needs a convention'], ['Gaps', cv.gap, 'new work', 'bad'], ['Coverage score', pct(cv.score), 'covered + ½ partial']]) + bar +
      `<div class="tscroll"><table class="compact"><thead><tr><th>Log4AI field</th><th>OpenTelemetry GenAI</th><th>W3C PROV</th><th>Status</th><th>Note</th></tr></thead><tbody>${rows.map(r => `<tr class="${r.status === 'gap' ? 'hi' : r.status === 'covered' ? 'ok' : ''}"><td><code>${esc(r.field).replace(/([._,])/g, '$1<wbr>')}</code></td><td>${esc(r.otel)}</td><td>${esc(r.prov)}</td><td><b>${r.status}</b></td><td>${esc(r.note)}</td></tr>`).join('')}</tbody></table></div>`;
  };
  /* ======================= STEP 3: estimate P ======================= */
  const TRUE0 = { S1: [0.93, 0.05, 0.02], S2: [0.30, 0.55, 0.15], S3: [0.05, 0.15, 0.80], S3c: [0.60, 0.30, 0.10] };
  function buildTrue() {
    if ($('p3t').dataset.built) return;
    $('p3t').dataset.built = 1;
    const rows = [['S1', 'From S1 (healthy)'], ['S2', 'From S2 (drifting)'], ['S3', 'From S3, no correction'], ['S3c', 'From S3, correction applied']];
    $('p3t').innerHTML = `<table class="fit"><thead><tr><th>True model for the simulator</th><th>→ S1</th><th>→ S2</th><th>→ S3</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[1]}</td>${[0, 1, 2].map(j => `<td><input id="pt_${r[0]}_${j}" type="number" step="0.01" min="0" max="1" value="${TRUE0[r[0]][j]}"></td>`).join('')}</tr>`).join('')}</tbody></table><p class="small">Rows are normalized to sum to 1 when you run it.</p>`;
  }
  const readTrue = () => { const o = {}; Object.keys(TRUE0).forEach(k => { const r = [0, 1, 2].map(j => Math.max(0, parseFloat($(`pt_${k}_${j}`).value) || 0)); const s = r.reduce((a, b) => a + b, 0) || 1; o[k] = r.map(x => x / s); }); return o; };
  renderers.t3 = function () {
    buildTrue();
    const user = C.parseEvents($('p3csv').value); let ev, src, T = null;
    if (user.length >= 30) { ev = user; src = `your log (${user.length} events)`; }
    else { T = readTrue(); ev = C.simulateTraces({ seed: num('p3seed'), traces: Math.round(num('p3n')), steps: Math.round(num('p3k')), q: num('p3q'), P1: T.S1, P2: T.S2, P3: T.S3, P3c: T.S3c }); src = 'synthetic simulation'; }
    const est = C.estimateP(ev), R = est.rows;
    if (est.transitions < 20) { $('o3').innerHTML = '<p class="err">Not enough transitions to estimate anything.</p>'; return; }
    const Gv = C.governedMatrix(est, est.q), Un = C.governedMatrix(est, 0), Fu = C.governedMatrix(est, 1);
    const piG = C.stationary(Gv), piU = C.stationary(Un), recG = C.recovery(Gv), recU = C.recovery(Un);
    const qs = Array.from({ length: 21 }, (_, i) => i / 20), pi3 = qs.map(q => [q, C.stationary(C.governedMatrix(est, q))[2]]), rec3 = qs.map(q => [q, C.recovery(C.governedMatrix(est, q))[1]]);
    const mrow = (name, r) => ({ cls: '', cells: [name, r.n, ...r.p.map((p, j) => `${f(p, 2)} <span class="small">[${f(r.ci[j][0], 2)}, ${f(r.ci[j][1], 2)}]</span>`)] });
    $('o3').innerHTML = `<p class="small">Source: ${src}. ${est.traces} traces, ${est.transitions} observed transitions. Intervals are 95% Wilson; estimates use +1 smoothing.</p>` +
      cards([['Correction logged', pct(est.q), 'of S3 steps (q̂)'], ['Time in S3, as governed', pct(piG[2]), 'long-run share π₃', piG[2] > 0.1 ? 'bad' : 'good'], ['Time in S3, no correction', pct(piU[2]), 'same system, q = 0', 'bad'], ['Recovery from S3, as governed', f(recG[1], 1), 'steps to S1', 'good'], ['Recovery from S3, none', f(recU[1], 1), 'steps to S1']]) +
      `<div class="tscroll"><table class="compact"><thead><tr><th>Estimated row</th><th class="n">Transitions out</th><th>→ S1</th><th>→ S2</th><th>→ S3</th></tr></thead><tbody>${[mrow('From S1', R.S1), mrow('From S2', R.S2), mrow('From S3, no correction', R.S3u), mrow('From S3, correction applied', R.S3c)].map(r => `<tr><td>${r.cells[0]}</td><td class="n">${r.cells[1]}</td><td>${r.cells[2]}</td><td>${r.cells[3]}</td><td>${r.cells[4]}</td></tr>`).join('')}</tbody></table></div>` +
      chart({ series: [{ pts: pi3, color: COL.red, label: 'Long-run share of time in S3' }], xlabel: 'Share of S3 episodes where a correction is applied (q)', ylabel: 'π₃', xmin: 0, xmax: 1, ymin: 0, cap: 'What-if from the estimated rows: how much a better detection and correction policy lowers time spent degraded.' }) +
      chart({ series: [{ pts: rec3, color: COL.blue, label: 'Expected steps from S3 back to S1' }], xlabel: 'Share of S3 episodes where a correction is applied (q)', ylabel: 'Steps', xmin: 0, xmax: 1, ymin: 0, cap: 'Expected recovery time from S3, from the same estimates.' }) +
      `<div class="callout"><b>Reading this</b>The two S3 rows can only be told apart because the log carries a <code>correction</code> field. Without it, both rows collapse into one blended row and you cannot say whether the policy works. This is the case for logging corrections as first-class events. The matrix you estimate is only as good as the state labels in the log: here they are given, and defining S1 to S3 operationally is the harder open problem.</div>`;
  };
  /* ======================= STEP 4: R(t) ======================= */
  const PROF0 = [['Well governed', 3, 0.02, COL2.good], ['Poorly governed', 1.5, 0.25, COL2.poor], ['Untested (no duties)', 0, 0, COL2.untested], ['Poor, then fixed', 1.5, 0.25, '#6a3d9a']];
  const TARGETS = { 'Marketing drafting assistant': 5, 'Customer-facing healthcare assistant': 25, 'Grid or defense control': 60 };
  function buildProf() {
    if ($('p4t').dataset.built) return; $('p4t').dataset.built = 1;
    $('p4t').innerHTML = `<table class="fit"><thead><tr><th>Deployment profile</th><th>Duty events I per day</th><th>Damage-linked breaches N per day</th></tr></thead><tbody>${PROF0.map((p, i) => `<tr><td>${p[0]}${i === 3 ? ' <span class="small">(rates below apply until the fix day)</span>' : ''}</td><td><input id="pi${i}" type="number" step="0.1" min="0" value="${p[1]}"></td><td><input id="pn${i}" type="number" step="0.01" min="0" value="${p[2]}"></td></tr>`).join('')}</tbody></table>`;
    $('p4tg').innerHTML = Object.keys(TARGETS).map(k => `<option value="${k}">${k} (R ≥ ${TARGETS[k]})</option>`).join('');
    $('p4tv').value = TARGETS[$('p4tg').value];
  }
  renderers.t4 = function () {
    buildProf();
    const days = Math.round(num('p4d')), runs = Math.round(num('p4r')), lam = num('p4l'), tname = $('p4tg').value, tgt = num('p4tv') > 0 ? num('p4tv') : TARGETS[tname];
    const sims = PROF0.map((p, i) => C.simulateR(Object.assign({ seed: 100 + i, runs, days, iRate: num('pi' + i), nRate: num('pn' + i), lambda: lam }, i === 3 ? { sw: num('p4sw'), i2: num('p4i2'), n2: num('p4n2') } : {})));
    const bands = sims.map(s => C.bandR(s, [0.1, 0.5, 0.9]));
    const fin = sims.map(s => s.map(r => r[days - 1]));
    const sup = C.superiority(fin[0], fin[1]);
    const tl = { y: tgt, color: '#8a1c2b', label: 'Minimum R for this use: ' + f(tgt, 0) };
    const series = PROF0.slice(0, 3).map((p, i) => ({ pts: thin(bands[i][1], 200), color: p[3], label: p[0] }));
    const bnds = PROF0.slice(0, 2).map((p, i) => ({ upper: thin(bands[i][2], 200), lower: thin(bands[i][0], 200), color: p[3], opacity: 0.16 }));
    const zs = [1, 2, 3].map(i => ({ pts: thin(bands[i][1], 200), color: PROF0[i][3], label: PROF0[i][0] }));
    const zb = [1, 3].map(i => ({ upper: thin(bands[i][2], 200), lower: thin(bands[i][0], 200), color: PROF0[i][3], opacity: 0.18 }));
    const meet = i => fin[i].filter(x => x >= tgt).length / runs;
    $('o4').innerHTML = cards([['Well > poorly governed', pct(sup), 'chance a random well-governed run ends above a random poorly governed one', sup > 0.95 ? 'good' : ''], ['Final R, well governed', f(C.quantile(fin[0], 0.5), 1), 'median'], ['Final R, poorly governed', f(C.quantile(fin[1], 0.5), 1), 'median'], ['Final R, poor then fixed', f(C.quantile(fin[3], 0.5), 1), 'median'], ['Final R, untested', f(C.quantile(fin[2], 0.5), 1), 'λ keeps it at 0, not ∞']]) +
      chart({ series, bands: bnds, hlines: [tl], xlabel: 'Days of operation', ylabel: 'R(t)', xmin: 1, xmax: days, ymin: 0, cap: 'Median R(t) with 10th to 90th percentile bands over ' + runs + ' simulated deployments per profile. Dashed line: the minimum R you chose.' }) +
      chart({ series: zs, bands: zb, hlines: tgt <= 40 ? [tl] : [], xlabel: 'Days of operation', ylabel: 'R(t), zoomed', xmin: 1, xmax: days, ymin: 0, cap: 'The same simulation without the well-governed profile, so the lower curves have their own scale. R rises quickly while duty events pile up faster than breaches, then levels off near I ÷ N. A deployment that is fixed partway (purple) arches up again after the fix day.' }) +
      `<div class="tscroll"><table class="compact"><thead><tr><th>Profile</th><th class="n">Final R, 10th</th><th class="n">Median</th><th class="n">90th</th><th class="n">Meets minimum (${f(tgt, 0)})</th></tr></thead><tbody>${PROF0.map((p, i) => `<tr class="${meet(i) >= 0.9 ? 'ok' : meet(i) < 0.1 ? 'hi' : ''}"><td>${p[0]}</td><td class="n">${f(C.quantile(fin[i], 0.1), 1)}</td><td class="n">${f(C.quantile(fin[i], 0.5), 1)}</td><td class="n">${f(C.quantile(fin[i], 0.9), 1)}</td><td class="n">${pct(meet(i))}</td></tr>`).join('')}</tbody></table></div>` +
      `<div class="callout"><b>Reading this</b>R(t) = ΣI ÷ (ΣN + λ). The minimum R depends on how much harm the use could do: a drafting assistant needs a modest index, grid or defense control needs a very high one. The three preset minimums are placeholders, and you can type your own. The baseline λ stops a deployment with no history from scoring infinity.</div>`;
  };
  /* ======================= STEP 5: managerial influence + hash chain ======================= */
  const LOG0 = ['2026-11-27T18:00Z request tenant=A model=m-3 state=S1', '2026-11-27T18:01Z guardrail tenant=A policy=P-114 result=pass', '2026-11-27T18:03Z state_transition tenant=A S1->S3 detected_by=P-114', '2026-11-27T18:03Z correction tenant=A action=reset_context policy=P-114', '2026-11-27T18:04Z state_transition tenant=A S3->S1', '2026-11-27T18:09Z human_decision tenant=A role=A decision=approve'];
  let published = null;
  function drawInfluence() {
    const a = {}; C.TESTS.forEach(t => t.qs.forEach(q => { a[q[0]] = $('q_' + q[0]).checked ? 1 : 0; }));
    const r = C.influence(a);
    $('o5').innerHTML = `<div class="three">${r.tests.map((t, i) => `<div class="card ${t.pass ? 'good' : 'bad'}"><span>Test ${i + 1}: ${t.name}</span><b>${t.pass ? 'PASS' : 'FAIL'}</b><span style="text-transform:none">${t.pass ? 'No influence found' : esc(t.hits.join(' · '))}</span></div>`).join('')}</div>` +
      `<div class="callout ${r.tradable ? 'ok' : 'warn'}"><b>${r.tradable ? 'May be tradable as a parametric index' : 'Do not trade. Insure conventionally.'}</b>${r.tradable ? 'No test found managerial influence. A market on this index does not let anyone who can steer it profit from the price.' : 'At least one test found managerial influence. Per the paper, this index should not be locked into a futures market. Ordinary insurance, with human adjusters and tort law, still applies.'}</div>`;
  }
  function drawChain() {
    const lines = $('chtxt').value.split('\n').filter(l => l.length), ch = C.buildChain(lines);
    const brk = published ? C.firstBreak(published, lines) : -2;
    $('chout').innerHTML = (published ? (brk === -1 ? '<div class="callout ok"><b>Matches the published anchor</b>Every hash equals the one published to the independent party.</div>' : `<div class="callout warn"><b>Tampering detected at entry ${brk + 1}</b>The chain no longer matches what was published. Every entry from ${brk + 1} onward has a different hash. Rewriting the whole chain does not help the editor either, because the final hash would still differ from the published anchor (${published[published.length - 1].hash.slice(0, 12)}…).</div>`) : '<div class="callout"><b>Not yet anchored</b>Click "Publish anchor" to hand the current chain to an independent party. Then edit any line.</div>') +
      `<div class="tscroll"><table class="compact"><thead><tr><th>#</th><th>Entry</th><th>Hash (first 12)</th></tr></thead><tbody>${ch.map((e, i) => `<tr class="${published && brk >= 0 && i >= brk ? 'hi' : ''}"><td>${i + 1}</td><td>${esc(e.text)}</td><td><code>${e.hash.slice(0, 12)}</code></td></tr>`).join('')}</tbody></table></div>`;
  }
  renderers.t5 = function () {
    if (!$('p5q').dataset.built) {
      $('p5q').dataset.built = 1;
      $('p5q').innerHTML = C.TESTS.map((t, i) => `<div class="panel"><b>Test ${i + 1}. ${t.name}</b><div class="small">${t.ask}</div>${t.qs.map(q => `<label class="chk"><input type="checkbox" id="q_${q[0]}"> ${q[1]}</label>`).join('')}</div>`).join('');
      $('p5preset').innerHTML = '<option value="">Choose an example…</option>' + Object.entries(C.PRESETS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
      $('p5preset').addEventListener('change', () => { const p = C.PRESETS[$('p5preset').value]; if (!p) return; Object.entries(p.a).forEach(([k, v]) => { $('q_' + k).checked = !!v; }); drawInfluence(); });
      $('p5q').addEventListener('change', drawInfluence);
      $('chtxt').value = LOG0.join('\n'); $('chtxt').addEventListener('input', drawChain);
      $('chpub').addEventListener('click', () => { published = C.buildChain($('chtxt').value.split('\n').filter(l => l.length)); drawChain(); });
      $('chreset').addEventListener('click', () => { $('chtxt').value = LOG0.join('\n'); published = null; drawChain(); });
      $('chtamper').addEventListener('click', () => { const l = $('chtxt').value.split('\n'); if (l[3]) l[3] = l[3].replace('action=reset_context', 'action=none'); $('chtxt').value = l.join('\n'); drawChain(); });
    }
    drawInfluence(); drawChain();
  };
  /* ======================= STEP 6: vendor verification ======================= */
  const VEND = {};
  function drawVendor() {
    C.VENDOR_QS.forEach(q => { VEND[q[0]] = { v: $('vq_' + q[0]).value, src: $('vs_' + q[0]).value }; });
    const g = C.vendorGrade(VEND), name = $('vname').value.trim() || 'this vendor';
    $('o6').innerHTML = cards([['Verified', `${g.verified}/${g.n}`, 'answer and a source', 'good'], ['Answer, no source', g.unsourced, 'does not count', g.unsourced ? 'bad' : ''], ['Open', g.open, 'still unknown']]) +
      `<div class="callout ${g.ready ? 'ok' : 'warn'}"><b>${g.ready ? 'Ready to replace the assumption in §3' : 'Not ready'}</b>${g.ready ? `Every question about ${esc(name)} has a sourced answer. The §3 assumptions can be replaced with these facts.` : `Section 3 of the paper stays an assumption for ${esc(name)} until every row has an answer and a source (a document title or URL).`}</div>`;
    C.VENDOR_QS.forEach((q, i) => { const row = g.rows[i]; $('vr_' + q[0]).className = row.status === 'verified' ? 'ok' : row.status === 'unsourced' ? 'hi' : ''; $('vst_' + q[0]).textContent = row.status; });
  }
  renderers.t6 = function () {
    if (!$('p6q').dataset.built) {
      $('p6q').dataset.built = 1;
      $('p6q').innerHTML = `<table><thead><tr><th>Question</th><th>Answer</th><th>Source (document or URL)</th><th>Status</th></tr></thead><tbody>${C.VENDOR_QS.map(q => `<tr id="vr_${q[0]}"><td>${q[1]}<div class="small">${q[2]}</div></td><td><select id="vq_${q[0]}"><option value="unknown">unknown</option><option value="yes">yes</option><option value="no">no</option></select></td><td><input id="vs_${q[0]}" placeholder="e.g. vendor docs, section"></td><td id="vst_${q[0]}">open</td></tr>`).join('')}</tbody></table>`;
      $('p6q').addEventListener('input', drawVendor); $('vname').addEventListener('input', drawVendor);
    }
    drawVendor();
  };
  /* ======================= ORIGINS (2022 MIND outline) ======================= */
  const OSEL = { id: 'owner' };
  function drawOrigins() {
    const items = C.ORIGINS, pos = {
      reputation: [0, -62, 236], data: [0, -8, 236], rent: [0, 46, 236], particle: [0, -195, 236], approach: [-80, 198, 116], romantic: [80, 198, 116]
    };
    const lab = { reputation: 'Reputation-based income security', data: 'Credit-score (data) lobbying', rent: 'Rent ≠ equity', particle: 'Particleized social contract', approach: 'Approachability', romantic: 'Romantic utility' };
    let g = '<circle r="262" fill="#eef5f5" stroke="#12264a" stroke-width="3"/><circle r="150" fill="#fff" stroke="#1d6f86" stroke-width="3"/>';
    g += '<text y="-232" text-anchor="middle" font-size="12" font-weight="700" style="fill:#1d6f86" letter-spacing="2">XENIA · HOSPITALITY</text>';
    g += `<g data-o="owner" style="cursor:pointer"><text y="-110" text-anchor="middle" font-size="12" font-weight="700" style="fill:${OSEL.id === 'owner' ? '#8a1c2b' : '#12264a'}" letter-spacing="1.5" text-decoration="underline">OWNER–MANAGER</text></g>`;
    items.forEach(o => {
      const [x, y, w] = pos[o.id], on = OSEL.id === o.id;
      g += `<g data-o="${o.id}" style="cursor:pointer"><rect x="${x - w / 2}" y="${y - 17}" width="${w}" height="34" rx="17" fill="${on ? '#8a1c2b' : '#fff'}" stroke="${on ? '#8a1c2b' : '#1d6f86'}" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="${w < 160 ? 11.5 : 12.5}" font-weight="600" style="fill:${on ? '#fff' : '#12264a'}">${esc(lab[o.id])}</text></g>`;
    });
    $('o7svg').innerHTML = `<div class="chart"><svg viewBox="-280 -280 560 560" role="img" aria-label="Concentric circles: xenia outside, owner-manager dichotomy inside" style="max-width:560px;margin:0 auto">${g}</svg><div class="cap">The 2022 outline. Select the center label or any concept.</div></div>`;
    $('o7svg').querySelectorAll('[data-o]').forEach(el => el.addEventListener('click', () => { OSEL.id = el.dataset.o; drawOrigins(); }));
    let d;
    if (OSEL.id === 'owner') {
      d = `<h3>Owner–manager dichotomy</h3><p>The owner sets the rules and is absent from daily life. The manager applies them and, when challenged, says "those are the owner's rules, out of my hands." The owner learns how the rules land only through the manager.</p>
        <div class="flow"><span>${C.OWNER_MANAGER.owner}</span><i>sets rules →</i><span>${C.OWNER_MANAGER.manager}</span><i>applies them →</i><span>${C.OWNER_MANAGER.person}</span></div>
        <div class="two"><div class="callout warn"><b>Without a shared log</b>The owner hears about outcomes only from the manager. The person harmed meets only the manager, who points to the owner. Nobody can show what actually happened.</div>
        <div class="callout ok"><b>With Log4AI</b>The log is a direct feedback channel from the day-to-day to the owner. The three managerial-influence tests ask whether the manager can corrupt it.</div></div>
        <p><a href="#" data-go="t5">Open the influence tests →</a></p>`;
    } else {
      const o = items.find(x => x.id === OSEL.id);
      d = `<h3>${esc(o.name)}</h3><p class="small">${o.ring === 'inner' ? 'Inner circle: owner–manager economy' : 'Outer circle: xenia'}</p><div class="two"><div class="callout"><b>The 2022 concern</b>${esc(o.concern)}</div><div class="callout ok"><b>Where it returns in Log4AI</b>${esc(o.log4ai)}</div></div>${o.tab ? `<p><a href="#" data-go="${o.tab}">Open: ${esc(o.go)} →</a></p>` : ''}`;
    }
    $('o7detail').innerHTML = d;
    $('o7detail').querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); show(a.dataset.go); }));
  }
  renderers.t7 = function () {
    drawOrigins();
    if (!$('o7found').dataset.built) {
      $('o7found').dataset.built = 1;
      $('o7found').innerHTML = `<div class="tscroll"><table class="compact"><thead><tr><th>Foundation</th><th>What the author took from it</th><th>How it shapes this paper</th></tr></thead><tbody>${C.FOUNDATIONS.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>`;
    }
  };
  /* ======================= STEP 7: responsibility futures + manufactured negligence ======================= */
  const FPROF = [{ iRate: 3, nRate: 0.02 }, { iRate: 1.5, nRate: 0.25 }, { iRate: 0, nRate: 0 }];
  function drawFutures() {
    const preset = $('f7src').value, gate = C.influence(C.PRESETS[preset].a);
    const n = Math.round(num('f7n')), K = num('f7k'), X = num('f7x') / 100, notional = num('f7not');
    const gateHtml = `<div class="callout ${gate.tradable ? 'ok' : 'warn'}"><b>${gate.tradable ? 'Eligible: settlement can run on the log' : 'Not eligible to trade'}</b>${gate.tradable ? 'All three managerial-influence tests pass for this log source, so the logs can settle the contract without an adjuster.' : 'Failed: ' + gate.tests.filter(t => !t.pass).map(t => esc(t.name.toLowerCase())).join(', ') + '. Under the paper\'s rule, this index is not locked into a market. Ordinary insurance applies.'}</div>`;
    if (!gate.tradable) { $('o8a').innerHTML = gateHtml; return; }
    const mix = [num('f7a'), num('f7b'), num('f7c')];
    const r = C.futuresSim({ seed: 7, profiles: FPROF, mix, n, K, X, days: Math.round(num('f7d')), lambda: num('f7l'), portfolios: 1500, notional });
    const pts = r.hist.map((c, k) => [k / n, c / 1500]);
    const risk = r.pFail > 0.5 ? 'bad' : r.pFail < 0.1 ? 'good' : '';
    $('o8a').innerHTML = gateHtml + cards([['Chance the contract pays', pct(r.pFail), `share of entities with R ≥ ${f(K, 0)} ends below ${pct(X)}`, risk], ['Fair premium', money(r.premium), `on a ${money(notional)} contract`], ['Average share meeting target', pct(r.meanShare), 'across simulated portfolios']]) +
      chart({ series: [{ pts, color: COL.blue, label: 'Chance of each outcome' }], xlabel: `Share of the ${n} entities with R ≥ ${f(K, 0)} at settlement`, ylabel: 'Probability', xmin: 0, xmax: 1, ymin: 0, cap: `Distribution of outcomes across 1,500 simulated portfolios. The contract pays if the outcome lands below ${pct(X)}.` }) +
      `<div class="tscroll"><table class="compact"><thead><tr><th>Entity profile</th><th class="n">Share of portfolio</th><th class="n">Chance one entity reaches R ≥ ${f(K, 0)}</th></tr></thead><tbody>${['Well governed', 'Poorly governed', 'Untested'].map((nm, i) => `<tr><td>${nm}</td><td class="n">${pct(mix[i] / (mix[0] + mix[1] + mix[2] || 1))}</td><td class="n">${pct(r.perProfile[i])}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function drawManip() {
    const K = num('f7k'), notional = num('f7not');
    const m = C.manipulate({ seed: 9, runs: 150, days: Math.round(num('f7d')), iRate: 3, nRate: 0.02, lambda: num('f7l'), extra: num('m7x'), from: num('m7a'), to: num('m7b'), K, cost: num('m7c'), notional });
    const days = Math.round(num('f7d'));
    $('o8b').innerHTML = cards([['Injected events', f(m.meanInjected, 0), 'fake or induced breaches (average)'], ['Cost to the attacker', money(m.cost), `at ${money(num('m7c'))} per event`], ['Target falls below the minimum', pct(m.pUn), `without provenance (clean: ${pct(m.pClean)})`, m.pUn > 0.5 ? 'bad' : ''], ['Attacker profit, no provenance', money(m.profitUnattr), `short position, ${money(notional)} payout`, m.profitUnattr > 0 ? 'bad' : ''], ['Attacker profit, with provenance', money(m.profitAttr), 'events land on the initiator', m.profitAttr > 0 ? 'bad' : 'good']]) +
      chart({ series: [{ pts: thin(m.medClean, 200), color: COL.green, label: 'With provenance' }, { pts: thin(m.medUn, 200), color: COL.red, label: 'No provenance' }], hlines: [{ y: K, color: '#555', label: 'Minimum R' }], xlabel: 'Days', ylabel: 'R(t)', xmin: 1, xmax: days, ymin: 0, cap: 'Median R(t) for one well-governed target. Green: injected events are charged to the attacker. Red: no provenance, so they are charged to the target. A burst between the two chosen days pulls the unprotected index below the minimum.' }) +
      `<div class="callout warn"><b>The quiet part</b>Whoever holds a short position on a responsibility index profits when the index falls. If events can be injected into the target without being traced to their source, the market pays people to manufacture negligence. Log4AI's <code>origin</code> fields close this gap: each event names its initiator and whether that initiator was verified. Unattributable events should not settle contracts.</div>`;
  }
  function drawResponse() {
    const days = Math.round(num('f7d')), mix = [num('f7a'), num('f7b'), num('f7c')];
    const r = C.marketResponse({ seed: 7, n: Math.round(num("f7n")), K: num("f7k"), X: num("f7x") / 100, days, lambda: num("f7l"), portfolios: 1500, notional: num('f7not'), mix, t0: num('r7t0'), lag: num('r7lag'), fixCost: num('r7cost'), i2: num('r7i'), n2: num('r7n') });
    const reach = r.after.pFail < r.before.pFail;
    $('o8c').innerHTML = cards([['Premium with weak entities', money(r.before.premium), `chance of payout ${pct(r.before.pFail)}`, 'bad'], ['Premium after fixing', money(r.after.premium), `chance of payout ${pct(r.after.pFail)}`, 'good'], ['Premium saved', money(r.savings), `${r.nPoor} poor entities`], ['Cost to fix', money(r.cost), `${r.nPoor} × ${money(num('r7cost'))}`], ['Deployer\'s decision', r.fixes ? 'Fix' : 'Do not fix', r.fixes ? `fix lands on day ${r.fixDay}` : 'saving is less than the cost', r.fixes ? 'good' : 'bad']]) +
      chart({ series: [{ pts: thin(r.medPoor, 200), color: COL2.poor, label: 'Poorly governed, no response' }, { pts: thin(r.medFixed, 200), color: '#6a3d9a', label: 'Fixed in response to the market' }], hlines: [{ y: num('f7k'), color: '#8a1c2b', label: 'Minimum R' }], xlabel: 'Days', ylabel: 'R(t)', xmin: 1, xmax: days, ymin: 0, cap: `Median R(t) for one poorly governed entity. The market takes hold on day ${num('r7t0')}, and the fix lands ${num('r7lag')} days later.` }) +
      `<div class="callout ${r.fixes ? 'ok' : 'warn'}"><b>${r.fixes ? 'The price did the work' : 'The price was too low to matter'}</b>${r.fixes ? `Fixing costs ${money(r.cost)} and saves ${money(r.savings)} in premium, so a deployer acting in its own interest fixes. The ${reach ? 'chance of payout falls from ' + pct(r.before.pFail) + ' to ' + pct(r.after.pFail) : 'contract is repriced'}.` : 'When the fix costs more than the premium it saves, the market does not change behavior. Raise the contract size or lower the fix cost to see where the decision flips.'}</div>` +
      `<div class="callout warn"><b>Caution</b>A premium rewards whatever the index measures. A deployer could cut its recorded breaches by hiding them instead of preventing them. That is managerial influence over the measurement (test 2), which is why the log must be tamper-evident and independently anchored.</div>`;
  }
  renderers.t8 = function () {
    if (!$('f7src').dataset.built) {
      $('f7src').dataset.built = 1;
      $('f7src').innerHTML = Object.entries(C.PRESETS).map(([k, v]) => `<option value="${k}"${k === 'anchored' ? ' selected' : ''}>${v.label}</option>`).join('');
      ['f7src', 'f7n', 'f7k', 'f7x', 'f7not', 'f7a', 'f7b', 'f7c', 'f7d', 'f7l'].forEach(id => $(id).addEventListener('input', debounce(() => { drawFutures(); drawManip(); drawResponse(); }, 300)));
      ['r7t0', 'r7lag', 'r7cost', 'r7i', 'r7n'].forEach(id => $(id).addEventListener('input', debounce(drawResponse, 300)));
      ['m7x', 'm7a', 'm7b', 'm7c'].forEach(id => $(id).addEventListener('input', debounce(drawManip, 300)));
    }
    drawFutures(); drawManip(); drawResponse();
  };
  ['p3run', 'p3n', 'p3k', 'p3q', 'p3seed'].forEach(id => { const el = $(id); if (el) el.addEventListener(el.tagName === 'BUTTON' ? 'click' : 'input', debounce(() => renderers.t3(), 300)); });
  $('p3csv').addEventListener('input', debounce(() => renderers.t3(), 400));
  $('p4tg').addEventListener('change', () => { $('p4tv').value = TARGETS[$('p4tg').value]; renderers.t4(); });
  ['p4d', 'p4r', 'p4l', 'p4tv', 'p4sw', 'p4i2', 'p4n2'].forEach(id => $(id).addEventListener('input', debounce(() => renderers.t4(), 300)));
  $('p4t').addEventListener('input', debounce(() => renderers.t4(), 300));
  $('xw').addEventListener('input', () => renderers.t2());
  // Charts choose their size from the screen width, so redraw when the layout class changes (rotation, resize).
  let wasNarrow = window.innerWidth < 640;
  window.addEventListener('resize', debounce(() => {
    const now = window.innerWidth < 640;
    if (now === wasNarrow) return;
    wasNarrow = now;
    const open = document.querySelector('.tab.on');
    if (open && renderers[open.id] && open.id !== 't0') renderers[open.id]();
  }, 300));
  show('t0');
})();
