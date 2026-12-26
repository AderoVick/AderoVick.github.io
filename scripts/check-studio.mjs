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
const studio = home.match(/href="(assets\/css\/studio\.css\?v=[\w.-]+)"/)?.[1];
assert(studio && cache.includes("'"+studio+"'"), 'Version the studio stylesheet and cache its exact URL');
for (const source of [home,research]) {
  assert(source.includes(studio+'"'), 'Homepage and research must load the same studio revision');
  const logos = source.match(/<svg class="ef-logo"[^>]+>/g) || [];
  assert.equal(logos.length,source===home?2:1,'Missing Evenfield wordmark');
  for (const logo of logos) {
    assert(/style="[^"]*width:auto/.test(logo) && /style="[^"]*height:[\d.]+em/.test(logo), 'Wordmark must override cached icon sizes');
  }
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
// New projects start with an email brief (no sign-in); the workspace stays for existing clients.
const workspace=read('assets/js/config.js').match(/clientWorkspace:\s*"(https:\/\/[^"]+\/)"/)?.[1];
assert(workspace && new URL(workspace).origin+'/' === workspace,'Expected an HTTPS workspace origin');
const consultation=workspace+'?new=1';
// Each menu item opens its own page. Start a project opens contact/, which holds the brief.
const servicesPage=read('services/index.html');
const appsPage=read('apps/index.html');
const contactPage=read('contact/index.html');
for(const [source,base,current] of [[home,'',''],[research,'../','research/'],[servicesPage,'../','services/'],[appsPage,'../','apps/']]){
  const mast=source.split('<header class="mast">')[1].split('</header>')[0];
  assert(mast.includes('href="'+workspace+'">Client workspace</a>'),'Missing workspace navigation');
  for(const page of ['services/','apps/','research/','portfolio/']) {
    assert(mast.includes(page===current?'href="./" aria-current="page"':'href="'+base+page+'"'),'Missing menu page '+page);
  }
  assert(!/href="(?:\.\.\/)?#(?:services|apps|contact)"/.test(mast),'Menu items must open pages, not home page sections');
  assert(mast.includes('href="'+base+'contact/" class="btn solid">Start a project'),'Start a project must open the contact page');
  assert(!mast.includes(consultation),'Start a project must not require a sign-in');
  assert(source.includes('<dialog id="briefDialog"') && source.includes('assets/js/brief.js'),'Missing brief dialog');
}
assert(contactPage.includes('<div id="briefInline"') && contactPage.includes('assets/js/brief.js'),'Missing the brief on the contact page');
assert(home.includes('class="btn solid" data-brief>Send a project brief'),'Missing brief in the contact section');
const services=JSON.parse(read('data/services.json'));
assert.equal(services.length,3,'Expected three service packages');
for(const service of services){
  assert(servicesPage.includes('data-service="'+service.name+'"') && servicesPage.includes('data-brief="'+service.name+'"'),'Missing package '+service.name);
  assert(home.includes('href="services/#'+service.id+'"'),'Missing home summary for '+service.name);
  assert(Number.isFinite(service.baseUsd) && Number.isInteger(service.deliveryDays),'Missing price or delivery time for '+service.name);
}
for(const [page,destination] of [['portal.html',workspace],['order.html',consultation]]){
  const redirect=read(page);
  assert(redirect.includes('content="0;url='+destination+'"') && redirect.includes('href="'+destination+'"'),'Invalid workspace redirect on '+page);
  assert(redirect.includes('content="no-referrer"') && redirect.includes('content="noindex"') && !redirect.includes('<script'),'Invalid legacy page policy');
}
console.log('Verified the project brief, client workspace links, both redirects and '+services.length+' service packages.');
