export function createStories({picture,safeMedia,safeVideo,show,hide}) {
  const byId=id=>document.getElementById(id);
  const dialog=byId('storyViewer'), media=byId('storyMedia'), rail=byId('shopStories');
  const progress=byId('storyProgress'), toggle=byId('storyPause');
  const previous=byId('storyPrevious'),next=byId('storyNext'),action=byId('storyAction');
  const seenKey='laquena-hogar-historias-v1',duration=7000;
  let history=[], slides=[], seen=new Set(), index=0, frame=0, elapsed=0, last=0, paused=false, touch=null;
  try {
    const stored=JSON.parse(localStorage.getItem(seenKey)||'[]');
    if(Array.isArray(stored))seen=new Set(stored.slice(-100));
  } catch {}
  function storyKey(story){
    let hash=2166136261;
    for(const char of [story.label,story.image,story.video].join('|'))hash=Math.imul(hash^char.charCodeAt(0),16777619);
    return String(hash>>>0);
  }
  function remember(key){
    seen.add(key);
    try{localStorage.setItem(seenKey,JSON.stringify([...seen].slice(-100)));}catch{}
    for(const tile of rail.querySelectorAll('[data-story-key]')){
      tile.classList.toggle('is-seen',seen.has(tile.dataset.storyKey));
    }
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;last=0;
  }
  function advance(){
    if(index+1<slides.length)render(index+1);
    else hide('storyViewer');
  }
  function tick(now){
    if(!dialog.open||paused||document.hidden){stop();return;}
    if(last)elapsed+=Math.min(100,now-last);
    last=now;
    progress.children[index]?.style.setProperty('--elapsed',Math.min(100,elapsed/duration*100)+'%');
    if(elapsed>=duration)advance();
    else frame=requestAnimationFrame(tick);
  }
  function setPaused(value){
    paused=value;stop();
    toggle.textContent=paused?'Reanudar':'Pausar';
    if(!paused && !document.hidden)frame=requestAnimationFrame(tick);
  }
  function render(position){
    stop();
    const story=slides[position];
    if(!story)return;
    index=position;elapsed=0;
    remember(story.key);
    byId('storyTitle').textContent=story.label;
    byId('storyPosition').textContent=`${index+1} de ${slides.length}`;
    previous.disabled=index===0;
    next.setAttribute('aria-label',index===slides.length-1?'Terminar historias':'Historia siguiente');
    action.hidden=!story.go;
    action.textContent=story.action||'Ver productos';
    action.onclick=()=>{hide('storyViewer');story.go?.();};
    progress.replaceChildren(...slides.map((_,i)=>{
      const segment=document.createElement('span');
      if(i<index)segment.style.setProperty('--elapsed','100%');
      return segment;
    }));
    media.replaceChildren();
    toggle.hidden=Boolean(story.video);
    if(story.video){
      const video=document.createElement('video');
      video.src=story.video;video.controls=true;video.playsInline=true;video.muted=true;
      if(story.image)video.poster=story.image;
      video.addEventListener('ended',advance);
      video.addEventListener('timeupdate',()=>{
        if(Number.isFinite(video.duration))progress.children[index]?.style.setProperty('--elapsed',100*video.currentTime/video.duration+'%');
      });
      video.addEventListener('error',()=>{
        if(!video.isConnected)return;
        const note=document.createElement('p');note.textContent='Este video no está disponible.';
        media.replaceChildren(...(story.image?[picture(story.image)]:[]),note);
      });
      media.replaceChildren(video);
      void video.play().catch(()=>{});
    }else{
      const image=picture(story.image,story.label);image.loading='eager';media.append(image);
      setPaused(matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  }
  toggle.onclick=()=>setPaused(!paused);
  previous.onclick=()=>render(index-1);
  next.onclick=advance;
  dialog.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLVideoElement)return;
    if(e.key==='ArrowLeft'&&index>0){e.preventDefault();render(index-1);}
    if(e.key==='ArrowRight'){e.preventDefault();advance();}
  });
  media.addEventListener('pointerdown',e=>{if(e.target.tagName==='IMG')touch=e.clientX;});
  media.addEventListener('pointerup',e=>{
    if(touch==null)return;
    const distance=e.clientX-touch;touch=null;
    if(distance<-35)advance();
    else if(distance>35&&index>0)render(index-1);
  });
  media.addEventListener('pointercancel',()=>{touch=null;});
  document.addEventListener('visibilitychange',()=>{
    if(!dialog.open)return;
    if(document.hidden){stop();media.querySelector('video')?.pause();}
    else if(!paused&&!media.querySelector('video'))frame=requestAnimationFrame(tick);
  });
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    stop();media.replaceChildren();touch=null;
  });
  return stories=>{
    history=stories.map(s=>({...s,image:safeMedia(s.image),video:safeVideo(s.video)}))
      .filter(s=>s.image||s.video).map(s=>({...s,key:storyKey(s)}));
    rail.replaceChildren(...history.map((story,i)=>{
      const tile=document.createElement('button');
      tile.type='button';tile.className='shop-story';tile.dataset.storyKey=story.key;
      tile.classList.toggle('is-seen',seen.has(story.key));
      tile.setAttribute('aria-label','Ver historia: '+story.label);
      const ring=document.createElement('span');ring.className='shop-story-round';
      ring.append(picture(story.image));
      const name=document.createElement('span');name.className='shop-story-label';name.textContent=story.label;
      tile.append(ring,name);
      tile.onclick=()=>{
        slides=history;show('storyViewer');render(i);
      };
      return tile;
    }));
    rail.hidden=history.length===0;
  };
}
