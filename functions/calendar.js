const crypto=require('node:crypto');
const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
function fold(s){let out='',n=0;for(const c of s){const b=Buffer.byteLength(c);if(n+b>75){out+='\r\n ';n=1}out+=c;n+=b}return out}
function calendar(items,uid,now=new Date()){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam'}).format(now);
 const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Huize Chaos//Werkrooster//NL','CALSCALE:GREGORIAN','X-WR-CALNAME:Werkrooster HC','BEGIN:VTIMEZONE','TZID:Europe/Amsterdam','BEGIN:STANDARD','DTSTART:19701025T030000','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','TZOFFSETFROM:+0200','TZOFFSETTO:+0100','END:STANDARD','BEGIN:DAYLIGHT','DTSTART:19700329T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','TZOFFSETFROM:+0100','TZOFFSETTO:+0200','END:DAYLIGHT','END:VTIMEZONE'];
 const seen=new Set();for(const e of items){if(e.category!=='work'||e.type!=='appointment'||e.personUid!==uid||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||e.date<today||![e.time,e.endTime].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t||'')))continue;const d=new Date(e.date+'T12:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==e.date)continue;const id=crypto.createHash('sha256').update(uid+'|'+(e.localId||e.id)).digest('hex');if(seen.has(id))continue;seen.add(id);if(e.endTime<=e.time)d.setUTCDate(d.getUTCDate()+1);const fmt=(date,time)=>date.replace(/-/g,'')+'T'+time.replace(':','')+'00';lines.push('BEGIN:VEVENT','UID:'+id+'@huize-chaos','DTSTAMP:'+stamp,'DTSTART;TZID=Europe/Amsterdam:'+fmt(e.date,e.time),'DTEND;TZID=Europe/Amsterdam:'+fmt(d.toISOString().slice(0,10),e.endTime),'SUMMARY:'+esc(e.title||'Werkdienst'),'TRANSP:OPAQUE','END:VEVENT')}
 return lines.map(fold).join('\r\n')+'\r\nEND:VCALENDAR\r\n';
}
module.exports={calendar};
