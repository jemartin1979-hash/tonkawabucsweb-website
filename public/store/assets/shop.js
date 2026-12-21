import {catalog,quote,listings} from './catalog.mjs?v=orn8';
const store=document.body.dataset.store, key='sfd-preview-cart-v1:'+store;
const products=catalog(store), byId=new Map(products.map(p=>[p.id,p]));
const $=id=>document.getElementById(id), money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
let cart={}, paymentLocked=false;
try{const saved=JSON.parse(sessionStorage.getItem(key)||'{}'); for(const [id,q] of Object.entries(saved)) if(byId.has(id)&&Number.isInteger(q)&&q>0&&q<=20)cart[id]=q;}catch{}
function save(){try{sessionStorage.setItem(key,JSON.stringify(cart))}catch{}}
function node(el,cls,text){const n=document.createElement(el);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
function action(text,fn,cls='btn'){const b=node('button',cls,text);b.type='button';b.addEventListener('click',fn);return b}
function setPaymentLock(locked){paymentLocked=locked;document.querySelectorAll('[data-cart-action]').forEach(b=>{b.disabled=locked||b.dataset.maxed==='true'});$('checkout-button').disabled=locked||!entries().length;$('cart-close').disabled=locked;}
window.addEventListener('beforeunload',e=>{if(paymentLocked){e.preventDefault();e.returnValue=''}});
function entries(){return Object.entries(cart).map(([id,quantity])=>({id,quantity}))}
function change(id,q){if(!byId.has(id)||paymentLocked)return;checkoutGeneration++;if(q<=0)delete cart[id];else cart[id]=Math.min(q,20);save();renderCart();$('checkout-panel').hidden=true;$('shop-status').textContent='';}
function renderProducts(){
 const root=$('products'), discRoot=$('disc-products');const ornamentRoot=$('ornament-products');ornamentRoot?.replaceChildren();root.replaceChildren();discRoot?.replaceChildren();const groups=listings(store);$('catalog-count').textContent=groups.filter(g=>g[0].category==='ornament').length+' styles · 6 choices each';
 if(!products.length){const empty=node('section','shop-empty');empty.append(node('h3','','No products available yet'),node('p','shop-muted','Our first products will appear here once the workshop collection is ready.'),Object.assign(node('a','btn primary','Contact Salt Fork Digital'),{href:'https://saltforkdigital.com/contact'}));root.append(empty);return;}
 for(const variants of groups){
  let p=variants[0];const card=node('article','shop-card card'),photo=node('div','shop-product-photo'),img=node('div','shop-product-image'),measure=node('div','shop-dimensions'),details=node('div','shop-card-body');
  img.setAttribute('role','img');photo.append(img,measure);
  const title=node('h3','',p.label||p.name),desc=node('p','shop-muted',p.description),price=node('div','shop-price');
  
  let view='front';
  const isOrnament=p.category==='ornament';
  const result=node('p','ornament-result');
  result.setAttribute('role','status');
  const views=node('div','ornament-views');
  if(p.category==='ornament'){
   views.setAttribute('role','group');views.setAttribute('aria-label',p.label+' views');
   for(const side of p.style==='globe'?['front','back','top']:['front','back']){
    const b=action(side[0].toUpperCase()+side.slice(1),()=>{view=side;paint()},'ornament-view');
    b.dataset.view=side;views.append(b);
   }
  }
  function paint(){
   img.replaceChildren();measure.replaceChildren();measure.className='shop-dimensions';img.className='shop-product-image image-'+p.image;img.setAttribute('aria-label',p.name+' — design rendering');desc.textContent=p.description;price.replaceChildren(node('strong','',money(p.price)));if(p.compareAt)price.append(node('s','shop-muted',money(p.compareAt)),node('span','shop-save','Save '+money(p.compareAt-p.price)));
   const sizeText=d=>d.width.toFixed(1)+'″ W × '+d.height.toFixed(1)+'″ H';
   if(p.diameterMm){
    measure.append(node('span','shop-dimension-width','Approx. '+p.diameterMm+' mm diameter'));
    measure.setAttribute('aria-label','Approximate design diameter: '+p.diameterMm+' millimeters');
   }else if(p.dimensions){
    measure.append(node('span','shop-dimension-width','↔ '+p.dimensions.width.toFixed(1)+'″ wide'),node('span','shop-dimension-height','↕ '+p.dimensions.height.toFixed(1)+'″ tall'));
    measure.setAttribute('aria-label','Approximate assembled dimensions: '+sizeText(p.dimensions));
   }else if(p.components){
    measure.classList.add('shop-dimension-bundle');
    for(const id of p.components){
     const item=byId.get(id),shortName=id==='bucs-em-up'?'Buc ’em Up':id==='pirate-head'?'Pirate Head':'Flag';
     measure.append(node('span','shop-dimension-summary',shortName+' · '+sizeText(item.dimensions)));
    }
    measure.setAttribute('aria-label','Approximate assembled dimensions of each plaque');
   }
   if(p.category==='ornament'){
    const asset=view==='back'?p.image:p.image.replace(/-lady$/,'');
    const version=/-basketball(-lady)?$/.test(asset)?'v7':asset.endsWith('-softball')?'v3':'v2';
    img.style.backgroundImage='url("./assets/'+asset+'-'+version+'-'+view+'.webp")';
    img.setAttribute('aria-label',p.name+' — '+view+' view');
    for(const button of views.children)button.setAttribute('aria-pressed',String(button.dataset.view===view));
    img.style.backgroundSize='contain';img.style.backgroundColor='#253440';img.style.filter='none';
   }
   if(p.image==='all-classic'){
    for(const part of p.components){const preview=node('div','bundle-part image-'+byId.get(part).image);preview.setAttribute('aria-hidden','true');img.append(preview);}
   }
  }
  details.append(title);if(p.category==='ornament')details.append(views);details.append(desc);
  if(variants.length>1){
   const prompt=p.category==='ornament'?'Choose design':'Choose sport';const label=node('label','shop-variant-label',prompt);
   const select=node('select','shop-variant-select');select.dataset.cartAction='true';select.setAttribute('aria-label',prompt+' for '+(p.label||p.name));
   if(isOrnament)select.autocomplete='off';
   for(const option of variants){const item=node('option','',option.variant);item.value=option.id;select.append(item);}
   select.addEventListener('change',()=>{p=byId.get(select.value);view='front';result.textContent='';paint();});label.append(select);
   if(isOrnament)details.insertBefore(label,views);else details.append(label);
  }
  const add=action('Add to cart',()=>{if(paymentLocked)return;
   const selected=p;
   if((cart[selected.id]||0)>=20){if(isOrnament)result.textContent='Cart limit reached for this design (20).';return;}
   change(selected.id,(cart[selected.id]||0)+1);
   if(isOrnament)result.textContent='Added '+selected.name+' to cart.';
   $('shop-status').textContent=p.name+' added to cart';$('cart-open').setAttribute('aria-label','Cart, '+Object.values(cart).reduce((a,b)=>a+b,0)+' items');});add.dataset.cartAction='true';add.disabled=paymentLocked;
  details.append(price,node('p','shop-image-note',p.fulfillment==='prototype'?'Concept preview · Fit and final production cost pending tests':'Design preview · Approx. assembled dimensions · Made to order'),add);if(isOrnament)details.append(result);paint();card.append(photo,details);(p.category==='ornament'&&ornamentRoot?ornamentRoot:p.category==='sports-disc'&&discRoot?discRoot:root).append(card);
 }
}
function renderCart(){
 const root=$('cart-items');root.replaceChildren();let total=0, count=0;
 for(const {id,quantity} of entries()){const p=byId.get(id);count+=quantity;total+=quantity*p.price;const line=node('div','cart-line');const desc=node('div');desc.append(node('strong','',p.name),node('small','shop-muted',money(p.price)+' each'));const controls=node('div','quantity');const minus=action('−',()=>change(id,quantity-1),'qty-btn secondary');minus.setAttribute('aria-label','Decrease '+p.name);const plus=action('+',()=>change(id,quantity+1),'qty-btn secondary');plus.setAttribute('aria-label','Increase '+p.name);minus.dataset.cartAction='true';plus.dataset.cartAction='true';plus.dataset.maxed=String(quantity>=20);minus.disabled=paymentLocked;plus.disabled=paymentLocked||quantity>=20;controls.append(minus,node('span','',String(quantity)),plus);line.append(desc,controls,node('strong','',money(quantity*p.price)));root.append(line)}
 if(!count)root.append(node('p','shop-muted','Your cart is empty.'));
 $('cart-count').textContent=String(count);$('subtotal').textContent=money(total);$('checkout-button').disabled=!count||paymentLocked;
}
$('cart-open').addEventListener('click',()=>{$('cart').hidden=false;$('cart').scrollIntoView({behavior:'smooth',block:'start'});$('cart-close').focus({preventScroll:true})});
$('cart-close').addEventListener('click',()=>{$('cart').hidden=true;$('cart-open').focus()});
let checkoutGeneration=0;
// Public, unlisted catalog preview. No network checkout, card fields,
 // or order creation is enabled here until production is separately approved.
$('checkout-button').addEventListener('click',()=>{
 if(paymentLocked||!entries().length)return;
 const p=$('checkout-panel');p.hidden=false;p.replaceChildren();const q=quote(store,entries());
 p.append(node('h3','','Checkout preview'),node('p','shop-muted','This store preview cannot accept orders or payments yet.'),node('strong','',money(q.subtotal)),action('Return to cart',()=>{p.hidden=true;}));
});
const toggle=$('nav-toggle');if(toggle){toggle.addEventListener('click',()=>{const nav=$('main-nav');const open=toggle.getAttribute('aria-expanded')==='true';toggle.setAttribute('aria-expanded',String(!open));nav.classList.toggle('open',!open);document.getElementById('nav-frame')?.classList.toggle('is-open',!open);});}
const menu=document.querySelector('.site-header .menu');if(menu)menu.addEventListener('click',()=>{const nav=$('navigation'), open=menu.getAttribute('aria-expanded')==='true';menu.setAttribute('aria-expanded',String(!open));nav.classList.toggle('open',!open)});
const search=$('search');if(search)search.addEventListener('submit',e=>{e.preventDefault();location.href='https://tonkawabucsweb.com/#search/'+encodeURIComponent($('q').value.trim())});
renderProducts();renderCart();
