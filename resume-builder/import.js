// Everything returned by this module is untrusted plain text. The editor must
// render via textContent/value and ask the owner to review before applying.
const MB = 1_000_000;
const MAX_TEXT = 100_000;
const MAX_ROWS = 60;
const decoder = new TextDecoder();
const empty = () => ({ name:'', title:'', email:'', phone:'', location:'', website:'', summary:'', skills:'', experience:[], education:[], extra:[] });
const clean = value => typeof value === 'string' ? value.replace(/[\x00-\x08\x0b-\x1f\x7f\u202A-\u202E\u2066-\u2069]/g,'').trim() : '';
const array = value => Array.isArray(value) ? value : [];
const label = v => clean(v) || clean(v?.name);
const skillList = items => [...new Set(items.map(label).filter(Boolean))].join(', ');
const error = message => { throw new Error(message); };
const job = (role, company, location, start, end, description) => ({ role, company, location, start, end, description });
const school = (degree, school, start, end, description) => ({ degree, school, start, end, description });
const onlyFields = (row, keys) => Object.fromEntries(Object.keys(keys).map(key => [key, clean(row?.[key])]));
const validWebsite = s => clean(s).match(/(?:https?:\/\/|www\.|linkedin\.com\/in\/|facebook\.com\/)[^\s\]<>"]{2,500}/i)?.[0]?.replace(/[.,)]+$/,'') || '';
const emailPattern = /[\w.%+-]{1,80}@[\w.-]{1,150}\.[a-z]{2,24}\b/i;
const dateValue = value => {
  if (typeof value === 'number' && value > 0 && value < 1e11) return new Date(value * 1000).toISOString().slice(0,7);
  if (value && Number.isInteger(value.year)) return String(value.year);
  return clean(value);
};

// Use only résumé fields. Never copy whole profile objects, contacts or messages.
function fromJSON(text,mode='') {
  let raw;
  try { raw = JSON.parse(text); } catch { error('This JSON file is incomplete or invalid. Export a fresh copy and try again.'); }
  const p = raw?.profile_v2 || raw?.profile_information || raw?.profile || raw?.resume || raw?.data || raw;
  if (!p || typeof p !== 'object' || Array.isArray(p)) error('Select your profile information JSON, or a saved résumé JSON file.');
  const d = empty();
  const facebook = /facebook/i.test(mode) || !!(raw.profile_v2 || raw.profile_information || p.work_experiences || p.education_experiences || p.name?.full_name || p.current_city);
  if (facebook) {
    d.name = clean(p.name?.full_name) || clean(p.name) || clean(p.full_name) || [p.name?.first_name,p.name?.middle_name,p.name?.last_name].map(clean).filter(Boolean).join(' ');
    d.experience = array(p.work_experiences || p.work).map(w => job(label(w?.title || w?.position), label(w?.employer || w?.company), label(w?.location), dateValue(w?.start_timestamp || w?.start_date), dateValue(w?.end_timestamp || w?.end_date), w?.description));
    d.education = array(p.education_experiences || p.education).map(e => school(label(e?.degree) || skillList(array(e?.concentrations)), label(e?.name || e?.school), dateValue(e?.start_timestamp || e?.start_date), dateValue(e?.end_timestamp || e?.end_date), e?.description));
    d.title = d.experience[0]?.role;
    d.skills = skillList(array(p.skills || p.professional_skills));
  } else if (raw.basics) {
    const b = raw.basics;
    d.name = b.name; d.title = b.label; d.email = b.email; d.phone = b.phone; d.summary = b.summary;
    d.location = [b.location?.city,b.location?.region,b.location?.countryCode].map(clean).filter(Boolean).join(', ');
    d.website = validWebsite(b.url || b.website);
    d.experience = array(raw.work).map(w => job(w?.position,w?.name || w?.company,w?.location,w?.startDate,w?.endDate,[w?.summary,...array(w?.highlights)].map(clean).filter(Boolean).join('\n')));
    d.education = array(raw.education).map(e => school([e?.studyType,e?.area].map(clean).filter(Boolean).join(' '),e?.institution,e?.startDate,e?.endDate,e?.score));
    d.skills = skillList(array(raw.skills));
  } else {
    Object.assign(d,onlyFields(p,d));
    d.experience = array(p.experience);
    d.education = array(p.education);
    d.extra = array(p.extra);
    if (Array.isArray(p.skills)) d.skills = skillList(p.skills);
  }
  return { data:d, source:facebook ? 'Facebook profile' : 'Résumé JSON' };
}

// Quoted delimiters and newlines in LinkedIn descriptions must survive parsing.
function csvRows(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i=0; i<=text.length; i++) {
    const c = text[i] ?? '\n';
    if (c === '"') {
      if (quoted && text[i+1] === '"') { cell += '"'; ++i; }
      else quoted = !quoted;
    } else if (!quoted && (c === ',' || c === '\n' || c === '\r')) {
      row.push(cell.trim()); cell='';
      if (row.length > 160) error('That CSV has too many columns. Choose a LinkedIn profile export.');
      if (c !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row=[];
        if (rows.length > 3000) error('Select only your profile, job, education and skill CSV files.');
      }
    } else cell += c;
  }
  if (quoted) error('This CSV has an unfinished quoted field. Try the original export.');
  const headers = (rows.shift() || []).map(h => h.toLowerCase().replace(/[^a-z0-9]/g,''));
  return rows.map(values => Object.fromEntries(headers.map((h,i) => [h,values[i] || ''])));
}
function fromCSV(name,text) {
  const rows = csvRows(text);
  const p = rows[0];
  const d = empty();
  if (p) {
    if ('companyname' in p && 'title' in p) {
      d.experience = rows.map(r => job(r.title,r.companyname,r.location,r.startedon,r.finishedon,r.description));
    } else if ('schoolname' in p) {
      d.education = rows.map(r => school(r.degreename || r.degree,r.schoolname,r.startdate || r.startedon,r.enddate || r.finishedon,r.notes || r.activities));
    } else if (/^skills/i.test(name) && 'name' in p) d.skills = skillList(rows.map(r => r.name));
    else if ('firstname' in p && 'lastname' in p && ('headline' in p || 'summary' in p || /^profile/i.test(name))) {
      d.name=[p.firstname,p.lastname].filter(Boolean).join(' ');
      d.title=p.headline; d.summary=p.summary; d.location=p.geolocation || p.location;
      d.website=validWebsite(p.websites || p.profileurl);
    } else if (/^email[ _-]*addresses/i.test(name)) d.email = (rows.find(r => /^(yes|true)$/i.test(r.primary)) || p).emailaddress;
    else if (/^phone[ _-]*numbers/i.test(name)) d.phone = p.phonenumber || p.number;
    else error('Choose Profile, Positions, Education, Skills, Email Addresses or Phone Numbers CSV files from your LinkedIn archive.');
  }
  return { data:d, source:'LinkedIn export' };
}

