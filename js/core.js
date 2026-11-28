/* Core model code for the MIND / Log4AI research agenda. No DOM code, so it runs in Node:
   node -e "const C=require('./js/core.js'); console.log(Object.keys(C))" */
(function (root) {
  'use strict';
  const C = {};
  /* ---------- utilities ---------- */
  C.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  C.poisson = function (lam, rnd) {
    if (lam <= 0) return 0;
    if (lam > 30) { const u = Math.sqrt(-2 * Math.log(rnd() || 1e-12)) * Math.cos(2 * Math.PI * rnd()); return Math.max(0, Math.round(lam + Math.sqrt(lam) * u)); }
    const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1;
  };
  C.quantile = function (arr, q) {
    const a = arr.slice().sort((x, y) => x - y); if (!a.length) return NaN;
    const i = (a.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo);
  };
  C.wilson = function (k, n, z) {
    z = z || 1.96; if (!n) return [0, 1]; const p = k / n, d = 1 + z * z / n;
    const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.max(0, c - h), Math.min(1, c + h)];
  };
  /* ---------- SHA-256 (synchronous, for the tamper-evidence demo) ---------- */
  C.sha256 = function (str) {
    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    let b = []; const u = unescape(encodeURIComponent(str));
    for (let i = 0; i < u.length; i++) b.push(u.charCodeAt(i));
    const bl = b.length * 8; b.push(0x80); while (b.length % 64 !== 56) b.push(0);
    for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (bl >>> (i * 8)) & 255);
    const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19], w = new Array(64);
    const rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < b.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = (b[o + 4 * i] << 24) | (b[o + 4 * i + 1] << 16) | (b[o + 4 * i + 2] << 8) | b[o + 4 * i + 3];
      for (let i = 16; i < 64; i++) { const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
      let [a, bb, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & bb) ^ (a & c) ^ (bb & c), t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  };
  C.buildChain = function (lines) {
    let prev = '0'.repeat(64); return lines.map((text, i) => { const hash = C.sha256(prev + '|' + text); const e = { i, text, prev, hash }; prev = hash; return e; });
  };
  /* first index where the edited log no longer matches the published chain; -1 if identical */
  C.firstBreak = function (published, lines) {
    const cur = C.buildChain(lines), n = Math.max(published.length, cur.length);
    for (let i = 0; i < n; i++) if (!published[i] || !cur[i] || published[i].hash !== cur[i].hash) return i; return -1;
  };

  /* ---------- Step 1: Log4AI draft schema ---------- */
  const STATES = ['S1', 'S2', 'S3'];
  C.STATES = STATES;
  C.ENUMS = { state: STATES, severity: ['trace', 'debug', 'info', 'warn', 'error', 'fatal'], event: ['request', 'response', 'tool_call', 'guardrail', 'state_transition', 'correction', 'human_decision', 'harm_report'], role: ['R', 'A', 'C', 'I'], decision: ['approve', 'override', 'escalate', 'none'] };
  /* group, path, type, required, since, meaning */
  C.FIELDS = [
    ['Identity', 'trace_id', 'string', true, '1.0', 'One interaction end to end'],
    ['Identity', 'span_id', 'string', true, '1.0', 'One step inside the trace'],
    ['Identity', 'parent_span_id', 'string', false, '1.0', 'The step that caused this one'],
    ['Identity', 'tenant', 'string', true, '1.0', 'Whose deployment this is'],
    ['Identity', 'time', 'timestamp', true, '1.0', 'When the event happened (UTC)'],
    ['Identity', 'schema', 'string', true, '1.0', 'Schema version this record was written under'],
    ['Identity', 'severity', 'enum', true, '1.0', 'trace, debug, info, warn, error, fatal'],
    ['Identity', 'event', 'enum', true, '1.0', 'What kind of event this is'],
    ['Model', 'model.vendor', 'string', true, '1.0', 'Who operates the model'],
    ['Model', 'model.name', 'string', true, '1.0', 'Model name'],
    ['Model', 'model.version', 'string', true, '1.0', 'Exact version in use'],
    ['Model', 'model.config', 'object', false, '1.0', 'Temperature, tools enabled and similar'],
    ['Model', 'model.system_prompt_hash', 'hash', false, '1.0', 'Hash of the system prompt, not the text'],
    ['Policy', 'policy.ids', 'string[]', false, '1.0', 'Policy objectives in force'],
    ['Policy', 'policy.guardrail', 'string', false, '1.0', 'Guardrail decision, if any'],
    ['Content', 'content.input_ref', 'hash', false, '1.0', 'Reference to the input, stored elsewhere'],
    ['Content', 'content.reasoning_ref', 'hash', false, '1.0', 'Reference to retained reasoning or its summary'],
    ['Content', 'content.output_ref', 'hash', false, '1.0', 'Reference to the output'],
    ['Content', 'content.tool_calls', 'object[]', false, '1.0', 'Tools called, with argument hashes'],
    ['State', 'state.from', 'enum', false, '1.0', 'S1 healthy, S2 untested or drifting, S3 degraded'],
    ['State', 'state.to', 'enum', false, '1.0', 'State after this event'],
    ['State', 'state.detected_by', 'string', false, '1.0', 'Policy or monitor that detected it'],
    ['Correction', 'correction.action', 'string', false, '1.0', 'What was done to return to S1'],
    ['Correction', 'correction.policy', 'string', false, '1.0', 'Policy objective that triggered it'],
    ['Humans', 'human.id', 'string', false, '1.0', 'Human in the loop'],
    ['Humans', 'human.role', 'enum', false, '1.0', 'RACI role: R, A, C or I'],
    ['Humans', 'human.decision', 'enum', false, '1.0', 'approve, override, escalate, none'],
    ['Outcome', 'outcome.harm_report_id', 'string', false, '1.0', 'Link to a damages report'],
    ['Origin', 'origin.initiator', 'string', false, '1.1', 'Who or what started this event (user, agent, external system)'],
    ['Origin', 'origin.attested', 'boolean', false, '1.1', 'Whether the initiator was verified by an independent party'],
    ['Integrity', 'integrity.prev_hash', 'hash', true, '1.0', 'Hash of the previous record in the chain'],
    ['Integrity', 'integrity.hash', 'hash', true, '1.0', 'Hash of this record'],
    ['Identity', 'region', 'string', false, '1.1', 'Added in 1.1 to show a safe, additive change']
  ].map(a => ({ group: a[0], path: a[1], type: a[2], required: a[3], since: a[4], meaning: a[5] }));
  C.fieldsFor = v => C.FIELDS.filter(f => parseFloat(f.since) <= parseFloat(v));
  const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  C.validate = function (rec, version) {
    const errs = [], fields = C.fieldsFor(version || '1.0'), known = new Set(fields.map(f => f.path));
    fields.forEach(f => {
      const v = get(rec, f.path);
      if (v === undefined || v === '') { if (f.required) errs.push(`Missing required field ${f.path}`); return; }
      if (f.type === 'enum') { const key = f.path.split('.').pop(); const list = C.ENUMS[key] || C.ENUMS[f.path.replace('state.', '')]; if (list && !list.includes(v)) errs.push(`${f.path} = "${v}" is not one of ${list.join(', ')}`); }
      if (f.type === 'hash' && !/^[0-9a-f]{64}$/.test(String(v))) errs.push(`${f.path} must be a 64-character hex hash`);
      if (f.type === 'timestamp' && isNaN(Date.parse(v))) errs.push(`${f.path} is not a valid timestamp`);
    });
    const from = get(rec, 'state.from'), to = get(rec, 'state.to');
    if ((from && !to) || (to && !from)) errs.push('state.from and state.to must be given together');
    if (from === 'S3' && to === 'S1' && !get(rec, 'correction.action')) errs.push('A move from S3 to S1 needs correction.action (what returned it to a healthy state?)');
    if (get(rec, 'correction.action') && !get(rec, 'correction.policy')) errs.push('correction.action needs correction.policy (which objective triggered it?)');
    if (get(rec, 'human.decision') && get(rec, 'human.decision') !== 'none' && !get(rec, 'human.role')) errs.push('human.decision needs human.role (RACI)');
    if (rec.schema && String(rec.schema).replace('log4ai/', '') !== String(version || '1.0')) errs.push(`Record says ${rec.schema} but you are validating against log4ai/${version || '1.0'}`);
    return errs;
  };
  /* Rule from the paper: columns are added, never dropped, retyped or redefined. */
  C.checkEvolution = function (oldF, change) {
    const out = { ok: true, why: '' };
    const byPath = Object.fromEntries(oldF.map(f => [f.path, f]));
    if (change.kind === 'add') {
      if (byPath[change.path]) return { ok: false, why: `${change.path} already exists. Adding it again is ambiguous.` };
      if (change.required) return { ok: false, why: 'A new column cannot be required. Old records do not have it and would become invalid.' };
      return { ok: true, why: 'Allowed. Old records stay valid and read as "not recorded" for the new column.' };
    }
    if (!byPath[change.path]) return { ok: false, why: `${change.path} does not exist in this version.` };
    if (change.kind === 'drop') return { ok: false, why: 'Not allowed. Records written under the old schema still contain this column, and readers lose its meaning. Deprecate it instead.' };
    if (change.kind === 'rename') return { ok: false, why: 'Not allowed. A rename is a drop plus an add. Old records and new records stop lining up. Add the new column and deprecate the old one.' };
    if (change.kind === 'retype') return { ok: false, why: 'Not allowed. The same column would hold values of two different types depending on the date.' };
    if (change.kind === 'redefine') return { ok: false, why: 'Not allowed. The column name stays but the meaning changes, so every old record is silently misread. Add a new column for the new meaning.' };
    if (change.kind === 'deprecate') return { ok: true, why: 'Allowed. The column stays readable. New writers stop filling it.' };
    return out;
  };

  /* ---------- Step 2: crosswalk to existing standards ---------- */
  /* status: covered | partial | gap. These mappings are the author's reading of public specs. Verify against current versions. */
  C.CROSSWALK = [
    ['trace_id, span_id, parent_span_id', 'Trace context (core OpenTelemetry)', 'Entity / Activity identifiers', 'covered', 'Same idea: one trace, nested steps.'],
    ['time', 'Span start and end timestamps', 'startedAtTime, endedAtTime', 'covered', ''],
    ['schema', 'Schema URL on telemetry', 'n/a', 'partial', 'OpenTelemetry can name a schema, but it is not stamped per record for audit.'],
    ['tenant', 'Resource attributes', 'Agent (organization)', 'partial', 'Possible with custom resource attributes. No standard name.'],
    ['severity, event', 'Log severity; GenAI operation names', 'Activity type', 'partial', 'AI-specific event kinds (guardrail, state transition, harm report) are not defined.'],
    ['model.vendor, model.name', 'GenAI provider and request/response model attributes', 'Agent (software)', 'covered', ''],
    ['model.version', 'Response model attribute', 'Entity version', 'partial', 'Reports what the vendor returns. No guarantee of an exact, stable version.'],
    ['model.config', 'GenAI request parameters (temperature and similar)', 'Entity attributes', 'covered', ''],
    ['model.system_prompt_hash', 'Opt-in system instruction content', 'Entity with hash', 'partial', 'Content can be captured, but a hash-only reference is not the default.'],
    ['content.input_ref, output_ref', 'Opt-in message content', 'used / wasGeneratedBy', 'partial', 'Content capture is optional and often disabled for privacy. Hash references are not standard.'],
    ['content.tool_calls', 'GenAI tool execution spans', 'used', 'covered', ''],
    ['content.reasoning_ref', 'None known', 'Entity', 'gap', 'No agreed way to record retained reasoning or its summary.'],
    ['policy.ids, policy.guardrail', 'None known', 'Plan (PROV-O)', 'gap', 'PROV has a notion of a plan an activity followed. No AI policy vocabulary.'],
    ['state.from, state.to, state.detected_by', 'None', 'None', 'gap', 'The S1/S2/S3 state model is this paper\'s proposal.'],
    ['correction.action, correction.policy', 'None', 'wasInformedBy (loosely)', 'gap', 'Course correction as a first-class event is new.'],
    ['human.id', 'User or enduser attributes', 'Agent (person)', 'covered', ''],
    ['human.role, human.decision', 'None', 'Association role', 'partial', 'PROV can name an agent\'s role. RACI roles and decisions are not standardized.'],
    ['outcome.harm_report_id', 'None', 'wasInfluencedBy (loosely)', 'gap', 'Linking a record to later damages, causation and duty is new.'],
    ['origin.initiator, origin.attested', 'None', 'wasAttributedTo / wasAssociatedWith', 'partial', 'PROV can attribute an activity to an agent. Verification of the initiator is not standardized.'],
    ['integrity.prev_hash, integrity.hash', 'None', 'None', 'gap', 'Hash chaining and third-party anchoring are not part of either standard.']
  ].map(a => ({ field: a[0], otel: a[1], prov: a[2], status: a[3], note: a[4] }));
  C.coverage = function () {
    const n = C.CROSSWALK.length, c = k => C.CROSSWALK.filter(r => r.status === k).length;
    return { n, covered: c('covered'), partial: c('partial'), gap: c('gap'), score: (c('covered') + 0.5 * c('partial')) / n };
  };

  /* ---------- Step 3: estimate P from logs ---------- */
  /* true model: rows for S1, S2, S3 (no correction) and S3 (corrected). q = share of S3 steps where a correction is applied. */
  C.simulateTraces = function (o) {
    const rnd = C.rng(o.seed), ev = [];
    const draw = row => { const u = rnd(); return u < row[0] ? 0 : u < row[0] + row[1] ? 1 : 2; };
    for (let t = 0; t < o.traces; t++) {
      let s = 0;
      for (let k = 0; k < o.steps; k++) {
        let corrected = 0, row;
        if (s === 2) { corrected = rnd() < o.q ? 1 : 0; row = corrected ? o.P3c : o.P3; } else row = s === 0 ? o.P1 : o.P2;
        ev.push({ trace: t, step: k, state: s, corrected });
        s = draw(row);
      }
    }
    return ev;
  };
  C.parseEvents = function (text) {
    const ev = [];
    text.split(/\n/).forEach(l => {
      const p = l.trim().split(/[,\t; ]+/); if (p.length < 3) return;
      const st = ['S1', 'S2', 'S3'].indexOf(p[2].toUpperCase()); const step = parseFloat(p[1]);
      if (st < 0 || !isFinite(step)) return; ev.push({ trace: p[0], step, state: st, corrected: p[3] === '1' || /^(y|true)/i.test(p[3] || '') ? 1 : 0 });
    }); return ev;
  };
  C.estimateP = function (events) {
    const by = {}; events.forEach(e => (by[e.trace] = by[e.trace] || []).push(e));
    const cnt = { 0: [0, 0, 0], 1: [0, 0, 0], '2u': [0, 0, 0], '2c': [0, 0, 0] }; let s3steps = 0, s3corr = 0, transitions = 0, visits = [0, 0, 0];
    Object.values(by).forEach(a => {
      a.sort((x, y) => x.step - y.step);
      a.forEach((e, i) => { visits[e.state]++; if (e.state === 2) { s3steps++; if (e.corrected) s3corr++; } if (i + 1 < a.length) { transitions++; const key = e.state === 2 ? (e.corrected ? '2c' : '2u') : e.state; cnt[key][a[i + 1].state]++; } });
    });
    const row = c => { const n = c[0] + c[1] + c[2]; return { n, counts: c, p: c.map(x => (x + 1) / (n + 3)), ci: c.map(x => C.wilson(x, n)) }; };
    const R = { S1: row(cnt[0]), S2: row(cnt[1]), S3u: row(cnt['2u']), S3c: row(cnt['2c']) };
    const q = s3steps ? s3corr / s3steps : 0;
    return { rows: R, q, transitions, visits, traces: Object.keys(by).length };
  };
  C.governedMatrix = function (est, q) {
    const R = est.rows, mix = a => a.map((_, j) => (1 - q) * R.S3u.p[j] + q * R.S3c.p[j]);
    return [R.S1.p, R.S2.p, R.S3c.n ? mix(R.S3u.p) : R.S3u.p];
  };
  C.stationary = function (P) {
    let pi = [1 / 3, 1 / 3, 1 / 3]; for (let k = 0; k < 4000; k++) { const n = [0, 0, 0]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n[j] += pi[i] * P[i][j]; pi = n; } return pi;
  };
  C.solve = function (A, b) {
    const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } }
    return M.map((r, i) => r[n] / r[i]);
  };
  /* expected steps to reach S1, starting from S2 and S3 */
  C.recovery = function (P) {
    const A = [[1 - P[1][1], -P[1][2]], [-P[2][1], 1 - P[2][2]]]; return C.solve(A, [1, 1]);
  };

  /* ---------- Step 4: responsibility index R(t) ---------- */
  C.simulateR = function (o) {
    const rnd = C.rng(o.seed), out = [];
    for (let k = 0; k < o.runs; k++) {
      let I = 0, N = 0; const r = [];
      for (let d = 1; d <= o.days; d++) { const sw = o.sw && d > o.sw; I += C.poisson(sw ? o.i2 : o.iRate, rnd); N += C.poisson(sw ? o.n2 : o.nRate, rnd); r.push(I / (N + o.lambda)); }
      out.push(r);
    }
    return out;
  };
  C.bandR = function (runs, qs) {
    const days = runs[0].length; return qs.map(q => Array.from({ length: days }, (_, d) => [d + 1, C.quantile(runs.map(r => r[d]), q)]));
  };
  C.superiority = function (a, b) { let w = 0, n = 0; a.forEach(x => b.forEach(y => { n++; if (x > y) w++; else if (x === y) w += 0.5; })); return w / n; };

  /* ---------- Step 5: managerial influence ---------- */
  C.TESTS = [
    { id: 'process', name: 'Control of the process', ask: 'After the contract starts, can the party change the behavior being measured?', qs: [
      ['retrain', 'Can it retrain, reconfigure or swap the model?'],
      ['suppress', 'Can it suppress, delay or reclassify incidents before they are counted?']] },
    { id: 'measure', name: 'Control of the measurement', ask: 'Can the party edit, delay, filter or withhold the log that computes the index?', qs: [
      ['sole', 'Does the party hold the only authoritative copy of the log?'],
      ['edit', 'Can it edit or delete entries without an outside party noticing?'],
      ['select', 'Does it choose which events are sent to the index?']] },
    { id: 'payout', name: 'Control of the payout', ask: 'Does someone with a financial stake decide whether the trigger counts?', qs: [
      ['adjust', 'Does a human with a stake approve or adjust the payout?'],
      ['redefine', 'Can the trigger definition be changed after the contract is fixed?']] }
  ];
  C.PRESETS = {
    earthquake: { label: 'Earthquake sensor (reference case)', a: { retrain: 0, suppress: 0, sole: 0, edit: 0, select: 0, adjust: 0, redefine: 0 } },
    operator: { label: 'AI index from logs the operator alone controls', a: { retrain: 1, suppress: 0, sole: 1, edit: 1, select: 1, adjust: 0, redefine: 0 } },
    anchored: { label: 'AI index: model version pinned for the contract, hash-chained logs anchored by a third party', a: { retrain: 0, suppress: 0, sole: 0, edit: 0, select: 0, adjust: 0, redefine: 0 } },
    adjuster: { label: 'Index with a human claims adjuster who holds a stake', a: { retrain: 0, suppress: 0, sole: 0, edit: 0, select: 0, adjust: 1, redefine: 0 } }
  };
  C.influence = function (a) {
    const tests = C.TESTS.map(t => { const hit = t.qs.filter(q => a[q[0]]).map(q => q[1]); return { id: t.id, name: t.name, pass: hit.length === 0, hits: hit }; });
    return { tests, tradable: tests.every(t => t.pass) };
  };

  /* ---------- Step 6: verify vendor storage practices ---------- */
  C.VENDOR_QS = [
    ['reasoning', 'Is intermediate reasoning retained, summarized, or discarded?', 'Paper §3: "some systems expose a trace, some a summary, some keep it hidden."'],
    ['server', 'Are conversations and usage metadata retained server-side?', 'Paper §3: "typically retained under each vendor\'s retention policy."'],
    ['retention', 'What is the retention period, and does it differ by tier or contract?', 'Paper §3: "differs by product tier and contract."'],
    ['schema', 'Is a message or trace schema published, with version history?', 'Paper §3: "each vendor uses its own message schema."'],
    ['export', 'Can a customer export raw logs for a given interaction?', 'Needed for test 2 in §7.'],
    ['otel', 'Does the vendor emit OpenTelemetry (GenAI) data?', 'Paper §3: "early steps toward a common shape."'],
    ['integrity', 'Are logs tamper-evident (hash-chained or independently anchored)?', 'Paper §4.5.'],
    ['encrypt', 'Are logs encrypted per tenant, with customer-controlled keys?', 'Paper §9.'],
    ['delete', 'Can data be deleted on request (for example by key deletion)?', 'Paper §9: crypto-shredding.']
  ];
  /* answer: 'unknown' | 'yes' | 'no'; source: URL or document name (empty means unverified) */
  C.vendorGrade = function (answers) {
    const rows = C.VENDOR_QS.map(q => { const a = answers[q[0]] || { v: 'unknown', src: '' }; const known = a.v !== 'unknown'; const sourced = known && !!(a.src || '').trim(); return { id: q[0], q: q[1], v: a.v, src: a.src || '', status: !known ? 'open' : sourced ? 'verified' : 'unsourced' }; });
    const n = rows.length, ver = rows.filter(r => r.status === 'verified').length, uns = rows.filter(r => r.status === 'unsourced').length;
    return { rows, verified: ver, unsourced: uns, open: n - ver - uns, n, ready: ver === n };
  };

  /* ---------- Origins: the 2022 MIND outline (author's recollection, September 2026) ---------- */
  C.ORIGINS = [
    { id: 'reputation', ring: 'inner', name: 'Reputation-based income security',
      concern: 'In an owner–manager economy, a person\'s income depends on a reputation record that other people keep.',
      log4ai: 'R(t) is a reputation measure computed from evidence. The untested baseline λ stops a newcomer from being scored as either hopeless or perfect.', tab: 't4', go: 'Compute R(t)' },
    { id: 'data', ring: 'inner', name: 'Credit-score (data) lobbying',
      concern: 'A fast-food employer may use a few credit scores. A national-security employer may use all of the hundreds FICO offers, plus custom ones. The lobbying that matters is really for data access.',
      log4ai: 'AI logs are the next data set that will be lobbied for. Access should depend on purpose, and content should be kept apart from trace metadata.', tab: 't1', go: 'Draft the schema' },
    { id: 'rent', ring: 'inner', name: 'Rent does not imply equity',
      concern: 'Renters build no equity, which affects pride of ownership, maintenance and family life.',
      log4ai: 'People rent AI services and own nothing of the record of their own interactions. An extension to consider: a portable copy of one\'s own interaction log. The paper does not argue this.', tab: 't6', go: 'Verify vendors' },
    { id: 'particle', ring: 'outer', name: 'Particleized social contract',
      concern: 'Social contracts have been broken into small transactional pieces, mostly at retail counters run by managers.',
      log4ai: 'Each chat session is such a particle. Trace identifiers rejoin the pieces across sessions, vendors and time.', tab: 't1', go: 'Draft the schema' },
    { id: 'approach', ring: 'outer', name: 'Approachability',
      concern: 'Whether a stranger can approach someone who is answerable.',
      log4ai: 'The accountable (A) role in the RACI matrix and the human-in-the-loop fields. When an interaction goes wrong, there must be a person to approach.', tab: 't1', go: 'Draft the schema' },
    { id: 'romantic', ring: 'outer', name: 'Romantic utility',
      concern: 'Listed in the outline as part of the hospitality circle. The author did not develop it.',
      log4ai: 'Not developed. A possible link is the influence-as-exposure argument in the November 23 white paper. Left open.', tab: null, go: '' }
  ];
  C.OWNER_MANAGER = { owner: 'Vendor (owner)', manager: 'Deployer (manager)', person: 'Person (tenant)' };
  C.FOUNDATIONS = [
    ['Work contracts and tribal knowledge', 'A cashier\'s contract writes down the smile and the service. A high-finance contract writes down pay and options and leaves the rest to learned tribal knowledge. Unwritten knowledge is what drains away when a generation retires.', 'A log writes it down. This is Paul Richards\'s warning.'],
    ['Diligence and negligence', 'Res ipsa loquitur applies to negligence, which stands alone, but not to diligence, which takes many people. Ignorantia juris non excusat: ignorance of the law is no excuse.', 'R = I ÷ N: intention accumulates over a history, negligence attaches to a breach. Logs remove the excuse of not knowing.'],
    ['Two kinds of justice', 'Aristotle, Politics: those with secure resources care about equal honors given equally. Those without care about unequal wealth being corrected.', 'A policy target for R should say which one it serves.'],
    ['Diplomacy over allegiance', 'Allegiance is poorly founded in work relationships because it must rest on a value transaction. Diplomacy matters more.', 'A vendor-neutral standard is a diplomatic instrument.'],
    ['Optionality and loyalty', 'Each is unreal without the other.', 'A common log format keeps the option to leave a vendor, which makes staying a real choice.'],
    ['Shareholder to stakeholder', 'The author\'s unverified observation: the economy is shifting toward stakeholder priorities as credit is steered to productive lending. Invest in shareholder businesses, work for stakeholder ones.', 'Stakeholders can hold a business to account only if they can see its record.']
  ];

  /* ---------- Step 7: responsibility futures and manufactured negligence ---------- */
  /* A contract on the distribution of R across n entities: pays notional if the share of entities with R >= K at settlement is below X. */
  C.futuresSim = function (o) {
    const rnd = C.rng(o.seed);
    const finals = o.profiles.map((p, i) => C.simulateR({ seed: o.seed + 11 * i, runs: 300, days: o.days, iRate: p.iRate, nRate: p.nRate, lambda: o.lambda, sw: p.sw, i2: p.i2, n2: p.n2 }).map(r => r[o.days - 1]));
    const w = o.mix, tot = w.reduce((a, b) => a + b, 0) || 1; let acc = 0; const cum = w.map(x => (acc += x / tot));
    const hist = new Array(o.n + 1).fill(0); let fail = 0, sum = 0;
    for (let m = 0; m < o.portfolios; m++) {
      let ok = 0;
      for (let e = 0; e < o.n; e++) { const u = rnd(); let k = cum.findIndex(x => u < x); if (k < 0) k = cum.length - 1; const a = finals[k]; if (a[Math.floor(rnd() * a.length)] >= o.K) ok++; }
      hist[ok]++; sum += ok / o.n; if (ok / o.n < o.X) fail++;
    }
    const pFail = fail / o.portfolios;
    return { hist, pFail, premium: pFail * o.notional, meanShare: sum / o.portfolios, perProfile: finals.map(a => a.filter(x => x >= o.K).length / a.length) };
  };
  /* An outsider injects extra negligence events into a target. Without provenance they land on the target; with provenance they land on the initiator. */
  C.manipulate = function (o) {
    const rnd = C.rng(o.seed), days = o.days, clean = [], unattr = [], finC = [], finU = []; let injected = 0;
    for (let r = 0; r < o.runs; r++) {
      let I = 0, N = 0, X = 0; const c = [], u = [];
      for (let d = 1; d <= days; d++) {
        I += C.poisson(o.iRate, rnd); N += C.poisson(o.nRate, rnd);
        if (d >= o.from && d <= o.to) { const x = C.poisson(o.extra, rnd); X += x; }
        c.push(I / (N + o.lambda)); u.push(I / (N + X + o.lambda));
      }
      clean.push(c); unattr.push(u); finC.push(c[days - 1]); finU.push(u[days - 1]); injected += X;
    }
    const med = runs => Array.from({ length: days }, (_, d) => [d + 1, C.quantile(runs.map(r => r[d]), 0.5)]);
    const below = a => a.filter(x => x < o.K).length / a.length, meanInj = injected / o.runs;
    const pClean = below(finC), pUn = below(finU), cost = meanInj * o.cost;
    return { medClean: med(clean), medUn: med(unattr), pClean, pUn, pAttr: pClean, meanInjected: meanInj, cost, profitUnattr: pUn * o.notional - cost, profitAttr: pClean * o.notional - cost, finC, finU };
  };

  /* Does the market change behavior? A deployer holds the poorly governed entities. A responsibility future prices that weakness.
     The deployer fixes them if the premium saved is more than the cost of fixing. The fix day is then a response to the market. */
  C.marketResponse = function (o) {
    const poor = { iRate: 1.5, nRate: 0.25 }, good = { iRate: 3, nRate: 0.02 }, none = { iRate: 0, nRate: 0 };
    const fixDay = o.t0 + o.lag, fixed = { iRate: 1.5, nRate: 0.25, sw: fixDay, i2: o.i2, n2: o.n2 };
    const base = { seed: o.seed, n: o.n, K: o.K, X: o.X, days: o.days, lambda: o.lambda, portfolios: o.portfolios, notional: o.notional, profiles: [good, poor, none, fixed] };
    const before = C.futuresSim(Object.assign({}, base, { mix: [o.mix[0], o.mix[1], o.mix[2], 0] }));
    const after = C.futuresSim(Object.assign({}, base, { mix: [o.mix[0], 0, o.mix[2], o.mix[1]] }));
    const tot = o.mix[0] + o.mix[1] + o.mix[2] || 1, nPoor = Math.round(o.n * o.mix[1] / tot);
    const savings = before.premium - after.premium, cost = nPoor * o.fixCost;
    const sim = (p) => C.simulateR({ seed: o.seed + 5, runs: 200, days: o.days, iRate: p.iRate, nRate: p.nRate, lambda: o.lambda, sw: p.sw, i2: p.i2, n2: p.n2 });
    const medPoor = C.bandR(sim(poor), [0.5])[0], medFixed = C.bandR(sim(fixed), [0.5])[0];
    return { before, after, savings, cost, nPoor, fixDay, fixes: savings > cost, medPoor, medFixed };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.Core = C;
})(typeof window !== 'undefined' ? window : globalThis);
