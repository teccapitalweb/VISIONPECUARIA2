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
