const requestStorage = 'lq-hogar-order-request-v1';
let requestDraft;

async function requestIdFor(order) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(order)));
  const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (!requestDraft) {
    try { requestDraft = JSON.parse(sessionStorage.getItem(requestStorage)); } catch {}
  }
  if (requestDraft?.fingerprint !== fingerprint || !/^[a-f0-9-]{36}$/i.test(requestDraft.id)) {
    requestDraft = { fingerprint, id: crypto.randomUUID() };
    try { sessionStorage.setItem(requestStorage, JSON.stringify(requestDraft)); } catch {}
  }
  return requestDraft.id;
}

export function clearOrderRequest() {
  requestDraft = null;
  try { sessionStorage.removeItem(requestStorage); } catch {}
}

const price = amount => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0;
const money = new Intl.NumberFormat('es-AR', {style:'currency', currency:'ARS'});

export async function registerHogarOrder(config, order) {
  if (!config?.url || !config?.key) throw Error('El registro de pedidos está temporalmente indisponible.');
  const id = await requestIdFor(order);
  const url = new URL('/rest/v1/rpc/lq_register_hogar_order', config.url);
  const response = await fetch(url, {
    method:'POST',
    headers:{apikey:config.key,'Content-Type':'application/json'},
    body:JSON.stringify({p_request_id:id, ...order}),
    signal:AbortSignal.timeout(15000)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const message = result?.code === '22023' ? result.message : 'No pudimos confirmar el registro. Reintentá desde este paso.';
    throw Error(message);
  }
  if (result?.ok !== true || result.id !== id || !/^HOGAR-[0-9A-F]{12}$/.test(result.reference)
    || !(result.total === null || price(result.total)) || !price(result.known_subtotal)
    || !Array.isArray(result.items) || result.items.length !== order.p_items.length) {
    throw Error('No pudimos verificar el registro. Reintentá desde este paso.');
  }
  return result;
}

export function hogarOrderAmount(receipt) {
  return receipt.total === null ? 'A confirmar' : money.format(receipt.total);
}

export function hogarWhatsApp(phone, order, receipt) {
  const delivery = order.p_delivery === 'retiro' ? 'para retirar' : 'para envío a mi domicilio en ' + order.p_address;
  const payment = {transferencia:'Transferencia',al_retirar:'Pagar al retirar',al_recibir:'Pagar al recibir'}[order.p_payment];
  const amount = receipt.total === null
    ? 'El total está a confirmar.'+(receipt.known_subtotal>0?' Subtotal de los artículos con precio: '+money.format(receipt.known_subtotal)+'.':'')
    : 'El total de los productos es de '+money.format(receipt.total)+' pesos.';
  const items = receipt.items.map(item=>'• '+item.name+(item.variant && item.variant!=='Única'?' · '+item.variant:'')+' × '+item.qty).join('\n');
  const message = [
    'Hola Any, hice un pedido en la web de La Queña Hogar con el código '+receipt.reference+' '+delivery+'.',
    amount,
    'Forma de pago elegida: '+payment+'.',
    'Nombre: '+order.p_name+'.',
    '',items,'',
    '¿Me confirmás la disponibilidad y coordinamos la entrega o el retiro?'
  ].join('\n');
  return 'https://wa.me/'+phone+'?text='+encodeURIComponent(message);
}
