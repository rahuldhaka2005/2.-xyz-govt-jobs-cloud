'use strict';
/* Shared 1080px composition, rendered by the browser or the server canvas. */
const Poster=(()=>{
 const c=typeof module==='undefined'?Core:require('./core.js');
 const config=typeof module==='undefined'?{BRAND,QUALS,TYPE_LABELS}:require('./config.js');
 const qual=i=>c.list(i.quals).slice(0,3).map(k=>config.QUALS.find(q=>q.k===k)?.n||k).join(', ');
 const close=i=>c.valid(i.lastDate)?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(i.lastDate)):'Check notice';
 function caption(i,site){const text=[c.title(i.title),+i.vacancies>0?c.num(i.vacancies)+' openings':'',i.pay||qual(i),c.valid(i.lastDate)?'Last date: '+close(i):'','',config.BRAND,i.bulletin?site+'/bulletin':site+'/'+(i.type==='news'?'news':'detail')+'/'+encodeURIComponent(i.id)];return text.filter(Boolean).join('\n');}
 function draw(canvas,logo,i,site){
  const ctx=canvas.getContext('2d');canvas.width=canvas.height=1080;
  function rect(x,y,w,h,r,fill){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();}
  function text(s,x,y,size,color,max=954,bold=false){ctx.font=(bold?'800 ':'600 ')+size+'px '+(bold?'Jakarta':'Inter')+', Devanagari, sans-serif';ctx.fillStyle=color;ctx.fillText(String(s),x,y,max);}
  const grad=ctx.createLinearGradient(0,10,1000,1080);grad.addColorStop(0,'#202356');grad.addColorStop(.6,'#0c1532');grad.addColorStop(1,'#06253e');ctx.fillStyle=grad;ctx.fillRect(0,0,1080,1080);
  const stripe=ctx.createLinearGradient(0,0,1080,0);stripe.addColorStop(0,'#745aff');stripe.addColorStop(1,'#12d6ef');rect(0,0,1080,13,0,stripe);
  ctx.strokeStyle='#8492ff23';ctx.lineWidth=2;for(let n=150;n<=660;n+=65){ctx.beginPath();ctx.arc(910,380,n,0,2*Math.PI);ctx.stroke();}
  if(logo){ctx.globalAlpha=.092;ctx.drawImage(logo,562,122,490,532);ctx.globalAlpha=1;ctx.drawImage(logo,64,52,76,82);}
  text(config.BRAND,158,104,34,'#f6f8ff',820,true);rect(65,166,950,2,0,'#39416c');
  text(i.bulletin?'DAILY  /  TOP 50':(config.TYPE_LABELS[i.type]||'Job update').toUpperCase(),68,239,29,'#52e2fb',885,true);
  const heading=c.short(i.title);const lines=[];let buf='';ctx.font='800 60px Jakarta, Devanagari, sans-serif';
  for(const word of heading.split(' ')){if(ctx.measureText(buf+' '+word).width>935&&buf){lines.push(buf);buf=word;}else buf+=(buf?' ':'')+word;}if(buf)lines.push(buf);
  lines.slice(0,4).forEach((s,n)=>text(s+(n===3&&lines.length>4?'…':''),64,332+77*n,60,'#ffffff',952,true));
  const stats=[...(i.vacancies>0?[[i.bulletin?'Notifications':'Openings',c.num(i.vacancies)]]:[]),...(i.pay||qual(i)?[[i.pay?'Pay / Details':'Qualification',c.clean(i.pay||qual(i)).slice(0,60)]]:[]),[i.bulletin?'Edition':'Last date',i.bulletin?c.today():close(i)]];
  const width=955/stats.length;stats.forEach(([key,value],index)=>{const x=64+index*width;rect(x,633,width-12,164,21,'#35467583');text(key,x+22,687,23,'#c1cfee',width-54);const long=value.length>17&&width<500;
   if(long){const cut=value.lastIndexOf(' ',Math.ceil(value.length/2));const at=cut>4?cut:Math.ceil(value.length/2);text(value.slice(0,at),x+22,731,25,'#ecf6ff',width-55,true);text(value.slice(at).trim(),x+22,766,25,'#ecf6ff',width-55,true);}
   else text(value,x+22,755,39,index===0?'#62efd1':'#ecf6ff',width-55,true);});
  rect(63,855,951,121,22,stripe);text(i.bulletin?'READ THE BULLETIN':'VIEW FULL DETAILS',91,928,30,'#ffffff',360,true);text(new URL(site).hostname,473,928,34,'#07132c',510,true);
  text('Independent updates  /  Verify the official notice before applying.',68,1036,22,'#c7d2ec');return canvas;
 }
 return {draw,caption};
})();
if(typeof module!=='undefined')module.exports=Poster;
