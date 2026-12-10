import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(new URL('..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.mp4':'video/mp4','.webp':'image/webp'};
http.createServer(async(req,res)=>{try{
 const relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
 if(!/^(index\.html|(?:js|css|assets|fonts|vendor|wallpapers)\/[^?]*|(?:together-config|update-config|manifest)\.json|icon-\d+\.png)$/.test(relative)||relative.split('/').some(s=>s.startsWith('.'))){res.writeHead(404).end();return;}
 const file=path.resolve(root,relative);if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return;}const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
 }catch{res.writeHead(404).end();}
}).listen(4195,'127.0.0.1',()=>console.log('Together UI preview: http://127.0.0.1:4195/?together-api=http://127.0.0.1:8787'));
