'use strict';
const fs=require('node:fs'),path=require('node:path');
const {Core,BRAND,everyItem}=require('../netlify/lib/cloud.cjs');
const {publicSite,files,replaceSEO}=require('./seo.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
async function build(){
 const site=publicSite();fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
 for(const f of ['assets','css','js','admin.html','rs-admin-7k92x','404.html','manifest.json','sw.js','_headers'])fs.cpSync(path.join(root,f),path.join(out,f),{recursive:true});
 const landing=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const html=replaceSEO(landing,{title:BRAND+' — Latest government jobs across India',description:'Discover public sector careers and exam updates across India. Check eligibility, compare vacancies and track applications.',site,canonical:site+'/',schema:{'@context':'https://schema.org','@type':'WebSite',url:site+'/',name:BRAND}});
 fs.writeFileSync(path.join(out,'index.html'),html);
 const existing=fs.readFileSync(path.join(root,'_redirects'),'utf8');
 const dynamic='/sitemap.xml /.netlify/functions/sitemap 200!\n/detail/:id /.netlify/functions/notice?id=:id 200!\n/news/:id /.netlify/functions/notice?id=:id 200!\n';
 fs.writeFileSync(path.join(out,'_redirects'),dynamic+existing);
 let items,asOf=Core.today();
 try{
  if(process.env.XYZ_OFFLINE_BUILD==='1')throw Error('Snapshot build requested');
  items=await everyItem();console.log('Current public records:',items.length);
 }catch{const snap=JSON.parse(fs.readFileSync(path.join(root,'assets/catalog.json'),'utf8'));items=snap.items;asOf=snap.asOf;console.log('Using public snapshot from',asOf);}
 items=items.filter(i=>!Core.closed(i));fs.writeFileSync(path.join(out,'assets/catalog.json'),JSON.stringify({asOf,items:items.slice(0,1200)}));
 files(out,items,site);console.log('Static public files and SEO routes built for '+site+'. No private files published.');
}
build().catch(err=>{console.error(err.message);process.exitCode=1;});
