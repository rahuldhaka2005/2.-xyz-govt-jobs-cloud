'use strict';
const fs=require('node:fs'),path=require('node:path');
const {rest}=require('../lib/cloud.cjs');const {sitemap,publicSite}=require('../../scripts/seo.cjs');
exports.handler=async()=>{const site=publicSite();let rows=[],body;
 try{
  for(let i=0;i<50;i++){const page=await rest(`listings?select=id,type,updated,lastDate:data-%3E%3ElastDate&order=updated.desc,id.asc&limit=1000&offset=${rows.length}`);rows.push(...page);if(page.length<1000)break;}
  body=sitemap(site,rows);
 }catch{body=fs.readFileSync(path.join(process.cwd(),'sitemap.xml'),'utf8').replace(/<loc>https?:\/\/[^/]+/g,()=>'<loc>'+site);}
 return {statusCode:200,headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=300, s-maxage=900','X-Content-Type-Options':'nosniff'},body};
};
