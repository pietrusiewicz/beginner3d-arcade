const http=require('node:http')
const fs=require('node:fs/promises')
const path=require('node:path')
const root=path.resolve(process.env.RR_PUBLIC||path.resolve(__dirname,'../../..'))
const prefix=process.env.RR_PUBLIC?'/arcade/road-racer/':'/games/road-racer/'
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8'}
// Use a real same-origin server for persistent-storage checks. file: localStorage
// behavior is undefined across browser implementations; separate file smoke and
// offline tests still cover the portable game.
async function localGameServer(){
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1')
   const pathname=decodeURIComponent(url.pathname)
   if(process.env.RR_MAPS&&pathname.startsWith('/road-racer-maps/')){
    const dir=path.resolve(process.env.RR_MAPS)
    const target=path.resolve(dir,pathname.slice('/road-racer-maps/'.length))
    if(!target.startsWith(dir+path.sep))throw Error('outside maps')
    res.end(await fs.readFile(target));return
   }
   const file=path.resolve(root,'.'+pathname)
   if(!file.startsWith(root+path.sep)||!(pathname.startsWith(prefix)||pathname.startsWith(process.env.RR_PUBLIC?'/arcade/assets/':'/assets/'))){
    res.writeHead(404);res.end();return
   }
   const data=await fs.readFile(file)
   res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'})
   res.end(data)
  }catch{res.writeHead(404);res.end()}
 })
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
 const origin='http://127.0.0.1:'+server.address().port
 return {
  origin,url:origin+prefix+'index.html',
  close:()=>new Promise(resolve=>server.close(resolve)),
  async restrict(page){
   await page.route('**/*',route=>{
    const url=route.request().url()
    return url.startsWith(origin+'/')||url.startsWith('data:')?route.continue():route.abort()
   })
  }
 }
}
module.exports={localGameServer}
