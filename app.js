(()=>{
/* Organigrama interactivo — sitio estático.
   Datos: data/people.js (window.ORG_DATA). Fotos: carpeta photos/.
   Para editar abre la página con #admin al final de la dirección (ej. https://usuario.github.io/organigrama/#admin). */
const KEY='orgchart-draft:'+location.pathname;
const ADMIN=/(^|[#&])admin\b/.test(location.hash);
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const HEAD=['ID','Nombre','Puesto','ID Jefe','Nombre Jefe'];
const PHOTO_RE=/^photos\/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|webp)$/i;
const D=(window.ORG_DATA&&Array.isArray(window.ORG_DATA.people))?window.ORG_DATA:null;

const MARKUP=`
<header>
  <h1>Organigrama</h1>
  <span class="stat" id="stat"></span>
  <span class="stat" id="upd" style="margin:0"></span>
  <input type="search" id="q" placeholder="Buscar nombre, puesto o ID…" aria-label="Buscar">
  <select id="lvl" aria-label="Ver hasta nivel"></select>
  <button class="btn" id="expAll" title="Expandir todos los equipos">Expandir todo</button>
  <button class="btn" id="colAll" title="Contraer todos los equipos">Contraer todo</button>
  <button class="btn" id="zOut" title="Alejar">−</button><span id="zv" class="stat" style="margin:0;min-width:34px;text-align:center">100%</span><button class="btn" id="zIn" title="Acercar">+</button>
  <button class="btn ed" id="undo" title="Deshacer (Ctrl+Z)">↶ Deshacer</button>
  <span class="sep ed"></span>
  <button class="btn pri ed" id="add">+ Agregar persona</button>
  <button class="btn ed" id="photos" title="Elige varias fotos; se asignan por el nombre del archivo (ID de empleado o nombre)">Subir fotos</button>
  <button class="btn ed" id="imp" title="Reemplaza el organigrama actual con el contenido del archivo">Importar Excel</button>
  <input type="file" id="file" accept=".xlsx,.xls,.csv" hidden>
  <button class="btn ed" id="exp">Exportar Excel</button>
  <button class="btn ed" id="tpl">Plantilla</button>
  <button class="btn ed" id="paste" title="Pega filas copiadas desde Excel">Pegar tabla</button>
  <button class="btn ed" id="copy" title="Copia la tabla para pegarla en Excel">Copiar tabla</button>
  <button class="btn ed" id="reset">Ejemplo</button>
  <button class="btn ed" id="help">¿Cómo publico?</button>
</header>
<div id="pubbar" class="ed" hidden><span id="pubT"></span><button class="btn" id="discard">Descartar cambios</button><button class="btn pri" id="pub">Descargar paquete para GitHub</button></div>
<div id="notice" hidden><div id="noticeT"></div><button id="noticeX" aria-label="Cerrar aviso">✕</button></div>
<main id="wrap"><div class="tree" id="tree"></div></main>
<div class="foot"><span class="ed">Modo administrador · arrastra una tarjeta sobre otra para cambiar de jefe · arrastra una foto sobre una tarjeta para asignarla · clic para editar. Los cambios no se ven en el sitio hasta subir el paquete a GitHub.</span><span class="vw">Clic en una persona para ver sus datos · ▾ muestra u oculta su equipo.</span></div>
<aside id="drawer" aria-label="Datos de la persona">
  <div class="dh"><h2 id="dt">Persona</h2><button class="btn" id="dx" aria-label="Cerrar">✕</button></div>
  <div class="ph" id="phblk"><div id="phav"></div>
    <div class="ed" style="display:flex;flex-direction:column;gap:6px"><button class="btn" id="b-photo">Subir foto</button><button class="btn" id="b-photodel">Quitar foto</button></div></div>
  <input type="file" id="photoFile" accept="image/*" hidden>
  <input type="file" id="bulkFile" accept="image/*" multiple hidden>
  <label>Nombre<input id="f-name" autocomplete="off"></label>
  <label>Puesto<input id="f-title" autocomplete="off"></label>
  <label>ID de empleado<input id="f-id" autocomplete="off" placeholder="(se genera si lo dejas vacío)"></label>
  <label>Reporta a<select id="f-parent"></select></label>
  <button class="btn pri ed" id="b-save">Guardar</button>
  <div id="extra" class="ed" style="display:flex;flex-direction:column;gap:10px">
    <button class="btn" id="b-add">+ Agregar subordinado</button>
    <div class="row"><button class="btn" id="b-prev">◀ Mover antes</button><button class="btn" id="b-next">Mover después ▶</button></div>
    <hr>
    <button class="btn danger" id="b-del1">Eliminar (su equipo pasa a su jefe)</button>
    <button class="btn danger" id="b-del2">Eliminar con todo su equipo</button>
  </div>
</aside>
<div id="modal" hidden>
  <div class="mbox">
    <h3 id="mt"></h3><p id="mp"></p>
    <textarea id="mta" spellcheck="false"></textarea>
    <div class="row" style="justify-content:flex-end"><button class="btn" id="mc" style="flex:none">Cerrar</button><button class="btn pri" id="mok" style="flex:none">Aceptar</button></div>
  </div>
</div>
<div id="toast" hidden><span id="toastT"></span><button id="toastA" hidden></button></div>`;
document.body.classList.add('ro');
document.body.insertAdjacentHTML('afterbegin',MARKUP);

let people=[],collapsed=new Set(),hist=[],editing=null,newParent='',zoom=1,q='',dragId=null,modalMode=null;
let editor=ADMIN,pubSnap='',pubPhotos=new Set();
const pend=new Map(),urls=new Map();   /* fotos nuevas aún no subidas a GitHub: nombre -> Blob / URL local */

/* ---------- datos de ejemplo ---------- */
function sample(){
  const L=[
    ['124668','CARLOS HUMBERTO PEREZ','Stockroom Manager Sr',''],
    ['142843','Roberto CAMACHO','Sr Logistics Supervisor','124668'],
    ['83455','Angel CERVANTES','Stockroom Supervisor','142843'],
    ['124387','JESUS LIMON','Material Handler','142843'],
    ['131017','JOSE VICENTE RODRIGUEZ','Stockroom Supervisor','142843'],
    ['128616','Jaqueline LOPEZ','Logistics Leader','142843'],
    ['98849','Juan ARMENTA','Stockroom Supervisor','142843'],
    ['84049','LORENA GUTIERREZ','Stockroom Clerk','142843'],
    ['83457','MIGUEL CAMACHO','Stockroom Supervisor','142843'],
    ['83452','Mario GARCIA','PACKER SUPERVISOR','142843'],
    ['83748','Deysi MARTINEZ','Logistics Supervisor','142843'],
    ['83454','Monica RAMIREZ','Shipping Supervisor','142843'],
    ['83456','Rocio VALENZUELA','Stockroom Supervisor','142843']];
  const team=(p,a)=>a.forEach(([n,t])=>L.push(['',n,t,p]));
  team('83748',[['Alan GARATE','Logistics Assistant'],['Anuar BETANCOURT','Logistics Assistant'],['Daniel RODRIGUEZ','Logistics Assistant'],['Edgar CONTRERAS','Stockroom Clerk'],['GRISEIDA RAMIREZ','Logistics Assistant'],['Leslie GALINDO','Logistics Analyst'],['Pablo REYES','Logistics Assistant'],['RAUL GALINDO','Interns']]);
  team('83454',[['ANGEL SILVA','File Clerk'],['Diana MONARREZ','File Clerk'],['Esmeralda MARQUEZ','File Clerk'],['Evelin SOLIS','File Clerk'],['Iris PEREZ','File Clerk'],['JOSE OSCAR RIVERA','File Clerk'],['Jaqueline RUBIO','File Clerk'],['LEONARDO TREJO','File Clerk'],['Triztan GIL','Material Handler']]);
  team('83456',[['Abraham CASTREJON','Material Handler'],['CESAR VILLAMAR','Material Handler'],['Daniel MARTINEZ','Stockroom Clerk'],['Elmer DOMINGUEZ','Material Handler'],['Juan PEREZ','Material Handler'],['Raul CANTABRANA','Material Handler'],['UBALDI RUDI GABRIEL','Material Handler'],['Urifeldo BRAVO','Material Handler']]);
  let n=1;
  return L.map(([id,name,title,parent])=>({id:id||'EJ-'+String(n++).padStart(3,'0'),name,title,parent}));
}

/* ---------- modelo ---------- */
function sanitize(list){
  const out=[],used=new Set();let n=1;
  for(const r of list||[]){
    if(!r||!String(r.name??'').trim())continue;
    let id=String(r.id??'').trim();
    if(!id||used.has(id)){do{id='N-'+String(n++).padStart(3,'0')}while(used.has(id))}
    used.add(id);
    const o={id,name:String(r.name).trim(),title:String(r.title??'').trim(),parent:String(r.parent??'').trim()};
    if(typeof r.photo==='string'&&PHOTO_RE.test(r.photo))o.photo=r.photo;
    out.push(o);
  }
  const byId=new Map(out.map(p=>[p.id,p]));
  out.forEach(p=>{if(p.parent===p.id||!byId.has(p.parent))p.parent=''});
  for(const p of out){const seen=new Set([p.id]);let c=byId.get(p.parent);
    while(c){if(seen.has(c.id)){p.parent='';break}seen.add(c.id);c=byId.get(c.parent)}}
  return out;
}
function idx(){
  const byId=new Map(people.map(p=>[p.id,p])),kids=new Map(),tot=new Map(),depth=new Map();
  people.forEach(p=>{const k=byId.has(p.parent)?p.parent:'';if(!kids.has(k))kids.set(k,[]);kids.get(k).push(p)});
  const walk=(p,d)=>{depth.set(p.id,d);let t=0;for(const c of kids.get(p.id)||[])t+=1+walk(c,d+1);tot.set(p.id,t);return t};
  (kids.get('')||[]).forEach(r=>walk(r,0));
  return{byId,kids,tot,depth};
}
function descendants(id,kids){const s=new Set(),st=[id];while(st.length){for(const c of kids.get(st.pop())||[]){s.add(c.id);st.push(c.id)}}return s}
function applyLevel(n){const{kids,depth}=idx();collapsed=new Set(people.filter(p=>(kids.get(p.id)||[]).length&&(depth.get(p.id)??0)>=n-1).map(p=>p.id))}
const pSnap=()=>JSON.stringify(people.map(p=>[p.id,p.name,p.title,p.parent,p.photo||'']));
const snap=()=>JSON.stringify({people,collapsed:[...collapsed]});
function push(){hist.push(snap());if(hist.length>60)hist.shift()}
function save(){if(!editor)return;try{localStorage.setItem(KEY,JSON.stringify({people,collapsed:[...collapsed],base:D&&D.updated||''}))}catch(e){}}
function commit(){save();render()}
const pendingNames=()=>[...new Set(people.map(p=>p.photo).filter(n=>n&&pend.has(n)&&!pubPhotos.has(n)))];
const dirty=()=>editor&&(pSnap()!==pubSnap||pendingNames().length>0);

/* ---------- vista ---------- */
const ini=n=>n.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const hue=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%360;return h};
const photoSrc=p=>urls.get(p.photo)||p.photo;
const avatar=(p,cls)=>`<div class="av ${cls||''}" style="background:hsl(${hue(p.name)} 45% 82%)"><span>${esc(ini(p.name))}</span>${p.photo?`<img src="${esc(photoSrc(p))}" alt="" loading="lazy">`:''}</div>`;

function render(){
  const{byId,kids,tot,depth}=idx();
  const match=new Set(),force=new Set();
  if(q){const nq=norm(q);people.forEach(p=>{if(norm(p.name+' '+p.title+' '+p.id).includes(nq))match.add(p.id)});
    match.forEach(id=>{let c=byId.get(byId.get(id).parent);while(c){force.add(c.id);c=byId.get(c.parent)}})}
  const open=id=>!collapsed.has(id)||force.has(id);
  const card=p=>{
    const k=kids.get(p.id)||[];
    const cls='card'+(p.id===editing?' sel':'')+(q?(match.has(p.id)?' match':' dim'):'');
    return `<div class="${cls}" ${editor?'draggable="true"':''} data-id="${esc(p.id)}" tabindex="0">${avatar(p)}<div class="info"><div class="nm">${esc(p.name)}</div><div class="tt">${esc(p.title)}${p.id?' ('+esc(p.id)+')':''}</div>${k.length?`<div class="ct">${k.length} / ${tot.get(p.id)}</div>`:''}</div></div>`;
  };
  const node=p=>{
    const k=kids.get(p.id)||[],o=open(p.id);
    let h=`<li><div class="nodewrap">${card(p)}${k.length?`<button class="tog" data-tog="${esc(p.id)}" title="${o?'Contraer equipo':'Expandir equipo'}">${o?'▾':'▸'} ${k.length}</button>`:''}</div>`;
    if(k.length&&o){
      const leaves=k.filter(c=>!(kids.get(c.id)||[]).length),br=k.filter(c=>(kids.get(c.id)||[]).length);
      h+='<ul>';
      if(leaves.length){const cols=leaves.length>=13?3:leaves.length>=2?2:1;
        h+=`<li class="stack"><div class="grid" style="grid-template-columns:repeat(${cols},var(--cw))">${leaves.map(card).join('')}</div></li>`}
      h+=br.map(node).join('')+'</ul>';
    }
    return h+'</li>';
  };
  const roots=kids.get('')||[];
  $('tree').innerHTML=roots.length?'<ul>'+roots.map(node).join('')+'</ul>':'<div class="empty">No hay personas todavía.<br>Abre la página con <b>#admin</b> al final de la dirección para cargar tu Excel.</div>';
  $('tree').style.zoom=zoom;$('zv').textContent=Math.round(zoom*100)+'%';
  const maxD=Math.max(-1,...depth.values())+1;
  $('stat').textContent=`${people.length} personas · ${maxD} niveles`+(q?` · ${match.size} coincidencias`:'');
  const sel=$('lvl');sel.innerHTML='<option value="" selected disabled>Ver hasta nivel…</option>'+Array.from({length:maxD},(_,i)=>`<option value="${i+1}">Nivel ${i+1}</option>`).join('');
  $('undo').disabled=!hist.length;
  if(D&&D.updated){const d=new Date(D.updated);if(!isNaN(d))$('upd').textContent='Actualizado: '+d.toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'})}
  if(editor){const d=dirty();$('pubbar').hidden=!d;if(d)$('pubT').textContent='Tienes cambios que el sitio aún no muestra. Descarga el paquete y súbelo a tu repositorio de GitHub (¿Cómo publico?).'}
}
$('tree').addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true);

/* ---------- avisos ---------- */
let tT;
function toast(msg,label,fn){
  $('toastT').textContent=msg;const a=$('toastA');
  if(label){a.hidden=false;a.textContent=label;a.onclick=()=>{fn();$('toast').hidden=true}}else a.hidden=true;
  $('toast').hidden=false;clearTimeout(tT);tT=setTimeout(()=>$('toast').hidden=true,label?7000:4500);
}
function notice(lines){
  if(!lines.length){$('notice').hidden=true;return}
  $('noticeT').innerHTML=esc(lines.slice(0,6).join(' · '))+(lines.length>6?` · … y ${lines.length-6} más`:'');
  $('notice').hidden=false;
}
$('noticeX').onclick=()=>$('notice').hidden=true;

/* ---------- acciones ---------- */
function undo(){
  if(!hist.length)return;
  const s=JSON.parse(hist.pop());people=sanitize(s.people);collapsed=new Set(s.collapsed);
  if(editing&&editing!=='__new__'&&!people.some(p=>p.id===editing))closeDrawer();
  commit();if(editing)fillDrawer();
}
function move(id,toId){
  const{kids,byId}=idx();const p=byId.get(id);
  if(!p||id===toId||(toId&&descendants(id,kids).has(toId)))return;
  if(p.parent===toId)return;
  push();p.parent=toId;if(toId)collapsed.delete(toId);commit();
  toast(`${p.name} ahora reporta a ${toId?byId.get(toId).name:'nadie (nivel superior)'}`,'Deshacer',undo);
}
function remove(id,withTeam){
  const{kids,byId}=idx();const p=byId.get(id);if(!p)return;
  const n=descendants(id,kids).size;
  push();
  if(withTeam){const d=descendants(id,kids);d.add(id);people=people.filter(x=>!d.has(x.id));d.forEach(x=>collapsed.delete(x))}
  else{people.forEach(x=>{if(x.parent===id)x.parent=p.parent});people=people.filter(x=>x.id!==id);collapsed.delete(id)}
  closeDrawer();commit();
  toast(`Eliminado: ${p.name}`+(withTeam&&n?` y su equipo (${n})`:''),'Deshacer',undo);
}

/* ---------- fotos (se guardan en este navegador hasta descargar el paquete) ---------- */
const idb=(()=>{
  let db;const open=()=>db||(db=new Promise((ok,no)=>{const r=indexedDB.open('orgchart-photos:'+location.pathname,1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
  return{
    put:async(k,v)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('p','readwrite');t.objectStore('p').put(v,k);t.oncomplete=ok;t.onerror=()=>no(t.error)})},
    all:async()=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('p'),s=t.objectStore('p'),k=s.getAllKeys(),v=s.getAll();t.oncomplete=()=>ok(k.result.map((x,i)=>[x,v.result[i]]));t.onerror=()=>no(t.error)})}
  };
})();
async function thumb(file,size=256){
  let src,w,h,url;
  try{src=await createImageBitmap(file);w=src.width;h=src.height}
  catch(e){
    url=URL.createObjectURL(file);
    src=await new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>no(new Error('img'));im.src=url});
    w=src.naturalWidth;h=src.naturalHeight;
  }
  const s=Math.min(w,h),cv=document.createElement('canvas');cv.width=cv.height=size;
  cv.getContext('2d').drawImage(src,(w-s)/2,(h-s)*0.2,s,s,0,0,size,size);
  if(url)URL.revokeObjectURL(url);
  return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('blob')),'image/jpeg',0.85));
}
async function prepPhoto(p,file){
  const blob=await thumb(file);
  const name=`photos/${p.id.replace(/[^A-Za-z0-9_-]/g,'_')}-${Date.now().toString(36)}.jpg`;
  pend.set(name,blob);urls.set(name,URL.createObjectURL(blob));
  try{await idb.put(name,blob)}catch(e){}
  return name;
}
async function setPhoto(id,file){
  const p=people.find(x=>x.id===id);if(!p)return;
  toast('Procesando foto…');
  try{const name=await prepPhoto(p,file);push();p.photo=name;commit();if(editing===id)fillDrawer();toast('Foto asignada a '+p.name)}
  catch(e){toast('No pude leer esa imagen. Usa JPG, PNG o WebP')}
}
async function bulkPhotos(files){
  const byEid=new Map(people.map(p=>[norm(p.id),p])),byName=new Map(people.map(p=>[norm(p.name),p]));
  push();let ok=0;const miss=[];
  for(const f of files){
    const nb=norm(f.name.replace(/\.[^.]+$/,''));
    const p=byEid.get(nb)||byName.get(nb)||(()=>{const t=nb.split(' ').find(t=>byEid.has(t));return t&&byEid.get(t)})();
    if(!p){miss.push(f.name);continue}
    try{toast(`Procesando fotos… ${ok+1}`);p.photo=await prepPhoto(p,f);ok++}catch(e){miss.push(f.name+' (ilegible)')}
  }
  if(ok){commit()}else hist.pop();
  notice(miss.length?[`${miss.length} foto(s) sin coincidencia: ${miss.join(', ')}. Nombra cada archivo con el ID de empleado (ej. 124668.jpg) o con el nombre exacto.`]:[]);
  toast(`Fotos asignadas: ${ok}`+(miss.length?` · sin coincidencia: ${miss.length}`:''));
}

