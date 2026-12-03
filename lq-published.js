(() => {
  'use strict';

  const config = window.LQ_PUBLIC_CONFIG || {};
  const business = config.business;
  const base = config.url;
  const key = config.key;
  const configured = !!base && !!key;

  async function request(path, options = {}) {
    const response = await fetch(base + path, {
      ...options,
      headers: { apikey: key, ...options.headers },
      cache: 'no-store',
      signal: options.signal || AbortSignal.timeout(12000)
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) throw Error('El servicio de la tienda no respondió correctamente (' + response.status + ').');
    return body;
  }

  async function get(requestedBusiness = business) {
    if (requestedBusiness !== business || !configured) return null;
    const fields = 'business_id,content,products,revision,updated_at';
    const rows = await request('/rest/v1/lq_web_publications?select=' + fields +
      '&business_id=eq.' + encodeURIComponent(business) + '&limit=1');
    if (!Array.isArray(rows)) throw Error('Publicación inválida.');
    if (!rows.length) return null;
    const row = rows[0];
    if (row.business_id !== business || !Array.isArray(row.products)) throw Error('Publicación inválida.');
    return row;
  }

  async function getContent() {
    if (!configured || business !== 'hogar') return null;
    const rows=await request('/rest/v1/lq_web_publications?select=content,revision,updated_at&business_id=eq.hogar&limit=1',{
      signal:AbortSignal.timeout(6000)
    });
    if(!Array.isArray(rows))throw Error('No se pudo consultar el contenido de la tienda.');
    return rows[0]||null;
  }

  async function submitOrder(requestedBusiness, customer, items, payment, delivery, reference) {
    if (!configured || business !== requestedBusiness) throw Error('El registro de pedidos todavía no está disponible.');
    if (!reference) throw Error('Falta la referencia del pedido.');
    const result = await request('/functions/v1/la-quena-pedidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business, customer, items, payment, delivery, reference })
    });
    if (result.ok !== true || (!result.id && !result.reference)) throw Error('El servidor no confirmó el pedido.');
    return result;
  }

  window.LQPublished = Object.freeze({ configured, get, getContent, submitOrder });
  window.lqSubmitOrder = submitOrder;
})();
