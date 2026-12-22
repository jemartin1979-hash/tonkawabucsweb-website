import fs from 'node:fs';
import assert from 'node:assert/strict';
const src=fs.readFileSync('src/bucsweb-owner.mjs','utf8').replace(/^import .*$/gm,'').replaceAll('export default','const worker=').replaceAll('export class','class');
const {worker,articlePreview}=new Function('seed','WorkerEntrypoint',src+';return {worker,articlePreview}')(JSON.parse(fs.readFileSync('src/bucsweb-content.json')),class{});
const origin='https://tonkawabucsweb.com';
const photo=c=>'/api/bucsweb/photo/'+c.repeat(32);
const story={id:'wrestling-dual',sport:'wrestling',title:'Dual',coverPhoto:photo('a'),coverPortrait:photo('b'),coverSource:photo('c'),coverFrames:'[]',gallery:[origin+'/api/bucsweb/gallery/'+crypto.randomUUID()]};
const html=fs.readFileSync('public/index.html','utf8');
async function preview(article,expected){
 const env={EDITOR:{getByName:()=>({fetch:()=>Response.json(articlePreview(article))})},ASSETS:{fetch:()=>new Response(html,{headers:{'Content-Type':'image/jpeg'}})}};
 const response=await worker.fetch(new Request(origin+'/story/'+article.id),env);
 assert.equal(response.status,200);
 const head=(await response.text()).split('</head>')[0];
 assert.deepEqual([...head.matchAll(/property="og:image" content="([^"]+)"/g)].map(m=>m[1]),[origin+expected]);
 assert.ok(!head.includes('/api/bucsweb/gallery/'));
}
await preview(story,story.coverSource);
await preview({...story,coverSource:''},'/media/share-wrestling.jpg');
await preview({...story,coverSource:story.gallery[0]},'/media/share-wrestling.jpg');
await preview({...story,coverSource:'',coverPhoto:'',coverPortrait:'',coverFrames:''},'/media/share-wrestling.jpg');
await preview({...story,coverSource:'',coverPortrait:'',coverFrames:''},story.coverPhoto);
console.log('Verified original, missing, gallery exclusion, default and legacy Facebook covers');