/* ---------- panel de datos ---------- */
function fillDrawer(){
  const{byId,kids}=idx();const isNew=editing==='__new__';
  const p=isNew?{id:'',name:'',title:'',parent:newParent}:byId.get(editing);
  if(!p){closeDrawer();return}
  $('dt').textContent=isNew?'Agregar persona':(editor?'Editar persona':'Persona');
  $('f-name').value=p.name;$('f-title').value=p.title;$('f-id').value=p.id;
  ['f-name','f-title','f-id'].forEach(i=>$(i).readOnly=!editor);$('f-parent').disabled=!editor;
  $('phblk').hidden=isNew;$('phav').innerHTML=isNew?'':avatar(p,'big');$('b-photodel').hidden=!p.photo;
  const ban=isNew?new Set():descendants(p.id,kids);if(!isNew)ban.add(p.id);
  const opts=people.filter(x=>!ban.has(x.id)).sort((a,b)=>a.name.localeCompare(b.name,'es'));
  $('f-parent').innerHTML='<option value="">— Sin jefe (nivel superior) —</option>'+opts.map(x=>`<option value="${esc(x.id)}">${esc(x.name)} · ${esc(x.title)}</option>`).join('');
  $('f-parent').value=p.parent;
  $('extra').hidden=isNew;$('b-save').textContent=isNew?'Crear':'Guardar cambios';
  if(!isNew){const n=descendants(p.id,kids).size;$('b-del2').hidden=!n;$('b-del2').textContent=`Eliminar con todo su equipo (${n})`}
}
function openDrawer(id,parent){editing=id;newParent=parent||'';document.body.classList.add('dopen');fillDrawer();render();if(editor)setTimeout(()=>$('f-name').focus(),0)}
function closeDrawer(){editing=null;document.body.classList.remove('dopen');render()}
function saveDrawer(){
  if(!editor)return;
  const name=$('f-name').value.trim(),title=$('f-title').value.trim();let id=$('f-id').value.trim();const parent=$('f-parent').value;
  if(!name){toast('Escribe el nombre');$('f-name').focus();return}
  if(editing==='__new__'){
    if(!id){let n=people.length+1;do{id='N-'+String(n++).padStart(3,'0')}while(people.some(x=>x.id===id))}
    else if(people.some(x=>x.id===id)){toast('Ya existe ese ID');return}
    push();people.push({id,name,title,parent});if(parent)collapsed.delete(parent);
    editing=id;commit();fillDrawer();toast('Persona agregada');return;
  }
  const p=people.find(x=>x.id===editing);if(!p)return;
  if(!id)id=p.id;
  if(id!==p.id&&people.some(x=>x.id===id)){toast('Ya existe ese ID');return}
  push();
  if(id!==p.id){people.forEach(x=>{if(x.parent===p.id)x.parent=id});if(collapsed.delete(p.id))collapsed.add(id);p.id=id;editing=id}
  p.name=name;p.title=title;
  if(parent!==p.parent){p.parent=parent;if(parent)collapsed.delete(parent)}
  commit();fillDrawer();toast('Cambios guardados');
}
function shift(dir){
  const{kids,byId}=idx();const p=byId.get(editing);if(!p)return;
  const has=x=>(kids.get(x.id)||[]).length>0;
  const sib=people.filter(x=>x.parent===p.parent&&has(x)===has(p));
  const i=sib.indexOf(p),o=sib[i+dir];if(!o)return;
  push();const a=people.indexOf(p),b=people.indexOf(o);[people[a],people[b]]=[people[b],people[a]];commit();
}

