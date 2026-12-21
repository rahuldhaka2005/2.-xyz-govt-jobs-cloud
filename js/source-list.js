'use strict';
const SOURCE_LIST=Object.freeze([
 {id:'freejobalert',name:'FreeJobAlert',home:'https://www.freejobalert.com/',feed:'/feed/',sitemap:'/sitemap.xml',paths:['/','/syllabus/','/admit-card/','/exam-results/','/answer-key/','/education/']},
 {id:'indgovtjobs',name:'IndGovtJobs',home:'https://www.indgovtjobs.in/',feed:'/feeds/posts/default?alt=rss',sitemap:'/sitemap.xml',paths:['/']},
 {id:'sarkarinaukri',name:'Sarkari Naukri Blog',home:'https://www.sarkarinaukriblog.com/',feed:'/feeds/posts/default?alt=rss',sitemap:'/sitemap.xml',paths:['/']},
 {id:'freshersnow',name:'FreshersNow',home:'https://www.freshersnow.com/',feed:'/feed/',sitemap:'/sitemap_index.xml',paths:['/','/govt-syllabus/','/admit-cards/','/sarkari-result/','/answer-keys/','/entrance-exams/']},
 {id:'sarkariexam',name:'SarkariExam',home:'https://www.sarkariexam.com/',feed:'/feed/',sitemap:'/sitemap_index.xml',paths:['/','/syllabus/','/admit-card/','/exam-result/','/answer-key/','/admission/']},
 {id:'govtjobguru',name:'GovtJobGuru',home:'https://govtjobguru.in/',feed:'/feed/',sitemap:'/sitemap_index.xml',paths:['/','/results/','/admit-cards/','/answer-keys/']},
 {id:'assamcareer',name:'AssamCareer',home:'https://www.assamcareer.com/',feed:'/feeds/posts/default?alt=rss',sitemap:'/sitemap.xml',paths:['/','/search/label/Admit%20Card','/search/label/Result','/search/label/Admission']},
 {id:'upsc',name:'UPSC',org:'Union Public Service Commission',home:'https://www.upsc.gov.in/',official:true,paths:['/active-examinations/','/']},
 {id:'keralapsc',name:'Kerala PSC',org:'Kerala Public Service Commission',state:'KL',home:'https://www.keralapsc.gov.in/',official:true,paths:['/notifications','/postwise-syllabus','/answerkey_omrexams','/answerkey_onlineexams']},
 {id:'tnpsc',name:'TNPSC',org:'Tamil Nadu Public Service Commission',state:'TN',home:'https://www.tnpsc.gov.in/',official:true,paths:['/English/Notification.aspx','/English/syllabus.html','/English/Results.aspx','/English/answerkeys.aspx']}
]);
if(typeof module!=='undefined')module.exports=SOURCE_LIST;
