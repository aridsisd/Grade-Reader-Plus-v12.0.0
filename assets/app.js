// Front-end SPA with auth, purple UI, class drilldown & grade calculator
const $ = (sel, el=document) => el.querySelector(sel);
const $$ = (sel, el=document) => Array.from(el.querySelectorAll(sel));

const state = {
  authed:false,
  token: localStorage.getItem('gv.token') || '',
  data:null,
  settings:{
    base: localStorage.getItem('gv.base') || '',
    remember: localStorage.getItem('gv.remember') === 'true'
  }
};

function saveSettings(){
  localStorage.setItem('gv.base', state.settings.base || '');
  localStorage.setItem('gv.remember', String(state.settings.remember));
}
function setToday(){
  const el = $('#today'); if(!el) return;
  const d = new Date();
  el.textContent = d.toLocaleDateString(undefined, { month:'2-digit', day:'2-digit', year:'numeric'}) +
    ' • ' + d.toLocaleDateString(undefined, { weekday:'short' }).toUpperCase();
}
setToday();

const drawer = $('#drawer');
if(drawer){
  $('#menuBtn').addEventListener('click', () => {
    const open = drawer.classList.toggle('open');
    $('#menuBtn').setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
  });
}

window.addEventListener('hashchange', router);
document.addEventListener('DOMContentLoaded', () => {
  if(!location.hash) location.hash = '#/signin';
  state.authed = !!state.token;
  router();
});

const routes = {
  '/signin': SignIn,
  '/dashboard': Dashboard,
  '/settings': Settings,
  '/gradebook': Gradebook,
  '/class': ClassDetail
};
function router(){
  const hash = location.hash.replace(/^#/, '');
  const [path, search] = hash.split('?');
  const view = routes[path] || NotFound;
  $('#app').innerHTML = '';
  view($('#app'), new URLSearchParams(search||''));
  if(drawer){ drawer.classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded','false'); }
}

function footer(root){
  const f = document.createElement('footer');
  f.className = 'small center';
  f.innerHTML = `Date: ${new Date().toLocaleDateString()} <span class="badge">THR</span>`;
  root.appendChild(f);
}

// --- Sign-in ---
function extractBase(anyUrl){
  try{ if(!anyUrl) return ''; const u=new URL(anyUrl.trim()); return u.origin+'/'; }catch(e){ return ''; }
}
function SignIn(root){
  root.innerHTML = `
  <section class="card" style="max-width:780px;margin:4vh auto;">
    <h2 class="section-title">Sign in</h2>
    <div class="form-grid">
      <label>Username <input class="input" id="inUser" autocomplete="username"></label>
      <label>Password <input class="input" id="inPass" type="password" autocomplete="current-password"></label>
      <label style="grid-column:1/-1">Paste ANY StudentVUE page URL
        <input class="input" id="inAny" placeholder="https://<district>.edupoint.com/PXP2_Gradebook.aspx?...">
        <span class="helper">Click Extract to auto-fill the base.</span>
      </label>
      <label>District base URL
        <input class="input" id="inBase" value="${state.settings.base}" placeholder="https://<district>.edupoint.com/">
      </label>
      <label style="grid-column:1/-1;display:flex;gap:.5rem;align-items:center">
        <input type="checkbox" id="inRemember" ${state.settings.remember?'checked':''}/> Remember base
      </label>
    </div>
    <div class="toolbar">
      <button class="btn ghost" id="btnExtract">Extract</button>
      <button class="btn" id="btnDemo">Use Demo</button>
      <button class="btn" id="btnLogin">Log In</button>
      <button class="btn" id="btnLive">Pull Live Gradebook</button>
    </div>
    <p class="helper">Auth is required to call the built-in proxy. Default demo user: <b>student</b> / <b>password123</b></p>
  </section>`;
  $('#btnExtract').addEventListener('click', () => {
    const base = extractBase($('#inAny').value);
    if(base){ $('#inBase').value = base; alert('Base set to: '+base); } else alert('Could not parse that URL.');
  });
  $('#btnDemo').addEventListener('click', () => { state.data = demoData(); state.authed = true; location.hash = '#/dashboard'; });
  $('#btnLogin').addEventListener('click', async () => {
    const username = $('#inUser').value.trim(), password = $('#inPass').value.trim();
    const r = await fetch('/api/login', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ username, password }) });
    if(!r.ok){ alert('Login failed'); return; }
    const j = await r.json(); state.token = j.token; localStorage.setItem('gv.token', state.token);
    state.settings.base = $('#inBase').value.trim(); state.settings.remember = $('#inRemember').checked; saveSettings();
    state.authed = true; location.hash = '#/dashboard';
  });
  $('#btnLive').addEventListener('click', pullGradebook);
}

