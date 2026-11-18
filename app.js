(function(){
const S=window.SHOP||{};
const $=s=>document.querySelector(s);
const app=$('#app');
let cards=[];
const st={sport:'All',q:'',grades:new Set(),brands:new Set(),auto:false,rc:false,sort:'featured',year:''};

const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const money=p=>'$'+Number(p).toLocaleString('en-US',{maximumFractionDigits:2});
const title=c=>`${c.year} ${c.brand} ${c.player}`;
const sub=c=>[c.variant, c.number?('#'+c.number):'' ].filter(Boolean).join(' · ');
const brandKey=c=>c.brand.replace(/ (Chrome|Mega Box|Optic)$/,'').trim();
const certUrl=c=>'https://www.psacard.com/cert/'+c.cert;

function cardHtml(c){
  const price=c.sold?'<div class="pr offer">Sold</div>':(c.price!=null?`<div class="pr">${money(c.price)}</div>`:'<div class="pr offer">Make an offer</div>');
  return `<a class="card" href="#/card/${c.id}">
    <div class="imgwrap"><img src="${c.img}" alt="${esc(title(c))} PSA ${c.grade}">
      <span class="badge ${c.grade===10?'g10':''}">PSA ${c.grade}</span>
      <span class="tags">${c.rookie?'<span class="tag rc">RC</span>':''}${c.auto?'<span class="tag au">AUTO</span>':''}${c.serial?`<span class="tag">${esc(c.serial)}</span>`:''}</span></div>
    <div class="cb"><div class="pl">${esc(c.player)}</div><div class="st">${esc(c.year+' '+c.brand)}</div><div class="st">${esc(c.variant)}</div>${price}</div></a>`;
}

function counts(list,fn){const m={};list.forEach(c=>{const k=fn(c);m[k]=(m[k]||0)+1});return m}

function matches(c,skip){
  if(st.sport!=='All'&&c.sport!==st.sport)return false;
  if(st.auto&&!c.auto)return false;
  if(st.rc&&!c.rookie)return false;
  if(skip!=='grade'&&st.grades.size&&!st.grades.has(c.grade))return false;
  if(skip!=='brand'&&st.brands.size&&!st.brands.has(brandKey(c)))return false;
  if(st.year&&String(c.year)!==st.year)return false;
  if(st.q){const h=(title(c)+' '+c.variant+' '+c.team+' '+c.cert+' '+c.number+' '+c.sport+' '+(c.auto?'autograph auto':'')+(c.rookie?' rookie rc':'')).toLowerCase();
    if(!st.q.toLowerCase().split(/\s+/).every(w=>h.includes(w)))return false;}
  return true;
}
function sorted(list){
  const l=list.slice();
  const by={'grade':(a,b)=>b.grade-a.grade,'year-new':(a,b)=>b.year-a.year,'year-old':(a,b)=>a.year-b.year,'name':(a,b)=>a.player.localeCompare(b.player),
    'price-low':(a,b)=>(a.price??1e9)-(b.price??1e9),'price-high':(a,b)=>(b.price??-1)-(a.price??-1)};
  if(by[st.sort])l.sort(by[st.sort]);return l;
}

function chips(){
  const sports=['All','Football','Basketball'];
  $('#sportChips').innerHTML=sports.map(s=>`<button class="chip ${st.sport===s?'on':''}" data-s="${s}">${s==='All'?'All cards':s}</button>`).join('')
   +`<button class="chip ${st.rc?'on':''}" data-f="rc">Rookies</button><button class="chip ${st.auto?'on':''}" data-f="auto">Autographs</button><button class="chip ${st.grades.has(10)&&st.grades.size===1?'on':''}" data-f="g10">PSA 10</button>`;
}
$('#sportChips').addEventListener('click',e=>{
  const b=e.target.closest('.chip');if(!b)return;
  if(b.dataset.s){st.sport=b.dataset.s}
  else if(b.dataset.f==='rc')st.rc=!st.rc;
  else if(b.dataset.f==='auto')st.auto=!st.auto;
  else if(b.dataset.f==='g10'){st.grades=(st.grades.has(10)&&st.grades.size===1)?new Set():new Set([10])}
  chips();go('#/shop');
});

function home(){
  const top=cards.filter(c=>c.grade===10).slice(0,4);
  const rookies=cards.filter(c=>c.rookie).slice(0,10);
  const autos=cards.filter(c=>c.auto);
  const g10=cards.filter(c=>c.grade===10).length;
  app.innerHTML=`<section class="hero"><div><h1>PSA-graded cards, ready to ship.</h1>
   <p>${cards.length} slabs: Josh Allen, Cooper Flagg, Mahomes, Jordan and more. Every card is graded, every cert number is on its page for you to check.</p>
   <a class="btn" href="#/shop">Shop all cards</a><a class="btn ghost" href="#/shop" data-go="rc">Rookies</a>
   <div class="stats"><div><b>${cards.length}</b>cards</div><div><b>${g10}</b>PSA 10s</div><div><b>${autos.length}</b>autographs</div></div></div>
   <div class="fan">${top.map(c=>`<img src="${c.img}" alt="${esc(c.player)}">`).join('')}</div></section>
   <div class="sec"><h2>PSA 10 gems</h2><a href="#/shop" data-go="g10">See all</a></div><div class="row">${cards.filter(c=>c.grade===10).map(cardHtml).join('')}</div>
   <div class="sec"><h2>Rookie cards</h2><a href="#/shop" data-go="rc">See all</a></div><div class="row">${rookies.map(cardHtml).join('')}</div>
   <div class="sec"><h2>Autographs</h2><a href="#/shop" data-go="auto">See all</a></div><div class="row">${autos.map(cardHtml).join('')}</div>`;
  app.querySelectorAll('[data-go]').forEach(a=>a.addEventListener('click',()=>{
    st.rc=false;st.auto=false;st.grades=new Set();
    const g=a.dataset.go;if(g==='rc')st.rc=true;if(g==='auto')st.auto=true;if(g==='g10')st.grades=new Set([10]);chips();}));
}

function shop(){
  const base=cards.filter(c=>matches(c));
  const gc=counts(cards.filter(c=>matches(c,'grade')),c=>c.grade);
  const bc=counts(cards.filter(c=>matches(c,'brand')),brandKey);
  const years=[...new Set(cards.map(c=>c.year))].sort((a,b)=>b-a);
  const list=sorted(base);
  app.innerHTML=`<div class="bar"><button class="filterbtn" id="fb">Filters</button><span class="count">${list.length} of ${cards.length} cards${st.q?` for "${esc(st.q)}"`:''}</span>
   <select id="sort" aria-label="Sort"><option value="featured">Sort: Featured</option><option value="grade">Grade: high to low</option><option value="year-new">Year: newest</option><option value="year-old">Year: oldest</option><option value="name">Player A-Z</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></div>
   <div class="layout"><aside class="side" id="side">
    <h3>PSA grade</h3>${Object.keys(gc).sort((a,b)=>b-a).map(g=>`<label><input type="checkbox" data-g="${g}" ${st.grades.has(+g)?'checked':''}>PSA ${g}<span class="n">${gc[g]}</span></label>`).join('')}
    <h3>Brand</h3>${Object.keys(bc).sort().map(b=>`<label><input type="checkbox" data-b="${esc(b)}" ${st.brands.has(b)?'checked':''}>${esc(b)}<span class="n">${bc[b]}</span></label>`).join('')}
    <h3>Year</h3><select id="yr"><option value="">All years</option>${years.map(y=>`<option ${String(y)===st.year?'selected':''}>${y}</option>`).join('')}</select>
    <h3>Features</h3><label><input type="checkbox" id="fRc" ${st.rc?'checked':''}>Rookie card</label><label><input type="checkbox" id="fAu" ${st.auto?'checked':''}>Autograph</label>
    <button class="clear" id="clr">Clear all filters</button></aside>
   <div>${list.length?`<div class="grid">${list.map(cardHtml).join('')}</div>`:'<div class="empty">No cards match. <button class="clear" id="clr2">Clear filters</button></div>'}</div></div>`;
  $('#sort').value=st.sort;
  $('#sort').onchange=e=>{st.sort=e.target.value;shop()};
  $('#fb').onclick=()=>$('#side').classList.toggle('open');
  app.querySelectorAll('[data-g]').forEach(i=>i.onchange=()=>{const g=+i.dataset.g;i.checked?st.grades.add(g):st.grades.delete(g);chips();shop()});
  app.querySelectorAll('[data-b]').forEach(i=>i.onchange=()=>{const b=i.dataset.b;i.checked?st.brands.add(b):st.brands.delete(b);shop()});
  $('#yr').onchange=e=>{st.year=e.target.value;shop()};
  $('#fRc').onchange=e=>{st.rc=e.target.checked;chips();shop()};
  $('#fAu').onchange=e=>{st.auto=e.target.checked;chips();shop()};
  const clear=()=>{st.grades=new Set();st.brands=new Set();st.auto=false;st.rc=false;st.year='';st.q='';st.sport='All';$('#q').value='';chips();shop()};
  $('#clr').onclick=clear;if($('#clr2'))$('#clr2').onclick=clear;
}

function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2200)}

