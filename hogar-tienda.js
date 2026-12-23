import { catalogPhoto } from './integracion/catalogo-hogar.js';
import { createStories } from './historias.js';

const $ = id => document.getElementById(id);
const money = new Intl.NumberFormat('es-AR', { style:'currency', currency:'ARS', maximumFractionDigits:2 });
export const normalized = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const primaryCategories=[
 ['cocina','Cocina'],['limpieza','Limpieza'],['organizacion','Organización'],
 ['decoracion','Decoración'],['textiles','Textiles'],['regalos','Regalos']
];
export function categoryKey(value){
  const key=normalized(value);
  if(['electronico','electronica','electronicos','tecnologia','tecnologia y electronicos'].includes(key))return 'electronicos';
  if(key==='navidenos'||key==='navidena')return 'navidad';
  if(['organizacion del hogar','organizadores'].includes(key))return 'organizacion';
  if(['textil','blanqueria'].includes(key))return 'textiles';
  return key;
}
const pretty = value => String(value || '').trim().replace(/^./u, c => c.toLocaleUpperCase('es-AR'));
const allowedIcon = /^[a-z-]+$/;
export const icon = name => allowedIcon.test(name) ? `<svg aria-hidden="true"><use href="assets/icons.svg#${name}"></use></svg>` : '';
const element = (tag, cls, text) => {
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
};
const button = (label,cls,action) => {
  const node=element('button',cls,label);
  node.type='button';
  node.addEventListener('click',action);
  return node;
};
const safeMedia = source => typeof source==='string' && /^assets\/[\w./-]+$/.test(source) && !source.includes('..') ? source : catalogPhoto(source);
const safeVideo = source => {
  if(typeof source!=='string'||source.length>650)return '';
  try {
    const url=new URL(source);
    return url.protocol==='https:'&&!url.username&&!url.password ? url.href : '';
  } catch {return '';}
};
const picture = (source,alt='',className='') => {
  const node=element('img',className);
  node.src=safeMedia(source)||'assets/portada-hogar.webp';
  node.alt=alt;
  node.loading='lazy';
  node.decoding='async';
  node.addEventListener('error',()=>{node.src='assets/portada-hogar.webp'},{once:true});
  return node;
};
const productIds = (value,products) => {
  if(!Array.isArray(value))return [];
  const byId=new Map();
  for(const product of products)for(const id of [product.id,...(product.aliases||[])])byId.set(id,product);
  return [...new Set(value.map(id=>byId.get(id)).filter(Boolean))];
};

