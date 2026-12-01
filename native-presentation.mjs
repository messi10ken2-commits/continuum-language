// Called after the native keyboard resizes the WebView. Do not scroll the
// document for toolbar buttons, selects, or a field inside a closed dialog.
export function revealNativeEditor(document){
 const field=document.activeElement;
 if(!field?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable="true"]')||field.disabled||field.closest?.('dialog:not([open])'))return false;
 field.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
 return true;
}

// HUD text changes are frequent in World. Only surface/dialog changes can
// change the status-bar theme; never measure layout for ordinary HUD updates.
export function statusSurfaceChanged(records){
 const selector='.immersive-conversation-room,.cw-world';
 const containsSurface=node=>node?.nodeType===1&&(node.matches?.(selector)||!!node.querySelector?.(selector));
 return records.some(record=>record.type==='attributes'
  ?containsSurface(record.target)
  :[...record.addedNodes,...record.removedNodes].some(containsSurface));
}
