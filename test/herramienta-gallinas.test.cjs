const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');

const html = readFileSync(require('node:path').join(__dirname, '../herramienta-gallinas.html'), 'utf8');
const modelo = html.slice(html.indexOf('const LINEAS ='), html.indexOf('/* ================= UTILIDADES'));
const { diasDelPrimerAnio, simular } = vm.runInNewContext(
  modelo + '\n({ diasDelPrimerAnio, simular })'
);

const escenario = {
  aves: 500,
  linea: 'hyline',
  fecha: '2025-12-02',
  edadLlegada: 16,
  precioHuevo: 42,
  costoAlimento: 9.8,
  costoPollita: 145,
  mortMensual: 0.8,
  otrosPct: 15
};

function cerca(actual, esperado) {
  assert.ok(Math.abs(actual - esperado) < 1e-7, `Esperaba ${esperado}. Recibí ${actual}.`);
}

test('los 12 meses incluyen solo los días de la semana final anteriores al aniversario', () => {
  for (const [fecha, dias] of [['2025-12-02', 365], ['2023-12-02', 366], ['2024-02-29', 365]]) {
    assert.equal(diasDelPrimerAnio(fecha), dias);
    const resultado = simular({ ...escenario, fecha });
    const saldo52Semanas = resultado.rows[51].acum;
    const saldoParcial = resultado.rows[52].margen * (dias % 7) / 7;
    cerca(resultado.gan12m, saldo52Semanas + saldoParcial);
    assert.notEqual(resultado.gan12m, resultado.rows[52].acum);
    assert.equal(resultado.acumFinal, resultado.rows.at(-1).acum);
  }
});

test('el costo acumulado y la venta promedio concuerdan con la tabla semanal', () => {
  const resultado = simular(escenario);
  const ingreso = resultado.rows.reduce((suma, fila) => suma + fila.ing, 0);
  const costos = resultado.rows.reduce((suma, fila) => suma + fila.costoOperativo, escenario.aves * escenario.costoPollita);
  cerca(resultado.costoHuevo * resultado.huevosTot, costos);
  cerca(resultado.precioHuevoUnidad * resultado.huevosTot, ingreso);
  cerca(resultado.acumFinal, ingreso - costos);
  assert.equal(resultado.rows.find(fila => fila.acum >= 0)?.w, resultado.eqSem);
});

test('un escenario de pérdida mantiene saldo negativo y no inventa un punto de equilibrio', () => {
  const resultado = simular({ ...escenario, aves: 50, precioHuevo: 1, costoAlimento: 80, mortMensual: 10, otrosPct: 50 });
  assert.equal(resultado.eqSem, null);
  assert.ok(resultado.gan12m < 0);
  assert.ok(resultado.acumFinal < resultado.gan12m);
  assert.ok(Number.isFinite(resultado.costoHuevo));
});


const campos = html.slice(html.indexOf('const CAMPOS ='), html.indexOf('function actualizarControles'));
const guardado = html.slice(html.indexOf('const CLAVE_ESCENARIO ='), html.indexOf("$('btnRecargar').addEventListener"));

function abrirEscenario(localStorage, locks) {
  const valores = {};
  const mensajes = [];
  const contexto = {
    localStorage, navigator: { locks }, avisar: mensaje => mensajes.push(mensaje),
    $: id => valores[id] ??= {}
  };
  const controles = vm.runInNewContext(
    campos + guardado + '\n({ cargarEscenario, guardarConBloqueo })',
    contexto
  );
  return { ...controles, valores, mensajes };
}

function memoriaEscenario(inicial) {
  const clave = 'vp_simulador_escenario';
  const mapa = new Map(inicial === null ? [] : [[clave, inicial]]);
  const escrituras = [];
  return {
    getItem: key => mapa.get(key) ?? null,
    setItem(key, value) {
      escrituras.push(key);
      mapa.set(key, value);
    },
    get actual() { return mapa.get(clave); },
    escrituras
  };
}

test('abre un escenario plano anterior con valores cero y conserva sus campos al guardar', async () => {
  const previo = JSON.stringify({ ...escenario, aves:750, costoPollita:0, otrosPct:0, anotacion:'Lote de diciembre' });
  const storage = memoriaEscenario(previo);
  const vista = abrirEscenario(storage);
  assert.equal(vista.cargarEscenario(), true);
  assert.equal(vista.valores.inAves.value, 750);
  assert.equal(vista.valores.inFecha.value, escenario.fecha);
  assert.equal(vista.valores.inPollita.value, 0);
  assert.equal(vista.valores.inOtros.value, 0);
  assert.equal(storage.actual, previo);
  assert.deepEqual(storage.escrituras, []);
  assert.equal(await vista.guardarConBloqueo({ ...escenario, aves:800 }), true);
  assert.equal(JSON.parse(storage.actual).anotacion, 'Lote de diciembre');
  assert.equal(JSON.parse(storage.actual).aves, 800);
  assert.deepEqual(storage.escrituras, ['vp_simulador_escenario']);
});

test('una pestaña desactualizada no pisa el guardado reciente', async () => {
  const storage = memoriaEscenario(JSON.stringify(escenario));
  const nombresDeBloqueo = [];
  const locks = { async request(clave, tarea) { nombresDeBloqueo.push(clave); return tarea(); } };
  const anterior = abrirEscenario(storage);
  const reciente = abrirEscenario(storage, locks);
  assert.equal(anterior.cargarEscenario(), true);
  assert.equal(reciente.cargarEscenario(), true);
  assert.equal(await reciente.guardarConBloqueo({ ...escenario, aves:950 }), true);
  assert.equal(await anterior.guardarConBloqueo({ ...escenario, aves:850 }), false);
  assert.equal(anterior.valores.inAves.value, 500);
  assert.equal(JSON.parse(storage.actual).aves, 950);
  assert.deepEqual(nombresDeBloqueo, ['vp_simulador_escenario']);
  assert.equal(anterior.cargarEscenario(), true);
  assert.equal(anterior.valores.inAves.value, 950);
});

test('conserva datos ilegibles sin sobrescribirlos ni siquiera tras intentar guardar', async () => {
  const storage = memoriaEscenario('{guardado parcial');
  const vista = abrirEscenario(storage);
  assert.equal(vista.cargarEscenario(), false);
  assert.match(vista.mensajes.join(' '), /se conservan/);
  await assert.rejects(() => vista.guardarConBloqueo(escenario));
  assert.deepEqual(storage.escrituras, []);
  assert.equal(storage.actual, '{guardado parcial');
});
