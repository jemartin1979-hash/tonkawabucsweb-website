// BucsWeb catalog preview. All currency amounts are integer USD cents.
// Concept pricing only; manufacturing and magnetic retention are not validated.
const discSports = [
 ['football','Football'],['baseball','Baseball'],['softball','Softball'],
 ['basketball','Basketball'],['cheer','Cheer'],['wrestling','Wrestling'],
 ['track','Track / Cross Country'],['soccer','Soccer']
];
const discProducts = discSports.map(([id,sport]) => ({
 id:'sports-disc-'+id, sku:'BUCS-DISC-'+id.toUpperCase(),
 name:sport+' Sports Disc', group:'sports-disc', label:'Individual Sports Disc',
 sport, category:'sports-disc', variant:sport, price:400, stores:['bucsweb'],
 image:'disc-'+id, diameterMm:22,
 description:sport+' design in orange, black and white. Intended for the Classic Flag’s concealed magnetic mount. Flag sold separately.',
 fulfillment:'prototype'
}));
const ornamentDesigns = [
 ['classic','Classic Flag','Orange snowflakes surround the Buccaneer flag on white.'],
 ['softball','Softball','Optic yellow with red stitching and the orange Buccaneer flag.'],
 ['baseball','Baseball','White with red stitching and the orange Buccaneer flag.'],
 ['football','Football','A brown football with a hanging loop centered on the top laces, white stripes and the orange Buccaneer flag.'],
 ['basketball','Basketball · Bucs','Orange with black seams and the Buccaneer flag.'],
 ['basketball-lady','Basketball · Lady Bucs','Orange with black seams and the Buccaneer flag.']
];
const ornaments = [['flat','Round',1000],['globe','Globe',1500]].flatMap(([style,title,price]) =>
 ornamentDesigns.map(([design,variant,detail]) => ({
  id:'ornament-'+style+'-'+design, sku:'BUCS-ORN-'+style.toUpperCase()+'-'+design.toUpperCase(),
  category:'ornament',group:'ornament-'+style,label:title+' Christmas Ornament',variant,
  name:variant+' '+title+' Christmas Ornament',price,stores:['bucsweb'],
  image:'ornament-'+style+'-'+design,style,fulfillment:'prototype',
  dimensions:{width:3,height:design==='football'?2.37:3.45},
  description:(style==='flat'?'Flat, two-sided ornament. ':'Hollow, three-dimensional ornament. ')+detail+' The back reads “'+(['softball','basketball-lady'].includes(design)?'GO LADY BUCS':'GO BUCS')+'”.'
 })));
export const products = Object.freeze([
 ...ornaments,
 {id:'bucs-em-up',sku:'BUCS-PLAQUE-01',name:"Buc ’em Up Desk Plaque",price:1500,stores:['bucsweb'],image:'middle',dimensions:{width:6.0,height:3.6},description:'The Buc ’em Up wordmark with a pirate flag and a desk stand.',fulfillment:'made-to-order'},
 {id:'pirate-flag-classic',sku:'BUCS-PLAQUE-02-CLASSIC',name:'Classic Pirate Flag Desk Plaque',price:2000,stores:['bucsweb'],image:'classic',dimensions:{width:6.0,height:5.7},description:'Orange Buccaneer flag with skull and crossed cutlasses, without a fixed sport emblem. Concealed magnetic attachment planned at the sword crossing. Sports discs sold separately.',fulfillment:'prototype'},
 {id:'pirate-head',sku:'BUCS-PLAQUE-03',name:'Pirate Head Desk Plaque',price:2000,stores:['bucsweb'],image:'right',dimensions:{width:6.0,height:5.8},description:'Pirate mascot silhouette with orange, black and white detail, on a desk stand.',fulfillment:'made-to-order'},
 {id:'all-three-classic',sku:'BUCS-PLAQUE-SET-CLASSIC',name:'Complete 3-Plaque Set',price:4500,compareAt:5500,stores:['bucsweb'],image:'all-classic',description:'One Buc ’em Up, one Classic Pirate Flag and one Pirate Head desk plaque. Save $10 compared with buying separately. Sports discs sold separately.',fulfillment:'prototype',components:['bucs-em-up','pirate-flag-classic','pirate-head']},
 ...discProducts,
 {id:'sports-disc-pack',sku:'BUCS-DISC-PACK-8',name:'Complete Sports Disc Set',category:'sports-disc',price:1600,compareAt:3200,stores:['bucsweb'],image:'disc-pack',description:'Eight interchangeable sports designs: football, baseball, softball, basketball, cheer, wrestling, track/cross country and soccer. One of each. Flag sold separately.',fulfillment:'prototype',discMembers:discProducts.map(p=>p.id)}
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
 if(!Array.isArray(items)||items.length<1||items.length>allowed.size) throw new Error('Invalid cart');
 const seen=new Set(); const lines=items.map(({id,quantity})=>{
  const p=allowed.get(id);
  if(!p||seen.has(id)||!Number.isInteger(quantity)||quantity<1||quantity>20)throw new Error('Invalid cart item');
  seen.add(id);return {id,name:p.name,sku:p.sku,quantity,unitPrice:p.price,lineTotal:p.price*quantity};
 });
 return {store,currency:'USD',lines,subtotal:lines.reduce((n,x)=>n+x.lineTotal,0)};
}
