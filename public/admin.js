'use strict';
const $=id=>document.getElementById(id);
let password='';
let username='admin';
let currentRole='admin';
let refreshTimer=null;
let reportsRefreshTimer=null;
let knownReportIds=new Set();
let reportsFirstLoad=true;
let cachedUsers=[];
let firebaseUsers=[];
let cachedReports=[];
function authHeader(){return 'Basic '+btoa(unescape(encodeURIComponent(username+':'+password)));}
async function api(path,options={}){
  const response=await fetch(path,{...options,headers:{Authorization:authHeader(),...(options.headers||{})},cache:'no-store'});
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

function renderFirebaseUsers(){
  const q=$('firebase-search').value.trim().toLocaleLowerCase('ru');
  const list=firebaseUsers.filter(u=>(u.email+' '+u.nickname).toLocaleLowerCase('ru').includes(q));
  const root=$('firebase-users-list');root.replaceChildren();
  if(!list.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='Аккаунты не найдены.';root.append(empty);return;}
  for(const user of list){
    const row=document.createElement('article');row.className='user moderation-user';
    const main=document.createElement('div');main.className='user-main';
    const name=document.createElement('strong');name.textContent=user.nickname||user.email||'Без почты';main.append(name);
    const activeBan=user.moderation?.ban && (!user.moderation.ban.until || user.moderation.ban.until>Date.now());
    const details=document.createElement('div');details.className='user-details';
    details.textContent=(user.email||'Почта не указана')+' · '+(user.emailVerified?'почта подтверждена':'почта не подтверждена')+' · подтверждённых жалоб: '+(user.strikes||0)+' · создан: '+date(user.createdAt)+' · вход: '+date(user.lastSignInAt);
    const actions=document.createElement('div');actions.className='user-flags';
    if(activeBan){
      const banState=document.createElement('span');banState.className='pill bad';
      banState.textContent='ЗАБАНЕН'+(user.moderation.ban.until?' до '+date(user.moderation.ban.until):' навсегда');
      actions.append(banState);
      const unban=document.createElement('button');unban.className='button primary';unban.textContent='Разбанить';unban.onclick=()=>moderate(user.uid,'unban');actions.append(unban);
    } else {
      const ban=document.createElement('button');ban.className='button danger-button';ban.textContent='Бан';ban.onclick=()=>moderate(user.uid,'ban');actions.append(ban);
    }
    const mute=document.createElement('button');mute.className='button';mute.textContent='Мут чата';mute.onclick=()=>moderate(user.uid,'mute');
    actions.append(mute);
    if(user.moderation?.mute){const unmute=document.createElement('button');unmute.className='button subtle';unmute.textContent='Снять мут';unmute.onclick=()=>moderate(user.uid,'unmute');actions.append(unmute);}
    row.append(main,details,actions);root.append(row);
  }
}
function renderTranscript(container, data){
  container.replaceChildren();container.hidden=false;
  const heading=document.createElement('h3');heading.textContent='Переписка: '+(data.participants||[]).join(' ↔ ');container.append(heading);
  const messages=data.messages||[];
  if(!messages.length){const empty=document.createElement('p');empty.className='muted-text';empty.textContent='Сохранённых сообщений нет.';container.append(empty);return;}
  for(const msg of messages){
    const line=document.createElement('article');line.className='chat-excerpt-line';
    const meta=document.createElement('strong');meta.textContent=(msg.from||'Участник')+' · '+date(msg.at);
    const body=document.createElement('p');body.textContent=msg.text||'';
    line.append(meta,body);container.append(line);
  }
}
async function openReportChat(reportId){
  try{
    const data=await api('/admin/api/report-chat/'+encodeURIComponent(reportId));
    const box=document.createElement('div');box.className='chat-transcript';
    renderTranscript(box,data);
    const reportCard=[...$('reports-list').children].find(card=>card.dataset.reportId===reportId);
    if(reportCard){const old=reportCard.querySelector('.chat-transcript');old?.remove();reportCard.append(box);}
  }catch(error){alert(error.message);}
}
async function loadChats(){
  if(currentRole!=='admin')return;
  const root=$('chats-list');root.replaceChildren();
  try{
    const data=await api('/admin/api/chats');
    if(!data.chats?.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='Сохранённых личных переписок пока нет.';root.append(empty);return;}
    for(const chat of data.chats){
      const row=document.createElement('article');row.className='user';
      const name=document.createElement('strong');name.textContent=chat.participants.join(' ↔ ');
      const meta=document.createElement('div');meta.className='user-details';meta.textContent=chat.count+' сообщений · последнее: '+date(chat.lastAt)+' · '+(chat.preview||'');
      const open=document.createElement('button');open.className='button primary';open.textContent='Открыть переписку';
      open.onclick=async()=>{
        try{const params=new URLSearchParams({a:chat.participants[0],b:chat.participants[1]});const transcript=await api('/admin/api/chat?'+params.toString());renderTranscript($('chat-transcript'),transcript);}
        catch(error){alert(error.message);}
      };
      row.append(name,meta,open);root.append(row);
    }
  }catch(error){const empty=document.createElement('div');empty.className='empty';empty.textContent=error.message;root.append(empty);}
}
async function loadAudit(){
  if(currentRole!=='admin')return;
  try{
    const data=await api('/admin/api/audit');const root=$('audit-list');root.replaceChildren();
    if(!data.entries?.length){root.textContent='Записей пока нет.';return;}
    for(const entry of data.entries){const row=document.createElement('div');row.className='user-details';row.textContent=date(entry.at)+' · '+entry.role+' · '+entry.kind+' · '+entry.details;root.append(row);}
  }catch(error){$('audit-list').textContent=error.message;}
}
function renderReports(){
  const root=$('reports-list');root.replaceChildren();
  const pending=cachedReports.filter(r=>r.status==='pending');
  $('reports-count').textContent=pending.length+' новых · '+cachedReports.length+' всего';
  if(!cachedReports.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='Жалоб пока нет.';root.append(empty);return;}
  for(const report of cachedReports){
    const card=document.createElement('article');card.className='report-card';
    const title=document.createElement('div');title.className='report-title';
    const target=document.createElement('strong');target.textContent=report.targetNickname+' — '+report.reason;
    const state=document.createElement('span');state.className='pill '+(report.status==='pending'?'warn':'muted');state.textContent=report.status==='pending'?'Новая':report.status==='needs_admin'?'Передана главному':report.status==='actioned'?'Приняты меры':report.status==='dismissed'?'Закрыта':'Рассмотрена';title.append(target,state);
    card.dataset.reportId=report.id;
    const details=document.createElement('div');details.className='user-details';const targetAccount=firebaseUsers.find(u=>u.uid===report.targetUid);details.textContent='От: '+report.reporterNickname+' · подтверждённых жалоб: '+(report.strikes ?? targetAccount?.strikes ?? 0)+' · '+date(report.createdAt)+(report.details?' · Дополнительно: '+report.details:'');
    const viewChat=document.createElement('button');viewChat.className='button';viewChat.textContent='Посмотреть переписку по жалобе';viewChat.onclick=()=>openReportChat(report.id);card.append(viewChat);
    if(report.chatExcerpt?.length){
      const chat=document.createElement('details');chat.className='report-chat';
      const summary=document.createElement('summary');summary.textContent='Контекст переписки из жалобы ('+report.chatExcerpt.length+' сообщений)';chat.append(summary);
      for(const msg of report.chatExcerpt){const line=document.createElement('div');line.className='chat-excerpt-line';line.textContent=msg.from+': '+msg.text+' · '+date(msg.at);chat.append(line);}
      card.append(chat);
    }
    const actions=document.createElement('div');actions.className='user-flags';
    if(report.status==='pending'){
      const dismiss=document.createElement('button');dismiss.className='button subtle';dismiss.textContent='Закрыть без наказания';dismiss.onclick=()=>moderate(report.targetUid,'dismiss',report.id);
      if(currentRole==='junior'){
        const review=document.createElement('button');review.className='button primary';review.textContent='Передать главному админу';review.onclick=()=>moderate(report.targetUid,'review-report',report.id);
        actions.append(review,dismiss);
      } else {
        const confirmReport=document.createElement('button');confirmReport.className='button danger-button';confirmReport.textContent='Подтвердить нарушение';confirmReport.onclick=()=>moderate(report.targetUid,'confirm-report',report.id);actions.append(confirmReport,dismiss);
      }
    } else if(report.status==='needs_admin' && currentRole==='admin'){
      const confirmReport=document.createElement('button');confirmReport.className='button danger-button';confirmReport.textContent='Подтвердить нарушение и применить правило';confirmReport.onclick=()=>moderate(report.targetUid,'confirm-report',report.id);
      const dismiss=document.createElement('button');dismiss.className='button subtle';dismiss.textContent='Закрыть без наказания';dismiss.onclick=()=>moderate(report.targetUid,'dismiss',report.id);
      actions.append(confirmReport,dismiss);
    } else if(report.moderationResult?.message) {
      const result=document.createElement('span');result.className='pill '+(report.moderationResult.strikes>=3?'bad':'warn');result.textContent=report.moderationResult.message;actions.append(result);
    }
    card.append(title,details,actions);root.append(card);
  }
}
async function moderate(uid,action,reportId='',presetHours=null){
  if(action==='review-report'){
    if(!confirm('Передать эту жалобу главному администратору для окончательного решения?'))return;
    try{await api('/admin/api/moderation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,action,reportId})});await loadModerationData();}catch(error){alert(error.message);}return;
  }
  if(action==='confirm-report'){
    if(currentRole!=='admin'){alert('Только главный администратор может выдавать наказания.');return;}
    if(!confirm('Подтвердить жалобу? Счётчик нарушений увеличится. При 1-й и 2-й жалобе пользователь получит предупреждение, с 3-й — автоматический бан.'))return;
    try{const result=await api('/admin/api/moderation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,action,reportId})});await loadModerationData();alert(result.moderation?.warning?.message||'Жалоба подтверждена.');}catch(error){alert(error.message);}return;
  }
  if(action==='unban'||action==='unmute'){
    if(currentRole!=='admin'){alert('Снимать ограничения может только главный администратор.');return;}
    const label=action==='unban'?'бан':'мут';
    if(!confirm('Снять '+label+' с этого аккаунта?'))return;
    try{
      await api('/admin/api/moderation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,action})});
      await loadModerationData();
      alert(action==='unban'?'Бан снят. Пользователь сможет войти снова.':'Мут снят.');
    }catch(error){alert(error.message);}return;
  }
  if(action==='dismiss'){
    if(!confirm('Отклонить жалобу без наказания? Она не увеличит счётчик.'))return;
    try{await api('/admin/api/moderation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,action,reportId})});await loadModerationData();}catch(error){alert(error.message);}return;
  }
  if(currentRole!=='admin'){alert('Это действие доступно только главному администратору.');return;}
  const labels={ban:'Бан',mute:'Мут чата'};
  const hours=presetHours===null?Number(prompt('Срок в часах. 0 — навсегда. Например: 24',action==='ban'?'24':'1')):presetHours;
  if(!Number.isFinite(hours)||hours<0||hours>8760)return;
  const reason=prompt('Причина наказания:',labels[action]+' за нарушение правил');
  if(reason===null)return;
  if(!confirm(labels[action]+' на '+(hours===0?'неограниченный срок':hours+' ч.')+'?'))return;
  try{await api('/admin/api/moderation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,action,hours,reason,reportId})});await loadModerationData();alert('Действие применено.');}
  catch(error){alert(error.message);}
}
async function loadReportsOnly(){
  try{
    const reportData=await api('/admin/api/reports');
    const nextReports=reportData.reports||[];
    const nextIds=new Set(nextReports.map(report=>report.id));
    const newReports=reportsFirstLoad?[]:nextReports.filter(report=>!knownReportIds.has(report.id)&&report.status==='pending');
    cachedReports=nextReports;
    currentRole=reportData.role||currentRole;
    knownReportIds=nextIds;
    reportsFirstLoad=false;
    renderReports();
    if(newReports.length){
      const count=$('reports-count');
      count.textContent='НОВАЯ ЖАЛОБА · '+newReports.length+' новых';
      count.classList.add('pill','warn');
      document.title='Новая жалоба — Screen Call Admin';
      setTimeout(()=>{if(document.title.startsWith('Новая жалоба'))document.title='Screen Call — Админ-панель';},6000);
    }
  }catch(error){
    // Временная сетевая ошибка не сбрасывает уже показанные жалобы.
    console.warn('Не удалось обновить жалобы:',error);
  }
}
async function loadModerationData(){
  try{const accountData=await api('/admin/api/firebase-users');firebaseUsers=accountData.users||[];renderFirebaseUsers();if(accountData.truncated){const note=document.createElement('div');note.className='empty';note.textContent='Показаны первые 20 000 аккаунтов.';$('firebase-users-list').append(note);}}
  catch(error){$('firebase-users-list').textContent=error.message;}
  await loadReportsOnly();
}

async function refresh(){
  // Сначала обновляем основную панель. Ошибка GitHub не должна закрывать доступ к пользователям.
  try{
    const overview=await api('/admin/api/overview');
    cachedUsers=overview.users||[];currentRole=overview.role||currentRole;
    $('role-label').textContent=currentRole==='admin'?'Главный администратор · полный доступ':'Младший администратор · только рассмотрение жалоб';
    $('accounts-section').hidden=currentRole!=='admin';$('users-section').hidden=currentRole!=='admin';$('builds-section').hidden=currentRole!=='admin';
    $('chats-section').hidden=currentRole!=='admin';$('audit-section').hidden=currentRole!=='admin';
    $('total-users').textContent=overview.stats.registeredAccounts ?? overview.stats.totalUsers;
    $('online-users').textContent=overview.stats.onlineUsers;
    $('active-calls').textContent=overview.stats.activeCalls+' / '+overview.stats.pendingCalls;
    $('groups-count').textContent=overview.stats.groups;
    $('users-updated').textContent='Обновлено: '+date(overview.generatedAt);
    renderUsers();
    await loadModerationData();
    if(currentRole==='admin'){await loadChats();await loadAudit();}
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
    $('build-updated').textContent=builds.updatedAt?'Обновлено: '+date(builds.updatedAt):'Последние запуски';
    renderBuilds(builds.runs||[]);
    if(builds.warning){
      const note=document.createElement('div');note.className='empty';note.textContent=builds.warning;
      if(builds.actionsUrl){
        const link=document.createElement('a');link.href=builds.actionsUrl;link.target='_blank';link.rel='noopener noreferrer';
        link.textContent='Открыть GitHub Actions';link.className='build-meta';note.append(document.createElement('br'),link);
      }
      $('build-list').prepend(note);
    }
  }catch(error){
    $('build-updated').textContent='Статус сборок временно недоступен';
    const root=$('build-list');root.replaceChildren();
    const message=document.createElement('div');message.className='empty';
    message.textContent='Не удалось загрузить статус сборок: '+error.message;
    root.append(message);
  }
}
function login(){
  $('login').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;
  clearInterval(refreshTimer);clearInterval(reportsRefreshTimer);
  reportsFirstLoad=true;knownReportIds=new Set();
  refresh();
  refreshTimer=setInterval(refresh,15000);
  // Статистика, пользователи и сборки обновляются каждые 15 секунд без перезагрузки страницы.
  reportsRefreshTimer=setInterval(loadReportsOnly,3000);
}
function logout(){
  password='';clearInterval(refreshTimer);refreshTimer=null;
  clearInterval(reportsRefreshTimer);reportsRefreshTimer=null;
  knownReportIds=new Set();reportsFirstLoad=true;document.title='Screen Call — Админ-панель';
  $('dashboard').hidden=true;$('login').hidden=false;$('logout').hidden=true;
  $('password').value='';$('username').value='';$('connection').textContent='Не подключено';$('connection').className='pill muted';
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('dashboard').hidden) refresh();
});
window.addEventListener('focus', () => {
  if (!$('dashboard').hidden) refresh();
});
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault();username=$('username').value.trim().toLowerCase();password=$('password').value;$('login-error').textContent='';
  try{await api('/admin/api/overview');login();}
  catch(error){password='';$('login-error').textContent=error.message;}
});
$('logout').addEventListener('click',logout);
$('refresh').addEventListener('click',refresh);
$('search').addEventListener('input',renderUsers);
$('firebase-search').addEventListener('input',renderFirebaseUsers);
$('chats-refresh').addEventListener('click',()=>{loadChats();loadAudit();});