export function createStorefront({ getState, variants, add, detail, selectCategory, allProducts, home, showEditorial, show, hide, notify, whatsapp }) {
  const drawStories=createStories({picture,safeMedia,safeVideo,show,hide});
  const favoritesKey='laquena-hogar-favoritos-v1';
  let ids=[];
  try{const saved=JSON.parse(localStorage.getItem(favoritesKey)||'[]'); if(Array.isArray(saved))ids=saved.filter(x=>typeof x==='string');}catch{}
  const favorites=new Set(ids);
  const track=$('shopBanners'), dots=$('shopSlideControls');
  let slides=[],activeSlide=0,slideFrame=0;
  const lowerMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const scrollStyle=()=>lowerMotion.matches?'instant':'smooth';
  const selectionTab=(id)=>document.querySelectorAll('[data-dock]').forEach(node=>node.toggleAttribute('data-active',node.id===id));
  const syncFavoriteButtons=()=>{
    for(const node of document.querySelectorAll('[data-favorite]')){
      const pressed=favorites.has(node.dataset.favorite);
      node.setAttribute('aria-pressed',String(pressed));
      node.setAttribute('aria-label',pressed?'Quitar de favoritos':'Guardar en favoritos');
      node.title=node.getAttribute('aria-label');
    }
  };
  function toggleFavorite(id) {
    const added=!favorites.has(id);
    if(added)favorites.add(id);else favorites.delete(id);
    try{localStorage.setItem(favoritesKey,JSON.stringify([...favorites]));}catch{}
    syncFavoriteButtons();
    if($('shopFavorites').open)renderFavorites();
    notify(added?'Guardado en favoritos':'Eliminado de favoritos');
  }
  function card(product, priority=false, compact=false) {
    const options=variants(product);
    const available=options.some(v=>v.stock===null||v.stock>0);
    const article=element('article','shop-product');
    const media=button('', 'shop-product-image',()=>detail(product.id));
    media.setAttribute('aria-label','Ver detalles de '+product.name);
    const img=picture(product.img,'');
    if(priority)img.loading='eager';
    media.append(img);
    const favorite=button('','shop-favorite',()=>toggleFavorite(product.id));
    favorite.dataset.favorite=product.id;
    favorite.innerHTML=icon('heart');
    favorite.setAttribute('aria-pressed',String(favorites.has(product.id)));
    favorite.setAttribute('aria-label',favorites.has(product.id)?'Quitar de favoritos':'Guardar en favoritos');
    const body=element('div','shop-product-body');
    const name=element('h3');name.append(button(product.name,'shop-product-name',()=>detail(product.id)));
    const pricing=element('div','shop-product-pricing');
    if(product.regularPrice)pricing.append(element('del','shop-regular-price',money.format(product.regularPrice)));
    pricing.append(element('strong','shop-price',product.price==null?'A consultar':money.format(product.price)));
    pricing.append(element('span','shop-stock',!available?'Sin stock':options.some(v=>v.stock===null)?'Stock a confirmar':'Disponible'));
    const actions=element('div','shop-product-actions');
    const choose=button(options.length>1?'Elegir variante':'Agregar al carrito','shop-cta',()=>options.length>1?detail(product.id):add(product.id,options[0]?.id));
    choose.disabled=!available;
    if(compact){
      article.classList.add('shop-featured-product');
      choose.setAttribute('aria-label',choose.textContent+' · '+product.name);
      choose.innerHTML=icon('cart');
      const purchase=element('div','shop-featured-purchase');
      purchase.append(pricing,choose);
      body.append(name,purchase);
    }else{
      actions.append(choose,button('Ver detalles','shop-detail-button',()=>detail(product.id)));
      body.append(name,pricing,actions);
    }
    article.append(media,favorite,body);
    if(product.regularPrice)article.append(element('span','shop-offer-badge','Oferta'));
    return article;
  }
  function renderFavorites() {
    const list=productIds([...favorites],getState().products);
    $('shopFavoritesGrid').replaceChildren(...list.map(p=>card(p)));
    $('shopFavoritesEmpty').hidden=list.length>0;
  }
  function chooseCategory(category) {
    for(const dialog of ['shopMore','shopMenu'])hide(dialog);
    selectCategory(category);
  }
  function refreshSelection() {
    const category=getState().cat;
    for(const node of document.querySelectorAll('[data-category]')){
      node.setAttribute('aria-pressed',String(categoryKey(node.dataset.category)===categoryKey(category)));
    }
  }
  function drawCategories() {
    const {categories,contenido}=getState();
    const hidden=new Set((contenido.editorial?.hiddenCategories||[]).map(categoryKey));
    const featured=new Map(primaryCategories.filter(([id])=>!hidden.has(id)));
    const chips=$('chips'), list=$('shopMoreList');
    chips.replaceChildren();
    list.replaceChildren();
    const additional=new Map();
    for(const [key,label] of categories){
      const id=categoryKey(key);
      if(!hidden.has(id)&&!featured.has(id)&&!additional.has(id))additional.set(id,pretty(label));
    }
    function categoryButton(id,label,round=false){
      const node=button(label,round?'shop-category-round':'shop-category',()=>chooseCategory(id));
      node.dataset.category=id;
      if(round)node.prepend(picture('assets/acceso-'+id+'.webp'));
      return node;
    }
    for(const [id,label] of featured){
      chips.append(categoryButton(id,label,true));
      list.append(categoryButton(id,label));
    }
    for(const [id,label] of additional){
      list.append(categoryButton(id,label));
    }
    list.append(button('Todos los productos','shop-category',()=>{hide('shopMore');allProducts();}));
    $('categorias').hidden=!chips.children.length;
    $('shopMoreCategories').hidden=false;
    refreshSelection();
  }
  function sliderState(index){
    activeSlide=index;
    dots.querySelectorAll('[data-slide]').forEach((node,i)=>node.setAttribute('aria-current',i===index?'true':'false'));
  }
  function goSlide(index){
    if(!slides.length)return;
    const pos=(index+slides.length)%slides.length;
    track.scrollTo({left:slides[pos].offsetLeft,behavior:scrollStyle()});
    sliderState(pos);
  }
  track.addEventListener('scroll',()=>{
    if(slideFrame)return;
    slideFrame=requestAnimationFrame(()=>{
      slideFrame=0;
      const widths=slides.map(el=>Math.abs(el.offsetLeft-track.scrollLeft));
      const index=widths.indexOf(Math.min(...widths));
      if(index>=0)sliderState(index);
    });
  },{passive:true});
  track.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key)||event.target!==track)return;
    event.preventDefault();
    goSlide(activeSlide+(event.key==='ArrowRight'?1:-1));
  });
  function campaigns() {
    const {contenido,products}=getState();
    const offers=(contenido.ofertas||[]).filter(o=>o?.visible!==false && String(o?.title||o?.name||o?.nombre||'').trim());
    const extra=(contenido.medios?.banners||[]).filter(item=>item&&typeof item==='object'&&item.visible!==false&&safeMedia(item.image||item.imagen||item.src));
    return {offers,extra,products,contenido};
  }
  function offerCard(offer,index,products){
    const node=element('article','shop-offer');node.id='shopOffer'+index;
    const image=safeMedia(offer.image||offer.imagen), video=safeVideo(offer.video);
    if(image)node.append(picture(image));
    const title=String(offer.title||offer.name||offer.nombre);
    node.append(element('h3','',title));
    if(offer.description||offer.descripcion)node.append(element('p','',String(offer.description||offer.descripcion)));
    const included=productIds(offer.productIds,products);
    if(included.length){
      const list=element('div','shop-offer-links');
      for(const product of included)list.append(button(product.name,'shop-text-button',()=>detail(product.id)));
      node.append(list);
    }
    if(video)node.append(button('Ver video','shop-text-button',()=>openVideos(video)));
    return node;
  }
  function jump(id){
    showEditorial();
    const target=$(id);
    target?.scrollIntoView({behavior:scrollStyle(),block:'start'});
    if(target?.hasAttribute('tabindex'))target.focus({preventScroll:true});
  }
  function drawEditorial() {
    const {offers,extra,products,contenido}=campaigns();
    const banner=[
      {title:'Todo lo que necesitás',note:'en un solo lugar',image:'assets/portada-renova.webp',label:'Renová tu hogar',go:allProducts},
      {title:contenido.textos?.hero_titulo||'Tu casa, todos los días.',note:contenido.textos?.hero_subtitulo||'Descubrí la tienda de La Queña Hogar.',image:contenido.medios?.banner||'assets/portada-hogar.webp',label:'LA QUEÑA HOGAR',go:allProducts},
      ...extra.map(item=>{
        const linked=productIds(item.productIds,products);
        return {title:String(item.title||item.titulo||'La Queña Hogar'),note:String(item.description||item.descripcion||''),image:item.image||item.imagen||item.src,label:'LA QUEÑA HOGAR',go:linked.length===1?()=>detail(linked[0].id):allProducts};
      }),
      ...offers.filter(o=>safeMedia(o.image||o.imagen)).slice(0,4).map(offer=>({title:String(offer.title||offer.name||offer.nombre),note:String(offer.description||offer.descripcion||''),image:offer.image||offer.imagen,label:'OFERTA',go:()=>jump('shopOffer'+offers.indexOf(offer))}))
    ];
    track.replaceChildren();dots.replaceChildren();
    slides=banner.map((item,i)=>{
      const cover=element('article',i===0?'shop-slide shop-slide-feature':'shop-slide');
      const img=picture(item.image,'','shop-slide-image');if(i===0){img.loading='eager';img.fetchPriority='high';}
      const copy=element('div','shop-slide-copy');
      copy.append(element('div','shop-slide-label',item.label),element(i===0?'h1':'h2','',item.title));
      if(item.note)copy.append(element('p','',item.note));
      const cta=button('Ver productos','shop-banner-cta',item.go);
      cta.insertAdjacentHTML('beforeend',icon('arrow-up-right'));
      copy.append(cta);cover.append(img,copy);
      track.append(cover);
      const dot=button('','shop-slide-dot',()=>goSlide(i));
      dot.dataset.slide=i;dot.setAttribute('aria-label','Ver banner '+(i+1));
      dots.append(dot);
      return cover;
    });
    dots.hidden=slides.length<2;
    if(slides.length>1){
      const previous=button('','shop-slide-arrow',()=>goSlide(activeSlide-1));
      previous.innerHTML='‹';previous.setAttribute('aria-label','Banner anterior');
      const next=button('','shop-slide-arrow',()=>goSlide(activeSlide+1));
      next.innerHTML='›';next.setAttribute('aria-label','Banner siguiente');
      dots.prepend(previous);dots.append(next);
    }
    track.scrollLeft=0;sliderState(0);

    const newer=productIds(contenido.editorial?.newProductIds,products);
    const recommended=productIds(contenido.editorial?.recommendedProductIds,products);
    const discounted=products.filter(product=>product.regularPrice);
    const representative=['cocina','organizacion','decoracion'].map(category=>
      products.find(product=>categoryKey(product.category)===category&&product.price!==null)).filter(Boolean);
    const featured=[...new Set([...recommended,...representative,...products])].slice(0,3);
    $('destacados').hidden=!featured.length;
    $('shopFeatured').replaceChildren(...featured.map(product=>card(product,false,true)));
    const hasOffers=offers.length>0||discounted.length>0;
    $('ofertas').hidden=!hasOffers;
    document.querySelector('[data-shop-go="ofertas"]').hidden=!hasOffers;
    $('shopDiscounts').hidden=!discounted.length;
    $('shopDiscounts').replaceChildren(...discounted.map(product=>card(product)));
    $('lq-offer-types').replaceChildren(...offers.map((offer,i)=>offerCard(offer,i,products)));

    const stories=[];
    const rules=contenido.editorial?.stories||[];
    if(contenido.editorial?.storiesVisible!==false){
      if(rules.length){
        for(const rule of rules){
          if(!rule.visible||!rule.title)continue;
          const item=rule.kind==='product'?productIds([rule.target],products)[0]:null;
          const category=rule.kind==='category'?getState().categories.find(([id])=>categoryKey(id)===categoryKey(rule.target)):null;
          const go=item?()=>detail(item.id):category?()=>chooseCategory(category[0]):rule.kind==='catalog'?allProducts:null;
          stories.push({
            label:rule.title,image:rule.image||item?.img||category?.[3]||(rule.kind==='catalog'?contenido.medios?.banner:''),
            video:rule.video||item?.video,go,action:item?'Ver producto':category?'Ver categoría':'Ver productos'
          });
        }
      }else{
        if(newer[0])stories.push({label:'Novedades',image:newer[0].img,video:newer[0].video,action:'Ver producto',go:()=>detail(newer[0].id)});
        const featuredOffer=offers.find(o=>safeMedia(o.image||o.imagen)||productIds(o.productIds,products).length);
        if(discounted[0])stories.push({label:'Ofertas',image:discounted[0].img,go:()=>jump('ofertas')});
        else if(featuredOffer)stories.push({label:'Ofertas',image:featuredOffer.image||featuredOffer.imagen||productIds(featuredOffer.productIds,products)[0]?.img,video:featuredOffer.video,go:()=>jump('shopOffer'+offers.indexOf(featuredOffer))});
        if(recommended[0])stories.push({label:'Recomendados',image:recommended[0].img,video:recommended[0].video,action:'Ver producto',go:()=>detail(recommended[0].id)});
        for(const product of products.slice(0,7))stories.push({label:product.name,image:product.img,video:product.video,action:'Ver producto',go:()=>detail(product.id)});
      }
    }
    drawStories(stories);
  }
  function openVideos(selected='') {
    const {offers,contenido,products}=campaigns();
    const raw=[
      ...(contenido.medios?.videos||[]).map(v=>typeof v==='string'?{video:v,title:'Video de La Queña Hogar'}:v),
      ...offers.map(o=>({video:o.video,title:o.title||o.name||o.nombre,image:o.image})),
      ...products.map(product=>({video:product.video,title:product.name,image:product.img})),
      {video:contenido.medios?.banner_video,title:'La Queña Hogar',image:contenido.medios?.banner}
    ].filter(Boolean);
    const unique=new Map();
    for(const v of raw){
      const src=safeVideo(v.video||v.url||v.src);
      if(src&&!unique.has(src))unique.set(src,v);
    }
    const sorted=[...unique].sort((a,b)=>Number(b[0]===selected)-Number(a[0]===selected));
    $('shopVideoGrid').replaceChildren(...sorted.map(([url,v])=>{
      const item=element('article','shop-video');
      const video=element('video');
      video.controls=true;
      video.preload='none';
      video.playsInline=true;
      video.src=url;
      if(safeMedia(v.image))video.poster=safeMedia(v.image);
      item.append(element('h3','',v.title||'La Queña Hogar'),video);
      return item;
    }));
    $('shopVideoEmpty').hidden=!!sorted.length;
    show('shopVideo');
  }
  $('shopVideo').addEventListener('close',()=>$('shopVideoGrid').replaceChildren());
  $('menuToggle').onclick=()=>show('shopMenu');
  $('shopMoreCategories').onclick=()=>{hide('shopMenu');show('shopMore');};
  for(const node of document.querySelectorAll('[data-shop-go]')){
    node.onclick=()=>{
      hide('shopMenu');
      const target=node.dataset.shopGo;
      if(target==='inicio')home();
      else if(target==='productos')allProducts();
      else{if(target==='como-comprar')$(target).open=true;jump(target);}
    };
  }
  $('allCats').onclick=()=>show('shopMore');
  $('dockHome').onclick=home;
  $('dockFavorites').onclick=()=>{renderFavorites();show('shopFavorites');};
  $('topContact').onclick=$('shopServiceContact').onclick=whatsapp;
  const dockDialogs=[['shopMore','allCats'],['shopFavorites','dockFavorites'],['vipDialog','dockVip'],['cart','openCart'],['checkout','openCart']];
  for(const [dialog,dock] of dockDialogs){
    const node=$(dialog);
    const observer=new MutationObserver(()=>{
      if(node.open)selectionTab(dock);
      else if(!dockDialogs.some(([id])=>$(id).open))selectionTab('dockHome');
    });
    observer.observe(node,{attributes:true,attributeFilter:['open']});
  }
  const reset=()=>{
    goSlide(0);
    $('shopStories').scrollLeft=0;
  };
  return {card,drawCategories,drawEditorial,refreshSelection,reset};
}
