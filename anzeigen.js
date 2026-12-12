(async function openPreview() {
  const html=document.documentElement,hint=document.getElementById('hinweis');
  const root=html.dataset.base,route=html.dataset.route,build=html.dataset.build,storeId='pusteblume-designvorschau-1';
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const params=new URLSearchParams(location.hash.slice(1));
  let key=params.get('ansicht'); if(!key){try{key=sessionStorage.getItem(storeId);}catch{}}
  if(!key){hint.textContent='Öffnen Sie die Vorschau über den vollständigen Link, den Sie erhalten haben.';return;}
  try {
    const normal=key.replace(/-/g,'+').replace(/_/g,'/');
    const cryptoKey=crypto.subtle.importKey('raw',bytes(normal+'='.repeat((4-normal.length%4)%4)),'AES-GCM',false,['decrypt']);
    let token;
    function assetToken(){
      if(!token)token=(async()=>{
        const raw=bytes(normal+'='.repeat((4-normal.length%4)%4));
        const signing=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign']);
        const signature=await crypto.subtle.sign('HMAC',signing,new TextEncoder().encode('pusteblume-preview-files-v1:read'));
        return btoa(String.fromCharCode(...new Uint8Array(signature))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
      })();
      return token;
    }
    const assetHost='https://pusteblume-brett-vorschau.kleeffekt.chatgpt.site/freigabe/';
    async function readEncrypted(name) {
      const protectedFile=html.dataset.speicher==='vorschau' && (
        [html.dataset.portal,html.dataset.contact,html.dataset.pension].includes(name)||/^foto-[a-f0-9]{16}\.bin$/.test(name));
      const response=protectedFile?await fetch(assetHost+name,{headers:{Authorization:'Bearer '+await assetToken()},credentials:'omit',referrerPolicy:'no-referrer'}):
        await fetch(root+name+'?v='+encodeURIComponent(name==='ansicht.bin'?build+'-marke-20261211':build));
      const decryptionKey=await cryptoKey;
      if(!response.ok)throw Error('Datei fehlt');
      const b=new Uint8Array(await response.arrayBuffer());
      return crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},decryptionKey,b.slice(12));
    }
    let filmUrl;
    const filmFile=html.dataset.film;
    if(route==='pension' && /^pensionsfilm-[0-9a-f]{16}\.bin$/.test(filmFile)) {
      let film;
      window.__pusteblumeFilm=()=>film ||= readEncrypted(filmFile)
        .then(data=>filmUrl=URL.createObjectURL(new Blob([data],{type:'video/mp4'})))
        .catch(()=>{film=null;return null;});
    }
    async function readBundle(file) {
      const zipped=await readEncrypted(file);
      const stream=new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
      return JSON.parse(await new Response(stream).text());
    }
    const [bundle,patch]=await Promise.all([readBundle('ansicht-129dd8b5551d.bin'),readBundle('stand-d53d6764800a.bin')]);
    Object.assign(bundle.pages,patch.pages);Object.assign(bundle.images,patch.images);bundle.css=patch.css;bundle.js=patch.js;
    const pensionFile=html.dataset.pension;
    const pension=route==='pension' && /^pension-[0-9a-f]{16}\.bin$/.test(pensionFile) ? await readBundle(pensionFile) : null;
    let page=pension?.page || bundle.pages[route];
    const contactFile=html.dataset.contact;
    if(['','meyenburg','tagespflege'].includes(route) && /^anfrage-[0-9a-f]{12}\.bin$/.test(contactFile)){
      const contact=await readBundle(contactFile);
      const start=bundle.js.indexOf('function startForm()'),end=bundle.js.indexOf('function startStayPhotos()',start);
      if(start<0||end<0)throw Error('Formular fehlt');
      bundle.js=bundle.js.slice(0,start)+contact.script+'\n'+bundle.js.slice(end);
      page=page.replace('id="kontaktformular"', 'id="kontaktformular" data-board-endpoint="'+contact.endpoint+'"');
    }
    if(pension){
      const start=bundle.js.indexOf('function startStayPhotos()'),end=bundle.js.indexOf('\nstartPensionPost();',start);
      if(start<0 || end<0)throw Error('Galerie fehlt');
      bundle.js=bundle.js.slice(0,start)+pension.js+bundle.js.slice(end+'\nstartPensionPost();'.length);
      bundle.css+='\n'+pension.css;
      const cache=new Map();
      window.__pusteblumeGaleriebild=(_,name)=>{
        const file=pension.photos[name];
        if(!/^foto-[0-9a-f]{16}\.bin$/.test(file))throw Error('Unbekanntes Foto');
        if(!cache.has(file))cache.set(file,readEncrypted(file).then(data=>URL.createObjectURL(new Blob([data],{type:'image/jpeg'}))).catch(error=>{cache.delete(file);throw error;}));
        return cache.get(file);
      };
    }
    if(!page)throw Error('Seite fehlt');
    const images={};
    for(const [name,value] of Object.entries(bundle.images)) {
      if(!page.includes(name))continue;
      const mime=name.endsWith('.png')?'image/png':/\.jpe?g$/.test(name)?'image/jpeg':'image/webp';
      images[name]=URL.createObjectURL(new Blob([bytes(value)],{type:mime}));
    }
    window.__pusteblumeFotos=images;
    if(route==='') images['wittstock-panorama.webp']=images['wittstock.webp'];
    const source=page.replace(/(?:\.{1,2}\/)media\/([\w.-]+)/g,(all,name)=>images[name]||all)
      .replace(/(<video\b[^>]*\bid="stay-film") data-stay-src="[^"]+"/,(_,tag)=>filmUrl?tag+' data-stay-src="'+filmUrl+'"':tag)
      .replace(/<link rel="stylesheet" href="[^"]*design\.css">/,()=>'<style>'+bundle.css+'</style>')
      .replace(/<script type="module" src="[^"]*bedienung\.js"><\/script>/,()=>'<script type="module">'+bundle.js+'<\/script>');
    try{sessionStorage.setItem(storeId,key);}catch{}
    const target=params.has('ansicht')?(params.get('ziel')||''):decodeURIComponent(location.hash.slice(1));
    document.open();document.write(source);document.close();
    if(route===''){
      const desktop=matchMedia('(min-width: 900px)');
      async function upgrade(){if(!desktop.matches)return;try{const data=await readEncrypted('bild-e63eccf85817.bin');const source=document.querySelector('.hero-witt picture source');if(source)source.srcset=URL.createObjectURL(new Blob([data],{type:'image/webp'}));desktop.removeEventListener('change',upgrade)}catch{}}
      desktop.addEventListener('change',upgrade);upgrade();
    }
    function share(id){
      const fragment=new URLSearchParams({ansicht:key});if(id)fragment.set('ziel',id);
      history.replaceState(null,'',location.pathname+location.search+'#'+fragment.toString());
    }
    share(target);
    if(target) {
      const scroll=()=>document.getElementById(target)?.scrollIntoView();
      if(document.readyState==='complete')requestAnimationFrame(scroll);else window.addEventListener('load',scroll,{once:true});
    }
    window.addEventListener('hashchange',()=>{const hash=location.hash.slice(1);if(!hash.startsWith('ansicht='))share(decodeURIComponent(hash));});
  }catch{hint.textContent='Die Vorschau lässt sich mit diesem Link gerade nicht öffnen. Bitte rufen Sie den vollständigen Freigabelink erneut auf.';document.querySelector('main')?.setAttribute('aria-busy','false');}
})();

