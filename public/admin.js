'use strict';
const $=id=>document.getElementById(id);
let password='';
let refreshTimer=null;
let cachedUsers=[];
function authHeader(){return 'Basic '+btoa(unescape(encodeURIComponent('admin:'+password)));}
async function api(path){
  const response=await fetch(path,{headers:{Authorization:authHeader()},cache:'no-store'});
  if(response.status===401)throw new Error('Неверный пароль или сессия завершена.');
  const data=await response.json().catch(()=>({error:'Некорректный ответ сервера'}));
  if(!response.ok)throw new Error(data.error||('Ошибка '+response.status));
  return data;
}
function date(value){if(!value)return '—';return new Date(value).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});}
function statusLabel(run){
  if(run.status==='in_progress'||run.status==='queued')return ['Выполняется','warn'];
  if(run.conclusion==='success')return ['Успешно','ok'];
  if(run.conclusion==='failure'||run.conclusion==='cancelled')return ['Ошибка / отменено','bad'];
  return [run.conclusion||run.status||'Неизвестно','muted'];
}
function renderBuilds(runs){
  const root=$('build-list');root.replaceChildren();
  if(!runs.length){root.innerHTML='<div class="empty">Сборки пока не найдены.</div>';return;}
  for(const run of runs){
    const [label,kind]=statusLabel(run);
    const card=document.createElement('article');card.className='build';
    const top=document.createElement('div');top.className='build-top';
    const name=document.createElement('span');name.className='build-name';name.textContent=run.name||'GitHub Actions';
    const pill=document.createElement('span');pill.className='pill '+kind;
    pill.textContent=label;top.append(name,pill);
    const meta=document.createElement('div');meta.className='build-meta';meta.textContent=(run.title||'Сборка')+' · ветка '+(run.branch||'—')+' · '+date(run.updatedAt)+' · '+(run.commit||'');
    card.append(top,meta);
    if(run.url){const link=document.createElement('a');link.href=run.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Открыть сборку ↗';link.className='build-meta';card.append(link);}
    root.append(card);
  }
}
function renderUsers(){
  const q=$('search').value.trim().toLocaleLowerCase('ru');
  const list=cachedUsers.filter(u=>u.nickname.toLocaleLowerCase('ru').includes(q));
  const root=$('users-list');root.replaceChildren();
  if(!list.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='Пользователи не найдены.';root.append(empty);return;}
  for(const user of list){
    const row=document.createElement('article');row.className='user';
    const main=document.createElement('div');main.className='user-main';
    const dot=document.createElement('i');dot.className=user.online?'online-dot':'offline-dot';
    const nick=document.createElement('strong');nick.textContent=user.nickname;main.append(dot,nick);
    const details=document.createElement('div');details.className='user-details';
    const friends=user.friends||[];
    details.textContent='Друзья: '+(friends.length?friends.map(f=>f.nickname+(f.online?' ●':'')).join(', '):'нет')+' · Последний раз: '+(user.online?'сейчас':date(user.lastSeen));
    const flags=document.createElement('div');flags.className='user-flags';
    const state=document.createElement('span');state.className='pill '+(user.online?'ok':'muted');state.textContent=user.online?'В сети':'Не в сети';flags.append(state);
    if(user.inCall){const p=document.createElement('span');p.className='pill warn';p.textContent='В звонке';flags.append(p);}
    if(user.inGroupVoice){const p=document.createElement('span');p.className='pill warn';p.textContent='Групповой голос';flags.append(p);}
    if(user.groups?.length){const p=document.createElement('span');p.className='pill muted';p.textContent='Групп: '+user.groups.length;flags.append(p);}
    row.append(main,details,flags);root.append(row);
  }
}
async function refresh(){
  // Сначала обновляем основную панель. Ошибка GitHub не должна закрывать доступ к пользователям.
  try{
    const overview=await api('/admin/api/overview');
    cachedUsers=overview.users||[];
    $('total-users').textContent=overview.stats.totalUsers;
    $('online-users').textContent=overview.stats.onlineUsers;
    $('active-calls').textContent=overview.stats.activeCalls+' / '+overview.stats.pendingCalls;
    $('groups-count').textContent=overview.stats.groups;
    $('users-updated').textContent='Обновлено: '+date(overview.generatedAt);
    renderUsers();
    $('connection').textContent='Сервер доступен';$('connection').className='pill ok';
  }catch(error){
    $('connection').textContent='Нет доступа';$('connection').className='pill bad';
    if(error.message.includes('пароль')||error.message.includes('сессия'))logout();
    $('users-list').textContent=error.message;
    return;
  }

  // Статус сборок загружается независимо и не влияет на авторизацию.
  try{
    const builds=await api('/admin/api/build-status');
    $('build-updated').textContent='Последние запуски';
    renderBuilds(builds.runs||[]);
  }catch(error){
    $('build-updated').textContent='Статус сборок недоступен';
    const root=$('build-list');root.replaceChildren();
    const message=document.createElement('div');message.className='empty';
    message.textContent='Не удалось загрузить сборки GitHub: '+error.message;
    root.append(message);
  }
}
function login(){
  $('login').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;
  clearInterval(refreshTimer);refresh();refreshTimer=setInterval(refresh,15000);
}
function logout(){
  password='';clearInterval(refreshTimer);refreshTimer=null;
  $('dashboard').hidden=true;$('login').hidden=false;$('logout').hidden=true;
  $('password').value='';$('connection').textContent='Не подключено';$('connection').className='pill muted';
}
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault();password=$('password').value;$('login-error').textContent='';
  try{await api('/admin/api/overview');login();}
  catch(error){password='';$('login-error').textContent=error.message;}
});
$('logout').addEventListener('click',logout);
$('refresh').addEventListener('click',refresh);
$('search').addEventListener('input',renderUsers);
