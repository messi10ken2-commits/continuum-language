// Visual feedback only: browser/React retain ownership of activation, scrolling,
// focus, text selection, and gestures. No delayed clicks or global touch capture.
export function springStep(value,velocity,target,seconds,response=.14){
 const omega=2/response,offset=value-target,decay=Math.exp(-omega*seconds);
 const carried=velocity+omega*offset;
 return {value:target+(offset+carried*seconds)*decay,velocity:(velocity-omega*carried*seconds)*decay};
}

export function installTactileInterface(doc){
 const view=doc.defaultView;
 if(!view)return ()=>{};
 const reduced=view.matchMedia('(prefers-reduced-motion: reduce)');
 const states=new Map(),pointers=new Map();let frame=null,last=null,keyboard=null;
 const control=target=>{
  const element=target?.closest?.('button,a[href],summary,[role="button"]');
  if(!element?.closest('.continuum-ui,.native-privacy-sheet')||element.closest('.cw-world,canvas,[data-tactile="off"]')||element.matches(':disabled,[aria-disabled="true"]'))return null;
  // Studio cards use a transparent overlay button. Move the visible card,
  // while leaving activation and accessibility on the original button.
  return element.matches('.studio-choice-open')?element.closest('.studio-choice')||element:element;
 };
 const restore=element=>{element.removeAttribute('data-ui-pressed');element.removeAttribute('data-ui-touch');element.style.removeProperty('--ui-touch-scale');};
 const tick=time=>{
  frame=null;const dt=last===null?1/60:Math.min((time-last)/1000,.05);last=time;
  let moving=false;
  for(const [element,state] of states){
   if(!element.isConnected){states.delete(element);restore(element);continue;}
   const next=springStep(state.value,state.velocity,state.target,dt);Object.assign(state,next);
   element.style.setProperty('--ui-touch-scale',String(state.value));
   if(Math.abs(state.value-state.target)>.0001||Math.abs(state.velocity)>.001)moving=true;
   else if(state.target===1){states.delete(element);restore(element);}
  }
  if(moving)frame=view.requestAnimationFrame(tick);else last=null;
 };
 const setPressed=(element,pressed)=>{
  if(!element)return;
  if(pressed)element.setAttribute('data-ui-pressed','');else element.removeAttribute('data-ui-pressed');
  // A preference change can precede delivery of the cached MediaQueryList change event.
  // Query the current preference for each press; the listener still clears ongoing motion.
  if(view.matchMedia('(prefers-reduced-motion: reduce)').matches){states.delete(element);restore(element);if(pressed)element.setAttribute('data-ui-pressed','');return;}
  let state=states.get(element);
  if(!state){if(!pressed)return;state={value:1,velocity:0,target:1};states.set(element,state);}
  // Re-target the same state: rapid presses inherit position AND velocity.
  state.target=pressed ? .975 : 1;element.setAttribute('data-ui-touch','');
  if(frame===null){last=null;frame=view.requestAnimationFrame(tick);}
 };
 const release=id=>{const press=pointers.get(id);if(press){pointers.delete(id);setPressed(press.element,false);}};
 const down=event=>{
  if(event.button!==0||event.isPrimary===false)return;
  const element=control(event.target);if(!element)return;
  release(event.pointerId);pointers.set(event.pointerId,{element,x:event.clientX,y:event.clientY});setPressed(element,true);
 };
 const move=event=>{
  const press=pointers.get(event.pointerId);if(!press)return;
  if(Math.hypot(event.clientX-press.x,event.clientY-press.y)>10)release(event.pointerId);
 };
 const up=event=>release(event.pointerId);
 const keydown=event=>{
  if(event.repeat||!['Enter',' '].includes(event.key))return;
  const element=control(event.target);if(!element)return;
  // Space scrolls links; it does not activate them.
  if(event.key===' '&&element.matches('a[href]'))return;
  if(keyboard&&keyboard!==element)setPressed(keyboard,false);
  keyboard=element;setPressed(element,true);
 };
 const keyup=event=>{if(['Enter',' '].includes(event.key)&&keyboard){setPressed(keyboard,false);keyboard=null;}};
 const focusout=event=>{if(keyboard&&keyboard===control(event.target)){setPressed(keyboard,false);keyboard=null;}};
 const reset=()=>{
  pointers.clear();keyboard=null;
  if(frame!==null)view.cancelAnimationFrame(frame);frame=null;last=null;
  for(const element of states.keys())restore(element);states.clear();
  doc.querySelectorAll('[data-ui-pressed],[data-ui-touch]').forEach(restore);
 };
 const motionChange=()=>{
  if(frame!==null)view.cancelAnimationFrame(frame);frame=null;last=null;
  for(const element of states.keys())restore(element);states.clear();
  // Changing accessibility preferences must not swallow a current press.
  for(const {element} of pointers.values())setPressed(element,true);
  if(keyboard)setPressed(keyboard,true);
 };
 const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,keydown,keyup,focusout,visibilitychange:reset};
 for(const [name,fn] of Object.entries(events))doc.addEventListener(name,fn,{capture:true,passive:true});
 view.addEventListener('blur',reset);view.addEventListener('pagehide',reset);reduced.addEventListener('change',motionChange);
 return ()=>{reset();for(const [name,fn] of Object.entries(events))doc.removeEventListener(name,fn,true);view.removeEventListener('blur',reset);view.removeEventListener('pagehide',reset);reduced.removeEventListener('change',motionChange);};
}