// Read only selected members of regular single-volume ZIPs, in memory. Do not
// extract paths to disk. Bound BOTH declared lengths and actual streamed bytes.
async function selectedMembers(file,docx) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const u16 = i => view.getUint16(i,true);
  const u32 = i => view.getUint32(i,true);
  const fail = () => error('Cannot read this archive. Try exporting an unencrypted ZIP with only profile information, or select the individual files.');
  let end=bytes.length-22;
  for (; end >= Math.max(0,bytes.length-65557); end--) if (u32(end) === 0x06054b50 && end+22+u16(end+20)===bytes.length) break;
  if (end < Math.max(0,bytes.length-65557) || u32(end+4) || u16(end+8) !== u16(end+10)) fail();
  let offset=u32(end+16), total=0;
  const count=u16(end+10), results=[];
  if (count > 10000 || offset + u32(end+12) > end) fail();
  for (let i=0; i<count; i++) {
    if (offset+46 > end || u32(offset) !== 0x02014b50) fail();
    const nameLen=u16(offset+28), local=u32(offset+42), flags=u16(offset+8), method=u16(offset+10);
    const size=u32(offset+24), packed=u32(offset+20);
    const path=decoder.decode(bytes.subarray(offset+46,offset+46+nameLen)).replaceAll('\\','/');
    const name=path.split('/').pop();
    offset += 46+nameLen+u16(offset+30)+u16(offset+32);
    if (offset > end) fail();
    if (docx ? path !== 'word/document.xml' : !/^(?:(?:profile|positions|skills|education|email[ _-]*addresses|phone[ _-]*numbers)\.csv|(?:profile_information|profile|personal_information|profile_information_\d+)\.json)$/i.test(name)) continue;
    total+=size;
    if (results.length >= 12 || total>6*MB || size>4*MB || packed>10*MB || flags & 1 || (method!==0 && method!==8)) fail();
    if (local+30 > end || u32(local)!==0x04034b50 || u16(local+8)!==method) fail();
    const start=local+30+u16(local+26)+u16(local+28);
    if (start+packed > end) fail();
    let data=bytes.subarray(start,start+packed);
    if (method===8) {
      try {
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        const reader=stream.getReader();
        data=new Uint8Array(size);
        let written=0;
        for (;;) {
          const {value,done}=await reader.read();
          if (done) break;
          if (value.length + written > size) { await reader.cancel(); fail(); }
          data.set(value,written);
          written+=value.length;
        }
        if (written!==size) fail();
      } catch { fail(); }
    }
    if (data.length!==size) fail();
    results.push({name,text:decoder.decode(data)});
  }
  if (!results.length) error(docx ? 'No readable Word document was found. Save a fresh DOCX or paste the text.' : 'This ZIP has no supported profile files. Choose LinkedIn profile CSVs or Facebook profile information in JSON format.');
  return results;
}

