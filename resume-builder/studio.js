import {readLink,downloadResume} from './links.js';
import {icon} from './icons.js';
import {validPortrait,rows,empty,example,normalise,escapeHTML as h,filled,hasContent,render} from './document.js';
import {setupCoach} from './coach.js';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const by=id=>document.getElementById(id);
const names={name:'Full name',title:'Professional title',email:'Email address',phone:'Phone',location:'City and country',website:'Website or profile URL',summary:'Professional summary',skills:'Skills'};
const hints={name:'Your name',title:'e.g. Research analyst',email:'name@example.com',phone:'Your phone number',location:'Nairobi, Kenya',website:'linkedin.com/in/…',summary:'Describe your focus, strengths and one result you are proud of.',skills:'e.g. SQL, survey design, Power BI',start:'Jan 2022',end:'Dec 2024 or Present',description:'Add details here, one point per line.',heading:'e.g. Projects or Certifications'};
const sections={personal:['Personal details','person'],summary:['Professional summary','file'],experience:['Experience','job'],education:['Education','school'],skills:['Skills','list'],extra:['Additional sections','plus']};
const templates={
  portrait:['Portrait','Sidebar and optional photo'],
  executive:['Executive','Double rule and serif headings'],
  scholar:['Scholar','Education and research first'],
  graduate:['Graduate','Education, then skills'],
  technical:['Technical','Skills and monospace labels'],
  studio:['Studio','Bold colour banner'],
  compact:['Compact','More space for experience'],
  editorial:['Editorial','Serif headings and a fine rule'],modern:['Modern','Bold titles and a strong top line'],classic:['Classic','Centred headings in black and white']};
