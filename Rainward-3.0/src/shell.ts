/** The Windows app around the page (tools/app/Rainward.cs), if there is one. It
 * opens the window, so the size of it is asked for here and not from the page. */
type Host={postMessage(word:string):void;addEventListener(kind:'message',heard:(e:{data:unknown})=>void):void}
const host=typeof window==='undefined'?undefined:(window as {chrome?:{webview?:Host}}).chrome?.webview
export const inApp=!!host
export const quit=()=>host?.postMessage('quit')
export const sized=(full:boolean)=>host?.postMessage(full?'full':'window')
/** F11 changes the window without the page. */
export const onSized=(heard:(full:boolean)=>void)=>host?.addEventListener('message',e=>{if(e.data==='full'||e.data==='window')heard(e.data==='full')})