function docxText(xml) {
  // Read text runs only, never render the document, resolve entities or load media.
  const symbols = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'" };
  const tokens=xml.match(/<w:t(?:\s[^>]*?)?>[^<]*|<w:(?:tab|br|cr|numPr)\b[^>]*>|<\/w:p>|<w:pStyle w:val="Heading1"\s*\/>/g) || [];
  return tokens.map(t => {
    if (t==='</w:p>' || /^<w:(?:br|cr)\b/.test(t)) return '\n';
    if (t.startsWith('<w:tab')) return ' ';
    if (t.startsWith('<w:numPr')) return '• ';
    if (t.startsWith('<w:pStyle')) return '# ';
    return t.slice(t.indexOf('>')+1);
  }).join('').replace(/&(amp|lt|gt|quot|apos);/g,(_,key)=>symbols[key]);
}

// Group fragments from one baseline. LinkedIn's narrow left column contains
// contact details and skills, the wide right column contains name and history.
function pdfLines(items,width,firstPage) {
  const runs=items.filter(x => x.str?.trim()).map(x=>({x:x.transform[4], y:x.transform[5], w:x.width, text:x.str}));
  const linkedin = firstPage && runs.some(r => r.x < width*.33 && /^(contact|top skills)$/i.test(r.text.trim())) &&
    runs.some(r => /linkedin\.com\/in\/|^\(linkedin\)$|^top skills$/i.test(r.text.trim()));
  const lines=parts=>{
    parts.sort((a,b)=>b.y-a.y);
    const rows=[];
    for (const r of parts) {
      if (!rows.length || Math.abs(rows.at(-1)[0].y-r.y)>2) rows.push([]);
      rows.at(-1).push(r);
    }
    return rows.map(row=>row.sort((a,b)=>a.x-b.x).map((r,i)=> {
      const gap=i ? r.x-row[i-1].x-row[i-1].w : 0;
      return (gap>12 ? ' | ' : gap>1 ? ' ' : '')+r.text;
    }).join('')).join('\n');
  };
  if (!linkedin) return {main:lines(runs),side:''};
  return {main:lines(runs.filter(r=>r.x>=width*.33)),side:lines(runs.filter(r=>r.x<width*.33))};
}

async function pdfText(file) {
  const pdf=await import('./vendor/import/pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/import/pdf.worker.min.mjs',import.meta.url).href;
  const task=pdf.getDocument({
    data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false, disableFontFace:true,
    useSystemFonts:false, useWasm:false, useWorkerFetch:false, enableXfa:false, verbosity:0
  });
  let timer;
  const pages = async () => {
    const doc=await task.promise;
    if (doc.numPages>25) error('A résumé PDF may have up to 25 pages. Export just the résumé and try again.');
    const main=[],side=[];
    let size=0;
    for (let n=1;n<=doc.numPages;n++) {
      const page=await doc.getPage(n);
      const {items}=await page.getTextContent();
      if (items.length>25000) error('This PDF is too complex to import. Copy and paste the text instead.');
      const lines=pdfLines(items,page.view[2]-page.view[0],n===1);
      size+=lines.main.length+lines.side.length;
      if (size>MAX_TEXT) error('This PDF has too much text to import. Select a shorter document.');
      main.push(lines.main);
      if (lines.side) side.push('Contact\n'+lines.side);
      page.cleanup();
    }
    if (!main.join('').trim()) error('This PDF has no selectable text. Please paste the text or use a text-based PDF.');
    return [...main,...side].join('\n');
  };
  try {
    return await Promise.race([pages(),new Promise((_,reject) => { timer=setTimeout(()=>reject(new Error('This PDF took too long to read. Try pasting the text instead.')),25000); })]);
  } catch (e) {
    if (e.name==='PasswordException') error('Please choose an unlocked copy of your PDF.');
    if (/^(?:This PDF|A résumé PDF)/.test(e.message)) throw e;
    error('Unable to extract text from this PDF. Try another copy or paste the résumé text.');
  } finally {
    clearTimeout(timer);
    await task.destroy().catch(()=>{});
  }
}

