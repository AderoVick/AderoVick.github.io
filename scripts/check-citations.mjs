// Check the citations readers see, the export and both pages' structured data together.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const library = read('research/index.html');
const portfolio = read('portfolio/index.html');
const homepage = read('index.html');
const results = JSON.parse(read('data/research/index.json'));
const bib = [...library.matchAll(/<pre><code>(@[^<]+)<\/code><\/pre>/g)]
  .map(m => m[1].replaceAll('&amp;', '&').trim());
assert.ok(bib.length, 'No copyable citations found');
assert.equal(bib.join('\n\n'), read('research/publications.bib').trim(), 'Update the combined BibTeX export');
assert.ok(bib.includes(read('research/primary-education.bib').trim()), 'Update the journal citation');
const keys = bib.map(entry => entry.split(',')[0].split('{')[1]);
assert.equal(new Set(keys).size, keys.length, 'Duplicate citation key');

function records(page) {
  const papers = [];
  for (const [, json] of page.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)) {
    JSON.parse(json, (_, value) => {
      if (value?.['@type'] === 'ScholarlyArticle') papers.push(value);
      return value;
    });
  }
  return papers;
}

const seen = new Set();
const profiles = records(portfolio);
const entries = records(library);
assert.ok(entries.length && entries.length === profiles.length, 'Portfolio and library paper counts differ');
for (const article of entries) {
  const peer = profiles.find(p => p.headline === article.headline);
  assert.ok(peer, 'Missing from portfolio: ' + article.headline);
  // An expanded manuscript may refer to an earlier publication with its own DOI.
  const source = a => a.identifier ? a : [a.isBasedOn].flat().find(v => v?.identifier);
  const original = source(article);
  const doi = original?.identifier?.value;
  assert.ok(doi && !seen.has(doi), 'Missing or duplicate DOI for ' + article.headline);
  seen.add(doi);
  assert.equal(source(peer)?.identifier?.value, doi, article.headline);
  assert.equal(source(peer)?.sameAs, original.sameAs, doi);
  assert.equal(!!article.identifier, !!peer.identifier, 'Inconsistent edition for ' + doi);
  const matches = bib.filter(entry => entry.match(/\bdoi\s*=\s*\{([^}]+)\}/i)?.[1] === doi);
  assert.equal(matches.length, 1, 'Expected one BibTeX entry for ' + doi);
  const title = matches[0].match(/\btitle\s*=\s*\{([\s\S]*?)\},\s*\w+\s*=/i)?.[1];
  assert.equal(title?.replace(/[{}]/g, '').replace(/\s+/g, ' '), article.headline, doi);
  for (const page of [library, portfolio, homepage]) {
    assert.ok(page.includes('href="https://doi.org/' + doi + '"'), 'Missing DOI link for ' + doi);
    assert.ok(page.includes('href="' + original.sameAs + '"'), 'Missing archive link for ' + doi);
  }
}
for (const [key, row] of Object.entries(results)) {
  const source = row.originalPreprint ?? row;
  const start = library.indexOf('id="' + key + '"');
  const section = library.slice(start, library.indexOf('</article>', start));
  assert.ok(start >= 0 && seen.has(source.doi) && section.includes(source.doi) &&
    section.includes(source.zenodo), 'Results point to a different publication for ' + key);
}
console.log(`Verified ${seen.size} paper DOIs and ${keys.length} BibTeX entries.`);
