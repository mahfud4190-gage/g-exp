// No browser-local fallback: files must be online and accessible under server permissions.
if(!window.GEFiles?.put){
 const unavailable=async()=>{throw new Error('Document service is unavailable. Reload the page or contact an administrator.');};
 window.GEFiles={put:unavailable,get:unavailable,del:unavailable,download:unavailable,preview:unavailable,source:'Unavailable'};
}