/* ---------- Excel / tablas ---------- */
const K={
  id:['id','id empleado','id de empleado','numero','numero de empleado','no empleado','num empleado','clave','emp id','employee id','id persona'],
  name:['nombre','name','empleado','nombre completo','colaborador'],
  title:['puesto','cargo','title','posicion','job title','job'],
  pid:['id jefe','id del jefe','jefe id','reporta a id','id supervisor','manager id','id lider','id superior'],
  pname:['jefe','nombre jefe','nombre del jefe','reporta a','supervisor','lider','manager','superior']
};
function rowsToPeople(rows){
  const get=(r,k)=>{for(const key in r)if(K[k].includes(norm(key)))return String(r[key]??'').trim();return ''};
  const warn=[],list=[],raws=[],used=new Set();let auto=1;
  for(const r of rows){
    const name=get(r,'name');if(!name)continue;
    let id=get(r,'id');
    if(!id||used.has(id)){if(id)warn.push(`ID repetido ${id} (${name}): se asignó otro`);do{id='N-'+String(auto++).padStart(3,'0')}while(used.has(id))}
    used.add(id);list.push({id,name,title:get(r,'title'),parent:''});raws.push([get(r,'pid'),get(r,'pname')]);
  }
  const byId=new Map(list.map(p=>[p.id,p])),byName=new Map();
  list.forEach(p=>{const k=norm(p.name);if(!byName.has(k))byName.set(k,p)});
  list.forEach((p,i)=>{
    const[pid,pn]=raws[i];if(!pid&&!pn)return;
    const t=(pid&&(byId.get(pid)||byName.get(norm(pid))))||(pn&&(byId.get(pn)||byName.get(norm(pn))));
    if(t&&t!==p)p.parent=t.id;else warn.push(`${p.name}: no se encontró a su jefe «${pid||pn}», quedó en nivel superior`);
  });
  const before=list.map(p=>p.parent);const clean=sanitize(list);
  clean.forEach((p,i)=>{if(before[i]&&!p.parent)warn.push(`${p.name}: jefe circular, quedó en nivel superior`)});
  return{list:clean,warn};
}
function applyImport(rows){
  const res=rowsToPeople(rows);
  if(!res.list.length){toast('No encontré filas con una columna «Nombre»');return false}
  const oldId=new Map(people.map(p=>[p.id,p])),oldName=new Map(people.map(p=>[norm(p.name),p]));
  let kept=0;res.list.forEach(p=>{const o=oldId.get(p.id)||oldName.get(norm(p.name));if(o&&o.photo){p.photo=o.photo;kept++}});
  push();people=res.list;applyLevel(3);closeDrawer();commit();notice(res.warn);
  toast(`Importadas ${people.length} personas`+(kept?` · ${kept} fotos conservadas`:''),'Deshacer',undo);return true;
}
function parseDelim(text){
  const lines=text.replace(/\r/g,'').split('\n').filter(l=>l.trim());if(lines.length<2)return[];
  const d=lines[0].includes('\t')?'\t':lines[0].includes(';')?';':',';
  const sp=l=>l.split(d).map(s=>s.replace(/^"|"$/g,'').trim());const h=sp(lines[0]);
  return lines.slice(1).map(l=>{const c=sp(l),o={};h.forEach((k,i)=>o[k]=c[i]??'');return o});
}
function tableRows(){
  const{byId,kids}=idx(),out=[];
  const walk=p=>{out.push([p.id,p.name,p.title,byId.has(p.parent)?p.parent:'',(byId.get(p.parent)||{}).name||'']);(kids.get(p.id)||[]).forEach(walk)};
  (kids.get('')||[]).forEach(walk);return out;
}
const tsv=rows=>[HEAD,...rows].map(r=>r.map(c=>String(c).replace(/[\t\r\n]+/g,' ')).join('\t')).join('\n');
function download(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
function saveXlsx(rows,filename){
  if(!window.XLSX){toast('La librería de Excel no cargó (¿sin internet?); usa «Copiar tabla»');return}
  const ws=XLSX.utils.aoa_to_sheet([HEAD,...rows]);ws['!cols']=[{wch:12},{wch:32},{wch:30},{wch:12},{wch:32}];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Organigrama');
  download(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),filename);
  toast('Archivo descargado: '+filename);
}
function openModal(mode,title,text,body,ok){
  modalMode=mode;$('mt').textContent=title;$('mp').textContent=text;$('mta').value=body;$('mok').textContent=ok;
  $('mta').hidden=mode==='info';$('mta').readOnly=mode==='copy';$('mok').hidden=mode==='info'||mode==='copy';
  $('modal').hidden=false;if(mode!=='info')setTimeout(()=>{$('mta').focus();if(mode==='copy')$('mta').select()},0);
}
const HOWTO='1. Se descargó «organigrama-actualizacion.zip». Descomprímelo: trae la carpeta data (los datos) y, si subiste fotos, la carpeta photos.\n2. En tu repositorio de GitHub: Add file → Upload files, y arrastra esas carpetas tal cual. Escribe un comentario y pulsa Commit changes.\n3. En uno o dos minutos GitHub Pages actualiza el sitio. Si no ves el cambio, recarga con Ctrl+F5.\n\nTus cambios siguen guardados en este navegador hasta que el sitio los muestre. Las fotos que ya estaban en el repositorio no hay que volver a subirlas.';

