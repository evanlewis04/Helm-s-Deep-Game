/** The graphics chip as a player would name it, and whether it is the small one
 * inside the processor. A laptop often has a faster chip that the browser does
 * not use, and only Windows can change that. */
export function chip(adapter:string){
 let name=/ANGLE \([^,]*, *(.*?)(?: \(0x|,| Direct3D| OpenGL|\)$)/.exec(adapter)?.[1]??adapter
 name=name.replace(/\((?:R|TM|C)\)/gi,'').replace(/^ANGLE Metal Renderer: /,'').replace(/ Laptop GPU$/,'').replace(/\s+/g,' ').trim()
 if(/^[a-z]+$/.test(name))name=name==='amd'?'AMD':name==='nvidia'?'NVIDIA':name[0].toUpperCase()+name.slice(1)
 return {name,shared:/\bintel\b/i.test(name)&&!/\barc\b.*\b[AB]\d{3}/i.test(name)||/^AMD Radeon(?: Vega \d+)?(?: Graphics)?$/i.test(name)}
}
