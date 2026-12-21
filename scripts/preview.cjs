'use strict';
const path=require('node:path'),fs=require('node:fs'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',json:'application/json',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png',webp:'image/webp',xml:'application/xml',txt:'text/plain'};
const policy=fs.readFileSync(path.join(root,'_headers'),'utf8').match(/Content-Security-Policy: ([^\n]+)/)[1].replace("frame-ancestors 'none'; ",'');
const server=http.createServer((req,res)=>{
 let url;try{url=decodeURIComponent(new URL(req.url,'http://preview.invalid').pathname);}catch{res.writeHead(400);return res.end();}
 if(url==='/admin'||url.startsWith('/rs-admin-7k92x')){res.writeHead(302,{Location:'/admin.html'});return res.end();}
 const allowed=/^\/(?:index\.html|404\.html|admin\.html|sw\.js|robots\.txt|manifest\.json|sitemap\.xml|(?:assets|js|css)\/[\w./-]+)$/;
 if(!['GET','HEAD'].includes(req.method)||url.includes('..')||url.includes('\\')||/^\/(?:\.|bot|netlify|scripts|tests|node_modules|supabase-|package)/.test(url)){res.writeHead(404);return res.end();}
 const file=path.join(root,allowed.test(url)?url:'/index.html');if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':types[path.extname(file).slice(1)]||'application/octet-stream','Content-Security-Policy':policy,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
 if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res);
});
server.listen(Number(process.env.PORT)||4173,'0.0.0.0',()=>console.log('XYZ public preview ready. Functions require Netlify Dev.'));
