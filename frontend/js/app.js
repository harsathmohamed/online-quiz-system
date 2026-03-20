/* ================================================================
   QuizMaster Pro — Single Page Application
   Roles: admin | teacher | student
   ================================================================ */

'use strict';

/* ── State ──────────────────────────────────────────────────── */
const S = {
  token:    null,
  user:     null,
  quizzes:  [],
  attempt:  null,
  questions:[],
  answers:  {},
  curQ:     0,
  timerSec: 0,
  timerRef: null,
  submitted:false,
};

/* ── API ─────────────────────────────────────────────────────── */
async function api(method, path, body) {
  const h = { 'Content-Type': 'application/json' };
  if (S.token) h['Authorization'] = 'Bearer ' + S.token;
  const opts = { method, headers: h };
  if (body) opts.body = JSON.stringify(body);
  const res  = await fetch('/api' + path, opts);
  const data = await res.json().catch(() => ({ success: false, message: 'Server error' }));
  if (!res.ok) { const e = new Error(data.message || 'Request failed'); e.status = res.status; throw e; }
  return data;
}
const GET  = p       => api('GET',    p);
const POST = (p, b)  => api('POST',   p, b);
const PUT  = (p, b)  => api('PUT',    p, b);
const DEL  = p       => api('DELETE', p);

/* ── DOM helpers ─────────────────────────────────────────────── */
const $  = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

function showAlert(elId, msg, type='red') {
  const e = $(elId);
  if (!e) return;
  e.className = `alert alert-${type} show`;
  e.innerHTML = (type==='red'?'⚠ ':'✓ ') + esc(msg);
  if (type==='green') setTimeout(()=>e.classList.remove('show'), 3500);
}
function hideAlert(elId) { const e=$(elId); if(e) e.classList.remove('show'); }

