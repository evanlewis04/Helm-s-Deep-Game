// Each take is a playable deployment. first/end are a half-open frame range.
// There is one picture per command tick, except during an open picker.
module.exports=[
  {"key":"rain-warden","phase":"rain","role":"warden","skipSeconds":5.2,"frames":180,"pick":"none","first":0,"end":180},
  {"key":"wall-raider","phase":"wall","role":"raider","skipSeconds":0,"frames":315,"pick":"none","first":0,"end":306},
  {"key":"wall-warden","phase":"wall","role":"warden","skipSeconds":21.4,"frames":288,"pick":"kesh","first":0,"end":268},
  {"key":"vault","phase":"wall","role":"warden","skipSeconds":38.23,"frames":168,"pick":"kesh","first":68,"end":168},
  {"key":"fuse-raider","phase":"fuse","role":"raider","skipSeconds":0,"frames":225,"pick":"none","first":0,"end":210},
  {"key":"fuse-warden","phase":"fuse","role":"warden","skipSeconds":0,"frames":159,"pick":"none","first":0,"end":159},
  {"key":"breach-warden","phase":"breach","role":"warden","skipSeconds":0,"frames":630,"pick":"tor","first":0,"end":623},
  {"key":"sortie-serin","phase":"sortie","role":"serin","skipSeconds":1.8,"frames":456,"pick":"none","first":0,"end":435},
  {"key":"dawn-warden","phase":"dawn","role":"warden","skipSeconds":0,"frames":330,"pick":"none","first":0,"end":330}
]

