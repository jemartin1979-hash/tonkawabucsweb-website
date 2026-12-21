const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');
const out = path.join(__dirname, '..', 'public');
async function branding(){
 const flag=await fs.readFile(path.join(out,'tonkawa-flag.png'));
 const write=(name,data)=>fs.writeFile(path.join(out,name),data);
 const icon=size=>sharp(flag).resize(size,size,{fit:'contain',background:'#00000000'}).png().toBuffer();
 const icons=await Promise.all([16,32,48].map(icon));
 const header=Buffer.alloc(6+16*icons.length);
 header.writeUInt16LE(1,2);header.writeUInt16LE(icons.length,4);
 let offset=header.length;
 icons.forEach((png,i)=>{
  const p=6+i*16;
  header[p]=header[p+1]=[16,32,48][i];
  header.writeUInt16LE(1,p+4);header.writeUInt16LE(32,p+6);
  header.writeUInt32LE(png.length,p+8);header.writeUInt32LE(offset,p+12);offset+=png.length;
 });
 for(const name of ['favicon.ico','bucsweb-tab.ico'])await write(name,Buffer.concat([header,...icons]));
 await write('favicon-32.png',icons[1]);
 await write('apple-touch-icon.png',await icon(180));
 const svg=(png,w,h)=>'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'"><image width="'+w+'" height="'+h+'" xlink:href="data:image/png;base64,'+png.toString('base64')+'"/></svg>';
 const {width,height}=await sharp(flag).metadata();
 await write('bucsweb-flag.svg',svg(flag,width,height));
 await write('bucsweb-tab.svg',svg(await icon(96),96,96));
 const card=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
 <rect width="1200" height="630" fill="#181614"/><path d="M0 6H1200M0 624H1200" stroke="#ff7200" stroke-width="12"/>
 <g font-family="DejaVu Sans, sans-serif" font-weight="bold" text-anchor="middle">
 <text x="802" y="225" font-size="56" letter-spacing="9" fill="white">TONKAWA</text>
 <text x="802" y="345" font-size="116" fill="#ff7200">BUCSWEB</text>
 <text x="802" y="426" font-size="29" fill="white">Scores, Schedules, and Stories</text></g></svg>`);
 const logo=await sharp(flag).resize(410).png().toBuffer();
 const social=await sharp(card).composite([{input:logo,left:40,top:120}]).png({palette:true}).toBuffer();
 for(const name of ['share-live.png','share.png','share-tonkawa.png'])await write(name,social);
}
async function main() {
 await fs.mkdir(out,{recursive:true});
 // Social crawlers are most reliable with JPEG; reuse the actual homepage art.
 for (const [sport,filename] of Object.entries({wrestling:'tonkawa-wrestling-mat.webp',basketball:'tonkawa-basketball-court.webp',football:'tonkawa-football-field.webp'})) {
  await sharp(path.join(out,'media',filename)).resize(1200,630,{fit:'cover',position:'centre'}).jpeg({quality:86}).toFile(path.join(out,'media','share-'+sport+'.jpg'));
 }
 await branding();
}
main().catch(err=>{console.error(err);process.exitCode=1;});
