(function(){
const OWNER='ndrkn55',REPO='mason-cards',BRANCH='main',API='https://api.github.com';
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GRADES={10:'GEM MT',9:'MINT',8:'NM-MT',7:'NM',6:'EX-MT',5:'EX',4:'VG-EX',3:'VG',2:'GOOD',1:'PR'};
let token=localStorage.getItem('mc_admin_token')||'';
let cards=[],editing=null,newImg=null,busy=false;

function toast(msg,bad){const t=$('#toast');t.textContent=msg;t.className='toast'+(bad?' bad':'');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.add('hidden'),bad?8000:5000)}
async function gh(path,opts={}){
  const r=await fetch(API+path,{...opts,cache:'no-store',headers:{'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json','Content-Type':'application/json',...(opts.headers||{})}});
  if(!r.ok){let m='';try{m=(await r.json()).message}catch(e){}const e=new Error(m||('GitHub error '+r.status));e.status=r.status;throw e}
  return r.status===204?null:r.json();
}
const b64utf8=s=>{const b=new TextEncoder().encode(s);let x='';b.forEach(c=>x+=String.fromCharCode(c));return btoa(x)};
const fromB64utf8=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g,'')),c=>c.charCodeAt(0)));

async function loadCards(){
  const f=await gh(`/repos/${OWNER}/${REPO}/contents/cards.json?ref=${BRANCH}`);
  cards=JSON.parse(fromB64utf8(f.content));
}
async function commit(message,changes){ // changes: [{path, text|b64|remove}]
  const ref=await gh(`/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
  const head=await gh(`/repos/${OWNER}/${REPO}/git/commits/${ref.object.sha}`);
  const tree=[];
  for(const c of changes){
    if(c.remove){tree.push({path:c.path,mode:'100644',type:'blob',sha:null});continue}
    const blob=await gh(`/repos/${OWNER}/${REPO}/git/blobs`,{method:'POST',body:JSON.stringify({content:c.b64||b64utf8(c.text),encoding:'base64'})});
    tree.push({path:c.path,mode:'100644',type:'blob',sha:blob.sha});
  }
  const nt=await gh(`/repos/${OWNER}/${REPO}/git/trees`,{method:'POST',body:JSON.stringify({base_tree:head.tree.sha,tree})});
  const nc=await gh(`/repos/${OWNER}/${REPO}/git/commits`,{method:'POST',body:JSON.stringify({message,tree:nt.sha,parents:[ref.object.sha]})});
  await gh(`/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`,{method:'PATCH',body:JSON.stringify({sha:nc.sha})});
}
// Always re-read cards.json first so we never overwrite a newer change, then apply fn.
async function mutate(message,fn){
  if(busy)return;busy=true;document.body.style.cursor='progress';
  try{
    await loadCards();
    const extra=(await fn())||[];
    await commit(message,[{path:'cards.json',text:JSON.stringify(cards,null,1)+'\n'},...extra]);
    toast('Saved. The live site updates in about a minute.');
    render();return true;
  }catch(e){
    toast(e.status===401||e.status===403?'Your admin key was rejected or has expired. Log out and paste a new one.':'Not saved: '+e.message,true);
    try{await loadCards();render()}catch(_){}
    return false;
  }finally{busy=false;document.body.style.cursor=''}
}

function money(p){return '$'+Number(p).toLocaleString('en-US')}
function render(){
  const q=$('#q').value.trim().toLowerCase(),f=$('#flt').value;
  const rows=cards.filter(c=>{
    if(f==='live'&&c.sold)return false;if(f==='sold'&&!c.sold)return false;
    return !q||[c.player,c.brand,c.variant,c.year,c.cert,c.team].join(' ').toLowerCase().includes(q)});
  $('#sum').textContent=`${cards.length} cards · ${cards.filter(c=>!c.sold).length} for sale · ${cards.filter(c=>c.sold).length} sold`;
  $('#list').innerHTML=rows.map(c=>`<div class="item" data-id="${esc(c.id)}">
    <img src="../${esc(c.img)}" alt="">
    <div class="m"><div class="t">${esc(c.year+' '+c.brand+' '+c.player)}${c.sold?'<span class="tag sold">SOLD</span>':''}</div>
    <div class="s">${esc(c.variant||'')} · PSA ${esc(c.grade)} · cert ${esc(c.cert)}</div></div>
    <div class="pr">${c.price!=null?money(c.price)+(c.firm?' firm':''):'Offer'}</div>
    <div class="acts"><button class="btn ghost sm" data-a="edit">Edit</button><button class="btn ghost sm" data-a="sold">${c.sold?'Mark available':'Mark sold'}</button><button class="btn ghost sm" data-a="del">Delete</button></div></div>`).join('')||'<p>No cards match.</p>';
}
$('#list').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  const id=b.closest('.item').dataset.id,c=cards.find(x=>x.id===id);if(!c)return;
  if(b.dataset.a==='edit')openForm(c);
  if(b.dataset.a==='sold')await mutate(`${c.sold?'Relist':'Mark sold'}: ${c.player}`,()=>{const x=cards.find(y=>y.id===id);if(x)x.sold=!c.sold});
  if(b.dataset.a==='del'&&confirm(`Delete ${c.year} ${c.player} permanently? Use "Mark sold" if you just sold it.`))
    await mutate(`Delete card: ${c.player}`,()=>{const x=cards.find(y=>y.id===id);cards=cards.filter(y=>y.id!==id);return x?[{path:x.img,remove:true}]:[]});
});
$('#q').oninput=$('#flt').onchange=render;

// ---- form
$('#fGrade').innerHTML=Object.keys(GRADES).sort((a,b)=>b-a).map(g=>`<option value="${g}">PSA ${g} ${GRADES[g]}</option>`).join('');
function openForm(c){
  editing=c||null;newImg=null;$('#fErr').textContent='';$('#form').reset();
  $('#fTitle').textContent=c?'Edit card':'Add card';
  const p=$('#fPrev');p.classList.toggle('hidden',!c);if(c)p.src='../'+c.img;
  if(c){$('#fPlayer').value=c.player;$('#fTeam').value=c.team||'';$('#fYear').value=c.year;$('#fBrand').value=c.brand;$('#fNumber').value=c.number||'';$('#fVariant').value=c.variant||'';
    $('#fGrade').value=c.grade;$('#fCert').value=c.cert;$('#fSport').value=c.sport;$('#fSerial').value=c.serial||'';$('#fPrice').value=c.price==null?'':c.price;
    $('#fRookie').checked=!!c.rookie;$('#fAuto').checked=!!c.auto;$('#fFirm').checked=!!c.firm;$('#fSold').checked=!!c.sold}
  $('#modal').classList.remove('hidden');
}
$('#addBtn').onclick=()=>openForm(null);
$('#fCancel').onclick=()=>$('#modal').classList.add('hidden');
$('#fImg').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{newImg=await resize(f);$('#fPrev').src='data:image/jpeg;base64,'+newImg;$('#fPrev').classList.remove('hidden')}
  catch(err){$('#fErr').textContent='Could not read that photo. Try a JPG or PNG.'}
};
function resize(file){return new Promise((res,rej)=>{
  const u=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const M=1200,s=Math.min(1,M/Math.max(im.width,im.height));
    const cv=document.createElement('canvas');cv.width=Math.round(im.width*s);cv.height=Math.round(im.height*s);
    cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(u);
    res(cv.toDataURL('image/jpeg',.85).split(',')[1])};
  im.onerror=()=>rej(new Error('bad image'));im.src=u})}
$('#form').onsubmit=async e=>{
  e.preventDefault();
  if(!editing&&!newImg){$('#fErr').textContent='Add a photo of the card.';return}
  const g=Number($('#fGrade').value),pr=$('#fPrice').value.trim();
  const base={player:$('#fPlayer').value.trim(),team:$('#fTeam').value.trim(),year:Number($('#fYear').value),brand:$('#fBrand').value.trim(),
    number:$('#fNumber').value.trim(),variant:$('#fVariant').value.trim(),grade:g,gradeLabel:GRADES[g],cert:$('#fCert').value.trim(),
    sport:$('#fSport').value,auto:$('#fAuto').checked,rookie:$('#fRookie').checked,serial:$('#fSerial').value.trim()||null,
    price:pr===''?null:Number(pr),sold:$('#fSold').checked};
  const firm=$('#fFirm').checked&&base.price!=null;
  $('#fSave').disabled=true;
  const ok=await mutate(`${editing?'Update':'Add'} card: ${base.player}`,()=>{
    if(editing){
      const x=cards.find(y=>y.id===editing.id);if(!x)throw new Error('That card no longer exists.');
      Object.assign(x,base);if(firm)x.firm=true;else delete x.firm;
      return newImg?[{path:x.img,b64:newImg}]:[];
    }
    const n=cards.reduce((m,c)=>Math.max(m,parseInt(String(c.id).replace(/\D/g,''))||0),0)+1;
    const id='card_'+String(n).padStart(2,'0'),img='img/'+id+'.jpg';
    const c={id,img,...base};if(firm)c.firm=true;cards.push(c);
    return [{path:img,b64:newImg}];
  });
  $('#fSave').disabled=false;
  if(ok)$('#modal').classList.add('hidden');else $('#fErr').textContent='Not saved. See the message at the bottom.';
};

// ---- login
function show(which){['login','dash'].forEach(i=>$('#'+i).classList.toggle('hidden',i!==which));$('#logout').classList.toggle('hidden',which!=='dash')}
async function start(){
  if(!token){show('login');return}
  try{
    const r=await gh(`/repos/${OWNER}/${REPO}`);
    if(!r.permissions||!r.permissions.push)throw new Error('This key can view the repo but not change it.');
    await loadCards();show('dash');render();
  }catch(e){
    $('#loginErr').textContent=e.status===401?'That key is not valid or has expired.':e.message;token='';localStorage.removeItem('mc_admin_token');show('login');
  }
}
$('#loginBtn').onclick=()=>{token=$('#tok').value.trim();if(!token)return;localStorage.setItem('mc_admin_token',token);$('#loginErr').textContent='';start()};
$('#tok').onkeydown=e=>{if(e.key==='Enter')$('#loginBtn').click()};
$('#logout').onclick=()=>{localStorage.removeItem('mc_admin_token');token='';cards=[];show('login')};
start();
})();
