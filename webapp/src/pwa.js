'use strict';
// Solo nella web app (aggiunto da webapp/build.js): gioco offline, aggiornamenti e salvataggio meno esposto alle pulizie del browser.
(() => {
  // Chiede al browser di non cancellare da solo i dati del sito (dove non è supportato non succede nulla)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker, updating = !!sw.controller;
  sw.register('sw.js').then(reg => {
    // Su iPhone l'app aperta dalla schermata Home torna dal background senza ricaricarsi: si controlla al ritorno
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { }); });
  }).catch(() => { });
  // Al primo avvio il service worker prende il controllo senza novità; dopo, un cambio vuol dire una versione nuova
  sw.addEventListener('controllerchange', () => {
    if (!updating || document.getElementById('pwaUpdate')) return;
    const b = document.createElement('button');
    b.id = 'pwaUpdate';
    b.textContent = '✨ Nuova versione: tocca per aggiornare';
    b.style.cssText = 'position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top));transform:translateX(-50%);z-index:70;' +
      'white-space:nowrap;padding:8px 14px;border-radius:18px;background:var(--card2);color:var(--txt);border:1px solid var(--acc);font-weight:700;font-size:12px;box-shadow:0 4px 18px #000a';
    b.onclick = () => { Game.save(); location.reload(); };
    document.body.appendChild(b);
  });
})();
