/** The same build can receive its local texture and portrait URLs from a portable HTML file. */
export const portable=location.protocol==='file:'
const files=(globalThis as typeof globalThis & {__rainwardFiles?:Record<string,string>}).__rainwardFiles
export function asset(key:string){return files?.[key]??key}

