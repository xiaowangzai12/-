const http=require('node:http'),fs=require('node:fs'),os=require('node:os')
const rooms=new Map()
const file=(process.env.DATA_DIR||__dirname)+'/settings.json'
let settings=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{news:'',walk:2.8,bike:8.3}
settings.items??=settings.news?[settings.news]:[]
settings.version??=0
const sessions=new Map()
const host=http.createServer(async(req,res)=>{
 const fail=code=>{res.writeHead(code);res.end()}
 res.setHeader('Cache-Control','no-store')
 if(req.url==='/admin'){res.writeHead(302,{Location:'/'});return res.end()}
 if(req.url==='/settings'&&req.method==='GET')return res.end(JSON.stringify(settings))
 if(req.url==='/'&&req.method==='GET'){
  res.setHeader('Content-Type','text/html; charset=utf-8')
  return fs.createReadStream(__dirname+'/campus_mobile.html').pipe(res)
 }
 if(req.url==='/campus-online')return res.end('hz1')
 if(req.method!=='POST'||!['/login','/logout','/settings'].includes(req.url)&&!/^\/sync\/[0-9]{4,6}$/.test(req.url))return fail(404)
 if(!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))return fail(403)
 try{
  let text=''
  req.setEncoding('utf8')
  for await(const part of req){text+=part;if(text.length>100000)return fail(413)}
  const data=JSON.parse(text)
  const token=req.headers.authorization
  for(const [id,end] of sessions)if(end<=Date.now())sessions.delete(id)
  if(req.url==='/login'){
   if(!process.env.ADMIN_PASSWORD||data.user!==(process.env.ADMIN_USER||'admin')||data.password!==process.env.ADMIN_PASSWORD)return fail(403)
   const id=require('node:crypto').randomBytes(32).toString('hex')
   sessions.set(id,Date.now()+1800000)
   return res.end(JSON.stringify({id,settings}))
  }
  if(req.url==='/logout'){sessions.delete(token);return res.end('{}')}
  if(req.url==='/settings'){
   if(!sessions.has(token))return fail(403)
   if(data.version!==settings.version)return fail(409)
   const {items,walk,bike}=data
   if(!Array.isArray(items)||items.length>20||items.some(s=>typeof s!=='string'||!s.trim()||s.length>800)||!Number.isFinite(walk)||walk<1||walk>5||!Number.isFinite(bike)||bike<3||bike>12)return fail(400)
   const next={items,news:items.join('　 •　 '),walk,bike,version:settings.version+1}
   fs.writeFileSync(file+'.tmp',JSON.stringify(next));fs.renameSync(file+'.tmp',file);settings=next;return res.end(JSON.stringify(next))
  }
  if(!Array.isArray(data)||data.length!==8||typeof data[0]!=='string'||typeof data[5]!=='boolean'||![1,2,3,4,6,7].every(i=>Number.isFinite(data[i])&&Math.abs(data[i])<1e8))return fail(400)
  const now=Date.now()
  for(const [k,r] of rooms){
   for(const [id,p] of r)if(now-p.at>3500)r.delete(id)
   if(!r.size)rooms.delete(k)
  }
  const r=rooms.get(req.url)||new Map()
  if(!r.has(data[0])&&r.size>=8||!r.size&&rooms.size>=32)return fail(429)
  rooms.set(req.url,r);r.set(data[0],{at:now,data})
  res.end(JSON.stringify([...r.values()].filter(p=>p.data[0]!==data[0]).map(p=>p.data)))
 }catch{fail(400)}
})
if(process.env.LOCAL_PREVIEW==='1')host.listen(8799,'127.0.0.1')
else if(process.env.PORT)host.listen(Number(process.env.PORT),'0.0.0.0')
else if(require.main===module){
 const ip=Object.values(os.networkInterfaces()).flat().find(x=>x.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))?.address||'127.0.0.1'
 host.listen(8787,ip,()=>console.log('红职校园 · 同一网络打开 http://'+ip+':8787/   Ctrl+C 关闭'))
}
module.exports=host
