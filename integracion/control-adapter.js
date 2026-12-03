import { contenidoLocal } from '../catalogo-local.js';
import { catalogPhoto, loadCatalog, loadInventoryOptions } from './catalogo-hogar.js';

const short=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const list=(value,max=24)=>Array.isArray(value)?value.slice(0,max):[];
const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-_]+/g,' ').trim();
const labels=new Map([['cocina','Cocina'],['bano','Baño'],['organizacion','Organización'],['decoracion','Decoración'],['bazar','Bazar'],['hogar','Hogar']]);
const photo=value=>typeof value==='string'&&/^assets\/[\w./-]+$/.test(value)&&!value.includes('..')?value:catalogPhoto(value);
const ids=value=>list(value).filter(x=>typeof x==='string'&&/^LH-\d{4,8}$/.test(x));
function categoryCards(products,content){
  const metadata=list(content?.categoryCards,80).filter(card=>card&&typeof card==='object');
  const categories=new Map();
  for(const item of products){
    const key=normalize(item.category);
    if(categories.has(key))continue;
    const rule=metadata.find(card=>[card.id,card.name].some(value=>normalize(value)===key));
    if(rule?.visible===false)continue;
    categories.set(key,[item.category,short(rule?.name,55)||labels.get(key)||item.category,'package',photo(rule?.image)||item.img]);
  }
  return [...categories.values()];
}
function editorialContent(row){
  const c=row?.content&&typeof row.content==='object'?row.content:{};
  const store={...contenidoLocal.tienda};
  for(const field of ['whatsapp','email','instagram','facebook','tiktok']){
    const value=short(c[field]||c.tienda?.[field],180);
    if(value)store[field]=value;
  }
  const offers=list(c.ofertas,25).filter(o=>o&&typeof o==='object'&&o.visible!==false).map(o=>({
    title:short(o.title||o.name||o.nombre,100),description:short(o.description||o.descripcion,350),
    image:photo(o.image||o.imagen),video:short(o.video,650),productIds:ids(o.productIds)
  })).filter(o=>o.title);
  const banners=list(c.banners||c.medios?.banners,10).filter(b=>b&&typeof b==='object'&&b.visible!==false).map(b=>({
    title:short(b.title||b.titulo,90),description:short(b.description||b.descripcion,140),image:photo(b.image||b.imagen||b.src),productIds:ids(b.productIds)
  })).filter(b=>b.image);
  const videos=list(c.videos||c.medios?.videos,30).map(v=>typeof v==='string'?short(v,650):{
    title:short(v?.title||v?.nombre,90),video:short(v?.video||v?.url||v?.src,650),image:photo(v?.image||v?.poster)
  }).filter(v=>typeof v==='string'?v:v.video);
  return {
    ...contenidoLocal,tienda:store,ofertas:offers,
    textos:{
      ...contenidoLocal.textos,
      hero_titulo:short(c.headline||c.textos?.hero_titulo,90)||contenidoLocal.textos.hero_titulo,
      hero_subtitulo:short(c.description||c.textos?.hero_subtitulo,150)||contenidoLocal.textos.hero_subtitulo
    },
    medios:{
      ...contenidoLocal.medios,
      banner:photo(c.banner||c.medios?.banner)||contenidoLocal.medios.banner,
      banner_video:short(c.bannerVideo||c.medios?.banner_video,650),
      banners,videos
    },
    editorial:{
      newProductIds:ids(c.newProductIds),
      recommendedProductIds:ids(c.recommendedProductIds),
      solutionProductIds:ids(c.solutionProductIds),
    },
    vipGift:{enabled:c.vipGiftEnabled===true||c.vipGiftEnabled==='true',title:short(c.vipGiftTitle,90),description:short(c.vipGiftText,450)}
  };
}

// El catálogo publicado es la única fuente de productos y precios.
// La configuración comercial opcional aporta campañas y contenido editorial.
export async function cargarTienda(){
  const cfg=window.LQ_PUBLIC_CONFIG||{};
  try{
    if(cfg.sharedCatalog!==true||!cfg.url||!cfg.key)throw Error('La tienda necesita la conexión pública de Hogar.');
    const [catalog,content]=await Promise.allSettled([
      loadCatalog(cfg),window.LQPublished?.getContent?.()
    ]);
    if(catalog.status!=='fulfilled')throw catalog.reason;
    const {products,revision}=catalog.value;
    const row=content.status==='fulfilled'?content.value:null;
    const options=row?.content?.hogarInventoryOptions===true?await loadInventoryOptions(cfg,products):'';
    const categories=categoryCards(products,row?.content);
    window.LQCatalogLoadError=null;
    return {
      products,categories,contenido:editorialContent(row),
      updatedAt:(revision||'empty')+';'+String(row?.revision||'')+';'+String(row?.updated_at||'')+';'+options
    };
  }catch(error){
    window.LQCatalogLoadError=error.message;
    return {products:[],categories:[],contenido:contenidoLocal,updatedAt:null};
  }
}
