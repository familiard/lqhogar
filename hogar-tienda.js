import { catalogPhoto } from './integracion/catalogo-hogar.js';
import { createStories } from './historias.js';

const $ = id => document.getElementById(id);
const money = new Intl.NumberFormat('es-AR', { style:'currency', currency:'ARS', maximumFractionDigits:2 });
export const normalized = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const primaryCategories=[
 ['cocina','Cocina','chef-hat'],['bano','Baño','bath'],['limpieza','Limpieza','sparkles'],
 ['decoracion','Decoración','lamp'],['electronicos','Electrónicos','plug'],['navidad','Navidad','tree']
];
export function categoryKey(value){
  const key=normalized(value);
  if(['electronico','electronica','electronicos','tecnologia','tecnologia y electronicos'].includes(key))return 'electronicos';
  if(key==='navidenos'||key==='navidena')return 'navidad';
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
  function card(product, priority=false) {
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
    actions.append(choose,button('Ver detalles','shop-detail-button',()=>detail(product.id)));
    body.append(name,pricing,actions);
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
    const featured=new Map(primaryCategories.filter(([id])=>!hidden.has(id)).map(category=>[category[0],category]));
    const tabs=$('shopTabs'),chips=$('chips'),list=$('shopMoreList');
    tabs.replaceChildren();
    chips.replaceChildren();
    list.replaceChildren();
    function categoryButton(label,symbol,action,className){
      const node=button('',className,action);
      node.innerHTML=icon(symbol);
      node.append(element('span','',label));
      return node;
    }
    const makeTab=(id,label,symbol,action=()=>chooseCategory(id))=>{
      const nav=categoryButton(label,symbol,action,'shop-tab');
      nav.dataset.category=id;tabs.append(nav);
    };
    makeTab('','Inicio','house',home);
    for(const [id,label,symbol] of featured.values())makeTab(id,label,symbol);
    tabs.append(categoryButton('Más','dots',()=>show('shopMore'),'shop-tab shop-tab-more'));
    const seen=new Set();
    for(const [id,label,symbol,image] of categories){
      const key=categoryKey(id);
      if(hidden.has(key)||seen.has(key))continue;
      seen.add(key);
      const pick=()=>chooseCategory(key), name=featured.get(key)?.[1]||pretty(label);
      const tile=button('','shop-category',pick);tile.dataset.category=key;
      tile.append(picture(image),element('span','',name));
      chips.append(tile);
      list.append(categoryButton(name,featured.get(key)?.[2]||symbol,pick,'shop-more-category'));
    }
    for(const [id,label,symbol] of featured.values()){
      if(!seen.has(id))list.append(categoryButton(label,symbol,()=>chooseCategory(id),'shop-more-category'));
    }
    list.append(categoryButton('Todos los productos','package',()=>{hide('shopMore');allProducts();},'shop-more-category'));
    $('categorias').hidden=!seen.size;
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
  function jump(id){showEditorial();$(id)?.scrollIntoView({behavior:scrollStyle(),block:'start'});}
  function drawEditorial() {
    const {offers,extra,products,contenido}=campaigns();
    const banner=[
      {title:contenido.textos?.hero_titulo||'Tu casa, todos los días.',note:contenido.textos?.hero_subtitulo||'Descubrí la tienda de La Queña Hogar.',image:contenido.medios?.banner||'assets/portada-hogar.webp',label:'LA QUEÑA HOGAR',go:allProducts},
      ...extra.map(item=>{
        const linked=productIds(item.productIds,products);
        return {title:String(item.title||item.titulo||'La Queña Hogar'),note:String(item.description||item.descripcion||''),image:item.image||item.imagen||item.src,label:'LA QUEÑA HOGAR',go:linked.length===1?()=>detail(linked[0].id):allProducts};
      }),
      ...offers.filter(o=>safeMedia(o.image||o.imagen)).slice(0,4).map(offer=>({title:String(offer.title||offer.name||offer.nombre),note:String(offer.description||offer.descripcion||''),image:offer.image||offer.imagen,label:'OFERTA',go:()=>jump('shopOffer'+offers.indexOf(offer))}))
    ];
    if(banner.length===1 && getState().categories.length){
      banner.push({title:'Elegí para tu hogar',note:'Explorá las categorías de la tienda.',image:'assets/referencia-ambiente.webp',label:'COMPRÁ POR CATEGORÍA',go:()=>jump('categorias')});
    }
    track.replaceChildren();dots.replaceChildren();
    slides=banner.map((item,i)=>{
      const cover=element('article','shop-slide');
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
    const featured=products.filter(product=>!recommended.includes(product)).slice(0,4);
    const solutions=productIds(contenido.editorial?.solutionProductIds,products);
    for(const [id,prods] of [['shopDiscover',featured],['shopRecommended',recommended],['shopNew',newer],['shopSolutions',solutions]]){
      $(id).hidden=!prods.length;
      $(id+'Grid').replaceChildren(...prods.slice(0,8).map(p=>card(p)));
    }
    const discounted=products.filter(product=>product.regularPrice);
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
        if(newer[0])stories.push({label:'Novedades',image:newer[0].img,video:newer[0].video,go:()=>jump('shopNew')});
        const featuredOffer=offers.find(o=>safeMedia(o.image||o.imagen)||productIds(o.productIds,products).length);
        if(discounted[0])stories.push({label:'Ofertas',image:discounted[0].img,go:()=>jump('ofertas')});
        else if(featuredOffer)stories.push({label:'Ofertas',image:featuredOffer.image||featuredOffer.imagen||productIds(featuredOffer.productIds,products)[0]?.img,video:featuredOffer.video,go:()=>jump('shopOffer'+offers.indexOf(featuredOffer))});
        if(recommended[0]||featured[0])stories.push({label:'Recomendados',image:(recommended[0]||featured[0]).img,go:()=>jump(recommended.length?'shopRecommended':'shopDiscover')});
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
  $('allCats').onclick=allProducts;
  $('dockHome').onclick=home;
  $('dockFavorites').onclick=()=>{renderFavorites();show('shopFavorites');};
  $('topContact').onclick=whatsapp;
  for(const [dialog,dock] of [['shopFavorites','dockFavorites'],['vipDialog','dockVip'],['cart','openCart'],['checkout','openCart']]){
    const node=$(dialog);
    const observer=new MutationObserver(()=>{
      if(node.open)selectionTab(dock);
      else if(!document.querySelector('#shopFavorites[open],#vipDialog[open],#cart[open],#checkout[open]'))selectionTab('dockHome');
    });
    observer.observe(node,{attributes:true,attributeFilter:['open']});
  }
  const reset=()=>{
    goSlide(0);
    $('shopTabs').scrollLeft=0;
    $('shopStories').scrollLeft=0;
    $('chips').scrollLeft=0;
  };
  return {card,drawCategories,drawEditorial,refreshSelection,reset};
}