/* ---------- paquete para GitHub ---------- */
async function exportPackage(){
  if(!window.JSZip){toast('La librería ZIP no cargó (¿sin internet?)');return}
  const data={v:2,updated:new Date().toISOString(),collapsed:[...collapsed],people:people.map(p=>({...p}))};
  const zip=new JSZip();
  zip.file('data/people.js','window.ORG_DATA='+JSON.stringify(data,null,1).replace(/</g,'\\u003c')+';\n');
  const names=pendingNames();
  names.forEach(n=>zip.file(n,pend.get(n)));
  const out=await zip.generateAsync({type:'blob'});
  download(out,'organigrama-actualizacion.zip');
  openModal('info','Paquete descargado'+(names.length?` (con ${names.length} foto${names.length>1?'s':''} nueva${names.length>1?'s':''})`:''),HOWTO,'','');
}
function discard(){
  push();
  people=sanitize(D?D.people:sample());collapsed=new Set(D?D.collapsed||[]:[]);if(!D)applyLevel(3);
  closeDrawer();commit();toast('Cambios descartados','Deshacer',undo);
}

/* ---------- eventos ---------- */
const tree=$('tree');
tree.addEventListener('click',e=>{
  const t=e.target.closest('[data-tog]');
  if(t){const id=t.dataset.tog;collapsed.has(id)?collapsed.delete(id):collapsed.add(id);save();render();return}
  const c=e.target.closest('.card');if(c)openDrawer(c.dataset.id);
});
tree.addEventListener('keydown',e=>{if(e.key==='Enter'){const c=e.target.closest('.card');if(c)openDrawer(c.dataset.id)}});
const hasFiles=e=>e.dataTransfer&&Array.from(e.dataTransfer.types||[]).includes('Files');
const canDrop=tid=>{if(!dragId||tid===dragId)return false;const{kids}=idx();return!descendants(dragId,kids).has(tid)};
tree.addEventListener('dragstart',e=>{if(!editor)return;const c=e.target.closest('.card');if(!c)return;dragId=c.dataset.id;c.classList.add('drag');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragId)});
tree.addEventListener('dragover',e=>{if(!editor)return;const c=e.target.closest('.card');if(!c)return;if(hasFiles(e)||canDrop(c.dataset.id)){e.preventDefault();c.classList.add('over')}});
tree.addEventListener('dragleave',e=>{const c=e.target.closest('.card');if(c)c.classList.remove('over')});
tree.addEventListener('drop',e=>{
  if(!editor)return;const c=e.target.closest('.card');if(!c)return;
  if(hasFiles(e)){e.preventDefault();c.classList.remove('over');const f=Array.from(e.dataTransfer.files).find(f=>f.type.startsWith('image/'));if(f)setPhoto(c.dataset.id,f);else toast('Suelta una imagen (JPG, PNG o WebP)');return}
  if(!canDrop(c.dataset.id))return;e.preventDefault();const d=dragId;dragId=null;move(d,c.dataset.id);
});
tree.addEventListener('dragend',()=>{dragId=null;render()});
document.addEventListener('dragover',e=>{if(hasFiles(e))e.preventDefault()});
document.addEventListener('drop',e=>{if(hasFiles(e))e.preventDefault()});

