import { cargarTienda, aplicarContenidoPublico } from './integracion/control-adapter.js';
let {products,categories,contenido,updatedAt}=await cargarTienda();

const $=id=>document.getElementById(id), $all=s=>[...document.querySelectorAll(s)];
const centralOrdersEnabled = window.LQ_PUBLIC_CONFIG?.ordersEnabled === true && typeof window.lqSubmitOrder === 'function';
const normalizeSearch = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');
const catalogPrice = new Intl.NumberFormat('es-AR', {style:'currency',currency:'ARS'});
const priceLabel = product => product.inquiryOnly
  ? (product.price == null ? 'Precio y stock a consultar' : catalogPrice.format(product.price) + ' · Stock a consultar')
  : fmt(product.price);
function consult(product) {
  const phone = String(contenido.tienda.whatsapp || '').replace(/\D/g, '');
  if (!/^\d{10,15}$/.test(phone)) {
    notify('El WhatsApp de la tienda está pendiente de configurar.');
    return;
  }
  const message = 'Hola, LA QUEÑA HOGAR. ¿Me confirmás el precio y la disponibilidad de ' +
    product.name + (product.desc ? ' · ' + product.desc : '') + ' (' + product.id + ')?';
  window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(message),'_blank','noopener,noreferrer');
}
const fmt=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}).format(n);
const ico=id=>`<svg aria-hidden="true"><use href="assets/icons.svg#${id}"></use></svg>`;
const normCategory=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-AR').replace(/[-_]+/g,' ').trim();
function variantsFor(p){const raw=Array.isArray(p.variantes)?p.variantes:[];return raw.length?raw.map((v,i)=>({id:String(v.id||v.sku||('v-'+i)),sku:String(v.sku||''),label:String(v.label||'Única'),stock:v.stock==null?null:Math.max(0,Number(v.stock)||0),image:String(v.image||''),colorHex:/^#[0-9a-f]{6}$/i.test(String(v.colorHex||''))?String(v.colorHex).toUpperCase():'',colorName:String(v.colorName||''),size:String(v.size||'')})):[{id:'unica',sku:'',label:'Única',stock:p.stock==null?null:Math.max(0,Number(p.stock)||0),image:''}];}
function firstVariant(p){return variantsFor(p)[0];}
function cartVariant(item,p){return variantsFor(p).find(v=>v.id===String(item.variantId||''))||(variantsFor(p).length===1?firstVariant(p):null);}
function qtyFor(id,variantId){return cart.filter(i=>i.id===id&&i.variantId===variantId).reduce((n,i)=>n+i.qty,0);}
function canAdd(p,v,qty=1){return !!p&&!!v&&(p.inquiryOnly||v.stock===null||qtyFor(p.id,v.id)+qty<=v.stock);}
const key='laquena-hogar-carrito-v2', vipKey='laquena-hogar-vip-local-v1';
let cart=[];try{const stored=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(stored))cart=stored.filter(x=>x&&Number.isInteger(x.qty)&&x.qty>0&&x.qty<=99).map(x=>{const p=products.find(p=>p.id===x.id),v=p&&cartVariant(x,p);return v?{id:p.id,variantId:v.id,variantLabel:v.label,qty:x.qty}:null}).filter(Boolean)}catch{};
let cat='',search='',sort='asc',refCode='',showAllProducts=false;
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
  const detail=product.inquiryOnly?'Código '+product.id:variant.label;
  const price=amount===null?'Precio a consultar':fmt(amount);
  lines.push({item,product,variant,price,text:product.name+' · '+detail+' × '+item.qty+' — '+price});
 }
 const reference=hasInquiry||missingPrice;
 const label=missingPrice?'Subtotal de artículos con precio':reference?'Subtotal de referencia':'Subtotal de productos';
 const total=lines.length&&lines.every(line=>line.price==='Precio a consultar')?'A consultar':fmt(subtotal);
 return {lines,reference,label,total};
}
function usesCentralCheckout(summary=cartSummary()){
 return centralOrdersEnabled&&summary.lines.length>0&&!summary.reference;
}
function notify(t){$('toast').textContent=t;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2500)}
function open(id){if(!$(id).open)$(id).showModal()}
function close(id){if($(id).open)$(id).close()}
$all('[data-close]').forEach(b=>b.onclick=()=>close(b.dataset.close));
$all('dialog').forEach(d=>d.onclick=e=>{if(e.target===d)d.close()});
$('privacy').onclick=()=>{$('vipDelete').hidden=!vip;open('privacyDialog')};
$('menuToggle').onclick=()=>{const expanded=$('nav').classList.toggle('open');$('menuToggle').setAttribute('aria-expanded',String(expanded))};
$all('.nav a').forEach(a=>a.onclick=()=>{if(['#categorias','#ofertas'].includes(a.getAttribute('href')))return;$('nav').classList.remove('open');$('menuToggle').setAttribute('aria-expanded','false')});
$('openSearch').onclick=()=>{$('productos').scrollIntoView({behavior:'smooth'});$('search').focus({preventScroll:true})};
$('openCart').onclick=()=>{renderCart();open('cart')};
const chips=$('chips');
function drawCategoryChips(){chips.replaceChildren();for(const [id,label,sym,image,display] of categories){
  const b=document.createElement('button');b.className='chip';b.type='button';b.dataset.category=id;
  if(display==='image'&&image&&typeof image==='string'&&(/^https:\/\//.test(image)||/^assets\//.test(image))){
    const photo=document.createElement('img');photo.className='lq-category-cover';photo.src=image;photo.alt='';photo.loading='lazy';
    photo.onerror=()=>{photo.remove();const placeholder=document.createElement('span');placeholder.className='lq-category-icon';placeholder.innerHTML=ico(sym||'house');b.prepend(placeholder)};
    b.append(photo);
  }else{const placeholder=document.createElement('span');placeholder.className='lq-category-icon';placeholder.innerHTML=ico(sym||'house');b.append(placeholder)}
  const name=document.createElement('span');name.className='lq-category-title';name.textContent=label;b.append(name);
  b.onclick=()=>{cat=id;search='';$('search').value='';showAllProducts=true;renderProducts();$('productos').scrollIntoView({behavior:'smooth',block:'start'});};chips.append(b)
}
}
drawCategoryChips();
$('allCats').onclick=()=>{cat='';search='';sort='asc';showAllProducts=true;$('search').value='';$('sort').value='asc';renderProducts();$('productos').scrollIntoView({behavior:'smooth'})};
$('search').oninput=e=>{search=normalizeSearch(e.target.value.trim());if(search)showAllProducts=true;renderProducts()};
$('sort').onchange=e=>{sort=e.target.value;renderProducts()};
function renderProducts(){
 $all('.chip').forEach(b=>b.classList.toggle('active',b.dataset.category===cat));
 let show=products.filter(p=>variantsFor(p).some(v=>v.stock===null||v.stock>0)&&(!cat||normCategory(p.category)===normCategory(cat))&&(!search||normalizeSearch(`${p.name} ${p.desc} ${p.id} ${(p.aliases || []).join(' ')} ${p.category}`).includes(search)));
 if (sort === 'az') show.sort((a,b)=>a.name.localeCompare(b.name,'es-AR'));
 else show.sort((a,b)=>{
   if ((a.price == null) !== (b.price == null)) return a.price == null ? 1 : -1;
   if (a.price == null) return a.name.localeCompare(b.name,'es-AR');
   return sort === 'desc' ? b.price-a.price : a.price-b.price;
 });
 const label=categories.find(c=>c[0]===cat)?.[1]||cat;
 const title=$('productos')?.querySelector('h2');
 if(title)title.textContent=cat?`Productos de ${label}`:String(contenido.editorial?.catalogHeading||'Explorá nuestros productos');
 const activeFilter=$('lq-active-filter');
 if(activeFilter){activeFilter.hidden=!cat;activeFilter.replaceChildren();if(cat){
   const desc=document.createElement('span');desc.textContent=`Categoría: ${label}`;
   const clear=document.createElement('button');clear.type='button';clear.textContent='× Mostrar todos';clear.onclick=()=>{cat='';showAllProducts=true;renderProducts()};
   activeFilter.append(desc,clear);
 }}
 $('resultCount').textContent=cat?`${show.length} ${show.length===1?'artículo':'artículos'} de ${label}`:`${show.length} ${show.length===1?'producto':'productos'}`;
 $('noProducts').hidden=show.length!==0;
 const fullCount=show.length,gridCols=window.matchMedia('(max-width:700px)').matches?2:4,maxPreview=gridCols*3,preview=!cat&&!search&&!showAllProducts;
 show=preview?show.slice(0,maxPreview):show;$('lq-show-all').hidden=!preview||fullCount<=maxPreview;$('grid').replaceChildren();
 for(const p of show){
   const v=variantsFor(p),multi=v.length>1,available=p.inquiryOnly||v.some(t=>t.stock===null||t.stock>0);if(!available)continue;
   const card=document.createElement('article');card.className='product';
   if (p.inquiryOnly) card.dataset.inquiry = 'true';
   card.innerHTML=`<img class="photo" loading="lazy"><div class="product-body"><h3></h3><p></p><div class="price">${priceLabel(p)}</div><div class="lq31-card-badges"></div><div class="product-buttons"><button type="button" class="btn coral add">${ico('shopping-bag')} ${multi?'Elegir variante':'Agregar al carrito'}</button><button type="button" class="btn subtle more">Ver fotos y detalles</button></div></div>`;
   card.querySelector('img').src=p.img;card.querySelector('img').alt=p.name;card.querySelector('h3').textContent=p.name;card.querySelector('p').textContent=p.desc;
   const badges=card.querySelector('.lq31-card-badges');
   if (p.inquiryOnly) {
     const code = document.createElement('span');
     code.textContent = p.id;
     badges.append(code);
   }
   if(multi){const b=document.createElement('span');b.textContent=v.length+' variantes';badges.append(b)}
   if(p.gallery?.length){const b=document.createElement('span');b.textContent='+'+p.gallery.length+' fotos';badges.append(b)}
   card.querySelector('img').onclick=()=>detail(p.id);card.querySelector('img').style.cursor='pointer';card.querySelector('h3').onclick=()=>detail(p.id);card.querySelector('h3').style.cursor='pointer';card.querySelector('.more').onclick=()=>detail(p.id);
   const addButton=card.querySelector('.add');addButton.disabled=!available;addButton.onclick=()=>multi?detail(p.id):add(p.id,v[0].id);
   $('grid').append(card);
 }
}
$('lq-show-all').onclick=()=>{showAllProducts=true;renderProducts();$('productos').scrollIntoView({behavior:'smooth'})};
function detail(id){
 const p=products.find(p=>p.id===id);if(!p)return;
 const vs=variantsFor(p),d=$('detailBody');d.replaceChildren();
 const pictures=[p.img,...(p.gallery||[]),...vs.map(v=>v.image).filter(Boolean)].filter((x,i,arr)=>x&&arr.indexOf(x)===i);
 const wrap=document.createElement('div');wrap.className='detail-layout lq31-detail-layout';
 const gallery=document.createElement('div');gallery.className='lq31-gallery';const stage=document.createElement('div');stage.className='lq32-gallery-stage';const main=document.createElement('img');main.className='lq31-gallery-main';main.src=pictures[0]||p.img;main.alt=p.name;stage.append(main);gallery.append(stage);let photoIndex=0,thumbs=null,updateCounter=()=>{};
 const showPhoto=(index)=>{if(!pictures.length)return;photoIndex=(index+pictures.length)%pictures.length;main.src=pictures[photoIndex];if(thumbs){thumbs.querySelectorAll('.lq31-thumb').forEach((el,i)=>el.classList.toggle('active',i===photoIndex));thumbs.children[photoIndex]?.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'smooth'})}updateCounter()};
 if(pictures.length>1){const prev=document.createElement('button');prev.type='button';prev.className='lq32-gallery-arrow prev';prev.textContent='‹';prev.setAttribute('aria-label','Foto anterior');prev.onclick=()=>showPhoto(photoIndex-1);const next=document.createElement('button');next.type='button';next.className='lq32-gallery-arrow next';next.textContent='›';next.setAttribute('aria-label','Foto siguiente');next.onclick=()=>showPhoto(photoIndex+1);stage.append(prev,next);const counter=document.createElement('span');counter.className='lq32-gallery-counter';stage.append(counter);const originalShow=showPhoto; // indicador actualizado con cada foto
 updateCounter=()=>{counter.textContent=(photoIndex+1)+' / '+pictures.length};prev.addEventListener('click',updateCounter);next.addEventListener('click',updateCounter);updateCounter();
 thumbs=document.createElement('div');thumbs.className='lq31-gallery-thumbs';for(const [i,src] of pictures.entries()){const button=document.createElement('button');button.type='button';button.className='lq31-thumb'+(i===0?' active':'');button.setAttribute('aria-label','Ver foto '+(i+1));const img=document.createElement('img');img.src=src;img.alt='Foto '+(i+1);button.append(img);button.onclick=()=>{originalShow(i);updateCounter()};thumbs.append(button)}gallery.append(thumbs);
 let touchX=0,touchY=0;stage.addEventListener('touchstart',e=>{touchX=e.changedTouches[0]?.clientX||0;touchY=e.changedTouches[0]?.clientY||0},{passive:true});stage.addEventListener('touchend',e=>{const t=e.changedTouches[0];if(!t)return;const dx=t.clientX-touchX,dy=t.clientY-touchY;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.2){showPhoto(photoIndex+(dx<0?1:-1));updateCounter()}},{passive:true});}
 const info=document.createElement('div');info.className='lq31-detail-info';const name=document.createElement('h2');name.textContent=p.name;const description=document.createElement('p');description.textContent=p.desc||'';const price=document.createElement('div');price.className='price';price.textContent=priceLabel(p);info.append(name,description,price);
 if (p.inquiryOnly) {
   const code = document.createElement('p');
   code.textContent = 'Código ' + p.id;
   const consultButton = document.createElement('button');
   consultButton.type = 'button';
   consultButton.className = 'btn subtle hogar-consulta';
   consultButton.textContent = 'Consultar este producto por WhatsApp';
   consultButton.onclick = () => consult(p);
   info.append(code,consultButton);
 }
 const available=vs.filter(v=>p.inquiryOnly||v.stock===null||v.stock>0);const picker=document.createElement('div');picker.className='lq32-pickers';let selectedVariant=null,chosenColor='',chosenSize='';
 const pickValue=v=>v.colorHex?((v.colorName||v.label)+'|'+v.colorHex):'';
 const getSize=v=>v.size||(!v.colorHex?v.label:'');
 const colors=[...new Map(available.filter(v=>v.colorHex).map(v=>[pickValue(v),{name:v.colorName||v.label,hex:v.colorHex,key:pickValue(v)}])).values()];
 const sizes=[...new Set(available.map(getSize).filter(Boolean))];
 const remaining=available.filter(v=>!v.colorHex&&!getSize(v));
 const colorBox=document.createElement('div');colorBox.className='lq32-color-options';
 const sizeBox=document.createElement('div');sizeBox.className='lq32-size-options';
 const othersBox=document.createElement('div');othersBox.className='lq32-size-options';
 if(colors.length){const title=document.createElement('p');title.textContent='Elegí un color';picker.append(title,colorBox)}
 if(sizes.length){const title=document.createElement('p');title.textContent=colors.length?'Elegí un talle o presentación':'Elegí una variante';picker.append(title,sizeBox)}
 if(remaining.length){const title=document.createElement('p');title.textContent='Otras opciones';picker.append(title,othersBox)}
 const selectedLabel=document.createElement('p');selectedLabel.className='lq32-variant-status';selectedLabel.setAttribute('role','status');
 const addBtn=document.createElement('button');addBtn.type='button';addBtn.className='btn coral wide';addBtn.textContent='Agregar al carrito';
 const resolveVariant=()=>{let pool=available.filter(v=>(!colors.length||!v.colorHex||pickValue(v)===chosenColor)&&(!sizes.length||!getSize(v)||getSize(v)===chosenSize));if(chosenColor)pool=pool.filter(v=>v.colorHex&&pickValue(v)===chosenColor);if(chosenSize)pool=pool.filter(v=>getSize(v)===chosenSize);return pool.length===1?pool[0]:null};
 const refreshSelection=()=>{selectedVariant=resolveVariant();addBtn.disabled=!selectedVariant;selectedLabel.textContent=selectedVariant?'Seleccionado: '+selectedVariant.label:'Elegí una opción para continuar';if(selectedVariant?.image){const i=pictures.indexOf(selectedVariant.image);if(i>=0)showPhoto(i);else main.src=selectedVariant.image}for(const b of colorBox.children)b.classList.toggle('active',b.dataset.key===chosenColor);for(const b of sizeBox.children){b.classList.toggle('active',b.dataset.key===chosenSize);b.disabled=!!chosenColor&&!available.some(v=>pickValue(v)===chosenColor&&getSize(v)===b.dataset.key)}for(const b of othersBox.children)b.classList.toggle('active',b.dataset.key===selectedVariant?.id)};
 for(const c of colors){const b=document.createElement('button');b.type='button';b.className='lq32-swatch';b.dataset.key=c.key;b.title=c.name;b.setAttribute('aria-label','Color '+c.name);const dot=document.createElement('span');dot.style.backgroundColor=c.hex;const caption=document.createElement('small');caption.textContent=c.name;b.append(dot,caption);b.onclick=()=>{chosenColor=c.key;const options=available.filter(v=>pickValue(v)===chosenColor);if(options.length===1)chosenSize=getSize(options[0]);else if(!options.some(v=>getSize(v)===chosenSize))chosenSize='';refreshSelection()};colorBox.append(b)}
 for(const name of sizes){const b=document.createElement('button');b.type='button';b.className='lq32-size-chip';b.dataset.key=name;b.textContent=name;b.onclick=()=>{chosenSize=name;if(!chosenColor){const matches=available.filter(v=>getSize(v)===name);if(matches.length===1&&matches[0].colorHex)chosenColor=pickValue(matches[0])}refreshSelection()};sizeBox.append(b)}
 for(const v of remaining){const b=document.createElement('button');b.type='button';b.className='lq32-size-chip';b.dataset.key=v.id;b.textContent=v.label;b.onclick=()=>{chosenSize='';chosenColor='';selectedVariant=v;addBtn.disabled=false;selectedLabel.textContent='Seleccionado: '+v.label;for(const el of othersBox.children)el.classList.toggle('active',el===b)};othersBox.append(b)}
 if(available.length===1){const v=available[0];chosenColor=v.colorHex?pickValue(v):'';chosenSize=getSize(v);selectedVariant=v;}
 if(p.inquiryOnly&&available.length===1){
  info.append(addBtn);
  addBtn.onclick=()=>{if(add(p.id,available[0].id))close('detail')};
  wrap.append(gallery,info);d.append(wrap);open('detail');
  return;
 }
 info.append(picker,selectedLabel,addBtn);refreshSelection();
 addBtn.onclick=()=>{if(selectedVariant&&add(p.id,selectedVariant.id))close('detail')};
 wrap.append(gallery,info);d.append(wrap);open('detail');
}
function add(id,variantId){
 const p=products.find(p=>p.id===id);if(!p)return false;const v=variantsFor(p).find(v=>v.id===String(variantId||''));if(!v){detail(id);return false}
 if(!canAdd(p,v)){notify('No hay suficiente stock de '+v.label);return false}
 const existing=cart.find(x=>x.id===id&&x.variantId===v.id);if(existing){if(existing.qty>=99){notify('Cantidad máxima: 99');return false}existing.qty++}
 else cart.push({id,variantId:v.id,variantLabel:v.label,qty:1});save();notify(p.name+' · agregado al carrito');return true;
}
function change(id,variantId,delta){
 const x=cart.find(c=>c.id===id&&c.variantId===variantId);if(!x)return;const p=products.find(p=>p.id===id),v=p?cartVariant(x,p):null;
 const next=x.qty+delta;if(next>99){notify('Cantidad máxima: 99');return}if(delta>0&&!canAdd(p,v)){notify('Stock insuficiente de '+(v?.label||'esta variante'));return}
 if(next<=0)cart=cart.filter(c=>c!==x);else x.qty=next;save();
}
function renderCart(){
 const count=cart.reduce((a,x)=>a+x.qty,0);$('count').textContent=count;
 const box=$('cartItems');box.replaceChildren();const summary=cartSummary();
 for(const {item:x,product:p,variant:v,price} of summary.lines){
  const row=document.createElement('div');row.className='cart-line';row.innerHTML=`<img alt=""><div><strong></strong><div class="lq31-cart-variant"></div><div class="price">${price}</div><div class="qty"><button aria-label="Quitar una unidad" class="minus">−</button><span>${x.qty}</span><button aria-label="Agregar una unidad" class="plus">+</button><button aria-label="Eliminar producto" class="remove">${ico('x')}</button></div></div>`;
  row.querySelector('img').src=v.image||p.img;row.querySelector('strong').textContent=p.name;row.querySelector('.lq31-cart-variant').textContent=p.inquiryOnly?'Código '+p.id+' · Stock a confirmar':'Variante: '+v.label;
  row.querySelector('.minus').onclick=()=>change(p.id,v.id,-1);row.querySelector('.plus').onclick=()=>change(p.id,v.id,1);row.querySelector('.remove').onclick=()=>{if(confirm('¿Eliminar esta variante del carrito?')){cart=cart.filter(c=>c!==x);save()}};box.append(row);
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
$('buy').onclick=()=>{if(!cartSummary().lines.length)return;$('send').dataset.registered='no';refCode='';syncPayment();close('cart');open('checkout');step(1)};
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
function syncPayment(){
 const central=usesCentralCheckout();
 $('lqPaymentChoice').hidden=!central;
 $('lqPaymentHint').hidden=central;
 $('payAliasBox').hidden=!central||$('payLater').checked;
}
$('payNow').onchange=syncPayment; $('payLater').onchange=syncPayment; syncPayment();
async function copyAlias(){const val=contenido.tienda.alias||'';if(!val){notify('Alias pendiente de configurar: consultá al negocio antes de transferir.');return;}let success=false;try{await navigator.clipboard.writeText(val);success=true}catch{}if(!success){const tmp=document.createElement('textarea');tmp.value=val;tmp.style.position='fixed';tmp.style.opacity='0';document.body.append(tmp);tmp.select();try{success=document.execCommand('copy')}catch{}tmp.remove()}if(!success){const r=document.createRange();r.selectNodeContents($('alias'));const s=window.getSelection();s.removeAllRanges();s.addRange(r)}$('copyStatus').textContent=success?'¡Alias copiado!':'Seleccioná el alias para copiarlo';notify(success?'Alias copiado':'Seleccioná y copiá el alias')}
$('copyAlias').onclick=copyAlias;
$('next2').onclick=()=>{
 if(!refCode){const a=new Uint32Array(1);crypto.getRandomValues(a);refCode='HOGAR'+String(a[0]%1e8).padStart(8,'0')}
 $('code').textContent=refCode;
 const summary=cartSummary();
 if(!summary.lines.length)return;
 const central=usesCentralCheckout(summary);
 const items=summary.lines.map(line=>'• '+line.text).join('\n');
 const payingNow=central&&$('payNow').checked;
 const phone=String(contenido.tienda.whatsapp||'5492975811017').replace(/\D/g,'');
 if(!central&&!/^\d{10,15}$/.test(phone)){notify('El WhatsApp de la tienda está pendiente de configurar.');return;}
 $('finishTitle').textContent=central?'Confirmá tu pedido':'Enviá tu pedido por WhatsApp';
 $('finishInstructions').textContent=central?'Presioná Confirmar pedido para que llegue a la tienda.':'Abrí WhatsApp y presioná Enviar para que tu pedido llegue a la tienda.';
 $('finishNote').textContent='La tienda confirma el precio final, la disponibilidad y la entrega.';
 const msg=`Hola, LA QUEÑA HOGAR. Quiero realizar este pedido.\nCódigo de referencia: ${refCode}\n\n${items}\n${summary.label}: ${summary.total}\nForma de pago: ${payingNow?'Transferencia':central?'Pagar al recibir':'A coordinar con la tienda'}\n\nNombre: ${$('name').value.trim()}\nTeléfono: ${$('phone').value.trim()}\nModalidad: ${$('delivery').value}\nDomicilio: ${$('address').required?$('address').value.trim():'No corresponde'}\n\n${payingNow?'Adjuntaré el comprobante de transferencia en este chat.':'¿Me confirman disponibilidad y forma de pago?'}`;
 const send=$('send');
 send.textContent=central?'Confirmar pedido':'Abrir WhatsApp';
 if(central){
  send.href='#checkout';
  send.removeAttribute('target');
 }else{
  send.href='https://wa.me/'+phone+'?text='+encodeURIComponent(msg);
  send.target='_blank';
 }
 step(3);
};
$('back2').onclick=()=>step(2);
renderProducts();renderCart();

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
  list.unshift({id:String(result.id||''),reference:String(result.reference||refCode).slice(0,48),phone,at:new Date().toISOString(),total:Math.round(cart.reduce((n,x)=>{const p=products.find(z=>z.id===x.id);return n+(p?.price||0)*x.qty},0)*100)/100,
   items:items.map(x=>({name:String(products.find(z=>z.id===x.id)?.name||'Artículo').slice(0,120),qty:x.qty}))});
  localStorage.setItem(vipOrdersKey,JSON.stringify(list.slice(0,50)));
 }catch(err){console.warn('El pedido se registró en Supabase, pero el historial local no pudo guardarse',err)}
}
function renderVipOrders(){
 const mount=$('vipOrdersList');mount.replaceChildren();
 const phone=String(vip?.whatsapp||'').replace(/\D/g,'');
 const orders=vipOrderEntries().filter(o=>String(o.phone||'')===phone);
 if(!orders.length){const empty=document.createElement('p');empty.className='vip-empty-orders';empty.textContent='Todavía no hay pedidos confirmados desde este dispositivo con este teléfono. Si compraste desde otro equipo, consultanos por WhatsApp.';mount.append(empty);return}
 const wa=String(contenido.tienda?.whatsapp||'5492975811017').replace(/\D/g,'');
 for(const o of orders){
  const article=document.createElement('article');article.className='vip-order-item';
  const code=document.createElement('strong');code.textContent=o.reference||'Pedido recibido';
  const detail=document.createElement('p');detail.textContent=`${new Date(o.at).toLocaleDateString('es-AR')} · ${fmt(Number(o.total)||0)} · ${(o.items||[]).map(x=>x.name+' × '+x.qty).join(', ')}`;
  const status=document.createElement('span');status.className='vip-order-status';status.textContent='Recibido · Pendiente de confirmación del negocio';
  const link=document.createElement('a');link.className='vip-order-contact';link.href='https://wa.me/'+wa+'?text='+encodeURIComponent('Hola, quiero consultar el estado de mi pedido '+o.reference);link.target='_blank';link.rel='noopener noreferrer';link.textContent='Consultar estado por WhatsApp';
  article.append(code,detail,status,link);mount.append(article);
 }
}
function syncVipGift(){
 const data=contenido.vipGift||{};const enabled=data.enabled===true;
 const wa=String(contenido.tienda?.whatsapp||'5492975811017').replace(/\D/g,'');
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
   const wa=(contenido.tienda?.whatsapp||'5492975811017').replace(/\D/g,'');
   $('vipGroupJoin').href=`https://wa.me/${wa}?text=${encodeURIComponent('Hola, quiero sumarme al grupo VIP de LA QUEÑA HOGAR. Soy '+fullName)}`;
   syncVipGift();
 }
}
function syncVipDelivery(){const required=$('vipEntrega').value==='Entrega a coordinar';$('vipAddressWrap').hidden=!required;$('vipDireccion').required=required;}
$('vipOpen').onclick=()=>{$('vipOrderHistory').hidden=true;fillVipForm();updateVipExperience(false);$('nav').classList.remove('open');$('menuToggle').setAttribute('aria-expanded','false');open('vipDialog')};
$('vipMyOrders').onclick=()=>{$('vipOrderHistory').hidden=false;renderVipOrders();$('vipOrderHistory').scrollIntoView({block:'nearest',behavior:'smooth'})};
$('vipOrderBack').onclick=()=>{$('vipOrderHistory').hidden=true;};
$('vipNewOrder').onclick=()=>{close('vipDialog');$('vipOrderHistory').hidden=true;if($('send').dataset.registered==='yes'){cart=[];save();$('send').dataset.registered='no';refCode='';}showAllProducts=true;renderProducts();goTo('productos');};
$('vipEditBtn').onclick=()=>updateVipExperience(true);
$('vipBenefitBtn').onclick=()=>{close('vipDialog');goTo('productos')};
$('vipCongratsOpen').onclick=()=>{close('vipCongrats');fillVipForm();updateVipExperience(false);open('vipDialog')};
$('vipEntrega').onchange=syncVipDelivery;
$('vipForm').onsubmit=e=>{e.preventDefault();if(!$('vipForm').reportValidity())return;vip={nombre:$('vipNombre').value.trim(),apellido:$('vipApellido').value.trim(),whatsapp:$('vipWhatsapp').value.trim(),email:$('vipEmail').value.trim(),entrega:$('vipEntrega').value,direccion:$('vipDireccion').value.trim(),categoria:$('vipCategoria').value};try{localStorage.setItem(vipKey,JSON.stringify(vip));$('vipStatus').textContent='Tus datos se guardaron en este dispositivo.';$('vipDelete').hidden=false;updateVipExperience(false);$('vipCongratsText').textContent=`${vip.nombre}, tu acceso VIP ya quedó activo. Ahora podés comprar más rápido y recibir beneficios especiales.`;notify('¡Bienvenido al acceso VIP, '+vip.nombre+'!');close('vipDialog');open('vipCongrats');}catch{$('vipStatus').textContent='El navegador no permitió guardar los datos.';}};
$('vipDelete').onclick=()=>{if(!confirm('¿Borrar los datos VIP guardados en este dispositivo?'))return;localStorage.removeItem(vipKey);vip=null;fillVipForm();updateVipExperience(true);notify('Datos VIP borrados')};
const priorBuy=$('buy').onclick;
$('buy').onclick=()=>{if(vip){$('name').value=`${vip.nombre} ${vip.apellido}`.trim();$('phone').value=vip.whatsapp;$('delivery').value=vip.entrega;$('delivery').dispatchEvent(new Event('change'));$('address').value=vip.direccion||'';}priorBuy();};

