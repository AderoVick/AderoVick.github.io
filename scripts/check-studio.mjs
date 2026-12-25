// Offline integrity checks for the publication library and home experiments.
import {readFileSync,existsSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const path = name => new URL('../'+name,import.meta.url);
const read = name => readFileSync(path(name),'utf8');
const home=read('index.html');
const research=read('research/index.html');
const data=JSON.parse(read('data/research/index.json'));
const sw=read('service-worker.js');
const cache=sw.match(/const ASSETS = \[(.*?)\];/s)[1];
for(const match of cache.matchAll(/'([^']+)'/g)) {
  const file=match[1].endsWith('/')?match[1]+'index.html':match[1];
  assert(existsSync(path(file)), 'Missing cached resource '+file);
}
for (const source of [home,research]) {
  const ids=Array.from(source.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size,'Duplicate HTML id');
  for (const tag of source.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(tag[1]);
  for (const asset of source.matchAll(/(?:src|href)="(?:\.\.\/)?(assets\/[^"]+)"/g)) {
    assert(existsSync(path(asset[1])), 'Missing asset '+asset[1]);
  }
  for (const demo of ['mules','insurance','privacy']) {
    assert(source.includes('data-experiment="'+demo+'"'), 'Missing experiment '+demo);
  }
}
for (const [id, details] of Object.entries(data)) {
  const block=research.split('aria-labelledby="'+id+'"')[1]?.split('</article>')[0];
  assert(block && block.includes('data/research/'+details.file+'" download'), 'Missing download for '+id);
  assert(block.includes(details.source)&&block.includes(details.reproduce), 'Missing source or reproduction path for '+id);
  const csv=read('data/research/'+details.file).trim().split(/\r?\n/);
  const columns=csv[0].split(',').length;
  assert(csv.length>1 && columns>2 && csv.every(row=>row.split(',').length===columns),'Irregular study data in '+id);
  assert(cache.includes('data/research/'+details.file),'Missing cached CSV '+id);
}
console.log('Verified both pages, three experiments and '+Object.keys(data).length+' research downloads.');
// Keep the static site, search actions and former demo URLs on the same host.
const workspace=read('assets/js/config.js').match(/clientWorkspace:\s*"(https:\/\/[^"]+\/)"/)?.[1];
assert(workspace && new URL(workspace).origin+'/' === workspace,'Expected an HTTPS workspace origin');
const consultation=workspace+'?new=1';
for(const source of [home,research]){
  const mast=source.split('<header class="mast">')[1].split('</header>')[0];
  assert(mast.includes('href="'+workspace+'">Client workspace</a>'),'Missing workspace navigation');
  assert(mast.includes('href="'+consultation+'" class="btn solid">Start a project'),'Missing consultation action');
  assert(!mast.includes('data-brief'),'Primary action must not open the email-only dialog');
}
assert(home.includes('data-brief>Draft a brief'),'Missing email option');
const services=JSON.parse(read('data/services.json'));
for(const service of services){
  const link=consultation+'&amp;service='+encodeURIComponent(service.name);
  assert(home.includes('href="'+link+'"'),'Missing consultation link for '+service.name);
}
for(const [page,destination] of [['portal.html',workspace],['order.html',consultation]]){
  const redirect=read(page);
  assert(redirect.includes('content="0;url='+destination+'"') && redirect.includes('href="'+destination+'"'),'Invalid workspace redirect on '+page);
  assert(redirect.includes('content="no-referrer"') && redirect.includes('content="noindex"') && !redirect.includes('<script'),'Invalid legacy page policy');
}
console.log('Verified client workspace links, both redirects and '+services.length+' service requests.');
