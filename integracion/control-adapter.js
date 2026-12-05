import { contenidoLocal } from '../catalogo-local.js';
import { catalogPhoto, loadCatalog, loadInventoryOptions } from './catalogo-hogar.js';

const short=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const list=(value,max=24)=>Array.isArray(value)?value.slice(0,max):[];
const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const labels=new Map([['cocina','Cocina'],['bano','Baño'],['organizacion','Organización'],['decoracion','Decoración'],['bazar','Bazar'],['hogar','Hogar']]);
const photo=value=>typeof value==='string'&&/^assets\/[\w./-]+$/.test(value)&&!value.includes('..')?value:catalogPhoto(value);
const ids=value=>list(value).filter(x=>typeof x==='string'&&/^LH-\d{4,8}$/.test(x));
function categoryCards(products,content){
  const metadata=list(content?.categoryCards,80).filter(card=>card&&typeof card==='object');
  const categories=new Map();
  for(const item of products){
    const key=normalize(item.category);
    if(categories.has(key))continue;
    const rule=metadata.find(card=>normalize(card.id)===key);
    if(rule?.visible===false)continue;
    categories.set(key,[item.category,short(rule?.name,55)||labels.get(key)||item.category,'package',photo(rule?.image)||item.img,photo(rule?.image)]);
  }
  const first=['cocina','bazar','bano','organizacion','decoracion','hogar'];
  const order=new Map([...metadata.map(card=>normalize(card.id)),...first.filter(id=>!metadata.some(c=>normalize(c.id)===id))].map((key,index)=>[key,index]));
  return [...categories.entries()].sort(([a],[b])=>(order.get(a)??Infinity)-(order.get(b)??Infinity)).map(([,card])=>card);
}
function editorialContent(row){
  const c=row?.content&&typeof row.content==='object'?row.content:{};
  const store={...contenidoLocal.tienda};
  for(const field of ['whatsapp','email','instagram','facebook','tiktok','otherLink']){
    const value=c[field]??c.tienda?.[field];
    if(typeof value==='string')store[field]=short(value,field==='otherLink'?350:180);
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
      logo:photo(c.logo??c.medios?.logo)||contenidoLocal.medios.logo,
      banner:photo(c.banner||c.medios?.banner)||contenidoLocal.medios.banner,
      banner_video:short(c.bannerVideo||c.medios?.banner_video,650),
      banners,videos
    },
    editorial:{
      storiesVisible:c.storiesVisible!==false,
      hiddenCategories:list(c.categoryCards,80).filter(card=>card?.visible===false).map(card=>short(card.id,100)),
      stories:list(c.stories,12).filter(story=>story&&['product','category','catalog','media'].includes(story.kind)).map(story=>({
        title:short(story.title,45),kind:story.kind,target:short(story.target,100),image:photo(story.image),video:short(story.video,650),visible:story.visible!==false
      })),
      newProductIds:ids(c.newProductIds),
      recommendedProductIds:ids(c.recommendedProductIds),
      solutionProductIds:ids(c.solutionProductIds),
    },
    vipGift:{enabled:c.vipGiftEnabled===true||c.vipGiftEnabled==='true',title:short(c.vipGiftTitle,90),description:short(c.vipGiftText,450)}
  };
}

// El catálogo publicado es la única fuente de productos y precios.
// La configuración comercial opcional aporta campañas y contenido editorial.
let lastEditorial=null;
export async function cargarTienda(){
  const cfg=window.LQ_PUBLIC_CONFIG||{};
  try{
    if(cfg.sharedCatalog!==true||!cfg.url||!cfg.key)throw Error('La tienda necesita la conexión pública de Hogar.');
    const [catalog,content]=await Promise.allSettled([
      loadCatalog(cfg),window.LQPublished?.getContent?.()
    ]);
    if(catalog.status!=='fulfilled')throw catalog.reason;
    const {products,revision}=catalog.value;
    if(content.status==='fulfilled')lastEditorial=content.value;
    const row=lastEditorial;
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