async function pullGradebook(){
  if(!state.token){ alert('Please log in first.'); return; }
  const base = (state.settings.base||'').replace(/\/+$/,'') + '/';
  const url = base + 'PXP2_Gradebook.aspx';
  const res = await fetch('/api/scrape', {
    method:'POST',
    headers:{'content-type':'application/json','authorization':'Bearer '+state.token},
    body: JSON.stringify({ url })
  });
  if(!res.ok){ alert('Proxy error: '+res.status); return; }
  const json = await res.json();
  state.data = state.data || demoData();
  state.data.gradebook = json.gradebook || [];
  while(state.data.gradebook.length < 7){ state.data.gradebook.push({course:'—',teacher:'',percent:undefined,letter:''}); }
  state.authed = true; location.hash = '#/gradebook';
}

// --- Dashboard ---
function Dashboard(root){
  if(!state.authed){ location.hash = '#/signin'; return; }
  const tiles = [ ['Grade Book','/gradebook'], ['Settings','/settings'] ];
  const grid = document.createElement('div'); grid.className='grid';
  for(const [label, url] of tiles){
    const a = document.importNode($('#tile-template').content, true);
    a.querySelector('.tile').href = `#${url}`; a.querySelector('.tile-label').textContent = label;
    grid.appendChild(a);
  }
  root.appendChild(grid); footer(root);
}

// --- Settings ---
function Settings(root){
  root.innerHTML = `
  <section class="card" style="max-width:780px;margin:0 auto;">
    <h2 class="section-title">Settings</h2>
    <div class="form-grid">
      <label>District base URL <input class="input" id="base2" value="${state.settings.base}"></label>
      <label style="grid-column:1/-1;display:flex;gap:.5rem;align-items:center">
        <input type="checkbox" id="remember2" ${state.settings.remember?'checked':''}/> Remember in this browser
      </label>
    </div>
    <div class="toolbar"><button class="btn" id="saveBtn">Save</button><button class="btn danger" id="clearBtn">Clear Local Data</button></div>
  </section>`;
  $('#saveBtn').addEventListener('click',()=>{
    state.settings.base = $('#base2').value.trim();
    state.settings.remember = $('#remember2').checked; saveSettings(); alert('Saved.');
  });
  $('#clearBtn').addEventListener('click',()=>{ localStorage.clear(); alert('Local storage cleared.'); });
}

// --- Gradebook list ---
function Gradebook(root){
  const rows = (state.data?.gradebook||[]).map((g,i)=>`
    <tr>
      <td><a href="#/class?id=${encodeURIComponent(i)}">${g.course||''}</a></td>
      <td>${g.teacher||''}</td>
      <td>${g.percent!==undefined?`<span class="pill grade-a">${Number(g.percent).toFixed(2)}%</span>`:''}</td>
      <td>${g.letter|| letterFromPercent(Number(g.percent))}</td>
    </tr>`).join('');
  root.innerHTML = `<section class="card"><h2 class="section-title">Grade Book</h2>
  <div class="toolbar">
    <button class="btn" id="refreshBtn">Refresh (Live)</button>
    <button class="btn ghost" id="demoBtn">Load Demo</button>
  </div>
  <table class="table"><thead><tr><th>Course</th><th>Teacher</th><th>Percent</th><th>Letter</th></tr></thead><tbody>${rows}</tbody></table>
  </section>`;
  $('#refreshBtn').addEventListener('click', pullGradebook);
  $('#demoBtn').addEventListener('click', ()=>{ state.data = demoData(); location.hash='#/gradebook'; });
  footer(root);
}

