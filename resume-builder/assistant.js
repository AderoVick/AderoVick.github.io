import {filled,render} from './document.js';

// Small, local nearest-neighbour classifier. Match questions to examples by
// TF-IDF cosine similarity, with an explicit abstention for unfamiliar topics.
const intents={
  summary:['write a professional summary','draft my profile','write a bio introduction about me','rewrite my objective','summarise my background','shorten summary'],
  bullets:['make job bullets stronger','work experience bullet points','rewrite job achievements and responsibilities','make my duties more impactful','improve this work description','strong action verbs'],
  review:['check review my resume CV','what can i improve','what is missing feedback','make resume better','how do i get started','help me edit resume'],
  match:['compare job description','tailor to vacancy','job match listing','suggest relevant keywords'],
  skills:['what skills to include technical strengths','suggest skills','how to show competencies'],
  format:['how long should my cv be','how many pages font size','what is ats friendly format','resume layout style design recruiters'],
  export:['download save pdf','print as word docx','export file'],
  import:['how do i import linkedin facebook','upload my resume','load my profile'],
  education:['where to list education degree school','student no experience graduate internship'],
  privacy:['privacy secure information online','who sees my data','delete saved information'],
  greeting:['hello hi hey','what can you do help me','how does this assistant work']
};
const terms=text=>(text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').match(/[\p{L}\d][\p{L}\d+#.-]*/gu)||[]).map(x=>x.replace(/[.-]+$/,'')).filter(x=>x.length>1&&!/^(the|my|it|to|an|how|in|do|can|as|for|your|please|should|is|of|and|this|make|me|you|what|write|with|be)$/.test(x));
const samples=Object.entries(intents).flatMap(([label,examples])=>examples.map(ex=>[label,new Set(terms(ex))]));
const idf=new Map();
for(const [,words] of samples)for(const term of words)idf.set(term,(idf.get(term)||0)+1);
const weight=t=>Math.log((1+samples.length)/(1+(idf.get(t)||0)))**2;
function sim(a,b){
  const total=s=>[...s].reduce((sum,t)=>sum+weight(t),0);
  return total([...a].filter(t=>b.has(t)))/(Math.sqrt(total(a)*total(b))||1);
}
export function classify(question){
  const set=new Set(terms(question));let best=.25,intent='other';
  for(const [label,ex] of samples){const score=sim(set,ex);if(score>best){intent=label;best=score}}
  return intent;
}
export function polish(text){
  return text.split(/\r?\n/).map(s=>s.replace(/^[•\-*\s]+/,'').trim()).filter(Boolean).map(s=>{
    let line=s.replace(/^I\s+(?:was\s+|am\s+)?(?:responsible for\s+)?/i,'').replace(/^responsible for\s+/i,'')
      .replace(/^(?:successfully|effectively|duties included)\s+/i,'')
      .replace(/\bin order to\b/gi,'to').replace(/\bon a weekly basis\b/gi,'weekly')
      .replace(/\butili[sz]ed\b/gi,'used').replace(/\bwas able to\b/gi,'');
    const verbs={leading:'Led',managing:'Managed',analysing:'Analysed',analyzing:'Analyzed',building:'Built',overseeing:'Oversaw',training:'Trained',conducting:'Conducted',developing:'Developed',tracking:'Tracked',implementing:'Implemented',writing:'Wrote',preparing:'Prepared',supporting:'Supported',creating:'Created',delivering:'Delivered',providing:'Provided',working:'Worked',assisting:'Assisted',designing:'Designed',organising:'Organised',organizing:'Organized',planning:'Planned',coordinating:'Coordinated',handling:'Handled',maintaining:'Maintained',selling:'Sold',reporting:'Reported',collecting:'Collected'};
    line=line.replace(/^\w+(?=\s)/,x=>Object.hasOwn(verbs,x.toLowerCase())?verbs[x.toLowerCase()]:x).trim();
    if(!line)return '';
    return '• '+line[0].toUpperCase()+line.slice(1).replace(/[.;,]+$/,'')+'.';
  }).filter(Boolean).join('\n');
}
function summary(d){
  const job=d.experience.find(x=>x.role||x.company)||{};
  const role=d.title||job.role;
  const skills=d.skills.split(/[,;\n•]/).map(x=>x.trim()).filter(Boolean).slice(0,4);
  const evidence=polish(d.experience.find(x=>x.description)?.description||'').split('\n')[0].replace(/^• /,'');
  const skillLine=skills.length>1?skills.slice(0,-1).join(', ')+' and '+skills.at(-1):skills[0];
  if(!role&&!skills.length&&!evidence)return d.summary.split(/(?<=[.!?])\s+/).slice(0,2).join(' ');
  const intro=role?role+(skillLine?' with skills in '+skillLine:'')+'.':skillLine?'Skills include '+skillLine+'.':'';
  const context=job.company&&job.role&&job.role.toLowerCase()!==role?.toLowerCase()?'Experience as '+job.role+' at '+job.company+'.':'';
  return [intro,context,evidence].filter(Boolean).join(' ');
}
function review(d){
  const notes=[];
  if(!d.name.trim()||!d.title.trim())notes.push('Add your name and a clear professional title so readers know which role you are pursuing.');
  if(!d.email.trim()&&!d.phone.trim())notes.push('Include a way for a recruiter to reach you.');
  if(!d.summary.trim())notes.push('Draft a two-sentence summary using your target role, main skills and one concrete result.');
  else if(d.summary.trim().split(/\s+/).length>75)notes.push('Shorten your opening to about 40–70 words. Lead with the role and one result.');
  if(!d.experience.some(filled))notes.push('Add a job, internship or volunteer role. For a first résumé, include a project with a clear outcome.');
  for(const job of d.experience.filter(filled).slice(0,3)){
    const name=job.role||job.company||'your role';
    if(!job.start||!job.end)notes.push('Add dates for '+name+'. Use “Present” for a current role.');
    if(!job.description)notes.push('Show what you delivered in '+name+' and who used it.');
    else if(!/\d/.test(job.description))notes.push('For '+name+', consider adding a verifiable result or scope, such as time saved or people served.');
  }
  if(!d.skills.trim())notes.push('List skills you can demonstrate in an interview.');
  return notes.length?notes.slice(0,5).map(n=>'• '+n).join('\n'):'Your main sections are in place. Compare the first bullet of your most recent job with the vacancy, then check dates and contact details in the downloaded file.';
}
export function localAnswer(task,q,data,index){
  const job=data.experience[index];
  if(task==='summary'){
    const draft=summary(data);
    if(!draft)return {text:'Add a professional title, a few skills and a real achievement. I can turn them into a short introduction.'};
    return {text:draft,path:'summary'};
  }
  if(task==='bullets'){
    if(!job?.description.trim())return {text:'Open Experience and describe what you did in a role. Include a tool, a task and an outcome if you know it. Then choose that role under Focus.'};
    const text=polish(job.description);
    if(text.trim()===job.description.trim())return {text:'The bullets already use concise phrasing. For the first one, add who benefited or what changed. Use figures only when you can verify them.'};
    return {text,path:'experience.'+index+'.description'};
  }
  if(task==='match'){
    if(terms(q).length<5)return {text:'Paste the job description in the message box and choose “Compare with a job” again.'};
    const have=new Set(terms(render({...data,name:'',email:'',location:'',phone:'',website:''},true)));
    const count=new Map();
    for(const w of terms(q))if(w.length>2&&!/^(are|from|our|have|will|work|team|experience|who|that|job|years|role|new|must|required|using|skills|candidate|they|their|looking|this|ability|knowledge|including|such|apply|based|about|into|has|would|other|within|strong|also|position)$/.test(w))count.set(w,(count.get(w)||0)+1);
    const ranked=[...count.keys()].sort((a,b)=>count.get(b)-count.get(a));
    const show=xs=>xs.slice(0,9).join(', ')||'None found';
    return {text:'Terms already present — '+show(ranked.filter(t=>have.has(t)))+'.\n\nCheck for relevant gaps — '+show(ranked.filter(t=>!have.has(t)))+'.\n\nThis compares exact words. Only add skills you actually have, with an example of how you used them.'};
  }
  const replies={
    review:review(data),skills:'Choose 5–10 skills that appear in the role description and that you have used. Group related tools and connect your strongest skill to an achievement in Experience.'+(data.skills?'\n\nYour current list — '+data.skills:''),
    format:'Use one or two pages with clear section names. Choose a single-column template like Editorial or Classic for a simple reading order. For an applicant tracking system, use the requested file format and check that you can select the exported text.',
    export:'Select Download, then Word or PDF. For a PDF choose Save as PDF in the print window and turn off headers and footers.',
    import:'Choose LinkedIn, Facebook or Import file in Content. Select an export you own or paste only career details. Review the extracted fields before applying them.',
    education:'List your degree or qualification, school and dates. For a first job, add a project under Additional sections. Explain what you made, the tools you used and the result.',
    privacy:'Your résumé is processed in the browser. Save options lets you keep or remove a local draft. Start over clears this editor and chat. Files you downloaded remain on your device.',
    greeting:'I can draft a summary, tighten work bullets, review your résumé or compare it with a job. Choose an option below or enable generative AI for open-ended questions.'
  };
  return {text:replies[task]||'I couldn’t match this question to a writing tool. Choose one below or enable generative AI for a custom request.'};
}
export function makePrompt(task,q,d,index,previous){
  const safe={...d,name:'',phone:'',website:'',email:'',location:''};
  const facts=render(safe,true).slice(0,2150);
  const system='You are a résumé editor. Use only the candidate’s stated facts. Do not add qualifications or numbers.';
  if(task==='summary'){
    const basis=[d.title,d.skills,d.summary.slice(0,380),...d.experience.slice(0,2).map(job=>[job.role,job.description.slice(0,190)].join(' '))].filter(Boolean).join('\n');
    const request=/^draft my summary$/i.test(q)?'':q.slice(0,240);
    return {system,prompt:'Rewrite these career notes into a short professional summary for my résumé. Output only two sentences. '+request+'\n\n'+basis.slice(0,920)+'\n\nProfessional summary:'};
  }
  if(task==='bullets')return {system,prompt:'Rewrite each line below as a concise achievement bullet for a résumé. Begin with action verbs. Return bullet points only.\n\n'+(d.experience[index]?.description||'').slice(0,870)};
  return {system,prompt:'My résumé:\n'+facts+'\n\n'+(previous?'Previous message: '+previous.slice(-320)+'\n':'')+q.slice(0,900)+'\nGive a specific answer in under 80 words.'};
}
export function relevantDraft(text,prompt){
  if(!text||text.split(/\s+/).length>88||text.length<15||/(?:please (?:provide|share|give|send)|here (?:is|are)|i (?:am ready|can help|will|cannot|can assist)|i['’]d be happy|as an ai|^\s*(?:sure\b|certainly\b)|feel free|your (?:résumé|resume|request)|let me know|\[.{1,45}\]|<[^>]+>|professional summary:.*professional summary:)/is.test(text))return false;
  const words=new Set(terms(prompt)),out=terms(text);
  if(out.length<3||new Set(out).size<out.length*.48)return false;
  if(out.filter(t=>words.has(t)).length/out.length<.42)return false;
  const credentials=/\b(?:ph\.?d|b\.?sc|m\.?sc|m\.?a|b\.?a|mba|md|m\.?phil|bachelor(?:'s|’s)?|master(?:'s|’s)?|doctorate|degree|certified|certifications?|certificates?|licensed|pmp|cpa|cfa|diploma|professor|university)\b/gi;
  const known=new Set(prompt.toLowerCase().match(credentials));
  if((text.toLowerCase().match(credentials)||[]).some(word=>!known.has(word)))return false;
  const numbers=new Set(prompt.match(/\d+(?:[.,]\d+)?%?/g));
  if((text.match(/\d+(?:[.,]\d+)?%?/g)||[]).some(t=>!numbers.has(t)))return false;
  return true;
}