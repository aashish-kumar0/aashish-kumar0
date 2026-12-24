import fs from 'node:fs'
import assert from 'node:assert/strict'
async function get(url,file){
 if(process.argv.includes('--fixture')) return fs.readFileSync('../'+file,'utf8')
 const res=await fetch(url,{signal:AbortSignal.timeout(30000)})
 assert(res.ok,file+' HTTP '+res.status)
 return res.text()
}
const p=await get('https://aashish-kumar.vercel.app/','site')
const card=(await get('https://codolio.com/profile/aashishkr/card','card')).replaceAll('\\"','"')
const [,total,days]=p.match(/Questions solved<strong>(\d+)<\/strong>.*?Active days<strong>(\d+)/)
const direct=card.match(/"codolioCardDetails":\{"totalActiveDays":(\d+),"totalQuestionsSolved":(\d+)/)
const synced=direct && direct[1]===days && direct[2]===total
if(!synced) console.warn('Using consistent portfolio snapshot while Codolio syncs')
const solved=synced?direct[2]:total,active=synced?direct[1]:days
const [,sum,best,current]=p.match(/Submissions <b>(\d+).*?Max streak <b>(\d+).*?Current streak <b>(\d+)/)
const platforms=[...p.matchAll(/class="difficulty" href="[^"]+"><i[^>]*><\/i>([^<]+)<b>(\d+)/g)]
assert.equal(platforms.reduce((s,m)=>s+Number(m[2]),0),+total)
const contests=[...p.matchAll(/<strong>(\d+)<\/strong><b>(\d+)<\/b><\/a>/g)]
assert.equal(contests.length,2)
const [[,lc,n],[,cf,m]]=contests
const ratings=[...p.matchAll(/aria-label="[^"]+, rating (\d+)"/g)].map(x=>+x[1])
assert.equal(ratings.at(-1),+lc)
const data=[...p.matchAll(/aria-label="([\d-]+)(?: · |, )(\d+) (submissions|contributions)"/g)]
const a=data.filter(x=>x[3]==='submissions'), b=data.filter(x=>x[3]==='contributions')
const count=arr=>arr.reduce((s,x)=>s+Number(x[2]),0)
assert.equal(count(a),+sum)
assert(a.length>=180 && b.length>=365)
const date=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const end=date(a.at(-1)[1])
const num=v=>Number(v).toLocaleString('en-US')
const peak=Math.max(...ratings)
let svg=fs.readFileSync('coding-activity.svg','utf8')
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
label(640,461,count(b)+' contributions in the last year')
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
let md=fs.readFileSync('README.md','utf8').replace(/!\[.*?\]\(\.\/coding-activity.svg\)/,'!['+solved+' problems solved. LeetCode rating '+num(lc)+', peak '+num(peak)+'. Updated '+end+'.](./coding-activity.svg)')
for(const [,name,value] of platforms){
 assert(['LeetCode','Code360','GeeksforGeeks','Codeforces','HackerRank'].includes(name))
 const stats=name==='LeetCode'?'**'+num(lc)+'** | '+n:name==='Codeforces'?'**'+num(cf)+'** | '+m:'— | —'
 md=md.replace(new RegExp('(\\| \\['+name+'\\]\\([^)]+\\) \\| ).*'),(_,prefix)=>prefix+value+' | '+stats+' |')
}
const [,delta,title,rank]=p.match(/<strong>\d+<\/strong><b>([-+\d]+)<\/b><\/div><h4>([^<]+)<\/h4><small>.*?Rank #<!-- -->([\d,]+)/)
assert(/^[\w .()-]+$/.test(title))
md=md.replace(/^Latest LeetCode result.*$/m,'Latest LeetCode result in the ['+end+' snapshot](https://aashish-kumar.vercel.app/#Coding) · '+title+' · Rank **'+rank+'** · Rating change '+delta+'. [View Codolio](https://codolio.com/profile/aashishkr/card)')
fs.writeFileSync('coding-activity.svg',svg)
fs.writeFileSync('README.md',md)