// Configuración pública: aplica texto, secciones y estética a partir del contrato compartido.
aplicarContenidoPublico(contenido);


let submittingOrder = false;
$('send').addEventListener('click', async ev => {
  if(!usesCentralCheckout())return;
  ev.preventDefault();
  if (submittingOrder || $('send').dataset.registered === 'yes') return;
  if (!cart.length) { notify('El carrito está vacío'); return; }
  const orderItems = cart.map(x => ({id:x.id,qty:x.qty,variant_id:x.variantId,variant_label:x.variantLabel,variant_sku:cartVariant(x,products.find(p=>p.id===x.id))?.sku||''}));
  const customer = {name:$('name').value.trim(),phone:$('phone').value.trim(),address:$('address').value.trim(),order_notes:orderItems.map(i=>i.id+' · '+i.variant_label+' × '+i.qty).join(' | ')};
  submittingOrder = true;
  $('send').setAttribute('aria-disabled','true');
  $('send').textContent = 'Registrando pedido...';
  $('finishInstructions').textContent = 'Registrando tu pedido de forma segura...';
  try {
    const result = await window.lqSubmitOrder('hogar', customer, orderItems,
      $('payNow').checked ? 'transferencia' : 'al_recibir', $('delivery').value, refCode);
    rememberConfirmedOrder(result,orderItems);
    $('send').dataset.registered = 'yes';
    $('code').textContent = result.reference || refCode;
    $('finishInstructions').textContent = '¡Pedido registrado correctamente! Guardá tu código de referencia.';
    $('finishNote').textContent = result.email_sent ? 'Enviamos el aviso al negocio por correo.' : 'El pedido quedó registrado; el aviso por correo está pendiente.';
    $('send').textContent = 'Pedido confirmado';
    notify('Pedido registrado correctamente');
  } catch (e) {
    $('finishInstructions').textContent = 'El pedido NO quedó registrado. No lo consideres confirmado.';
    $('finishNote').textContent = String(e?.message || 'Error de conexión');
    $('send').textContent = 'Reintentar confirmar pedido';
    notify('No se registró: ' + String(e?.message || 'Error'));
  } finally {
    submittingOrder = false;
    $('send').removeAttribute('aria-disabled');
  }
});




