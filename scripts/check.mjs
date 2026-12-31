import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import './sitemaps.mjs';
import './check-consulting.mjs';
import './check-studio.mjs';
import './check-citations.mjs';

const root = path.resolve(import.meta.dirname, '..');
const required = ['index.html','order.html','checkout.html','portal.html','admin.html','assets/css/styles.css','data/projects.json','data/services.json','supabase/schema.sql'];
for (const file of required) {
  if (!fs.existsSync(path.join(root,file))) throw new Error(`Missing required file: ${file}`);
}
for (const file of ['data/projects.json','data/services.json','data/posts.json','data/project-overrides.json','site.webmanifest','package.json']) {
  JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
}
const jsFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    const full = path.join(dir,entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'vendor') walk(full);
    }
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) jsFiles.push(full);
  }
}
walk(path.join(root,'assets','js'));
walk(path.join(root,'functions'));
walk(path.join(root,'scripts'));
walk(path.join(root,'guides'));
walk(path.join(root,'workers'));
walk(path.join(root,'resume-builder'));
for (const file of jsFiles) execFileSync(process.execPath,['--check',file],{stdio:'pipe'});
const home = fs.readFileSync(path.join(root,'index.html'),'utf8');
// The project directory lives on apps/; the home page shows the count and the in-site apps.
const directory = fs.readFileSync(path.join(root,'apps','index.html'),'utf8');
const apps = JSON.parse(home.match(/<script id="hubApps" type="application\/json">([\s\S]*?)<\/script>/)?.[1] || '[]');
const projects = [...apps, ...JSON.parse(fs.readFileSync(path.join(root,'data/projects.json'),'utf8'))];
const counts = [home, directory].map(page => Number(page.match(/data-project-count>(\d+)/)?.[1]));
if (counts.some(count => count !== projects.length)
    || (directory.match(/<article class="project-card">/g) || []).length !== projects.length) {
  throw new Error('Project count or static catalogue is stale. Run python scripts/prerender.py.');
}
// A project can gain a paper without changing the size of the catalogue.
for (const project of projects.filter(item => item.paperUrl)) {
  if (!directory.includes('href="' + project.paperUrl + '"')) {
    throw new Error('Missing paper link for ' + project.title + '. Run python scripts/prerender.py.');
  }
}
for (const app of apps) {
  if (!fs.existsSync(path.join(root,app.appUrl,'index.html')) || !home.includes(`href="${app.appUrl}"`)
      || !directory.includes(`href="../${app.appUrl}"`)) {
    throw new Error(`Missing in-site app or homepage link for ${app.appUrl}`);
  }
}
if (!projects.some(project => project.appUrl && project.websiteUrl && project.repoUrl)) throw new Error('At least one project must demonstrate website, app and source links.');
console.log(`Checks passed: ${required.length} required files, ${jsFiles.length} JavaScript modules, ${projects.length} projects.`);
