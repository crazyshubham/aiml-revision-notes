"use strict";
const $=s=>document.querySelector(s), main=$("#main");
const L=[]; MODULES.forEach(m=>m.lec.forEach(l=>{l.mod=m.name;L.push(l)}));
const BY=Object.fromEntries(L.map(l=>[l.id,l]));
const PN={1:"P1 · Must",2:"P2 · Important",3:"P3 · Skim"};
/* ---------- storage ---------- */
const KEY="aiml-notes-v1";
let S={done:{},sec:{},note:{},sn:{},star:{},plan:[],mode:"seq",dark:false,last:null,known:{}};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){alert("Browser storage full ya band hai – Mere Notes se backup le lo.")}};
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
/* ---------- data loading (script tags so file:// works) ---------- */
const NOTES={}, RAWS={};
window.N=(id,text)=>{NOTES[id]=text}; window.RAW=(id,t)=>{RAWS[id]=t};
function load(src){return new Promise(r=>{const s=document.createElement("script");s.src=src;s.onload=()=>r(true);s.onerror=()=>r(false);document.head.appendChild(s)})}
const cache={};
const once=src=>cache[src]||(cache[src]=load(src));
const needNotes=id=>once(`data/notes/${id}.js`);
/* ---------- mini markdown ---------- */
const inline=s=>esc(s).replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/\[\[([a-z0-9]+)\]\]/g,(m,i)=>BY[i]?`<a href="#/l/${i}">${esc(BY[i].t)}</a>`:m);
function codeBlock(lang,lines){
  const rows=lines.map(x=>{const i=x.indexOf("#>");return i<0?[x,""]:[x.slice(0,i).trimEnd(),x.slice(i+2).trim()]});
  const plain=rows.map(r=>r[0]).filter((c,i)=>c.trim()||!rows[i][1]).join("\n");
  const hd=`<div class="hd"><span>${esc(lang||"text")}</span><button class="copy" data-c="${esc(plain)}">Copy code</button></div>`;
  if(!rows.some(r=>r[1])) return `<div class="cb">${hd}<pre><code>${esc(plain)}</code></pre></div>`;
  return `<div class="cb">${hd}<table>`+rows.map(([c,e])=>c.trim()?`<tr><td class="c">${esc(c)}</td><td class="e">${inline(e)}</td></tr>`:`<tr><td class="e" colspan="2">${inline(e)}</td></tr>`).join("")+`</table></div>`;
}
function md(src,lec){
  const a=src.replace(/\r/g,"").split("\n"); let h="",i=0,sec=0,list=null;
  const close=()=>{if(list){h+=`</${list}>`;list=null}};
  while(i<a.length){
    const x=a[i];
    let m;
    if(x.startsWith("```")){close();const lang=x.slice(3).trim(),b=[];i++;while(i<a.length&&!a[i].startsWith("```"))b.push(a[i++]);i++;h+=codeBlock(lang,b);continue}
    if(x.startsWith("?? ")){close();const b=[];const q=x.slice(3);i++;while(i<a.length&&a[i].trim()&&!a[i].startsWith("?? ")&&!a[i].startsWith("## "))b.push(a[i++]);h+=`<details class="qa"><summary>${inline(q)}</summary><p>${b.map(inline).join("<br>")}</p></details>`;continue}
    if(x.startsWith("::anim ")){close();h+=`<div class="anim" data-anim="${esc(x.slice(7).trim())}"></div>`;i++;continue}
    if(x.startsWith("::flow ")){close();h+=`<div class="flow">`+x.slice(7).split("->").map(s=>`<span>${inline(s.trim())}</span>`).join("<b>→</b>")+`</div>`;i++;continue}
    if(x.startsWith("|")){close();const r=[];while(i<a.length&&a[i].startsWith("|"))r.push(a[i++]);
      const cells=s=>s.replace(/^\||\|\s*$/g,"").replace(/\\\|/g,"\u0001").split("|").map(c=>inline(c.replace(/\u0001/g,"|").trim()));
      const body=r.filter(s=>!/^\|[\s\-:|]+$/.test(s));
      h+=`<div class="tw"><table>`+body.map((s,k)=>"<tr>"+cells(s).map(c=>k?`<td>${c}</td>`:`<th>${c}</th>`).join("")+"</tr>").join("")+"</table></div>";continue}
    if(m=x.match(/^(#{2,3}) (.*)/)){close();const k=lec+":"+(sec++)+":"+m[2].slice(0,40),t=m[1].length;
      h+=`<h${t} data-k="${esc(k)}"><span class="sec-tools"><button class="pin" title="Is section par note likho">📌</button><label title="Yahan tak padh liya"><input type="checkbox" class="sck" ${S.sec[k]?"checked":""}> padha</label></span>${inline(m[2])}</h${t}>`;
      if(S.sn[k])h+=`<textarea class="secnote" data-k="${esc(k)}">${esc(S.sn[k])}</textarea>`;i++;continue}
    if(x.startsWith("> ")){close();const b=[];while(i<a.length&&a[i].startsWith("> "))b.push(inline(a[i++].slice(2)));h+=`<blockquote>${b.join("<br>")}</blockquote>`;continue}
    if(m=x.match(/^\s*(-|\d+\.) (.*)/)){const t=m[1]==="-"?"ul":"ol";if(list!==t){close();h+=t==="ol"?`<ol start="${parseInt(m[1])}">`:"<ul>";list=t}h+=`<li>${inline(m[2])}</li>`;i++;continue}
    close(); if(x.trim())h+=`<p>${inline(x)}</p>`; i++;
  }
  close(); return h;
}
/* split "@concept / @code / @run / @interview" */
function parts(src){const o={};let k="concept";for(const l of src.split("\n")){const m=l.match(/^@(concept|code|run|interview)\s*$/);if(m){k=m[1];continue}(o[k]=o[k]||[]).push(l)}for(const k in o)o[k]=o[k].join("\n");return o}
/* ---------- original pages ---------- */
const pageList=l=>l.pages.flatMap(([k,a,b])=>Array.from({length:b-a+1},(_,i)=>({k,n:a+i,src:`pages/${k==="c"?"code":"theory"}/${a+i}.webp`,cap:`${k==="c"?"Code":"Theory"} PDF – page ${a+i}`})));
let LB=[],li=0;
function showLB(i){li=(i+LB.length)%LB.length;$("#limg").src=LB[li].src;$("#lcap").textContent=LB[li].cap;$("#light").hidden=false}
$("#lclose").onclick=()=>$("#light").hidden=true;$("#lprev").onclick=()=>showLB(li-1);$("#lnext").onclick=()=>showLB(li+1);
/* ---------- sidebar ---------- */
const row=l=>`<a class="item ${S.done[l.id]?"done":""} ${cur===l.id?"cur":""}" href="#/l/${l.id}"><input type="checkbox" data-done="${l.id}" ${S.done[l.id]?"checked":""}><span class="nm">${S.star[l.id]?"⭐ ":""}${esc(l.t)}</span><span class="tag P${l.p}">P${l.p}</span></a>`;
const openG=new Set();
function tree(){
  const groups=S.mode==="seq"?MODULES.map(m=>[m.name,m.lec]):[1,2,3].map(p=>[PN[p],priorityOrder().filter(l=>l.p===p)]);
  $("#tree").innerHTML=groups.map(([n,ls])=>`<details class="mod" data-g="${esc(n)}" ${openG.has(n)||ls.some(l=>l.id===cur)?"open":""}><summary>${esc(n)} <span class="mut">${ls.filter(l=>S.done[l.id]).length}/${ls.length}</span></summary>${ls.map(row).join("")}</details>`).join("");
  document.querySelectorAll(".modes button").forEach(b=>b.classList.toggle("on",b.dataset.mode===S.mode));
  const d=L.filter(l=>S.done[l.id]).length;$("#bar").style.width=d/L.length*100+"%";$("#pct").textContent=`${d}/${L.length} lectures`;
}
$("#tree").addEventListener("toggle",e=>{const g=e.target.dataset.g;e.target.open?openG.add(g):openG.delete(g)},true);
/* ML pehle, phir math/stats, phir data tools */
function priorityOrder(){
  const rank=["Regression","ML Algorithms","Feature Selection and Model Evaluation","Bonus","Statistics","Math for ML","Pandas","NumPy","SQL","Projects","Data Analysis","Python Foundation","Python OOP","Data Visualization"];
  const r=l=>{const i=rank.findIndex(x=>l.mod.startsWith(x));return i<0?99:i};
  return [...L].sort((a,b)=>r(a)-r(b));
}
/* ---------- views ---------- */
let cur=null,tab="concept",token=0;
function home(){
  const c=p=>L.filter(l=>l.p===p), d=a=>a.filter(l=>S.done[l.id]).length;
  const next=(S.mode==="pri"?priorityOrder().sort((a,b)=>a.p-b.p):L).find(l=>!S.done[l.id]);
  main.innerHTML=`<h1>AI/ML Engineer Revision Notes</h1>
  <p>Poora course ${L.length} lectures me – concept, line-by-line code, run karne ka tareeka, aur interview questions.</p>
  <div class="bar2">${next?`<a href="#/l/${next.id}"><button class="on">▶ Agla padho: ${esc(next.t)}</button></a>`:""}${S.last&&BY[S.last]?`<a href="#/l/${S.last}"><button>↩ Jahan chhoda tha</button></a>`:""}</div>
  ${[1,2,3].map(p=>`<div class="card"><b class="P${p}">${PN[p]}</b> — ${d(c(p))}/${c(p).length} complete<div class="mut">${["Interview me seedha puchha jata hai: ML algorithms, statistics, math, NumPy/Pandas, SQL.","Kaam me roz lagta hai, ML ke baad pakka karo.","Ek baar nazar daal lo, zaroorat padne par wapas aao."][p-1]}</div></div>`).join("")}
  <div class="card"><b>Kaise padhein</b><ul><li><b>Sequence</b> = sir ne jis order me padhaya. <b>Priority</b> = AI/ML job ke hisaab se important pehle.</li><li>Har section me <b>padha ✓</b> aur <b>📌 note</b> hai; lecture complete hone par sidebar me tick.</li><li><b>My Study Plan</b> me lectures ko drag-and-drop karke apna order banao.</li><li>Shortcuts: <code>/</code> search, <code>←</code> <code>→</code> pichla/agla lecture.</li></ul></div>`;
}
async function lecture(id,want){
  const l=BY[id]; if(!l)return home();
  const my=++token; cur=id;S.last=id;save();tree(); if(want)tab=want;
  await needNotes(id); if(my!==token)return;
  const src=NOTES[id], p=src?parts(src):{};
  const tabs=[["concept","📘 Concept"],["code","💻 Code"],["run","▶ Example & Run"],["interview","🎯 Interview"]].filter(([k])=>p[k]&&p[k].trim());
  if(l.pages.length)tabs.push(["orig","🖼 Original Notes"],["raw","📄 Original Text"]);
  if(!tabs.some(t=>t[0]===tab))tab=tabs.length?tabs[0][0]:"concept";
  const idx=L.indexOf(l),prev=L[idx-1],nxt=L[idx+1];
  main.innerHTML=`<div class="mut">${esc(l.mod)} · Lecture ${idx+1}/${L.length} <span class="tag P${l.p}">${PN[l.p]}</span></div><h1>${esc(l.t)}</h1>
  <div class="bar2"><label><input type="checkbox" data-done="${id}" ${S.done[id]?"checked":""}> Ye lecture complete</label><button data-star="${id}">${S.star[id]?"⭐ Revise list me":"☆ Baad me revise"}</button><button data-plan="${id}">${S.plan.includes(id)?"✓ Plan me hai":"+ Study plan"}</button></div>
  <div class="tabs">${tabs.map(([k,n])=>`<button data-tab="${k}" class="${k===tab?"on":""}">${n}</button>`).join("")}</div>
  <div id="body"></div>
  <h3>📝 Is lecture par mere notes</h3><textarea id="mynote" data-id="${id}" placeholder="Jo samajh aaya / doubt yahan likho – apne aap save hota hai">${esc(S.note[id]||"")}</textarea>
  <div class="nav">${prev?`<a href="#/l/${prev.id}">← ${esc(prev.t)}</a>`:"<span></span>"}${nxt?`<a href="#/l/${nxt.id}">${esc(nxt.t)} →</a>`:""}</div>`;
  const body=$("#body");
  if(tab==="orig"){LB=pageList(l);body.innerHTML=`<p class="mut">${LB.length} pages · kisi page par click karke bada dekho (← → se aage-peeche).</p><div class="pages">${LB.map((g,i)=>`<figure><img loading="lazy" src="${g.src}" data-lb="${i}" alt="${g.cap}"><figcaption>${g.cap}</figcaption></figure>`).join("")}</div>`}
  else if(tab==="raw"){body.innerHTML="<p>Load ho raha hai…</p>";await once(`data/raw/${id}.js`);if(my!==token)return;body.innerHTML=`<p class="mut">PDF se seedha nikala text (copy karne ke liye). Layout/diagram ke liye Original Notes dekho.</p><pre class="raw">${esc(RAWS[id]||"")}</pre>`}
  else body.innerHTML=p[tab]?md(p[tab],id+"."+tab):"<div class='card'>Is lecture ke notes abhi likhe nahi gaye. Original Notes tab dekh sakte ho.</div>";
  if(window.mountAnims)mountAnims(body);
}
function gallery(id){
  if(id){return lecture(id,"orig")}
  main.innerHTML=`<h1>🖼 Original Notes Gallery</h1>`+MODULES.map(m=>{const ls=m.lec.filter(l=>l.pages.length);return ls.length?`<h2>${esc(m.name)}</h2><div class="thumbs">${ls.map(l=>{const g=pageList(l);return `<a href="#/gallery/${l.id}"><img loading="lazy" src="${g[0].src}" alt=""><div>${esc(l.t)}</div><span class="mut">${g.length} pages</span></a>`}).join("")}</div>`:""}).join("");
}
function plan(){
  S.plan=S.plan.filter(i=>BY[i]);
  main.innerHTML=`<h1>🗂 My Study Plan</h1><p>Lectures ko <b>pakad kar upar-neeche drag</b> karo. Lecture page par “+ Study plan” se jodo, ya yahan se:</p>
  <div class="bar2"><select id="add"><option value="">+ Lecture jodo…</option>${MODULES.map(m=>`<optgroup label="${esc(m.name)}">${m.lec.map(l=>`<option value="${l.id}">${esc(l.t)}</option>`).join("")}</optgroup>`).join("")}</select><button id="fill">P1 saare jodo</button><button id="clear">Plan khali karo</button></div>
  <ul class="plan" style="padding:0">${S.plan.map((i,n)=>`<li draggable="true" data-id="${i}"><span>${n+1}.</span><input type="checkbox" data-done="${i}" ${S.done[i]?"checked":""}><a href="#/l/${i}">${esc(BY[i].t)}</a><button style="margin-left:auto" data-up="${i}">↑</button><button data-rm="${i}">✕</button></li>`).join("")}</ul>`;
  $("#add").onchange=e=>{const v=e.target.value;if(v&&!S.plan.includes(v)){S.plan.push(v);save();plan()}};
  $("#fill").onclick=()=>{priorityOrder().filter(l=>l.p===1).forEach(l=>{if(!S.plan.includes(l.id))S.plan.push(l.id)});save();plan()};
  $("#clear").onclick=()=>{if(confirm("Study plan khali kar dein?")){S.plan=[];save();plan()}};
  const ul=main.querySelector(".plan");let d=null;
  ul.ondragstart=e=>{d=e.target.closest("li");d.classList.add("drag")};
  ul.ondragover=e=>{e.preventDefault();const t=e.target.closest("li");if(!d||!t||t===d)return;const r=t.getBoundingClientRect();ul.insertBefore(d,e.clientY>r.top+r.height/2?t.nextSibling:t)};
  ul.ondragend=()=>{S.plan=[...ul.children].map(x=>x.dataset.id);save();d=null;plan()};
}
function mynotes(){
  const items=L.filter(l=>S.note[l.id]||S.star[l.id]||Object.keys(S.sn).some(k=>k.startsWith(l.id+".")&&S.sn[k]));
  main.innerHTML=`<h1>📝 Mere Notes</h1><div class="bar2"><button id="exp">⬇ Backup download</button><label><button id="impb">⬆ Backup wapas lao</button><input id="imp" type="file" accept=".json" hidden></label></div><p class="mut">Notes isi browser me save hote hain. Browser data clear karne se pehle backup le lo.</p>`+(items.map(l=>`<div class="card"><a href="#/l/${l.id}">${S.star[l.id]?"⭐ ":""}${esc(l.t)}</a>${S.note[l.id]?`<p style="white-space:pre-wrap">${esc(S.note[l.id])}</p>`:""}${Object.entries(S.sn).filter(([k,v])=>v&&k.startsWith(l.id+".")).map(([k,v])=>`<p style="white-space:pre-wrap">📌 <b>${esc(k.split(":").slice(2).join(":"))}</b>: ${esc(v)}</p>`).join("")}</div>`).join("")||"<div class='card'>Abhi koi note nahi.</div>");
  $("#exp").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:"application/json"}));a.download="aiml-notes-backup.json";a.click()};
  $("#impb").onclick=()=>$("#imp").click();
  $("#imp").onchange=async e=>{try{const o=JSON.parse(await e.target.files[0].text());if(typeof o.done!=="object")throw 0;Object.assign(S,o);save();tree();mynotes()}catch(x){alert("Ye sahi backup file nahi hai.")}};
}
let cards=[],ci=0;
async function revise(){
  const my=++token;
  main.innerHTML=`<h1>🔁 Flashcards</h1><p>Load ho raha hai…</p>`;
  await Promise.all(L.map(l=>needNotes(l.id))); if(my!==token)return;
  const all=[];L.forEach(l=>{const s=NOTES[l.id];if(!s)return;const a=s.split("\n");for(let i=0;i<a.length;i++)if(a[i].startsWith("?? ")){const b=[];let j=i+1;while(j<a.length&&a[j].trim()&&!a[j].startsWith("?? ")&&!a[j].startsWith("## "))b.push(a[j++]);all.push({l,q:a[i].slice(3),a:b})}});
  main.innerHTML=`<h1>🔁 Flashcards</h1><div class="bar2"><select id="fm"><option value="">Saare modules</option><option value="done">Jo lectures padh liye</option><option value="star">⭐ wale</option>${MODULES.map(m=>`<option>${esc(m.name)}</option>`).join("")}</select><button id="shuf">🔀 Shuffle</button></div><div id="fc"></div>`;
  const show=()=>{const f=$("#fc");if(!cards.length){f.innerHTML="<div class='card'>Is filter me koi card nahi.</div>";return}ci=(ci+cards.length)%cards.length;const c=cards[ci];f.innerHTML=`<div class="card"><div class="mut">${ci+1}/${cards.length} · <a href="#/l/${c.l.id}">${esc(c.l.t)}</a>${S.known[c.q]?" · ✅ aata hai":""}</div><h3 style="margin-top:8px">${inline(c.q)}</h3><div id="ans" hidden><p>${c.a.map(inline).join("<br>")}</p></div></div><div class="bar2"><button id="pv">←</button><button id="sh" class="on">Answer dikhao</button><button id="kn">✅ Aata hai</button><button id="nx">→</button></div>`;
    $("#pv").onclick=()=>{ci--;show()};$("#nx").onclick=()=>{ci++;show()};$("#sh").onclick=()=>$("#ans").hidden=false;$("#kn").onclick=()=>{S.known[c.q]=1;save();ci++;show()}};
  const filt=()=>{const v=$("#fm").value;cards=all.filter(c=>!v||(v==="done"?S.done[c.l.id]:v==="star"?S.star[c.l.id]:c.l.mod===v));ci=0;show()};
  $("#fm").onchange=filt;$("#shuf").onclick=()=>{cards.sort(()=>Math.random()-.5);ci=0;show()};filt();
}
async function search(q){
  const my=++token;q=q.toLowerCase().trim(); if(q.length<2)return route();
  await Promise.all(L.map(l=>needNotes(l.id))); if(my!==token)return;
  const hits=[];for(const l of L){const t=l.t.toLowerCase().includes(q),s=NOTES[l.id]||"",i=s.toLowerCase().indexOf(q);if(t||i>=0)hits.push([t?0:1,l,i>=0?s.slice(Math.max(0,i-60),i+120).replace(/#>/g,"–"):""])}
  hits.sort((a,b)=>a[0]-b[0]);
  main.innerHTML=`<h1>Search: ${esc(q)}</h1><p class="mut">${hits.length} lectures</p>`+hits.map(([_,l,s])=>`<div class="card"><a href="#/l/${l.id}">${esc(l.t)}</a><div class="mut">${esc(s.replace(/\s+/g," "))}</div></div>`).join("");
}
function route(){
  token++; const [,v,id]=location.hash.split("/"); document.body.classList.remove("side");
  if(v==="l"){if(id!==cur)tab="concept";lecture(id);window.scrollTo(0,0);return}
  cur=null;tree();window.scrollTo(0,0);
  ({gallery:()=>gallery(id),plan,notes:mynotes,revise}[v]||home)();
}
/* ---------- events ---------- */
document.addEventListener("click",e=>{
  const t=e.target;
  if(t.dataset.done){S.done[t.dataset.done]=t.checked;save();tree();document.querySelectorAll(`input[data-done="${t.dataset.done}"]`).forEach(x=>x.checked=t.checked);return}
  if(t.dataset.mode){S.mode=t.dataset.mode;save();tree();if(!cur&&!location.hash.slice(2))home();return}
  if(t.dataset.tab){tab=t.dataset.tab;lecture(cur);return}
  if(t.dataset.lb!==undefined)return showLB(+t.dataset.lb);
  if(t.dataset.star){S.star[t.dataset.star]=!S.star[t.dataset.star];save();tree();t.textContent=S.star[t.dataset.star]?"⭐ Revise list me":"☆ Baad me revise";return}
  if(t.dataset.plan){const i=t.dataset.plan;if(!S.plan.includes(i))S.plan.push(i);save();t.textContent="✓ Plan me hai";return}
  if(t.dataset.rm){S.plan=S.plan.filter(x=>x!==t.dataset.rm);save();return plan()}
  if(t.dataset.up){const i=S.plan.indexOf(t.dataset.up);if(i>0){[S.plan[i-1],S.plan[i]]=[S.plan[i],S.plan[i-1]];save();plan()}return}
  if(t.classList.contains("copy")){navigator.clipboard.writeText(t.dataset.c).then(()=>t.textContent="Copied ✓",()=>t.textContent="Copy nahi hua");return}
  if(t.classList.contains("pin")){const h=t.closest("h2,h3");let n=h.nextElementSibling;if(!n||!n.classList.contains("secnote")){n=document.createElement("textarea");n.className="secnote";n.dataset.k=h.dataset.k;n.placeholder="Is section par note…";h.after(n)}n.focus()}
});
document.addEventListener("change",e=>{if(e.target.classList.contains("sck")){S.sec[e.target.closest("h2,h3").dataset.k]=e.target.checked;save()}});
document.addEventListener("input",e=>{const t=e.target;if(t.id==="mynote"){S.note[t.dataset.id]=t.value;save()}else if(t.classList.contains("secnote")){S.sn[t.dataset.k]=t.value;save()}});
let st;$("#search").oninput=e=>{clearTimeout(st);st=setTimeout(()=>search(e.target.value),250)};
document.addEventListener("keydown",e=>{
  if(!$("#light").hidden){if(e.key==="Escape")$("#light").hidden=true;if(e.key==="ArrowLeft")showLB(li-1);if(e.key==="ArrowRight")showLB(li+1);return}
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(e.key==="/"){e.preventDefault();$("#search").focus()}
  if(cur&&(e.key==="ArrowLeft"||e.key==="ArrowRight")){const n=L[L.indexOf(BY[cur])+(e.key==="ArrowRight"?1:-1)];if(n)location.hash="#/l/"+n.id}
});
$("#menu").onclick=()=>document.body.classList.toggle(innerWidth>850?"noside":"side");
const theme=()=>document.body.classList.toggle("dark",S.dark);
$("#theme").onclick=()=>{S.dark=!S.dark;save();theme();if(cur)lecture(cur)};
window.addEventListener("hashchange",route);
theme();route();
