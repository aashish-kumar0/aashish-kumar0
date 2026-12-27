import { createHash } from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
async function get(url,file){
 if(process.argv.includes('--fixture')) return fs.readFileSync('../'+file,'utf8')
 const res=await fetch(url,{signal:AbortSignal.timeout(30000)})
 assert(res.ok,file+' HTTP '+res.status)
 return res.text()
}
const [raw,html]=await Promise.all([
 get('https://api.codolio.com/profile?userKey=aashishkr','data'),
 get('https://github.com/users/aashish-kumar0/contributions','gh')
])
const profiles=JSON.parse(raw).data.platformProfiles.platformProfiles
const names={leetcode:'LeetCode',codestudio:'Code360',geeksforgeeks:'GeeksforGeeks',codeforces:'Codeforces',hackerrank:'HackerRank'}
const platforms=Object.entries(names).map(([key,name])=>{
 const value=profiles.find(p=>p.platform===key).totalQuestionStats.totalQuestionCounts
 assert(Number.isInteger(value)&&value>=0)
 return [null,name,value]
})
const count=arr=>arr.reduce((s,x)=>s+Number(x[2]),0)
const solved=count(platforms)
const contests=key=>profiles.find(p=>p.platform===key).contestActivityStats.contestActivityList.sort((a,b)=>a.contestDate-b.contestDate)
const leet=contests('leetcode'),forces=contests('codeforces')
const ratings=leet.map(c=>c.rating)
const lc=ratings.at(-1),cf=forces.at(-1).rating,n=leet.length,m=forces.length
assert(n>=2 && ratings.every(Number.isFinite) && Number.isFinite(cf))
const {contestName:title,rank:position}=leet.at(-1)
const rank=position.toLocaleString('en-US'),delta=lc-ratings.at(-2)
const tips=new Map([...html.matchAll(/<tool-tip [^>]*for="([^"]+)"[^>]*>(No|[\d,]+) contributions? on/g)].map(([,id,v])=>[id,v==='No'?0:Number(v.replaceAll(',',''))]))
const b=[...html.matchAll(/data-date="([\d-]+)"[^>]*id="([^"]+)"/g)].map(([,day,id])=>[null,day,tips.get(id)]).sort((x,y)=>x[1].localeCompare(y[1]))
assert(b.length>=365 && b.length<=371)
// GitHub may include activity in its yearly total that is absent from daily cells.
assert(Number.isFinite(count(b)))
const contributions=Number(html.match(/([\d,]+)\s+contributions?\s+in the last year/)[1].replaceAll(',',''))
const days=new Map()
for(const p of profiles){
 for(const [stamp,v] of Object.entries(p.dailyActivityStatsResponse?.submissionCalendar??{})){
  assert(Number.isInteger(v)&&v>=0)
  if(v) days.set(+stamp,(days.get(+stamp)||0)+v)
 }
}
const active=days.size
assert(active>0)
let best=0,current=0,last
for(const t of [...days.keys()].sort((x,y)=>x-y)){
 current=t-last===86400?current+1:1
 best=Math.max(best,current)
 last=t
}
const today=Math.floor(Date.now()/86400000)*86400
if(today-last>86400) current=0
const a=Array.from({length:184},(_,i)=>{
 const t=today-(183-i)*86400
 return [null,new Date(t*1000).toISOString().slice(0,10),days.get(t)||0]
})
const sum=count(a)
console.log({solved,active,best,current,sum,contributions})
const date=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const end=date(a.at(-1)[1])
const num=v=>Number(v).toLocaleString('en-US')
const peak=Math.max(...ratings)
const readme=fs.readFileSync('README.md','utf8')
const image=/!\[.*?\]\(\.\/(coding-activity(?:-[a-f0-9]{16})?\.svg)\)/
const previous=readme.match(image)[1]
let svg=fs.readFileSync(previous,'utf8')
function label(x,y,value){
 const re=new RegExp('(<text x="'+x+'" y="'+y+'"[^>]*>)[^<]*')
 assert(re.test(svg))
 svg=svg.replace(re,(_,tag)=>tag+value)
}
label(745,39,end.toUpperCase())
;[solved,active,best,current,+n + +m].forEach((v,i)=>label(32+179*i,100,v))
label(32,184,sum+' submissions')
label(32,208,date(a[0][1])+' – '+end)
label(516,237,num(lc))
label(670,233,'Peak '+num(peak)+'   /   '+n+' contests')
label(805,382,end.split(' ').slice(1).join(' '))
label(640,461,contributions+' contributions in the last year')
function grid(arr,x,y,colors){
 const offset=new Date(arr[0][1]).getUTCDay()
 const bins={}
 arr.forEach(([,d,v],i)=>{
 const j=i+offset,col=Math.floor(j/7),k=+v===0?0:v<3?1:v<6?2:v<10?3:4
 const key=k+'-'+(k?col%13:0)
 bins[key]=(bins[key]||'')+'M'+(x+col*16)+' '+(y+j%7*16)+'h13v13h-13Z'
 })
 return Object.entries(bins).map(([key,d])=>{
 const [k,i]=key.split('-')
 return '<path fill="'+colors[k]+'" '+(+k?'class="wave" style="animation-delay:'+i*120+'ms"':'')+' d="'+d+'"/>'
 }).join('')
}
svg=svg.replace(/(<\/text>)<path fill="[^"]+" [^>]*d="M32 [23][\s\S]*?(?=<text x="32" y="382")/,'$1'+grid(a,32,230,['#1c2a40','#155354','#148775','#2bb59b','#54efca']))
svg=svg.slice(0,svg.indexOf('</text>',svg.indexOf('contributions in the last year'))+7)+grid(b,35,482,['#1c2a40','#45659e','#608ee3','#85b7ff','#b9daff'])+'</svg>'
const low=Math.min(...ratings)
const pts=ratings.map((v,i)=>Math.round(520+i*364/(ratings.length-1))+','+Math.round(345-(v-low)*84/Math.max(1,peak-low)))
svg=svg.replace(/<path fill="#ffbb6012"[\s\S]*?(?=<text x="516" y="382")/,'<path fill="#ffbb6012" d="M'+pts.join(' L')+'V353H520Z"/><polyline fill="none" stroke="#ffbb60" stroke-width="3" points="'+pts.join(' ')+'"/>'+pts.map(v=>'<circle cx="'+v.split(',')[0]+'" cy="'+v.split(',')[1]+'" r="4" fill="#ffbb60"/>').join(''))
assert.equal(svg.match(/h13v13h-13Z/g).length,a.length+b.length)
const version=createHash('sha256').update(svg.replaceAll('\r\n','\n')).digest('hex').slice(0,16)
const filename='coding-activity-'+version+'.svg'
let md=readme.replace(image,'!['+solved+' problems solved. LeetCode rating '+num(lc)+', peak '+num(peak)+'. Updated '+end+'.](./'+filename+')')
for(const [,name,value] of platforms){
 assert(['LeetCode','Code360','GeeksforGeeks','Codeforces','HackerRank'].includes(name))
 const stats=name==='LeetCode'?'**'+num(lc)+'** | '+n:name==='Codeforces'?'**'+num(cf)+'** | '+m:'— | —'
 md=md.replace(new RegExp('(\\| \\['+name+'\\]\\([^)]+\\) \\| ).*'),(_,prefix)=>prefix+value+' | '+stats+' |')
}

assert(/^[\w .()-]+$/.test(title))
md=md.replace(/^Latest LeetCode result.*$/m,'Latest LeetCode result in the ['+end+' snapshot](https://aashish-kumar.vercel.app/#Coding) · '+title+' · Rank **'+rank+'** · Rating change '+delta+'. [View Codolio](https://codolio.com/profile/aashishkr/card)')
fs.writeFileSync(filename,svg)
// Cached profile HTML can still reference the previous chart after a refresh.
if(previous!==filename){
 for(const file of fs.readdirSync('.')){
  if(/^coding-activity-[a-f0-9]{16}\.svg$/.test(file) && file!==previous && file!==filename) fs.unlinkSync(file)
 }
}
fs.writeFileSync('README.md',md)

