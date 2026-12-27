// Validate static discovery, indexability and the routes from study to client brief.
import { readFileSync, existsSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path,root),'utf8');
const site = 'https://aderovick.github.io/';
const map = new Set(read('sitemap.txt').trim().split(/\r?\n/));
const services = read('services/index.html');
const research = read('research/index.html');
const titles = new Set(), descriptions = new Set();
const specialisms = ['statistical-consulting','survey-data-audit','research-data-analysis',
  'survey-sampling','monitoring-evaluation','ai-evaluation','fraud-analytics'];
const guides = ['guides/survey-data-quality-checklist','guides/ai-evaluation-plan'];
assert(map.has(site+'survey-data-check/'),'Free checker missing from sitemap');
assert.equal((read('robots.txt').match(/^Sitemap: /gm)||[]).length,1);
for (const slug of [...specialisms,...guides]) {
  const html=read(slug+'/index.html');
  const path=site+slug+'/';
  assert(map.has(path),path);
  assert.equal((html.match(/<h1\b/g)||[]).length,1,path);
  assert.equal((html.match(/rel="canonical"/g)||[]).length,1,path);
  assert(html.includes('rel="canonical" href="'+path+'"'),path);
  assert(research.includes('href="../'+slug+'/"'), 'No research link to '+slug);
  const title=html.match(/<title>(.*?)<\/title>/)?.[1];
  const description=html.match(/name="description" content="([^"]+)"/)?.[1];
  assert(title && !titles.has(title),path);
  assert(description && /[.!?]$/.test(description) && !descriptions.has(description),path);
  titles.add(title);
  descriptions.add(description);
  const data=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
  assert(data.length,path);
  if (specialisms.includes(slug)) {
    assert(services.includes('href="../'+slug+'/"'),slug);
    assert(html.includes('data-scenario="'+slug+'"') && read('assets/js/scenarios.js').includes("'"+slug+"':"),slug);
    const info=data[0]['@graph'].find(x=>x['@type']==='Service');
    assert(info.url===path && info.areaServed==='Worldwide',slug);
    assert(html.includes('href="../contact/?service='+encodeURIComponent(info.serviceType)+'"'),slug);
    const pack=JSON.parse(read('data/services.json')).find(x=>x.name===info.serviceType);
    if(pack) assert(info.offers.priceSpecification.minPrice===pack.baseUsd && html.includes('US$'+pack.baseUsd),slug);
  }
  for (const [,link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target=new URL(link,path);
    if (target.origin!==new URL(site).origin) continue;
    const file = target.pathname.slice(1);
    assert(map.has(site+file) || existsSync(new URL(file,root)),slug+' missing '+link);
    if (link.startsWith('#')) assert(html.includes('id="'+link.slice(1)+'"'),slug+' missing '+link);
  }
}
console.log('Checked seven service pages, two field guides, the checker and research links.');
