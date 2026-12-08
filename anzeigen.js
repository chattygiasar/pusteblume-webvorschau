(async function openPreview() {
  const html=document.documentElement,hint=document.getElementById('hinweis');
  const root=html.dataset.base,route=html.dataset.route,build=html.dataset.build,storeId='pusteblume-designvorschau-1';
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const params=new URLSearchParams(location.hash.slice(1));
  let key=params.get('ansicht'); if(!key){try{key=sessionStorage.getItem(storeId);}catch{}}
  if(!key){hint.textContent='Öffnen Sie die Vorschau über den vollständigen Link, den Sie erhalten haben.';return;}
  try {
    const normal=key.replace(/-/g,'+').replace(/_/g,'/');
    const cryptoKey=await crypto.subtle.importKey('raw',bytes(normal+'='.repeat((4-normal.length%4)%4)),'AES-GCM',false,['decrypt']);
    async function readEncrypted(name) {
      const response=await fetch(root+name+'?v='+encodeURIComponent(build),{cache:'no-cache'});
      if(!response.ok)throw Error('Datei fehlt');
      const b=new Uint8Array(await response.arrayBuffer());
      return crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},cryptoKey,b.slice(12));
    }
    const zipped=await readEncrypted('ansicht.bin');
    const stream=new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bundle=JSON.parse(await new Response(stream).text()),page=bundle.pages[route];
    if(!page)throw Error('Seite fehlt');
    const images={};
    for(const [name,value] of Object.entries(bundle.images)) {
      if(!page.includes(name))continue;
      const mime=name.endsWith('.png')?'image/png':/\.jpe?g$/.test(name)?'image/jpeg':'image/webp';
      images[name]=URL.createObjectURL(new Blob([bytes(value)],{type:mime}));
    }
    window.__pusteblumeFotos=images;
    if(route==='pension' && /^pensionsfilm-[0-9a-f]{16}\.bin$/.test(bundle.filmFile)) {
      let film;
      window.__pusteblumeFilm=()=>film ||= readEncrypted(bundle.filmFile).then(data=>URL.createObjectURL(new Blob([data],{type:'video/mp4'})));
    }
    const source=page.replace(/(?:\.{1,2}\/)media\/([\w.-]+)/g,(all,name)=>images[name]||all)
      .replace(/<link rel="stylesheet" href="[^"]*design\.css">/,()=>'<style>'+bundle.css+'</style>')
      .replace(/<script type="module" src="[^"]*bedienung\.js"><\/script>/,()=>'<script type="module">'+bundle.js+'<\/script>');
    try{sessionStorage.setItem(storeId,key);}catch{}
    const target=params.has('ansicht')?(params.get('ziel')||''):decodeURIComponent(location.hash.slice(1));
    document.open();document.write(source);document.close();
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
