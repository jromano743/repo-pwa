(() => {
"use strict";
const DB_NAME="task-rpg-db", STORE="game-state", DB_VERSION=1, STATE_KEY="main";
const $=id=>document.getElementById(id);
const todayKey=(date=new Date())=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const uid=()=>crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`;
const defaults=()=>({xp:0,coins:0,fails:0,streak:0,lastStreakDate:null,lastDay:todayKey(),tasks:[],shop:[
{id:"default-xp",name:"✨ +5 XP",cost:50,effect:"xp"},
{id:"default-coins",name:"💎 +100 monedas",cost:100,effect:"coins"},
{id:"default-fail",name:"🧹 Eliminar 1 fallo",cost:30,effect:"fail"}
]});
let db,state=defaults(),editingTaskId=null,editingShopId=null;
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:"key"});};req.onsuccess=()=>{db=req.result;resolve();};req.onerror=()=>reject(req.error);});}
function persist(){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put({key:STATE_KEY,value:state});tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);});}
function readState(){return new Promise((resolve,reject)=>{const req=db.transaction(STORE,"readonly").objectStore(STORE).get(STATE_KEY);req.onsuccess=()=>resolve(req.result?.value||null);req.onerror=()=>reject(req.error);});}
function dayNumber(key){const [y,m,d]=key.split("-").map(Number);return Math.floor(Date.UTC(y,m-1,d)/86400000);}
function normalizeState(raw){
 const base=defaults();if(!raw||typeof raw!=="object")return base;
 return {...base,...raw,xp:nonNegative(raw.xp),coins:nonNegative(raw.coins),fails:nonNegative(raw.fails),streak:nonNegative(raw.streak),
 tasks:Array.isArray(raw.tasks)?raw.tasks.map(t=>({id:String(t.id||uid()),text:String(t.text||"").slice(0,500),daily:!!t.daily,completed:!!t.completed,failed:!!t.failed,completedOn:t.completedOn||null,createdAt:t.createdAt||new Date().toISOString()})).filter(t=>t.text.trim()):[],
 shop:Array.isArray(raw.shop)?raw.shop.map(i=>({id:String(i.id||uid()),name:String(i.name||"Artículo").slice(0,80),cost:Math.max(1,nonNegative(i.cost)),effect:["xp","coins","fail","custom"].includes(i.effect)?i.effect:"custom"})):base.shop,
 lastDay:/^\d{4}-\d{2}-\d{2}$/.test(raw.lastDay||"")?raw.lastDay:todayKey(),
 lastStreakDate:raw.lastStreakDate||null};
}
function nonNegative(v){const n=Math.floor(Number(v));return Number.isFinite(n)?Math.max(0,n):0;}
/* Al volver a abrir la app se resuelve cada día que pasó. Una diaria pendiente
   genera un fallo por cada día vencido; luego queda disponible para hoy. */
async function processDayChange(){
 const today=todayKey(),gap=dayNumber(today)-dayNumber(state.lastDay||today);
 if(gap<=0){state.lastDay=today;return;}
 const dailyCount=state.tasks.filter(t=>t.daily).length;
 if(gap>0){
   state.tasks.forEach(t=>{
     if(!t.daily)return;
     if(!t.completed&&!t.failed)state.fails+=gap;else state.fails+=Math.max(0,gap-1);
     t.completed=false;t.failed=false;t.completedOn=null;
   });
   if(state.lastStreakDate!==today && state.lastStreakDate!==previousDay(today))state.streak=0;
   state.lastDay=today;
   await persist();
 }
}
function previousDay(key){const d=new Date(`${key}T12:00:00`);d.setDate(d.getDate()-1);return todayKey(d);}
function level(){return Math.floor(state.xp/10)+1;}
function render(){
 $("xp").textContent=state.xp;$("coins").textContent=state.coins;$("fails").textContent=state.fails;$("streak").textContent=state.streak;$("level").textContent=level();
 const progress=state.xp%10*10;$("xpFill").style.width=progress+"%";$("xpLabel").textContent=`${state.xp%10} / 10 XP`;
 const daily=state.tasks.filter(t=>t.daily),normal=state.tasks.filter(t=>!t.daily);
 $("dailyCount").textContent=daily.length;$("taskCount").textContent=normal.length;
 $("dailyList").innerHTML=daily.map(taskHTML).join("");$("taskList").innerHTML=normal.map(taskHTML).join("");
 $("dailyEmpty").classList.toggle("hidden",daily.length>0);$("taskEmpty").classList.toggle("hidden",normal.length>0);
 $("shop").innerHTML=state.shop.map(item=>`<div class="shop-item" data-shop-id="${esc(item.id)}"><div class="shop-info"><div class="shop-name">${esc(item.name)}</div><div class="shop-cost">💰 ${item.cost} monedas</div></div><div class="shop-actions"><button class="buy-button" data-action="buy">Comprar</button><button class="small-icon-button" data-action="edit-shop" aria-label="Editar artículo">✎</button></div></div>`).join("");
}
function taskHTML(t){return `<article class="task ${t.completed?"done":""} ${t.failed?"failed":""} ${t.daily?"daily-task":""}" data-task-id="${esc(t.id)}"><span class="task-marker"></span><div class="task-text">${esc(t.text)}</div><div class="task-actions"><button class="complete" data-action="complete" title="Completar" aria-label="Completar" ${t.completed?"disabled":""}>✓</button><button class="fail" data-action="fail" title="Marcar como fallada" aria-label="Marcar como fallada" ${t.completed?"disabled":""}>✕</button><button class="edit" data-action="edit" title="Editar" aria-label="Editar">✎</button></div></article>`;}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function addTask(){const text=$("taskText").value.trim();if(!text)return;state.tasks.push({id:uid(),text,daily:$("isDaily").checked,completed:false,completedOn:null,createdAt:new Date().toISOString()});$("taskText").value="";$("isDaily").checked=false;await persist();render();}
function handleDailyStreak(){
 const today=todayKey();if(state.lastStreakDate===today)return;
 if(state.lastStreakDate===previousDay(today))state.streak++;else state.streak=1;
 state.lastStreakDate=today;
}
async function completeTask(id){const t=state.tasks.find(x=>x.id===id);if(!t||t.completed)return;t.completed=true;t.failed=false;t.completedOn=t.daily?todayKey():null;state.xp++;state.coins+=10;if(t.daily)handleDailyStreak();else state.tasks=state.tasks.filter(x=>x.id!==id);await persist();render();}
async function failTask(id){const t=state.tasks.find(x=>x.id===id);if(!t||t.completed)return;state.fails++;if(t.daily){t.failed=true;t.completed=false;t.completedOn=todayKey();}else state.tasks=state.tasks.filter(x=>x.id!==id);await persist();render();}
function openTaskEditor(id){const t=state.tasks.find(x=>x.id===id);if(!t)return;editingTaskId=id;$("editTaskText").value=t.text;$("editTaskDaily").checked=t.daily;$("taskDialog").showModal();}
async function saveTaskEditor(e){e.preventDefault();const t=state.tasks.find(x=>x.id===editingTaskId);if(!t)return;const text=$("editTaskText").value.trim();if(!text)return;t.text=text;t.daily=$("editTaskDaily").checked;await persist();$("taskDialog").close();render();}
async function deleteTask(){const t=state.tasks.find(x=>x.id===editingTaskId);if(!t)return;if(!confirm(`¿Eliminar la misión "${t.text}"?`))return;state.tasks=state.tasks.filter(x=>x.id!==editingTaskId);await persist();$("taskDialog").close();render();}
function openShopEditor(id=null){editingShopId=id;const item=id?state.shop.find(x=>x.id===id):null;$("shopDialogTitle").textContent=item?"Editar artículo":"Nuevo artículo";$("shopName").value=item?.name||"";$("shopCost").value=item?.cost||"";$("shopEffect").value=item?.effect||"custom";$("deleteShopBtn").hidden=!item;$("shopDialog").showModal();}
async function saveShopEditor(e){e.preventDefault();const name=$("shopName").value.trim(),cost=Number($("shopCost").value);if(!name||!Number.isInteger(cost)||cost<1)return;if(editingShopId){const item=state.shop.find(x=>x.id===editingShopId);if(item)Object.assign(item,{name,cost,effect:$("shopEffect").value});}else state.shop.push({id:uid(),name,cost,effect:$("shopEffect").value});await persist();$("shopDialog").close();render();}
async function deleteShop(){if(!editingShopId||!confirm("¿Eliminar este artículo de la tienda?"))return;state.shop=state.shop.filter(x=>x.id!==editingShopId);await persist();$("shopDialog").close();render();}
async function buyItem(id){const item=state.shop.find(x=>x.id===id);if(!item)return;if(state.coins<item.cost){alert("No tenés monedas suficientes.");return;}if(item.effect==="custom"){alert("¡Canje realizado! Disfrutá tu recompensa.");}state.coins-=item.cost;if(item.effect==="xp")state.xp+=5;if(item.effect==="coins")state.coins+=100;if(item.effect==="fail")state.fails=Math.max(0,state.fails-1);await persist();render();}
function exportJSON(){const payload={app:"task-rpg",schemaVersion:1,exportedAt:new Date().toISOString(),state};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`task-rpg-${todayKey()}.json`;a.click();URL.revokeObjectURL(url);$("dataStatus").textContent="Respaldo exportado correctamente.";}
async function importJSON(){const file=$("importFile").files[0];if(!file){$("dataStatus").textContent="Seleccioná un archivo JSON.";return;}let payload;try{payload=JSON.parse(await file.text());}catch{$("dataStatus").textContent="El archivo no contiene JSON válido.";return;}const raw=payload?.state||payload;if(!raw||!Array.isArray(raw.tasks)||!Array.isArray(raw.shop)){ $("dataStatus").textContent="Formato no reconocido. Se necesita un respaldo de Task RPG.";return;}if(!confirm("Esto reemplazará tu progreso y tus misiones actuales. ¿Continuar?"))return;state=normalizeState(raw);await processDayChange();await persist();render();$("importFile").value="";$("dataStatus").textContent="Respaldo importado correctamente.";}
function bind(){
 $("addTaskBtn").addEventListener("click",addTask);$("taskText").addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();addTask();}});
 $("dataMenuBtn").addEventListener("click",()=>{$("dataStatus").textContent="";$("dataDialog").showModal();});
 $("exportBtn").addEventListener("click",exportJSON);$("importBtn").addEventListener("click",importJSON);
 $("taskForm").addEventListener("submit",saveTaskEditor);$("deleteTaskBtn").addEventListener("click",deleteTask);
 $("addShopBtn").addEventListener("click",()=>openShopEditor());$("shopForm").addEventListener("submit",saveShopEditor);$("deleteShopBtn").addEventListener("click",deleteShop);
 document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>b.closest("dialog").close()));
 $("dailyList").addEventListener("click",taskAction);$("taskList").addEventListener("click",taskAction);
 async function taskAction(e){const btn=e.target.closest("[data-action]"),row=e.target.closest("[data-task-id]");if(!btn||!row)return;const id=row.dataset.taskId;switch(btn.dataset.action){case"complete":await completeTask(id);break;case"fail":await failTask(id);break;case"edit":openTaskEditor(id);break;}}
 $("shop").addEventListener("click",e=>{const btn=e.target.closest("[data-action]"),row=e.target.closest("[data-shop-id]");if(!btn||!row)return;if(btn.dataset.action==="buy")buyItem(row.dataset.shopId);if(btn.dataset.action==="edit-shop")openShopEditor(row.dataset.shopId);});
}
(async()=>{try{await openDB();const stored=await readState();if(stored)state=normalizeState(stored);await processDayChange();await persist();bind();render();}catch(err){console.error(err);document.body.innerHTML='<p style="padding:24px;color:white">No se pudo iniciar el almacenamiento local (IndexedDB). Revisá los permisos del navegador.</p>';}})();
})();