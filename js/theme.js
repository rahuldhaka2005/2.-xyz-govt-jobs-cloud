'use strict';
function setTheme(name){
  document.documentElement.dataset.theme=name==='light'?'light':'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',name==='light'?'#F8FAFC':'#070B14');
  try{localStorage.setItem('rs_theme',document.documentElement.dataset.theme);}catch{}
}
try{setTheme(localStorage.getItem('rs_theme')||'dark');}catch{}
