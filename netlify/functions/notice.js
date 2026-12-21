'use strict';
const fs=require('node:fs'),path=require('node:path');
const {Core,BRAND,fetchItem}=require('../lib/cloud.cjs');const {replaceSEO,locationFor,publicSite}=require('../../scripts/seo.cjs');
const html=fs.readFileSync(path.join(process.cwd(),'index.html'),'utf8');
exports.handler=async event=>{
 const id=event.queryStringParameters?.id||'';const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=0, must-revalidate','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Strict-Transport-Security':'max-age=31536000; includeSubDomains','Content-Security-Policy':`default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' ${require('../../js/config.js').RS_CLOUD.url}; img-src 'self' data: blob: https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`};
 const site=publicSite();let item;
 try{item=await fetchItem(id);}catch{return {statusCode:503,headers:{...headers,'Retry-After':'120'},body:html};}
 const closed=!item||Core.closed(item);const canonical=item?locationFor(site,item):site+'/detail/'+encodeURIComponent(id);
 const title=(closed?'Recruitment Closed — View Latest Active Jobs':item.title)+' | '+BRAND;
 const desc=closed?'Visit the current active job listings for other opportunities.':Core.clean(item.summary||item.excerpt||item.title).slice(0,162);
 let body=replaceSEO(html,{title,description:desc,canonical,site,article:!closed,blocked:closed,schema:closed?null:Core.schema(item,canonical,BRAND)});
 const content=closed?'<h1>Recruitment Closed</h1><a href="/jobs">View Latest Active Jobs</a>':`<h1>${Core.esc(item.title)}</h1><p>${Core.esc(item.org)}</p><p>${Core.esc(item.summary||item.excerpt||'')}</p>${Core.valid(item.lastDate)?`<p>Last date: ${item.lastDate}</p>`:''}`;
 body=body.replace(/<div class="loading">.*?<\/div>/,()=>`<article class="panel pad">${content}</article>`);
 return {statusCode:closed?410:200,headers,body};
};
