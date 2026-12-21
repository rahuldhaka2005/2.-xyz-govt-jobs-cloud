'use strict';
/* The bundled public snapshot is only a cold-start view. Never merge it into an admin write. */
const DB = (()=>{
  const KEYS={items:'rs_items',subs:'rs_subs',msgs:'rs_msgs',settings:'rs_settings',session:'rs_session',bookmarks:'rs_bookmarks',orglogos:'rs_org_logos',stages:'xyz_stages',profile:'xyz_profile',compare:'xyz_compare'};
  const mem=new Map();let items=null;
  function get(k,fallback){try{const s=localStorage.getItem(k);if(s!==null)return JSON.parse(s);}catch{}return mem.has(k)?mem.get(k):fallback;}
  function set(k,v){mem.set(k,v);try{localStorage.setItem(k,JSON.stringify(v));}catch{try{localStorage.removeItem(k);}catch{}}return v;}
  function saveItems(v,persist=true){items=v;if(persist)set(KEYS.items,v);}
  function settings(){
    const s=get(KEYS.settings,{})||{}, social={};
    for(const key of Object.keys(SOCIALS)){
      const raw=s.social?.[key]??s[key];const u=Core.socialUrl(key,typeof raw==='string'?raw:raw?.url);
      if(u&&!/\/919000000000\/?$/.test(u))social[key]=u;
    }
    const email=Core.clean(s.contactEmail);
    return {siteName:BRAND,tagline:Core.clean(s.tagline||'Public sector careers across India').slice(0,120),contactEmail:/^[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(email)&&!/^support@.*setu\./i.test(email)?email:'',social,whatsapp:social.whatsapp||''};
  }
  function updateMap(key,id,value){const map={...(get(key,{})||{})};if(value===null)delete map[id];else Object.defineProperty(map,id,{value,enumerable:true,configurable:true,writable:true});set(key,map);}
  const bookmarks=()=>Core.list(get(KEYS.bookmarks,[])).map(String);
  return {KEYS,get,set,items:()=>items??Core.list(get(KEYS.items,[])),saveItems,settings,saveSettings:v=>set(KEYS.settings,v),
    orgLogos:()=>get(KEYS.orglogos,{})||{},rememberOrgLogo:(org,u)=>{if(org&&Core.image(u))updateMap(KEYS.orglogos,org,Core.image(u));},forgetOrgLogo:org=>updateMap(KEYS.orglogos,org,null),
    bookmarks,toggleBookmark(id){const b=bookmarks(),adding=!b.includes(id);set(KEYS.bookmarks,adding?[...b,id]:b.filter(v=>v!==id));updateMap(KEYS.stages,id,adding?STAGES[0]:null);return adding;},
    setStage(id,stage){if(bookmarks().includes(id)&&STAGES.includes(stage))updateMap(KEYS.stages,id,stage);},
    stage:id=>get(KEYS.stages,{})?.[id]||STAGES[0],profile:()=>get(KEYS.profile,null),compare:()=>Core.list(get(KEYS.compare,[])).slice(0,3),
    allow(form,ms){const k='xyz_limit_'+form;if(Date.now()-Number(get(k,0))<ms)return false;set(k,Date.now());return true;}
  };
})();
const Cloud = (()=>{
  const base=RS_CLOUD.url+'/rest/v1/', authKey='rs_cloud_auth';
  const state={online:false,source:'loading',lastSync:null,error:'',settings:false};
  let refreshing=null,loading=null,authMemory=null;
  function auth(){try{return JSON.parse(sessionStorage.getItem(authKey))||authMemory;}catch{return authMemory;}}
  function session(d){authMemory=d;try{if(d)sessionStorage.setItem(authKey,JSON.stringify(d));else sessionStorage.removeItem(authKey);localStorage.removeItem(authKey);localStorage.removeItem(DB.KEYS.session);}catch{}}
  async function request(path,{method='GET',body,admin=false,prefer,authPath=false,retry=true,local=false,timeout=16000}={}){
    if(admin&&!auth()?.access_token)throw Error('Sign in first.');
    if(admin&&retry&&auth().expires_at<Date.now()+15000)await refresh();
    const headers=local?{}:{apikey:RS_CLOUD.anonKey};
    if(body!==undefined)headers['Content-Type']='application/json';
    if(prefer)headers.Prefer=prefer;
    if(admin)headers.Authorization=`Bearer ${auth().access_token}`;
    const res=await fetch((local?'':authPath?RS_CLOUD.url+'/auth/v1/':base)+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(timeout),cache:'no-store',redirect:'error'});
    if(res.status===401&&admin&&retry){await refresh();return request(path,{method,body,admin,prefer,authPath,local,retry:false,timeout});}
    const txt=await res.text();let d;try{d=txt?JSON.parse(txt):null;}catch{throw Error(local?'Enable Netlify Functions and the social SQL first.':'Unexpected server response.');}
    if(!res.ok){const e=Error(String(d?.error_description||d?.msg||d?.message||d?.error||`HTTP ${res.status}`).slice(0,260));e.status=res.status;e.code=d?.code;throw e;}
    return d;
  }
  async function token(grant,body){const d=await request('token?grant_type='+grant,{method:'POST',authPath:true,body});if(!d.access_token)throw Error('No session returned.');session({email:d.user?.email||body.email||auth()?.email,access_token:d.access_token,refresh_token:d.refresh_token,expires_at:Date.now()+1000*(d.expires_in||3600)});}
  function refresh(){if(!refreshing)refreshing=token('refresh_token',{refresh_token:auth()?.refresh_token}).catch(()=>{session(null);throw Error('Session expired. Please sign in again.');}).finally(()=>{refreshing=null;});return refreshing;}
  async function verify(){
    try{if(await request('rpc/xyz_is_admin',{method:'POST',body:{},admin:true})===true)return true;}
    catch(e){if(e.status!==404)throw e;
      // Existing installations may expose only the signed-in admin's allowlist record.
      const email=auth().email;
      try{const a=await request('site_admins?select=email&email=eq.'+encodeURIComponent(email)+'&limit=1',{admin:true});if(a[0]?.email===email)return true;}catch{}
    }
    throw Error('Admin access not confirmed. Run supabase-rls-hardening.sql and check your allowlist entry.');
  }
  async function login(email,password){await token('password',{email,password});try{await verify();}catch(e){session(null);throw e;}}
  async function logout(){const a=auth();session(null);if(a)try{await fetch(RS_CLOUD.url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:RS_CLOUD.anonKey,Authorization:'Bearer '+a.access_token},signal:AbortSignal.timeout(4000)});}catch{}}
  async function all(path,admin=false){const out=[];let prev='';for(;;){const data=await request(path+`&limit=500&offset=${out.length}`,{admin});if(!Array.isArray(data))throw Error('Invalid response.');if(!data.length)return out;
    const marker=data[0].id||data[0].email;if(marker&&marker===prev)throw Error('Pagination failed.');prev=marker;out.push(...data);if(data.length<500)return out;}}
  async function pullSettings(){const rows=await request('site_settings?key=eq.main&select=value');DB.saveSettings(rows[0]?.value||{});state.settings=true;return DB.settings();}
  async function syncAll(){if(loading)return loading;
    loading=(async()=>{
      const p=pullSettings().catch(()=>{state.settings=false;});
      try{
        const rows=await all('listings?select=id,type,cat,state,title,org,updated,data&order=updated.desc,id.asc');
        DB.saveItems(rows.map(Core.fromRow));Object.assign(state,{online:true,source:'live',lastSync:new Date(),error:''});await p;return true;
      }catch(e){Object.assign(state,{online:false,error:e.message,source:DB.items().length?'cache':'offline'});await p;return false;}
    })().finally(()=>{loading=null;});return loading;
  }
  async function preview(){if(DB.get(DB.KEYS.items,null)!==null){state.source='cache';DB.saveItems(DB.items(),false);return;}
    try{const d=await fetch('/assets/catalog.json',{cache:'no-cache'}).then(r=>r.json());if(!state.online&&Array.isArray(d.items)){
      DB.saveItems(d.items,false);state.source='snapshot';state.asOf=d.asOf;}}
    catch{/* Live sync can proceed without a cold-start catalog. */}}
  async function write(path,method,body,merge=false){const data=await request(path,{method,body,admin:true,prefer:(merge?'resolution=merge-duplicates,':'')+'return=representation'});if(!Array.isArray(data)||!data.length)throw Error('No rows changed. Refresh and check your permissions.');return data;}
  async function publish(items){for(let i=0;i<items.length;i+=40){const rows=items.slice(i,i+40).map(Core.row);const data=await write('listings?on_conflict=id','POST',rows,true);if(data.length!==rows.length)throw Error('Partial update. Sync before retrying.');}}
  async function saveSettings(s){const v={...s,siteName:BRAND,whatsapp:s.social?.whatsapp||''};await write('site_settings?on_conflict=key','POST',[{key:'main',value:v}],true);DB.saveSettings(v);}
  function remove(table,key,id){return write(`${table}?${key}=eq.${encodeURIComponent(id)}`,'DELETE');}
  function pushMsg(v){return request('messages',{method:'POST',body:[{...v,id:'msg-'+crypto.randomUUID(),read:false}],prefer:'return=minimal'});}
  function pushSub(v){return request('subscribers',{method:'POST',body:[v],prefer:'return=minimal'});}
  function control(body){return request('/.netlify/functions/social',{local:true,admin:true,method:'POST',body,timeout:28000});}
  return {state,auth,request,syncAll,preview,all,verify,login,logout,write,publish,saveSettings,pullSettings,remove,pushMsg,pushSub,control,
    cleanup:()=>request('rpc/xyz_cleanup_expired',{admin:true,method:'POST',body:{}}),test:()=>request('listings?select=id&limit=1')};
})();