function detail(id){
  const c=cards.find(x=>x.id===id);
  if(!c){app.innerHTML='<div class="empty">Card not found. <a class="btn" href="#/shop">Back to shop</a></div>';return}
  const i=cards.indexOf(c);
  const same=cards.filter(x=>x.player.split(' / ')[0]===c.player.split(' / ')[0]&&x.id!==c.id);
  const more=same.length?same:cards.filter(x=>x.sport===c.sport&&x.id!==c.id).slice(0,6);
  const price=c.sold?'<div class="price offer">Sold</div>':(c.price!=null?`<div class="price">${money(c.price)}</div>`:'<div class="price offer">Price: make an offer</div>');
  const subject=encodeURIComponent('Interested in '+title(c)+' PSA '+c.grade+' (cert '+c.cert+')');
  const body=encodeURIComponent('Hi Mason,\n\nI am interested in this card: '+title(c)+(c.variant?' '+c.variant:'')+', PSA '+c.grade+', cert '+c.cert+'.\n\nMy offer / question:\n');
  const hasContact=S.contactEmail||S.contactPhone;
  app.innerHTML=`<div class="crumb"><a href="#/">Home</a> / <a href="#/shop">Shop</a> / ${esc(c.sport)} / ${esc(c.player)}</div>
  <div class="detail"><div class="dimg"><img id="big" src="${c.img}" alt="${esc(title(c))} PSA ${c.grade}"></div>
  <div class="dinfo"><h1>${esc(title(c))}</h1><div class="sub">${esc(sub(c))}${c.team?' · '+esc(c.team):''}</div>
   ${price}
   <div class="gradebox"><span class="gnum ${c.grade===10?'g10':''}">${c.grade}</span><div><b>PSA ${c.grade} ${esc(c.gradeLabel)}</b><small>Graded by PSA · cert ${esc(c.cert)}</small></div></div>
   <div class="cta">${c.sold?'':(S.contactEmail?`<a class="btn" href="mailto:${esc(S.contactEmail)}?subject=${subject}&body=${body}">${c.price!=null?'Buy this card':'Make an offer'}</a>`:`<button class="btn" id="ask">${c.price!=null?'Buy this card':'Make an offer'}</button>`)}
    <a class="btn ghost" href="${certUrl(c)}" target="_blank" rel="noopener">Verify cert on PSA</a></div>
   ${hasContact?`<div class="note">${S.contactPhone?'Text or call '+esc(S.contactPhone)+'. ':''}${S.shippingNote?esc(S.shippingNote):''}</div>`:`<div class="note">${esc(S.shippingNote||'')}</div>`}
   <table class="specs"><tr><th>Player</th><td>${esc(c.player)}</td></tr><tr><th>Team</th><td>${esc(c.team||'')}</td></tr><tr><th>Year</th><td>${c.year}</td></tr><tr><th>Set</th><td>${esc(c.brand)}</td></tr>
   <tr><th>Card number</th><td>#${esc(c.number)}</td></tr>${c.variant?`<tr><th>Variant</th><td>${esc(c.variant)}</td></tr>`:''}
   <tr><th>Grade</th><td>PSA ${c.grade} ${esc(c.gradeLabel)}</td></tr><tr><th>PSA cert</th><td><a href="${certUrl(c)}" target="_blank" rel="noopener">${esc(c.cert)}</a></td></tr>
   <tr><th>Rookie card</th><td>${c.rookie?'Yes':'No'}</td></tr><tr><th>Autograph</th><td>${c.auto?'Yes':'No'}</td></tr>${c.serial?`<tr><th>Serial number</th><td>${esc(c.serial)}</td></tr>`:''}</table></div></div>
  <div class="sec"><h2>${same.length?'More '+esc(c.player.split(' / ')[0]):'More '+esc(c.sport)}</h2><a href="#/shop">All cards</a></div><div class="row">${more.map(cardHtml).join('')}</div>`;
  $('#big').onclick=()=>{const d=document.createElement('div');d.className='lb';d.innerHTML=`<img src="${c.img}" alt="">`;d.onclick=()=>d.remove();document.body.appendChild(d)};
  if($('#ask'))$('#ask').onclick=()=>toast('Contact details are coming soon. Ask Mason directly.');
  document.title=title(c)+' PSA '+c.grade+" | "+(S.name||'Cards');
}

