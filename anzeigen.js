(function openPreview() {
  const hint = document.getElementById('hinweis'), box=document.querySelector('main'),root=document.documentElement.dataset.base;
  const route=document.documentElement.dataset.route,storeId='pusteblume-designvorschau-1';
  const base64Bytes=text=>Uint8Array.from(atob(text),ch=>ch.charCodeAt(0));
  const readKey=s=>{
    const normalized=s.replace(/-/g,'+').replace(/_/g,'/');
    return base64Bytes(normalized+'='.repeat((4-normalized.length%4)%4));
  };
  async function render() {
    const params=new URLSearchParams(location.hash.slice(1)),key=params.get('ansicht')||sessionStorage.getItem(storeId);
    if(!key){hint.textContent='Öffnen Sie die Vorschau über den vollständigen Link, den Sie erhalten haben.';return;}
    const cryptoKey=await crypto.subtle.importKey('raw',readKey(key),'AES-GCM',false,['decrypt']);
    const file=await fetch(root+'ansicht.bin');
    if(!file.ok)throw Error('Das Vorschaupaket konnte nicht geladen werden.');
    const data=new Uint8Array(await file.arrayBuffer());
    const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},cryptoKey,data.slice(12));
    const bundle=JSON.parse(await new Response(new Blob([plaintext]).stream().pipeThrough(new DecompressionStream('gzip'))).text()),images={};
    const currentPage=bundle.pages[route];
    if(!currentPage)throw Error('Diese Seite fehlt in der Vorschau.');
    for(const [name,value] of Object.entries(bundle.images)){
      if(!currentPage.includes(name))continue;
      const type=name.endsWith('.png')?'image/png':name.endsWith('.jpg')?'image/jpeg':'image/webp';
      images[name]=URL.createObjectURL(new Blob([base64Bytes(value)],{type}));
    }
    const head=currentPage.replace(/(?:\.{1,2}\/)media\/([\w.-]+)/g,(all,name)=>images[name]||all)
      .replace(/<link rel="stylesheet" href="[^"]*design\.css">/,()=>'<style>'+bundle.css+'</style>')
      .replace(/<script type="module" src="[^"]*bedienung\.js"><\/script>/,()=>'<script type="module">'+bundle.js+'<\/script>');
    window.__pusteblumeFotos=images;
    sessionStorage.setItem(storeId,key);
    const target=params.has('ansicht')?(params.get('ziel')||''):decodeURIComponent(location.hash.slice(1));
    document.open();document.write(head);document.close();
    function showShareLink(section) {
      const fragment=new URLSearchParams({ansicht:key});
      if(section)fragment.set('ziel',section);
      history.replaceState(null,'',location.pathname+location.search+'#'+fragment.toString());
    }
    showShareLink(target);
    if(target)window.addEventListener('load',()=>document.getElementById(target)?.scrollIntoView(),{once:true});
    window.addEventListener('hashchange',()=>{
      const fragment=location.hash.slice(1);
      if(!fragment.startsWith('ansicht='))showShareLink(decodeURIComponent(fragment));
    });
  }
  render().catch(()=>{hint.textContent='Die Vorschau lässt sich mit diesem Link gerade nicht öffnen. Bitte rufen Sie den vollständigen Freigabelink erneut auf.';box.setAttribute('aria-busy','false');});
})();