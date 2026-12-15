"""Inyecta los componentes del aula y la promoción en las dos landings.
Uso: python3 componentes/inyectar.py (idempotente)."""
import re, pathlib
raiz = pathlib.Path(__file__).resolve().parent.parent
comp = (raiz / 'componentes/mi-curso.html').read_text(encoding='utf-8').strip()
actividad = (raiz / 'componentes/actividad-cursos.js').read_text(encoding='utf-8').strip()
comp = comp.replace('/* INYECTAR ACTIVIDAD DE CURSOS */', actividad)
regalo = (raiz / 'componentes/regalo.html').read_text(encoding='utf-8').strip()
pixel = (raiz / 'componentes/pixel-cursos.js').read_text(encoding='utf-8').strip()
demos = (raiz / 'componentes/actividad-demos.js').read_text(encoding='utf-8').strip()
visitas = (raiz / 'componentes/visitas-panel.js').read_text(encoding='utf-8').strip()
estilos_salida = (raiz / 'assets/css/curso-oferta-salida.css').read_text(encoding='utf-8').strip()
dialogo_salida = (raiz / 'assets/js/curso-oferta-salida.js').read_text(encoding='utf-8').strip()
dialogo_salida = dialogo_salida.replace('export function createCheckoutExitOffer', 'function createCheckoutExitOffer', 1)
flujo_salida = (raiz / 'assets/js/checkout-oferta-salida.js').read_text(encoding='utf-8')
flujo_salida = re.sub(r'^import [^\n]*\n', '', flujo_salida).strip()
flujo_salida = flujo_salida.replace('export function createCheckoutExitFlow', 'function createCheckoutExitFlow', 1)
for nombre in ('gallinas-de-postura.html', 'embutidos-artesanales.html'):
    p = raiz / nombre
    s = p.read_text(encoding='utf-8')
    s = re.sub(r'<!-- MI-CURSO:INICIO.*?<!-- MI-CURSO:FIN -->\n?', '', s, flags=re.S)
    s = re.sub(r'<!-- regalo:inicio.*?<!-- regalo:fin -->\n?', '', s, flags=re.S)
    s = re.sub(r'<!-- pixel-cursos:inicio -->.*?<!-- pixel-cursos:fin -->',
               lambda _: '<!-- pixel-cursos:inicio -->\n<script>\n' + pixel + '\n</script>\n<!-- pixel-cursos:fin -->', s, flags=re.S)
    s = re.sub(r'<!-- actividad-demos:inicio -->.*?<!-- actividad-demos:fin -->',
               lambda _: '<!-- actividad-demos:inicio -->\n<script>\n' + demos + '\n</script>\n<!-- actividad-demos:fin -->', s, flags=re.S)
    s = re.sub(r'<!-- visitas-panel:inicio -->.*?<!-- visitas-panel:fin -->',
               lambda _: '<!-- visitas-panel:inicio -->\n<script>\n' + visitas + '\n</script>\n<!-- visitas-panel:fin -->', s, flags=re.S)
    # El dominio publica estas landings directamente, incluyendo la oferta y sus estilos.
    s = re.sub(r'<!-- vp-oferta-salida-estilos:inicio -->.*?<!-- vp-oferta-salida-estilos:fin -->',
               lambda _: '<!-- vp-oferta-salida-estilos:inicio -->\n<style>\n' + estilos_salida + '\n</style>\n<!-- vp-oferta-salida-estilos:fin -->', s, flags=re.S)
    s = re.sub(r'/\* vp-oferta-salida:inicio \*/.*?/\* vp-oferta-salida:fin \*/',
               lambda _: '/* vp-oferta-salida:inicio */\n' + dialogo_salida + '\n\n' + flujo_salida + '\n/* vp-oferta-salida:fin */', s, flags=re.S)
    # «Ya compré» abre el aula del curso dentro de la misma landing
    s = re.sub(r'href="/aula/\?curso=[a-z\-]+"', 'href="#mi-curso"', s)
    # Sin botón «Detener movimiento» en el carrusel
    s = s.replace('  <div class="vt__controls"><button type="button" class="vt__toggle" aria-pressed="false" hidden>Detener movimiento</button></div>\n', '')
    i = s.rindex('</body>')
    s = s[:i] + regalo + '\n' + comp + '\n' + s[i:]
    p.write_text(s, encoding='utf-8')
    print(nombre, 'ok', s.count('href="#mi-curso"'), 'enlaces', s.count('vt__toggle" aria'), 'toggle')
