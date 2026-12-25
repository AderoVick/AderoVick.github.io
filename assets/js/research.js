const $=selector=>document.querySelector(selector);
const search=$('#filterPubs');
const filters=[...document.querySelectorAll('[data-filter]')];
const results=$('#publications');
const sort=$('#sortResults');
const reset=$('#clearAll');
const norm=text=>text.toLocaleLowerCase('en').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[-–—]/g,' ');
const works=[...results.querySelectorAll('.pub')].map(item=>({
  node:item,
  year:item.dataset.year,
  kind:item.dataset.kind.split(' '),
  title:item.querySelector('h3').textContent.trim(),
  text:norm(Array.from(item.querySelectorAll('.pub-art span,.pub-kind,h3,.pub-meta,.pub-extra p,.refs a,pre')).map(node=>node.textContent).join(' '))
}));
const params=new URLSearchParams(location.search);
let active=filters.find(f=>f.dataset.filter===params.get('type'))?.dataset.filter || 'all';
search.value=params.get('q')||'';
if(['title','old'].includes(params.get('sort'))) sort.value=params.get('sort');
function render(update=false){
  const query=norm(search.value.trim()).split(/\s+/).filter(Boolean);
  let total=0;
  const sorted=works.slice().sort((a,b)=>{
    if(sort.value==='title')return a.title.localeCompare(b.title);
    if(!a.year||!b.year)return Number(!!b.year)-Number(!!a.year);
    return sort.value==='date'?b.year.localeCompare(a.year):a.year.localeCompare(b.year);
  });
  for(const {node,kind,text} of sorted){
    node.hidden=!(active==='all'||kind.includes(active))||!query.every(word=>text.includes(word));
    if(!node.hidden) total++;
    results.append(node);
  }
  filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===active)));
  reset.hidden=active==='all'&&!search.value;
  $('#noMatch').hidden=!!total;
  $('#resultCount').textContent=total===1?'1 publication':total+' publications';
  if(update){
    const url=new URL(location.href);
    for(const [k,v] of Object.entries({q:search.value.trim(),type:active==='all'?'':active,sort:sort.value==='date'?'':sort.value})){
      if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);
    }
    url.hash='';
    history.replaceState(null,'',url);
  }
}
function unfilter(){
  search.value='';active='all';render(true);search.focus({preventScroll:true});
}
search.addEventListener('input',()=>render(true));
filters.forEach(b=>b.addEventListener('click',()=>{active=b.dataset.filter;render(true)}));
sort.addEventListener('change',()=>render(true));
reset.addEventListener('click',unfilter);
function focusSearch(){
  search.focus({preventScroll:true});
  $('#find').scrollIntoView({block:'start'});
}
$('.mast a[href="#find"]').addEventListener('click',e=>{e.preventDefault();focusSearch()});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$('dialog[open]')){
    e.preventDefault();focusSearch();
  }
});
for(const el of document.querySelectorAll('.pub-extra details')){
  el.addEventListener('toggle',()=>{
    if(!el.open)return;
    for(const other of el.parentElement.querySelectorAll('details')) if(other!==el)other.open=false;
  });
}
document.querySelectorAll('.copy-cite').forEach(button=>{
  button.addEventListener('click',async ()=>{
    const pre=button.nextElementSibling;
    try{
      await navigator.clipboard.writeText(pre.textContent);
      button.textContent='Copied ✓';
    } catch {
      const r=document.createRange();r.selectNodeContents(pre);
      const selection=getSelection();selection.removeAllRanges();selection.addRange(r);
      button.textContent='Citation selected. Use Copy';
    }
    setTimeout(()=>{button.textContent='Copy BibTeX'},2600);
  });
});
$('#find').hidden=false;
$('.result-line').hidden=false;
render();
function goToAnchor(){
  const element=document.getElementById(location.hash.slice(1));
  if(!element)return;
  if(element.closest('.pub')?.hidden){active='all';search.value='';render()}
  element.scrollIntoView({block:'start',behavior:'instant'});
}
goToAnchor();
window.addEventListener('hashchange',goToAnchor);
