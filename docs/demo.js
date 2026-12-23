import {mountGuide} from '../guide.js';
const lang=document.getElementById('language'),practice=document.getElementById('practice');
let ko=true;
function draw(){practice.replaceChildren();mountGuide(practice,ko);lang.textContent=ko?'EN':'한국어';document.documentElement.lang=ko?'ko':'en';}
lang.addEventListener('click',()=>{ko=!ko;draw();});draw();
