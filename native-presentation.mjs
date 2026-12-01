// Called after the native keyboard resizes the WebView. Do not scroll the
// document for toolbar buttons, selects, or a field inside a closed dialog.
export function revealNativeEditor(document){
 const field=document.activeElement;
 if(!field?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable="true"]')||field.disabled||field.closest?.('dialog:not([open])'))return false;
 field.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
 return true;
}