// --- Class detail: assignments + calculator ---
function ClassDetail(root, qs){
  const idx = Number(qs.get('id')||0);
  const course = state.data?.gradebook?.[idx];
  if(!course){ root.innerHTML = '<section class="card"><p>No class found.</p></section>'; return; }
  const assignments = (state.data.assignments||{})[course.course] || [];
  const rows = assignments.map((a,j)=>`
    <tr>
      <td>${a.title||''}</td>
      <td><input type="number" step="0.01" min="0" id="e_${j}" value="${a.pointsEarned??0}"> / <input type="number" step="0.01" min="0" id="p_${j}" value="${a.pointsPossible??0}"></td>
      <td>${a.category||''}</td>
      <td>${a.date||''}</td>
    </tr>`).join('');

  root.innerHTML = `<section class="card"><h2 class="section-title">${course.course||'Class'}</h2>
  <div class="toolbar">
    <button class="btn" id="calcBtn">Recalculate Grade</button>
    <button class="btn ghost" id="addBtn">Add What-if</button>
    <a class="btn" href="#/gradebook">Back</a>
  </div>
  <table class="table"><thead><tr><th>Assignment</th><th>Score</th><th>Category</th><th>Date</th></tr></thead><tbody id="tbody">${rows}</tbody></table>
  <div class="card" style="margin-top:1rem;">
    <div class="kv">
      <b>Current %</b><div id="outPct">${fmtPct(course.percent)}</div>
      <b>Letter</b><div id="outLet">${course.letter || letterFromPercent(course.percent)}</div>
    </div>
  </div>
  </section>`;

  $('#calcBtn').addEventListener('click', recalc);
  $('#addBtn').addEventListener('click', () => {
    const tr = document.createElement('tr');
    const j = $('#tbody').children.length;
    tr.innerHTML = `<td>What-if</td><td><input type="number" step="0.01" min="0" id="e_${j}" value="0"> / <input type="number" step="0.01" min="0" id="p_${j}" value="100"></td><td>What-if</td><td></td>`;
    $('#tbody').appendChild(tr);
  });

  function recalc(){
    let earned = 0, possible = 0;
    $$('#tbody tr').forEach((row,k)=>{
      const e = Number($('#e_'+k)?.value||0);
      const p = Number($('#p_'+k)?.value||0);
      if(p>0){ earned += e; possible += p; }
    });
    const pct = possible>0 ? (earned/possible)*100 : 0;
    $('#outPct').textContent = fmtPct(pct);
    $('#outLet').textContent = letterFromPercent(pct);
  }
}

// --- Helpers ---
function letterFromPercent(p){
  if(!isFinite(p)) return '';
  if(p >= 93) return 'A';
  if(p >= 90) return 'A-';
  if(p >= 87) return 'B+';
  if(p >= 83) return 'B';
  if(p >= 80) return 'B-';
  if(p >= 77) return 'C+';
  if(p >= 73) return 'C';
  if(p >= 70) return 'C-';
  if(p >= 67) return 'D+';
  if(p >= 60) return 'D';
  return 'F';
}
function fmtPct(p){ return isFinite(p) ? p.toFixed(2)+'%' : '—'; }
function NotFound(root){ root.innerHTML = `<section class="card"><h2 class="section-title">Not found</h2></section>`; }
function demoData(){
  return {
    gradebook:[
      {course:'AP World History',teacher:'Mrs. Perez',percent:94.1,letter:'A'},
      {course:'Algebra II/Trig',teacher:'Mr. Chen',percent:96.5,letter:'A'},
      {course:'AP Biology',teacher:'Ms. Weller',percent:88.9,letter:'B+'},
      {course:'AP Physics 1',teacher:'Dr. Singh',percent:92.3,letter:'A-'},
      {course:'Spanish II',teacher:'Señor Perez',percent:85.0,letter:'B'},
      {course:'PE',teacher:'Coach Li',percent:97.2,letter:'A'},
      {course:'Study Hall',teacher:'—',percent:undefined,letter:''}
    ],
    assignments:{
      'AP World History':[
        {title:'Unit 3 Notes', pointsEarned:20, pointsPossible:20, category:'HW', date:'10/10/2025'},
        {title:'DBQ #1', pointsEarned:44, pointsPossible:50, category:'Test', date:'10/14/2025'}
      ],
      'Algebra II/Trig':[
        {title:'HW 2.4', pointsEarned:10, pointsPossible:10, category:'HW', date:'10/12/2025'},
        {title:'Quiz 2', pointsEarned:18, pointsPossible:20, category:'Quiz', date:'10/15/2025'}
      ]
    }
  };
}
