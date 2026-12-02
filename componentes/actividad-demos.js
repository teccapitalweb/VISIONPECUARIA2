// Se publica dentro de las landings mediante inyectar.py.
function origenActividadDemo() {
  const etiqueta = new URLSearchParams(location.search).get('utm_source')?.trim().toLowerCase();
  const campanas = new Map([
    ['fb', 'facebook'], ['facebook', 'facebook'], ['ig', 'instagram'], ['instagram', 'instagram'],
    ['wa', 'whatsapp'], ['whatsapp', 'whatsapp'], ['google', 'google'], ['bing', 'bing'],
    ['tiktok', 'tiktok'], ['youtube', 'youtube'], ['email', 'email'], ['newsletter', 'email']
  ]);
  if (campanas.has(etiqueta)) return campanas.get(etiqueta);
  if (!document.referrer) return etiqueta ? 'unknown' : 'direct';
  try {
    const host = new URL(document.referrer).hostname;
    if (host === location.hostname || /^(www\.)?visionpecuariamx\.com$/.test(host)) return 'internal';
    for (const fuente of ['facebook', 'instagram', 'whatsapp', 'bing', 'tiktok', 'youtube']) {
      if (host === `${fuente}.com` || host.endsWith(`.${fuente}.com`)) return fuente;
    }
    if (/(^|\.)google\.(com|(?:com\.|co\.)?[a-z]{2})$/.test(host)) return 'google';
    if (host === 'wa.me') return 'whatsapp';
    if (host === 'youtu.be') return 'youtube';
  } catch (_) {
    return 'unknown';
  }
  return 'referral';
}

function crearActividadDemo({ curso, overlay, frame, duracion, claveFin, finId, selectorFin, atributoFin,
  selectorCampos, selectorBotones }) {
  if (!globalThis.crypto?.randomUUID || navigator.globalPrivacyControl === true ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1') return null;

  const endpoint = 'https://tec-capital-cursos.teccapitalweb.workers.dev/demo-events';
  const fuente = origenActividadDemo();
  let visitante, vencimiento, fin, sesion;

  function identificarVisita() {
    if (visitante) return visitante;
    visitante = crypto.randomUUID();
    try {
      const clave = 'vp_demo_visitante_v1';
      const anterior = sessionStorage.getItem(clave);
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(anterior || '')) {
        visitante = anterior;
      } else {
        sessionStorage.setItem(clave, visitante);
      }
    } catch (_) { /* Se conserva el identificador solo en la memoria de la página. */ }
    return visitante;
  }

  function enviar(evento) {
    const ms = sesion.acumulado + (sesion.desde === null ? 0 : performance.now() - sesion.desde);
    fetch(endpoint, {
      method: 'POST', credentials: 'omit', keepalive: true, referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ course: curso, session: sesion.id, visitor: identificarVisita(),
        event: evento, source: fuente, elapsed: evento === 'open' ? 0 : Math.min(duracion, Math.floor(ms)) })
    }).catch(() => {});
  }

  function iniciar() {
    if (sesion || !fin || fin.matches(selectorFin) ||
        !overlay.open || document.visibilityState !== 'visible' || Date.now() >= vencimiento) return;
    sesion = { id: crypto.randomUUID(), desde: performance.now(), acumulado: 0, usada: false };
    enviar('open');
  }

  function terminar(evento) {
    if (!sesion) return;
    enviar(evento);
    sesion = null;
  }

  function sincronizar() {
    if (!sesion) { iniciar(); return; }
    const ahora = performance.now();
    if (document.visibilityState !== 'visible') {
      if (sesion.desde !== null) sesion.acumulado += ahora - sesion.desde;
      sesion.desde = null;
    } else if (sesion.desde === null) {
      if (Date.now() >= vencimiento) terminar('leave');
      else sesion.desde = ahora;
    }
  }

  function registrarUso(evento) {
    if (!sesion || sesion.usada || sesion.desde === null || !overlay.open || !evento.isTrusted || Date.now() >= vencimiento) return;
    const selector = evento.type === 'click' ? selectorBotones : selectorCampos;
    if (!evento.target.closest?.(selector)) return;
    sesion.usada = true;
    enviar('use');
  }

  document.addEventListener('visibilitychange', sincronizar);
  window.addEventListener('pagehide', () => terminar('leave'));
  window.addEventListener('pageshow', sincronizar);

  return {
    iniciar,
    cerrar() { terminar('leave'); },
    listo() {
      const doc = frame.contentDocument;
      if (!doc?.body?.classList.contains('demo')) return;
      fin = doc.getElementById(finId);
      if (!fin) return;
      vencimiento = Date.now() + duracion;
      try { vencimiento = Number(localStorage.getItem(claveFin)) || vencimiento; } catch (_) {}
      new MutationObserver(() => {
        if (!sesion || !fin.matches(selectorFin)) return;
        const visible = overlay.open && document.visibilityState === 'visible' && sesion.desde !== null;
        terminar(visible ? 'finish' : 'leave');
      }).observe(fin, { attributes: true, attributeFilter: [atributoFin] });
      doc.addEventListener('input', registrarUso);
      doc.addEventListener('change', registrarUso);
      doc.addEventListener('click', registrarUso, { capture: true });
      iniciar();
    }
  };
}
