import { createCheckoutExitOffer } from './curso-oferta-salida.js';

const formatPrice = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

export function createCheckoutExitFlow({ backend, slug, openPayment }) {
  let activeSession = null;
  let quoteRequest = null;
  let offerShown = false;
  let acceptedOffer = null;
  const dialog = createCheckoutExitOffer({
    course: slug,
    onAccept(offer) {
      acceptedOffer = offer;
      openPayment(offer);
    }
  });
  if (!dialog) return null;

  const onLanding = () => !document.hidden &&
    !location.hash.startsWith('#mi-curso') &&
    new URLSearchParams(location.search).get('pago') !== 'ok' &&
    !document.querySelector('#mi-curso:not([hidden]), #modal-checkout.is-open');

  return {
    currentOffer() {
      return Date.parse(acceptedOffer?.venceEn) > Date.now() ? acceptedOffer : null;
    },

    unavailable() {
      acceptedOffer = null;
    },

    matchesPayment(data, promotion) {
      return data.montoCentavos === promotion.ofertaCentavos && data.moneda === 'MXN';
    },

    opened(promotion) {
      quoteRequest?.abort();
      activeSession = null;
      dialog.close();
      const regular = document.querySelector('[data-vp-pago-normal]');
      const discounted = document.querySelector('[data-vp-pago-promocion]');
      if (regular) regular.hidden = Boolean(promotion);
      discounted.hidden = true;
    },

    mounted(data, promotion, activity) {
      if (promotion) {
        const discounted = document.querySelector('[data-vp-pago-promocion]');
        discounted.textContent = ' · ' + formatPrice.format(data.montoCentavos / 100) + ' MXN';
        discounted.hidden = false;
        return;
      }

      if (!offerShown && !activity?.body?.origenSlug && data.sessionId && data.claveEntrada) {
        activeSession = {
          reference: { checkout: data.sessionId, claveEntrada: data.claveEntrada },
          headers: activity?.headers || { 'Content-Type': 'application/json' }
        };
      }
    },

    async dismissed() {
      const session = activeSession;
      activeSession = null;
      if (offerShown || !session || !onLanding()) return;

      const request = new AbortController();
      quoteRequest?.abort();
      quoteRequest = request;
      const timeout = setTimeout(() => request.abort(), 8000);

      try {
        const response = await fetch(backend + '/crear-checkout-curso/promocion-salida', {
          method: 'POST',
          headers: session.headers,
          body: JSON.stringify({ slug, ...session.reference }),
          cache: 'no-store',
          signal: request.signal
        });
        if (!response.ok) return;
        const quote = await response.json();
        if (request.signal.aborted || !onLanding() || quote.disponible !== true) return;

        offerShown = dialog.show({ ...quote, reference: session.reference });
        if (offerShown) window.vpRegalo?.sincronizar?.();
      } catch {
        // Una cotización fallida deja disponible el formulario normal.
      } finally {
        clearTimeout(timeout);
        if (quoteRequest === request) quoteRequest = null;
      }
    }
  };
}
