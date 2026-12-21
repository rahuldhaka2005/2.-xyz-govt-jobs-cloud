'use strict';
const crypto=require('node:crypto');
const Core=require('../js/core.js');
const {QUALS}=require('../js/config.js');

function rewrite(i){
  const org=Core.clean(i.org||i.title).slice(0,130);
  const qList=Core.list(i.quals).map(k=>QUALS.find(q=>q.k===k)?.n||k).join(', ')||'As per official notification';
  const vacTxt=i.vacancies>0?Core.num(i.vacancies)+' total posts':'multiple posts';
  const paragraphs=[];

  if(i.type==='job'){
    paragraphs.push(`${org} has officially invited applications for ${i.title} covering ${vacTxt}. Eligible candidates across ${i.state==='All India'?'India':i.state} who hold ${qList} qualifications can submit their forms via ${i.mode||'Online'} mode${i.lastDate?' on or before '+i.lastDate:''}.`);
    const p2=[];
    if(i.notifNo)p2.push(`Official Advertisement Reference: ${i.notifNo}.`);
    if(i.pay)p2.push(`Selected applicants will receive remuneration under ${i.pay} along with applicable Dearness Allowance (DA), HRA, and government perks.`);
    if(i.age&&(i.age.min||i.age.max))p2.push(`The prescribed age bracket is ${i.age.min||18} to ${i.age.max||'as per norms'} years, with statutory upper-age relaxation for reserved categories (OBC, SC, ST, EWS, PwBD, Ex-Servicemen).`);
    if(p2.length)paragraphs.push(p2.join(' '));
    paragraphs.push('How to Apply: 1) Download and verify post-wise eligibility in the Official Notification PDF below. 2) Prepare scanned photo & signature in required KB dimensions (use our built-in Photo/Sign Resizer). 3) Complete registration on the official portal, pay the applicable category fee, and save the final submitted confirmation PDF.');
  } else if(i.type==='admit'){
    paragraphs.push(`${org} has released the latest update regarding ${i.title}. Registered candidates appearing for this stage${i.examDate?' (scheduled around '+i.examDate+')':''} can download their e-Admit Card / Hall Ticket using their Registration Number and Date of Birth.`);
    paragraphs.push('Exam Day Checklist: Verify your exact reporting time, gate closing time, exam centre address, and carry an original government photo ID (Aadhaar, PAN, Voter ID, Passport) along with 2 recent passport-size photographs.');
  } else if(i.type==='result'){
    paragraphs.push(`${org} has officially published the ${i.title}. Candidates who appeared in the examination can now check their qualifying status, merit rank, and category-wise cut-off marks through the direct result link below.`);
    paragraphs.push('Next Step for Shortlisted Candidates: Keep all original educational mark sheets, category/caste certificates, and application printouts ready for the upcoming Document Verification (DV) / next selection round.');
  } else if(i.type==='answer'){
    paragraphs.push(`${org} has uploaded the ${i.title} along with candidate response details. Applicants can cross-check their recorded answers against the official key to calculate their expected raw score before final result declaration.`);
    paragraphs.push(`Objection Window: If you find any discrepancy in a question or option, submit your representation online with valid standard textbook proof${i.lastDate?' before '+i.lastDate:''}.`);
  } else if(i.type==='syllabus'){
    paragraphs.push(`Complete syllabus, subject-wise weightage, marking scheme, and updated examination pattern for ${i.title} conducted by ${org}. Reviewing the official topic breakdown and negative-marking rules is essential for targeted preparation.`);
    paragraphs.push('Preparation Tip: Download the official Syllabus PDF below, map each subject unit against previous year question papers, and prioritize high-weightage sections first.');
  } else if(i.type==='admission'){
    paragraphs.push(`${org} has announced ${i.title}${i.vacancies>0?' for '+Core.num(i.vacancies)+' seats':''}. Aspiring students meeting the ${qList} criteria can register online, review the prospectus, and participate in the entrance/counselling schedule${i.lastDate?' before '+i.lastDate:''}.`);
  } else {
    paragraphs.push(`Latest official announcement and career update regarding ${i.title} from ${org}. Read the verified highlights below and check the attached official notice for complete instructions.`);
  }
  return paragraphs.join(' | ');
}
module.exports={rewrite,templates:()=>[]};
