/* Quick checks for js/core.js. Run: node test.js */
const C = require('./js/core.js');
const assert = require('assert');
assert.strictEqual(C.sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
assert.strictEqual(C.influence(C.PRESETS.earthquake.a).tradable, true);
assert.strictEqual(C.influence(C.PRESETS.operator.a).tradable, false);
assert.strictEqual(C.influence(C.PRESETS.anchored.a).tradable, true);
assert.strictEqual(C.influence(C.PRESETS.adjuster.a).tradable, false);
const P1 = [.93, .05, .02], P2 = [.3, .55, .15], P3 = [.05, .15, .8], P3c = [.6, .3, .1];
const ev = C.simulateTraces({ seed: 1, traces: 300, steps: 60, q: .5, P1, P2, P3, P3c });
const e = C.estimateP(ev);
console.log('q-hat', e.q.toFixed(2), 'S3 uncorrected row', e.rows.S3u.p.map(x => x.toFixed(2)), 'corrected row', e.rows.S3c.p.map(x => x.toFixed(2)));
assert(Math.abs(e.rows.S3u.p[2] - 0.8) < 0.05 && Math.abs(e.rows.S3c.p[0] - 0.6) < 0.08);
const G = C.governedMatrix(e, e.q), U = C.governedMatrix(e, 0);
console.log('governed pi', C.stationary(G).map(x => x.toFixed(3)), 'recovery', C.recovery(G).map(x => x.toFixed(1)));
console.log('no correction pi', C.stationary(U).map(x => x.toFixed(3)), 'recovery', C.recovery(U).map(x => x.toFixed(1)));
assert(C.stationary(G)[2] < C.stationary(U)[2]);
const f = r => r.map(x => x[364]);
const g = C.simulateR({ seed: 1, runs: 100, days: 365, iRate: 3, nRate: .02, lambda: 5 }), b = C.simulateR({ seed: 2, runs: 100, days: 365, iRate: 1.5, nRate: .25, lambda: 5 });
console.log('R good', C.quantile(f(g), .5).toFixed(1), 'R poor', C.quantile(f(b), .5).toFixed(1), 'P(good>poor)', C.superiority(f(g), f(b)));
const rec = { trace_id: 'a', span_id: 'b', tenant: 't', time: '2026-11-27T00:00:00Z', schema: 'log4ai/1.0', severity: 'info', event: 'request', model: { vendor: 'v', name: 'n', version: '1' }, state: { from: 'S3', to: 'S1' }, integrity: { prev_hash: '0'.repeat(64), hash: '1'.repeat(64) } };
const errs = C.validate(rec, '1.0'); console.log(errs); assert.strictEqual(errs.length, 1);
const ch = C.buildChain(['a', 'b', 'c']);
assert.strictEqual(C.firstBreak(ch, ['a', 'b', 'c']), -1); assert.strictEqual(C.firstBreak(ch, ['a', 'x', 'c']), 1);
assert.strictEqual(C.checkEvolution(C.FIELDS, { kind: 'drop', path: 'state.to' }).ok, false);
assert.strictEqual(C.checkEvolution(C.FIELDS, { kind: 'add', path: 'newcol', required: false }).ok, true);
console.log(C.coverage());

/* ---- step 7 ---- */
const prof = [{ iRate: 3, nRate: 0.02 }, { iRate: 1.5, nRate: 0.25 }, { iRate: 0, nRate: 0 }];
const fs = C.futuresSim({ seed: 3, profiles: prof, mix: [0.7, 0.2, 0.1], n: 20, K: 25, X: 0.7, days: 365, lambda: 5, portfolios: 1000, notional: 1e6 });
console.log('futures pFail', fs.pFail, 'meanShare', fs.meanShare.toFixed(2), 'per profile', fs.perProfile);
assert(fs.perProfile[0] > 0.95 && fs.perProfile[1] < 0.05);
const fs2 = C.futuresSim({ seed: 3, profiles: prof, mix: [0.3, 0.5, 0.2], n: 20, K: 25, X: 0.7, days: 365, lambda: 5, portfolios: 1000, notional: 1e6 });
assert(fs2.pFail > fs.pFail);
const mp = C.manipulate({ seed: 5, runs: 150, days: 365, iRate: 3, nRate: 0.02, lambda: 5, extra: 0.3, from: 100, to: 250, K: 25, cost: 200, notional: 1e6 });
console.log('manip pClean', mp.pClean, 'pUn', mp.pUn, 'inj', mp.meanInjected.toFixed(0), 'profit unattr', Math.round(mp.profitUnattr), 'attr', Math.round(mp.profitAttr));
assert(mp.pUn > mp.pClean && mp.profitUnattr > mp.profitAttr);
const sw = C.simulateR({ seed: 1, runs: 50, days: 365, iRate: 1.5, nRate: 0.25, lambda: 5, sw: 180, i2: 3.5, n2: 0.03 });
assert(C.quantile(sw.map(r => r[364]), 0.5) > C.quantile(sw.map(r => r[179]), 0.5));
const mr = C.marketResponse({ seed: 4, n: 20, K: 25, X: 0.65, days: 365, lambda: 5, portfolios: 800, notional: 1e6, mix: [70, 20, 10], t0: 60, lag: 30, fixCost: 15000, i2: 3.5, n2: 0.03 });
console.log('market response: premium before', Math.round(mr.before.premium), 'after', Math.round(mr.after.premium), 'cost', mr.cost, 'fix day', mr.fixDay, 'fixes', mr.fixes);
assert(mr.after.premium < mr.before.premium && mr.fixes);
const mr2 = C.marketResponse({ seed: 4, n: 20, K: 25, X: 0.65, days: 365, lambda: 5, portfolios: 800, notional: 1e6, mix: [70, 20, 10], t0: 60, lag: 30, fixCost: 150000, i2: 3.5, n2: 0.03 });
assert(!mr2.fixes);
console.log('step 7 ok');

console.log('ok');
