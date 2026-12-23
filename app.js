import { cargarTienda } from './integracion/control-adapter.js';
import { contenidoLocal } from './catalogo-local.js';
import {categoryKey,createStorefront,primaryCategories} from './hogar-tienda.js?v=38';
import {clearOrderRequest, hogarOrderAmount, hogarWhatsApp, registerHogarOrder} from './integracion/pedido-hogar.js';
let products=[],categories=[],contenido=contenidoLocal,updatedAt=null,loaded=false;

const $=id=>document.getElementById(id), $all=s=>[...document.querySelectorAll(s)];
const hogarPayment = Object.freeze({alias:'tiendalaquena',holder:'RODRIGUEZ Ana Esther'});
const normalizeSearch = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');
function storePhone(){
 const raw=String(contenido.tienda?.whatsapp||'').replace(/\D/g,'').replace(/^00/,'');
 const national=raw.replace(/^549(?=\d{10}$)|^54(?=[0-9]{10,13}$)/,'').replace(/^0/,'').replace(/^297515(?=\d{6}$)/,'2975');
 return /^\d{10}$/.test(national)?'549'+national:'5492975811017';
}
const groupRequest=(name='')=>'https://wa.me/'+storePhone()+'?text='+encodeURIComponent('Hola, quiero sumarme al grupo VIP de La Queña Hogar.'+(name?' Soy '+name+'.':''));
function consult(product){
 const phone=storePhone();
 if(!phone){notify('El WhatsApp de la tienda no está disponible.');return;}
 const message='Hola Any, ¿me confirmás la disponibilidad de '+product.name+' ('+product.id+')?';
 window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');
}
const fmt=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2}).format(n);
const ico=id=>`<svg aria-hidden="true"><use href="assets/icons.svg#${id}"></use></svg>`;
function variantsFor(p){const raw=Array.isArray(p.variantes)?p.variantes:[];return raw.length?raw.map((v,i)=>({id:String(v.id||v.sku||('v-'+i)),sku:String(v.sku||''),label:String(v.label||'Única'),stock:v.stock==null?null:Math.max(0,Number(v.stock)||0),image:String(v.image||''),colorHex:/^#[0-9a-f]{6}$/i.test(String(v.colorHex||''))?String(v.colorHex).toUpperCase():'',colorName:String(v.colorName||''),size:String(v.size||'')})):[{id:'unica',sku:'',label:'Única',stock:p.stock==null?null:Math.max(0,Number(p.stock)||0),image:''}];}
function firstVariant(p){return variantsFor(p)[0];}
function cartVariant(item,p){return variantsFor(p).find(v=>v.id===String(item.variantId||''))||(variantsFor(p).length===1?firstVariant(p):null);}
function qtyFor(id,variantId){return cart.filter(i=>i.id===id&&i.variantId===variantId).reduce((n,i)=>n+i.qty,0);}
function canAdd(p,v,qty=1){return !!p&&!!v&&(v.stock===null||qtyFor(p.id,v.id)+qty<=v.stock);}
const key='laquena-hogar-carrito-v2', vipKey='laquena-hogar-vip-local-v1';
let cart=[],cat='',search='',sort='default',refCode='',visibleLimit=24;
function save(){try{localStorage.setItem(key,JSON.stringify(cart))}catch{}renderCart()}
function cartSummary(){
 const lines=[];
 let subtotal=0, hasInquiry=false, missingPrice=false;
 for(const item of cart){
  const product=products.find(p=>p.id===item.id);
  const variant=product&&cartVariant(item,product);
  if(!variant)continue;
  const hasPrice=product.price!=null&&Number.isFinite(Number(product.price))&&Number(product.price)>=0;
  const amount=hasPrice?Number(product.price)*item.qty:null;
  if(amount!==null)subtotal+=amount;
  hasInquiry ||= Boolean(product.inquiryOnly);
  missingPrice ||= !hasPrice;
  const detail=variantsFor(product).length>1?variant.label:'Código '+product.id;
  const price=amount===null?'Precio a consultar':fmt(amount);
  lines.push({item,product,variant,price,text:product.name+' · '+detail+' × '+item.qty+' — '+price});
 }
 const reference=hasInquiry||missingPrice;
 const label=missingPrice?'Subtotal de artículos con precio':reference?'Subtotal de referencia':'Subtotal de productos';
 const total=lines.length&&lines.every(line=>line.price==='Precio a consultar')?'A consultar':fmt(subtotal);
 return {lines,reference,label,total};
}
let toastTimer;
function notify(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').classList.add('show');toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600)}
function open(id){if(!$(id).open)$(id).showModal()}
function close(id){if($(id).open)$(id).close()}
$all('[data-close]').forEach(b=>b.onclick=()=>close(b.dataset.close));
$all('dialog').forEach(d=>d.onclick=e=>{if(e.target===d&&!(d.id==='checkout'&&submittingOrder))d.close()});
$('privacy').onclick=()=>{$('vipDelete').hidden=!vip;open('privacyDialog')};
const storefront=createStorefront({
 getState:()=>({products,categories,contenido,cat}),
 variants:variantsFor,add,detail,show:open,hide:close,notify,
 selectCategory:selectCategory,allProducts:showCatalog,home:goHome,showEditorial:()=>setFilter(''),
 whatsapp:()=>{const phone=storePhone();if(phone)window.open('https://wa.me/'+phone,'_blank','noopener,noreferrer');}
});
$('topCart').onclick=$('openCart').onclick=()=>{renderCart();open('cart')};
$('shopSearchForm').onsubmit=event=>{event.preventDefault();$('search').blur();goTo('productos');};
$('search').oninput=event=>{
 const value=normalizeSearch(event.target.value.trim());
 if(value&&!search)cat='';
 search=value;visibleLimit=24;renderProducts();
};
$('sort').onchange=event=>{sort=event.target.value;visibleLimit=24;renderProducts()};
$('lq-show-all').onclick=()=>{visibleLimit+=24;renderProducts()};
document.querySelector('.shop-brand').addEventListener('click',event=>{event.preventDefault();goHome()});
function goTo(id){$(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}
function setFilter(value){
 cat=value;search='';visibleLimit=24;$('search').value='';renderProducts();
}
function goHome(){
 sort='default';$('sort').value=sort;
 setFilter('');storefront.reset();goTo('inicio');
}
function showCatalog(){setFilter('');goTo('productos');}
function selectCategory(id){setFilter(id);goTo('productos');}
function renderProducts(){
 storefront.refreshSelection();
 document.body.classList.toggle('shop-filtering',Boolean(cat||search));
 const show=products.filter(p=>(!cat||categoryKey(p.category)===categoryKey(cat))&&
   (!search||normalizeSearch([p.name,p.desc,p.id,p.category,...(p.aliases||[])].join(' ')).includes(search)));
 if(sort==='az')show.sort((a,b)=>a.name.localeCompare(b.name,'es-AR'));
 if(sort==='asc'||sort==='desc')show.sort((a,b)=>
   (a.price==null)!==(b.price==null)?Number(a.price==null)-Number(b.price==null):
   (sort==='desc'?-1:1)*(Number(a.price)-Number(b.price)));
 const label=primaryCategories.find(c=>c[0]===cat)?.[1]||categories.find(c=>categoryKey(c[0])===cat)?.[1]||cat;
 $('catalogTitle').textContent=search?'Resultados de búsqueda':cat?label:'Todos los productos';
 const activeFilter=$('lq-active-filter');
 activeFilter.hidden=!cat&&!search;
 activeFilter.replaceChildren();
 if(!activeFilter.hidden){
   const clear=document.createElement('button');clear.type='button';clear.className='shop-text-button';
   clear.textContent='Quitar filtro ×';clear.onclick=()=>setFilter('');activeFilter.append(clear);
 }
 $('resultCount').textContent=loaded?`${show.length} ${show.length===1?'producto':'productos'}`:'Cargando productos…';
 $('noProducts').hidden=!loaded||show.length!==0||Boolean(window.LQCatalogLoadError);
 $('lq-show-all').hidden=show.length<=visibleLimit;
 $('grid').replaceChildren(...show.slice(0,visibleLimit).map((product,i)=>storefront.card(product,i<2&&Boolean(cat||search))));
}
function detail(id){
 const product=products.find(item=>item.id===id);
 if(!product)return;
 const variants=variantsFor(product);
 const pictures=[...new Set([product.img,...(product.gallery||[]),...variants.map(v=>v.image)].filter(Boolean))];
 const make=(tag,cls,text='')=>{const node=document.createElement(tag);if(cls)node.className=cls;node.textContent=text;return node};
 const modal=$('detailBody'),wrap=make('div','shop-detail-layout'),gallery=make('div','shop-gallery');
 const stage=make('div','shop-gallery-stage'),main=make('img');main.alt=product.name;
 const zoom=make('button','shop-gallery-zoom');zoom.type='button';zoom.setAttribute('aria-label','Ampliar foto');
 let index=0;
 const thumbs=make('div','shop-gallery-thumbs');
 const showPhoto=position=>{
   index=(position+pictures.length)%pictures.length;
   main.src=pictures[index];
   for(const [i,node] of [...thumbs.children].entries())node.setAttribute('aria-pressed',String(i===index));
 };
 zoom.onclick=()=>{$('shopZoomImage').src=pictures[index];$('shopZoomImage').alt=product.name;open('shopZoom');};
 zoom.append(main);stage.append(zoom);gallery.append(stage);
 if(pictures.length>1){
  for(const [step,label,text] of [[-1,'Foto anterior','‹'],[1,'Foto siguiente','›']]){
   const arrow=make('button','shop-gallery-arrow',text);arrow.type='button';arrow.setAttribute('aria-label',label);
   arrow.onclick=()=>showPhoto(index+step);stage.append(arrow);
  }
  for(const [i,src] of pictures.entries()){
    const thumb=make('button');thumb.type='button';thumb.setAttribute('aria-label','Ver foto '+(i+1));
    const img=make('img');img.src=src;img.alt='';img.loading='lazy';
    thumb.append(img);thumb.onclick=()=>showPhoto(i);thumbs.append(thumb);
  }
  gallery.append(thumbs);
 }
 showPhoto(0);
 const info=make('div','shop-detail-info');
 const title=make('h2','',product.name);title.id='shopDetailTitle';
 const moneyBlock=make('p','shop-price',product.price==null?'Precio a consultar':fmt(product.price));
 if(product.regularPrice)moneyBlock.prepend(make('del','shop-regular-price',fmt(product.regularPrice)));
 info.append(title,moneyBlock,make('p','shop-detail-stock',variants.some(v=>v.stock===null)?'Stock a confirmar':variants.some(v=>v.stock>0)?'Disponible':'Sin stock'));
 if(product.desc)info.append(make('p','shop-description',product.desc));
 if(product.details && product.details!==product.desc)info.append(make('h3','','Características'),make('p','shop-description',product.details));
 const variantSelect=make('select');
 variantSelect.id='shopDetailVariant';
 const variantDescription=v=>[v.label!=='Única'?v.label:'',v.colorName,v.size].filter(Boolean).filter((s,i,a)=>a.indexOf(s)===i).join(' · ')||'Única';
 if(variants.length>1){
   const label=make('label','shop-detail-label','Variante');label.htmlFor=variantSelect.id;
   const first=make('option','','Elegí una variante');first.value='';variantSelect.append(first);
   for(const option of variants){
     const row=make('option','',variantDescription(option)+(option.stock===0?' · Sin stock':''));
     row.value=option.id;row.disabled=option.stock===0;variantSelect.append(row);
   }
   info.append(label,variantSelect);
 }
 const quantity=make('input');quantity.id='shopQuantity';quantity.type='number';quantity.inputMode='numeric';
 quantity.min='1';quantity.max='99';quantity.step='1';quantity.value='1';quantity.required=true;
 const qtyLabel=make('label','shop-detail-label','Cantidad');qtyLabel.htmlFor=quantity.id;
 const purchase=make('button','btn coral wide','Agregar al carrito');purchase.type='button';
 const selectedVariant=()=>variants.length===1?variants[0]:variants.find(v=>v.id===variantSelect.value);
 function update(){
   const selected=selectedVariant();
   const available=selected?.stock==null?99:Math.max(0,selected.stock-qtyFor(product.id,selected.id));
   quantity.max=String(Math.max(1,Math.min(99,available)));
   purchase.disabled=!selected||available===0;
   if(Number(quantity.value)>Number(quantity.max))quantity.value=quantity.max;
   if(selected?.image&&pictures.includes(selected.image))showPhoto(pictures.indexOf(selected.image));
 }
 purchase.onclick=()=>{
   const selected=selectedVariant();
   if(!selected || !quantity.reportValidity())return;
   if(add(product.id,selected.id,Number(quantity.value)))close('detail');
 };
 variantSelect.onchange=update;
 const help=make('button','btn outline wide','Consultar por WhatsApp');help.type='button';help.onclick=()=>consult(product);
 info.append(qtyLabel,quantity,purchase,help);
 const related=products.filter(item=>item.id!==product.id&&categoryKey(item.category)===categoryKey(product.category)).slice(0,4);
 wrap.append(gallery,info);modal.replaceChildren(wrap);
 if(related.length){
   const extra=make('section','shop-related');extra.append(make('h3','','También te puede gustar'));
   const list=make('div','shop-products');list.append(...related.map(p=>storefront.card(p)));extra.append(list);modal.append(extra);
 }
 $('detail').setAttribute('aria-labelledby',title.id);
 update();open('detail');
}
function add(id,variantId,qty=1){
 const p=products.find(p=>p.id===id);if(!p)return false;
 const v=variantsFor(p).find(v=>v.id===String(variantId||''));
 if(!v){detail(id);return false;}
 if(!Number.isInteger(qty)||qty<1||qtyFor(id,v.id)+qty>99){notify('Cantidad máxima: 99');return false;}
 if(!canAdd(p,v,qty)){notify('No hay suficiente stock de '+p.name);return false;}
 const existing=cart.find(x=>x.id===id&&x.variantId===v.id);
 if(existing)existing.qty+=qty;
 else cart.push({id,variantId:v.id,variantLabel:v.label,qty});
 save();notify('Agregado al carrito');return true;
}
function change(id,variantId,delta){
 const x=cart.find(c=>c.id===id&&c.variantId===variantId);if(!x)return;const p=products.find(p=>p.id===id),v=p?cartVariant(x,p):null;
 const next=x.qty+delta;if(next>99){notify('Cantidad máxima: 99');return}if(delta>0&&!canAdd(p,v)){notify('Stock insuficiente de '+(v?.label||'esta variante'));return}
 if(next<=0)cart=cart.filter(c=>c!==x);else x.qty=next;save();
}
function renderCart(){
 const count=cart.reduce((a,x)=>a+x.qty,0);
 for(const id of ['count','topCount'])$(id).textContent=count;
 for(const id of ['openCart','topCart'])$(id).setAttribute('aria-label',count?'Carrito · '+count+' unidades':'Carrito');
 const box=$('cartItems');box.replaceChildren();const summary=cartSummary();
 for(const {item:x,product:p,variant:v,price} of summary.lines){
  const row=document.createElement('div');row.className='cart-line';row.innerHTML=`<img alt=""><div><strong></strong><div class="lq31-cart-variant"></div><div class="price">${price}</div><div class="qty"><button aria-label="Quitar una unidad" class="minus">−</button><span>${x.qty}</span><button aria-label="Agregar una unidad" class="plus">+</button><button aria-label="Eliminar producto" class="remove">${ico('x')}</button></div></div>`;
  row.querySelector('img').src=v.image||p.img;row.querySelector('strong').textContent=p.name;row.querySelector('.lq31-cart-variant').textContent=(variantsFor(p).length>1?v.label:'Código '+p.id)+(v.stock===null?' · Stock a confirmar':'');
  row.querySelector('.minus').onclick=()=>change(p.id,v.id,-1);row.querySelector('.plus').onclick=()=>change(p.id,v.id,1);row.querySelector('.remove').onclick=()=>{cart=cart.filter(c=>c!==x);save()};box.append(row);
 }
 if(!summary.lines.length){const empty=document.createElement('p');empty.textContent='Tu carrito está vacío.';box.append(empty)}
 $('cartTotalLabel').textContent=summary.label;
 $('total').textContent=summary.total;
 $('cartInquiryNote').hidden=!summary.reference;
 $('buy').disabled=!summary.lines.length;
}
function step(n){
 for(let i=1;i<=3;i++){
  const active=i===n, label=$('stepLabel'+i);
  $('step'+i).hidden=!active;
  label.classList.toggle('active',active);
  if(active)label.setAttribute('aria-current','step');
  else label.removeAttribute('aria-current');
 }
 if($('checkout').open){
  $('checkout').scrollTop=0;
  $('step'+n).querySelector('h3').focus({preventScroll:true});
 }
}
$('continueShopping').onclick=()=>{close('cart');goTo('productos');$('search').focus({preventScroll:true})};
$('backToCart').onclick=()=>{close('checkout');open('cart');$('buy').focus()};
$('buy').onclick=()=>{
 if(submittingOrder||!cartSummary().lines.length)return;
 $('send').dataset.registered='no';
 $('send').removeAttribute('href');
 $('registeredOrder').hidden=true;
 $('back2').hidden=false;
 $('registerOrder').hidden=false;
 $('registerOrder').disabled=false;
 $('lqPaymentChoice').hidden=false;
 $('finishTitle').textContent='Registrá tu pedido';
 $('finishInstructions').textContent='Elegí cómo querés pagar y registrá tu pedido.';
 $('copyStatus').textContent='';
 close('cart');open('checkout');step(1);
};
$('delivery').onchange=()=>{const isDelivery=$('delivery').value==='Entrega a coordinar';$('addressWrap').hidden=!isDelivery;$('address').required=isDelivery;$('pickup').hidden=$('delivery').value!=='Retiro coordinado'};
$('form').addEventListener('submit',event=>{event.preventDefault();$('next1').click()});
$('next1').onclick=()=>{
 const fields=[$('name'),$('phone'),$('delivery'),$('consent')];
 if($('address').required)fields.push($('address'));
 for(const field of fields)if(!field.reportValidity())return;
 const summary=cartSummary();
 if(!summary.lines.length)return;
 $('orderSummary').replaceChildren();
 for(const {text} of summary.lines){
  const line=document.createElement('p');line.textContent=text;$('orderSummary').append(line);
 }
 $('payTotalLabel').textContent=summary.label;
 $('payTotal').textContent=summary.total;
 step(2);
};
$('back1').onclick=()=>step(1);
$('lqReceiptAlias').textContent=hogarPayment.alias;
$('lqReceiptHolder').textContent=hogarPayment.holder;
async function copyAlias(){
 try{
  await navigator.clipboard.writeText(hogarPayment.alias);
  $('copyStatus').textContent='Alias copiado.';
 }catch{
  const selection=window.getSelection();
  if(selection){
   const range=document.createRange();
   range.selectNodeContents($('lqReceiptAlias'));
   selection.removeAllRanges();selection.addRange(range);
  }
  $('copyStatus').textContent='Seleccioná y copiá el alias: '+hogarPayment.alias;
 }
}
$('copyAlias').onclick=copyAlias;
$('next2').onclick=()=>{
 if(submittingOrder||!cartSummary().lines.length)return;
 $('payLaterLabel').textContent=$('delivery').value==='Retiro coordinado'?'Pagar al retirar':'Pagar al recibir';
 step(3);
};
$('back2').onclick=()=>step(2);

// Acceso VIP local: no crea cuentas, descuentos, cupos ni códigos de referidos verificables.
let vip = null;
try { const saved=JSON.parse(localStorage.getItem(vipKey)||'null'); if(saved&&typeof saved==='object')vip=saved; }catch{}

// Pedidos asociados a este dispositivo: nunca consultamos datos privados por número de teléfono.
const vipOrdersKey='laquena-hogar-pedidos-confirmados-v1';
function vipOrderEntries(){try{const v=JSON.parse(localStorage.getItem(vipOrdersKey)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function rememberConfirmedOrder(result,items){
 try{
  const phone=String($('phone').value||'').replace(/\D/g,'');
  const list=vipOrderEntries().filter(o=>o.id!==String(result.id||'')&&o.reference!==String(result.reference||refCode));
  list.unshift({id:String(result.id||''),reference:String(result.reference||refCode).slice(0,48),phone,at:new Date().toISOString(),total:result.total,
   items:items.map(x=>({name:String(x.name||'Artículo').slice(0,120),qty:x.qty}))});
  localStorage.setItem(vipOrdersKey,JSON.stringify(list.slice(0,50)));
 }catch(err){console.warn('El pedido se registró en Supabase, pero el historial local no pudo guardarse',err)}
}
function renderVipOrders(){
 const mount=$('vipOrdersList');mount.replaceChildren();
 const phone=String(vip?.whatsapp||'').replace(/\D/g,'');
 const orders=vipOrderEntries().filter(o=>String(o.phone||'')===phone);
 if(!orders.length){const empty=document.createElement('p');empty.className='vip-empty-orders';empty.textContent='Todavía no hay pedidos confirmados desde este dispositivo con este teléfono. Si compraste desde otro equipo, consultanos por WhatsApp.';mount.append(empty);return}
 const wa=storePhone();
 for(const o of orders){
  const article=document.createElement('article');article.className='vip-order-item';
  const code=document.createElement('strong');code.textContent=o.reference||'Pedido recibido';
  const detail=document.createElement('p');detail.textContent=`${new Date(o.at).toLocaleDateString('es-AR')} · ${o.total===null?'A confirmar':fmt(Number(o.total)||0)} · ${(o.items||[]).map(x=>x.name+' × '+x.qty).join(', ')}`;
  const status=document.createElement('span');status.className='vip-order-status';status.textContent='Recibido · Pendiente de confirmación del negocio';
  const link=document.createElement('a');link.className='vip-order-contact';link.href='https://wa.me/'+wa+'?text='+encodeURIComponent('Hola, quiero consultar el estado de mi pedido '+o.reference);link.target='_blank';link.rel='noopener noreferrer';link.textContent='Consultar estado por WhatsApp';
  link.hidden=!wa;article.append(code,detail,status,link);mount.append(article);
 }
}
function syncVipGift(){
 const data=contenido.vipGift||{};const enabled=data.enabled===true;
 const wa=storePhone();
 const title=(data.title||'Regalo de esta semana').slice(0,90);
 $('vipGiftTitle').textContent=enabled?title:'Regalo de esta semana';
 $('vipGiftState').textContent=enabled?'Beneficio activo · Consultá condiciones':'Sin regalo activo por ahora';
 $('vipGiftDescription').textContent=enabled?(data.description||'Consultá el beneficio vigente y sus condiciones por WhatsApp.').slice(0,450):'Cuando LA QUEÑA HOGAR active un beneficio de la semana, aparecerá acá.';
 $('vipGiftAction').disabled=!enabled||!/^[0-9]{10,15}$/.test(wa);
 $('vipGiftAction').textContent=enabled?'Consultar mi regalo':'Próximamente';
 $('vipGiftAction').onclick=()=>{
  if(!enabled)return;
  const msg=`Hola, soy ${vip?.nombre||'cliente VIP'} y quiero consultar el beneficio VIP de esta semana: ${title}. ¿Cuáles son las condiciones?`;
  window.open('https://wa.me/'+wa+'?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer');
 };
 $('vipContact').hidden=!wa;
 $('vipContact').href='https://wa.me/'+wa+'?text='+encodeURIComponent('Hola, LA QUEÑA HOGAR. Soy '+(vip?.nombre||'cliente VIP')+' y quiero hacer una consulta.');
}

function fillVipForm(){
 const fields={vipNombre:'nombre',vipApellido:'apellido',vipWhatsapp:'whatsapp',vipEmail:'email',vipEntrega:'entrega',vipDireccion:'direccion',vipCategoria:'categoria'};
 for(const [id,key] of Object.entries(fields))$(id).value=vip?.[key]||'';
 $('vipConsent').checked=Boolean(vip);
 $('vipDelete').hidden=!vip;
 syncVipDelivery();
 $('vipStatus').textContent=vip?'Tus datos están guardados en este dispositivo. Podés modificarlos.':'';
 updateVipExperience();
}
function updateVipExperience(forceForm=false){
 const panel=$('vipPanel'), form=$('vipForm'), welcome=$('lq-vip-welcome');
 const hasVip=!!(vip&&vip.nombre);
 panel.hidden=!hasVip||forceForm;
 form.hidden=hasVip&&!forceForm;
 welcome.hidden=true;
 if(hasVip){
   const fullName=`${vip.nombre||''} ${vip.apellido||''}`.trim();
   $('vipGreeting').textContent=`¡Hola, ${vip.nombre}!`;
   welcome.textContent=`Acceso VIP activo · ${fullName}`;
   const wa=storePhone();
   $('vipGroupJoin').hidden=!wa;
   $('vipGroupJoin').href=groupRequest(fullName);
   syncVipGift();
 }
}
function syncVipDelivery(){const required=$('vipEntrega').value==='Entrega a coordinar';$('vipAddressWrap').hidden=!required;$('vipDireccion').required=required;}
$('vipOpen').onclick=$('dockVip').onclick=()=>{$('vipOrderHistory').hidden=true;fillVipForm();updateVipExperience(false);close('shopMenu');open('vipDialog')};
$('vipMyOrders').onclick=()=>{$('vipOrderHistory').hidden=false;renderVipOrders();$('vipOrderHistory').scrollIntoView({block:'nearest',behavior:'smooth'})};
$('vipOrderBack').onclick=()=>{$('vipOrderHistory').hidden=true;};
$('vipNewOrder').onclick=()=>{close('vipDialog');$('vipOrderHistory').hidden=true;if($('send').dataset.registered==='yes'){cart=[];save();$('send').dataset.registered='no';refCode='';}showCatalog();};
$('vipEditBtn').onclick=()=>updateVipExperience(true);
$('vipBenefitBtn').onclick=()=>{close('vipDialog');goTo('productos')};
$('vipCongratsOpen').onclick=()=>{close('vipCongrats');fillVipForm();updateVipExperience(false);open('vipDialog')};
$('vipEntrega').onchange=syncVipDelivery;
$('vipForm').onsubmit=e=>{e.preventDefault();if(!$('vipForm').reportValidity())return;vip={nombre:$('vipNombre').value.trim(),apellido:$('vipApellido').value.trim(),whatsapp:$('vipWhatsapp').value.trim(),email:$('vipEmail').value.trim(),entrega:$('vipEntrega').value,direccion:$('vipDireccion').value.trim(),categoria:$('vipCategoria').value};try{localStorage.setItem(vipKey,JSON.stringify(vip));$('vipStatus').textContent='Tus datos se guardaron en este dispositivo.';$('vipDelete').hidden=false;updateVipExperience(false);$('vipCongratsText').textContent=`${vip.nombre}, tu acceso VIP ya quedó activo. Ahora podés comprar más rápido y recibir beneficios especiales.`;notify('¡Bienvenido al acceso VIP, '+vip.nombre+'!');close('vipDialog');open('vipCongrats');}catch{$('vipStatus').textContent='El navegador no permitió guardar los datos.';}};
$('vipDelete').onclick=()=>{if(!confirm('¿Borrar los datos VIP guardados en este dispositivo?'))return;localStorage.removeItem(vipKey);vip=null;fillVipForm();updateVipExperience(true);notify('Datos VIP borrados')};
const priorBuy=$('buy').onclick;
$('buy').onclick=()=>{if(vip){$('name').value=`${vip.nombre} ${vip.apellido}`.trim();$('phone').value=vip.whatsapp;$('delivery').value=vip.entrega;$('delivery').dispatchEvent(new Event('change'));$('address').value=vip.direccion||'';}priorBuy();};

// Configuración pública: aplica texto, secciones y estética a partir del contrato compartido.



let submittingOrder = false;
$('checkout').addEventListener('cancel',event=>{if(submittingOrder)event.preventDefault()});
$('registerOrder').addEventListener('click',async()=>{
 if(submittingOrder||$('send').dataset.registered==='yes')return;
 const {lines}=cartSummary();
 if(!lines.length){notify('El carrito está vacío.');return;}
 const phone=storePhone();
 if(!/^\d{10,15}$/.test(phone)){
  $('finishInstructions').textContent='El WhatsApp de la tienda está pendiente de configurar.';
  return;
 }
 const delivery=$('delivery').value==='Retiro coordinado'?'retiro':'domicilio';
 const quantities=new Map();
 for(const {item,product,variant} of lines){
  const variantId=product.verifiedVariants?variant.id:'';
  const lineKey=item.id+'|'+variantId;
  const existing=quantities.get(lineKey);
  if(existing)existing.qty+=item.qty;
  else quantities.set(lineKey,variantId?{id:item.id,qty:item.qty,variant_id:variantId}:{id:item.id,qty:item.qty});
 }
 const order={
  p_name:$('name').value.trim(), p_phone:$('phone').value.trim(), p_delivery:delivery,
  p_address:delivery==='domicilio'?$('address').value.trim():'',
  p_payment:$('payNow').checked?'transferencia':delivery==='retiro'?'al_retirar':'al_recibir',
  p_items:[...quantities].sort(([a],[b])=>a.localeCompare(b)).map(([,item])=>item)
 };
 submittingOrder=true;
 $('registerOrder').disabled=true;
 $('back2').disabled=true;
 $('finishInstructions').textContent='Registrando tu pedido…';
 $('registerOrder').textContent='Registrando…';
 try{
  const receipt=await registerHogarOrder(window.LQ_PUBLIC_CONFIG,order);
  rememberConfirmedOrder(receipt,receipt.items);
  refCode=receipt.reference;
  $('code').textContent=receipt.reference;
  $('registeredTotal').textContent=hogarOrderAmount(receipt);
  $('send').href=hogarWhatsApp(phone,order,receipt);
  $('send').dataset.registered='yes';
  $('lqPaymentChoice').hidden=true;
  $('registerOrder').hidden=true;
  $('registeredOrder').hidden=false;
  $('lqReceiptPayment').hidden=order.p_payment!=='transferencia';
  $('finishTitle').textContent='Pedido registrado';
  $('finishInstructions').textContent='Tu pedido quedó guardado. Continuá por WhatsApp y presioná Enviar para coordinar con la tienda.';
  $('finishNote').textContent=receipt.total===null
   ?'Confirmá el total y la disponibilidad con la tienda antes de pagar.'
   :'La tienda confirma la disponibilidad y coordina la entrega o el retiro.';
  $('back2').hidden=true;
  cart=[];save();clearOrderRequest();
  $('finishTitle').focus({preventScroll:true});
 }catch(error){
  $('finishInstructions').textContent=error.message||'No pudimos confirmar el registro. Reintentá desde este paso.';
 }finally{
  submittingOrder=false;
  $('registerOrder').textContent='Registrar pedido';
  $('registerOrder').disabled=false;
  $('back2').disabled=false;
 }
});

const social=$('lq-social-links');
const networks={facebook:'facebook',instagram:'instagram',tiktok:'tiktok',whatsapp:''};
function updateContact(){
 $('footerVipJoin').href=groupRequest();
 social.replaceChildren();
 const logo=document.querySelector('.shop-brand img');
 const brandLogo='assets/logo-quena-online.webp';
 const previousLogo='https://rcmsavzhaapyjxnenjlf.supabase.co/storage/v1/object/public/lq-product-images/hogar/b20894be-2fbb-4866-b91f-8f983c9b3fd8.jpg';
 const publishedLogo=contenido.medios?.logo;
 logo.onerror=()=>{logo.onerror=null;logo.src=brandLogo;};
 logo.src=publishedLogo&&publishedLogo!==previousLogo&&publishedLogo!=='assets/logo-mark.webp'?publishedLogo:brandLogo;
 $('topContact').hidden=!storePhone();
 $('topContact').setAttribute('aria-label','Consultar por WhatsApp');
 for(const [network,symbol] of Object.entries(networks)){
   const value=network==='whatsapp'?storePhone():contenido.tienda?.[network];
   if(!value)continue;
   const domain=network+'.com';
   let href='';
   if(network==='whatsapp')href='https://wa.me/'+value;
   else if(/^https:\/\//i.test(value)){
     try{
       const url=new URL(value);
       if([domain,'www.'+domain,'m.'+domain].includes(url.hostname)&&!url.username&&!url.password)href=url.href;
     }catch{}
   }else if(/^@?[\w.-]{1,80}$/.test(value))href='https://www.'+domain+'/'+(network==='tiktok'?'@':'')+value.replace(/^@/,'');
   if(!href)continue;
   const link=document.createElement('a');link.className='shop-icon shop-social-'+network;link.href=href;link.target='_blank';link.rel='noopener noreferrer';
   link.setAttribute('aria-label',network);link.innerHTML=network==='whatsapp'?'<img src="assets/whatsapp-logo.svg" alt="" width="25" height="25">':ico(symbol);social.append(link);
 }
 const other=contenido.tienda?.otherLink;
 try{
   const url=new URL(other);
   if(url.protocol==='https:'&&!url.username&&!url.password){
     const a=document.createElement('a');a.className='shop-icon';a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';
     a.setAttribute('aria-label','Otro enlace de Hogar');a.innerHTML=ico('external-link');social.append(a);
   }
 }catch{}
 const mail=contenido.tienda?.email||'';
 const validMail=/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(mail);
 $('shopEmail').hidden=!validMail;
 $('storeEmail').textContent=mail;
 if(validMail)$('storeEmail').href='mailto:'+encodeURIComponent(mail).replace('%40','@');
 else $('storeEmail').removeAttribute('href');
}
function showCatalogError(){
 const was=$('catalogError');
 if(was)return;
 const p=document.createElement('div');p.id='catalogError';p.className='shop-empty';p.setAttribute('role','alert');
 const description=document.createElement('p');description.textContent='No pudimos cargar el catálogo actualizado.';
 const retry=document.createElement('button');retry.type='button';retry.className='shop-text-button';retry.textContent='Reintentar';
 retry.onclick=()=>refreshCatalog(true);
 p.append(description,retry);$('grid').before(p);
}
function readCart(){
 try{
  const rows=JSON.parse(localStorage.getItem(key)||'[]');
  if(!Array.isArray(rows))return [];
  return rows.filter(line=>line&&Number.isInteger(line.qty)&&line.qty>0&&line.qty<=99);
 }catch{return [];}
}
let checking=false;
async function refreshCatalog(first=false){
 if(checking||(!first&&(document.hidden||document.querySelector('dialog[open]'))))return;
 checking=true;
 try{
  const data=await cargarTienda();
  if(window.LQCatalogLoadError){
   if(!loaded||!updatedAt){loaded=true;showCatalogError();renderProducts();}
   return;
  }
  $('catalogError')?.remove();
  if(loaded&&data.updatedAt===updatedAt)return;
  const prior=loaded&&updatedAt?cart:readCart();
  ({products,categories,contenido,updatedAt}=data);
  loaded=true;
  document.body.classList.remove('shop-loading');
  if(cat&&!primaryCategories.some(([id])=>id===cat)&&!categories.some(([id])=>categoryKey(id)===cat))cat='';
  cart=prior.flatMap(line=>{
   const product=products.find(p=>p.id===line.id);
   const variant=product&&cartVariant(line,product);
   return variant?[{id:product.id,variantId:variant.id,variantLabel:variant.label,qty:line.qty}]:[];
  });
  storefront.drawCategories();storefront.drawEditorial();renderProducts();renderCart();
  if(cart.length!==prior.length){
   save();notify('Revisá tu carrito. Cambió la disponibilidad de algunos productos.');
  }
  updateContact();syncVipGift();
 }finally{checking=false;}
}
storefront.drawEditorial();
renderProducts();renderCart();updateContact();
refreshCatalog(true);
setInterval(()=>void refreshCatalog(),30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshCatalog();});
if('serviceWorker' in navigator){
 window.addEventListener('load',()=>navigator.serviceWorker.register('/sw-hogar.js?v=32',{updateViaCache:'none'}).catch(()=>{}),{once:true});
}
