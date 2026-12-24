import {classify,localAnswer,makePrompt,relevantDraft} from './assistant.js';
import {escapeHTML as h} from './document.js';

const $=id=>document.getElementById(id);
const modelAPI=globalThis.LanguageModel;
const options={expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]};
const actions={summary:'Draft my summary',bullets:'Improve my job bullets',review:'Review my résumé',match:'Compare with a job'};
export function setupCoach({dialog,buttons,note,state,apply}){
  let engine='',worker=null,session=null,loading=false,busy=false,last='',generation=0,active=0,controller,timeout;
  const status=text=>$('model-label').textContent=text;
  const label=()=>engine==='browser'?'Browser AI active':engine==='smol'?'SmolLM2 active on this device':'Local writing tools';
  function updateFocus(){
    const current=$('focus').value;
    $('focus').innerHTML='<option value="summary">Professional summary</option>'+state().data.experience.map((job,i)=>'<option value="'+i+'">'+h((job.role||'Role '+(i+1)).slice(0,48))+'</option>').join('');
    $('focus').value=current||'summary';
    if(!$('focus').value)$('focus').value='summary';
  }
  function updateButtons(){
    $('enable').hidden=loading||!!engine;$('cancel-model').hidden=!engine&&!loading;
    $('send').disabled=busy||loading;
    for(const button of document.querySelectorAll('[data-task]'))button.disabled=busy||loading;
  }
  function stop(message){
    active++;generation++;clearTimeout(timeout);controller?.abort();worker?.terminate();session?.destroy();
    session=null;worker=null;engine='';loading=false;busy=false;status(message||label());updateButtons();
  }
  $('cancel-model').onclick=()=>stop();
  function ready(type){
    clearTimeout(timeout);engine=type;loading=false;status(label());updateButtons();
  }
  const problem=()=>stop('AI couldn’t start. Local writing tools are available.');
  function loadWorker(){
    worker=new Worker(new URL('./inference.js',import.meta.url),{type:'module'});
    worker.onerror=problem;
    worker.onmessage=({data})=>{
      if(data.type==='progress')status(data.progress>=100?'Starting AI…':'Downloading model · '+data.progress+'%');
      if(data.type==='ready')ready('smol');
      if(data.type==='error')problem();
    };
    worker.postMessage({type:'load'});
  }
  $('enable').onclick=async()=>{
    let native=false;
    try{native=!!modelAPI&&['available','downloadable','downloading'].includes(await modelAPI.availability(options))}catch{}
    const nativeChoice=native?'<label class="radio-row"><input type="radio" name="model" checked value="native">Built-in browser model</label><p class="note">Your browser may need to download its own model. This can take several GB.</p>':'';
    dialog('Enable on-device AI', '<p>Generate custom rewrites and ask follow-up questions in English. Suggestions can be wrong. Verify them before use.</p>'+nativeChoice+
      '<label class="radio-row"><input type="radio" name="model" value="smol" '+(native?'':'checked')+'>SmolLM2 · approximately 410 MB</label><p class="note">Model files come from Hugging Face and this site. The browser may cache them. Use Wi-Fi and a device with enough free memory. Your résumé and messages are processed locally. You can also keep using the smaller writing tools without this download.</p>'+buttons('Enable AI','load-ai'));
    $('load-ai').onclick=async()=>{
      const useNative=document.querySelector('input[name=model]:checked').value==='native';
      $('modal').close();loading=true;status('Preparing AI…');updateButtons();
      const id=++active;
      timeout=setTimeout(()=>{if(id===active)problem()},480000);
      try{
        if(!useNative){loadWorker();return}
        controller=new AbortController();
        const model=await modelAPI.create({...options,signal:controller.signal,monitor:m=>m.addEventListener('downloadprogress',e=>{if(active===id)status('Downloading · '+Math.round(e.loaded*100)+'%')})});
        if(active!==id){model.destroy();return}
        session=model;ready('browser');
      }catch{if(id===active)problem()}
    };
  };
  function bottom(){$('conversation').scrollTop=$('conversation').scrollHeight}
  function message(user,text,source,path,rev){
    const row=document.createElement('div');row.className='message'+(user?' user':'');
    if(!user){const title=document.createElement('small');title.textContent=source;row.append(title)}
    row.append(document.createTextNode(text));
    if(!user){
      const tools=document.createElement('div');tools.className='actions';
      if(path){
        const accept=document.createElement('button');accept.className='primary';accept.textContent=path==='summary'?'Use as summary':'Replace job bullets';
        accept.onclick=()=>{if(apply(path,text,rev)){accept.disabled=true;accept.textContent='Applied'}};
        tools.append(accept);
      }
      const copy=document.createElement('button');copy.className='outline';copy.textContent='Copy';
      copy.onclick=async()=>{try{await navigator.clipboard.writeText(text);copy.textContent='Copied'}catch{note('Select the text and copy it manually.')}};
      tools.append(copy);row.append(tools);
    }
    $('thread').append(row);bottom();
  }
  function generate(request){
    if(session){
      // A fresh branch for each request keeps earlier documents out of future conversations.
      return session.clone().then(async instance=>{
        try{return await instance.prompt(request.system+'\n'+request.prompt)}finally{instance.destroy()}
      });
    }
    return new Promise((resolve,reject)=>{
      const w=worker;
      const read=({data})=>{
        if(data.type!=='answer'&&data.type!=='error')return;
        w.removeEventListener('message',read);
        if(data.type==='answer')resolve(data.text);else reject(Error());
      };
      w.addEventListener('message',read);w.addEventListener('error',reject,{once:true});
      w.postMessage({type:'prompt',...request});
    });
  }
  async function ask(explicit='',inline=false){
    if(loading||busy){note('Please wait for the assistant, or select Stop.');return}
    const typed=inline?'':$('question').value.trim();
    if(!typed&&!explicit){$('question').focus();return}
    const {data,revision}=state();
    const focus=$('focus').value,index=focus==='summary'?0:Number(focus);
    const q=typed||actions[explicit],task=explicit||classify(q);
    message(true,explicit&&typed?actions[explicit]+'\n'+typed:q);
    if(!inline)$('question').value='';
    const local=localAnswer(task,typed,data,index);
    const canDraft=!!local.path;
    if(!engine||task==='match'||(task==='bullets'||task==='summary')&&!canDraft||task==='import'||task==='export'||task==='privacy'){
      message(false,local.text,'Local writing tools',local.path,revision);last=q+'\n'+local.text;
      if(task==='match'&&!typed)$('question').focus();return;
    }
    const token=++generation;
    busy=true;updateButtons();status('Writing a suggestion…');
    let timer;
    try{
      const request=makePrompt(task,q,data,index,last);
      let text=await Promise.race([generate(request),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error()),180000))]);
      if(token!==generation)return;
      text=text.trim().replace(/^["“](.+)["”]$/s,'$1').replace(/^(?:Summary|Answer|Rewritten (?:bullets|summary)):\s*/i,'');
      if(!text)throw Error();
      if(canDraft&&!relevantDraft(text,request.prompt)){
        message(false,local.text,'Local draft · AI response did not pass checks',local.path,revision);
        last=q+'\n'+local.text;return;
      }
      last=q+'\n'+text;
      message(false,text,label()+' · Verify facts',canDraft?local.path:null,revision);
    }catch{
      if(token===generation){
        stop('AI stopped. Local writing tools are available.');message(false,local.text,'Local writing tools',local.path,revision);
      }
    }finally{
      clearTimeout(timer);
      if(token===generation){busy=false;status(label());updateButtons()}
    }
  }
  function clear(){
    if(busy)stop();
    generation++;last='';$('thread').replaceChildren();$('question').value='';updateFocus();
  }
  $('clear-chat').onclick=clear;
  $('ask').onsubmit=e=>{e.preventDefault();ask()};
  $('question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask()}};
  for(const b of document.querySelectorAll('[data-task]'))b.onclick=()=>ask(b.dataset.task);
  updateFocus();
  return {clear,updateFocus,request:path=>{
    $('focus').value=path==='summary'?'summary':path.split('.')[1];ask(path==='summary'?'summary':'bullets',true);
  }};
}