const sections = {
  summary:/^(?:(?:career|professional|personal|executive|profile) )?(?:summary|profile|objective|about(?: me)?|overview|bio)$/,
  experience:/^(?:(?:professional|relevant|work|employment|career) )?(?:experience|history|employment|work|positions|work and education)$/,
  education:/^(?:(?:academic|educational) )?(?:education|qualifications|background|training|education and training)$/,
  skills:/^(?:(?:technical|key|professional|core|top|relevant|hard|soft) )?(?:skills|competenc(?:ies|es)|expertise|tools)$/,
  extra:/^(?:languages?|certifications?|courses|interests|projects|honors(?: and awards)?|publications|licenses (?:and|&) certifications|volunteering|awards|accomplishments|additional information)$/,
  other:/^(?:contacts?|contact info(?:rmation)?|references|recommendations|activities|highlights|featured|people also viewed)$/
};
const sectionFor = line => Object.keys(sections).find(key => sections[key].test(line.trim().toLowerCase()));
const splitFields = s => s.split(/\s*[\u2022|·]\s*|\s+(?:at|@|[–—-])\s+/i).map(clean).filter(Boolean);
const monthYear = '(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]{0,7}\\.?\\s+|\\d{1,2}[/.-])?(?:19|20)\\d{2}(?:[-/]\\d{1,2})?';
const period = new RegExp('('+monthYear+')\\s*(?:to|[-–—−])\\s*('+monthYear+'|present|now|current|today|ongoing)\\b','i');
const isRole = /analyst|scientist|manager|engineer|director|lead\b|specialist|coordinator|intern\b|associate|assistant|officer|consultant|developer|designer|accountant|researcher|teacher|statistician|founder|head of/i;
const isInstitution = /university|school|college|institute|academy|polytechnic/i;
const isPlace = line => /^[\p{L} .'-]{2,50}, [\p{L} .,'-]{2,75}$/u.test(line);

function history(lines,isJob,linkedin) {
  const entries=[];
  // Strip elapsed duration and employment type from copied LinkedIn entries.
  lines=lines.map(line=>line.replace(/\s+·\s+(?:full-time|part-time|internship|freelance|contract|self-employed|temporary|apprenticeship|\d+\s+(?:yrs?|years?|mos?|months?)\b.*)$/i,'').trim());
  const add=(labels,start,end,description)=>{
    const fields=labels.flatMap(splitFields);
    if (!fields.length) return;
    const employerFirst = isJob && fields.length>1 && !/\s+(?:at|@)\s+/i.test(labels[0]) &&
      (linkedin || (!isRole.test(fields[0]) && isRole.test(fields[1])));
    if (isJob) {
      const place=fields[2] || (description.length && isPlace(description[0]) ? description.shift() : '');
      entries.push(job(fields[employerFirst?1:0],fields[employerFirst?0:1],place,start,end,description.join('\n')));
    } else {
      const schoolFirst = isInstitution.test(fields[0]) || (linkedin && !isInstitution.test(fields[1] || ''));
      entries.push(school(fields[schoolFirst?1:0],fields[schoolFirst?0:1],start,end,[...fields.slice(2),...description].join('\n')));
    }
  };
  const anchors=[];
  for (let i=0;i<lines.length;i++) {
    const hit=period.exec(lines[i]);
    if (!hit) continue;
    const before=lines[i].slice(0,hit.index).replace(/[|·(, \u2022–—-]+$/,'');
    const after=lines[i].slice(hit.index+hit[0].length).replace(/^\s*\([^)]{1,65}\)/,'').replace(/^[\s)|·,\u2022–—-]+/,'');
    let j=i;
    const labels=before ? [before] : [];
    const prev=anchors.at(-1)?.i ?? -1;
    while (j>prev+1 && labels.length<2 && labels.flatMap(splitFields).length<2 && !/^[\u2022*–-]|[.!?]$/.test(lines[j-1]) && lines[j-1].length<=110) labels.unshift(lines[--j]);
    if (!labels.length && !after) continue;
    anchors.push({i,j,labels,start:hit[1],end:hit[2],after});
  }
  if (!anchors.length && lines.length) {
    const count=splitFields(lines[0]).length===1 && lines[1]?.length<100 && !/^[\u2022*–-]/.test(lines[1]) ? 2 : 1;
    add(lines.slice(0,count),'','',lines.slice(count));
  }
  anchors.forEach(({i,labels,start,end,after},k)=>{
    const body=lines.slice(i+1,anchors[k+1]?.j ?? lines.length);
    if (!labels.length) labels.push(after);
    else if (after) body.unshift(after);
    add(labels,start,end,body);
  });
  return entries;
}

