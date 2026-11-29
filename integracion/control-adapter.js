import { inventarioPublico } from '../inventario-publico.js';
import { contenidoLocal } from '../catalogo-local.js';
import { loadCatalog } from './catalogo-hogar.js';

const literal = (v,max=180) => typeof v==='string' ? v.slice(0,max) : '';
const col = v => typeof v==='string' && /^#[\da-fA-F]{6}$/.test(v) ? v : null;
const safeUrl = value => {
  if(typeof value!=='string' || !value || value.length>600) return null;
  if(value.startsWith('assets/') && !value.includes('..') && !/[?#]/.test(value)) return value;
  try {const u=new URL(value); return u.protocol==='https:' ? u.href : null;} catch{return null;}
};
const normalizar = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim();
function iconFor(value) {
  const key = normalizar(value);
  return /cocin|utensil/.test(key) ? 'chef-hat' : /bano|ducha/.test(key) ? 'bath'
    : /organ|orden|cajas/.test(key) ? 'boxes' : /decor|aroma|ilumin/.test(key) ? 'lamp'
    : /regalo|combo/.test(key) ? 'gift' : /hogar|casa/.test(key) ? 'house' : 'package';
}

function catalogoParaConsultas() {
  const categorias = [...new Set(inventarioPublico.map(product => product.category))];
  window.LQCatalogLoadError = null;
  return {
    products: inventarioPublico,
    categories: categorias.map(category => [category, category, iconFor(category)]),
    contenido: contenidoLocal,
    updatedAt: null
  };
}

// La publicación de Control es la fuente del catálogo cuando Supabase está configurado.
export async function cargarTienda(){
  const config = window.LQ_PUBLIC_CONFIG || {};
  if (config.sharedCatalog === true) {
    try {
      const {products, revision} = await loadCatalog(config);
      const categories = [...new Set(products.map(product => product.category))]
        .map(category => [category, category, iconFor(category)]);
      window.LQCatalogLoadError = null;
      return {products, categories, contenido: contenidoLocal, updatedAt: revision || 'empty'};
    } catch {
      window.LQCatalogLoadError = 'El catálogo no está disponible en este momento.';
      return {products: [], categories: [], contenido: contenidoLocal, updatedAt: null};
    }
  }
  try {
    if(!window.LQPublished || typeof window.LQPublished.get !== 'function') throw Error('Lector LQPublished ausente');
    if (window.LQPublished.configured === false) return catalogoParaConsultas();
    const pub=await window.LQPublished.get('hogar');
    if(!pub){
      window.LQCatalogLoadError='No se encontró una publicación de Hogar en el servidor.';
      return {products:[],categories:[],contenido:{...contenidoLocal,textos:{...contenidoLocal.textos,hero_titulo:'Estamos actualizando la tienda',hero_subtitulo:'Volvé a intentar en unos instantes.'},ofertas:[],medios:{...contenidoLocal.medios,banner:null,banner_video:null}},updatedAt:null};
    }
    const c=pub.content && typeof pub.content==='object' ? pub.content : {};
    const list=Array.isArray(pub.products) ? pub.products : [];
    const remote=list.filter(x=>x && x.published!==false && x.active!==false && String(x.name??x.nombre??'').trim() && Number.isFinite(Number(x.price??x.precio)) && Number(x.price??x.precio)>=0)
      .map(x=>({
        id:String(x.id||x.sku||x.codigo||x.name),name:literal(String(x.name??x.nombre),120),
        desc:literal(String(x.description??x.desc??x.descripcion??''),500),price:Number(x.price??x.precio),
        category:literal(String(x.category??x.categoria??'General'),60),
        img:safeUrl(x.image??x.img??x.imagen)||'assets/producto-1.webp',
        stock:Number.isInteger(Number(x.stock)) && x.stock!=null ? Number(x.stock) : null,
        gallery:(Array.isArray(x.gallery)?x.gallery:Array.isArray(x.images)?x.images:[]).map(item=>safeUrl(typeof item==='string'?item:(item?.url||item?.src||''))).filter(Boolean).slice(0,16),
        variantes:(Array.isArray(x.variants)?x.variants:Array.isArray(x.variantes)?x.variantes:[]).map((v,i)=>({
           id:String(v?.id||v?.sku||'var-'+i),sku:literal(String(v?.sku||''),80),label:literal(String(v?.label||v?.name||v?.nombre||'Única'),80),
           stock:v?.stock==null?null:Math.max(0,Number(v.stock)||0),image:safeUrl(v?.image||v?.img||v?.imagen||'')||'',colorHex:/^#[0-9a-f]{6}$/i.test(String(v.colorHex||''))?String(v.colorHex).toUpperCase():'',colorName:literal(String(v.colorName||''),75),size:literal(String(v.size||''),40)
        }))
      })).filter(p=>p.variantes.length?p.variantes.some(v=>v.stock===null||v.stock>0):(p.stock===null||p.stock>0));
    // La administración publica categoryCards en content. Leer nombre visible,
    // imagen, orden y estado sin modificar categorías ni artículos existentes.
    const allowedIcons=new Set(['house','chef-hat','bath','boxes','lamp','package','gift','sparkles','heart']);
    const rawCards=Array.isArray(c.categoryCards)?c.categoryCards:[];
    const productCategories=[...new Set(remote.map(x=>x.category))].filter(Boolean);
    const cats=[];
    const handled=new Set();
    // IMPORTANT: si Control ya tiene categoryCards, constituyen la lista única
    // y autoritativa. No volver a agregar categorías calculadas del catálogo.
    if(rawCards.length){
      for(const card of rawCards){
        if(!card||typeof card!=='object'||card.visible===false)continue;
        const id=literal(String(card.id||''),60),title=literal(String(card.name||''),80);
        if(!id||!title)continue;
        const match=productCategories.find(name=>normalizar(name)===normalizar(id)||normalizar(name)===normalizar(title));
        const filterId=match||id;
        const key=normalizar(filterId);
        if(handled.has(key)||handled.has(normalizar(title)))continue;
        cats.push([filterId,title,allowedIcons.has(card.icon)?card.icon:iconFor(title+' '+id),safeUrl(card.image)||'',card.display==='image'?'image':'icon']);
        handled.add(key);handled.add(normalizar(title));
      }
    }else{
      for(const category of productCategories){
        const key=normalizar(category);if(handled.has(key))continue;
        cats.push([category,category,iconFor(category),'','icon']);handled.add(key);
      }
    }
    const tienda={...contenidoLocal.tienda,...(c.tienda||{})};
    for(const key of ['whatsapp','alias','email','cbu','paymentHolder','paymentInfo','shippingInfo','instructions','instagram','facebook','tiktok']){
      if(Object.prototype.hasOwnProperty.call(c,key)) tienda[key]=c[key];
    }
    const contenido={
      ...contenidoLocal,
      tienda,
      textos:{...contenidoLocal.textos,...(c.textos||{}),
        hero_titulo:c.headline ?? c.textos?.hero_titulo ?? contenidoLocal.textos.hero_titulo,
        hero_subtitulo:c.description ?? c.textos?.hero_subtitulo ?? contenidoLocal.textos.hero_subtitulo},
      medios:{...contenidoLocal.medios,...(c.medios||{}),banner:c.banner ?? c.medios?.banner ?? contenidoLocal.medios.banner,
        banner_video:c.bannerVideo ?? c.medios?.banner_video ?? contenidoLocal.medios.banner_video,
        banner_tipo:c.bannerVideo ? 'video' : (c.medios?.banner_tipo ?? contenidoLocal.medios.banner_tipo)},
      tema:{...contenidoLocal.tema,...(c.tema||{}),principal:c.theme ?? c.tema?.principal ?? contenidoLocal.tema.principal},
      secciones:c.secciones??contenidoLocal.secciones,
      ofertas:Array.isArray(c.ofertas)?c.ofertas.filter(o=>o&&o.visible!==false):contenidoLocal.ofertas,
      vipGift:{enabled:c.vipGiftEnabled===true||String(c.vipGiftEnabled)==='true', title:literal(String(c.vipGiftTitle||''),90), description:literal(String(c.vipGiftText||''),450)},
      editorial:{title:c.title??'',featuredText:c.featuredText??'',announcement:c.announcement??'',catalogHeading:c.catalogHeading??'',footerText:c.footerText??'',about:c.about??'',cartNotice:c.cartNotice??''}
    };
    window.LQCatalogLoadError=null;
    console.info('Hogar: publicación de Supabase aplicada',pub.updated_at,'productos:',remote.length);
    return {products:remote,categories:cats,contenido,updatedAt:pub.updated_at||null};
  } catch(err) {
    console.error('Hogar: error de publicación en Supabase',err);
    // Error visible en lugar de presentar silenciosamente el catálogo anterior como actualizado.
    window.LQCatalogLoadError=String(err?.message||err);
    return {products:[],categories:[],contenido:{...contenidoLocal,textos:{...contenidoLocal.textos,hero_titulo:'Estamos actualizando la tienda',hero_subtitulo:'No pudimos cargar los artículos. Revisá tu conexión e intentá nuevamente.'},ofertas:[],medios:{...contenidoLocal.medios,banner:null,banner_video:null}},updatedAt:null};
  }
}

// Orden de secciones reales. Compatibilidad con borradores antiguos que guardaban
// nombres como 'catálogo', 'destacados' o 'información'. El footer queda afuera de <main>.
export function normalizarOrdenPublico(value){
 const aliases={'banner':'banner','portada':'banner','inicio':'banner','categorias':'categorias','productos':'productos','catalogo':'productos','destacados':'productos','ofertas':'ofertas','informacion':'como-comprar','como-comprar':'como-comprar','contacto':'contacto'};
 const source=Array.isArray(value)?value:String(value||'').split(',');
 const list=[];
 for(const original of source){const key=String(original||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const id=aliases[key];if(id&&!list.includes(id))list.push(id)}
 const base=['banner','categorias','productos','ofertas','como-comprar'];
 for(const id of base){if(!list.includes(id)){
   if(id==='ofertas'){const before=list.indexOf('como-comprar');list.splice(before<0?list.length:before,0,id)}
   else list.splice(Math.max(0,list.indexOf('como-comprar')),0,id);
 }}
 return [...list.filter(id=>id!=='contacto'),'contacto'];
}
export function aplicarContenidoPublico(c){
  if(!c) return;
  const setText=(sel,value)=>{const node=document.querySelector(sel);if(node && typeof value==='string')node.textContent=value;};
  setText('.hero h1',c.textos?.hero_titulo);
  setText('.hero p',c.textos?.hero_subtitulo);
  setText('#offerNotice',c.textos?.ofertas_vacias);
  if(c.tema){const root=document.documentElement;const mapping={'--coral':c.tema.principal,'--dark':c.tema.texto,'--cream':c.tema.secundario};for(const [key,val] of Object.entries(mapping)){const v=col(val);if(v)root.style.setProperty(key,v);}}
  // Banner principal configurable: imagen por defecto o video público HTTPS desde Control.
  const hero=document.querySelector('#banner');
  const img=hero?.querySelector('.hero-media img');
  const video=hero?.querySelector('.hero-media video');
  const imageSource=safeUrl(c.medios?.banner)||contenidoLocal.medios.banner;
  const videoSource=safeUrl(c.medios?.banner_video);
  const useVideo=c.medios?.banner_tipo==='video' && !!videoSource;
  if(img){img.src=imageSource;img.hidden=useVideo;}
  if(video){
    if(useVideo){video.src=videoSource;video.hidden=false;video.load();}
    else {video.pause();video.removeAttribute('src');video.load();video.hidden=true;}
  }
  const logo=document.querySelector('.brand img');if(logo&&safeUrl(c.medios?.logo))logo.src=safeUrl(c.medios.logo);
  const alias=document.querySelector('#alias');if(alias&&typeof c.tienda?.alias==='string')alias.textContent=c.tienda.alias;
  const cbu=document.querySelector('#storeCbu');if(cbu){cbu.textContent=c.tienda?.cbu||'No configurado';const line=cbu.closest('.cbu-line');if(line)line.hidden=!c.tienda?.cbu;}
  const titular=document.querySelector('#storeHolder');if(titular)titular.textContent=c.tienda?.paymentHolder||'Confirmar con el negocio';
  const em=document.querySelector('#storeEmail');if(em)em.textContent=c.tienda?.email||'Por configurar';
  const paymentBox=document.querySelector('#payAliasBox');
  if(paymentBox){let info=document.querySelector('#publicPaymentInfo');if(!info){info=document.createElement('p');info.id='publicPaymentInfo';paymentBox.prepend(info);}
    info.textContent=String(c.tienda?.paymentInfo??'');info.hidden=!info.textContent.trim();}
  const announced=document.querySelector('#lqAnnouncement');
  if(announced) announced.remove();
  if(c.editorial?.catalogHeading)setText('#productos h2',c.editorial.catalogHeading);
  if(c.editorial?.footerText)setText('footer .footer-text',c.editorial.footerText);
  if(window.LQCatalogLoadError){const note=document.createElement('p');note.className='lq-public-error';note.textContent='No se pudieron actualizar los productos desde el servidor. Intentá actualizar nuevamente.';document.querySelector('main')?.prepend(note);}

  const links=document.querySelectorAll('a[href^="https://wa.me/"]');if(/^\d{10,15}$/.test(c.tienda?.whatsapp||''))links.forEach(a=>{if(a.id!=='send')a.href=`https://wa.me/${c.tienda.whatsapp}`});
  // El orden de LA QUEÑA CONTROL es autoritativo; no crear secciones inexistentes.
  // Las novedades y destacados de versiones antiguas comparten el bloque real
  // de productos, por eso se muestra un solo catálogo.
  const main=document.querySelector('main');
  if(main){
    const sections=new Map([...main.querySelectorAll(':scope > section[id]')].map(n=>[n.id,n]));
    if(Array.isArray(c.secciones))for(const item of c.secciones){
      const id=item.id==='catalogo'||item.id==='destacados'?'productos':item.id==='informacion'?'como-comprar':item.id;
      const node=sections.get(id);if(node&&typeof item.visible==='boolean')node.hidden=item.visible===false;
    }
    const value=c.homeSections||((Array.isArray(c.secciones)&&c.secciones.length)?c.secciones.slice().sort((a,b)=>(a.orden??0)-(b.orden??0)).map(x=>x.id):'');
    const order=normalizarOrdenPublico(value);
    for(const id of order){const node=sections.get(id);if(node&&node.parentElement===main)main.append(node)}
  }
  const offers=document.querySelector('#offerNotice');if(offers&&Array.isArray(c.ofertas)&&c.ofertas.length){offers.textContent=`${c.ofertas.length} oferta(s) publicadas. Consultá los productos participantes.`;}
}
