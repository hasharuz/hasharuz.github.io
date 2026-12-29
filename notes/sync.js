// Study progress in the account. Works only after login; without it everything stays on the device as before.
// The device keeps "base", the last state known to the server. Merge = base + what changed here + what changed there,
// so marks from two phones add up and a removed mark does not come back.
(() => {
  if (window.HasharSync) return;
  const URL_ = 'https://kfu-work-api.kfu-work-api.workers.dev/api/progress';
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const json = (k, d) => { try { return JSON.parse(get(k)) || d; } catch { return d; } };
  const KEY = /^(r:[a-z0-9]{1,40}|[tc]:[a-z0-9]{1,40}:\d{1,3}|w:[a-z]{1,10}|d|l)$/; // the server checks the same
  const cut = (s, n) => s && String(s).slice(0, n);

  // everything as one flat list: r:note = read, t:note:n = test answer, c:note:n = repeat card, w:programme = weekly practice, d = days in a row, l = last note
  // practice: weeks done | day of the last one | money and price of the cafe (economics)
  const day = t => { const d = new Date(t || 0); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const noon = n => { const d = new Date(n * 864e5); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12).getTime(); };
  const read = () => {
    const o = {}, t = json('hashar-test', {}), c = json('hashar-rep', {}), d = json('hashar-days', {}), l = json('hashar-last', {});
    for (const f of json('hashar-read', [])) o['r:' + f] = '1';
    for (const f in t) for (const n in t[f]) o['t:' + f + ':' + n] = t[f][n] ? '1' : '0';
    for (const k in c) o['c:' + k] = c[k].join('|');
    const w = json('hashar-practice', {});
    for (const p in w.done) if (w.done[p]) o['w:' + p] = w.done[p] + '|' + day(w.at?.[p]) + (p === 'eco' ? '|' + Math.round(w.cash) + '|' + w.price : '');
    if (d.d) o.d = d.d + '|' + d.n;
    if (l.f) o.l = JSON.stringify({ f: l.f, h: cut(l.h, 120), id: l.id, t: cut(l.t, 160), left: l.left, uz: l.uz });
    for (const k in o) if (!KEY.test(k) || k.startsWith('t:practice')) delete o[k];
    return o;
  };
  const write = (o, was) => {
    const diff = p => [...new Set([...Object.keys(o), ...Object.keys(was)])].some(k => k[0] === p && o[k] !== was[k]);
    const keys = p => Object.keys(o).filter(k => k[0] === p);
    if (diff('r')) set('hashar-read', JSON.stringify(keys('r').map(k => k.slice(2))));
    if (diff('t')) { const t = {}; keys('t').forEach(k => { const [, f, n] = k.split(':'); (t[f] ??= {})[n] = +o[k]; }); set('hashar-test', JSON.stringify(t)); }
    if (diff('c')) { const c = {}; keys('c').forEach(k => { const [s, d] = o[k].split('|'); c[k.slice(2)] = [+s, d]; }); set('hashar-rep', JSON.stringify(c)); }
    if (diff('w')) {
      const w = { ...json('hashar-practice', {}), done: {}, at: {} };
      if (!o['w:eco']) delete w.cash;
      keys('w').forEach(k => { const p = k.slice(2), [n, d, cash, price] = o[k].split('|').map(Number); w.done[p] = n; w.at[p] = noon(d); if (p === 'eco') { w.cash = cash; w.price = price; } });
      set('hashar-practice', JSON.stringify(w));
    }
    if (diff('d') && o.d) { const [d, n] = o.d.split('|'); set('hashar-days', JSON.stringify({ d, n: +n })); }
    if (diff('l') && o.l) set('hashar-last', o.l);
  };

  const num = d => Math.round(Date.parse(d) / 864e5);
  // both sides changed the same thing: keep the better result
  const pick = (k, a, b) => {
    if (a == null || b == null) return a ?? b;
    if (k[0] === 't') return a > b ? a : b;
    if (k[0] === 'c') { const [s, d] = a.split('|'), [q, e] = b.split('|'); return +s !== +q ? (+s > +q ? a : b) : d > e ? a : b; }
    if (k[0] === 'w') { const [n, d] = a.split('|'), [m, e] = b.split('|'); return +n !== +m ? (+n > +m ? a : b) : +d !== +e ? (+d > +e ? a : b) : a > b ? a : b; } // more weeks done
    if (k === 'd') { // days studied on two devices join into one row
      const [x, y] = [a, b].map(v => { const [d, n] = v.split('|'); return { d, to: num(d), from: num(d) - n + 1 }; }).sort((p, q) => p.to - q.to);
      return y.d + '|' + (y.to - (y.from <= x.to + 1 ? Math.min(x.from, y.from) : y.from) + 1);
    }
    return a;
  };
  const merge = (base, here, there) => {
    const o = {};
    for (const k of new Set([...Object.keys(here), ...Object.keys(there)])) {
      const b = base[k], a = here[k], c = there[k], v = a === c || c === b ? a : a === b ? c : pick(k, a, c);
      if (v != null) o[k] = v;
    }
    return o;
  };
  const same = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => a[x] === b[x]); };

  const auth = () => {
    try { const t = sessionStorage.getItem('hashar-tg'); if (t) return { 'x-init-data': t }; } catch {}
    const l = get('kw-login');
    return l && { 'x-tg-login': l.replace(/[^\x20-\x7e]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4)) };
  };
  // on the server a practice mark is stored as t:practice<programme>:0 (its key check knows no w:)
  const rename = (o, f) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [f(k), v]));
  const call = async (body, keepalive = false) => {
    if (body.data) body = { ...body, data: rename(body.data, k => k.replace(/^w:(.+)$/, 't:practice$1:0')) };
    const r = await fetch(URL_, { method: 'POST', headers: { ...auth(), 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive }), j = await r.json();
    if (!r.ok) throw Error(j.error);
    if (j.data) j.data = rename(j.data, k => k.replace(/^t:practice([a-z]+):0$/, 'w:$1'));
    return j;
  };
  const base = () => json('hashar-base', {});
  const saved = (r, data) => { const b = base(); if (b.id !== r.id || r.rev > (b.rev || 0)) set('hashar-base', JSON.stringify({ id: r.id, rev: r.rev, data })); };

  let off = false, line = Promise.resolve(), timer, sent = '';
  const run = async () => {
    if (off || !auth()) return false;
    let r;
    for (let i = 0; i < 5; i++) {
      const at = base();
      r ??= await call({ id: at.id, have: at.rev });
      if (off) return false;
      const b = base();
      if (r.id === b.id && r.rev && r.rev < b.rev || !r.data && r.rev !== b.rev) { r = null; continue; } // another tab was faster
      const there = r.data || b.data, here = read();
      const all = merge(r.id === b.id && !r.rev ? {} : b.data || {}, here, there);
      if (!same(all, here)) { write(all, here); dispatchEvent(new Event('hashar-sync')); }
      set('hashar-base', JSON.stringify({ id: r.id, rev: r.rev, data: there }));
      if (same(all, there)) return true;
      const p = await call({ id: r.id, rev: r.rev, data: all });
      if (!p.conflict) { saved(p, all); return true; }
      r = p;
    }
    return false;
  };
  const now = () => { clearTimeout(timer); return line = line.then(run).catch(() => false); };
  // the page is going away: send what is new without waiting
  const flush = () => {
    const b = base(), here = read(), body = { id: b.id, rev: b.rev, data: here }, s = JSON.stringify(body);
    if (off || !auth() || b.rev == null || s === sent || same(here, b.data)) return;
    sent = s;
    call(body, s.length < 6e4).then(p => { if (!p.conflict) saved(p, here); }).catch(() => { sent = ''; });
  };
  document.addEventListener('visibilitychange', () => { document.hidden ? flush() : now(); });
  addEventListener('pagehide', flush);
  window.HasharSync = { now, soon() { clearTimeout(timer); timer = setTimeout(now, 2500); }, stop() { off = true; clearTimeout(timer); }, merge };
})();