// Facebook pages often include relationship details, posts and other people's
// contacts. Accept only explicit work and study statements, never free-form bio.
function facebookText(text) {
  const d=empty();
  const lines=text.split('\n').map(clean).filter(Boolean);
  const first=lines[0]?.replace(/^(?:name|full name):\s*/i,'') || '';
  if (/^[\p{L} .’'-]{2,80}$/u.test(first) && !/^(?:facebook|about|profile|intro|details|work|works|worked|studied|lives|from|family|friends|in a relationship|married|single|contact|birthday|education)\b/i.test(first)) d.name=first;
  for (const line of lines) {
    if (line.length>180 || emailPattern.test(line)) continue;
    if (/^(?:friends|posts|family(?: and relationships)?|relationship(?: status)?|contact(?: and basic)? info(?:rmation)?|photos|similar profiles)$/i.test(line)) break;
    let m=line.match(/^(?:studied|studies|went)(?:\s+(.+?))?\s+(?:at|to)\s+(.+)$/i);
    if (m) { d.education.push(school(m[1],m[2])); continue; }
    m=line.match(/^(?:works at|worked at|(?:previously |former )?(.+?) at)\s+(.+)$/i);
    if (m && (!m[1] || isRole.test(m[1]) || /^(?:former|previously) /i.test(line))) d.experience.push(job(m[1],m[2]));
  }
  d.title=d.experience[0]?.role;
  return {data:d,source:'Facebook profile text'};
}

// A copied LinkedIn page may include both screen-reader and visual labels,
// duplicate sections, navigation controls and material belonging to other people.
// Keep only career sections and never scan the whole page for a contact address.
function linkedinLines(text) {
  const lines=[];
  const rows=text.split('\n');
  if (rows.length>5000 || rows.some(x=>x.length>8000)) error('Choose shorter text with section headings and line breaks.');
  for (let line of rows) {
    line=line.replace(/[\u200B-\u200F\uFEFF]/g,'').replace(/\s+/g,' ').trim()
      .replace(/\s*(?:…|\.\.\.)?\s*(?:see more|show more|see less|show less)$/i,'').trim();
    if (!line || /^(?:…|\.{3}|·|[–—-])$/.test(line)) continue;
    // LinkedIn often pastes "ExperienceExperience" and titles twice in one line.
    const half=Math.floor(line.length/2);
    if (half>=3 && line.slice(0,half)===line.slice(-half) && !(line.length%2 && line[half]!==' ')) line=line.slice(0,half);
    const range=period.exec(line);
    if (range?.index===0) line=range[1]+' – '+range[2];
    line=line.replace(/\s*(?:·|•)\s*(?:full[- ]time|part[- ]time|internship|freelance|contract|self-employed|temporary|apprenticeship|on[- ]site|hybrid|remote)\b.*$/i,'').trim();
    if (!line || line===lines.at(-1)) continue;
    if (/^(?:linkedin|skip to .*|keyboard shortcuts|close jump menu|search|home|my network|jobs|messaging|notifications?|new feed updates.*|me|for business|try premium.*|reactivate premium.*|\d+ notifications? total|open to|open to work|add profile section|enhance profile|resources|more|connect|follow(?:ing)?|message|pending|invite|edit profile|add verification badge|verified|view my services|show all.*|see all.*|show credential|[.\d,+]+\+? (?:connections|followers).*|.+mutual connections?.*|.+ logo|[•·]?\s*(?:1st|2nd|3rd)\b.*|(?:he\/him|she\/her|they\/them).*)$/i.test(line)) continue;
    lines.push(line);
  }
  return lines;
}

function linkedinEntries(lines,isJob) {
  const dates=[];
  let group='',groupStart=-1;
  let previous=0;
  for (let i=0;i<lines.length;i++) {
    const line=lines[i];
    if (isJob && /^(?:(?:full[- ]time|part[- ]time|contract|freelance)\s*[·•]\s*)?\d+\s+(?:yrs?|years?|mos?|months?)\b/i.test(line) && i>previous) {
      group=lines[i-1];
      groupStart=i-1;
      continue;
    }
    const span=period.exec(line);
    if (!span || span.index!==0 || i===previous) continue;
    let start=i-1;
    const field=lines[start];
    let labels=[field];
    // Multiple positions at one company share a single organization heading.
    if (group && (groupStart>=0 || isRole.test(field) || start===previous)) {
      labels.push(group);
      if (groupStart>=0) start=groupStart;
      groupStart=-1;
    } else {
      group='';
      if (start>previous && !/^[•*-]/.test(lines[start-1]) && !/[.!?]$/.test(lines[start-1]) && !/\s+at\s+/i.test(field)) labels.unshift(lines[--start]);
      else if (/\s+at\s+/i.test(field)) labels=field.split(/\s+at\s+/i);
    }
    dates.push({start,labels,from:span[1],to:span[2],i});
    previous=i+1;
  }
  if (!dates.length) return history(lines,isJob,!isJob);
  return dates.map(({labels,from,to,i},k)=>{
    const body=lines.slice(i+1,dates[k+1]?.start ?? lines.length);
    if (!isJob) return school(labels[1],labels[0],from,to,body.join('\n'));
    // A city may be followed by "· Remote" or "· Hybrid" in the original.
    const location=body.length && (isPlace(body[0]) || /^(?:remote|hybrid|on[- ]site)$/i.test(body[0])) ? body.shift() : '';
    return job(labels[0],labels[1],location,from,to,body.join('\n'));
  });
}

function linkedinText(text) {
  const d=empty();
  const parts={header:[],summary:[],experience:[],education:[],skills:[]};
  let active='header';
  const lines=linkedinLines(text);
  for (let line of lines) {
    if (/^(?:people (?:you may know|also viewed)|more profiles for you|you might like|others named .+|recommendations|similar profiles|people also follow|messaging overlay)$/i.test(line)) break;
    if (/^(?:activity|featured|analytics|resources|highlights|suggested for you|interests|courses|licenses (?:&|and) certifications|projects|publications|volunteering|languages|honors (?:&|and) awards|causes|organizations|influencers|companies|groups|newsletters|profile language|public profile (?:&|and) URL)$/i.test(line)) {
      active='skip'; continue;
    }
    const inlineSkill=line.match(/^(?:top )?skills:\s*(.*)$/i);
    if (inlineSkill) { if (active!=='skip') parts.skills.push(inlineSkill[1]); continue; }
    const colon=line.indexOf(':');
    const heading=sectionFor(colon<0 ? line : line.slice(0,colon));
    if (heading && heading!=='other') {
      active=Object.hasOwn(parts,heading) ? heading : 'skip';
      line=colon<0 ? '' : line.slice(colon+1).trim();
    }
    if (!line || active==='skip') continue;
    if (active==='header') {
      const link=line.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w%-]+\/?/i);
      if (link) { d.website ||= link[0]; continue; }
      if (/^(?:e-?mail:\s*)?[\w.%+-]+@[\w.-]+\.[a-z]{2,24}$/i.test(line)) { d.email ||= line.match(emailPattern)?.[0]; continue; }
      if (/^(?:phone|mobile):\s*/i.test(line)) { d.phone=line.slice(line.indexOf(':')+1).trim(); continue; }
      if (/^(?:location|city):/i.test(line) || /\s+contact info$/i.test(line)) {
        d.location=line.replace(/^(?:location|city):\s*/i,'').replace(/\s+[·•|]?\s*contact info$/i,'').trim(); continue;
      }
      if (/^contact info(?:rmation)?$/i.test(line)) { if (parts.header.length>=3) d.location ||= parts.header.pop(); continue; }
      line=line.replace(/^(?:name|full name|headline|title|job title):\s*/i,'')
        .replace(/\s+(?:[·•]\s*)?(?:1st|2nd|3rd)\b.*$/i,'').replace(/\s+(?:he\/him|she\/her|they\/them)$/i,'');
      if (line===parts.header.at(-1)) continue;
    }
    if (active==='skills' && /endorse(?:d|ment|ments)?\b|^(\d+[ +]?)?(?:experiences?|positions?) (?:at|across)\b|^.+ at .+|^passed linkedin|^.+ skill assessment/i.test(line)) continue;
    if (parts[active].at(-1)!==line) parts[active].push(line);
  }
  if (parts.header[0]?.length<=100) d.name=parts.header.shift();
  if (parts.header[0]?.length<=220 && (!isPlace(parts.header[0]) || isRole.test(parts.header[0]))) d.title=parts.header.shift();
  d.location ||= parts.header.find(isPlace) || (parts.header.length===1 && parts.header[0].length<70 && !isInstitution.test(parts.header[0]) ? parts.header[0] : '');
  d.summary=parts.summary.join('\n');
  d.experience=linkedinEntries(parts.experience,true);
  d.education=linkedinEntries(parts.education,false);
  d.skills=skillList(parts.skills.flatMap(s=>s.split(/[,;|·•]/)).filter(s=>s.length<100 && !/^\s*(?:\+\d+|and \d+ more|show \d+)/i.test(s)));
  return {data:d,source:'LinkedIn profile text'};
}

