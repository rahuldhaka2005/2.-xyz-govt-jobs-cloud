'use strict';
const fs=require('node:fs');const path=require('node:path');
const C=require('../js/core.js');const {BRAND}=require('../js/config.js');
const pages=['','jobs','results','admit-cards','answer-keys','syllabus','admissions','closing-soon','today','news','employment-news','previous-papers','states','qualification','tools','tools/age-calculator','tools/percentage-calculator','tools/mark-projector','tools/cgpa-calculator','tools/photo-resizer','bulletin','about','privacy-policy','disclaimer','sitemap'];
function publicSite(){const value=process.env.XYZ_SITE_URL||process.env.URL||'https://xyz-govt-jobs-portal.netlify.app';if(!C.url(value,true))throw Error('Invalid production URL');return new URL(value).origin;}
const locationFor=(site,i)=>site+'/'+(i.type==='news'?'news':'detail')+'/'+encodeURIComponent(i.id);
const loc=(address,date)=>`<url><loc>${C.esc(address)}</loc>${C.valid(date)?`<lastmod>${date}</lastmod>`:''}</url>`;
function sitemap(site,items){return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...pages.map(x=>loc(site+'/'+x)),...items.filter(x=>!C.closed(x)).slice(0,49950).map(i=>loc(locationFor(site,i),i.updated))].join('\n')+'\n</urlset>\n';}
function files(dir,items,site=publicSite()){
 fs.writeFileSync(path.join(dir,'sitemap.xml'),sitemap(site,items));
 fs.writeFileSync(path.join(dir,'robots.txt'),`User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /rs-admin-7k92x/\nDisallow: /bot/\nDisallow: /bookmarks\nDisallow: /search\nDisallow: /.netlify/functions/social\nSitemap: ${site}/sitemap.xml\n`);
}
function replaceSEO(html,{title,description,canonical,site,blocked=false,schema,article=false}){
 const e=C.esc;
 const head=`<title>${e(title)}</title>\n<meta name="description" content="${e(description)}"><meta name="robots" content="${blocked?'noindex,follow':'index,follow,max-image-preview:large'}">
<link rel="canonical" href="${e(canonical)}"><meta property="og:type" content="${article?'article':'website'}">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:site_name" content="${BRAND}">
<meta property="og:url" content="${e(canonical)}"><meta property="og:image" content="${e(site)}/assets/share.png"><meta name="twitter:card" content="summary_large_image">
<script id="structured" type="application/ld+json">${JSON.stringify(schema||{'@context':'https://schema.org','@type':'WebPage',name:title,url:canonical}).replace(/</g,'\\u003c')}</script>`;
 return html.replace(/<!--SEO-->[\s\S]*?<!--\/SEO-->/,()=>`<!--SEO-->\n${head}\n<!--/SEO-->`);
}
module.exports={publicSite,sitemap,locationFor,files,replaceSEO};
