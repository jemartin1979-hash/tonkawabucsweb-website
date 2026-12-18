// Shared preview catalog. All currency amounts are integer USD cents.
// No production availability or permissions to sell are implied.
export const products = Object.freeze([
 {id:'bucs-em-up',sku:'BUCS-PLAQUE-01',name:"Buc ’em Up Desk Plaque",price:1500,stores:['bucsweb'],image:'middle',dimensions:{width:6.0,height:3.6},description:'The Buc ’em Up wordmark with a pirate flag and a desk stand.',fulfillment:'made-to-order'},
 {id:'pirate-flag',sku:'BUCS-PLAQUE-02',name:'Pirate Flag Desk Plaque — Football',group:'pirate-flag',label:'Pirate Flag Desk Plaque',variant:'Football',price:2000,stores:['bucsweb'],image:'left',dimensions:{width:6.0,height:5.7},description:'Orange Buccaneer pirate flag with skull, swords and football, on a desk stand.',fulfillment:'made-to-order'},
 {id:'pirate-head',sku:'BUCS-PLAQUE-03',name:'Pirate Head Desk Plaque',price:2000,stores:['bucsweb'],image:'right',dimensions:{width:6.0,height:5.8},description:'Pirate mascot silhouette with orange, black and white detail, on a desk stand.',fulfillment:'made-to-order'},
 {id:'all-three',sku:'BUCS-PLAQUE-SET',name:'Complete 3-Plaque Set — Football Flag',group:'all-three',label:'Complete 3-Plaque Set',variant:'Football',price:4500,compareAt:5500,stores:['bucsweb'],image:'all',description:'One of each desk plaque design. Save $10 compared with buying separately.',fulfillment:'made-to-order',components:['bucs-em-up','pirate-flag','pirate-head']},
 {id:'pirate-flag-classic',sku:'BUCS-PLAQUE-02-CLASSIC',group:'pirate-flag',label:'Pirate Flag Desk Plaque',name:'Pirate Flag Desk Plaque — Classic',variant:'Classic',price:2000,stores:['bucsweb'],image:'classic',dimensions:{width:6.0,height:5.7},description:'Orange Buccaneer pirate flag with skull and crossed swords, without the football, on a desk stand.',fulfillment:'made-to-order'},
 {id:'all-three-classic',sku:'BUCS-PLAQUE-SET-CLASSIC',group:'all-three',label:'Complete 3-Plaque Set',name:'Complete 3-Plaque Set — Classic Flag',variant:'Classic',price:4500,compareAt:5500,stores:['bucsweb'],image:'all-classic',description:'Buc ’em Up, Classic Pirate Flag and Pirate Head desk plaques. Save $10 compared with buying separately.',fulfillment:'made-to-order',components:['bucs-em-up','pirate-flag-classic','pirate-head']}
]);
export const stores = Object.freeze(['bucsweb','creative']);
export function catalog(store) {
 if(!stores.includes(store)) throw new Error('Unknown store');
 return products.filter(p=>p.stores.includes(store));
}
export function listings(store) {
 const groups=new Map();
 for(const p of catalog(store)){const k=p.group||p.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p);}
 return Array.from(groups.values());
}
export function quote(store, items) {
 const allowed=new Map(catalog(store).map(p=>[p.id,p]));
 if(!Array.isArray(items)||items.length<1||items.length>20) throw new Error('Invalid cart');
 const seen=new Set(); const lines=items.map(({id,quantity})=>{
  const p=allowed.get(id);
  if(!p||seen.has(id)||!Number.isInteger(quantity)||quantity<1||quantity>20)throw new Error('Invalid cart item');
  seen.add(id);return {id,name:p.name,sku:p.sku,quantity,unitPrice:p.price,lineTotal:p.price*quantity};
 });
 return {store,currency:'USD',lines,subtotal:lines.reduce((n,x)=>n+x.lineTotal,0)};
}
