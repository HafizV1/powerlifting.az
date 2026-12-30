import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {ROOT} from '../scripts/local-server.mjs';
import {KINDS} from '../src/validation.mjs';
import {renderV1} from '../src/render-v1.mjs';
async function fixtures(){
 const base={};for(const n of ['xeberler.html','yarislar.html','rekordlar.html','neticeler.html','rekord-qaydalari.html','cempionat-2026-haqqinda.html','kubok-2025-haqqinda.html','kubok-2026-haqqinda.html'])base[n]=await readFile(path.join(ROOT,n),'utf8');
 const collections={};for(const k of KINDS)collections[k]=JSON.parse(await readFile(path.join(ROOT,'content/v2',k+'.json'),'utf8'));return {base,collections};
}
test('review renderer escapes content and script injection; never outputs athlete/homepage files',async()=>{
 const {base,collections}=await fixtures();collections.news[0].status='published';collections.news[0].title='<script>alert(1)</script>';collections.records[0].athlete='</script><script>alert(2)</script>';
 const output=renderV1(base,collections);assert.ok(output['xeberler.html'].includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert.ok(!output['rekordlar.html'].includes('</script><script>alert(2)'));assert.ok(output['rekordlar.html'].includes('\\u003c/script>'));
 assert.ok(!Object.hasOwn(output,'index.html'));assert.ok(!Object.hasOwn(output,'idmancilar.html'));assert.ok(!Object.hasOwn(output,'idmanchilar.html'));
 for(const filename of ['xeberler.html','yarislar.html','rekordlar.html','neticeler.html']){
  const styles=s=>s.match(/<style[^>]*>[\s\S]*?<\/style>/g);assert.deepEqual(styles(output[filename]),styles(base[filename]));
  assert.ok(output[filename].includes('assets/css/mobile.css'));
 }
});
test('publish/unpublish controls rendered content; protocol grouping preserves original result database',async()=>{
 const {base,collections}=await fixtures();collections.news[0].status='draft';
 collections.protocols=[{id:'test-only',title:'Sınaq protokolu',competitionId:collections.competitions[0].id,sport:'Benç-press',status:'published',file:{path:'assets/uploads/protocols/test/file.pdf'}}];
 const output=renderV1(base,collections);assert.ok(!output['xeberler.html'].includes(collections.news[0].title));assert.ok(output['neticeler.html'].includes('Benç-press — protokollar'));
 const extract=s=>s.match(/const DATA=\[[\s\S]*?\];/)[0];assert.equal(extract(output['neticeler.html']),extract(base['neticeler.html']));
});
test('news registration CTA accepts a secure Tally form and renders a labelled link',async()=>{
 const {base,collections}=await fixtures();const news={id:'news-championship-2027',title:'Pauerliftinq və Benç-press üzrə 2027-ci ilin Azərbaycan Çempionatı',body:'Yarış elanı.',registrationUrl:'https://tally.so/r/zxageM',image:'assets/uploads/news/news-championship-2027/poster.webp',status:'published'};
 collections.news.push(news);const html=renderV1(base,collections)['xeberler.html'];
 assert.ok(html.includes('<a class="fed-btn" href="https://tally.so/r/zxageM" target="_blank" rel="noopener noreferrer">Qeydiyyatdan keç</a>'));
 assert.ok(html.includes(`src="${news.image}"`));
});