function fromText(raw,source,mode='') {
  const text=clean(raw).replace(/\r\n?/g,'\n').replace(/[\u00A0\u2000-\u200A]/g,' ');
  if (text.length>MAX_TEXT) error('Choose up to 100,000 characters of résumé or profile text.');
  if (/^(?:https?:\/\/|www\.|(?:[a-z]{2}\.)?(?:linkedin|facebook)\.com\/)\S+$/i.test(text)) error('A profile address alone does not contain your résumé. Paste the visible profile text or choose an exported file.');
  if (/<(?:!DOCTYPE|html|body)\b/i.test(text)) error('Paste the visible profile text or choose a JSON export instead of HTML.');
  const d=empty();
  const linkedin=/linkedin\.com\/in\/|^top skills\s*$|· (?:full-time|part-time|internship)\s*$/im.test(text);
  const facebook=/facebook\.com\/|^(?:Lives in |(?:Previously )?(?:Works|Worked|Studied) at )/im.test(text);
  if (/facebook/i.test(mode)) return facebookText(text);
  if (/linkedin/i.test(mode) || (linkedin && /text/.test(source) && /ExperienceExperience|EducationEducation|\bcontact info\b|· (?:full-time|part-time|internship)/i.test(text))) return linkedinText(text);
  if (linkedin && /PDF|text/.test(source)) source='LinkedIn '+source;
  else if (facebook && /text/.test(source)) return facebookText(text);
  else if (source==='text') source='Pasted text';
  d.email=text.match(emailPattern)?.[0] || '';
  d.website=validWebsite(text);
  const header=[],parts={summary:[],education:[],experience:[],skills:[],other:[]};
  let active='', extra;
  const lines=text.split('\n').map(line=>line.replace(/[ \t]+/g,' ').trim()).filter(Boolean);
  if (lines.length>5000 || lines.some(x=>x.length>8000)) error('Choose shorter text with section headings and line breaks.');
  for (let line of lines) {
    if (/^(?:Page\s+\d+\s+(?:of|\/)\s*\d+|(?:show|see) (?:all|more).*|edit (?:profile|details)|\d+\+? (connections|followers|friends)|linkedin|facebook|résumé|resume|curriculum vitae|cv)$/i.test(line)) continue;
    let match=line.match(/^(name|full name|job title|headline|title|phone|mobile|location|city|website|email|e-mail)\s*:\s*(.+)$/i);
    if (match) {
      const key=match[1].toLowerCase();
      const field=({'full name':'name','job title':'title',headline:'title',mobile:'phone',city:'location','e-mail':'email'})[key] || key;
      d[field]=match[2]; continue;
    }
    if ((match=line.match(/^(?:lives in|based in)\s+(.+)$/i))) { d.location=match[1]; continue; }
    if ((match=line.match(/^(?:studied|studies|went)(?:\s+(.+?))?\s+(?:at|to)\s+(.+)$/i))) { d.education.push(school(match[1],match[2])); continue; }
    if ((match=line.match(/^(?:works at|worked at|(?:previously |former )?(.+?) at)\s+(.+)$/i)) && (!active || facebook) && line.length<110) {
      d.experience.push(job(match[1],match[2])); continue;
    }
    const isHeading=line.startsWith('# ');
    if (isHeading) line=line.slice(2);
    const colon=line.indexOf(':');
    const heading=colon<0 ? line : line.slice(0,colon);
    const key=sectionFor(heading) || (isHeading ? 'extra' : '');
    if (key) {
      active=key;
      if (active==='extra') {
        extra={heading, description:''};
        d.extra.push(extra);
      }
      line=colon<0 ? '' : line.slice(colon+1).trim();
      if (!line) continue;
    }
    if (!active || active==='other') {
      const phone=line.match(/(?:\+?\d|\(\d)[\d .()-]{6,25}\d/);
      if (phone && !period.test(phone[0]) && phone[0].replace(/\D/g,'').length>=8) d.phone ||= phone[0];
      if (phone || line.includes('@') || validWebsite(line)) {
        const place=line.split(/[|·\u2022]/).map(clean).find(isPlace);
        if (place) d.location ||= place;
        continue;
      }
    }
    if (!active) header.push(line);
    else if (active==='extra') extra.description+=(extra.description ? '\n' : '')+line;
    else if (active!=='other') parts[active].push(line);
  }
  if (!d.name && header.length && header[0].length<=95 && !/^\d/.test(header[0])) {
    const [name,...rest]=splitFields(header.shift());
    d.name=name; if (rest.length) header.unshift(...rest);
  }
  if (!d.title && header[0] && header[0].length<=150 && (!isPlace(header[0]) || isRole.test(header[0])) && !/^from /i.test(header[0])) d.title=header.shift();
  if (!d.location && header[0] && (isPlace(header[0]) || (linkedin && header[0].length<70))) d.location=header.shift();
  d.summary=parts.summary.join('\n') || (facebook ? '' : header.join('\n'));
  d.extra=d.extra.filter(item=>item.description);
  d.skills=skillList(parts.skills.flatMap(s=>s.split(/[,;|·\u2022]/)));
  d.experience.push(...history(parts.experience,true,source==='LinkedIn PDF'));
  d.education.push(...history(parts.education,false,linkedin));
  return {data:d,source};
}

export async function parseImport(files=[],text='',mode='') {
  const selected = Array.from(files || []);
  if (selected.length>12 || selected.reduce((s,file)=>s+file.size,0)>25*MB) error('Choose up to 12 files totalling 25 MB or less. For large archives, select only your profile files.');
  const data=empty(), sources=new Set(), warnings=new Set();
  const add = ({data:d,source})=>{
    sources.add(source);
    if (source.startsWith('Facebook')) warnings.add('Only the name and career fields are imported from Facebook. Add contact details yourself and review each entry.');
    for (const key of Object.keys(data)) {
      if (Array.isArray(data[key])) {
        const shape = key==='experience' ? job() : key==='education' ? school() : {heading:'',description:''};
        for (const row of array(d[key])) {
          if (data[key].length>=MAX_ROWS) { warnings.add('Only the first 60 entries of each section were imported.'); break; }
          const fields=onlyFields(row,shape);
          if (Object.values(fields).some(Boolean)) data[key].push(fields);
        }
      } else if (key==='skills' && clean(d.skills)) {
        data.skills=skillList([data.skills,...clean(d.skills).split(',')]);
      } else if (!data[key]) data[key]=clean(d[key]);
      else if (clean(d[key]) && data[key]!==clean(d[key])) warnings.add('Where profiles differ, the first value is shown. Review before applying.');
    }
  };
  const parseText = (name,text)=>{
    if (/\.csv$/i.test(name)) return fromCSV(name,text);
    if (/\.json$/i.test(name)) return fromJSON(text,mode);
    return fromText(text,'Résumé text',mode);
  };
  if (clean(text)) {
    if (text.length>MAX_TEXT) error('Paste up to 100,000 characters at a time.');
    add(text.trimStart().startsWith('{') ? fromJSON(text,mode) : fromText(text,'text',mode));
  }
  for (const file of selected) {
    const ext=file.name.split('.').pop().toLowerCase();
    if (!file.size) error('An empty file was selected. Choose a file containing your profile.');
    if (ext!=='zip' && file.size>10*MB) error('Use a document of up to 10 MB or a ZIP of up to 25 MB.');
    if (ext==='pdf') add(fromText(await pdfText(file),'PDF'));
    else if (ext==='docx') add(fromText(docxText((await selectedMembers(file,true))[0].text),'Word document'));
    else if (ext==='zip') {
      for (const entry of await selectedMembers(file,false)) add(parseText(entry.name,entry.text));
    } else if (['json','txt','csv'].includes(ext)) {
      if (file.size>4*MB) error('Choose a smaller profile JSON, CSV or text file (up to 4 MB).');
      add(parseText(file.name,await file.text()));
    } else error('Choose a PDF, DOCX, TXT, JSON, CSV or ZIP file, or paste the text of your résumé.');
  }
  if (!Object.values(data).some(value=>value.length)) error('No résumé fields were found. Choose a supported profile or paste your résumé text.');
  if (sources.has('LinkedIn export') && !data.title) data.title=data.experience[0]?.role || '';
  if (!data.name) warnings.add('No full name was found. Add it in the editor.');
  if ([...sources].some(s=>/PDF|Word|text/.test(s))) warnings.add('Check the job titles, dates and section breaks against the original. Layouts can change during text extraction.');
  return {data,warnings:[...warnings],source:[...sources].join(' + ')};
}
