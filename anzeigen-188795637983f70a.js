(async function openPreview(){
  const shell=document.documentElement,hint=document.querySelector('#hinweis');
  const {base,route,build}=shell.dataset,storeId='pusteblume-designvorschau-1';
  const params=new URLSearchParams(location.hash.slice(1));
  let key=params.get('ansicht');if(!key){try{key=sessionStorage.getItem(storeId)}catch{}}
  const failed=message=>{hint.textContent=message;hint.closest('main')?.setAttribute('aria-busy','false')};
  if(!key){failed('Öffnen Sie die Vorschau über den vollständigen Link, den Sie erhalten haben.');return}
  try{
    const code=key.replace(/-/g,'+').replace(/_/g,'/');
    const raw=Uint8Array.from(atob(code+'='.repeat((4-code.length%4)%4)),c=>c.charCodeAt(0));
    const cryptoKey=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
    async function read(name){
      if(!/^[a-z]+-[a-f0-9]{16,20}\.bin$/.test(name))throw Error('Datei fehlt');
      const response=await fetch(base+name,{credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error('Datei fehlt');
      const b=new Uint8Array(await response.arrayBuffer());
      return crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},cryptoKey,b.slice(12));
    }
    const zipped=await read('stand-'+build+'.bin');
    const stream=new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bundle=await new Response(stream).json();
    let page=bundle.pages[route];
    if(!page)throw Error('Seite fehlt');
    const cache=new Map();
    function asset(file,type){
      if(!cache.has(file))cache.set(file,read(file)
        .then(data=>URL.createObjectURL(new Blob([data],{type})))
        .catch(err=>{cache.delete(file);throw err}));
      return cache.get(file);
    }
    if(route==='pension'){
      window.__pusteblumeFilm=()=>asset(bundle.film,'video/mp4').catch(()=>null);
      window.__pusteblumeGaleriebild=(_,name)=>asset(bundle.gallery[name],'image/jpeg');
    }
    const urls={},wide='media/wittstock-panorama.webp',normal='media/wittstock.webp';
    const used=Object.keys(bundle.images).filter(name=>page.includes(name));
    await Promise.all(used.filter(n=>n!==wide).map(async name=>{
      const type=name.endsWith('.png')?'image/png':name.endsWith('.svg')?'image/svg+xml':/\.jpe?g$/.test(name)?'image/jpeg':'image/webp';
      urls[name]=await asset(bundle.images[name],type);
    }));
    if(used.includes(wide))urls[wide]=urls[normal]||await asset(bundle.images[normal],'image/webp');
    page=page.replace(/(?:media|medien)\/[\w.-]+\.(?:png|webp|jpe?g|svg)\b/g,match=>urls[match]||match)
      .replace(/<link rel="stylesheet" href="(?:\.\/)?([\w.-]+\.css)">/g,(_,name)=>'<style>'+bundle.styles[name]+'</style>')
      .replace(/<script\b[^>]*\bsrc="(?:\.\/)?([\w.-]+\.js)"[^>]*><\/script>/g,(_,name)=>'<script type="module">'+bundle.scripts[name].replace(/<\/script/gi,'<\\/script')+'<\/script>');
    try{sessionStorage.setItem(storeId,key)}catch{}
    const target=params.has('ansicht')?(params.get('ziel')||''):decodeURIComponent(location.hash.slice(1));
    document.open();document.write(page);document.close();
    if(used.includes(wide)){
      const desktop=matchMedia('(min-width: 900px)');
      async function upgrade(){
        if(!desktop.matches)return;
        try{
          const url=await asset(bundle.images[wide],'image/webp');
          for(const el of document.querySelectorAll('picture source'))if(el.srcset===urls[wide])el.srcset=url;
          desktop.removeEventListener('change',upgrade);
        }catch{}
      }
      desktop.addEventListener('change',upgrade);upgrade();
    }
    function share(id){
      const fragment=new URLSearchParams({ansicht:key});if(id)fragment.set('ziel',id);
      history.replaceState(null,'',location.pathname+location.search+'#'+fragment.toString());
    }
    share(target);
    if(target){
      const scroll=()=>document.getElementById(target)?.scrollIntoView();
      if(document.readyState==='complete')requestAnimationFrame(scroll);else window.addEventListener('load',scroll,{once:true});
    }
    window.addEventListener('hashchange',()=>{const hash=location.hash.slice(1);if(!hash.startsWith('ansicht='))share(decodeURIComponent(hash))});
  }catch{failed('Die Vorschau lässt sich mit diesem Link gerade nicht öffnen. Bitte rufen Sie den vollständigen Freigabelink erneut auf.')}
})();
