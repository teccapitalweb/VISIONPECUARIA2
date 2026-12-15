const courses = new Map([
  ['gallinas-de-postura', 'Gallinas de Postura'],
  ['embutidos-artesanales', 'Embutidos Artesanales'],
]);

const pesos = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 0,
});
const mexicoTime = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function createCheckoutExitOffer({ course, onAccept }) {
  const title = courses.get(course);
  if (!title || typeof window.HTMLDialogElement?.prototype.showModal !== 'function') return null;

  const dialog = document.createElement('dialog');
  dialog.className = 'vp-exit-offer';
  dialog.dataset.course = course;
  dialog.setAttribute('aria-labelledby', 'vp-exit-title vp-exit-course');
  dialog.setAttribute('aria-describedby', 'vp-exit-prices vp-exit-deadline');
  dialog.innerHTML = `
    <div class="vp-exit-offer__layout">
      <div class="vp-exit-offer__cover">
        <div class="vp-exit-offer__course">
          <span>Visión Pecuaria</span>
          <p id="vp-exit-course"></p>
        </div>
      </div>
      <div class="vp-exit-offer__content">
        <form class="vp-exit-offer__close" method="dialog">
          <button type="submit" aria-label="Cerrar promoción"><span aria-hidden="true">×</span></button>
        </form>
        <p class="vp-exit-offer__saving" data-vp-exit-saving></p>
        <h2 id="vp-exit-title" tabindex="-1" autofocus>¡Solo por hoy!</h2>
        <div id="vp-exit-prices" class="vp-exit-offer__prices">
          <p class="vp-exit-offer__listed">De <del data-vp-exit-before></del></p>
          <p class="vp-exit-offer__reduced"><span>A solo</span><strong data-vp-exit-price></strong><span>MXN</span></p>
        </div>
        <p id="vp-exit-deadline" class="vp-exit-offer__deadline" aria-live="polite"></p>
        <button type="button" class="vp-exit-offer__accept" data-vp-exit-accept>Aprovechar promoción <span aria-hidden="true">→</span></button>
        <form class="vp-exit-offer__dismiss" method="dialog"><button type="submit">Ahora no</button></form>
      </div>
    </div>`;

  const heading = dialog.querySelector('#vp-exit-title');
  const deadline = dialog.querySelector('#vp-exit-deadline');
  const accept = dialog.querySelector('[data-vp-exit-accept]');
  const dismiss = dialog.querySelector('.vp-exit-offer__dismiss button');
  dialog.querySelector('#vp-exit-course').textContent = title;
  let current;
  let expirationTimer;

  function close() {
    current = undefined;
    clearTimeout(expirationTimer);
    if (dialog.open) dialog.close();
  }

  function expire() {
    if (!dialog.open) return;
    deadline.textContent = 'La promoción ha terminado.';
    if (document.activeElement === accept) dismiss.focus();
    accept.disabled = true;
  }

  dialog.addEventListener('close', () => {
    if (!dialog.open) close();
  });
  accept.addEventListener('click', () => {
    if (!current) return;
    if (current.expiresAt <= Date.now()) {
      expire();
      return;
    }
    const { offer } = current;
    close();
    onAccept(offer);
  });

  function show(offer) {
    const expiresAt = Date.parse(offer?.venceEn);
    const before = offer?.anteriorCentavos;
    const reduced = offer?.ofertaCentavos;
    if (dialog.open || offer?.moneda !== 'MXN' || !Number.isSafeInteger(before) ||
        !Number.isSafeInteger(reduced) || reduced <= 0 || before - reduced !== 7000 ||
        !(expiresAt > Date.now())) return false;

    dialog.querySelector('[data-vp-exit-saving]').textContent = `Ahorras ${pesos.format((before - reduced) / 100)} MXN`;
    dialog.querySelector('[data-vp-exit-before]').textContent = pesos.format(before / 100);
    dialog.querySelector('[data-vp-exit-price]').textContent = pesos.format(reduced / 100);
    const until = mexicoTime.format(expiresAt - 1);
    deadline.textContent = `Oferta disponible hasta las ${until} h, hora de Ciudad de México.`;
    accept.disabled = false;
    if (!dialog.isConnected) document.body.append(dialog);
    current = { offer, expiresAt };
    dialog.showModal();
    heading.focus({ preventScroll: true });
    expirationTimer = setTimeout(expire, expiresAt - Date.now());
    return true;
  }

  return { show, close, get open() { return dialog.open; } };
}
