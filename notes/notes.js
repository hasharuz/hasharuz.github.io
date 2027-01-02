// Hashar notes. Wall: programme and course picker, search, living bricks, students' bricks, read marks and test scores, a random question.
// Note: a test after every topic, read mark, print, current topic. Everything personal is in localStorage; sync.js copies it to the account of a logged-in student.
(() => {
  const $ = (s, r = document) => [...r.querySelectorAll(s)];
  const mem = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} if (/^hashar-(read|test|rep|days|last)$/.test(k)) window.HasharSync?.soon(); } };
  const readSet = () => { try { return new Set(JSON.parse(mem.get('hashar-read')) || []); } catch { return new Set(); } };
  const walls = $('.wall');
  // language: a note speaks its own (lang of the page), repeat and exam (data-both) follow the one chosen in the app. HL.page puts Uzbek into data-uz elements; English is found in EN by the Russian text
  const BASE = new URL('.', document.currentScript.src).href;
  const both = !!document.documentElement.dataset.both, lang = both ? (() => { try { return JSON.parse(localStorage.getItem('kw-pref')).lang; } catch { return 'ru'; } })() : document.documentElement.lang;
  const uz = lang === 'uz', en = lang === 'en';
  const EN = {"Отметить прочитанным":"Mark as read","Прочитано ✓":"Read ✓","Закрыть плеер":"Close the player","Место в записи":"Position in the recording","Озвучка конспекта":"Recording of the notes","Голос":"Voice","Жен.":"Female","Муж.":"Male","Предыдущая тема":"Previous topic","Следующая тема":"Next topic"," из ":" of ","Показать в тексте: ":"Show in the text: "," мин":" min","Пауза":"Pause","Слушать":"Listen","Слушать дальше":"Go on listening","Скорость ":"Speed ","Звук не загрузился. Нажми «Слушать» ещё раз.":"The sound did not load. Press Listen again.","Нет интернета. Подключись и нажми «Слушать».":"No internet. Connect and press Listen.","Есть ответ? Показать варианты":"Got an answer? Show the options","Верно. ":"Correct. ","Пока нет, спросим ещё раз. ":"Not yet, we will ask again. ","Дальше":"Next","Готово":"Done","Пока нет, вернёмся к этому в конце. ":"Not yet, we will come back to it at the end. ","Тема твоя!":"The topic is yours!","Хорошо. Перечитай темы с ошибками.":"Good. Reread the topics with mistakes.","Прочитай конспект ещё раз и повтори.":"Read the notes once more and try again."};
  const L = (ru, u, e) => en ? e ?? EN[ru] ?? ru : uz ? u : ru;
  const HL = window.HL = {
    uz, en, EN, L, names: {}, // names: note -> [short, full], only the notes that exist in the chosen language
    ready: (uz || en) && both ? fetch(BASE + lang + '/list.json').then(r => r.json()).then(j => { HL.names = j; }).catch(() => {}) : Promise.resolve(),
    note: f => (HL.names[f] ? lang + '/' : '') + f + '.html',
    date: d => uz ? d.getDate() + '-' + ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][d.getMonth()] : d.toLocaleDateString(en ? 'en-GB' : 'ru', { day: 'numeric', month: 'long' }),
    page() { if (uz) { document.documentElement.lang = 'uz'; $('[data-uz]').forEach(e => { e.innerHTML = e.dataset.uz; }); }
      if (en) { document.documentElement.lang = 'en'; $('[data-uz]').forEach(e => { e.innerHTML = EN[e.innerHTML] ?? e.innerHTML; }); document.title = EN[document.title] ?? document.title; } },
  };
  const json = (k, d) => { try { return JSON.parse(mem.get(k)) || d; } catch { return d; } };
  const day = (shift = 0) => { const d = new Date(); d.setDate(d.getDate() + shift); return d.toLocaleDateString('sv'); };
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const API = 'https://kfu-work-api.kfu-work-api.workers.dev/';
  const App = window.HasharApp; // inside the Android app (android/): the phone rings by itself, the server is not needed
  const many = (n, a, b, c) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);

  // ---- days in a row: opening a note or answering in the daily repeat counts
  const studied = () => { const d = json('hashar-days', {}); if (d.d !== day()) mem.set('hashar-days', JSON.stringify({ d: day(), n: d.d === day(-1) ? d.n + 1 : 1 })); };
  const streak = () => { const d = json('hashar-days', {}); return d.n > 1 && (d.d === day() || d.d === day(-1)) ? L(`Занимаешься ${many(d.n, 'день', 'дня', 'дней')} подряд`, `${d.n} kun ketma-ket oʻqiyapsan`, `You have been studying for ${d.n} days in a row`) : ''; };

  // ---- repeat by days. hashar-rep = { "note:question": [step, date] }: a right answer moves it to the next gap, a wrong one back to tomorrow
  const GAP = [1, 3, 7, 21];
  const cards = () => json('hashar-rep', {});
  const put = r => { mem.set('hashar-rep', JSON.stringify(r)); remind(); };
  const Rep = window.Rep = {
    many, streak,
    due: () => Object.entries(cards()).filter(([, v]) => v[1] <= day()).sort((a, b) => a[1][1] < b[1][1] ? -1 : 1).map(([k, v]) => ({ f: k.split(':')[0], n: +k.split(':')[1], step: v[0] })),
    next: () => Object.values(cards()).map(v => v[1]).filter(d => d > day()).sort()[0],
    // answered in a note or in the exam test: a known question keeps its place, a mistake starts again
    seen(f, n, ok) { const r = cards(), k = f + ':' + n; if (ok && r[k]) return; r[k] = [0, day(1)]; put(r); },
    // answered in the daily repeat
    done(f, n, ok) { const r = cards(), k = f + ':' + n, s = ok ? (r[k]?.[0] ?? 0) + 1 : 0; s < GAP.length ? r[k] = [s, day(GAP[s])] : delete r[k]; mem.set('hashar-rday', day()); studied(); put(r); },
    drop(f, n) { const r = cards(); delete r[f + ':' + n]; put(r); },
    // the strip of bricks over a question: a brick per question, laid when it is answered right
    row(el, laid, at) {
      const first = el.children.length !== laid.length;
      if (first) el.replaceChildren(...laid.map(() => document.createElement('i')));
      el.setAttribute('aria-hidden', 'true');
      laid.forEach((v, i) => { const b = el.children[i]; b.className = [v && 'laid', i === at && !v && 'at', v && !first && (!b.classList.contains('laid') || b.classList.contains('drop')) && 'drop'].filter(Boolean).join(' '); });
    },
    // reminders: the server gets only the push address and the times; the text is put together on the phone (sw.js)
    app: !!App,
    allowed: () => App ? App.permission() : Notification.permission,
    can: () => !!App || 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    ready: async () => !!App || fetch(API + 'push/key').then(r => r.ok, () => false), // is the server able to remind
    hour: () => Rep.can() && Rep.allowed() === 'granted' ? +mem.get('hashar-bell') || 0 : 0,
    async on(hour) {
      if (App) {
        const ok = await new Promise(done => { window.HasharAsked = done; App.ask(); });
        if (ok) { mem.set('hashar-bell', hour); if (!await remind(true)) throw Error('save'); }
        return ok;
      }
      if (await Notification.requestPermission() !== 'granted') return false;
      await navigator.serviceWorker.register(BASE + 'sw.js');
      const reg = await navigator.serviceWorker.ready, r = await fetch(API + 'push/key');
      if (!r.ok) throw Error('key');
      await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await r.text() });
      mem.set('hashar-bell', hour);
      if (!await remind(true)) throw Error('save');
      return true;
    },
    async off() {
      mem.set('hashar-bell', '');
      if (App) return void App.remind('{"times":[]}');
      const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (s) { await tell(s.endpoint, []).catch(() => {}); await s.unsubscribe(); }
      mem.set('hashar-sent', '');
    },
  };
  const tell = (endpoint, times) => fetch(API + 'push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint, times }), keepalive: true });
  // at most three reminders without an answer: on the day, in 2 days, in 6 days; then silence until the student comes back
  async function remind(force) {
    const hour = Rep.hour();
    if (!hour) return false;
    try {
      const sub = !App && await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (!App && !sub) return false;
      const dates = Object.values(cards()).map(v => v[1]).sort(), last = json('hashar-last', {});
      if (!App) await (await caches.open('hashar-rep')).put('state', new Response(JSON.stringify({ dates, last, uz, en })));
      const at = n => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(hour, 0, 0, 0); return +d; };
      let from = dates.length ? Math.max(0, Math.round((new Date(dates[0] + 'T12:00') - new Date(day() + 'T12:00')) / 864e5)) : Infinity;
      if (last.left) from = Math.min(from, 1);
      if (from === 0 && (at(0) <= Date.now() || mem.get('hashar-rday') === day())) from = 1;
      const times = from === Infinity ? [] : [from, from + 2, from + 6].map(at);
      if (App) return App.remind(JSON.stringify({ times, dates, last, lang }));
      const key = sub.endpoint + times;
      if (!force && mem.get('hashar-sent') === key) return true;
      const r = await tell(sub.endpoint, times);
      if (r.ok) mem.set('hashar-sent', key);
      return r.ok;
    } catch { return false; }
  }
  remind();
  addEventListener('hashar-sync', () => remind()); // marks came from the account
  document.head?.append(Object.assign(document.createElement('script'), { src: BASE + 'sync.js', onload() { window.HasharSync.now(); } }));

  // ---- the brick comes out of the wall: pushed in, neighbours shiver, crumbs fall, then it slides towards you
  // a reminder came while this page is open: ring here and tell sw.js whether it worked
  navigator.serviceWorker?.addEventListener('message', e => {
    if (e.data !== 'ring') return;
    const say = ok => e.ports[0].postMessage(ok);
    if (mem.get('hashar-chime') === '0') return say(false);
    const a = new Audio(BASE + 'zvonok.mp3'); a.volume = .7;
    a.play().then(() => say(true), () => say(false));
  });
  navigator.serviceWorker?.startMessages();

  const pull = li => {
    const k = li.querySelector('.k'), h = li.offsetHeight, w = li.offsetWidth;
    li.classList.add('out');
    navigator.vibrate?.(14);
    if (calm.matches) return 120;
    k.animate([
      { transform: 'none', filter: 'brightness(1)' },
      { transform: 'scale(.94)', filter: 'brightness(.7)', offset: .24, easing: 'cubic-bezier(.2,.9,.3,1.2)' },
      { transform: `translateY(${-h * .2}px) scale(1.17) rotate(-1.4deg)`, filter: 'brightness(1.08) drop-shadow(0 14px 9px rgb(0 0 0/.55))' },
    ], { duration: 430, fill: 'forwards' });
    const a = li.getBoundingClientRect();
    $('li', li.parentNode).forEach(n => {
      if (n === li) return;
      const b = n.getBoundingClientRect(), dx = (b.left - a.left) / w, dy = (b.top - a.top) / h, far = Math.hypot(dx, dy);
      if (far > 1.7) return;
      n.animate([{ transform: 'none' }, { transform: `translate(${dx / far * 5}px,${dy / far * 4}px)` }, { transform: 'none' }], { duration: 300, delay: 90 + far * 40, easing: 'ease-out' });
    });
    for (let i = 0; i < 9; i++) {
      const c = document.createElement('i');
      c.className = 'crumb';
      c.style.left = 8 + Math.random() * 84 + '%'; c.style.top = '88%';
      li.append(c);
      c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.random() * 40 - 20}px,${h * (1 + Math.random())}px) rotate(${Math.random() * 400}deg)`, opacity: 0 }], { duration: 420 + Math.random() * 260, delay: 60 + Math.random() * 90, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' });
      setTimeout(() => c.remove(), 900);
    }
    return 430;
  };
  const putBack = li => {
    const k = li.querySelector('.k'), h = li.offsetHeight;
    k.getAnimations().forEach(x => x.cancel());
    k.style.viewTransitionName = '';
    const off = () => li.classList.remove('out');
    if (calm.matches) return off();
    li.classList.add('out');
    k.animate([{ transform: `translateY(${-h * .2}px) scale(1.17) rotate(-1.4deg)` }, { transform: 'scale(.97)', offset: .75 }, { transform: 'none' }], { duration: 380, easing: 'ease-in' });
    setTimeout(off, 380);
  };

  if (walls.length) {
    const all = document.getElementById('all'), input = document.getElementById('s'), sel = document.getElementById('d');
    const list = all.querySelector('.bond'), none = all.querySelector('.none'), free = list.querySelector('.free');
    let items = $('li:not(.free)', list);
    const norm = s => s.toLowerCase().replace(/\u00ad/g, '').replace(/ё/g, 'е');
    const known = id => walls.some(w => w.id === id);
    const number = () => walls.forEach(w => $('.bond li', w).forEach((li, i) => li.style.setProperty('--i', Math.min(i, 24))));
    number();
    const show = (id, lay) => walls.forEach(w => { w.hidden = w.id !== id; w.classList.toggle('lay', !!lay && w.id === id); });
    // bricks that do not match leave the wall, so the bond closes up without holes
    const filter = () => {
      const q = norm(input.value.trim());
      const hit = items.filter(li => norm(li.textContent + ' ' + li.firstElementChild.dataset.t).includes(q));
      list.replaceChildren(...hit, free);
      none.hidden = hit.length > 0;
    };
    const current = () => { const h = location.hash.slice(1), s = mem.get('hashar-prog'); return known(h) ? h : known(s) ? s : 'all'; };
    const route = moved => {
      const id = current();
      if (input.value) { input.value = ''; filter(); }
      show(id, moved);
      sel.value = id;
      mem.set('hashar-prog', id);
      $('.pick a').forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
      if (quiz) ask();
    };

    // ---- read marks
    const inYear = w => $('.k[data-f]', w.querySelector('.yr:not([hidden])') || w);
    const marks = () => {
      const read = readSet(), tests = json('hashar-test', {});
      walls.forEach(w => {
        const bricks = inYear(w);
        let n = 0;
        $('.k[data-f]', w).forEach(k => {
          const r = Object.values(tests[k.dataset.f] || {});
          let sc = k.querySelector('.sc');
          if (r.length && !sc) { sc = document.createElement('span'); sc.className = 'sc'; k.append(sc); }
          if (sc) r.length ? (sc.textContent = r.filter(Boolean).length + '/' + (k.dataset.n || r.length), sc.setAttribute('aria-label', 'тест: ' + sc.textContent)) : sc.remove();
          const on = read.has(k.dataset.f);
          n += on && bricks.includes(k);
          k.classList.toggle('read', on);
          let vh = k.querySelector('.vh');
          if (on && !vh) { vh = document.createElement('span'); vh.className = 'vh'; vh.textContent = ', прочитано'; k.append(vh); }
          if (!on && vh) vh.remove();
        });
        const label = w.querySelector('.slab small');
        const m = bricks.length, tail = m % 10 === 1 && m % 100 !== 11 ? '' : m % 10 > 1 && m % 10 < 5 && (m % 100 < 10 || m % 100 > 20) ? 'а' : 'ов';
        label.textContent = n ? `Прочитано ${n} из ${m}` : `${m} конспект${tail}`;
      });
    };

    // ---- one random question from the chosen programme
    let quiz = null, last = '';
    const box = document.getElementById('ask'), part = s => box.querySelector(s);
    const ask = () => {
      const wall = document.getElementById(current());
      const pool = inYear(wall).flatMap(k => (quiz[k.dataset.f] || []).map(q => [k, q])).filter(([, q]) => q[0] !== last);
      if (!pool.length) return;
      const [k, [q, a]] = pool[Math.floor(Math.random() * pool.length)];
      last = q;
      const link = document.createElement('a');
      link.href = k.getAttribute('href');
      link.textContent = k.firstElementChild.textContent.replace(/\u00ad/g, '');
      part('.from').replaceChildren(link);
      part('.qq').innerHTML = q; // our own markup from quiz.json
      part('.aa').innerHTML = a;
      part('.aa').hidden = true;
      part('.show').hidden = false;
    };
    part('.show').addEventListener('click', () => { part('.aa').hidden = false; part('.show').hidden = true; part('.next').focus({ preventScroll: true }); });
    part('.next').addEventListener('click', () => quiz && ask());
    const loadQuiz = () => fetch('quiz.json?v=10').then(r => r.json()).then(j => { quiz = j; ask(); }).catch(() => { box.hidden = true; });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); loadQuiz(); } }, { rootMargin: '600px' });
      io.observe(box);
    } else loadQuiz();

    // ---- bricks laid by students (accepted by a curator). The wall works without them
    const guest = m => {
      const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('span');
      a.className = 'k guest ' + (document.querySelector(`.wall[data-p="${m.prog}"]`) ? m.prog : 'gen');
      a.href = m.url; a.target = '_blank'; a.rel = 'noopener nofollow ugc';
      a.title = m.title; a.dataset.t = m.title + ' ' + m.subj;
      s.textContent = m.subj;
      if (m.author) { const by = document.createElement('small'); by.textContent = m.author; s.append(by); }
      a.append(s); li.append(a);
      return li;
    };
    fetch('https://kfu-work-api.kfu-work-api.workers.dev/wall').then(r => r.json()).then(ms => {
      ms = ms.filter(m => /^https:\/\//i.test(m.url) && /^[a-z]+$/.test(m.prog));
      if (!ms.length) return;
      ms.forEach(m => {
        document.querySelector(`.wall[data-p="${m.prog}"] .free`)?.before(guest(m));
        items.push(guest(m));
      });
      filter(); number();
    }).catch(() => {});

    // ---- course switch
    const year = y => {
      $('.years').forEach(g => {
        const w = g.closest('.wall'), has = w.querySelector(`.yr[data-y="${y}"]`) ? y : '1';
        $('button', g).forEach(b => b.setAttribute('aria-pressed', b.dataset.y === has));
        $('.yr', w).forEach(d => { d.hidden = d.dataset.y !== has; });
      });
    };
    $('.years button').forEach(b => b.addEventListener('click', () => {
      mem.set('hashar-year', b.dataset.y);
      year(b.dataset.y);
      const w = b.closest('.wall');
      w.classList.remove('lay'); void w.offsetWidth; w.classList.add('lay');
      marks();
      if (quiz) ask();
    }));
    year(mem.get('hashar-year') || '1');

    // ---- a tap moves the brick, then opens the note
    let leaving = null;
    document.addEventListener('pointerdown', e => {
      const k = e.target.closest?.('.k[data-f]');
      if (!k || k.dataset.pre) return;
      k.dataset.pre = 1;
      const l = document.createElement('link'); l.rel = 'prefetch'; l.href = k.href; document.head.append(l);
    });
    document.addEventListener('click', e => {
      const k = e.target.closest?.('.k');
      if (!k || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      const li = k.parentNode, away = k.target === '_blank';
      if (leaving && !away) return e.preventDefault();
      const wait = pull(li);
      if (away) return setTimeout(() => putBack(li), wait + 500);
      e.preventDefault();
      leaving = li;
      k.style.viewTransitionName = 'brick';
      setTimeout(() => { location.href = k.href; }, wait);
    });
    addEventListener('pageshow', () => { if (leaving) { putBack(leaving); leaving = null; } });

    // ---- where you stopped, and days in a row
    const cont = document.querySelector('.cont'), days = document.querySelector('.days');
    const again = cont.cloneNode(true); // what to repeat today
    again.href = 'repeat.html';
    cont.before(again);
    const resume = () => {
      const due = Rep.due().length, next = Rep.next();
      again.hidden = !due && !next;
      again.querySelector('b').textContent = due ? 'Повторить сегодня: ' + many(due, 'вопрос', 'вопроса', 'вопросов') : 'На сегодня всё повторено';
      again.querySelector('small').textContent = due ? 'Чтобы не забыть к экзамену' : 'Следующий повтор ' + (next === day(1) ? 'завтра' : next && new Date(next + 'T12:00').toLocaleDateString('ru', { day: 'numeric', month: 'long' }));
      const l = json('hashar-last', null);
      cont.hidden = !(l && /^[a-z0-9]+$/.test(l.f) && document.querySelector(`.k[data-f="${l.f}"]`));
      if (!cont.hidden) {
        cont.href = (l.uz ? 'uz/' : '') + l.f + '.html' + (/^t\d+$/.test(l.id) ? '#' + l.id : '');
        cont.querySelector('b').textContent = 'Продолжить: ' + l.h;
        cont.querySelector('small').textContent = l.t || 'с начала';
      }
      days.textContent = streak(); days.hidden = !days.textContent;
    };
    addEventListener('pageshow', resume);

    // picking a programme must not scroll the page to the anchor
    const go = id => { history.pushState(null, '', '#' + id); route(true); };
    sel.addEventListener('change', () => go(sel.value));
    $('.pick a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(a.getAttribute('href').slice(1)); }));
    input.addEventListener('input', () => { filter(); show(input.value.trim() ? 'all' : current()); });
    addEventListener('popstate', () => route(true));
    addEventListener('pageshow', marks); // also when the page comes back from the back/forward cache
    route(false);
    // the hash only names the programme: undo the browser's jump to it, but keep the place on Back
    const nav = performance.getEntriesByType('navigation')[0];
    if (location.hash && nav?.type === 'navigate') addEventListener('load', () => setTimeout(() => scrollTo(0, 0)));
    return;
  }

  // ---- a note
  const done = document.querySelector('.done'), print = document.querySelector('.print');
  if (done) {
    const paint = () => { const on = readSet().has(done.dataset.f); done.setAttribute('aria-pressed', on); done.textContent = on ? L('Прочитано ✓', 'Oʻqilgan ✓') : L('Отметить прочитанным', 'Oʻqilgan deb belgilash'); };
    done.addEventListener('click', () => { const r = readSet(), f = done.dataset.f; r.has(f) ? r.delete(f) : r.add(f); mem.set('hashar-read', JSON.stringify([...r])); paint(); });
    addEventListener('hashar-sync', paint);
    print.addEventListener('click', () => { $('details').forEach(d => { d.open = true; }); window.print(); }); // answers go on paper too
    paint();
  }
  const file = done?.dataset.f, h1 = document.querySelector('h1')?.textContent;
  const last = { f: file, h: h1, ...(uz && { uz: 1 }), ...(en && { en: 1 }) }, stop = o => { Object.assign(last, o); mem.set('hashar-last', JSON.stringify(last)); };
  if (file) {
    studied();
    stop({});
  }

  const AUDIO = API + 'audio/';
// ---- listen to the note: voices, topics, speed. index.json = { note: { female: [topic starts…, length], male: […], 'uz-female': […], 'en-female': […] } }, only what is recorded
  // own: 'uz-' or 'en-', a page with recordings in its own language; '' plays the Russian ones and says so on a translated page
  const player = (marks, own) => {
    const key = own ? own.slice(0, 2) + '/' + file : file, R = (ru, mine, rus, e, eOwn) => L(ru, own ? mine : rus, own ? eOwn : e);
    const secs = $('main section').filter(s => /^t\d+$/.test(s.id)), names = secs.map(s => s.querySelector('h2').lastChild.textContent.replace(/\u00ad/g, ''));
    const icon = d => '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>';
    const PLAY = icon('M7 4.600v14.800a1 1 0 0 0 1.500.9l12-7.400a1 1 0 0 0 0-1.800l-12-7.400A1 1 0 0 0 7 4.600z'), PAUSE = icon('M6.500 4h3.500v16H6.500zM14 4h3.500v16H14z');
    const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    const saved = json('hashar-audio', {}), rates = [1, 1.25, 1.5, 2, .75];
    const kept = { natasha: 'female', dmitri: 'male' }[saved.v] || saved.v; // the voices before 2026-12-27
    let voice = marks[kept] ? kept : Object.keys(marks)[0], rate = rates.includes(saved.r) ? saved.r : 1, at = -1, want = saved.p?.[key] || 0, wrote = 0, fresh = true; // fresh: the file is not at its place yet, trust "want"
    const len = () => marks[voice].at(-1), starts = () => marks[voice].slice(0, -1);
    const topic = t => Math.max(0, starts().findLastIndex(s => s <= t + .05));
    const el = document.createElement('div');
    el.className = 'player';
    el.setAttribute('role', 'region'); el.setAttribute('aria-label', R('Озвучка конспекта', 'Konspekt ovozi', 'Konspekt ovozi, rus tilida'));
    el.innerHTML = '<div class="now"><button type="button" class="ttl"></button><span class="tm"></span><button type="button" class="off" aria-label="' + L('Закрыть плеер', 'Pleyerni yopish') + '">' + icon('M6.400 5L12 10.600 17.600 5 19 6.400 13.400 12 19 17.600 17.600 19 12 13.400 6.400 19 5 17.600 10.600 12 5 6.400z') + '</button></div>'
      + '<input type="range" class="seek" min="0" step="1" aria-label="' + L('Место в записи', 'Yozuvdagi joy') + '">'
      + '<div class="ctl"><div class="voice" role="group" aria-label="' + L('Голос', 'Ovoz') + '"><button type="button" data-v="female">' + L('Жен.', 'Ayol') + '</button><button type="button" data-v="male">' + L('Муж.', 'Erkak') + '</button></div>'
      + '<div class="mid"><button type="button" class="prev" aria-label="' + L('Предыдущая тема', 'Oldingi mavzu') + '">' + icon('M6 5h2.500v14H6zM19 5.900v12.200a.9.9 0 0 1-1.400.7L9.500 12.700a.9.9 0 0 1 0-1.400l8.100-6.100a.9.9 0 0 1 1.400.7z') + '</button><button type="button" class="go"></button><button type="button" class="next" aria-label="' + L('Следующая тема', 'Keyingi mavzu') + '">' + icon('M15.500 5H18v14h-2.500zM5 5.900v12.200a.9.9 0 0 0 1.400.7l8.100-6.100a.9.9 0 0 0 0-1.400L6.400 5.200A.9.9 0 0 0 5 5.900z') + '</button></div>'
      + '<button type="button" class="spd"></button></div><p class="err" role="alert"></p>';
    const p = s => el.querySelector(s), au = new Audio(), seek = p('.seek'), go = p('.go');
    au.preload = 'none';
    const pos = () => fresh ? want : au.currentTime;
    const keep = () => { const a = json('hashar-audio', {}), q = a.p || {}, t = Math.floor(pos()); delete q[key]; if (t > 3 && t < len() - 5) q[key] = t; mem.set('hashar-audio', JSON.stringify({ v: voice, r: rate, p: Object.fromEntries(Object.entries(q).slice(-40)) })); };
    const paint = () => {
      const t = pos(), i = topic(t), open = el.classList.contains('open'), on = !au.paused;
      if (seek !== document.activeElement || !seek.dataset.drag) seek.value = t;
      seek.style.setProperty('--at', t / len() * 100 + '%');
      seek.setAttribute('aria-valuetext', clock(t) + L(' из ', ' / ') + clock(len()) + ', ' + names[i]);
      p('.tm').textContent = clock(t) + ' / ' + clock(len());
      if (at !== i) {
        at = i;
        p('.ttl').textContent = names[i];
        p('.ttl').setAttribute('aria-label', L('Показать в тексте: ', 'Matnda koʻrsatish: ') + names[i]);
        if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: names[i], artist: h1, album: 'Hashar' });
      }
      secs.forEach((s, n) => s.classList.toggle('heard', open && n === i));
    };
    const state = () => {
      const on = !au.paused && !au.error, open = el.classList.contains('open');
      go.innerHTML = (on ? PAUSE : PLAY) + (open ? '' : '<span>' + (want ? R('Слушать дальше', 'Davomini tinglash', 'Ruscha davomini tinglash', 'Go on in Russian') : R('Слушать', 'Tinglash', 'Ruscha tinglash', 'In Russian')) + ', ' + Math.max(1, Math.round((len() - want) / 60 / rate)) + L(' мин', ' daq') + '</span>');
      open ? go.setAttribute('aria-label', on ? L('Пауза', 'Pauza') : L('Слушать', 'Tinglash')) : go.removeAttribute('aria-label');
      $('.voice button', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === voice));
      p('.spd').textContent = String(rate).replace('.', ',') + '×';
      p('.spd').setAttribute('aria-label', L('Скорость ', 'Tezlik ') + String(rate).replace('.', ','));
      seek.max = Math.floor(len());
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
      paint();
    };
    const load = () => { fresh = true; au.src = AUDIO + own + voice + '/' + file + '.mp3'; au.defaultPlaybackRate = au.playbackRate = rate; };
    const play = () => {
      p('.err').textContent = '';
      if (!au.src || au.error) load();
      el.classList.add('open');
      au.play().catch(e => { if (e.name !== 'AbortError') fail(); });
    };
    const fail = () => { p('.err').textContent = navigator.onLine ? L('Звук не загрузился. Нажми «Слушать» ещё раз.', 'Ovoz yuklanmadi. Tinglash tugmasini yana bos.') : L('Нет интернета. Подключись и нажми «Слушать».', 'Internet yoʻq. Ulanib, tinglash tugmasini bos.'); state(); };
    const jump = t => { want = Math.max(0, Math.min(len() - .5, t)); if (!fresh) au.currentTime = want; paint(); keep(); };
    const step = d => { const t = pos(), i = topic(t), s = starts(); jump(d < 0 ? (t - s[i] > 4 ? s[i] : s[Math.max(0, i - 1)]) : s[i + 1] ?? len() - .5); };
    au.addEventListener('loadedmetadata', () => { if (want) au.currentTime = want; fresh = false; au.playbackRate = rate; });
    au.addEventListener('timeupdate', () => { if (fresh || au.seeking) return; want = au.currentTime; paint(); if (Date.now() - wrote > 4000) { wrote = Date.now(); keep(); } });
    au.addEventListener('play', state);
    au.addEventListener('pause', () => { keep(); state(); });
    au.addEventListener('waiting', () => el.classList.add('wait'));
    ['playing', 'pause', 'error'].forEach(e => au.addEventListener(e, () => el.classList.remove('wait')));
    au.addEventListener('error', () => { if (au.getAttribute('src')) fail(); });
    au.addEventListener('ended', () => { want = 0; au.currentTime = 0; keep(); state(); });
    go.addEventListener('click', () => { au.paused || au.error ? play() : au.pause(); });
    p('.prev').addEventListener('click', () => step(-1));
    p('.next').addEventListener('click', () => step(1));
    p('.ttl').addEventListener('click', () => secs[at].scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }));
    p('.off').addEventListener('click', () => { au.pause(); want = pos(); el.classList.remove('open'); state(); go.focus({ preventScroll: true }); });
    p('.spd').addEventListener('click', () => { rate = rates[(rates.indexOf(rate) + 1) % rates.length]; au.defaultPlaybackRate = au.playbackRate = rate; keep(); state(); });
    seek.addEventListener('pointerdown', () => { seek.dataset.drag = 1; });
    seek.addEventListener('change', () => { delete seek.dataset.drag; });
    seek.addEventListener('input', () => jump(+seek.value));
    // the other voice reads at its own pace: go on from the same place of the same topic
    $('.voice button', el).forEach(b => { b.hidden = !marks[b.dataset.v]; b.addEventListener('click', () => {
      if (b.dataset.v === voice) return;
      const t = pos(), i = topic(t), a = marks[voice], part = (t - a[i]) / (a[i + 1] - a[i]), on = !au.paused;
      voice = b.dataset.v;
      want = marks[voice][i] + part * (marks[voice][i + 1] - marks[voice][i]);
      if (au.src) { load(); if (on) play(); }
      keep(); state();
    }); });
    if ('mediaSession' in navigator) [['play', play], ['pause', () => au.pause()], ['previoustrack', () => step(-1)], ['nexttrack', () => step(1)]].forEach(([a, f]) => { try { navigator.mediaSession.setActionHandler(a, f); } catch {} });
    addEventListener('pagehide', () => { if (au.src) keep(); });
    document.body.append(el);
    document.body.classList.add('has-player');
    const by = document.createElement('p');
    by.innerHTML = R('Озвучка синтезирована программой <a href="https://huggingface.co/ai-sage/GigaEdge-Models">GigaEdge TTS</a> (лицензия MIT), высота голоса изменена.', 'Ovoz <a href="https://huggingface.co/ali10x/ovoz-tts-v1">Ovoz TTS</a> (Apache 2.0) va <a href="https://huggingface.co/ResembleAI/chatterbox">Chatterbox</a> (MIT) dasturlarida sintez qilingan. Talaffuzda xato uchrashi mumkin.', 'Ovoz hozircha faqat rus tilida. U <a href="https://huggingface.co/ai-sage/GigaEdge-Models">GigaEdge TTS</a> dasturida sintez qilingan (MIT litsenziyasi), ovoz balandligi oʻzgartirilgan.', 'So far the voice is only in Russian. It was made with <a href="https://huggingface.co/ai-sage/GigaEdge-Models">GigaEdge TTS</a> (MIT licence), the pitch is changed.', 'The voice was made with <a href="https://huggingface.co/hexgrad/Kokoro-82M">Kokoro</a> (Apache 2.0) and <a href="https://huggingface.co/ResembleAI/chatterbox">Chatterbox</a> (MIT). Some words may be mispronounced.');
    document.querySelector('footer').firstElementChild.after(by);
    state();
  };
  if (file) fetch(AUDIO + 'index.json').then(r => r.json()).then(m => {
    const all = m[file], own = en ? 'en-' : uz ? 'uz-' : '', of = p => Object.fromEntries(Object.entries(all).filter(([v]) => p ? v.startsWith(p) : !v.includes('-')).map(([v, a]) => [v.slice(p.length), a]));
    if (all) Object.keys(of(own)).length ? player(of(own), own) : player(of(''), '');
  }).catch(() => {}); // no sound yet: the note works without it

  // ---- a question after every topic; the best teacher is the explanation, so it opens after any answer
  const tests = $('.test'), sum = document.querySelector('.sum'), again = document.querySelector('.again');
  if (tests.length) {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Shantell+Sans:wght@600&display=swap' })); // the chalk
    const all = () => json('hashar-test', {});
    // first recall the answer yourself, then see the options
    const hide = t => {
      const o = t.querySelector('.opts'), b = document.createElement('button');
      t.querySelector('.recall')?.remove();
      b.type = 'button'; b.className = 'recall'; b.textContent = L('Есть ответ? Показать варианты', 'Javobing bormi? Variantlarni koʻrsatish');
      b.addEventListener('click', () => { b.remove(); o.hidden = false; o.querySelector('button').focus({ preventScroll: true }); });
      o.hidden = true; o.before(b);
    };
    // mistakes come back at the end of the note until they are answered right
    const fix = document.createElement('div'), missed = [];
    fix.className = 'fix';
    sum.after(fix);
    const fixed = new Set(), strip = (cls, at) => { const d = document.createElement('div'); d.className = cls; d.dataset.at = at; return d; };
    tests.forEach((t, n) => t.prepend(strip('row', n)));
    sum.before(strip('end row', -1));
    const rows = () => { const a = all()[file] || {}, laid = tests.map((t, n) => a[n] === 1 || fixed.has(n)); $('.row').forEach(r => Rep.row(r, laid, +r.dataset.at)); };
    const retry = () => {
      fix.replaceChildren();
      if (!missed.length) return;
      const t = missed[0], c = t.cloneNode(true), why = c.querySelector('.why'), o = c.querySelector('.opts'), h = document.createElement('p');
      h.className = 'fixh'; h.textContent = L('Вернёмся к ошибкам: ' + many(missed.length, 'вопрос', 'вопроса', 'вопросов'), `Xatolarga qaytamiz: ${missed.length} ta savol`, `Back to your mistakes: ${missed.length} question${missed.length > 1 ? 's' : ''}`);
      why.hidden = true; o.hidden = false;
      const list = $('button', o).map((b, i) => { b.disabled = false; b.className = ''; b.dataset.i = i; return b; });
      list.sort(() => Math.random() - .5).forEach(b => o.append(b));
      list.forEach(b => b.addEventListener('click', () => {
        const ok = b.dataset.i === t.dataset.ok, go = document.createElement('button');
        list.forEach(x => { x.disabled = true; x.classList.toggle('good', x.dataset.i === t.dataset.ok); });
        if (!ok) b.classList.add('bad');
        why.firstElementChild.textContent = ok ? L('Верно. ', 'Toʻgʻri. ') : L('Пока нет, спросим ещё раз. ', 'Hali emas, yana bir bor soʻraymiz. '); why.hidden = false;
        missed.shift(); ok ? fixed.add(tests.indexOf(t)) : missed.push(t);
        rows();
        go.type = 'button'; go.className = 'recall'; go.textContent = missed.length ? L('Дальше', 'Keyingisi') : L('Готово', 'Tayyor');
        go.addEventListener('click', () => { retry(); (fix.querySelector('.opts button') || again).focus({ preventScroll: true }); });
        c.append(go);
      }));
      fix.append(h, c);
    };
    const soon = document.createElement('p');
    soon.innerHTML = L('Завтра спросим эти темы ещё раз, чтобы они не забылись. <a href="repeat.html">Повтор и напоминания</a>', 'Unutilmasligi uchun ertaga bu mavzularni yana soʻraymiz. <a href="../repeat.html">Takrorlash va eslatmalar</a>', 'Tomorrow we will ask about these topics again, so that you do not forget them. <a href="../repeat.html">Repeat and reminders</a> (in Russian)');
    fix.after(soon);
    const total = () => {
      const r = Object.values(all()[file] || {}), ok = r.filter(Boolean).length;
      sum.textContent = r.length < tests.length ? L(`Отвечено ${r.length} из ${tests.length}, верно ${ok}`, `${tests.length} tadan ${r.length} tasiga javob berilgan, toʻgʻri: ${ok}`, `Answered ${r.length} of ${tests.length}, correct ${ok}`) : L(`Верно ${ok} из ${tests.length}. `, `${tests.length} tadan ${ok} tasi toʻgʻri. `, `${ok} of ${tests.length} correct. `) + (ok === tests.length ? L('Тема твоя!', 'Mavzu seniki!') : ok * 3 >= tests.length * 2 ? L('Хорошо. Перечитай темы с ошибками.', 'Yaxshi. Xato qilgan mavzularni qayta oʻqi.') : L('Прочитай конспект ещё раз и повтори.', 'Konspektni yana bir oʻqib, takrorla.'));
      rows();
      again.hidden = !r.length;
      soon.hidden = r.length < tests.length;
      stop({ left: r.length ? tests.length - r.length : 0 });
    };
    const paint = (t, pick) => {
      const why = t.querySelector('.why'), ok = +t.dataset.ok;
      $('button', t).forEach((b, i) => {
        b.disabled = pick != null;
        b.classList.toggle('good', pick != null && i === ok);
        b.classList.toggle('bad', pick != null && i === pick && i !== ok);
      });
      why.hidden = pick == null;
      if (pick != null) why.firstElementChild.textContent = pick === ok ? L('Верно. ', 'Toʻgʻri. ') : L('Пока нет, вернёмся к этому в конце. ', 'Hali emas, oxirida bunga qaytamiz. ');
    };
    tests.forEach((t, n) => $('button', t).forEach((b, i) => b.addEventListener('click', () => {
      const a = all();
      (a[file] ??= {})[n] = i === +t.dataset.ok ? 1 : 0;
      mem.set('hashar-test', JSON.stringify(a));
      paint(t, i);
      total();
      Rep.seen(file, n, i === +t.dataset.ok);
      if (i !== +t.dataset.ok) { missed.push(t); if (missed.length === 1 || !fix.querySelector('.good')) retry(); }
      navigator.vibrate?.(i === +t.dataset.ok ? 12 : [20, 40, 20]);
    })));
    again.addEventListener('click', () => { const a = all(); delete a[file]; mem.set('hashar-test', JSON.stringify(a)); tests.forEach(t => { paint(t, null); hide(t); }); missed.length = 0; fixed.clear(); retry(); total(); tests[0].scrollIntoView({ block: 'center' }); });
    tests.forEach(hide);
    total();
  }
  const links = $('.toc a'), strip = document.querySelector('.toc div');
  if (!links.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(a => {
      const on = a.getAttribute('href') === '#' + e.target.id;
      on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
      if (on) {
        strip.scrollTo({ left: a.offsetLeft - 16 });
        if (file) stop({ id: e.target.id, t: a.textContent });
      }
    });
  }), { rootMargin: '-25% 0px -65% 0px' });
  $('main section').forEach(s => io.observe(s));
})();
