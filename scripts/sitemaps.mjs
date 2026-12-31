// Run npm run sitemap to regenerate both formats. npm run check detects drift.
import { readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = 'https://aderovick.github.io/';
const read = file => readFileSync(resolve(root, file), 'utf8').replaceAll('\r\n', '\n');
const write = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  && process.argv.includes('--write');

// Only public content belongs here. Keep demo flows, errors and admin out.
const pages = [
  '', 'services/', 'apps/', 'contact/', 'portfolio/', 'research/', 'research-consulting/', 'guides/survey-response-rates/',
  'statistical-consulting/',
  'survey-data-audit/',
  'research-data-analysis/',
  'ai-evaluation/',
  'monitoring-evaluation/',
  'survey-sampling/',
  'fraud-analytics/',
  'guides/survey-data-quality-checklist/',
  'guides/ai-evaluation-plan/',
  'privacy.html', 'terms.html', 'security.html', 'liftscope/', 'resume-builder/'
];
// Public study URLs, including the local mirror of the AI scheduling study.
const projects = [
  'bitcoin-nasdaq-spillover/', 'bitcoin-nasdaq-spillover/manuscript.pdf',
  'survey-data-check/', 'survey-data-check/paper.html', 'survey-data-check/paper.pdf',
  'survey-data-check/brief.html', 'audit-retention-lab/',
  'audit-reserve-paper/', 'audit-reserve-paper/paper.html', 'audit-reserve-paper/paper.pdf',
  'stem-arma-lab/', 'stem-arma-lab/paper.html', 'stem-arma-lab/paper.pdf',
  'stem-arma-lab/brief.html', 'city-insights-platform/',
  'urban-analytics-suite/', 'urban-analytics-suite/paper.html',
  'urban-analytics-suite/paper.pdf', 'urban-analytics-suite/brief.html',
  'victor-analytics-portfolio/', 'victor-analytics-portfolio/powerbi/',
  'victor-analytics-portfolio/paper.html', 'victor-analytics-portfolio/paper.pdf',
  'victor-analytics-portfolio/brief.html',
  'panel-linkage-uncertainty/', 'panel-linkage-uncertainty/paper.html',
  'panel-linkage-uncertainty/paper.pdf',
  'reasoning-reliability/', 'reasoning-reliability/paper.html', 'reasoning-reliability/paper.pdf',
  'reasoning-reliability/brief.html',
  'mule-network-detection/', 'mule-network-detection/paper.html', 'mule-network-detection/paper.pdf',
  'mule-network-detection/brief.html',
  'index-insurance-basis-risk/', 'index-insurance-basis-risk/paper.html',
  'index-insurance-basis-risk/paper.pdf', 'index-insurance-basis-risk/brief.html',
  'synthetic-microdata-privacy/', 'synthetic-microdata-privacy/paper.html',
  'synthetic-microdata-privacy/paper.pdf', 'synthetic-microdata-privacy/brief.html',
  'small-area-nowcasting/', 'small-area-nowcasting/paper.html',
  'small-area-nowcasting/paper.pdf', 'small-area-nowcasting/brief.html',
  'ai-datacenter-energy/', 'ai-datacenter-energy/paper.html',
  'ai-datacenter-energy/paper.pdf', 'ai-datacenter-energy/brief.html',
  'target-trial-emulation/', 'target-trial-emulation/paper.html',
  'target-trial-emulation/paper.pdf', 'target-trial-emulation/brief.html',
  'beyond-accuracy/', 'beyond-accuracy/paper.html',
  'beyond-accuracy/paper.pdf', 'beyond-accuracy/brief.html'
];
const home = read('index.html');
const urls = [...pages, ...projects].map(route => base + route);
assert.equal(new Set(urls).size, urls.length, 'Duplicate sitemap entry');
for (const route of pages) {
  const file = route === '' || route.endsWith('/') ? route + 'index.html' : route;
  const html = read(file);
  assert.ok(html.includes('rel="canonical" href="' + base + route + '"'), 'Missing canonical for ' + file);
  assert.doesNotMatch(html, /<meta\b[^>]*\bnoindex\b/i, file + ' is marked noindex');
}
for (const route of projects) {
  assert.ok(home.includes('href="' + route + '"'), 'Missing homepage link for ' + route);
  if (route.startsWith('ai-datacenter-energy/')) {
    if (route.endsWith('.pdf')) {
      assert.equal(readFileSync(resolve(root, route)).subarray(0,5).toString(), '%PDF-', 'Invalid study PDF');
    } else {
      const html = read(route.endsWith('/') ? route + 'index.html' : route);
      assert.ok(html.includes('rel="canonical" href="' + base + route + '"'), 'Missing canonical for ' + route);
      assert.doesNotMatch(html, /<meta\b[^>]*\bnoindex\b/i, route + ' is marked noindex');
    }
  }
}
const xmlFor = entries => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map(url => '  <url><loc>' + url.replaceAll('&', '&amp;') + '</loc></url>'),
  '</urlset>', ''
].join('\n');
// This subset lets Search Console report consulting discovery separately from papers and PDFs.
const consulting = [...pages.filter(page => !['apps/', 'portfolio/', 'research/', 'privacy.html',
  'terms.html', 'security.html', 'liftscope/', 'resume-builder/'].includes(page)), 'survey-data-check/']
  .map(route => base + route);
assert.ok(consulting.every(url=>urls.includes(url)), 'Only canonical public pages belong in the consulting sitemap');
const robots = read('robots.txt').split('\n');
for (const [file, content] of [['sitemap.xml', xmlFor(urls)], ['consulting-sitemap.xml', xmlFor(consulting)], ['sitemap.txt', urls.join('\n') + '\n']]) {
  if (file === 'sitemap.xml') assert.ok(robots.includes('Sitemap: ' + base + file), 'Missing robots.txt entry for ' + file);
  if (write) writeFileSync(resolve(root, file), content, 'utf8');
  else assert.equal(read(file), content, file + ' is stale. Run npm run sitemap.');
}
console.log('Checked XML and text sitemaps for ' + urls.length + ' public pages.');
