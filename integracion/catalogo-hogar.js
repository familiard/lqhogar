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
    const offer = Number(row.offer_price);
    const hasOffer = Number.isFinite(offer) && offer > 0 && offer < price;
    return [{
      id: row.sku, name, desc, category,
      img: catalogPhoto(row.image) || 'assets/producto-1.webp',
      gallery: Array.isArray(row.gallery) ? row.gallery.map(catalogPhoto).filter(Boolean) : [],
      aliases: Array.isArray(row.alternate_codes) ? row.alternate_codes.filter(x => /^LH-\d{4,8}$/.test(x)) : [],
      price: hasOffer ? offer : Number.isFinite(price) && price > 0 ? price : null,
      ...(hasOffer ? { regularPrice: price } : {}),
      stock: null,
      inquiryOnly: true
    }];
  });
}

export async function loadCatalog({url, key}) {
  const target = new URL('/rest/v1/lq_hogar_catalog', url);
  const fields = 'sku,name,description,category,image,gallery,alternate_codes,price,revision';
  target.searchParams.set('select',fields+',offer_price');
  target.searchParams.set('listed', 'eq.true');
  target.searchParams.set('order', 'sku');
  const products = [];
  const pageSize = 300;
  for (let offset = 0; ; offset += pageSize) {
    target.searchParams.set('limit', String(pageSize));
    target.searchParams.set('offset', String(offset));
    const read = () => fetch(target, {headers:{apikey:key},cache:'no-store',signal:AbortSignal.timeout(12000)});
    let response = await read();
    if (offset===0 && response.status===400) {
      const error=await response.clone().json().catch(()=>null);
      if(String(error?.message).includes('offer_price')){
        target.searchParams.set('select',fields);
        response=await read();
      }
    }
    if (!response.ok) throw Error('No pudimos cargar el catálogo actualizado.');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw Error('Respuesta de catálogo inválida.');
    products.push(...rows);
    if (rows.length < pageSize) break;
  }
  return {products: catalogProducts(products), revision: products.map(row => row.sku + ':' + row.revision).join(',')};
}

export async function loadInventoryOptions({url,key},products){
  const target=new URL('/rest/v1/rpc/lq_public_hogar_options',url);
  for(let start=0;start<products.length;start+=300){
    const group=products.slice(start,start+300);
    const response=await fetch(target,{
      method:'POST',headers:{apikey:key,'Content-Type':'application/json'},cache:'no-store',
      body:JSON.stringify({p_skus:group.map(p=>p.id)}),signal:AbortSignal.timeout(10000)
    });
    if(!response.ok)throw Error('No pudimos consultar las variantes y el stock publicados.');
    const rows=await response.json();
    if(!Array.isArray(rows))throw Error('La respuesta de variantes es inválida.');
    const byId=new Map(rows.map(row=>[row.sku,row]));
    for(const product of group){
      const row=byId.get(product.id);
      if(!row)continue;
      const variants=(Array.isArray(row.variants)?row.variants:[]).filter(v=>
        typeof v?.id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v.id)&&Number.isInteger(v.stock)&&v.stock>=0
      ).map(v=>({...v,image:catalogPhoto(v.image)}));
      product.details=String(row.details||'').slice(0,500);
      product.video=String(row.video||'').slice(0,650);
      if(!variants.length)continue;
      product.variantes=variants;
      product.verifiedVariants=true;
      product.stock=variants.reduce((sum,v)=>sum+v.stock,0);
      product.inquiryOnly=product.price===null;
    }
  }
  return JSON.stringify(products.flatMap(p=>p.verifiedVariants||p.details||p.video?[[p.id,p.variantes,p.details,p.video]]:[]));
}
