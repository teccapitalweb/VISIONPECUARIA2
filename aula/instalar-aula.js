const MANIFIESTOS = {
  'gallinas-de-postura': '/aula/gallinas-de-postura.webmanifest',
  'embutidos-artesanales': '/aula/embutidos-artesanales.webmanifest'
};
const modoApp = matchMedia('(display-mode: standalone)');
const instaladas = new Set();
let curso = null, manifiesto = null, aviso = null, espera = false, registro;

export function desactivarInstalacionAula() {
  if (!curso) return;
  manifiesto?.remove();
  manifiesto = null;
  curso = null;
  espera = false;
  aviso = null;
  actualizarControles();
}

export function activarInstalacionAula(slug) {
  if (!Object.hasOwn(MANIFIESTOS, slug)) {
    desactivarInstalacionAula();
    return;
  }
  if (curso === slug) return;
  desactivarInstalacionAula();
  const manifiestoExistente = document.head.querySelector('link[rel="manifest"]');
  if (manifiestoExistente) return; // Respeta el manifiesto de otra aplicación.
  curso = slug;
  manifiesto = document.createElement('link');
  manifiesto.rel = 'manifest';
  manifiesto.href = MANIFIESTOS[slug];
  document.head.append(manifiesto);
  if ('serviceWorker' in navigator && !registro) {
    registro = navigator.serviceWorker.register('/aula/sw.js', { scope: '/aula/' }).catch(() => { registro = null; });
  }
  actualizarControles();
}

window.addEventListener('beforeinstallprompt', (evento) => {
  if (!curso) return;
  evento.preventDefault();
  aviso = evento;
  instaladas.delete(curso);
  actualizarControles();
});

window.addEventListener('appinstalled', () => {
  if (!curso) return;
  aviso = null;
  instaladas.add(curso);
  actualizarControles();
});

function actualizarControles() {
  document.querySelectorAll('[data-vp-instalar-aula]').forEach(pintarControl);
}

function pintarControl(bloque) {
  const activo = Boolean(curso) && bloque.dataset.vpInstalarAula === curso;
  bloque.hidden = !activo;
  if (!activo) return;
  const boton = bloque.querySelector('button');
  const abierta = modoApp.matches || navigator.standalone === true;
  const instalada = instaladas.has(curso);
  boton.disabled = abierta || instalada || espera;
  boton.textContent = abierta ? 'Aula abierta como app' : instalada ? 'Aula instalada' : espera ? 'Instalando…' : 'Instalar el aula';
}

modoApp.addEventListener?.('change', actualizarControles);

function instrucciones() {
  const ua = navigator.userAgent;
  const esIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (esIOS) return 'En Safari, toca Compartir y luego «Agregar a pantalla de inicio». Si abriste el enlace en otra app, ábrelo primero en Safari.';
  if (/Android/.test(ua)) return 'En Chrome, toca el menú ⋮ y elige «Instalar aplicación» o «Agregar a pantalla principal». Si estás dentro de otra app, ábrelo primero en Chrome.';
  if (/Edg\//.test(ua)) return 'En Edge, abre ⋯ → Aplicaciones → Instalar este sitio como una aplicación.';
  if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return 'En Safari para Mac, abre Archivo → Añadir al Dock.';
  return 'En Chrome, abre ⋮ → Guardar y compartir → Instalar página como aplicación. También puedes usar el icono de instalación de la barra de direcciones.';
}

export function conectarInstalacionAula(bloque, slug) {
  if (!bloque?.isConnected || curso !== slug) return;
  bloque.dataset.vpInstalarAula = slug;
  const boton = bloque.querySelector('button');
  const estado = bloque.querySelector('[data-vp-instalar-estado]');
  pintarControl(bloque);
  boton.onclick = async () => {
    if (curso !== slug || espera) return;
    const mostrar = (texto, ayuda = false) => {
      estado.textContent = texto;
      if (ayuda && !location.pathname.startsWith('/aula/')) {
        const enlaceAula = document.createElement('a');
        enlaceAula.href = '/aula/?curso=' + slug + '#/cuenta';
        enlaceAula.textContent = 'Abrir el aula';
        estado.append(' ', enlaceAula);
      }
      estado.hidden = false;
    };
    const evento = aviso;
    if (!evento) { mostrar(instrucciones(), true); return; }
    const enlace = manifiesto;
    aviso = null;
    espera = true;
    estado.hidden = true;
    pintarControl(bloque);
    try {
      await evento.prompt();
      const { outcome } = await evento.userChoice;
      if (manifiesto !== enlace) return;
      if (outcome === 'accepted') instaladas.add(slug);
      else mostrar('Puedes instalar el aula más tarde desde el menú del navegador.', true);
    } catch (_) {
      if (manifiesto === enlace) mostrar(instrucciones(), true);
    } finally {
      if (manifiesto === enlace) {
        espera = false;
        actualizarControles();
      }
    }
  };
}
