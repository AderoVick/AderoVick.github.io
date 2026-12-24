// Only requests made here are explicit downloads of public résumé files.
// Profile links are parsed locally. They never go through a scraping service.
export function readLink(value,source='file'){
  let text=value.trim();
  if(!text)return null;
  if(source==='linkedin'&&/^[\p{L}\p{N}_-]{2,130}$/u.test(text))text='linkedin.com/in/'+text;
  if(source==='facebook'&&/^[a-z0-9.]+$/i.test(text)&&!text.endsWith('.com'))text='facebook.com/'+text;
  if(!text.includes('://'))text='https://'+text;
  let url;
  try{url=new URL(text)}catch{throw Error('Enter a complete HTTPS link.')}
  if(url.protocol!=='https:'||url.username||url.password||url.port||/\s/.test(text)||text.length>2048)throw Error('Use an HTTPS link with no spaces, account credentials or custom port.');
  const domain=url.hostname.toLowerCase(),path=url.pathname;
  const service=domain==='linkedin.com'||domain.endsWith('.linkedin.com')?'linkedin':domain==='facebook.com'||domain.endsWith('.facebook.com')?'facebook':'file';
  if(source!=='file'&&source!==service)throw Error('Use a '+(source==='linkedin'?'LinkedIn':'Facebook')+' profile URL, or choose Import file for a public document link.');
  if(service==='linkedin'){
    const match=/^\/in\/([^/]+)\/?$/i.exec(path);
    if(!match||!/^[\p{L}\p{M}\p{N}_-]{2,130}$/u.test(decodeURIComponent(match[1])))throw Error('Use your personal profile link, such as linkedin.com/in/your-name.');
    return {service,url:'https://www.linkedin.com/in/'+match[1]+'/'};
  }
  if(service==='facebook'){
    const id=url.searchParams.get('id');
    if(path==='/profile.php'&&/^\d{4,24}$/.test(id))return {service,url:'https://www.facebook.com/profile.php?id='+id};
    const match=/^\/([a-z\d.]{3,90})\/?$/i.exec(path);
    if(!match||/^(?:login|share|sharer|groups|pages|stories|watch|messages|settings|help|marketplace|events|reel|[a-z]+\.php)$/i.test(match[1]))throw Error('Use a personal facebook.com profile link.');
    return {service,url:'https://www.facebook.com/'+match[1]};
  }
  const ext=path.match(/\.(pdf|docx|txt|json|csv)$/i)?.[1].toLowerCase();
  if(!ext||url.search||url.hash||!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)||/\.(?:local|internal|lan|localhost|home|test|invalid|onion)$/i.test(domain))throw Error('Use a direct public HTTPS link ending in .pdf, .docx, .json, .csv or .txt with no sign-in, tokens or query string.');
  return {service,url:url.href,ext};
}
export async function downloadResume(link){
  if(!link||link.service!=='file')throw Error('Choose a document link.');
  const max=(['docx','pdf'].includes(link.ext)?10:4)*1024*1024;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
  try{
    const response=await fetch(link.url,{method:'GET',mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal});
    if(!response.ok||!response.body||/html|xml(?!formats)/i.test(response.headers.get('content-type')||'')&&!['docx'].includes(link.ext))throw Error();
    if(Number(response.headers.get('content-length'))>max)throw Error();
    const reader=response.body.getReader(),chunks=[];
    let length=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>max){await reader.cancel();throw Error()}
      chunks.push(value);
    }
    if(!length)throw Error();
    return new File(chunks,link.url.split('/').at(-1));
  }catch{throw Error('Could not read that link. It must allow browser downloads from this site, have no redirects and meet the file size limit. Download the file yourself and choose Import file instead.')}
  finally{clearTimeout(timer)}
}
