export const empty = () => ({name:'', title:'', email:'', phone:'', location:'', website:'', summary:'', skills:'', experience:[], education:[], extra:[]});
export const example = {
  name:'Amara Njeri',title:'Research & Insights Analyst',email:'amara@example.com',phone:'+1 202 555 0142',location:'Nairobi, Kenya',website:'amara.example.com',
  summary:'Research analyst with five years of experience turning survey and product data into practical recommendations. I design field studies, test campaign performance and build reporting tools for teams across East Africa.',
  experience:[
    {role:'Senior Research Analyst',company:'Northline Insights',location:'Nairobi, Kenya',start:'Mar 2023',end:'Present',description:'• Designed a household survey across six counties and trained 18 enumerators to collect and validate responses.\n• Built a dashboard in Power BI that reduced weekly reporting time from two days to four hours.'},
    {role:'Data Analyst',company:'Fieldwork Studio',location:'Nakuru, Kenya',start:'Jul 2020',end:'Feb 2023',description:'• Analysed 12,000 survey responses to identify gaps in service delivery for a regional development programme.\n• Worked with field teams to redesign a questionnaire and reduce incomplete submissions by 22%.'}
  ],
  education:[{degree:'BSc in Statistics',school:'University of Nairobi',start:'2016',end:'2020',description:''}],
  skills:'Survey design, Python, SQL, Power BI, data visualisation, impact evaluation',extra:[]
};
export const rows={
  experience:{role:'Job title',company:'Employer',location:'Location',start:'Start date',end:'End date',description:'Responsibilities and achievements'},
  education:{degree:'Degree or qualification',school:'School or university',start:'Start date',end:'End date',description:'Additional details'},
  extra:{heading:'Section title',description:'Details'}
};
export function normalise(raw) {
  const data=empty();
  if(!raw||typeof raw!=='object')return data;
  const str=x=>typeof x==='string'?x.trim():typeof x==='number'?String(x):'';
  for(const key of Object.keys(data)){
    if(rows[key]){
      data[key]=(Array.isArray(raw[key])?raw[key]:[]).filter(x=>x&&typeof x==='object').map(x=>
        Object.fromEntries(Object.keys(rows[key]).map(k=>[k,str(x[k])]))
      );
    }else data[key]=str(raw[key]);
  }
  return data;
}
export const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const join=(parts,sep=' · ')=>parts.filter(s=>s?.trim()).map(x=>x.trim()).join(sep);
export function filled(item){return Object.values(item).some(v=>typeof v==='string'&&v.trim())}
export function hasContent(d){return filled(d)||Object.keys(rows).some(k=>d[k].some(filled))}
function sections(d,template){
  const list=[
    {heading:'Professional summary',description:d.summary},
    {heading:'Experience',records:d.experience.filter(filled)},
    {heading:'Education',records:d.education.filter(filled)},
    {heading:'Skills',description:d.skills},...d.extra
  ];
  const [summary,experience,education,skills,...extra]=list;
  const order={
    scholar:[summary,education,experience,...extra,skills],
    graduate:[summary,education,skills,experience,...extra],
    technical:[summary,skills,experience,education,...extra],
    portrait:[summary,experience,education,...extra]
  };
  return (order[template]||list).filter(s=>s.records?s.records.length:s.description?.trim()||d.extra.includes(s)&&s.heading.trim());
}
function format(text) {
  const chunks=[];let list=false;
  for(const line of text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
    const bullet=/^([•●▪‣]|[-*–]\s)\s*/u;
    if(bullet.test(line)){
      if(!list)chunks.push('<ul>');
      chunks.push('<li>'+escapeHTML(line.replace(bullet,''))+'</li>');list=true;
    }else{
      if(list)chunks.push('</ul>');list=false;
      chunks.push('<p>'+escapeHTML(line)+'</p>');
    }
  }
  return chunks.join('')+(list?'</ul>':'');
}
export function render(d,plain=false,template='editorial'){
  const h=escapeHTML,c=[d.email,d.phone,d.location,d.website].filter(v=>v.trim());
  function record(x){
    const role=x.role||x.degree||'',org=join([x.company||x.school,x.location]),dates=join([x.start,x.end],' – ');
    if(plain)return join([role,org,dates,x.description],'\n');
    return '<div class="record"><div class="record-head"><div class="record-line"><h3>'+h(role)+'</h3>'+(dates?'<time>'+h(dates)+'</time>':'')+'</div>'+(org?'<div class="org">'+h(org)+'</div>':'')+'</div>'+format(x.description)+'</div>';
  }
  if(plain)return join([join([d.name,d.title,join(c)],'\n'),...sections(d,template==='portrait'?'editorial':template).map(s=>join([s.heading.toUpperCase(),s.records?s.records.map(record).join('\n\n'):s.description],'\n'))],'\n\n');
  const header=d.name.trim()||d.title.trim()||c.length?'<header>'+(d.name.trim()?'<h1>'+h(d.name)+'</h1>':'')+(d.title.trim()?'<div class="job-title">'+h(d.title)+'</div>':'')+(c.length?'<div class="contact">'+c.map(x=>'<span>'+h(x)+'</span>').join('')+'</div>':'')+'</header>':'';
  const body=sections(d,template).map(s=>'<section>'+(s.heading.trim()?'<h2>'+h(s.heading)+'</h2>':'')+(s.records?s.records.map(record).join(''):format(s.description))+'</section>').join('');

  if(template!=='portrait')return header+body;
  const photo=validPortrait(d.photo)?'<img alt="" src="'+h(d.photo)+'" width="154" height="154">':'';
  const contact=c.length?'<h2>Contact</h2>'+c.map(x=>'<p>'+h(x)+'</p>').join(''):'';
  const skills=d.skills.trim()?'<h2>Skills</h2>'+d.skills.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean).map(x=>'<p>'+h(x)+'</p>').join(''):'';
  return '<div class="side-rail"><div class="portrait-top">'+photo+'<h1>'+h(d.name)+'</h1><div class="job-title">'+h(d.title)+'</div></div><div class="rail-text">'+contact+skills+'</div></div><div class="portrait-body">'+body+'</div>';
}
export function validPortrait(value){
  return typeof value==='string'&&value.length<400000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(value);
}
