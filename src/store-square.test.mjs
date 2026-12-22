import {totalFor,submit} from './store-square.mjs';
import {catalog} from '../public/store/assets/catalog.mjs';
import assert from 'node:assert/strict';
const method={method:'pickup',postage:0,tax:0};
const items=[{id:'ornament-globe-classic',quantity:1,price:1}];
assert.throws(()=>totalFor([{id:'foreign-product',quantity:1}],method));
if('bucsweb'==='creative'){
 assert.throws(()=>totalFor(items,method));
}else{
 for(const p of catalog('bucsweb'))assert.equal(totalFor([{id:p.id,quantity:1}],method).total,p.price);
 assert.throws(()=>totalFor([...items,...items],method));
 assert.throws(()=>totalFor(items,{...method,method:'usps'}));
 assert.equal(totalFor(items,{method:'usps',postage:530,tax:100}).total,2130);
 const env={PAYMENT_MODE:'sandbox',SQUARE_SANDBOX_LOCATION_ID:'L',SQUARE_SANDBOX_ACCESS_TOKEN:'mock'};
 const s={id:'a'.repeat(32),store:'bucsweb',items,fulfillment:method,approvedTotal:1500,email:'test@example.org',recipient:{display_name:'Test'},taxes:[]};
 const calls=[];
 const mock=async(url,options)=>{
  assert.ok(url.startsWith('https://connect.squareupsandbox.com/'));
  const body=JSON.parse(options.body);calls.push(body.idempotency_key);
  return Response.json(body.order?{order:{...body.order,id:'order',total_money:body.order.line_items[0].base_price_money,total_tax_money:{currency:'USD',amount:0}}}:{payment:{...body,id:'payment',status:'COMPLETED'}});
 };
 await assert.rejects(submit({...env,PAYMENT_MODE:'production'},s,'test',mock));
 await assert.rejects(submit(env,{...s,approvedTotal:1},'test',mock));
 assert.equal(calls.length,0);
 for(let i=0;i<2;i++)assert.equal((await submit(env,s,'test',mock)).total,1500);
 assert.deepEqual(calls.slice(0,2),calls.slice(2));
 console.log(catalog('bucsweb').length,'products');
}
console.log('bucsweb tests passed');