function about(){
  app.innerHTML=`<div class="prose"><h1>Selling &amp; shipping</h1>
  <h2>How it works</h2><ol><li>Pick a card and press <b>Make an offer</b> (or <b>Buy this card</b> when a price is listed).</li><li>Mason confirms the price and how you want to pay.</li><li>The card ships after payment.</li></ol>
  <h2>Every card is graded</h2><p>All ${cards.length} cards are in PSA slabs. Each page shows the PSA cert number and a link to check it on PSA's own site, so you can see the grade for yourself.</p>
  <h2>Shipping</h2><p>${esc(S.shippingNote||'')}</p>
  <h2>Questions</h2><p>${S.contactEmail?'Email '+esc(S.contactEmail)+'.':'Contact details are coming soon.'} ${S.contactPhone?'Phone: '+esc(S.contactPhone)+'.':''}</p></div>`;
}

function go(h){if(location.hash===h)route();else location.hash=h}
function route(){
  const h=location.hash||'#/';
  window.scrollTo(0,0);document.title="Mason's Cards | PSA graded sports cards";
  if(h.startsWith('#/card/'))detail(h.slice(7));
  else if(h.startsWith('#/shop'))shop();
  else if(h.startsWith('#/about'))about();
  else home();
}
$('#searchForm').addEventListener('submit',e=>{e.preventDefault();st.q=$('#q').value.trim();go('#/shop')});
window.addEventListener('hashchange',route);

fetch('cards.json').then(r=>r.json()).then(d=>{
  cards=d;
  $('#shopName').textContent=S.name||"Mason's Cards";$('#shopName2').textContent=S.name||"Mason's Cards";$('#tagline').textContent=S.tagline||'';
  chips();route();
}).catch(()=>{app.innerHTML='<div class="empty">Could not load the cards. Open this site through a web server (see README).</div>'});
})();
