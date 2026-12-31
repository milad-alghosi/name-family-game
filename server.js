const http=require('node:http'), {randomUUID}=require('node:crypto')
const html=require('node:fs').readFileSync(__dirname+'/index.html')
const rooms=new Map(), alphabet=Array.from('ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی')
const clean=s=>s.trim().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/^آ/,'ا')
function update(b){
 const now=Date.now(), name=String(b.name||'').trim().slice(0,22)
 let r=rooms.get(b.code), id=b.id
 if(b.action==='find' && name){
  const time=[0,300,60].includes(b.time)?b.time:0
  const choice=alphabet.includes(b.choice)?b.choice:''
  r=[...rooms.values()].find(x=>!x.start && now-x.last<8000 && x.time===time && x.choice===choice)
  if(!r){
   let code
   do code=String(Math.floor(100000+Math.random()*900000));while(rooms.has(code))
   r={code,time,choice,players:[],last:now}
   rooms.set(code,r)
  }
 }else if(b.action==='join' && (!name||!r||r.start||now-r.last>8000)) throw Error()
 if(['find','join'].includes(b.action)&&name){
  id=randomUUID()
  r.players.push({name,id,a:Array(10).fill(''),vote:false})
  if(r.players.length===2){
   r.start=now
   r.letter=r.choice||alphabet[Math.floor(Math.random()*alphabet.length)]
  }
 }
 const me=r.players.findIndex(p=>p.id===id)
 if(me<0)throw Error()
 r.last=now
 const p=r.players[me]
 if(b.action==='leave'&&!r.start){rooms.delete(r.code);return {}}
 const left=r.time&&r.start?Math.max(0,Math.ceil((r.start-now)/1000+r.time)):0
 if(r.start&&!r.end){
  if(r.time&&!left)r.end='زمان تمام شد'
  else{
   if(Array.isArray(b.a)&&b.a.length===10)p.a=b.a.map(v=>String(v).slice(0,60))
   if(b.action==='finish'&&p.a.every(clean))r.end=p.name+' بازی را تمام کرد'
   if(b.action==='vote')p.vote=!p.vote
   if(r.players.every(x=>x.vote))r.end='با توافق هر دو نفر'
  }
 }
 return {id,me,code:r.code,letter:r.letter,time:r.time,left,end:r.end,players:r.players.map(({name,a,vote})=>{
  const scores=a.map(s=>clean(s)[0]===r.letter?10:0)
  return {name,vote,count:a.filter(clean).length,...(r.end?{a,scores,total:scores.reduce((x,y)=>x+y)}:{})}
 })}
}
setInterval(()=>{for(const [k,r] of rooms)if(Date.now()-r.last>3600000)rooms.delete(k)},60000)
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
 try{
  let raw=''
  for await(const part of req.setEncoding('utf8')){raw+=part;if(raw.length>12000)throw Error()}
  res.end(JSON.stringify(update(JSON.parse(raw))))
 }catch{res.writeHead(400);res.end('{}')}
}).listen(process.env.PORT||3080,'0.0.0.0',()=>console.log('http://localhost:'+(process.env.PORT||3080)))
