const photoData = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function catalogPhoto(value) {
  if (typeof value !== 'string' || value.length > 700000) return '';
  if (photoData.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function catalogProducts(rows) {
  if (!Array.isArray(rows)) throw Error('Respuesta de catálogo inválida.');
  const seen = new Set();
  return rows.flatMap(row => {
    if (!row || !/^LH-\d{4,8}$/.test(row.sku) || seen.has(row.sku)) return [];
    const name = String(row.name ?? '').trim(), desc = String(row.description ?? '').trim();
    const category = String(row.category ?? '').trim();
    if (!name || !desc || !category) return [];
    seen.add(row.sku);
    const price = row.price == null ? null : Number(row.price);
    return [{
      id: row.sku, name, desc, category,
      img: catalogPhoto(row.image) || 'assets/producto-1.webp',
      gallery: Array.isArray(row.gallery) ? row.gallery.map(catalogPhoto).filter(Boolean) : [],
      aliases: Array.isArray(row.alternate_codes) ? row.alternate_codes.filter(x => /^LH-\d{4,8}$/.test(x)) : [],
      price: Number.isFinite(price) && price > 0 ? price : null,
      stock: null,
      inquiryOnly: true
    }];
  });
}

export async function loadCatalog({url, key}) {
  const target = new URL('/rest/v1/lq_hogar_catalog', url);
  target.searchParams.set('select', 'sku,name,description,category,image,gallery,alternate_codes,price,revision');
  target.searchParams.set('listed', 'eq.true');
  target.searchParams.set('order', 'sku');
  const products = [];
  const pageSize = 300;
  for (let offset = 0; ; offset += pageSize) {
    target.searchParams.set('limit', String(pageSize));
    target.searchParams.set('offset', String(offset));
    const response = await fetch(target, {headers: {apikey: key}, cache: 'no-store', signal: AbortSignal.timeout(12000)});
    if (!response.ok) throw Error('No pudimos cargar el catálogo actualizado.');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw Error('Respuesta de catálogo inválida.');
    products.push(...rows);
    if (rows.length < pageSize) break;
  }
  return {products: catalogProducts(products), revision: products.map(row => row.sku + ':' + row.revision).join(',')};
}
