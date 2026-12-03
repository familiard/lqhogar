(() => {
  const banner=document.getElementById('lq-install-banner');
  let prompt=null;
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();prompt=event;
    if(!sessionStorage.getItem('lq-install-dismissed'))banner.hidden=false;
  });
  window.addEventListener('appinstalled',()=>{prompt=null;banner.hidden=true});
  document.getElementById('lq-install-close').onclick=()=>{
    banner.hidden=true;
    try{sessionStorage.setItem('lq-install-dismissed','1')}catch{}
  };
  document.getElementById('lq-install-now').onclick=async()=>{
    if(!prompt)return;
    await prompt.prompt();
    prompt=null;banner.hidden=true;
  };
})();