$('q').oninput=e=>{q=e.target.value.trim();render();const m=tree.querySelector('.card.match');if(m)m.scrollIntoView({block:'center',inline:'center',behavior:'smooth'})};
$('lvl').onchange=e=>{if(!e.target.value)return;push();applyLevel(+e.target.value);commit()};
$('expAll').onclick=()=>{push();collapsed=new Set();commit()};
$('colAll').onclick=()=>{push();const{kids}=idx();collapsed=new Set(people.filter(p=>(kids.get(p.id)||[]).length).map(p=>p.id));commit()};
$('zIn').onclick=()=>{zoom=Math.min(1.6,+(zoom+.1).toFixed(2));render()};
$('zOut').onclick=()=>{zoom=Math.max(.3,+(zoom-.1).toFixed(2));render()};
$('undo').onclick=undo;
$('add').onclick=()=>openDrawer('__new__',editing&&editing!=='__new__'?editing:'');
$('imp').onclick=()=>$('file').click();
$('file').onchange=e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!window.XLSX){toast('La librería de Excel no cargó (¿sin internet?); usa «Pegar tabla»');return}
  const r=new FileReader();
  r.onload=()=>{try{const wb=XLSX.read(r.result,{type:'array'});applyImport(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:'',raw:false}))}catch(err){toast('No pude leer ese archivo')}};
  r.readAsArrayBuffer(f);
};
$('exp').onclick=()=>saveXlsx(tableRows(),'Organigrama.xlsx');
$('tpl').onclick=()=>saveXlsx([['1001','Nombre del Gerente','Gerente',''],['1002','Nombre del Supervisor','Supervisor','1001'],['1003','Nombre del Líder','Líder','1002'],['1004','Nombre del Empleado','Empleado','1003']],'Plantilla organigrama.xlsx');
$('paste').onclick=()=>openModal('paste','Pegar tabla desde Excel','Copia en Excel las columnas ID, Nombre, Puesto e ID Jefe (con encabezados) y pégalas aquí. Reemplaza el organigrama actual (las fotos de quienes ya existían se conservan).','','Importar');
$('copy').onclick=async()=>{
  const t=tsv(tableRows());
  try{await navigator.clipboard.writeText(t);toast('Tabla copiada: pégala en Excel')}
  catch(e){openModal('copy','Copiar tabla','Selecciona todo, cópialo (Ctrl+C) y pégalo en Excel.',t,'Cerrar')}
};
$('reset').onclick=()=>{push();people=sample();applyLevel(3);closeDrawer();commit();notice([]);toast('Ejemplo restaurado','Deshacer',undo)};
$('help').onclick=()=>openModal('info','¿Cómo publico mis cambios?',HOWTO,'','');
$('photos').onclick=()=>$('bulkFile').click();
$('bulkFile').onchange=e=>{const fs=Array.from(e.target.files);e.target.value='';if(fs.length)bulkPhotos(fs)};
$('b-photo').onclick=()=>$('photoFile').click();
$('photoFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f&&editing&&editing!=='__new__')setPhoto(editing,f)};
$('b-photodel').onclick=()=>{const p=people.find(x=>x.id===editing);if(!p||!p.photo)return;push();delete p.photo;commit();fillDrawer();toast('Foto quitada','Deshacer',undo)};
$('pub').onclick=exportPackage;
$('discard').onclick=discard;
$('mc').onclick=()=>$('modal').hidden=true;
$('mok').onclick=()=>{
  if(modalMode==='paste'){const rows=parseDelim($('mta').value);if(applyImport(rows))$('modal').hidden=true}
  else $('modal').hidden=true;
};
$('dx').onclick=closeDrawer;
$('b-save').onclick=saveDrawer;
$('drawer').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')saveDrawer()});
$('b-add').onclick=()=>openDrawer('__new__',editing);
$('b-prev').onclick=()=>shift(-1);$('b-next').onclick=()=>shift(1);
$('b-del1').onclick=()=>remove(editing,false);$('b-del2').onclick=()=>remove(editing,true);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(!$('modal').hidden)$('modal').hidden=true;else if(editing)closeDrawer()}
  if(editor&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();undo()}
});
window.addEventListener('hashchange',()=>location.reload());
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}});

/* ---------- arranque ---------- */
if(D&&D.people.length){
  people=sanitize(D.people);collapsed=new Set(D.collapsed||[]);
  pubSnap=pSnap();pubPhotos=new Set(people.map(p=>p.photo).filter(Boolean));
}else{people=sample();applyLevel(3)}
if(ADMIN){
  document.body.classList.remove('ro');
  try{
    const s=JSON.parse(localStorage.getItem(KEY)||'null');
    if(s&&Array.isArray(s.people)&&s.people.length){
      people=sanitize(s.people);collapsed=new Set(s.collapsed||[]);
      if(D&&s.base&&s.base!==D.updated&&pSnap()!==pubSnap)notice(['Tu borrador local parte de una versión anterior del sitio. Si ya publicaste desde otro equipo o navegador, pulsa «Descartar cambios».']);
    }
  }catch(e){}
  idb.all().then(rows=>{rows.forEach(([n,b])=>{if(!pend.has(n)){pend.set(n,b);urls.set(n,URL.createObjectURL(b))}});render()}).catch(()=>{});
}
render();
})();