const tones={'Forest':'#13574b','Navy':'#174769','Terracotta':'#994124','Plum':'#663953','Charcoal':'#2e3539'};
const key='aderovick.resume.v1', initial=()=>({data:empty(),template:'editorial',accent:tones.Forest,photo:'',headline:true,font:'default',spacing:'default'});
let doc=initial(),saving=false,undo=[],redo=[],group='',zoom=1,timer,revision=0;
function restore(value){
  const base=initial();
  if(value?.data)base.data=normalise(value.data);
  if(Object.hasOwn(templates,value?.template))base.template=value.template;
  if(Object.values(tones).includes(value?.accent))base.accent=value.accent;
  if(validPortrait(value?.photo))base.photo=value.photo;
  base.headline=value?.headline!==false;
  if(['sans','serif','mono'].includes(value?.font))base.font=value.font;
  if(['tight','relaxed'].includes(value?.spacing))base.spacing=value.spacing;
  return base;
}
try{const draft=localStorage.getItem(key);if(draft){doc=restore(JSON.parse(draft));saving=true}}catch{}
for(const el of all('[data-icon]'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
by('storage').setAttribute('aria-label','Save options');
function note(text){clearTimeout(timer);by('notice').textContent=text;by('notice').hidden=false;timer=setTimeout(()=>by('notice').hidden=true,3600)}
function save(){
  if(saving)try{localStorage.setItem(key,JSON.stringify(doc))}catch{saving=false;note('Unable to save here. Download an editable copy.')}
  by('storage').innerHTML=icon('shield')+(saving?'Saved here':'Save options');
}
function checkpoint(path=''){
  if(!path||group!==path){undo.push(structuredClone(doc));if(undo.length>35)undo.shift()}
  group=path;redo=[];revision++;
}
function history(from,to){
  if(!from.length)return;
  to.push(doc);doc=from.pop();group='';revision++;fields();paint();coach.clear();
}
by('undo').onclick=()=>history(undo,redo);
by('redo').onclick=()=>history(redo,undo);
function openPanel(name){
  closePicker();
  const mobile=matchMedia('(max-width:850px)').matches;
  if(name==='preview'&&!mobile)name='details';
  by('workspace').classList.remove('full');
  by('workspace').classList.toggle('phone-preview',name==='preview');
  by('expand').setAttribute('aria-label','Enlarge preview');
  for(const b of all('[data-panel]')){
    b.setAttribute('aria-pressed',String(b.dataset.panel===name));
    if(b.dataset.panel!=='preview')by(b.dataset.panel).hidden=b.dataset.panel!==name;
  }
  if(name==='coach')coach.updateFocus();
  fit();
}
for(const b of all('[data-panel]'))b.onclick=()=>openPanel(b.dataset.panel);
matchMedia('(max-width:850px)').addEventListener('change',()=>openPanel($('.tabs [aria-pressed=true]').dataset.panel));
by('preview-design').onclick=()=>openPanel('design');
function fit(){
  const canvas=$('.canvas');if(!canvas.clientWidth)return;
  const padding=parseFloat(getComputedStyle(canvas).paddingLeft)*2;
  const scale=Math.min(1,(canvas.clientWidth-padding)/794)*zoom;
  const sheet=by('sheet');
  sheet.style.transform='scale('+scale+')';
  by('sheet-box').style.width=794*scale+'px';
  by('sheet-box').style.height=sheet.offsetHeight*scale+'px';
  by('fit').textContent=Math.round(scale*100)+'%';
  by('in').disabled=zoom>=2;by('out').disabled=zoom<=.6;
}
new ResizeObserver(fit).observe($('.canvas'));
new ResizeObserver(fit).observe(by('sheet'));
by('fit').onclick=()=>{zoom=1;fit()};
by('in').onclick=()=>{zoom=Math.min(2,zoom+.2);fit()};
by('out').onclick=()=>{zoom=Math.max(.6,zoom-.2);fit()};
by('expand').onclick=()=>{
  const full=by('workspace').classList.toggle('full');
  const label=full?'Exit enlarged preview':'Enlarge preview';
  by('expand').setAttribute('aria-label',label);by('expand').title=label;
  by('expand').innerHTML=icon(full?'x':'expand');fit();
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&by('workspace').classList.contains('full')&&!by('modal').open)by('expand').click()});
function thumbnail(id){
  return '<span aria-hidden="true" class="thumbnail"><span class="sheet '+id+'" inert>'+render(example,false,id)+'</span></span>';
}
by('templates').innerHTML=Object.entries(templates).map(([id,[title,desc]])=>'<button data-template="'+id+'">'+thumbnail(id)+'<span>'+title+'<small>'+desc+'</small></span>'+icon('check')+'</button>').join('');
by('colours').innerHTML=Object.entries(tones).map(([name,color])=>'<button data-colour="'+color+'" title="'+name+'" aria-label="'+name+'" style="--tone:'+color+'"></button>').join('');
for(const b of all('#templates [data-template]'))b.onclick=()=>{checkpoint();doc.template=b.dataset.template;paint()};
for(const b of all('[data-colour]'))b.onclick=()=>{checkpoint();doc.accent=b.dataset.colour;paint()};
const stylePicks={
  font:{default:'Template font',sans:'Arial',serif:'Georgia',mono:'Consolas'},
  spacing:{default:'Template spacing',tight:'Tight',relaxed:'Relaxed'}
};
let activePicker='';
function closePicker(){
  activePicker='';by('picker').hidden=true;by('picker').replaceChildren();
  for(const b of all('[data-pick]'))b.setAttribute('aria-expanded','false');
}
function updatePicker(){
  for(const b of all('[data-choice]')){
    const value=activePicker==='layouts'?doc.template:doc[activePicker];
    b.setAttribute('aria-pressed',String(b.dataset.choice===value));
  }
  by('picker').style.setProperty('--accent',doc.accent);
}
function showPicker(which){
  if(which===activePicker){closePicker();return}
  activePicker=which;
  for(const b of all('[data-pick]'))b.setAttribute('aria-expanded',String(b.dataset.pick===which));
  let options='';
  if(which==='layouts'){
    options=Object.entries(templates).map(([id,[name]])=>'<button data-choice="'+id+'">'+thumbnail(id)+name+'</button>').join('');
  }else if(which==='accent'){
    options=doc.template==='classic'?'<p>Classic is black and white. Select another template to add colour.</p>':Object.entries(tones).map(([name,color])=>'<button data-choice="'+color+'"><i style="background:'+color+'"></i>'+name+'</button>').join('');
  }else{
    options=Object.entries(stylePicks[which]).map(([id,name])=>'<button class="face-'+id+'" data-choice="'+id+'">'+name+'</button>').join('');
  }
  by('picker').innerHTML='<div class="picker-head"><strong>'+({layouts:'Templates',font:'Typeface',spacing:'Line spacing',accent:'Accent colour'})[which]+'</strong><button class="icon" id="hide-picker" aria-label="Close style options">'+icon('x')+'</button></div><div class="trays '+which+'">'+options+'</div>';
  by('picker').hidden=false;by('hide-picker').onclick=closePicker;
  for(const b of all('[data-choice]'))b.onclick=()=>{
    checkpoint();doc[which==='layouts'?'template':which]=b.dataset.choice;paint();
    b.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  updatePicker();
  const active=$('#picker [aria-pressed=true]');if(active)active.scrollIntoView({block:'nearest',inline:'center'});
}
for(const b of all('[data-pick]'))b.onclick=()=>showPicker(b.dataset.pick);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activePicker)closePicker()});
document.addEventListener('pointerdown',e=>{if(activePicker&&!e.target.closest('.dock'))closePicker()});
function shown(data=doc.data){return {...data,title:doc.headline?data.title:'',photo:doc.template==='portrait'?doc.photo:''}}
function paint(){
  const demo=!hasContent(doc.data);
  by('example-label').hidden=!demo||!!doc.photo;
  for(const el of [by('sheet'),by('print-copy')]){
    el.className='sheet '+doc.template+' face-'+doc.font+' spaced-'+doc.spacing;
    el.style.setProperty('--accent',doc.accent);
    el.innerHTML=demo&&el===by('print-copy')?'':render(shown(demo&&!doc.photo?example:doc.data),false,doc.template);
  }
  by('preview-design').innerHTML=icon('layout')+templates[doc.template][0];
  for(const b of all('[data-template]')){
    const on=b.dataset.template===doc.template;
    b.setAttribute('aria-pressed',String(on));b.querySelector(':scope > svg').style.visibility=on?'visible':'hidden';
  }
  for(const b of all('[data-colour]')){
    b.setAttribute('aria-pressed',String(b.dataset.colour===doc.accent));b.disabled=doc.template==='classic';
  }
  by('undo').disabled=!undo.length;
  $('.dock-controls i').style.background=doc.template==='classic'?'#222':doc.accent;
  if(!by('picker').hidden)updatePicker();by('redo').disabled=!redo.length;
  save();fit();
}
const get=path=>path.split('.').reduce((v,k)=>v?.[k],doc.data);
function set(path,value){const ks=path.split('.'),prop=ks.pop();ks.reduce((v,k)=>v[k],doc.data)[prop]=value}
function input(path,label){
  const k=path.split('.').at(-1),str=h(get(path)),multi=['summary','skills','description'].includes(k);
  const wide=multi||['heading','school','degree'].includes(k)||path.startsWith('experience.')&&k==='location';
  const attrs=' data-path="'+path+'" placeholder="'+h(hints[k]||'')+'" autocomplete="off"';
  return '<label class="'+(wide?'wide':k==='start'||k==='end'?'date':'')+'">'+label+(multi?'<textarea rows="'+(k==='skills'?3:5)+'"'+attrs+'>'+str+'</textarea>':'<input type="'+(k==='email'?'email':k==='phone'?'tel':'text')+'"'+attrs+' value="'+str+'">')+'</label>';
}
function control(act,i,label,symbol,disabled=false){
  return '<button class="icon" data-action="'+act+'" data-i="'+i+'" title="'+label+'" aria-label="'+label+'" '+(disabled?'disabled':'')+'>'+icon(symbol)+'</button>';
}
function assist(path,label){return '<button class="link" data-write="'+path+'">'+icon('stars')+label+'</button>'}
function section(k){
  if(k==='personal')return '<div class="identity wide"><div class="portrait-control"><label class="photo-slot" title="Select a portrait">'+(doc.photo?'<img src="'+doc.photo+'" alt="Selected portrait">':icon('person')+'<span>Add photo</span>')+'<input type="file" id="photo" accept="image/jpeg,image/png,image/webp" aria-label="Add or change portrait"></label>'+(doc.photo?'<button id="remove-photo" class="link">Remove</button>':'')+'</div><div>'+input('name',names.name)+input('title',names.title)+'</div></div><label class="headline wide"><input type="checkbox" id="headline" '+(doc.headline?'checked':'')+'>Show professional title as headline</label>'+Object.keys(names).slice(2,6).map(id=>input(id,names[id])).join('');
  if(k==='summary')return input('summary','About your work')+'<div class="actions-row">'+assist('summary','Write with AI')+'<span class="note" id="words"></span></div>';
  if(k==='skills')return input('skills','Separate skills with commas');
  const label={experience:'role',education:'qualification',extra:'section'}[k];
  const list=doc.data[k];
  return list.map((x,i)=>'<section class="entry"><div class="entry-head"><strong>'+sections[k][0].replace('Additional sections','Section')+' '+(i+1)+'</strong><div class="actions">'+
    control('up',i,'Move '+label+' up','up',i===0)+control('down',i,'Move '+label+' down','down',i===list.length-1)+control('remove',i,'Remove '+label,'trash')+
    '</div></div><div class="fields">'+Object.entries(rows[k]).map(([id,name])=>input(k+'.'+i+'.'+id,name)).join('')+(k==='experience'?'<div class="actions-row">'+assist('experience.'+i+'.description','Improve with AI')+'</div>':'')+'</div></section>').join('')+
    '<button class="outline add" data-action="add">'+icon('plus')+'Add '+label+'</button>';
}
function wordCount(){by('words').textContent=(doc.data.summary.match(/\S+/g)||[]).length+' words'}
function fields(active){
  const open=all('#fields details[open]').map(d=>d.dataset.key);
  if(!by('fields').children.length||active==='personal')open.push('personal');
  if(active)open.push(active);
  by('fields').innerHTML=Object.entries(sections).map(([k,[title,symbol]])=>'<details data-key="'+k+'" '+(open.includes(k)?'open':'')+'><summary>'+icon(symbol)+title+(rows[k]&&doc.data[k].length?'<span class="counter">'+doc.data[k].length+'</span>':'')+icon('down')+'</summary><div class="fields">'+section(k)+'</div></details>').join('');
  wordCount();
}
by('fields').addEventListener('change',async e=>{
  group='';
  if(e.target.id==='headline'){checkpoint();doc.headline=e.target.checked;paint();return}
  if(e.target.id!=='photo')return;
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){note('Choose a JPEG, PNG or WebP photo up to 8 MB.');return}
  const start=revision;
  try{
    const img=await createImageBitmap(file);
    if(start!==revision){img.close();return}
    const canvas=document.createElement('canvas');canvas.width=canvas.height=400;
    const ctx=canvas.getContext('2d'),side=Math.min(img.width,img.height);
    ctx.fillStyle='white';ctx.fillRect(0,0,400,400);
    ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,400,400);img.close();
    const photo=canvas.toDataURL('image/jpeg',.9);
    if(!validPortrait(photo))throw Error();
    checkpoint();doc.photo=photo;doc.template='portrait';fields('personal');paint();note('Portrait template selected. Other styles hide the photo.');
  }catch{note('Could not read this photo. Try a smaller JPEG.')}
});
by('fields').addEventListener('input',e=>{
  if(!e.target.dataset.path)return;
  const path=e.target.dataset.path;checkpoint(path);set(path,e.target.value);wordCount();paint();
});
by('fields').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='remove-photo'){checkpoint();doc.photo='';fields('personal');paint();return}
  if(b.dataset.write){
    openPanel('coach');coach.request(b.dataset.write);return;
  }
  const k=b.closest('details').dataset.key,list=doc.data[k],i=Number(b.dataset.i),action=b.dataset.action;
  checkpoint();
  if(action==='add')list.push(Object.fromEntries(Object.keys(rows[k]).map(field=>[field,''])));
  else if(action==='remove')list.splice(i,1);
  else {const j=i+(action==='up'?-1:1);[list[i],list[j]]=[list[j],list[i]]}
  fields(k);paint();
  if(action==='add')$('[data-path^="'+k+'.'+(list.length-1)+'."]').focus();
  else {if(action==='remove')note('Entry removed. Use Undo to restore it.');$('details[data-key="'+k+'"] summary').focus({preventScroll:true})}
});
const modal=by('modal');
by('close').onclick=()=>modal.close();
function dialog(title,html){
  by('dlg-heading').textContent=title;by('modal-body').innerHTML=html;
  if(!modal.open)modal.showModal();modal.scrollTop=0;
  for(const el of all('#modal-body [data-dismiss]'))el.onclick=()=>modal.close();
}
const buttons=(label,id='proceed')=>'<div class="actions"><button class="plain" data-dismiss>Cancel</button><button class="primary" id="'+id+'">'+label+'</button></div>';
function replace(data,keepPhoto=false){
  checkpoint();if(!keepPhoto){doc.photo='';doc.headline=true}doc.data=normalise(data);fields('personal');coach.clear();openPanel('details');paint();by('details').scrollTop=0;
  modal.close();
}
function sample(){
  if(!hasContent(doc.data)&&!doc.photo){replace(example);return}
  dialog('Load the example?','<p>This replaces the current résumé and clears the assistant chat. Undo restores the résumé.</p>'+buttons('Use example'));
  by('proceed').onclick=()=>replace(example);
}
by('use-example').onclick=by('sample').onclick=sample;
by('reset').onclick=()=>{
  dialog('Start over?','<p>This clears this résumé, local draft, undo history and assistant chat. Download a copy first if you need it.</p>'+buttons('Clear résumé'));
  by('proceed').onclick=()=>{
    try{localStorage.removeItem(key)}catch{if(saving){note('Local storage is unavailable.');return}}
    saving=false;doc=initial();undo=[];redo=[];group='';revision++;coach.clear();fields('personal');openPanel('details');paint();by('details').scrollTop=0;modal.close();note('Résumé and chat cleared.');
  };
};

