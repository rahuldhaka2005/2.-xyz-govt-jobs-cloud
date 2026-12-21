'use strict';
require('node:dns').setDefaultResultOrder('ipv4first');
const {Client}=require('./bot.js');
const {sources,SiteReader,browserPool}=require('./sources.js');
const DeepAI=require('./deep-ai.js');
const Rewriter=require('./rewriter.js');
(async()=>{
  const c=new Client();await c.signIn();
  const all=await c.all();
  const targets=all.filter(x=>x.sourceUrl&&(!x.deepSections||!x.deepSections.sections||!x.deepSections.sections.length));
  console.log('Upgrading '+targets.length+' existing posts with full 12-section tables & FAQs...');
  const pool=browserPool();const pages=await pool.start(4,false);
  const batch=[];let idx=0,done=0;
  async function worker(w){
    while(idx<targets.length){
      const it=targets[idx++];
      const src=sources.find(s=>s.id===it.sourceSite)||sources[0];
      const reader=new SiteReader(src,pages[w],800);
      try{
        const res=await reader.read(it.sourceUrl,true);
        if(res&&res.text){
          const deep=DeepAI.extractDeepFromHtml(res.text);
          if(deep.sections.length||deep.faqs.length){
            it.deepSections=deep;
            const ai=await DeepAI.nemotronPolish(it,deep);
            it.summary=ai?ai.overview.join(' | '):Rewriter.rewrite(it);
            if(ai&&Array.isArray(ai.intros))it.deepSections.sections.forEach((sec,k)=>{if(ai.intros[k])sec.intro=ai.intros[k];});
            batch.push(it);done++;
            console.log('['+done+'/'+targets.length+'] Upgraded: '+it.title.slice(0,55));
          }
        }
      }catch{}
      if(batch.length>=15){const send=batch.splice(0,batch.length);await c.publish(send);}
    }
  }
  try{await Promise.all([0,1,2,3].map(worker));if(batch.length)await c.publish(batch);}
  finally{await pool.close();await c.close();}
  console.log('100% COMPLETE: Upgraded '+done+' posts!');
})();