// Navegación: productos, categorías y ofertas con acciones reales.
function goTo(id){const el=document.getElementById(id);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});}
const navEl=$('nav');
for(const item of navEl.querySelectorAll('a[href^="#"]')){
 item.addEventListener('click',e=>{
  const id=item.getAttribute('href').slice(1);
  if(id==='productos'){showAllProducts=true;cat='';search='';$('search').value='';renderProducts();}
  if(id==='categorias'||id==='ofertas'){
    e.preventDefault();navEl.classList.remove('open');$('menuToggle').setAttribute('aria-expanded','false');
    goTo(id);return;
  }
  e.preventDefault();navEl.classList.remove('open');$('menuToggle').setAttribute('aria-expanded','false');goTo(id);
 });
}
const catPanel=document.createElement('div');catPanel.id='lq-menu-categories';catPanel.className='lq-menu-submenu';catPanel.hidden=true;
const categoryNav=navEl.querySelector('a[href="#categorias"]');categoryNav?.after(catPanel);
const offersPanel=document.createElement('div');offersPanel.id='lq-menu-offers';offersPanel.className='lq-menu-submenu';offersPanel.hidden=true;
navEl.querySelector('a[href="#ofertas"]')?.after(offersPanel);
const offerTypes=document.getElementById('lq-offer-types');
function drawMenusAndOffers(){
  catPanel.replaceChildren();offersPanel.replaceChildren();if(offerTypes)offerTypes.replaceChildren();
  for(const [id,label] of categories){
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.onclick=()=>{cat=id;search='';$('search').value='';showAllProducts=true;renderProducts();navEl.classList.remove('open');$('menuToggle').setAttribute('aria-expanded','false');goTo('productos');};catPanel.append(button);
  }
  const offers=Array.isArray(contenido.ofertas)?contenido.ofertas.filter(o=>o&&o.visible!==false):[];
  const notice=document.getElementById('offerNotice');
  if(notice){notice.hidden=offers.length>0;if(!offers.length)notice.textContent='Por el momento no hay ofertas publicadas.';}
  for(const offer of offers){
    const title=String(offer.title||offer.nombre||offer.name||'Oferta');
    const navButton=document.createElement('button');navButton.type='button';navButton.textContent=title;
    navButton.onclick=()=>{navEl.classList.remove('open');goTo('ofertas')};offersPanel.append(navButton);
    if(!offerTypes)continue;
    const article=document.createElement('article');article.className='lq23-offer-public';
    const image=typeof offer.image==='string'&&/^https:\/\//.test(offer.image)?offer.image:null;
    const video=typeof offer.video==='string'&&/^https:\/\//.test(offer.video)?offer.video:null;
    if(video){const element=document.createElement('video');element.src=video;element.controls=true;element.preload='metadata';element.playsInline=true;element.poster=image||'';article.append(element);}
    else if(image){const element=document.createElement('img');element.src=image;element.alt=title;element.loading='lazy';article.append(element);}
    const body=document.createElement('div');body.className='lq23-offer-public-body';
    const heading=document.createElement('h3');heading.textContent=title;body.append(heading);
    if(offer.description||offer.descripcion){const paragraph=document.createElement('p');paragraph.textContent=String(offer.description||offer.descripcion);body.append(paragraph)}
    const offerIds=Array.isArray(offer.productIds)?offer.productIds.filter(id=>typeof id==='string'):[];
    if(offerIds.length){
      const included=offerIds.map(id=>products.find(p=>String(p.id)===String(id))).filter(Boolean);
      const box=document.createElement('div');box.className='lq31-combo-items';
      const header=document.createElement('p');header.className='lq31-combo-heading';header.textContent='Artículos de esta oferta';box.append(header);
      for(const product of included){const line=document.createElement('div');line.className='lq31-combo-line';const thumb=document.createElement('img');thumb.src=product.img;thumb.alt='';const content=document.createElement('div');const name=document.createElement('strong');name.textContent=product.name;const price=document.createElement('span');price.textContent=fmt(product.price);content.append(name,price);const button=document.createElement('button');button.className='btn subtle';button.type='button';button.textContent='Ver / elegir';button.onclick=()=>detail(product.id);line.append(thumb,content,button);box.append(line)}
      if(included.length===offerIds.length&&included.length){const allButton=document.createElement('button');allButton.type='button';allButton.className='btn coral';allButton.textContent='Agregar artículos al carrito';allButton.onclick=()=>{if(included.some(p=>variantsFor(p).length>1)){notify('Elegí las variantes de cada producto del combo');const firstToChoose=included.find(p=>variantsFor(p).length>1);if(firstToChoose)detail(firstToChoose.id);return}if(included.some(p=>!canAdd(p,firstVariant(p)))){notify('Algunos productos no tienen stock disponible');return}included.forEach(p=>add(p.id,firstVariant(p).id));notify('Productos del combo agregados con sus precios individuales')};box.append(allButton)}
      else if(offerIds.length&&!included.length){const note=document.createElement('p');note.textContent='Los productos de esta oferta no están publicados en este momento.';box.append(note)}
      const disclaimer=document.createElement('small');disclaimer.textContent='El carrito suma los precios individuales actuales; no se aplica un descuento de combo automáticamente.';box.append(disclaimer);body.append(box);
    }
    article.append(body);offerTypes.append(article);
  }
  if(!offers.length){const empty=document.createElement('span');empty.textContent='Todavía no hay ofertas publicadas';offersPanel.append(empty);}
}
drawMenusAndOffers();
// Redes sociales: se toman exclusivamente de la configuración publicada por Control.
const social=document.getElementById('lq-social-links');
const networkSymbols={facebook:'facebook',instagram:'instagram',tiktok:'tiktok',whatsapp:'whatsapp-brand'};
const addSocial=(network,value)=>{if(!value)return;let href='';let raw=String(value).trim();if(network==='whatsapp'){const digits=raw.replace(/\D/g,'');if(!/^\d{10,15}$/.test(digits))return;href='https://wa.me/'+digits;}else{const domain=network==='facebook'?'facebook.com':network==='instagram'?'instagram.com':'tiktok.com';if(/^https:\/\//i.test(raw)){try{const u=new URL(raw);if(!(u.hostname===domain||u.hostname==='www.'+domain||u.hostname==='m.'+domain))return;href=u.href}catch{return}}else {raw=raw.replace(/^@/,'');if(!/^[\w.\-]{1,80}$/.test(raw))return;href='https://www.'+domain+'/'+(network==='tiktok'?'@':'')+raw;}}
 const a=document.createElement('a');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.className='lq-social lq-social-'+network;a.setAttribute('aria-label',network);a.title=network[0].toUpperCase()+network.slice(1);a.innerHTML='<span class="lq-social-icon"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><use href="assets/icons.svg#'+networkSymbols[network]+'"></use></svg></span><span>'+a.title+'</span>';social?.append(a)};
for(const network of ['facebook','instagram','tiktok'])addSocial(network,contenido.tienda?.[network]);
addSocial('whatsapp',contenido.tienda?.whatsapp||'5492975811017');
// Consultar actualizaciones automáticamente, sin interferir en el pago ni carrito.
let lastChecked=0,checking=false;
async function refreshPublished(){
 if(!window.LQPublished?.configured||checking||document.hidden||cart.length>0||[...document.querySelectorAll('dialog')].some(d=>d.open))return;
 if(Date.now()-lastChecked<20000)return;
 checking=true;lastChecked=Date.now();
 try{
   const newer=await cargarTienda();
   if(window.LQCatalogLoadError)return;
   if(!newer.updatedAt||newer.updatedAt===updatedAt)return;
   products=newer.products;categories=newer.categories;
   Object.assign(contenido,newer.contenido);updatedAt=newer.updatedAt;
   if(cat&&!categories.some(c=>c[0]===cat))cat='';
   cart=cart.filter(item=>products.some(p=>p.id===item.id&&cartVariant(item,p)));
   drawCategoryChips();drawMenusAndOffers();renderProducts();save();
   aplicarContenidoPublico(contenido);syncVipGift();
 }catch(e){console.warn('Hogar: reintento de actualización pendiente',e.message)}
 finally{checking=false;}
}
setInterval(refreshPublished,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPublished()});


// V20: reveal only after the publication, products, categories, hero and menus
// have been hydrated. Never flash an old hardcoded banner or cached inventory.
const lqReady = () => {
  document.body.classList.remove('lq-preparing');
  document.body.removeAttribute('aria-busy');
  document.getElementById('lq-loading')?.remove();
  document.dispatchEvent(new CustomEvent('lq-hogar-ready'));
};
if(window.LQCatalogLoadError){
  document.body.classList.add('lq-catalog-error');
  const region=document.getElementById('productos');
  const info=document.createElement('div');info.className='lq20-load-error';info.setAttribute('role','alert');
  const heading=document.createElement('h3');heading.textContent='No pudimos cargar el catálogo actualizado';
  const msg=document.createElement('p');msg.textContent='No mostramos información anterior para evitar precios o stock desactualizados. Verificá tu conexión y volvé a intentar.';
  const retry=document.createElement('button');retry.type='button';retry.className='btn coral';retry.textContent='Reintentar';retry.onclick=()=>location.reload();
  info.append(heading,msg,retry);region?.prepend(info);
}
requestAnimationFrame(lqReady);
