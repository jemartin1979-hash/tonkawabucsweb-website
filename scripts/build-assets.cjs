const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');
const out = path.join(__dirname, '..', 'public');
const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180"><rect width="180" height="180" rx="25" fill="#101010"/><rect x="8" y="8" width="164" height="164" rx="20" fill="none" stroke="#ff781d" stroke-width="5"/><path fill="#ff781d" fill-rule="evenodd" d="M50 35H103Q135 35 135 63Q135 79 118 87Q143 94 143 117Q143 146 109 146H50ZM74 57V78H100Q111 78 111 67Q111 57 100 57ZM74 98V124H106Q118 124 118 111Q118 98 106 98Z" transform="translate(-1 0) skewX(-6) translate(9 0)"/></svg>`;
const share = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><radialGradient id="bg"><stop stop-color="#24201e"/><stop offset="1" stop-color="#101010"/></radialGradient><pattern id="lines" width="30" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate(56)"><path d="M0 0V30" stroke="#ffffff" stroke-opacity=".025"/></pattern></defs><rect width="1200" height="630" fill="url(#bg)"/><rect width="1200" height="630" fill="url(#lines)"/><path d="M0 5H1200M0 625H1200" stroke="#ff781d" stroke-width="10"/><path d="M145 0L0 360M195 0L0 490M245 0L0 620M1200 430L1120 630M1200 555L1170 630" stroke="#49301d" stroke-width="2" opacity=".8"/><g text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif"><text x="600" y="71" font-size="24" font-weight="600" fill="#ff781d">WELCOME TO BUC COUNTRY</text><text x="600" y="164" font-size="65" font-weight="900" letter-spacing="3" fill="white">TONKAWA</text><text x="600" y="304" font-size="146" font-weight="900" font-style="italic" fill="#75310b">BUCSWEB</text><text x="600" y="297" font-size="146" font-weight="900" font-style="italic" fill="#ff781d">BUCSWEB</text><path d="M241 356H972L959 362H228Z" fill="#ff781d"/><text x="600" y="417" font-size="35" font-weight="800" fill="white">A New Online Home For Buc Country</text><text x="600" y="483" font-size="32" font-weight="800" fill="#ff781d">COMING SOON</text><text x="600" y="545" font-size="25" font-weight="600" fill="#bdbdbd">TonkawaBucsWeb.com</text><text x="600" y="592" font-size="23" font-weight="800" font-style="italic" fill="#ff781d">TOGETHER</text></g></svg>`;
async function main() {
 await fs.mkdir(out,{recursive:true});
 // Social crawlers are most reliable with JPEG; reuse the actual homepage art.
 for (const [sport,filename] of Object.entries({wrestling:'tonkawa-wrestling-mat.webp',basketball:'tonkawa-basketball-court.webp',football:'tonkawa-football-field.webp'})) {
  await sharp(path.join(out,'media',filename)).resize(1200,630,{fit:'cover',position:'centre'}).jpeg({quality:86}).toFile(path.join(out,'media','share-'+sport+'.jpg'));
 }
 await sharp(Buffer.from(share)).png().toFile(path.join(out,'share.png'));
 await sharp(Buffer.from(icon)).resize(180,180).png().toFile(path.join(out,'apple-touch-icon.png'));
 const png = await sharp(Buffer.from(icon)).resize(32,32).png().toBuffer();
 await fs.writeFile(path.join(out,'favicon-32.png'),png);
 const header=Buffer.alloc(22);
 header.writeUInt16LE(1,2);header.writeUInt16LE(1,4);header[6]=32;header[7]=32;header.writeUInt16LE(1,10);header.writeUInt16LE(32,12);header.writeUInt32LE(png.length,14);header.writeUInt32LE(22,18);
 await fs.writeFile(path.join(out,'favicon.ico'),Buffer.concat([header,png]));
}
main().catch(err=>{console.error(err);process.exitCode=1;});