function download(blob,ext){
  const link=document.createElement('a'),url=URL.createObjectURL(blob);
  link.href=url;link.download=(doc.data.name.trim().replace(/[^\p{L}\p{N}-]+/gu,'-').slice(0,65)||'My')+'-Resume.'+ext;
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function jsonCopy(){download(new Blob([JSON.stringify({...doc.data,_design:{template:doc.template,accent:doc.accent,headline:doc.headline,photo:doc.photo,font:doc.font,spacing:doc.spacing}},null,2)],{type:'application/json'}),'json')}
by('storage').onclick=()=>{
  dialog('Save options','<p>By default, closing or refreshing this tab discards your work. A JSON backup includes any selected portrait, even if hidden by your template.</p><label class="radio-row"><input id="store" type="checkbox" '+(saving?'checked':'')+'>Remember my résumé in this browser</label><p class="note">Local storage is unencrypted and shared by this site. Leave it off on shared devices. Turning it off removes your saved draft. Chat is never saved.</p><div class="actions"><button class="outline" id="backup">Save JSON file</button><button class="primary" id="keep">Done</button></div>');
  by('backup').disabled=!hasContent(doc.data);by('backup').onclick=jsonCopy;
  by('keep').onclick=()=>{
    const remember=by('store').checked;
    try{if(!remember)localStorage.removeItem(key)}catch{if(saving){by('keep').textContent='Storage unavailable';return}}
    saving=remember;save();modal.close();
  };
};
by('export').onclick=()=>{
  if(!hasContent(doc.data)){dialog('Add your details first','<p>The sample shows how your résumé will look. Type your details, import a profile or load the example to start editing.</p><div class="actions"><button data-dismiss class="primary">Continue editing</button></div>');return}
  const opts=[['pdf','PDF','Choose Save as PDF in the print window. Turn off headers and footers.'],['word','Word document','Editable .docx for job applications'],['text','Plain text','For copying into online forms'],['json','Editable backup','JSON includes your details and any selected photo.']];
  dialog('Download résumé',(!doc.data.name.trim()||!doc.data.email.trim()&&!doc.data.phone.trim()?'<p class="warning">Your name or contact details are missing. Check them before applying.</p>':'')+opts.map(([id,title,desc])=>'<button class="download-option" id="dl-'+id+'">'+icon('file')+'<span>'+title+'<small>'+desc+'</small></span>'+icon('download')+'</button>').join('')+'<p class="warning" id="download-error" role="alert"></p>');
  by('dl-pdf').onclick=async()=>{
    modal.close();await document.fonts.ready;
    const title=document.title;
    try{document.title=(doc.data.name||'My')+' - Resume';window.print()}finally{document.title=title}
  };
  by('dl-word').onclick=async()=>{
    try{const {makeDocx}=await import('./word.js');download(makeDocx(shown(),doc.template,doc.accent,{font:doc.font,spacing:doc.spacing}),'docx');modal.close()}
    catch{by('download-error').textContent='Unable to create the Word file. Try plain text or PDF.'}
  };
  by('dl-text').onclick=()=>{download(new Blob([render(shown(),true,doc.template)],{type:'text/plain;charset=utf-8'}),'txt');modal.close()};
  by('dl-json').onclick=()=>{jsonCopy();modal.close()};
};
const guidance={
  file:['Import résumé','Public résumé URL','https://example.com/resume.pdf','Choose a file, paste text or use a direct link to a public PDF, DOCX, JSON, TXT or CSV. The file host must allow cross-site downloads.'],
  linkedin:['Import LinkedIn profile','Your LinkedIn profile URL','linkedin.com/in/your-name','Open your profile and copy the name, headline, About, Experience, Education and Skills sections. Alternatively, use a LinkedIn PDF or account data ZIP or CSV.'],
  facebook:['Import Facebook profile','Your Facebook profile URL','facebook.com/your.name','Open your profile and copy your name, work and education. Alternatively, export your Facebook profile information as JSON in Accounts Center and select that file or ZIP.']
};
for(const b of all('[data-source]'))b.onclick=()=>{
  const mode=b.dataset.source,[title,label,placeholder,guide]=guidance[mode];
  const social=mode!=='file';
  dialog(title,'<label class="url-field">'+label+'<input type="text" inputmode="url" autocomplete="off" spellcheck="false" id="remote" maxlength="2048" placeholder="'+placeholder+'"></label><p class="note" id="url-note">'+(social?'A profile URL adds the link to your résumé. To include work history, copy your career details or attach an export.':'Only use a document you own. The file host receives a download request when you select Review import.')+'</p><div id="handoff" hidden><a target="_blank" rel="noopener noreferrer" class="link" id="profile-tab">Open profile ↗</a></div><p class="instructions">'+guide+'</p><label>Paste career details<textarea rows="4" maxlength="100000" id="paste" placeholder="Paste only the career information you want to include."></textarea></label><label class="attach">Or choose an export<input id="files" type="file" multiple accept="'+(mode==='facebook'?'.json,.zip,.txt':'.pdf,.txt,.docx,.json,.zip,.csv')+'" aria-label="Choose résumé files"></label><p class="note">Files are read on this device. Up to 12 files, 10 MB per document and 25 MB total including ZIP.</p><p id="problem" role="alert" class="warning"></p>'+buttons('Review import'));
  const proceed=by('proceed'),remote=by('remote');
  remote.oninput=()=>{
    by('problem').textContent='';by('handoff').hidden=true;
    try{
      const link=readLink(remote.value,mode);
      if(link&&link.service!=='file'){
        by('profile-tab').href=link.url;by('handoff').hidden=false;
        by('url-note').textContent='The URL adds your profile link. To import work history, open the profile, copy your career details, then paste them below.';
      }
    }catch{}
  };
  if(social)remote.focus();
  proceed.onclick=async()=>{
    const files=Array.from(by('files').files);
    let text=by('paste').value.trim();
    if(!remote.value.trim()&&/^(?:https?:\/\/|www\.|(?:[a-z]+\.)?(?:linkedin|facebook)\.com\/)\S+$/i.test(text)){
      remote.value=text;by('paste').value='';text='';remote.oninput();
      by('problem').textContent='Review the URL above, then select Review import again.';return;
    }
    if(!files.length&&!text&&!remote.value.trim()){by('problem').textContent='Add a link, choose a file or paste your career details first.';return}
    proceed.disabled=true;proceed.textContent='Reading…';
    try{
      const link=readLink(remote.value,mode);
      if(link?.service==='file'){
        if(files.length||text)throw Error('Import a public document link on its own. You can merge other files afterwards.');
        files.push(await downloadResume(link));
      }
      const {parseImport}=await import('./import.js');
      const parsed=files.length||text?await parseImport(files,text,link?.service||mode):{data:empty(),warnings:[],source:'Profile link only'};
      const {data,warnings,source}=parsed;
      if(!modal.open||!proceed.isConnected)return;
      const incoming=normalise(data);
      if(link&&link.service!=='file'){
        if(!files.length&&!text)warnings.push('Only the profile URL will be added. Go back to include the work history from copied profile text or a file.');
        if(doc.data.website&&doc.data.website!==link.url)warnings.push('Your current website is kept when merging. The new link is added under Profiles.');
        incoming.website=link.url;
      }
      let appearance=null;
      if(files.length===1&&/\.json$/i.test(files[0].name)){
        const raw=JSON.parse((await files[0].text()).replace(/^\uFEFF/,''));
        if(raw?._design?.template&&raw?._design?.accent)appearance=restore(raw._design);
      }
      const labels={...names,website:'Website or profile URL',experience:'Experience',education:'Education',extra:'Additional sections'};
      const selected=Object.keys(incoming).filter(k=>incoming[k].length);
      const populated=hasContent(doc.data)||!!doc.photo;
      const portraitNote=appearance?.photo?'<p class="note">This backup includes a photo for the Portrait template.</p>':'';
      const choices=selected.map(k=>'<label class="select-field"><input type="checkbox" data-include="'+k+'" checked>'+labels[k]+'</label>').join('');
      const oldMarkup=by('modal-body');
      const preserved=[...oldMarkup.childNodes];
      dialog('Review imported details','<p>'+h(source)+'. Uncheck anything you don’t want to import.</p>'+portraitNote+'<div class="choices">'+choices+'</div><div class="excerpt"></div><p class="warning">'+h(warnings.join('\n'))+'</p>'+(populated?'<label class="radio-row"><input type="checkbox" id="merge" checked>Keep current details and fill gaps</label><p class="note">When checked, new roles and sections are appended. Uncheck to replace the entire résumé. Applying an import clears the chat.</p>':'')+buttons('Apply import','apply'));
      const back=$('#modal-body [data-dismiss]');back.textContent='Back';back.onclick=()=>{by('dlg-heading').textContent=title;oldMarkup.replaceChildren(...preserved);proceed.disabled=false;proceed.textContent='Review import';modal.scrollTop=0};
      function build(){
        const merge=by('merge')?.checked;
        const result=merge?structuredClone(doc.data):empty();
        const checks=all('[data-include]:checked');
        const preview=empty();
        for(const el of checks){
          const k=el.dataset.include,val=incoming[k];
          preview[k]=val;
          if(rows[k])result[k]=[...result[k].filter(filled),...val.filter(x=>!result[k].some(y=>JSON.stringify(y)===JSON.stringify(x)))];
          else if(merge&&k==='skills')result[k]=[...new Set((result[k]+','+val).split(',').map(s=>s.trim()).filter(Boolean))].join(', ');
          else if(k==='website'&&result.website.trim()&&link&&link.service!=='file'&&result.website!==val)result.extra.push({heading:'Profiles',description:val});
          else if(!result[k].trim())result[k]=val;
        }
        $('.excerpt').textContent=render(result,true);
        by('apply').disabled=!checks.length||!hasContent(preview);
        return result;
      }
      build();
      for(const el of all('#modal-body input'))el.onchange=build;
      by('apply').onclick=()=>{
        const restoreStyle=appearance&&!by('merge')?.checked;
        replace(build(),by('merge')?.checked);if(restoreStyle){doc.template=appearance.template;doc.accent=appearance.accent;doc.photo=appearance.photo;doc.headline=appearance.headline;doc.font=appearance.font;doc.spacing=appearance.spacing;fields('personal');paint()}
        note('Imported. Check dates and details before downloading.');
      };
    }catch(err){
      if(!proceed.isConnected)return;
      proceed.disabled=false;proceed.textContent='Review import';
      by('problem').textContent=err.message?.slice(0,220)||'Could not read this file. Paste the text instead.';
    }
  };
};
const coach=setupCoach({dialog,buttons,note,state:()=>({data:doc.data,revision}),apply:(path,text,rev)=>{
  if(rev!==revision||get(path)===undefined){note('The résumé has changed. Request a fresh suggestion.');return false}
  checkpoint();set(path,text);fields(path.split('.')[0]);paint();note('Suggestion applied. Use Undo to revert it.');return true;
}});
fields();paint();document.fonts.ready.then(fit);
window.addEventListener('beforeunload',event=>{
  if(!saving&&(hasContent(doc.data)||doc.photo)){event.preventDefault();event.returnValue=''}
});
