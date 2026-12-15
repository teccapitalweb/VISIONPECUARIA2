const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const { join } = require('node:path');

const html = readFileSync(join(__dirname, '../herramienta-embutidos.html'), 'utf8');
const guardado = html.slice(html.indexOf('function leerLoteGuardado()'), html.indexOf("$('imprimir').onclick"));
const claveLote = 'vp_formulador_lote_v1';
const paso = ['loteKg', 'merma', 'extras', 'porMenudeo', 'porMayoreo', 'referencia'];

function prepararStorage(anterior) {
  let raw = JSON.stringify(anterior);
  return {
    getItem(clave) {
      assert.equal(clave, claveLote);
      return raw;
    },
    setItem(clave, valor) {
      assert.equal(clave, claveLote);
      raw = valor;
    },
  };
}

function prepararPestana(localStorage) {
  const valores = {};
  const avisos = [];
  const botonGuardar = {};
  const cargarReciente = {};
  const estado = {
    localStorage, claveLote, paso, botonGuardar, cargarReciente,
    ejemplos: { Longaniza: [] },
    $: id => valores[id] ??= {},
    datos: { detalles: [{ nombre: 'Ingrediente guardado', gramos: 30, precio: 100 }] },
    cargarFilas: filas => { estado.filas = filas; },
    navigator: {},
    actualizarControles() { botonGuardar.disabled = estado.guardadoInvalido || estado.guardando; },
    informarGuardado: mensaje => avisos.push(mensaje),
    window: { confirm: () => true },
    productoActual: '',
    textoCargado: null,
    loteCargado: null,
    guardadoInvalido: false,
    guardando: false,
    ingredientesEditados: false,
  };
  const recuperar = vm.runInNewContext(guardado + '\nrecuperarGuardado', estado);
  return { valores, avisos, botonGuardar, cargarReciente, recuperar, estado };
}

const anterior = {
  producto: 'Longaniza',
  campos: ['7.5', '12', '355', '40', '15', 'Lote de prueba'],
  filas: [['Ingrediente guardado', 30, 100]],
};

test('abre lotes de la versión anterior con las cantidades y referencias originales', () => {
  const storage = prepararStorage(anterior);
  const tab = prepararPestana(storage);
  assert.equal(tab.recuperar(), true);
  assert.equal(tab.valores.loteKg.value, '7.5');
  assert.equal(tab.valores.referencia.value, 'Lote de prueba');
  assert.equal(tab.estado.filas[0][1], 30);
  assert.equal(storage.getItem(claveLote), JSON.stringify(anterior));
});

test('una pestaña desactualizada conserva su borrador y el lote moderno', async () => {
  const storage = prepararStorage(anterior);
  const primera = prepararPestana(storage);
  const segunda = prepararPestana(storage);
  primera.recuperar();
  segunda.recuperar();
  segunda.valores.loteKg.value = '8.25';
  await segunda.botonGuardar.onclick();
  primera.valores.loteKg.value = '9.75';
  await primera.botonGuardar.onclick();
  assert.equal(JSON.parse(storage.getItem(claveLote)).campos[0], '8.25');
  assert.equal(primera.valores.loteKg.value, '9.75');
  assert.match(primera.avisos.at(-1), /Otra pestaña/);
  assert.equal(primera.cargarReciente.hidden, false);
});

test('un historial ilegible se conserva sin sobrescribirlo', async () => {
  const storage = prepararStorage({ producto: 'Longaniza', campos: [], filas: null });
  const tab = prepararPestana(storage);
  assert.equal(tab.recuperar(), false);
  await tab.botonGuardar.onclick();
  assert.equal(JSON.parse(storage.getItem(claveLote)).filas, null);
  assert.match(tab.avisos.at(-1), /se conservará/);
});
