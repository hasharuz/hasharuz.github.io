// Hashar reminders. The push comes empty; the text is made here from what the page saved on this phone (notes.js, remind).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// a push cannot carry its own sound, so an open Hashar page rings the school bell; the phone then stays silent
const rung = async () => {
  const tabs = await self.clients.matchAll({ type: 'window' });
  for (const c of tabs.sort((a, b) => b.focused - a.focused)) {
    const ok = await new Promise(done => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = e => done(e.data === true);
      setTimeout(done, 1500, false);
      c.postMessage('ring', [port2]);
    });
    if (ok) return true;
  }
  return false;
};

self.addEventListener('push', e => e.waitUntil((async () => {
  let s = {};
  try { s = await (await (await caches.open('hashar-rep')).match('state')).json(); } catch {}
  const today = new Date().toLocaleDateString('sv'), n = (s.dates || []).filter(d => d <= today).length, l = s.last || {};
  const word = n % 10 === 1 && n % 100 !== 11 ? 'вопрос' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'вопроса' : 'вопросов';
  const open = l.left && /^[a-z0-9]+$/.test(l.f);
  const [title, body, url] = n ? ['Звонок на повтор', `Сегодня ${n} ${word}, это пара минут.` + (open ? ` И вы не закончили «${l.h}».` : ''), 'repeat.html?bell']
    : open ? ['Конспект ждёт', `«${l.h}»: осталось ответить на вопросы: ${l.left}.`, l.f + '.html' + (/^t\d+$/.test(l.id) ? '#' + l.id : '')]
    : ['Hashar', 'Загляните на минуту: повторим пройденное.', 'repeat.html?bell'];
  const silent = await rung();
  await self.registration.showNotification(title, { body, icon: '../app/icon-192.png', tag: 'repeat', renotify: !silent, silent, data: url });
})()));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(new URL(e.notification.data || './', self.registration.scope)));
});