function esc(s) { const d=document.createElement('div'); d.appendChild(document.createTextNode(s||'')); return d.innerHTML; }
function fmtDate(d) { if(!d) return '—'; return new Date(d).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}); }
function fmtTime(s) { return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'); }
function scoreColor(s) { return s>=80?'var(--green)':s>=50?'var(--yellow)':'var(--red)'; }

function setBtn(id, loading, txt) {
  const b=$(id); if(!b) return;
  if (loading) { b._orig=b.innerHTML; b.disabled=true; b.innerHTML=`<span class="spin"></span>${txt||'Loading…'}`; }
  else { b.disabled=false; b.innerHTML=b._orig||b.innerHTML; }
}

/* ── Persist auth ────────────────────────────────────────────── */
function loadAuth() {
  try {
    S.token = localStorage.getItem('qm_token');
    S.user  = JSON.parse(localStorage.getItem('qm_user') || 'null');
  } catch { S.token=null; S.user=null; }
}
function saveAuth(token, user) {
  S.token=token; S.user=user;
  localStorage.setItem('qm_token', token);
  localStorage.setItem('qm_user', JSON.stringify(user));
}
function clearAuth() {
  S.token=null; S.user=null;
  localStorage.removeItem('qm_token');
  localStorage.removeItem('qm_user');
}

/* ── Page routing ────────────────────────────────────────────── */
function showAuthPage()  { $('authPage').style.display='flex';  $('appPage').classList.remove('active'); }
function showAppPage()   { $('authPage').style.display='none';  $('appPage').classList.add('active'); }

function showView(id) {
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const v = $(id); if(v) v.classList.add('active');
  const n = document.querySelector(`.nav-item[data-view="${id}"]`); if(n) n.classList.add('active');
}

/* ── Auth forms ──────────────────────────────────────────────── */
function switchTab(tab) {
  $('tabLogin').classList.toggle('active',  tab==='login');
  $('tabSignup').classList.toggle('active', tab==='signup');
  $('loginForm').classList.toggle('hidden', tab!=='login');
  $('signupForm').classList.toggle('hidden',tab!=='signup');
  hideAlert('authAlert');
}

async function doLogin(e) {
  e.preventDefault();
  setBtn('loginBtn', true, 'Signing in…');
  hideAlert('authAlert');
  try {
    const res = await POST('/auth/login', {
      email:    $('lEmail').value.trim(),
      password: $('lPass').value,
    });
    saveAuth(res.data.token, res.data.user);
    bootApp();
  } catch(err) {
    showAlert('authAlert', err.message);
  } finally { setBtn('loginBtn', false); }
}

async function doRegister(e) {
  e.preventDefault();
  setBtn('signupBtn', true, 'Creating account…');
  hideAlert('authAlert');
  try {
    const res = await POST('/auth/register', {
      name:     $('sName').value.trim(),
      email:    $('sEmail').value.trim(),
      password: $('sPass').value,
      role:     $('sRole').value,
    });
    saveAuth(res.data.token, res.data.user);
    bootApp();
  } catch(err) {
    showAlert('authAlert', err.message);
  } finally { setBtn('signupBtn', false); }
}

function logout() {
  clearAuth();
  // reset all state
  S.attempt=null; S.questions=[]; S.answers={}; S.curQ=0;
  clearInterval(S.timerRef);
  showAuthPage();
  switchTab('login');
}

/* ── App boot ────────────────────────────────────────────────── */
function bootApp() {
  const u = S.user;
  if (!u) { showAuthPage(); return; }

  // Set user chip
  $('chipName').textContent = u.name;
  $('chipRole').textContent = u.role;
  $('chipRole').className   = `role-tag role-${u.role}`;

  showAppPage();
  buildSidebar();

  // Route to default view per role
  if      (u.role === 'admin')   { loadAdminDash(); showView('vAdminDash'); }
  else if (u.role === 'teacher') { loadTeacherDash(); showView('vTeacherDash'); }
  else                           { loadStudentDash(); showView('vStudentDash'); }
}

/* ── Sidebar ─────────────────────────────────────────────────── */
function buildSidebar() {
  const r = S.user.role;
  const menu = {
    admin: [
      { icon:'📊', label:'Dashboard',    view:'vAdminDash',    fn:'loadAdminDash' },
      { icon:'📋', label:'All Quizzes',  view:'vAdminQuizzes', fn:'loadAdminQuizzes' },
      { icon:'👥', label:'Users',        view:'vAdminUsers',   fn:'loadAdminUsers' },
      { icon:'📈', label:'All Results',  view:'vAdminResults', fn:'loadAdminResults' },
    ],
    teacher: [
      { icon:'🏠', label:'Dashboard',    view:'vTeacherDash',    fn:'loadTeacherDash' },
      { icon:'📋', label:'My Quizzes',   view:'vTeacherQuizzes', fn:'loadTeacherQuizzes' },
      { icon:'❓', label:'Add Question', view:'vAddQuestion',    fn:'loadAddQuestion' },
      { icon:'📊', label:'Results',      view:'vTeacherResults', fn:'loadTeacherResults' },
    ],
    student: [
      { icon:'🏠', label:'Dashboard',    view:'vStudentDash',    fn:'loadStudentDash' },
      { icon:'📚', label:'Browse Quizzes',view:'vStudentQuizzes',fn:'loadStudentQuizzes' },
      { icon:'🏆', label:'My Results',   view:'vStudentResults', fn:'loadStudentResults' },
    ],
  };

  const sb = $('sidebar');
  sb.innerHTML = '';
  menu[r].forEach(item => {
    const d = el('div','nav-item');
    d.setAttribute('data-view', item.view);
    d.innerHTML = `<span>${item.icon}</span><span>${item.label}</span>`;
    d.onclick = () => { if(window[item.fn]) window[item.fn](); showView(item.view); };
    sb.appendChild(d);
  });
}

/* ================================================================
   ADMIN VIEWS
   ================================================================ */
window.loadAdminDash = async () => {
  try {
    const [dash, quizRes] = await Promise.all([GET('/admin/dashboard'), GET('/quizzes')]);
    const d = dash.data;
    $('vAdminDash').innerHTML = `
      <div class="ph"><div class="ph-text"><h2>Admin Dashboard</h2><p>Platform overview and statistics</p></div></div>
      <div class="stats-grid">
        <div class="stat blue"><div class="stat-icon">👥</div><div class="stat-val">${d.users.student||0}</div><div class="stat-lbl">Students</div></div>
        <div class="stat purple"><div class="stat-icon">🎓</div><div class="stat-val">${d.users.teacher||0}</div><div class="stat-lbl">Teachers</div></div>
        <div class="stat red"><div class="stat-icon">🛡</div><div class="stat-val">${d.users.admin||0}</div><div class="stat-lbl">Admins</div></div>
        <div class="stat green"><div class="stat-icon">📋</div><div class="stat-val">${d.quizzes.total||0}</div><div class="stat-lbl">Total Quizzes</div></div>
        <div class="stat cyan"><div class="stat-icon">✅</div><div class="stat-val">${d.quizzes.active||0}</div><div class="stat-lbl">Active Quizzes</div></div>
        <div class="stat blue"><div class="stat-icon">📝</div><div class="stat-val">${d.attempts.total||0}</div><div class="stat-lbl">Attempts</div></div>
      </div>
      <div class="card">
        <div class="card-hd"><h3>Recent Quizzes</h3><button class="btn btn-ghost btn-sm" onclick="loadAdminQuizzes();showView('vAdminQuizzes')">View All</button></div>
        <div class="card-bd">
          <div class="tbl-wrap">
            <table><thead><tr><th>Title</th><th>Creator</th><th>Questions</th><th>Time</th><th>Status</th></tr></thead>
            <tbody>${quizRes.data.slice(0,5).map(q=>`<tr>
              <td><strong>${esc(q.title)}</strong></td>
              <td>${esc(q.creator_name)} <span class="badge badge-${q.creator_role==='admin'?'red':q.creator_role==='teacher'?'blue':'green'}">${q.creator_role}</span></td>
              <td>${q.question_count}</td>
              <td>${q.time_limit}m</td>
              <td><span class="badge ${q.is_active?'badge-green':'badge-red'}">${q.is_active?'Active':'Inactive'}</span></td>
            </tr>`).join('')||'<tr><td colspan="5" class="tc muted" style="padding:20px">No quizzes yet</td></tr>'}
            </tbody></table>
          </div>
        </div>
      </div>`;
  } catch(e) { $('vAdminDash').innerHTML = `<div class="empty"><div class="empty-icon">⚠️</div><h3>${esc(e.message)}</h3></div>`; }
};

window.loadAdminQuizzes = async () => {
  $('vAdminQuizzes').innerHTML = loadingHTML('Loading quizzes…');
  try {
    const res = await GET('/quizzes');
    S.quizzes = res.data;
    renderAdminQuizTable();
  } catch(e) { $('vAdminQuizzes').innerHTML = errHTML(e.message); }
};

function renderAdminQuizTable() {
  $('vAdminQuizzes').innerHTML = `
    <div class="ph">
      <div class="ph-text"><h2>All Quizzes</h2><p>Manage all quizzes across the platform</p></div>
      <button class="btn btn-blue" onclick="openQuizModal()">+ New Quiz</button>
    </div>
    <div class="card">
      <div class="tbl-wrap">
        <table><thead><tr><th>Title</th><th>Creator</th><th>Questions</th><th>Time</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${S.quizzes.map(q=>`<tr>
          <td><strong>${esc(q.title)}</strong><br><small class="muted">${esc(q.description||'')}</small></td>
          <td>${esc(q.creator_name)}</td>
          <td><span class="badge badge-blue">${q.question_count}</span></td>
          <td>${q.time_limit}m</td>
          <td><span class="badge ${q.is_active?'badge-green':'badge-red'}">${q.is_active?'Active':'Off'}</span></td>
          <td><div class="flex gap8">
            <button class="btn btn-ghost btn-sm" onclick="openQuizModal(${q.id})">Edit</button>
            <button class="btn btn-red btn-sm" onclick="deleteQuiz(${q.id})">Delete</button>
          </div></td>
        </tr>`).join('')||'<tr><td colspan="6" class="tc muted" style="padding:28px">No quizzes found</td></tr>'}
        </tbody></table>
      </div>
    </div>`;
}

window.loadAdminUsers = async () => {
  $('vAdminUsers').innerHTML = loadingHTML('Loading users…');
  try {
    const res = await GET('/admin/users');
    const users = res.data;
    $('vAdminUsers').innerHTML = `
      <div class="ph"><div class="ph-text"><h2>All Users</h2><p>${users.length} registered users</p></div></div>
      <div class="card">
        <div class="tbl-wrap">
          <table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
          <tbody>${users.map(u=>`<tr>
            <td><strong>${esc(u.name)}</strong></td>
            <td>${esc(u.email)}</td>
            <td><span class="badge ${u.role==='admin'?'badge-red':u.role==='teacher'?'badge-blue':'badge-green'}">${u.role}</span></td>
            <td>${fmtDate(u.created_at)}</td>
          </tr>`).join('')}
          </tbody></table>
        </div>
      </div>`;
  } catch(e) { $('vAdminUsers').innerHTML = errHTML(e.message); }
};

window.loadAdminResults = async () => {
  $('vAdminResults').innerHTML = loadingHTML('Loading results…');
  try {
    const res = await GET('/admin/results');
    renderResultsTable('vAdminResults', 'All Attempts', res.data, true);
  } catch(e) { $('vAdminResults').innerHTML = errHTML(e.message); }
};

/* ================================================================
   TEACHER VIEWS
   ================================================================ */
window.loadTeacherDash = async () => {
  try {
    const [qRes, rRes] = await Promise.all([GET('/quizzes'), GET('/teacher/results')]);
    const quizzes = qRes.data, results = rRes.data;
    const avgScore = results.length ? (results.reduce((s,r)=>s+ +r.score,0)/results.length).toFixed(1) : '—';
    $('vTeacherDash').innerHTML = `
      <div class="ph"><div class="ph-text"><h2>Teacher Dashboard</h2><p>Welcome back, ${esc(S.user.name)}</p></div>
        <button class="btn btn-blue" onclick="openQuizModal();showView('vTeacherQuizzes')">+ New Quiz</button>
      </div>
      <div class="stats-grid">
        <div class="stat blue"><div class="stat-icon">📋</div><div class="stat-val">${quizzes.length}</div><div class="stat-lbl">My Quizzes</div></div>
        <div class="stat green"><div class="stat-icon">✅</div><div class="stat-val">${quizzes.filter(q=>q.is_active).length}</div><div class="stat-lbl">Active</div></div>
        <div class="stat purple"><div class="stat-icon">📝</div><div class="stat-val">${results.length}</div><div class="stat-lbl">Attempts</div></div>
        <div class="stat cyan"><div class="stat-icon">📊</div><div class="stat-val">${avgScore}${avgScore!=='—'?'%':''}</div><div class="stat-lbl">Avg Score</div></div>
      </div>
      <div class="card">
        <div class="card-hd"><h3>My Quizzes</h3><button class="btn btn-ghost btn-sm" onclick="loadTeacherQuizzes();showView('vTeacherQuizzes')">Manage</button></div>
        <div class="card-bd">
          ${quizzes.length ? `<div class="qz-grid">${quizzes.slice(0,4).map(q=>quizCardHTML(q,'teacher')).join('')}</div>` : emptyHTML('No quizzes yet','Create your first quiz!')}
        </div>
      </div>`;
  } catch(e) { $('vTeacherDash').innerHTML = errHTML(e.message); }
};

window.loadTeacherQuizzes = async () => {
  $('vTeacherQuizzes').innerHTML = loadingHTML('Loading your quizzes…');
  try {
    const res = await GET('/quizzes');
    S.quizzes = res.data;
    $('vTeacherQuizzes').innerHTML = `
      <div class="ph">
        <div class="ph-text"><h2>My Quizzes</h2><p>${S.quizzes.length} quiz${S.quizzes.length!==1?'zes':''} created</p></div>
        <button class="btn btn-blue" onclick="openQuizModal()">+ New Quiz</button>
      </div>
      <div id="teacherQzContent">
        ${S.quizzes.length ? `<div class="qz-grid">${S.quizzes.map(q=>quizCardHTML(q,'teacher')).join('')}</div>` : emptyHTML('No quizzes yet','Click "+ New Quiz" to get started')}
      </div>`;
  } catch(e) { $('vTeacherQuizzes').innerHTML = errHTML(e.message); }
};

window.loadAddQuestion = async () => {
  const res = await GET('/quizzes').catch(()=>({data:[]}));
  $('vAddQuestion').innerHTML = `
    <div class="ph"><div class="ph-text"><h2>Add Question</h2><p>Add questions to your quizzes</p></div></div>
    <div class="card" style="max-width:640px">
      <div class="card-bd">
        <div id="aqAlert" class="alert"></div>
        <div class="fgroup">
          <label class="flabel">Select Quiz</label>
          <select id="aqQuiz" class="finput"><option value="">— choose a quiz —</option>
            ${res.data.map(q=>`<option value="${q.id}">${esc(q.title)}</option>`).join('')}
          </select>
        </div>
        <div class="fgroup">
          <label class="flabel">Question Text</label>
          <textarea id="aqText" class="finput" rows="3" placeholder="Type your question here…" style="resize:vertical"></textarea>
        </div>
        <div class="fgroup">
          <label class="flabel">Position (order)</label>
          <input type="number" id="aqOrder" class="finput" value="0" min="0"/>
        </div>
        <div class="fgroup">
          <label class="flabel">Answer Options <span class="muted" style="font-size:.76rem;text-transform:none">(select correct answer)</span></label>
          <div id="aqOpts">
            <div class="opt-row"><input class="finput opt-txt" placeholder="Option A"/><label class="cor-lbl"><input type="radio" name="cor" value="0"/> ✓ Correct</label></div>
            <div class="opt-row"><input class="finput opt-txt" placeholder="Option B"/><label class="cor-lbl"><input type="radio" name="cor" value="1"/> ✓ Correct</label></div>
            <div class="opt-row"><input class="finput opt-txt" placeholder="Option C"/><label class="cor-lbl"><input type="radio" name="cor" value="2"/> ✓ Correct</label><button class="btn btn-red btn-sm" onclick="this.closest('.opt-row').remove()">✕</button></div>
            <div class="opt-row"><input class="finput opt-txt" placeholder="Option D"/><label class="cor-lbl"><input type="radio" name="cor" value="3"/> ✓ Correct</label><button class="btn btn-red btn-sm" onclick="this.closest('.opt-row').remove()">✕</button></div>
          </div>
          <button class="btn btn-ghost btn-sm mt8" onclick="addOptRow()">+ Add Option</button>
        </div>
        <button class="btn btn-blue w100" id="aqBtn" onclick="submitQuestion()">Add Question</button>
      </div>
    </div>`;
};

let optRowCount = 4;
window.addOptRow = () => {
  optRowCount++;
  const d = document.createElement('div');
  d.className = 'opt-row';
  d.innerHTML = `<input class="finput opt-txt" placeholder="Option ${String.fromCharCode(64+optRowCount)}"/>
    <label class="cor-lbl"><input type="radio" name="cor" value="${optRowCount-1}"/> ✓ Correct</label>
    <button class="btn btn-red btn-sm" onclick="this.closest('.opt-row').remove()">✕</button>`;
  $('aqOpts').appendChild(d);
};

window.submitQuestion = async () => {
  const quiz_id      = parseInt($('aqQuiz').value);
  const question_text= $('aqText').value.trim();
  const order_index  = parseInt($('aqOrder').value)||0;
  const checked      = document.querySelector('input[name=cor]:checked');
  if (!quiz_id)       { showAlert('aqAlert','Please select a quiz'); return; }
  if (!question_text) { showAlert('aqAlert','Question text is required'); return; }
  if (!checked)       { showAlert('aqAlert','Please mark one option as correct'); return; }
  const ci   = parseInt(checked.value);
  const rows = [...document.querySelectorAll('#aqOpts .opt-row')];
  const opts = rows.map((r,i)=>({ option_text: r.querySelector('.opt-txt').value.trim(), is_correct: i===ci })).filter(o=>o.option_text);
  if (opts.length < 2) { showAlert('aqAlert','At least 2 non-empty options required'); return; }
  setBtn('aqBtn', true, 'Saving…');
  try {
    await POST('/questions', { quiz_id, question_text, order_index, options: opts });
    showAlert('aqAlert', 'Question added successfully!', 'green');
    $('aqText').value = ''; $('aqOrder').value = order_index+1;
    document.querySelectorAll('input[name=cor]').forEach(r=>r.checked=false);
    document.querySelectorAll('.opt-txt').forEach(i=>i.value='');
  } catch(e) { showAlert('aqAlert', e.message); }
  finally { setBtn('aqBtn', false); }
};

window.loadTeacherResults = async () => {
  $('vTeacherResults').innerHTML = loadingHTML('Loading results…');
  try {
    const res = await GET('/teacher/results');
    renderResultsTable('vTeacherResults', 'Student Results', res.data, false);
  } catch(e) { $('vTeacherResults').innerHTML = errHTML(e.message); }
};

/* ================================================================
   STUDENT VIEWS
   ================================================================ */
window.loadStudentDash = async () => {
  try {
    const [qRes, rRes] = await Promise.all([GET('/quizzes'), GET('/results')]);
    const quizzes = qRes.data, results = rRes.data;
    const doneIds = new Set(results.map(r=>r.quiz_id));
    const best    = results.length ? Math.max(...results.map(r=>+r.score)) : null;
    $('vStudentDash').innerHTML = `
      <div class="ph"><div class="ph-text"><h2>Welcome, ${esc(S.user.name)}!</h2><p>Ready to test your knowledge?</p></div></div>
      <div class="stats-grid">
        <div class="stat blue"><div class="stat-icon">📚</div><div class="stat-val">${quizzes.length}</div><div class="stat-lbl">Available</div></div>
        <div class="stat green"><div class="stat-icon">✅</div><div class="stat-val">${doneIds.size}</div><div class="stat-lbl">Completed</div></div>
        <div class="stat ${best===null?'blue':best>=80?'green':best>=50?'cyan':'red'}">
          <div class="stat-icon">🏆</div>
          <div class="stat-val" ${best!==null?`style="color:${scoreColor(best)}"`:''}>${best!==null?best.toFixed(0)+'%':'—'}</div>
          <div class="stat-lbl">Best Score</div>
        </div>
      </div>
      <div class="card mb20">
        <div class="card-hd"><h3>Available Quizzes</h3><button class="btn btn-ghost btn-sm" onclick="loadStudentQuizzes();showView('vStudentQuizzes')">See All</button></div>
        <div class="card-bd">
          ${quizzes.length ? `<div class="qz-grid">${quizzes.slice(0,6).map(q=>quizCardHTML(q,'student',doneIds.has(q.id))).join('')}</div>` : emptyHTML('No quizzes yet','Check back later!')}
        </div>
      </div>
      ${results.length ? `
      <div class="card">
        <div class="card-hd"><h3>Recent Results</h3><button class="btn btn-ghost btn-sm" onclick="loadStudentResults();showView('vStudentResults')">All Results</button></div>
        <div class="card-bd">
          <div class="tbl-wrap"><table><thead><tr><th>Quiz</th><th>Score</th><th>Correct</th><th>Date</th><th></th></tr></thead>
          <tbody>${results.slice(0,5).map(r=>{const sc=+r.score;return`<tr>
            <td><strong>${esc(r.quiz_title)}</strong></td>
            <td><strong style="color:${scoreColor(sc)}">${sc.toFixed(1)}%</strong></td>
            <td>${r.total_correct}/${r.total_questions}</td>
            <td>${fmtDate(r.completed_at)}</td>
            <td><button class="btn btn-ghost btn-sm" onclick="viewResult(${r.id})">View</button></td>
          </tr>`}).join('')}</tbody></table></div>
        </div>
      </div>` : ''}`;
  } catch(e) { $('vStudentDash').innerHTML = errHTML(e.message); }
};

window.loadStudentQuizzes = async () => {
  $('vStudentQuizzes').innerHTML = loadingHTML('Loading quizzes…');
  try {
    const [qRes, rRes] = await Promise.all([GET('/quizzes'), GET('/results')]);
    const doneIds = new Set(rRes.data.map(r=>r.quiz_id));
    S.quizzes = qRes.data;
    $('vStudentQuizzes').innerHTML = `
      <div class="ph"><div class="ph-text"><h2>Browse Quizzes</h2><p>${S.quizzes.length} quiz${S.quizzes.length!==1?'zes':''} available</p></div></div>
      ${S.quizzes.length ? `<div class="qz-grid">${S.quizzes.map(q=>quizCardHTML(q,'student',doneIds.has(q.id))).join('')}</div>` : emptyHTML('No quizzes available','Check back later!')}`;
  } catch(e) { $('vStudentQuizzes').innerHTML = errHTML(e.message); }
};

window.loadStudentResults = async () => {
  $('vStudentResults').innerHTML = loadingHTML('Loading your results…');
  try {
    const res = await GET('/results');
    renderResultsTable('vStudentResults', 'My Results', res.data, false, true);
  } catch(e) { $('vStudentResults').innerHTML = errHTML(e.message); }
};

/* ── Quiz card HTML ──────────────────────────────────────────── */
function quizCardHTML(q, role, done=false) {
  let actions = '';
  if (role === 'student') {
    actions = done
      ? `<button class="btn btn-ghost btn-block" disabled>✅ Completed</button>`
      : `<button class="btn btn-blue btn-block" onclick="startQuiz(${q.id})">Start Quiz →</button>`;
  } else {
    actions = `<div class="flex gap8">
      <button class="btn btn-ghost btn-sm" onclick="openQuizModal(${q.id})">Edit</button>
      <button class="btn btn-ghost btn-sm" onclick="openAddQuestion(${q.id})">+ Question</button>
      <button class="btn btn-red btn-sm" onclick="deleteQuiz(${q.id})">Delete</button>
    </div>`;
  }
  return `<div class="qz-card">
    <div class="qz-title">${esc(q.title)}</div>
    <div class="qz-desc">${esc(q.description||'No description provided.')}</div>
    <div class="qz-meta">
      <span class="pill pill-blue">⏱ ${q.time_limit}m</span>
      <span class="pill pill-green">❓ ${q.question_count} Qs</span>
      <span class="pill ${q.is_active?'pill-green':'pill-red'}">${q.is_active?'Active':'Inactive'}</span>
    </div>
    ${actions}
  </div>`;
}

/* ── Results table ───────────────────────────────────────────── */
function renderResultsTable(container, title, data, showStudent=false, isStudent=false) {
  const cols = showStudent
    ? ['Student','Quiz','Score','Correct','Date','']
    : isStudent
      ? ['Quiz','Score','Correct','Date','']
      : ['Student','Quiz','Score','Correct','Date',''];

  const rows = data.map(r => {
    const sc = +r.score;
    return `<tr>
      ${showStudent || !isStudent ? `<td><strong>${esc(r.student_name||r.user_name||'—')}</strong><br><small class="muted">${esc(r.student_email||r.user_email||'')}</small></td>` : ''}
      <td><strong>${esc(r.quiz_title)}</strong></td>
      <td><strong style="color:${scoreColor(sc)}">${sc.toFixed(1)}%</strong></td>
      <td>${r.total_correct}/${r.total_questions}</td>
      <td class="nowrap">${fmtDate(r.completed_at)}</td>
      <td><button class="btn btn-ghost btn-sm" onclick="viewResult(${r.id})">Detail</button></td>
    </tr>`;
  }).join('');

  $(container).innerHTML = `
    <div class="ph"><div class="ph-text"><h2>${title}</h2><p>${data.length} completed attempt${data.length!==1?'s':''}</p></div></div>
    <div class="card">
      <div class="tbl-wrap">
        <table>
          <thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
          <tbody>${rows || `<tr><td colspan="${cols.length}" class="tc muted" style="padding:32px">No results yet</td></tr>`}</tbody>
        </table>
      </div>
    </div>`;
}

/* ================================================================
   QUIZ MODAL (create / edit)
   ================================================================ */
window.openQuizModal = async (id) => {
  const q = id ? S.quizzes.find(x=>x.id===id) || await Quiz.byId(id).catch(()=>null) : null;
  $('qzModalTitle').textContent = q ? 'Edit Quiz' : 'New Quiz';
  $('qzEditId').value    = q ? q.id : '';
  $('qzTitle').value     = q ? q.title : '';
  $('qzDesc').value      = q ? (q.description||'') : '';
  $('qzTime').value      = q ? q.time_limit : 20;
  $('qzStatus').value    = q ? String(q.is_active) : '1';
  hideAlert('qzAlert');
  $('qzOverlay').classList.add('show');
};
window.closeQuizModal = () => $('qzOverlay').classList.remove('show');

window.saveQuiz = async () => {
  const id     = $('qzEditId').value;
  const title  = $('qzTitle').value.trim();
  const desc   = $('qzDesc').value.trim();
  const time   = parseInt($('qzTime').value);
  const active = $('qzStatus').value === '1';
  if (!title)    { showAlert('qzAlert','Title is required'); return; }
  if (!time||time<1) { showAlert('qzAlert','Time limit must be at least 1 minute'); return; }
  setBtn('qzSaveBtn', true, 'Saving…');
  try {
    if (id) await PUT(`/quizzes/${id}`, { title, description:desc, time_limit:time, is_active:active });
    else    await POST('/quizzes', { title, description:desc, time_limit:time });
    closeQuizModal();
    // Refresh current view
    const role = S.user.role;
    if (role==='admin') { await loadAdminQuizzes(); showView('vAdminQuizzes'); }
    else { await loadTeacherQuizzes(); showView('vTeacherQuizzes'); }
  } catch(e) { showAlert('qzAlert', e.message); }
  finally { setBtn('qzSaveBtn', false); }
};

window.deleteQuiz = async (id) => {
  if (!confirm('Delete this quiz and all its questions? This cannot be undone.')) return;
  try {
    await DEL(`/quizzes/${id}`);
    const role = S.user.role;
    if (role==='admin') { await loadAdminQuizzes(); showView('vAdminQuizzes'); }
    else { await loadTeacherDash(); showView('vTeacherDash'); }
  } catch(e) { alert('Error: ' + e.message); }
};

window.openAddQuestion = (quizId) => {
  loadAddQuestion();
  showView('vAddQuestion');
  setTimeout(() => { if($('aqQuiz')) $('aqQuiz').value = quizId; }, 100);
};

/* ================================================================
   QUIZ ATTEMPT
   ================================================================ */
window.startQuiz = async (quizId) => {
  showView('vAttempt');
  $('vAttempt').innerHTML = loadingHTML('Starting quiz…');
  try {
    const r = await POST('/attempt/start', { quiz_id: quizId });
    S.attempt   = r.data.attempt;
    S.timerSec  = r.data.remaining_seconds;
    S.submitted = false;
    S.answers   = {};
    S.curQ      = 0;

    const qr = await GET(`/quizzes/${quizId}/questions`);
    S.questions = qr.data.questions;

    renderAttemptUI(qr.data.quiz);
    startTimer();
  } catch(e) {
    $('vAttempt').innerHTML = `<div class="attempt-wrap">${errHTML(e.message)}<div class="mt16"><button class="btn btn-ghost" onclick="loadStudentQuizzes();showView('vStudentQuizzes')">← Back</button></div></div>`;
  }
};

function renderAttemptUI(quiz) {
  $('vAttempt').innerHTML = `
    <div class="attempt-wrap">
      <div class="attempt-bar">
        <div>
          <div class="attempt-title">${esc(quiz.title)}</div>
          <div class="attempt-meta">${S.questions.length} questions</div>
        </div>
        <div class="timer-box" id="timerBox">
          <div><div class="timer-lbl">Time Left</div><div class="timer-val" id="timerVal">--:--</div></div>
        </div>
      </div>
      <div class="prog-row">
        <div class="prog-lbl" id="progLbl">0 / ${S.questions.length} answered</div>
        <div class="progress"><div class="prog-bar" id="progBar" style="width:0%"></div></div>
      </div>
      <div class="qnav" id="qnav"></div>
      <div id="qCard"></div>
      <div class="attempt-footer">
        <div class="flex gap8">
          <button class="btn btn-ghost" id="prevBtn" onclick="navQ(-1)" disabled>← Prev</button>
          <button class="btn btn-ghost" id="nextBtn" onclick="navQ(1)">Next →</button>
        </div>
        <button class="btn btn-blue" id="subBtn" onclick="openSubConfirm()">Submit Quiz</button>
      </div>
    </div>
    <div class="overlay" id="subOverlay">
      <div class="modal">
        <div class="modal-hd"><h3>Submit Quiz?</h3><button class="modal-close" onclick="$('subOverlay').classList.remove('show')">✕</button></div>
        <div class="modal-bd tc">
          <p style="margin-bottom:12px">Are you sure you want to submit?</p>
          <div style="font-family:var(--serif);font-size:1.3rem;margin-bottom:14px" id="subStats"></div>
          <div id="subWarn" class="alert"></div>
        </div>
        <div class="modal-ft">
          <button class="btn btn-ghost" onclick="$('subOverlay').classList.remove('show')">Keep going</button>
          <button class="btn btn-blue" id="subConfBtn" onclick="doSubmit()">Yes, Submit</button>
        </div>
      </div>
    </div>`;
  renderQNav(); renderQ();
}

function renderQNav() {
  $('qnav').innerHTML = S.questions.map((q,i)=>`
    <button class="qnav-btn ${i===S.curQ?'current':''} ${S.answers[q.id]?'answered':''}" onclick="goQ(${i})">${i+1}</button>`
  ).join('');
}

function renderQ() {
  const q = S.questions[S.curQ];
  const sel = S.answers[q.id] || null;
  $('qCard').innerHTML = `
    <div class="q-card">
      <div class="q-idx">Question ${S.curQ+1} of ${S.questions.length}</div>
      <div class="q-text">${esc(q.question_text)}</div>
      <div class="opts">${q.options.map(o=>`
        <div class="opt ${sel===o.id?'sel':''}" onclick="pickOpt(${q.id},${o.id})">
          <div class="opt-radio"></div>
          <span class="opt-txt">${esc(o.option_text)}</span>
        </div>`).join('')}
      </div>
    </div>`;
  $('prevBtn').disabled = S.curQ === 0;
  $('nextBtn').disabled = S.curQ === S.questions.length-1;
  updateProg();
}

function updateProg() {
  const a = Object.keys(S.answers).length, t = S.questions.length;
  $('progLbl').textContent = `${a} / ${t} answered`;
  $('progBar').style.width = `${t?(a/t*100):0}%`;
}

window.pickOpt  = (qid,oid) => { if(S.submitted) return; S.answers[qid]=oid; renderQNav(); renderQ(); };
window.navQ     = (d) => goQ(Math.max(0, Math.min(S.questions.length-1, S.curQ+d)));
window.goQ      = (i) => { S.curQ=i; renderQNav(); renderQ(); };

window.openSubConfirm = () => {
  const a=Object.keys(S.answers).length, u=S.questions.length-a;
  $('subStats').textContent = `${a} of ${S.questions.length} answered`;
  const w=$('subWarn');
  if(u>0){w.className='alert alert-yellow show';w.textContent=`⚠ ${u} unanswered — will be marked wrong`;}
  else w.className='alert';
  $('subOverlay').classList.add('show');
};

window.doSubmit = async () => {
  if(S.submitted) return;
  S.submitted=true;
  clearInterval(S.timerRef);
  $('subOverlay').classList.remove('show');
  setBtn('subConfBtn',true,'Submitting…');
  $('subBtn').disabled=true;
  const answers = Object.entries(S.answers).map(([qid,oid])=>({question_id:+qid,selected_option_id:oid}));
  try {
    const r = await POST('/attempt/submit', { attempt_id: S.attempt.id, answers });
    viewResult(r.data.attempt_id);
  } catch(e) {
    S.submitted=false;
    setBtn('subConfBtn',false);
    $('subBtn').disabled=false;
    alert('Submission error: '+e.message);
  }
};

function startTimer() {
  tick();
  S.timerRef = setInterval(()=>{
    S.timerSec--;
    if(S.timerSec<=0){ clearInterval(S.timerRef); autoSubmit(); } else tick();
  },1000);
}
function tick() {
  const v=$('timerVal'); if(!v) return;
  v.textContent=fmtTime(Math.max(0,S.timerSec));
  const b=$('timerBox'); if(!b) return;
  b.className='timer-box'+(S.timerSec<=60?' danger':S.timerSec<=300?' warn':'');
}
async function autoSubmit() {
  if(S.submitted) return;
  alert('⏰ Time is up! Submitting your quiz now…');
  await doSubmit();
}

/* ================================================================
   RESULT VIEW
   ================================================================ */
window.viewResult = async (id) => {
  showView('vResult');
  $('vResult').innerHTML = loadingHTML('Loading result…');
  try {
    const res  = await GET(`/results/${id}`);
    const data = res.data;
    const sc   = +data.score;
    const col  = scoreColor(sc);
    const elapsed = Math.floor((new Date(data.completed_at)-new Date(data.started_at))/1000);
    const emoji = sc>=80?'🎉':sc>=50?'👍':'💪';
    const msg   = sc>=80?'Excellent Work!':sc>=50?'Good Effort!':'Keep Practicing!';
    const r = 70, circ = 2*Math.PI*r, off = circ-(sc/100)*circ;

    $('vResult').innerHTML = `
      <div style="max-width:740px;margin:0 auto">
        <div class="result-hero">
          <div class="score-ring-wrap">
            <svg class="score-ring-svg" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" width="160" height="160">
              <circle cx="80" cy="80" r="${r}" fill="none" stroke="var(--border)" stroke-width="10"/>
              <circle cx="80" cy="80" r="${r}" fill="none" stroke="${col}" stroke-width="10"
                stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"
                stroke-linecap="round" transform="rotate(-90 80 80)"
                style="transition:stroke-dashoffset 1.2s ease"/>
            </svg>
            <div class="score-inner">
              <div class="score-num" style="color:${col}">${sc.toFixed(0)}%</div>
              <div class="score-sub">Score</div>
            </div>
          </div>
          <div style="font-size:2rem;margin-bottom:8px">${emoji}</div>
          <div class="result-title">${msg}</div>
          <div class="result-sub">${esc(data.quiz_title)}</div>
        </div>
        <div class="result-stats">
          <div class="rs"><div class="rs-val" style="color:var(--green)">${data.total_correct}</div><div class="rs-lbl">Correct</div></div>
          <div class="rs"><div class="rs-val" style="color:var(--red)">${data.total_questions-data.total_correct}</div><div class="rs-lbl">Wrong</div></div>
          <div class="rs"><div class="rs-val">${fmtTime(elapsed)}</div><div class="rs-lbl">Time</div></div>
        </div>
        <h3 class="mb12" style="font-size:1rem;font-weight:600">Answer Review</h3>
        ${data.answers.map((a,i)=>{
          const cls=!a.selected_option_id?'skip':a.is_correct?'ok':'bad';
          const icon=cls==='ok'?'✅':cls==='bad'?'❌':'➖';
          return `<div class="ans-card ${cls}">
            <div class="ans-q">${icon} Q${i+1}. ${esc(a.question_text)}</div>
            <div class="ans-row">
              <div class="ans-dot" style="background:${a.is_correct?'var(--green)':'var(--red)'}"></div>
              <div><span class="muted" style="font-size:.75rem">Your answer: </span>
              <span style="color:${a.is_correct?'var(--green)':'var(--red)'}">${esc(a.selected_text||'Not answered')}</span></div>
            </div>
            ${!a.is_correct&&a.correct_text?`
            <div class="ans-row">
              <div class="ans-dot" style="background:var(--green)"></div>
              <div><span class="muted" style="font-size:.75rem">Correct: </span><span style="color:var(--green)">${esc(a.correct_text)}</span></div>
            </div>`:''}
          </div>`;
        }).join('')}
        <div class="tc mt16 mb20">
          <button class="btn btn-ghost" onclick="goBack()">← Back</button>
        </div>
      </div>`;
  } catch(e) { $('vResult').innerHTML = errHTML(e.message); }
};

window.goBack = () => {
  if      (S.user.role==='admin')   { loadAdminResults();  showView('vAdminResults'); }
  else if (S.user.role==='teacher') { loadTeacherResults();showView('vTeacherResults'); }
  else                              { loadStudentResults();showView('vStudentResults'); }
};

/* ── Helper HTML snippets ────────────────────────────────────── */
function loadingHTML(msg) { return `<div class="empty"><div style="margin:0 auto 14px;width:36px;height:36px;border:3px solid var(--border);border-top-color:var(--blue);border-radius:50%;animation:rotate .6s linear infinite"></div><p class="muted">${esc(msg)}</p></div>`; }
function errHTML(msg)     { return `<div class="empty"><div class="empty-icon">⚠️</div><h3>Error</h3><p>${esc(msg)}</p></div>`; }
function emptyHTML(t,p)   { return `<div class="empty"><div class="empty-icon">📭</div><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`; }

/* ── Boot ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  loadAuth();
  if (S.token && S.user) bootApp();
  else showAuthPage();
});
