// Server-only. Resolve and persist tax, postage and the checkout UUID on the
// server before calling this module. Never pass a client-supplied quote.
import {quote} from '../public/store/assets/catalog.mjs';
const store='bucsweb';
const launch=Date.parse('2027-01-01T00:00:00-06:00');
const usd=amount=>({currency:'USD',amount});
const matches=(money,n)=>money?.currency==='USD'&&money.amount===n;
export function totalFor(items,fulfillment){
 const q=quote(store,items);
 const {method,postage,tax}=fulfillment;
 if(!['pickup','usps'].includes(method)||!Number.isSafeInteger(postage)||postage<0||
    (method==='pickup'?postage!==0:postage===0)||!Number.isSafeInteger(tax)||tax<0)
   throw Error('Missing or invalid fulfillment quote');
 const total=q.subtotal+postage+tax;
 if(!Number.isSafeInteger(total))throw Error('Invalid total');
 return {...q,postage,tax,total,method};
}
export async function submit(env,session,source,send=fetch){
 const live=env.PAYMENT_MODE==='production';
 if(live?(Date.now()<launch||env.LIVE_STORE!==store):env.PAYMENT_MODE!=='sandbox') throw Error('Checkout unavailable');
 const prefix=live?'SQUARE_PRODUCTION_':'SQUARE_SANDBOX_';
 const token=env[prefix+'ACCESS_TOKEN'],location_id=env[prefix+'LOCATION_ID'];
 const {id,items,fulfillment,email,recipient,taxes,approvedTotal}=session;
 if(!token||!location_id||!source||!email||!recipient?.display_name||session.store!==store||
    !/^[a-f0-9]{32}$/.test(id)||!Array.isArray(taxes))throw Error('Invalid checkout');
 const q=totalFor(items,fulfillment);
 if(q.total!==approvedTotal||
    (q.method==='usps'&&!recipient.address))throw Error('Reconfirm checkout');
 const reference_id=(store==='creative'?'SF-':'BW-')+id;
 const base=live?'https://connect.squareup.com':'https://connect.squareupsandbox.com';
 async function post(path,data){
   const response=await send(base+'/v2/'+path,{method:'POST',redirect:'error',
    headers:{Authorization:'Bearer '+token,'Square-Version':'2025-10-16','Content-Type':'application/json'},
    body:JSON.stringify(data)});
   if(!response.ok)throw Error('Reconcile this attempt before retrying');
   return response.json();
 }
 const line_items=q.lines.map(x=>({name:x.name,note:x.sku,quantity:String(x.quantity),base_price_money:usd(x.unitPrice)}));
 if(q.postage)line_items.push({name:'USPS shipping',quantity:'1',base_price_money:usd(q.postage)});
 const contact={...recipient,email_address:email};
 const delivery=q.method==='pickup'?{type:'PICKUP',pickup_details:{recipient:contact,schedule_type:'ASAP',note:'Print on demand. Confirm readiness before pickup.'}}:
 {type:'SHIPMENT',shipment_details:{recipient:contact,carrier:'USPS'}};
 const {order}=await post('orders',{idempotency_key:'o-'+reference_id,order:{
   location_id,reference_id,line_items,taxes,fulfillments:[{...delivery,state:'PROPOSED'}]}});
 if(!order?.id||order.location_id!==location_id||order.reference_id!==reference_id||
   !matches(order.total_money,q.total)||!matches(order.total_tax_money,q.tax))throw Error('Order mismatch');
 const {payment}=await post('payments',{idempotency_key:'p-'+reference_id,source_id:source,
  location_id,reference_id,order_id:order.id,amount_money:usd(q.total),buyer_email_address:email,autocomplete:true});
 if(!payment?.id||payment.status!=='COMPLETED'||payment.order_id!==order.id||
    payment.location_id!==location_id||!matches(payment.amount_money,q.total))throw Error('Reconcile payment');
 return {store,reference_id,orderId:order.id,paymentId:payment.id,total:q.total};
}
