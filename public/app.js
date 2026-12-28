
'use strict';

const $ = (id) => document.getElementById(id);
const remoteVideo = $('remote');
const remoteAudio = $('remote-audio');
const localVideo = $('local');
const statusEl = $('status');
const statsEl = $('stats');
const placeholder = $('placeholder');
const placeholderText = $('placeholder-text');
const shareBtn = $('share-btn');
const micBtn = $('mic-btn');
const hangupBtn = $('hangup-btn');
const muteBtn = $('mute-btn');
const volumeEl = $('volume');
const motionChk = $('motion');
const sysChk = $('sys-audio');
const friendsEl = $('friends');
const chatPanel = $('chat-panel');
const chatTitle = $('chat-title');
const chatMessagesEl = $('chat-messages');
const chatForm = $('chat-form');
const chatInput = $('chat-input');
const chatCloseBtn = $('chat-close');
const chatNotificationsBtn = $('chat-notifications-btn');
const notificationsSettingsBtn = $('notifications-settings-btn');
const callStateEl = $('call-state');
const overlay = $('overlay');
const loginError = $('login-error');
const nickInput = $('nick-input');
const emailInput = $('email-input');
const passwordInput = $('password-input');
const authHint = $('auth-hint');
const authResend = $('auth-resend');
const authConfirmed = $('auth-confirmed');
let authMode = 'login';
const incomingBox = $('incoming');
const incomingTitle = $('incoming-title');
const acceptBtn = $('accept-btn');
const declineBtn = $('decline-btn');
const meName = $('me-name');
const meInput = $('me-input');
const openWorkspaceBtn = $('open-chat-workspace');
const workspace = $('chat-workspace');
const activeCallBanner = $('active-call-banner');
const activeCallLabel = $('active-call-label');
const callDrawer = $('call-drawer');
const callDrawerHome = $('call-drawer-home');
const dmCallBtn = $('dm-call-btn');
const createVoiceChannelBtn = $('create-voice-channel');
const groupCallPanel = $('group-call-panel');
const groupCallTitle = $('group-call-title');
const groupCallCount = $('group-call-count');
const groupScreenGrid = $('group-screen-grid');
const groupScreenShareBtn = $('group-screen-share-btn');
const groupCallMicBtn = $('group-call-mic-btn');
const groupCallLeaveBtn = $('group-call-leave-btn');
const callDrawerTitle = $('call-drawer-title');
const profileCardOpen = $('profile-card-open');
const workspaceClose = $('workspace-close');
const serverListEl = $('server-list');
const channelListEl = $('channel-list');
const workspaceTitle = $('workspace-title');
const workspaceChannelTitle = $('workspace-channel-title');
const workspaceSubtitle = $('workspace-subtitle');
const workspaceMessages = $('workspace-messages');
const workspaceChatForm = $('workspace-chat-form');
const workspaceChatInput = $('workspace-chat-input');
const workspaceFileInput = $('workspace-file-input');
const workspaceAttachBtn = $('workspace-attach-btn');
const groupPhotoBtn = $('group-photo-btn');
const channelPhotoBtn = $('channel-photo-btn');
const createGroupBtn = $('create-group');
const createChannelBtn = $('create-channel');
const inviteGroupBtn = $('invite-group');
const deleteGroupBtn = $('delete-group');
const leaveGroupCallBtn = $('leave-group-call');
const groupMicBtn = $('group-mic-btn');
const dmHomeBtn = $('dm-home');
const workspaceMe = $('workspace-me');
const groupAudioBox = $('group-audio');
const profileSettings = $('profile-settings');
const profileSettingsForm = $('profile-settings-form');
const profileSettingsOpen = $('profile-settings-open');
const profileSettingsClose = $('profile-settings-close');
const profileSettingsCancel = $('profile-settings-cancel');
const avatarChoices = $('avatar-choices');
const avatarUpload = $('avatar-upload');
const profileBackgroundUpload = $('profile-background-upload');
const appBackgroundUpload = $('app-background-upload');
const appThemeSelect = $('app-theme');
let selectedProfileAvatar = '🙂';
let selectedProfileBackground = '';
let selectedAppBackground = '';
const frameChoices = $('avatar-frame-choices');
const profileBackground = $('profile-background');
const chatBubbleStyle = $('chat-bubble-style');
const myAvatarEl = $('my-avatar');
const profilePreview = $('profile-preview');
const profilePreviewAvatar = $('profile-preview-avatar');
let myProfile = { avatar: '🙂', background: 'midnight', frame: 'none', bubbles: 'dark', appTheme: 'dark', appBackground: '' };

const friendCenterModal = $('friend-center-modal');
const friendCenterOpen = $('friend-center-open');
const friendCenterClose = $('friend-center-close');
const friendCenterForm = $('friend-center-form');
const friendCenterInput = $('friend-center-input');
const friendIncomingList = $('friend-incoming-list');
const friendOutgoingList = $('friend-outgoing-list');
const friendInCount = $('friend-in-count');
let friendRequests = { incoming: [], outgoing: [] };
const adventModal = $('advent-modal');
const adventGrid = $('advent-grid');
const adventStatus = $('advent-status');
const ADVENT_START_LOCAL = '2026-12-27';
const ADVENT_REWARDS = [
  { id:'winter_avatar_santa',type:'avatar',value:'🎅',title:'Санта',icon:'🎅',treeItem:{id:'tree_1',kind:'bauble',emoji:'🎅',color:'#e74b4b'}},
  { id:'winter_bg_snow',type:'background',value:'winter_snow',title:'Снежное сияние',icon:'❄️',treeItem:{id:'tree_2',kind:'bauble',emoji:'🔵',color:'#6ecbff'}},
  { id:'winter_frame_ice',type:'frame',value:'winter_ice',title:'Ледяная рамка',icon:'💎',treeItem:{id:'tree_3',kind:'bauble',emoji:'🟡',color:'#ffd166'}},
  { id:'winter_avatar_deer',type:'avatar',value:'🦌',title:'Северный олень',icon:'🦌',treeItem:{id:'tree_4',kind:'bauble',emoji:'🦌',color:'#b87946'}},
  { id:'winter_bg_aurora',type:'background',value:'winter_aurora',title:'Северное сияние',icon:'🌌',treeItem:{id:'tree_5',kind:'bauble',emoji:'🟢',color:'#56d69a'}},
  { id:'winter_frame_snow',type:'frame',value:'winter_snow',title:'Снежная рамка',icon:'❄️',treeItem:{id:'tree_6',kind:'bauble',emoji:'🟣',color:'#bd83ff'}},
  { id:'winter_avatar_snowman',type:'avatar',value:'☃️',title:'Снеговик',icon:'☃️',treeItem:{id:'tree_7',kind:'bauble',emoji:'⚪',color:'#e9f4ff'}},
  { id:'winter_bg_night',type:'background',value:'winter_night',title:'Новогодняя ночь',icon:'🌙',treeItem:{id:'tree_8',kind:'bauble',emoji:'🟠',color:'#ff9f43'}},
  { id:'winter_frame_crystal',type:'frame',value:'winter_crystal',title:'Кристальная рамка',icon:'🔷',treeItem:{id:'tree_9',kind:'garland',emoji:'〰️',color:'#ffd166'}},
  { id:'winter_avatar_tree',type:'avatar',value:'🎄',title:'Ёлочка',icon:'🎄',treeItem:{id:'tree_10',kind:'bauble',emoji:'🔴',color:'#ef5555'}},
  { id:'winter_bg_gold',type:'background',value:'winter_gold',title:'Золотой праздник',icon:'✨',treeItem:{id:'tree_11',kind:'garland',emoji:'〰️',color:'#7be0bb'}},
  { id:'winter_frame_candy',type:'frame',value:'winter_candy',title:'Карамельная рамка',icon:'🍬',treeItem:{id:'tree_12',kind:'bauble',emoji:'🔵',color:'#68bfff'}},
  { id:'winter_avatar_penguin',type:'avatar',value:'🐧',title:'Пингвин',icon:'🐧',treeItem:{id:'tree_13',kind:'bauble',emoji:'🟡',color:'#ffdb69'}},
  { id:'winter_bg_frost',type:'background',value:'winter_frost',title:'Морозный узор',icon:'🧊',treeItem:{id:'tree_14',kind:'garland',emoji:'〰️',color:'#e9f4ff'}},
  { id:'winter_frame_crown',type:'frame',value:'winter_crown',title:'Корона Нового года',icon:'👑',treeItem:{id:'tree_15',kind:'bauble',emoji:'💜',color:'#bd83ff'}}
];
function adventDateKey() {
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
function adventCurrentDay() {
  const today=adventDateKey();
  const start=new Date(ADVENT_START_LOCAL+'T12:00:00Z');
  const current=new Date(today+'T12:00:00Z');
  return today<ADVENT_START_LOCAL||today>'2027-01-10' ? 0 : Math.floor((current-start)/86400000)+1;
}
function renderAdventCalendar() {
  if(!adventGrid)return;
  const today=adventCurrentDay();
  const claims=new Set(myProfile.adventClaims||[]);
  const unlocked=new Set(myProfile.adventUnlocked||[]);
  adventGrid.replaceChildren();
  ADVENT_REWARDS.forEach((reward,index)=>{
    const day=index+1,date=new Date(Date.UTC(2026,11,27+index));
    const key=date.toISOString().slice(0,10);
    const claimed=claims.has(key)||unlocked.has(reward.id);
    const isToday=day===today;
    const future=today>0&&day>today;
    const expired=today>0&&day<today&&!claimed;
    const button=document.createElement('button');
    button.type='button';
    button.className='advent-day'+(isToday?' today':'')+(claimed?' claimed':'');
    const rewardType=reward.type==='avatar'?'Эксклюзивный аватар':reward.type==='background'?'Эксклюзивный фон профиля':'Эксклюзивная рамка профиля';
    button.dataset.tooltip=rewardType+': '+reward.title+' + украшение ёлки';
    button.title=rewardType+': '+reward.title;
    button.disabled=!isToday||claimed;
    const lock=document.createElement('span');lock.className='advent-lock';lock.textContent=claimed?'✓':future?'🔒':expired?'·':'✦';
    const dateLabel=document.createElement('span');dateLabel.className='advent-date';dateLabel.textContent=date.toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
    const gift=document.createElement('span');gift.className='advent-gift';gift.textContent=claimed?'🎁':future?'❄️':expired?'—':reward.icon;
    const label=document.createElement('span');label.className='advent-label';label.textContent=claimed?'Получено':future?'Скоро':expired?'День прошёл':isToday?'Открыть подарок':'Подарок';
    button.append(lock,dateLabel,gift,label);
    if(isToday&&!claimed)button.addEventListener('click',()=>{adventStatus.textContent='Открываем подарок…';button.disabled=true;socket.emit('advent-claim',day);});
    adventGrid.append(button);
  });
  if(!today)adventStatus.textContent=adventDateKey()<'2026-12-27'?'Календарь откроется 27 декабря.':'Новогоднее событие завершено.';
  else if(claims.has(adventDateKey()))adventStatus.textContent='Подарок за сегодня уже получен. Загляни завтра!';
  else adventStatus.textContent='Сегодня доступен подарок №'+today+'. Остальные ячейки откроются по дням.';
}
function openAdventCalendar(){if(!me)return toast('Сначала войди в аккаунт.');renderAdventCalendar();adventModal.hidden=false;}
function closeAdventCalendar(){if(adventModal)adventModal.hidden=true;}
const treeModal=$('tree-modal'),treeCanvas=$('tree-canvas'),treeInventory=$('tree-inventory'),treeGarlands=$('tree-garlands'),treeOrnaments=$('tree-ornaments');
let selectedTreeItem=null,garlandStart=null,dragTreeItem=null;
function ownedTreeItems(){const unlocked=new Set(myProfile.adventUnlocked||[]);return ADVENT_REWARDS.filter(r=>unlocked.has(r.id)&&r.treeItem).map(r=>r.treeItem);}
function treePoint(e){const p=treeCanvas.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(treeCanvas.getScreenCTM().inverse());}
function pointOnTree(p){
 const poly=[[200,25],[65,230],[135,230],[42,355],[155,355],[105,438],[295,438],[245,355],[358,355],[265,230],[335,230]];
 let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(((a[1]>p.y)!==(b[1]>p.y))&&(p.x<(b[0]-a[0])*(p.y-a[1])/(b[1]-a[1])+a[0]))inside=!inside;}return inside;
}
function treePlaced(){return myProfile.treeDecorations||[];}
function renderTree(){
 if(!treeCanvas)return;
 const ns='http://www.w3.org/2000/svg',items=ownedTreeItems(),placed=treePlaced(),used=new Set(placed.map(x=>x.id));
 treeInventory.replaceChildren();
 const svgEl=(tag,attrs,parent)=>{const el=document.createElementNS(ns,tag);Object.entries(attrs||{}).forEach(([k,v])=>el.setAttribute(k,String(v)));parent.append(el);return el;};
 items.forEach(item=>{
   const b=document.createElement('button');b.type='button';b.className='tree-item-choice'+(selectedTreeItem?.id===item.id?' selected':'')+(used.has(item.id)?' used':'');b.disabled=used.has(item.id);
   const preview=document.createElement('span');preview.className=item.kind==='garland'?'tree-inventory-garland':'tree-inventory-orb';preview.style.setProperty('--ornament-color',item.color);b.append(preview);
   const label=document.createElement('small');label.textContent=item.kind==='garland'?'Гирлянда':'Стеклянный шар';b.append(label);
   b.addEventListener('click',()=>{selectedTreeItem=item;garlandStart=null;renderTree();});treeInventory.append(b);
 });
 treeGarlands.replaceChildren();treeOrnaments.replaceChildren();
 placed.forEach((item,index)=>{
   const meta=items.find(x=>x.id===item.id);if(!meta)return;
   if(meta.kind==='garland'){
     const mx=(item.x+item.x2)/2,my=(item.y+item.y2)/2+Math.min(46,Math.abs(item.x2-item.x)*.2+20);
     const d='M '+item.x+' '+item.y+' Q '+mx+' '+my+' '+item.x2+' '+item.y2;
     svgEl('path',{d,stroke:'#24382b','stroke-width':9,'stroke-linecap':'round',fill:'none'},treeGarlands);
     svgEl('path',{d,stroke:'#d4ad55','stroke-width':2,'stroke-linecap':'round',fill:'none'},treeGarlands);
     const count=Math.max(5,Math.min(13,Math.round(Math.hypot(item.x2-item.x,item.y2-item.y)/23)));
     for(let i=0;i<=count;i++){const t=i/count,x=(1-t)*(1-t)*item.x+2*(1-t)*t*mx+t*t*item.x2,y=(1-t)*(1-t)*item.y+2*(1-t)*t*my+t*t*item.y2;
       const bulb=svgEl('circle',{cx:x,cy:y,r:3.8,fill:['#ffe58a','#f7a7b6','#9ee5ff','#b8f2b1'][i%4],stroke:'#fff8d5','stroke-width':.8,filter:'url(#treeGlow)'},treeGarlands);
     }
   }else{
     const g=svgEl('g',{transform:'translate('+item.x+' '+item.y+')',class:'tree-bauble', 'data-tree-id':item.id},treeOrnaments);g.style.cursor='grab';
     svgEl('path',{d:'M -3 -12 Q -4 -19 0 -19 Q 4 -19 3 -12',fill:'none',stroke:'#e8d6a5','stroke-width':2},g);
     svgEl('rect',{x:-5,y:-13,width:10,height:5,rx:1.5,fill:'#d8bd7b',stroke:'#fff0c1','stroke-width':.8},g);
     const gradId='baubleGrad'+index;
     const defs=treeCanvas.querySelector('defs');
     const grad=svgEl('radialGradient',{id:gradId,cx:'28%',cy:'22%',r:'78%'},defs);
     svgEl('stop',{offset:'0%','stop-color':'#ffffff'},grad);
     svgEl('stop',{offset:'18%','stop-color':meta.color},grad);
     svgEl('stop',{offset:'72%','stop-color':meta.color},grad);
     svgEl('stop',{offset:'100%','stop-color':'#17202a'},grad);
     svgEl('circle',{cx:0,cy:0,r:10.5,fill:'url(#'+gradId+')',stroke:'#f7e7c2','stroke-width':.9,filter:'url(#treeGlow)'},g);
     svgEl('ellipse',{cx:-3.3,cy:-4.3,rx:2.4,ry:4.2,fill:'#fff',opacity:.68,transform:'rotate(-28 -3.3 -4.3)'},g);
     svgEl('circle',{cx:3.8,cy:4.1,r:1.5,fill:'#fff',opacity:.38},g);
   }
 });
 $('tree-progress-text').textContent='Украшения: '+placed.length+' из 15';
 $('tree-status').textContent=placed.length===15?'Ёлка полностью украшена! 🎉':selectedTreeItem?(selectedTreeItem.kind==='garland'?(garlandStart?'Отметь вторую точку':'Отметь первую точку гирлянды'):'Нажми на место ёлки'):'Выбери украшение справа';
 $('tree-clear-selection').disabled=!selectedTreeItem;
}
function saveTreeDecorations(){myProfile.treeDecorations=treePlaced().slice(0,15);profileCache.set(me,myProfile);applyProfileAppearance();renderTree();socket.emit('profile-update',myProfile);}
function openTree(){if(!me)return toast('Сначала войди в аккаунт.');selectedTreeItem=null;garlandStart=null;renderTree();treeModal.hidden=false;}
function closeTree(){treeModal.hidden=true;selectedTreeItem=null;garlandStart=null;}
treeCanvas?.addEventListener('click',e=>{if(!selectedTreeItem||dragTreeItem)return;const p=treePoint(e);if(!pointOnTree(p)){toast('Украшения можно размещать только на ёлке.');return;}if(selectedTreeItem.kind==='garland'){if(!garlandStart){garlandStart=p;$('tree-status').textContent='Теперь нажми на вторую точку.';return;}myProfile.treeDecorations=[...treePlaced(),{id:selectedTreeItem.id,x:garlandStart.x,y:garlandStart.y,x2:p.x,y2:p.y}];}else myProfile.treeDecorations=[...treePlaced(),{id:selectedTreeItem.id,x:p.x,y:p.y}];selectedTreeItem=null;garlandStart=null;saveTreeDecorations();});
treeCanvas?.addEventListener('pointerdown',e=>{const t=e.target.closest('[data-tree-id]');if(!t)return;const item=treePlaced().find(x=>x.id===t.dataset.treeId);if(!item||item.x2!=null)return;dragTreeItem=item.id;treeCanvas.setPointerCapture(e.pointerId);e.preventDefault();});
treeCanvas?.addEventListener('pointermove',e=>{if(!dragTreeItem)return;const p=treePoint(e);if(!pointOnTree(p))return;myProfile.treeDecorations=treePlaced().map(x=>x.id===dragTreeItem?{...x,x:p.x,y:p.y}:x);renderTree();});
treeCanvas?.addEventListener('pointerup',()=>{if(dragTreeItem){dragTreeItem=null;saveTreeDecorations();}});
$('tree-open')?.addEventListener('click',openTree);$('tree-close')?.addEventListener('click',closeTree);$('tree-clear-selection')?.addEventListener('click',()=>{selectedTreeItem=null;garlandStart=null;renderTree();});treeModal?.addEventListener('click',e=>{if(e.target===treeModal)closeTree();});
function refreshAdventCosmetics(){
  const unlocked=new Set(myProfile.adventUnlocked||[]);
  avatarChoices.querySelectorAll('[data-advent-item]').forEach(node=>node.remove());
  frameChoices.querySelectorAll('[data-advent-item]').forEach(node=>node.remove());
  profileBackground.querySelectorAll('option[data-advent-item]').forEach(node=>node.remove());
  ADVENT_REWARDS.filter(reward=>unlocked.has(reward.id)).forEach(reward=>{
    if(reward.type==='avatar'){
      const b=document.createElement('button');b.type='button';b.dataset.avatar=reward.value;b.dataset.adventItem=reward.id;b.title='Эксклюзив: '+reward.title;b.textContent=reward.icon;avatarChoices.append(b);
    }else if(reward.type==='frame'){
      const b=document.createElement('button');b.type='button';b.dataset.frame=reward.value;b.dataset.adventItem=reward.id;b.title='Эксклюзив: '+reward.title;b.textContent=reward.title;frameChoices.append(b);
    }else{
      const o=document.createElement('option');o.value=reward.value;o.dataset.adventItem=reward.id;o.textContent='❄ '+reward.title;profileBackground.append(o);
    }
  });
}
function createSnowfall(){
  const layer=$('snowfall');if(!layer||layer.childElementCount)return;
  const count=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:38;
  for(let i=0;i<count;i++){
    const flake=document.createElement('span');flake.className='snowflake';flake.textContent=['❄','✧','·'][i%3];
    flake.style.left=(Math.random()*100)+'%';
    flake.style.setProperty('--snow-size',(5+Math.random()*9)+'px');
    flake.style.setProperty('--snow-opacity',(0.22+Math.random()*0.43).toFixed(2));
    flake.style.setProperty('--snow-duration',(10+Math.random()*16)+'s');
    flake.style.setProperty('--snow-delay',(-Math.random()*25)+'s');
    flake.style.setProperty('--snow-drift',(35+Math.random()*110)+'px');
    layer.append(flake);
  }
}
createSnowfall();

const profileCache = new Map();

const friendProfileModal = $('friend-profile-modal');
const friendProfileCover = $('friend-profile-cover');
const friendProfileAvatar = $('friend-profile-avatar');
const friendProfileName = $('friend-profile-name');
const friendProfileStatus = $('friend-profile-status');
const friendProfileFriends = $('friend-profile-friends');
let openedFriendProfile = '';
function showFriendProfile(nickname) {
  if (!nickname) return;
  openedFriendProfile = nickname;
  const cached = profileCache.get(nickname) || { avatar:'🙂', background:'midnight', frame:'none' };
  friendProfileName.textContent = nickname;
  friendProfileStatus.textContent = 'Профиль пользователя';
  setProfileBackground(friendProfileCover, cached.background || 'midnight');
  setAvatarElement(friendProfileAvatar, cached.avatar, cached.frame || 'none');
  friendProfileFriends.innerHTML = '<p class="hint">Загружаем друзей…</p>';
  friendProfileModal.hidden = false;
  socket.emit('get-friend-profile', nickname);
}
$('friend-profile-close')?.addEventListener('click', () => { friendProfileModal.hidden = true; });
friendProfileModal?.addEventListener('click', e => { if (e.target === friendProfileModal) friendProfileModal.hidden = true; });
socket.on('friend-profile-data', data => {
  if (!data || data.nickname !== openedFriendProfile) return;
  if (data.profile) {
    profileCache.set(data.nickname, data.profile);
    setProfileBackground(friendProfileCover, data.profile.background || 'midnight');
    setAvatarElement(friendProfileAvatar, data.profile.avatar, data.profile.frame || 'none');
  }
  friendProfileFriends.replaceChildren();
  const list = Array.isArray(data.friends) ? data.friends : [];
  if (!list.length) { const empty=document.createElement('p'); empty.className='hint'; empty.textContent='Пока нет друзей.'; friendProfileFriends.append(empty); return; }
  for (const f of list) {
    const row=document.createElement('div'); row.className='friend-profile-friend';
    const avatar=document.createElement('span'); avatar.className='avatar-badge'; setAvatarElement(avatar,f.profile?.avatar || '🙂',f.profile?.frame || 'none');
    const name=document.createElement('span'); name.textContent=f.name;
    row.append(avatar,name); friendProfileFriends.append(row);
  }
});


/* Диалоговые окна внутри приложения — работают и в браузере, и в Electron. */
const actionDialog = $('action-dialog');
const actionDialogForm = $('action-dialog-form');
const actionDialogTitle = $('action-dialog-title');
const actionDialogLabel = $('action-dialog-label');
const actionDialogInput = $('action-dialog-input');
const actionDialogDetailsWrap = $('action-dialog-details-wrap');
const actionDialogDetails = $('action-dialog-details');
const actionDialogCancel = $('action-dialog-cancel');
let actionDialogSubmit = null;

function showActionDialog(options = {}) {
  if (!actionDialog || !actionDialogForm) return;
  actionDialogTitle.textContent = options.title || 'Введите данные';
  actionDialogLabel.textContent = options.label || 'Название';
  actionDialogInput.placeholder = options.placeholder || '';
  actionDialogInput.value = '';
  actionDialogInput.maxLength = options.maxLength || 80;
  actionDialogDetailsWrap.hidden = !options.details;
  actionDialogDetails.value = '';
  actionDialog.querySelector('#action-dialog-submit').textContent = options.submitText || 'Готово';
  actionDialogSubmit = typeof options.onSubmit === 'function' ? options.onSubmit : null;
  actionDialog.hidden = false;
  requestAnimationFrame(() => actionDialogInput.focus());
}

function closeActionDialog() {
  if (!actionDialog) return;
  actionDialog.hidden = true;
  actionDialogSubmit = null;
}

actionDialogCancel?.addEventListener('click', closeActionDialog);
actionDialog?.addEventListener('click', (event) => {
  if (event.target === actionDialog) closeActionDialog();
});
actionDialogForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = actionDialogInput.value.trim();
  if (!value) {
    actionDialogInput.focus();
    return;
  }
  const callback = actionDialogSubmit;
  const details = actionDialogDetails.value.trim();
  closeActionDialog();
  callback?.(value, details);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && actionDialog && !actionDialog.hidden) closeActionDialog();
});
let groups = [];
let workspaceMode = 'dm';
let activeGroupId = null;
let activeChannelId = null;
let activeFriend = null;
let workspaceMessagesData = [];
let groupVoice = null;
let groupScreenStream = null;
const groupVoicePeers = new Map();

/* ================= ICE / TURN ================= */

let ICE_SERVERS = [
  {
    urls: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
    ],
  },
];

async function loadIceConfig() {
  try {
    const response = await fetch('/ice-config', {
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const config = await response.json();

    if (!Array.isArray(config.iceServers) || !config.iceServers.length) {
      throw new Error('Список ICE-серверов пустой');
    }

    ICE_SERVERS = config.iceServers;

    const hasTurn = ICE_SERVERS.some((server) => {
      const urls = Array.isArray(server.urls)
        ? server.urls
        : [server.urls];

      return urls.some((url) => String(url).startsWith('turn'));
    });

    console.log(
      hasTurn
        ? 'ICE: STUN и TURN загружены'
        : 'ICE: загружен только STUN'
    );
  } catch (e) {
    console.warn('Не удалось загрузить /ice-config:', e);
    console.warn('Используется резервный STUN');
  }
}

const iceConfigReady = loadIceConfig();

/* ================= соединение с сервером ================= */

const socket = io({
  autoConnect: false,
  transports: ['websocket', 'polling'],
  reconnectionDelayMax: 4000,
  auth: (callback) => {
    const user = window.ScreenCallAuth?.currentUser();
    if (!user) return callback({});
    user.getIdToken().then((token) => callback({ token })).catch(() => callback({}));
  },
});

const cleanNick = (s) =>
  String(s ?? '')
    .trim()
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .slice(0, 20);

let me = '';
let friends = [];
let selectedChat = null;
let chatMessages = [];

let call = {
  active: false,
  peer: null,
  initiator: false,
};

let pendingOutgoing = null;
let pendingIncoming = null;

let pc = null;
let videoSender = null;
let micSender = null;
let sysSender = null;

let polite = true;
let makingOffer = false;
let ignoreOffer = false;
let isSettingRemoteAnswerPending = false;

let pendingCandidates = [];
let pendingSignals = [];

const remoteStream = new MediaStream();

let screenStream = null;
let micStream = null;
let micOutputStream = null;
let micAudioContext = null;

let micOn = false;
let sharing = false;
let wakeLock = null;

/* ================= сообщения ================= */

function toast(text) {
  const el = document.createElement('div');

  el.className = 'toast';
  el.textContent = text;

  document.body.append(el);

  requestAnimationFrame(() => el.classList.add('show'));

  setTimeout(() => {
    el.classList.remove('show');

    setTimeout(() => el.remove(), 250);
  }, 2600);
}

function setStatus(text, kind = '') {
  statusEl.textContent = text;
  statusEl.dataset.kind = kind;
}

function showNotification(title, body, tag = 'screen-call') {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(title, {
      body,
      tag,
      icon: '/favicon.ico',
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
      if (selectedChat) chatInput.focus();
    };
  } catch (e) {
    console.warn('Не удалось показать уведомление:', e);
  }
}

async function enableNotifications() {
  try {
    if (!window.ScreenCallAuth?.enablePushNotifications) throw new Error('Модуль уведомлений ещё загружается. Обнови приложение.');
    await window.ScreenCallAuth.enablePushNotifications();
    toast('Push-уведомления включены на этом устройстве');
  } catch (error) {
    toast(error.message || 'Не удалось включить уведомления');
  }
}

function formatMessageTime(timestamp) {
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return '';
  }
}

function renderChatMessages() {
  chatMessagesEl.replaceChildren();
  if (!chatMessages.length) {
    const empty = document.createElement('p');
    empty.className = 'chat-empty';
    empty.textContent = 'Сообщений пока нет. Напиши первым!';
    chatMessagesEl.append(empty);
    return;
  }

  for (const message of chatMessages) {
    const item = document.createElement('div');
    item.className = 'chat-message' + (message.from === me ? ' mine' : '');
    const body = document.createElement('span');
    body.textContent = message.text;
    const meta = document.createElement('small');
    meta.className = 'chat-meta';
    meta.textContent = `${message.from} · ${formatMessageTime(message.at)}`;
    item.append(body, meta);
    chatMessagesEl.append(item);
  }
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function openChat(friendName) {
  openWorkspace();
  workspace.classList.add('mobile-chat-open');
  workspaceMode = 'dm'; activeFriend = friendName; selectedChat = friendName;
  if (dmCallBtn) dmCallBtn.hidden = false;
  if(groupPhotoBtn)groupPhotoBtn.hidden=true;if(channelPhotoBtn)channelPhotoBtn.hidden=true;
  activeGroupId = null; activeChannelId = null;
  workspaceTitle.textContent = 'Личные сообщения';
  workspaceChannelTitle.textContent = friendName;
  workspaceSubtitle.textContent = 'Личный чат';
  workspaceChatInput.disabled = false;
  $('workspace-send-btn').disabled = false;
  leaveGroupCallBtn.hidden = true;
  renderWorkspaceNav();
  workspaceMessagesData = []; renderWorkspaceMessages();
  socket.emit('chat-history', friendName);
  workspaceChatInput.focus();
}

function openWorkspace() {
  workspace.hidden = false;
  document.querySelector('.layout').hidden = true;
  workspaceMe.textContent = me || '—';
  socket.emit('groups-list');
  renderWorkspaceNav();
}

function closeWorkspace() {
  if (groupVoice) leaveGroupVoice();
  workspace.hidden = true;
  document.querySelector('.layout').hidden = false;
}

function setAvatarElement(element, avatar, frame = 'none') {
  if (!element) return;
  const extraClass = element.classList.contains('message-avatar') ? 'message-avatar ' : '';
  element.className = `avatar-badge ${extraClass}frame-${frame}`;
  if (typeof avatar === 'string' && avatar.startsWith('data:image/')) {
    element.textContent = '';
    element.style.backgroundImage = `url("${avatar}")`;
    element.style.backgroundSize = 'cover';
    element.style.backgroundPosition = 'center';
  } else {
    element.style.backgroundImage = '';
    element.textContent = avatar || '🙂';
  }
}

function setProfileBackground(element, background) {
  if (!element) return;
  for (const cls of [...element.classList]) if (cls.startsWith('profile-bg-')) element.classList.remove(cls);
  if (typeof background === 'string' && background.startsWith('data:image/')) {
    element.classList.add('profile-bg-custom');
    element.style.backgroundImage = `linear-gradient(90deg,rgba(8,12,20,.48),rgba(8,12,20,.18)),url("${background}")`;
    element.style.backgroundSize = 'cover';
    element.style.backgroundPosition = 'center';
  } else {
    element.style.backgroundImage = '';
    element.classList.add('profile-bg-' + (background || 'midnight'));
  }
}

function applyProfileAppearance() {
  const palette=(myProfile.treeDecorations||[]).map(d=>ADVENT_REWARDS.find(r=>r.treeItem?.id===d.id)?.treeItem).filter(Boolean);
  const counts=new Map();palette.forEach(x=>counts.set(x.color,(counts.get(x.color)||0)+1));
  const accent=[...counts.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]||'#6b9cff';
  document.body.style.setProperty('--tree-accent',accent);document.body.style.setProperty('--tree-accent-soft',accent+'55');document.body.dataset.treeTheme=palette.length?'on':'off';
  document.body.dataset.bubbles = myProfile.bubbles || 'dark';
  document.body.dataset.theme = myProfile.appTheme === 'light' ? 'light' : 'dark';
  if (myProfile.appBackground && myProfile.appBackground.startsWith('data:image/')) {
    document.body.style.backgroundImage = `linear-gradient(rgba(8,12,20,.72),rgba(8,12,20,.72)),url("${myProfile.appBackground}")`;
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.style.backgroundAttachment = 'fixed';
  } else {
    document.body.style.backgroundImage = '';
  }
  const profileMini = document.querySelector('.profile-mini');
  setProfileBackground(profileMini, myProfile.background || 'midnight');
  setAvatarElement(myAvatarEl, myProfile.avatar, myProfile.frame);
  setAvatarElement(profilePreviewAvatar, myProfile.avatar, myProfile.frame);
  setProfileBackground(profilePreview, myProfile.background || 'midnight');
}

async function imageFileToDataUrl(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Выбери файл изображения.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Картинка слишком большая. Максимум 15 МБ.');
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Не удалось открыть это изображение.'));
    });
    const canvas = document.createElement('canvas');
    let scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    for (let attempt = 0; attempt < 8; attempt++) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL('image/jpeg', Math.max(.45, .82 - attempt * .05));
      if (result.length <= 205000) return result;
      scale *= .82;
    }
    throw new Error('Не удалось уменьшить изображение. Попробуй другую картинку.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function openProfileSettings() {
  if (!profileSettings) return;
  refreshAdventCosmetics();
  const customProfileBg = typeof myProfile.background === 'string' && myProfile.background.startsWith('data:image/');
  profileBackground.value = customProfileBg ? 'custom' : (myProfile.background || 'midnight');
  selectedProfileBackground = customProfileBg ? myProfile.background : '';
  selectedAppBackground = myProfile.appBackground || '';
  appThemeSelect.value = myProfile.appTheme === 'light' ? 'light' : 'dark';
  chatBubbleStyle.value = myProfile.bubbles || 'dark';
  selectedProfileAvatar = myProfile.avatar || '🙂';
  if (avatarUpload) avatarUpload.value = '';
  if (profileBackgroundUpload) profileBackgroundUpload.value = '';
  if (appBackgroundUpload) appBackgroundUpload.value = '';
  avatarChoices.querySelectorAll('[data-avatar]').forEach(button => button.classList.toggle('selected', button.dataset.avatar === myProfile.avatar));
  frameChoices.querySelectorAll('[data-frame]').forEach(button => button.classList.toggle('selected', button.dataset.frame === myProfile.frame));
  applyProfileAppearance();
  profileSettings.hidden = false;
}

function closeProfileSettings() { if (profileSettings) profileSettings.hidden = true; }

async function getAttachmentUrl(key, download = false) {
  const user = window.ScreenCallAuth?.currentUser();
  if (!user) throw new Error('Нужно войти в аккаунт.');
  const token = await user.getIdToken();
  const params = new URLSearchParams({ key });
  if (download) params.set('download', '1');
  const response = await fetch('/api/files/url?' + params.toString(), { headers: { Authorization: 'Bearer ' + token } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Не удалось открыть файл.');
  return data.url;
}
function formatFileSize(bytes) {
  const size = Number(bytes) || 0;
  if (size >= 1024 ** 3) return (size / 1024 ** 3).toFixed(2) + ' ГБ';
  if (size >= 1024 ** 2) return (size / 1024 ** 2).toFixed(1) + ' МБ';
  if (size >= 1024) return Math.round(size / 1024) + ' КБ';
  return size + ' Б';
}
function downloadAttachment(key, name) {
  return getAttachmentUrl(key, true).then(url => {
    const link = document.createElement('a');
    link.href = url; link.download = name || 'file'; link.rel = 'noopener'; link.style.display = 'none';
    document.body.append(link); link.click(); link.remove();
  });
}
function openAttachmentImage(src, name, key) {
  let viewer = document.getElementById('attachment-viewer');
  if (!viewer) {
    viewer = document.createElement('div');
    viewer.id = 'attachment-viewer'; viewer.className = 'attachment-viewer';
    viewer.innerHTML = '<div class="attachment-viewer-card" role="dialog" aria-modal="true" aria-label="Просмотр изображения"><button type="button" class="attachment-viewer-close" aria-label="Закрыть">×</button><img class="attachment-viewer-image" alt=""><div class="attachment-viewer-actions"><span class="attachment-viewer-name"></span><button type="button" class="primary attachment-viewer-download">⬇ Скачать</button></div></div>';
    viewer.addEventListener('click', event => { if (event.target === viewer || event.target.closest('.attachment-viewer-close')) viewer.hidden = true; });
    viewer.querySelector('.attachment-viewer-download').addEventListener('click', async () => {
      const button = viewer.querySelector('.attachment-viewer-download'); button.disabled = true;
      try { await downloadAttachment(viewer.dataset.key, viewer.dataset.name); }
      catch (error) { toast(error.message || 'Не удалось скачать изображение.'); }
      finally { button.disabled = false; }
    });
    document.body.append(viewer);
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !viewer.hidden) viewer.hidden = true; });
  }
  viewer.dataset.key = key; viewer.dataset.name = name || 'image';
  viewer.querySelector('.attachment-viewer-image').src = src;
  viewer.querySelector('.attachment-viewer-image').alt = name || 'Изображение';
  viewer.querySelector('.attachment-viewer-name').textContent = name || 'Изображение';
  viewer.hidden = false;
}
function renderAttachment(item, attachment) {
  const wrap = document.createElement('div'); wrap.className = 'message-attachment';
  const imageType = /^image\/(png|jpeg|gif|webp|avif)$/i.test(String(attachment.type || ''));
  if (imageType) {
    const image = document.createElement('img'); image.className = 'message-attachment-image'; image.alt = attachment.name || 'Изображение'; image.loading = 'lazy';
    image.addEventListener('click', () => { if (image.src) openAttachmentImage(image.src, attachment.name, attachment.key); });
    wrap.append(image);
    getAttachmentUrl(attachment.key).then(url => { image.src = url; }).catch(() => { image.alt = 'Не удалось загрузить изображение'; });
  }
  const link = document.createElement('button'); link.type = 'button'; link.className = 'message-attachment-link'; link.textContent = '⬇ ' + (attachment.name || 'Файл') + ' · ' + formatFileSize(attachment.size);
  link.addEventListener('click', async () => {
    link.disabled = true;
    try { await downloadAttachment(attachment.key, attachment.name); }
    catch (error) { toast(error.message || 'Не удалось скачать файл.'); }
    finally { link.disabled = false; }
  });
  wrap.append(link); item.append(wrap);
}

function renderWorkspaceMessages() {
  workspaceMessages.replaceChildren();
  if (!workspaceMessagesData.length) {
    const empty = document.createElement('div');
    empty.className = 'workspace-welcome';
    empty.textContent = 'Пока нет сообщений. Напиши первым!';
    workspaceMessages.append(empty);
    return;
  }
  for (const message of workspaceMessagesData) {
    const profile = message.from === me ? myProfile : (profileCache.get(message.from) || { avatar: '🙂', frame: 'none' });
    const row = document.createElement('div'); row.className = 'message-row' + (message.from === me ? ' mine' : '');
    const avatar = document.createElement('button'); avatar.type='button'; avatar.className = 'message-avatar message-profile-trigger'; setAvatarElement(avatar, profile.avatar, profile.frame || 'none'); avatar.title='Открыть профиль '+message.from; avatar.addEventListener('click',()=>showFriendProfile(message.from));
    const item = document.createElement('div'); item.className = 'workspace-message';
    const sender = document.createElement('button'); sender.type='button'; sender.className='message-sender-strip'; setProfileBackground(sender,profile.background || 'midnight');
    const senderName=document.createElement('strong'); senderName.textContent=message.from; const time=document.createElement('small'); time.textContent=formatMessageTime(message.at); sender.append(senderName,time); sender.addEventListener('click',()=>showFriendProfile(message.from)); item.append(sender);
    const body = document.createElement('span'); body.textContent = message.text || '';
    if (message.text) item.append(body);
    if (message.attachment) renderAttachment(item, message.attachment);
    row.append(avatar, item); workspaceMessages.append(row);
  }
  workspaceMessages.scrollTop = workspaceMessages.scrollHeight;
}

function renderWorkspaceNav() {
  if (!workspace || workspace.hidden) return;
  serverListEl.replaceChildren(); channelListEl.replaceChildren();
  const friendHeader = document.createElement('div'); friendHeader.className='channel-section'; friendHeader.textContent='ДРУЗЬЯ'; channelListEl.append(friendHeader);
  for (const friend of friends) {
    const b=document.createElement('button'); b.className='channel-item'+(workspaceMode==='dm'&&activeFriend===friend.name?' active':'');
    const icon=document.createElement('span'); icon.className='channel-symbol'; setAvatarElement(icon,friend.profile?.avatar || '🙂',friend.profile?.frame || 'none'); icon.classList.add('friend-nav-avatar');
    const label=document.createElement('span'); label.className='friend-nav-name'; label.textContent=friend.name+(friend.online?' · онлайн':'');
    const bg=document.createElement('span'); bg.className='friend-nav-background'; setProfileBackground(bg,friend.profile?.background || 'midnight');
    b.append(icon,bg,label); b.onclick=()=>openChat(friend.name); b.title='Открыть чат с '+friend.name+' · нажми на аватар для профиля';
    icon.addEventListener('click',e=>{e.stopPropagation();showFriendProfile(friend.name);});
    channelListEl.append(b);
  }
  const groupHeader=document.createElement('div'); groupHeader.className='channel-section'; groupHeader.textContent='ГРУППЫ'; channelListEl.append(groupHeader);
  for (const group of groups) {
    const b=document.createElement('button'); b.className='rail-button'+(activeGroupId===group.id?' active':'');
    b.textContent=group.name.slice(0,2).toUpperCase(); b.title=group.name;
    if(group.avatar){const im=document.createElement('img');im.className='group-rail-photo';im.alt='';getAttachmentUrl(group.avatar).then(url=>{im.src=url;b.textContent='';}).catch(()=>{});b.append(im);}
    b.onclick=()=>openGroup(group.id); serverListEl.append(b);
  }
  const group=groups.find(g=>g.id===activeGroupId);
  if(group){
    workspaceTitle.textContent=group.name;
    const th=document.createElement('div');th.className='channel-section';th.textContent='ТЕКСТОВЫЕ КАНАЛЫ';channelListEl.append(th);
    for(const ch of group.channels.filter(x=>x.type==='text')){
      const row=document.createElement('div');row.className='channel-row';
      const b=document.createElement('button');b.className='channel-item'+(activeChannelId===ch.id?' active':'');
      const icon=document.createElement('span');icon.className='channel-symbol';icon.textContent='#';
      if(ch.avatar){icon.textContent='';const im=document.createElement('img');im.className='channel-photo';getAttachmentUrl(ch.avatar).then(url=>im.src=url).catch(()=>{});icon.append(im);}
      const label=document.createElement('span');label.textContent=ch.name;b.append(icon,label);
      b.onclick=()=>openGroupChannel(group.id,ch.id);row.append(b);
      if(group.owner===me){const del=document.createElement('button');del.type='button';del.className='channel-delete-btn';del.textContent='×';del.title='Удалить текстовый канал';del.setAttribute('aria-label','Удалить текстовый канал '+ch.name);del.onclick=()=>{if(confirm('Удалить текстовый канал «'+ch.name+'» вместе с его сообщениями?'))socket.emit('group-channel-delete',{groupId:group.id,channelId:ch.id});};row.append(del);}
      channelListEl.append(row);
    }
    const vh=document.createElement('div');vh.className='channel-section';vh.textContent='ГОЛОСОВЫЕ КАНАЛЫ';channelListEl.append(vh);
    for(const ch of group.channels.filter(x=>x.type==='voice')){
      const row=document.createElement('div');row.className='channel-row';
      const b=document.createElement('button');b.className='channel-item'+(groupVoice?.channelId===ch.id?' active':'');
      const icon=document.createElement('span');icon.className='channel-symbol';icon.textContent='♫';
      const label=document.createElement('span');label.textContent=ch.name;b.append(icon,label);
      b.onclick=()=>joinGroupVoice(group.id,ch.id);row.append(b);
      if(group.owner===me){const del=document.createElement('button');del.type='button';del.className='channel-delete-btn';del.textContent='×';del.title='Удалить голосовой канал';del.setAttribute('aria-label','Удалить голосовой канал '+ch.name);del.onclick=()=>{if(confirm('Удалить голосовой канал «'+ch.name+'»? Все участники будут отключены.'))socket.emit('group-channel-delete',{groupId:group.id,channelId:ch.id});};row.append(del);}
      channelListEl.append(row);
    }
  }
  if(groupPhotoBtn)groupPhotoBtn.hidden=!(group&&group.owner===me);
  if(channelPhotoBtn)channelPhotoBtn.hidden=!(group&&group.owner===me&&group.channels.some(ch=>ch.id===activeChannelId&&ch.type==='text'));
  createChannelBtn.hidden=!(group&&group.owner===me);
  if (createVoiceChannelBtn) createVoiceChannelBtn.hidden=!(group&&group.owner===me);
  inviteGroupBtn.hidden=!(group&&group.owner===me);
  if(deleteGroupBtn)deleteGroupBtn.hidden=!(group&&group.owner===me);
  leaveGroupCallBtn.hidden=!groupVoice;
  groupMicBtn.hidden=!groupVoice;
}

function openGroup(groupId) {
  const group=groups.find(g=>g.id===groupId);if(!group)return;
  if(groupVoice&&groupVoice.groupId!==groupId)leaveGroupVoice();
  workspaceMode='group';activeGroupId=groupId;activeFriend=null;
  if (dmCallBtn) dmCallBtn.hidden = true;
  if(groupPhotoBtn)groupPhotoBtn.hidden=group.owner!==me;
  const first=group.channels.find(c=>c.type==='text');
  renderWorkspaceNav();
  if(first)openGroupChannel(groupId,first.id);
}

function openGroupChannel(groupId,channelId) {
  workspace.classList.add('mobile-chat-open');
  const group=groups.find(g=>g.id===groupId),channel=group?.channels.find(c=>c.id===channelId&&c.type==='text');
  if(!channel)return;
  workspaceMode='group';activeGroupId=groupId;activeChannelId=channelId;activeFriend=null;
  if (dmCallBtn) dmCallBtn.hidden = true;
  if(groupPhotoBtn)groupPhotoBtn.hidden=group.owner!==me;
  if(channelPhotoBtn)channelPhotoBtn.hidden=group.owner!==me;
  workspaceMessages.hidden=false;workspaceChatForm.hidden=false;
  workspaceChannelTitle.textContent='# '+channel.name;workspaceSubtitle.textContent=group.name+' · '+group.members.length+' участн.';
  workspaceChatInput.disabled=false;$('workspace-send-btn').disabled=false;
  leaveGroupCallBtn.hidden=true;renderWorkspaceNav();
  workspaceMessagesData=[];renderWorkspaceMessages();
  socket.emit('group-chat-history',{groupId,channelId});
}

function groupVoiceClosePeer(id) {
  const entry=groupVoicePeers.get(id);if(!entry)return;
  entry.pc.close();groupVoicePeers.delete(id);document.getElementById('group-audio-'+id)?.remove();document.getElementById('group-screen-tile-'+id)?.remove();
  if(groupCallCount&&groupVoice)groupCallCount.textContent=`${groupVoicePeers.size+1} участн.`;
  if(groupScreenGrid&&!groupScreenGrid.querySelector('video')){const empty=document.createElement('div');empty.className='group-screen-empty';empty.textContent='Демонстрация экрана появится здесь';groupScreenGrid.append(empty);}
}
function createGroupVoicePeer(id,nickname,offer) {
  if(groupVoicePeers.has(id))return groupVoicePeers.get(id);
  const peer=new RTCPeerConnection({iceServers:ICE_SERVERS});
  const pending=[];
  const stream=micOutputStream||micStream,track=stream?.getAudioTracks()[0];
  if(track)peer.addTrack(track,stream);
  peer.onicecandidate=({candidate})=>{if(candidate&&groupVoice)socket.emit('group-voice-signal',{to:id,data:{candidate}});};
  peer.ontrack=({track})=>{
    if(track.kind==='video'){
      let tile=document.getElementById('group-screen-tile-'+id);
      if(!tile){tile=document.createElement('div');tile.id='group-screen-tile-'+id;tile.className='group-screen-tile';const video=document.createElement('video');video.autoplay=true;video.playsInline=true;const label=document.createElement('small');label.textContent=nickname+' · экран';tile.append(video,label);groupScreenGrid.querySelector('.group-screen-empty')?.remove();groupScreenGrid.append(tile);}
      const video=tile.querySelector('video');video.srcObject=new MediaStream([track]);video.play().catch(()=>{});
    }else{
      let audio=document.getElementById('group-audio-'+id);
      if(!audio){audio=document.createElement('audio');audio.id='group-audio-'+id;audio.autoplay=true;groupAudioBox.append(audio);}
      audio.srcObject=new MediaStream([track]);audio.play().catch(()=>{});
    }
  };
  const entry={pc:peer,pending,nickname,screenSender:null};groupVoicePeers.set(id,entry);
  if(groupScreenStream?.getVideoTracks()[0])entry.screenSender=peer.addTrack(groupScreenStream.getVideoTracks()[0],groupScreenStream);
  if(offer)peer.createOffer().then(o=>peer.setLocalDescription(o)).then(()=>socket.emit('group-voice-signal',{to:id,data:{description:peer.localDescription}})).catch(e=>console.warn('Group voice offer',e));
  return entry;
}
async function handleGroupVoiceSignal(from,data) {
  let entry=groupVoicePeers.get(from);if(!entry)entry=createGroupVoicePeer(from,'Участник',false);
  try{
    if(data.description){
      await entry.pc.setRemoteDescription(data.description);
      for(const c of entry.pending.splice(0))await entry.pc.addIceCandidate(c);
      if(data.description.type==='offer'){
        const answer=await entry.pc.createAnswer();await entry.pc.setLocalDescription(answer);
        socket.emit('group-voice-signal',{to:from,data:{description:entry.pc.localDescription}});
      }
    }else if(data.candidate){
      if(entry.pc.remoteDescription)await entry.pc.addIceCandidate(data.candidate);else entry.pending.push(data.candidate);
    }
  }catch(e){console.warn('Group voice signal',e);}
}
async function joinGroupVoice(groupId,channelId) {
  try{
    await iceConfigReady;
    if(call.active||pendingOutgoing){toast('Сначала заверши личный звонок');return;}
    if(groupVoice)leaveGroupVoice();
    await ensureMic();micOn=true;
    groupVoice={groupId,channelId};
    socket.emit('group-voice-join',{groupId,channelId});
    if(groupScreenGrid){groupScreenGrid.replaceChildren();const empty=document.createElement('div');empty.className='group-screen-empty';empty.textContent='Демонстрация экрана появится здесь';groupScreenGrid.append(empty);}
    workspaceMessages.hidden=true;workspaceChatForm.hidden=true;callDrawer.hidden=false;updateCallPresentation();
    workspaceChannelTitle.textContent='♫ Голосовой канал';
    workspaceSubtitle.textContent='Подключение микрофона…';
    leaveGroupCallBtn.hidden=false;groupMicBtn.hidden=false;groupMicBtn.textContent='Микрофон вкл';if(groupCallMicBtn)groupCallMicBtn.textContent='Микрофон вкл';renderWorkspaceNav();updateCallPresentation();
  }catch(e){toast('Не удалось включить микрофон: '+e.message);}
}
function leaveGroupVoice() {
  if(groupScreenStream){groupScreenStream.getTracks().forEach(t=>t.stop());groupScreenStream=null;}
  socket.emit('group-voice-leave');groupVoice=null;
  if(groupScreenShareBtn)groupScreenShareBtn.textContent='▣ Демонстрация экрана';
  if(groupScreenGrid){groupScreenGrid.replaceChildren();const empty=document.createElement('div');empty.className='group-screen-empty';empty.textContent='Демонстрация экрана появится здесь';groupScreenGrid.append(empty);}
  workspaceMessages.hidden=false;workspaceChatForm.hidden=false;
  for(const id of [...groupVoicePeers.keys()])groupVoiceClosePeer(id);
  leaveGroupCallBtn.hidden=true;groupMicBtn.hidden=true;
  if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null;}
  micOutputStream=null;micOn=false;
  if(micAudioContext){micAudioContext.close().catch(()=>{});micAudioContext=null;}
  try{const nativeCall=window.Capacitor?.Plugins?.CallForeground;if(nativeCall?.stop)nativeCall.stop();}catch{}
  renderWorkspaceNav();updateCallPresentation();
}

async function startGroupScreenShare(){
  if(!groupVoice)return;
  if(groupScreenStream){stopGroupScreenShare();return;}
  try{
    groupScreenStream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30,max:60},width:{ideal:1920},height:{ideal:1080}},audio:false});
    const track=groupScreenStream.getVideoTracks()[0];
    track.addEventListener('ended',stopGroupScreenShare,{once:true});
    for(const entry of groupVoicePeers.values()){
      entry.screenSender=entry.pc.addTrack(track,groupScreenStream);
      if(entry.pc.signalingState==='stable'){
        const offer=await entry.pc.createOffer();await entry.pc.setLocalDescription(offer);
        socket.emit('group-voice-signal',{to:[...groupVoicePeers.entries()].find(([,v])=>v===entry)?.[0],data:{description:entry.pc.localDescription}});
      }
    }
    if(groupScreenShareBtn)groupScreenShareBtn.textContent='Остановить демонстрацию';
    toast('Демонстрация экрана запущена');
  }catch(error){if(error.name!=='NotAllowedError')toast('Не удалось показать экран: '+error.message);groupScreenStream=null;}
}
async function stopGroupScreenShare(){
  if(!groupScreenStream)return;
  const stream=groupScreenStream;groupScreenStream=null;
  for(const [id,entry] of groupVoicePeers){
    if(entry.screenSender){entry.pc.removeTrack(entry.screenSender);entry.screenSender=null;
      if(entry.pc.signalingState==='stable')try{const offer=await entry.pc.createOffer();await entry.pc.setLocalDescription(offer);socket.emit('group-voice-signal',{to:id,data:{description:entry.pc.localDescription}});}catch(e){console.warn('Group screen renegotiation',e);}
    }
  }
  stream.getTracks().forEach(t=>t.stop());
  if(groupScreenShareBtn)groupScreenShareBtn.textContent='▣ Демонстрация экрана';
}

function setRemoteScreen(on) {
  placeholder.hidden = on;

  if (on) return;

  placeholderText.textContent = call.active
    ? `${call.peer} в звонке. Экран пока не передаётся.`
    : 'Добавь друга и нажми «Позвонить».';
}

/* ================= рингтон ================= */

let audioCtx = null;
let ringTimer = null;

function beep() {
  try {
    audioCtx =
      audioCtx ||
      new (window.AudioContext || window.webkitAudioContext)();

    const t = audioCtx.currentTime;

    for (const [freq, at] of [[660, 0], [880, 0.18]]) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0.0001, t + at);
      gain.gain.exponentialRampToValueAtTime(0.22, t + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.16);

      osc.connect(gain).connect(audioCtx.destination);

      osc.start(t + at);
      osc.stop(t + at + 0.2);
    }
  } catch {
    // Без звука — не критично.
  }
}

function startRing() {
  stopRing();
  beep();
  ringTimer = setInterval(beep, 2500);
}

function stopRing() {
  clearInterval(ringTimer);
  ringTimer = null;
}

/* ================= звук: Opus ================= */

function boostOpus(sdp) {
  if (!sdp) return sdp;

  try {
    const m = sdp.match(/a=rtpmap:(\d+) opus\/48000\/2/i);

    if (!m) return sdp;

    const pt = m[1];
    const re = new RegExp(`a=fmtp:${pt} ([^\\r\\n]*)`);
    const cur = sdp.match(re);

    if (!cur) return sdp;

    const drop =
      /^(stereo|sprop-stereo|maxaveragebitrate|maxplaybackrate|sprop-maxcapturerate|usedtx|cbr)$/i;

    const kept = cur[1]
      .split(';')
      .filter((p) => p && !drop.test(p.split('=')[0]));

    kept.push(
      'stereo=1',
      'sprop-stereo=1',
      'maxaveragebitrate=256000',
      'maxplaybackrate=48000',
      'sprop-maxcapturerate=48000',
      'usedtx=0',
    );

    return sdp.replace(re, `a=fmtp:${pt} ${kept.join(';')}`);
  } catch (e) {
    console.warn('boostOpus', e);
    return sdp;
  }
}

async function tuneAudioSenders() {
  for (const sender of [micSender, sysSender]) {
    if (!sender) continue;

    try {
      const p = sender.getParameters();

      if (!p.encodings?.length) continue;

      p.encodings[0].maxBitrate = 256000;
      p.encodings[0].networkPriority = 'high';

      await sender.setParameters(p);
    } catch (e) {
      console.warn('audio params', e);
    }
  }
}

/* ================= ICE-кандидаты ================= */

async function flushPendingCandidates() {
  if (!pc || !pc.remoteDescription) return;

  const currentPc = pc;
  const candidates = pendingCandidates.splice(0);

  for (const candidate of candidates) {
    if (currentPc !== pc) return;

    try {
      await currentPc.addIceCandidate(candidate);
    } catch (e) {
      if (!ignoreOffer) {
        console.warn('Не удалось добавить отложенный ICE candidate:', e);
      }
    }
  }
}

/* ================= peer connection ================= */

function sendSignal(data) {
  if (call.active) {
    socket.emit('signal', { data });
  }
}

function createPc() {
  if (pc) return pc;

  pc = new RTCPeerConnection({
    iceServers: ICE_SERVERS,
    bundlePolicy: 'max-bundle',
  });

  const currentPc = pc;

  currentPc.onnegotiationneeded = async () => {
    if (!call.active || currentPc !== pc) return;

    try {
      makingOffer = true;

      const offer = await currentPc.createOffer();

      if (currentPc !== pc) return;

      await currentPc.setLocalDescription({
        type: 'offer',
        sdp: boostOpus(offer.sdp),
      });

      sendSignal({
        description: currentPc.localDescription,
      });
    } catch (e) {
      console.error('negotiation failed', e);
    } finally {
      makingOffer = false;
    }
  };

  currentPc.onicecandidate = ({ candidate }) => {
    if (candidate) {
      sendSignal({ candidate });
    }
  };

  currentPc.ontrack = ({ track }) => {
    if (!remoteStream.getTracks().includes(track)) {
      remoteStream.addTrack(track);
    }

    if (track.kind === 'video') {
      remoteVideo.srcObject = remoteStream;
      remoteVideo.play().catch(() => {});

      track.addEventListener('mute', () => setRemoteScreen(false));
      track.addEventListener('unmute', () => setRemoteScreen(true));
      track.addEventListener('ended', () => setRemoteScreen(false));

      setRemoteScreen(!track.muted && track.readyState === 'live');
    } else {
      remoteAudio.srcObject = remoteStream;

      remoteAudio.play().catch(() => {
        const resume = () => {
          remoteAudio.play().catch(() => {});
          document.removeEventListener('click', resume);
        };

        document.addEventListener('click', resume);
      });
    }
  };

  currentPc.onconnectionstatechange = () => {
    if (currentPc !== pc) return;

    const st = currentPc.connectionState;

    if (st === 'connected') {
      setStatus('на связи', 'ok');
      tuneSender();
      tuneAudioSenders();
    } else if (st === 'connecting') {
      setStatus('соединяемся…', 'wait');
    } else if (st === 'disconnected') {
      setStatus('связь прервалась…', 'warn');
    } else if (st === 'failed') {
      setStatus('соединение не удалось', 'bad');
      console.error('WebRTC connection failed');
    } else if (st === 'closed') {
      setStatus('звонок завершён', '');
    }
  };

  currentPc.oniceconnectionstatechange = () => {
    if (currentPc !== pc) return;

    console.log('ICE connection state:', currentPc.iceConnectionState);
  };

  // Три заранее созданные дорожки:
  // экран, микрофон и звук экрана.
  const vt = currentPc.addTransceiver('video', {
    direction: 'sendrecv',
  });

  const mt = currentPc.addTransceiver('audio', {
    direction: 'sendrecv',
  });

  const st = currentPc.addTransceiver('audio', {
    direction: 'sendrecv',
  });

  preferVideoCodecs(vt);

  videoSender = vt.sender;
  micSender = mt.sender;
  sysSender = st.sender;

  applyLocalTracks();

  return currentPc;
}

function teardownPc() {
  if (pc) {
    pc.onnegotiationneeded = null;
    pc.onicecandidate = null;
    pc.ontrack = null;
    pc.onconnectionstatechange = null;
    pc.oniceconnectionstatechange = null;

    pc.close();
    pc = null;
  }

  videoSender = null;
  micSender = null;
  sysSender = null;

  pendingCandidates = [];
  pendingSignals = [];

  makingOffer = false;
  ignoreOffer = false;
  isSettingRemoteAnswerPending = false;
}

function preferVideoCodecs(transceiver) {
  if (
    !transceiver?.setCodecPreferences ||
    !window.RTCRtpSender?.getCapabilities
  ) {
    return;
  }

  const caps = RTCRtpSender.getCapabilities('video');

  if (!caps?.codecs?.length) return;

  const order = [
    'video/vp9',
    'video/h264',
    'video/vp8',
    'video/av1',
  ];

  const rank = (c) => {
    const i = order.indexOf(String(c.mimeType).toLowerCase());
    return i === -1 ? 99 : i;
  };

  try {
    transceiver.setCodecPreferences(
      [...caps.codecs].sort((a, b) => rank(a) - rank(b))
    );
  } catch (e) {
    console.warn('codec prefs', e);
  }
}

async function tuneSender(attempt = 0) {
  if (!videoSender) return;

  const motion = motionChk.checked;

  try {
    const p = videoSender.getParameters();

    if (!p.encodings || p.encodings.length === 0) {
      if (attempt < 8) {
        setTimeout(() => tuneSender(attempt + 1), 500);
      }

      return;
    }

    p.degradationPreference = motion
      ? 'maintain-framerate'
      : 'maintain-resolution';

    p.encodings[0].priority = 'high';
    p.encodings[0].maxBitrate = motion
      ? 6000000
      : 12000000;

    await videoSender.setParameters(p);
  } catch (e) {
    console.warn('tuneSender', e);
  }
}

/* ================= обработка сигналов ================= */

async function handleSignal(data) {
  if (!pc || !call.active) return;

  const currentPc = pc;

  if (data.description) {
    const desc = data.description;

    const readyForOffer =
      !makingOffer &&
      (
        currentPc.signalingState === 'stable' ||
        isSettingRemoteAnswerPending
      );

    const offerCollision =
      desc.type === 'offer' && !readyForOffer;

    ignoreOffer = !polite && offerCollision;

    if (ignoreOffer) {
      console.warn('Игнорируем конфликтующий offer');
      return;
    }

    try {
      isSettingRemoteAnswerPending = desc.type === 'answer';

      await currentPc.setRemoteDescription(desc);

      isSettingRemoteAnswerPending = false;
      ignoreOffer = false;

      if (currentPc !== pc) return;

      await flushPendingCandidates();

      if (desc.type === 'offer') {
        const answer = await currentPc.createAnswer();

        await currentPc.setLocalDescription({
          type: 'answer',
          sdp: boostOpus(answer.sdp),
        });

        sendSignal({
          description: currentPc.localDescription,
        });
      }
    } catch (e) {
      isSettingRemoteAnswerPending = false;
      console.error('setRemoteDescription:', e);
    }

    return;
  }

  if (data.candidate) {
    if (ignoreOffer) return;

    if (!currentPc.remoteDescription) {
      pendingCandidates.push(data.candidate);
      return;
    }

    try {
      await currentPc.addIceCandidate(data.candidate);
    } catch (e) {
      if (!ignoreOffer) {
        console.warn('addIceCandidate:', e);
      }
    }
  }
}

/* ================= локальные дорожки ================= */

async function applyLocalTracks() {
  if (!pc) return;

  const v = sharing
    ? (screenStream?.getVideoTracks()[0] ?? null)
    : null;

  const sys = sharing && sysChk.checked
    ? (screenStream?.getAudioTracks()[0] ?? null)
    : null;

  const mic = micOn
    ? ((micOutputStream || micStream)?.getAudioTracks()[0] ?? null)
    : null;

  try {
    if (videoSender) await videoSender.replaceTrack(v);
  } catch (e) {
    console.warn(e);
  }

  try {
    if (sysSender) await sysSender.replaceTrack(sys);
  } catch (e) {
    console.warn(e);
  }

  try {
    if (micSender) await micSender.replaceTrack(mic);
  } catch (e) {
    console.warn(e);
  }
}

async function ensureMic() {
  if (!micStream) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Браузер приложения не поддерживает доступ к микрофону');
    }

    // Start with the simplest Android WebView-compatible audio request.
    // Advanced constraints can make some Android devices reject the audio source.
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });

    // Keep an Android foreground service alive during an active microphone call.
    try {
      const nativeCall = window.Capacitor?.Plugins?.CallForeground;
      if (nativeCall?.start) await nativeCall.start();
    } catch (serviceError) {
      console.warn('Не удалось включить фоновый режим звонка:', serviceError);
    }

    // Raise outgoing microphone level by about 5 dB. A compressor helps
    // control peaks so louder speech is less likely to clip.
    micOutputStream = micStream;

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        micAudioContext = new AudioContextClass();
        if (micAudioContext.state === 'suspended') {
          await micAudioContext.resume();
        }

        const source = micAudioContext.createMediaStreamSource(micStream);
        const highPass = micAudioContext.createBiquadFilter();
        const presence = micAudioContext.createBiquadFilter();
        const gain = micAudioContext.createGain();
        const compressor = micAudioContext.createDynamicsCompressor();
        const destination = micAudioContext.createMediaStreamDestination();

        // Remove low-frequency rumble and gently improve speech intelligibility.
        highPass.type = 'highpass';
        highPass.frequency.value = 100;
        highPass.Q.value = 0.7;
        presence.type = 'peaking';
        presence.frequency.value = 2800;
        presence.Q.value = 0.9;
        presence.gain.value = 1.5;

        gain.gain.value = 1.8;
        compressor.threshold.value = -18;
        compressor.knee.value = 20;
        compressor.ratio.value = 2.5;
        compressor.attack.value = 0.008;
        compressor.release.value = 0.25;

        source.connect(highPass);
        highPass.connect(presence);
        presence.connect(gain);
        gain.connect(compressor);
        compressor.connect(destination);
        micOutputStream = destination.stream;
      }
    } catch (audioError) {
      console.warn('Не удалось усилить микрофон, используется исходный звук:', audioError);
      micOutputStream = micStream;
      if (micAudioContext) {
        micAudioContext.close().catch(() => {});
        micAudioContext = null;
      }
    }

    micStream.getAudioTracks()[0].addEventListener('ended', () => {
      micOn = false;
      applyLocalTracks();
      refresh();
    });
  }

  micOn = true;
  await applyLocalTracks();
}

async function toggleMic() {
  if (micOn) {
    micOn = false;
    await applyLocalTracks();
  } else {
    try {
      await ensureMic();
    } catch (e) {
      alert('Нет доступа к микрофону: ' + e.message);
      return;
    }
  }

  refresh();
}

/* ================= показ экрана ================= */

async function startShare() {
  if (!call.active || !pc) return;
  if (sharing) return stopShare();

  let stream;

  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        frameRate: { ideal: 60, max: 60 },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        sampleRate: 48000,
        channelCount: 2,
      },
      systemAudio: 'include',
      windowAudio: 'system',
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include',
    });
  } catch (e) {
    if (e.name !== 'NotAllowedError') {
      alert('Не удалось начать показ: ' + e.message);
    }

    return;
  }

  screenStream = stream;

  const track = stream.getVideoTracks()[0];

  track.contentHint = motionChk.checked
    ? 'motion'
    : 'detail';

  track.addEventListener('ended', stopShare, { once: true });

  const sysTrack = stream.getAudioTracks()[0] ?? null;

  if (sysTrack) {
    sysTrack.contentHint = 'music';

    sysTrack.addEventListener('ended', () => {
      sysChk.checked = false;
      applyLocalTracks();
    });
  } else if (sysChk.checked) {
    alert(
      'Звук экрана не захвачен.\n\n' +
      'При выборе источника включи «Поделиться звуком».\n' +
      'Windows: звук даёт вкладка или весь экран (не «окно»).\n' +
      'macOS: только вкладка Chrome.'
    );
  }

  localVideo.srcObject = stream;
  sharing = true;

  await applyLocalTracks();

  tuneSender();
  tuneAudioSenders();

  await requestWakeLock();

  refresh();
}

function stopScreenTracks() {
  sharing = false;

  if (screenStream) {
    screenStream.getTracks().forEach((t) => t.stop());
    screenStream = null;
  }

  localVideo.srcObject = null;
}

function stopShare() {
  if (!sharing) return;

  stopScreenTracks();
  applyLocalTracks();
  releaseWakeLock();
  refresh();
}

/* ================= фоновый режим ================= */

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');

      wakeLock.addEventListener('release', () => {
        wakeLock = null;
      });
    }
  } catch (e) {
    console.warn('wakeLock', e);
  }
}

function releaseWakeLock() {
  try {
    wakeLock?.release();
  } catch {
    // ignore
  }

  wakeLock = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;

  if (sharing) requestWakeLock();

  remoteAudio.play().catch(() => {});
  remoteVideo.play().catch(() => {});
});

/* ================= звонок ================= */

function startCall(name) {
  if (call.active || pendingOutgoing || groupVoice) { if(groupVoice)toast('Сначала выйди из голосового канала'); return; }

  pendingOutgoing = name;

  refresh();

  socket.emit('call', name);
}

function localEnd(reason) {
  try {
    const nativeCall = window.Capacitor?.Plugins?.CallForeground;
    if (nativeCall?.stop) nativeCall.stop();
  } catch (serviceError) {
    console.warn('Не удалось остановить фоновую службу звонка:', serviceError);
  }

  teardownPc();

  remoteStream.getTracks().forEach((t) => {
    remoteStream.removeTrack(t);
  });

  remoteVideo.srcObject = null;
  remoteAudio.srcObject = null;

  stopScreenTracks();

  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }

  micOutputStream = null;
  if (micAudioContext) {
    micAudioContext.close().catch(() => {});
    micAudioContext = null;
  }

  micOn = false;
  sharing = false;

  releaseWakeLock();

  call = {
    active: false,
    peer: null,
    initiator: false,
  };

  pendingOutgoing = null;

  setStatus(
    me ? 'онлайн' : 'не подключено',
    me ? 'ok' : ''
  );

  setRemoteScreen(false);

  refresh();

  if (reason) toast(reason);
}

/* ================= события звонка ================= */

socket.on('calling', ({ to }) => {
  pendingOutgoing = to;
  refresh();
});

socket.on('incoming-call', ({ callId, from }) => {
  showNotification('Входящий звонок', `${from} звонит тебе`, `call-${from}`);
  if (call.active) {
    socket.emit('call-decline', { callId });
    return;
  }

  pendingIncoming = callId;

  incomingTitle.textContent = `Звонит ${from}`;
  incomingBox.hidden = false;

  startRing();
});

socket.on('call-cancelled', () => {
  pendingIncoming = null;
  incomingBox.hidden = true;
  stopRing();
});

socket.on('call-declined', ({ by }) => {
  pendingOutgoing = null;
  refresh();

  toast(`${by} отклонил звонок`);
});

socket.on('call-failed', ({ to, reason }) => {
  pendingOutgoing = null;
  refresh();
  toast(reason==='offline' ? `${to} сейчас не в сети. Уведомление о звонке отправлено.` : `${to} не отвечает`);
});

socket.on('call-started', async ({ peer, initiator }) => {
  pendingIncoming = null;
  pendingOutgoing = null;

  incomingBox.hidden = true;
  stopRing();

  call = {
    active: true,
    peer,
    initiator,
  };

  polite = !initiator;

  placeholder.hidden = true;

  setStatus('загружаем настройки соединения…', 'wait');
  refresh();

  // Ждём загрузки TURN до создания WebRTC-соединения.
  await iceConfigReady;

  // Пользователь мог завершить звонок, пока загружались настройки.
  if (!call.active) return;

  createPc();

  setStatus('соединяемся…', 'wait');

  // Обрабатываем сигналы, которые пришли до создания peer connection.
  const queued = pendingSignals.splice(0);

  for (const data of queued) {
    if (!call.active || !pc) break;
    await handleSignal(data);
  }
});

socket.on('chat-history', ({ peer, messages }) => {
  if (peer !== selectedChat || !Array.isArray(messages)) return;
  chatMessages = messages; renderChatMessages();
  if(workspaceMode==='dm'&&activeFriend===peer){workspaceMessagesData=messages;renderWorkspaceMessages();}
});
socket.on('groups-list', list => { groups=Array.isArray(list)?list:[];renderWorkspaceNav(); });
socket.on('friend-profile-updated', ({ nickname, profile }) => { if (!nickname || !profile) return; profileCache.set(nickname, profile); if (workspaceMode === 'dm' && activeFriend === nickname) renderWorkspaceMessages(); });
socket.on('friend-profile-data', data => {
  if (!data || data.nickname !== openedFriendProfile) return;
  if (data.profile) {
    profileCache.set(data.nickname, data.profile);
    setProfileBackground(friendProfileCover, data.profile.background || 'midnight');
    setAvatarElement(friendProfileAvatar, data.profile.avatar, data.profile.frame || 'none');
  }
  friendProfileFriends.replaceChildren();
  const list = Array.isArray(data.friends) ? data.friends : [];
  if (!list.length) {
    const empty = document.createElement('p'); empty.className = 'hint'; empty.textContent = 'Пока нет друзей.'; friendProfileFriends.append(empty); return;
  }
  for (const f of list) {
    const row = document.createElement('div'); row.className = 'friend-profile-friend';
    const avatar = document.createElement('span'); setAvatarElement(avatar, f.profile?.avatar || '🙂', f.profile?.frame || 'none');
    const name = document.createElement('span'); name.textContent = f.name;
    row.append(avatar, name); friendProfileFriends.append(row);
  }
});
socket.on('profile-updated', profile => { if (!profile) return; myProfile = profile; profileCache.set(me, profile); applyProfileAppearance(); renderWorkspaceMessages(); renderTree(); toast('Оформление профиля сохранено'); });
socket.on('advent-claimed', ({day,reward,profile}) => {
  if(profile)myProfile=profile;
  profileCache.set(me,myProfile);
  applyProfileAppearance();
  renderAdventCalendar();
  refreshAdventCosmetics();
  renderTree();
  if(reward)toast('Подарок получен: '+reward.title+' и украшение для ёлки!');
});
socket.on('advent-claim-error', message => { if(adventStatus)adventStatus.textContent=message||'Не удалось получить подарок.';renderAdventCalendar(); });
socket.on('group-created', ({group}) => { if(group){groups=[...groups.filter(g=>g.id!==group.id),group];openGroup(group.id);} });
socket.on('group-channel-deleted', ({groupId,channelId,group}) => {
  if(group)groups=groups.map(g=>g.id===groupId?group:g);
  if(groupVoice?.groupId===groupId&&groupVoice.channelId===channelId)leaveGroupVoice();
  if(activeGroupId===groupId&&activeChannelId===channelId){
    const nextText=group?.channels?.find(ch=>ch.type==='text');
    if(nextText)openGroupChannel(groupId,nextText.id);
    else {activeChannelId=null;workspaceMessagesData=[];workspaceMessages.replaceChildren();workspaceChatForm.hidden=true;workspaceChannelTitle.textContent=group?.name||'Группа';workspaceSubtitle.textContent='Нет текстовых каналов';}
  }
  renderWorkspaceNav();
  toast('Канал удалён');
});
socket.on('group-deleted', ({groupId,groupName}) => {
  groups=groups.filter(g=>g.id!==groupId);
  if(groupVoice?.groupId===groupId)leaveGroupVoice();
  if(activeGroupId===groupId)dmHomeBtn.click();
  renderWorkspaceNav();
  toast('Группа «'+(groupName||'')+'» удалена');
});
socket.on('group-chat-history', ({groupId,channelId,messages}) => {
  if(workspaceMode!=='group'||activeGroupId!==groupId||activeChannelId!==channelId)return;
  workspaceMessagesData=Array.isArray(messages)?messages:[];renderWorkspaceMessages();
});
socket.on('group-chat-message', ({groupId,channelId,message}) => {
  if(workspaceMode==='group'&&activeGroupId===groupId&&activeChannelId===channelId){
    if(!workspaceMessagesData.some(m=>m.id===message.id)){workspaceMessagesData.push(message);renderWorkspaceMessages();}
  }else if(message.from!==me)toast('Новое сообщение в группе от '+message.from);
});
socket.on('group-voice-peers', ({groupId,channelId,peers}) => {
  if(!groupVoice||groupVoice.groupId!==groupId||groupVoice.channelId!==channelId)return;
  workspaceSubtitle.textContent='В голосовом канале';
  for(const peer of peers||[])createGroupVoicePeer(peer.id,peer.nickname,String(socket.id).localeCompare(String(peer.id))<0);
  if(groupCallCount)groupCallCount.textContent=`${groupVoicePeers.size+1} участн.`;
});
socket.on('group-voice-peer-joined', ({id,nickname}) => {
  if(groupVoice)createGroupVoicePeer(id,nickname,String(socket.id).localeCompare(String(id))<0);
  if(groupCallCount&&groupVoice)groupCallCount.textContent=`${groupVoicePeers.size+1} участн.`;
});
socket.on('group-voice-peer-left', ({peerId}) => groupVoiceClosePeer(peerId));
socket.on('group-voice-force-left', ({groupId,channelId}) => {
  if(groupVoice?.groupId===groupId&&groupVoice.channelId===channelId)leaveGroupVoice();
});
socket.on('group-voice-signal', ({from,data}) => handleGroupVoiceSignal(from,data));

socket.on('chat-message', (message) => {
  if (!message || typeof message.text !== 'string') return;

  // Обновляем открытый рабочий чат независимо от состояния старой панели чата.
  const workspacePeer = message.from === me ? message.to : message.from;
  if (workspaceMode === 'dm' && activeFriend === workspacePeer) {
    if (!workspaceMessagesData.some((item) => item.id === message.id)) {
      workspaceMessagesData.push(message);
      renderWorkspaceMessages();
    }
  }

  // Старую компактную панель обновляем отдельно.
  if (message.from === me) {
    if (selectedChat === message.to && !chatMessages.some((item) => item.id === message.id)) {
      chatMessages.push(message);
      renderChatMessages();
    }
    return;
  }

  if (selectedChat === message.from) {
    if (!chatMessages.some((item) => item.id === message.id)) {
      chatMessages.push(message);
      renderChatMessages();
    }
  } else if (workspaceMode !== 'dm' || activeFriend !== message.from) {
    toast(`Новое сообщение от ${message.from}`);
    showNotification(`Сообщение от ${message.from}`, message.text, `message-${message.from}`);
  }
});

socket.on('call-ended', ({ reason }) => {
  localEnd(
    reason === 'peer-left'
      ? 'Друг завершил звонок'
      : 'Звонок завершён'
  );
});

socket.on('signal', async ({ data }) => {
  if (!call.active || !data) return;

  // Второй участник мог ещё загружать ICE-настройки.
  if (!pc) {
    pendingSignals.push(data);
    return;
  }

  await handleSignal(data);
});

/* ================= друзья и вход ================= */

function renderFriends() {
  if (!friends.length) {
    friendsEl.innerHTML =
      '<li class="empty">Пока никого — добавь друга по нику.</li>';

    return;
  }

  friendsEl.innerHTML = '';

  for (const f of friends) {
    const li = document.createElement('li');
    li.className = 'friend';

    const dot = document.createElement('span');

    dot.className = 'pdot' + (f.online ? ' on' : '');
    dot.title = f.online ? 'в сети' : 'не в сети';

    const name = document.createElement('span');

    name.className = 'fname';
    name.textContent = f.name;

    const chatB = document.createElement('button');

    chatB.className = 'mini ghost chat-open';
    chatB.textContent = 'Чат';
    chatB.onclick = () => openChat(f.name);

    const callB = document.createElement('button');

    callB.className = 'mini primary';
    callB.textContent = 'Позвонить';

    callB.disabled =
      !f.online ||
      call.active ||
      !!pendingOutgoing;

    callB.onclick = () => startCall(f.name);

    const reportB = document.createElement('button');
    reportB.className = 'mini ghost';
    reportB.textContent = '⚑';
    reportB.title = 'Пожаловаться';
    reportB.onclick = () => {
      showActionDialog({
        title: 'Пожаловаться на ' + f.name,
        label: 'Причина жалобы',
        placeholder: 'Например: оскорбления, спам, неподобающее поведение',
        maxLength: 120,
        details: true,
        submitText: 'Отправить жалобу',
        onSubmit: (reason, details) => socket.emit('report-user', { nickname: f.name, reason, details })
      });
    };

    const delB = document.createElement('button');

    delB.className = 'mini ghost';
    delB.textContent = '✕';
    delB.title = 'Удалить из друзей';

    delB.onclick = () => {
      socket.emit('remove-friend', f.name);
    };

    li.append(dot, name, chatB, callB, reportB, delB);

    friendsEl.append(li);
  }
}

function updateCallPresentation() {
  if (!activeCallBanner || !callDrawer) return;
  const groupActive = !!groupVoice;
  const visible = call.active || !!pendingOutgoing || groupActive;
  activeCallBanner.hidden = !visible;
  workspace.classList.toggle('has-active-call', visible);
  activeCallLabel.textContent = groupActive ? 'Голосовой канал открыт' : (call.active ? `Идёт звонок с ${call.peer}` : `Вызываем ${pendingOutgoing}…`);
  if (groupCallPanel) groupCallPanel.hidden = !groupActive;
  if (callDrawerTitle) callDrawerTitle.textContent = groupActive ? 'Групповой звонок' : 'Экран звонка';
  if (groupActive) {
    if (callDrawer) callDrawer.hidden = false;
    if ($('call-stage-slot')) $('call-stage-slot').hidden = true;
    if ($('call-controls-slot')) $('call-controls-slot').hidden = true;
    if (groupCallTitle) groupCallTitle.textContent = groups.find(g=>g.id===groupVoice.groupId)?.channels.find(ch=>ch.id===groupVoice.channelId)?.name || 'Голосовой канал';
    if (groupCallCount) groupCallCount.textContent = `${groupVoicePeers.size + 1} участн.`;
  } else {
    if ($('call-stage-slot')) $('call-stage-slot').hidden = false;
    if ($('call-controls-slot')) $('call-controls-slot').hidden = false;
    if (!visible) callDrawer.hidden = true;
  }
}

function updateUi() {
  const inCall = call.active;

  shareBtn.disabled = !inCall;
  micBtn.disabled = !inCall;

  shareBtn.textContent = sharing
    ? 'Остановить показ'
    : 'Показать экран';

  micBtn.textContent = micOn
    ? 'Микрофон вкл'
    : 'Микрофон выкл';

  micBtn.classList.toggle('off', !micOn);

  localVideo.hidden = !sharing;

  hangupBtn.disabled = !(inCall || pendingOutgoing);

  hangupBtn.textContent = inCall
    ? 'Завершить'
    : 'Отменить';

  if (inCall) {
    callStateEl.textContent = `в звонке с ${call.peer}`;
  } else if (pendingOutgoing) {
    callStateEl.textContent = `звоним ${pendingOutgoing}…`;
  } else {
    callStateEl.textContent = 'не в звонке';
  }
  updateCallPresentation();
}

function refresh() {
  renderFriends();
  updateUi();
  renderWorkspaceNav();
}

socket.on('registered', ({ nickname, friends: list, profile, callRestored, friendRequests: requests }) => {
  if (call.active && !callRestored) {
    localEnd('Не удалось восстановить звонок');
  }

  me = nickname;

  localStorage.setItem('sc-nick', me);

  meName.textContent = me;
  meInput.value = me;

  friends = list;
  if (requests) { friendRequests = requests; renderFriendCenter(); }
  profileCache.clear();
  for (const friend of friends) if (friend.profile) profileCache.set(friend.name, friend.profile);
  myProfile = profile || myProfile;
  refreshAdventCosmetics();
  renderTree();
  profileCache.set(me, myProfile);
  applyProfileAppearance();
  workspaceMe.textContent = me;
  socket.emit('groups-list');

  overlay.hidden = true;
  loginError.hidden = true;

  setStatus('онлайн', 'ok');

  refresh();
  openWorkspace();
});

socket.on('register-error', (msg) => {
  showAuthError(msg);
  if (String(msg).includes('уже занят')) {
    localStorage.removeItem('sc-nick');
    $('nick-field').hidden = false;
  }
  overlay.hidden = false;
});

socket.on('friend-requests', requests => {
  friendRequests = requests || { incoming: [], outgoing: [] };
  renderFriendCenter();
});

function renderFriendCenter() {
  if (!friendIncomingList || !friendOutgoingList) return;
  const incoming = friendRequests.incoming || [];
  const outgoing = friendRequests.outgoing || [];
  friendInCount.textContent = String(incoming.length);
  const friendBadge = $('friend-center-badge');
  if (friendBadge) {
    friendBadge.textContent = incoming.length > 10 ? '10+' : String(incoming.length);
    friendBadge.hidden = incoming.length === 0;
  }
  friendIncomingList.replaceChildren();
  friendOutgoingList.replaceChildren();
  if (!incoming.length) friendIncomingList.innerHTML = '<p class="hint">Пока заявок нет.</p>';
  incoming.forEach(item => {
    const row = document.createElement('div'); row.className = 'friend-request-row';
    const name = document.createElement('strong'); name.textContent = item.name;
    const actions = document.createElement('div'); actions.className = 'friend-request-actions';
    const accept = document.createElement('button'); accept.type = 'button'; accept.className = 'primary mini'; accept.textContent = 'Принять';
    accept.addEventListener('click', () => socket.emit('friend-request-accept', item.name));
    const decline = document.createElement('button'); decline.type = 'button'; decline.className = 'ghost mini'; decline.textContent = 'Отклонить';
    decline.addEventListener('click', () => socket.emit('friend-request-decline', item.name));
    actions.append(accept, decline); row.append(name, actions); friendIncomingList.append(row);
  });
  if (!outgoing.length) friendOutgoingList.innerHTML = '<p class="hint">Ты пока никому не отправлял заявку.</p>';
  outgoing.forEach(item => {
    const row = document.createElement('div'); row.className = 'friend-request-row';
    const name = document.createElement('strong'); name.textContent = item.name;
    const status = document.createElement('small'); status.textContent = 'Ожидает ответа';
    row.append(name, status); friendOutgoingList.append(row);
  });
}
friendCenterOpen?.addEventListener('click', () => { socket.emit('friend-requests-get'); renderFriendCenter(); friendCenterModal.hidden = false; friendCenterInput.focus(); });
friendCenterClose?.addEventListener('click', () => { friendCenterModal.hidden = true; });
friendCenterModal?.addEventListener('click', e => { if (e.target === friendCenterModal) friendCenterModal.hidden = true; });
friendCenterForm?.addEventListener('submit', e => {
  e.preventDefault();
  const nick = cleanNick(friendCenterInput.value);
  if (!nick) return;
  socket.emit('add-friend', nick);
  friendCenterInput.value = '';
});

socket.on('friends', (list) => {
  friends = list;
  for (const friend of friends) if (friend.profile) profileCache.set(friend.name, friend.profile);
  refresh();
  renderWorkspaceNav();
});

socket.on('friend-presence', ({ name, online }) => {
  const f = friends.find((x) => x.name === name);

  if (f) {
    f.online = online;
  } else {
    return;
  }

  refresh();
});

socket.on('toast', toast);

function showModerationNotice(kind, title, message) {
  document.getElementById('moderation-notice')?.remove();
  const panel = document.createElement('section');
  panel.id = 'moderation-notice';
  panel.className = 'moderation-notice ' + (kind === 'ban' ? 'moderation-ban' : 'moderation-warning');
  panel.setAttribute('role', 'alertdialog');
  panel.setAttribute('aria-live', 'assertive');
  const heading = document.createElement('h2');
  heading.textContent = title;
  const body = document.createElement('p');
  body.textContent = message;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'primary';
  close.textContent = 'Понятно';
  close.addEventListener('click', () => panel.remove());
  panel.append(heading, body, close);
  document.body.append(panel);
  close.focus();
}

socket.on('moderation-warning', ({ message, strikes }) => {
  showModerationNotice('warning', strikes === 2 ? 'Последнее предупреждение' : 'Предупреждение', message || 'Тебе вынесено предупреждение за жалобу.');
});
socket.on('report-submitted', () => toast('Жалоба отправлена модератору.'));
socket.on('moderation-kick', ({ reason, until }) => {
  const message = 'Аккаунт заблокирован' + (until ? ' до ' + new Date(until).toLocaleString('ru-RU') : ' навсегда') + '. Причина: ' + (reason || 'нарушение правил');
  localEnd();overlay.hidden = false;
  loginError.textContent = message;
  loginError.hidden = false;setStatus('доступ ограничен', 'bad');
  showModerationNotice('ban', 'Аккаунт заблокирован', message);
});

socket.on('kicked', () => {
  localEnd();

  overlay.hidden = false;

  loginError.textContent =
    'Этот ник открыт в другом окне. Войди под другим ником.';

  loginError.hidden = false;

  setStatus('отключено', 'bad');
});

/* ================= переподключение ================= */

socket.on('disconnect', () => {
  setStatus(call.active ? 'восстанавливаем звонок…' : 'переподключаюсь…', 'warn');
  // Не завершаем звонок из-за краткого обрыва Socket.IO.
  // Сервер удерживает комнату ограниченное время и восстановит участника.
});

socket.on('connect_error', (error) => {
  console.warn('Socket authentication failed:', error.message);
  setStatus('не удалось войти', 'bad');
  overlay.hidden = false;
  const blocked = String(error.message).includes('Аккаунт заблокирован');
  const message = error.message === 'Сначала подтверди почту'
    ? 'Сначала подтверди почту по ссылке из письма.'
    : (blocked ? error.message : (error.message === 'Сессия недействительна' ? 'Сессия устарела. Выйди из аккаунта и войди снова.' : 'Не удалось подключиться к серверу аккаунта. Проверь интернет и попробуй ещё раз. (' + String(error.message || 'ошибка соединения') + ')'));
  showAuthError(message);
  if (blocked) showModerationNotice('ban', 'Аккаунт заблокирован', message);
});

socket.on('connect', () => {
  if (me) {
    socket.emit('register', me);
    setStatus('восстанавливаю связь…', 'wait');
  }
});

/* ================= UI ================= */

function showAuthError(message) {
  loginError.textContent = message;
  loginError.hidden = !message;
}

function setAuthMode(mode) {
  authMode = mode;
  const registering = mode === 'register';
  $('auth-title').textContent = registering ? 'Создать аккаунт' : 'Вход в Screen Call';
  $('auth-submit').textContent = registering ? 'Зарегистрироваться' : 'Войти';
  $('auth-login-tab').classList.toggle('primary', !registering);
  $('auth-login-tab').classList.toggle('ghost', registering);
  $('auth-register-tab').classList.toggle('primary', registering);
  $('auth-register-tab').classList.toggle('ghost', !registering);
  $('nick-field').hidden = !registering && !!localStorage.getItem('sc-nick');
  passwordInput.autocomplete = registering ? 'new-password' : 'current-password';
  authHint.textContent = '';
  showAuthError('');
}

async function waitForAuthResponse(promise, message, timeoutMs = 20000) {
  let timeoutId;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
      })
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
}

$('auth-login-tab').addEventListener('click', () => setAuthMode('login'));
$('auth-register-tab').addEventListener('click', () => setAuthMode('register'));

const authSubmitButton = $('auth-submit');
let authSubmitInProgress = false;

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (authSubmitInProgress) return;
  authSubmitInProgress = true;
  authSubmitButton.disabled = true;
  authSubmitButton.textContent = authMode === 'register' ? 'Создаём аккаунт…' : 'Входим…';
  showAuthError('');
  authHint.textContent = '';
  authResend.hidden = true;
  authConfirmed.hidden = true;

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const nick = cleanNick(nickInput.value);

  if (authMode === 'register' && !nick) {
    authSubmitInProgress = false;
    authSubmitButton.disabled = false;
    authSubmitButton.textContent = 'Зарегистрироваться';
    return showAuthError('Введи ник: буквы, цифры, _ и -, до 20 символов.');
  }

  if (authMode === 'register' && nick.length < 3) {
    authSubmitInProgress = false;
    authSubmitButton.disabled = false;
    authSubmitButton.textContent = 'Зарегистрироваться';
    return showAuthError('Ник должен содержать минимум 3 символа.');
  }

  try {
    if (!window.ScreenCallAuth) throw new Error('Модуль авторизации ещё загружается. Обнови страницу.');
    if (authMode === 'register') {
      localStorage.setItem('sc-nick', nick);
      await waitForAuthResponse(window.ScreenCallAuth.register(email, password), 'Firebase не ответил за 20 секунд. Проверь интернет и настройки Firebase, затем попробуй ещё раз.');
      authHint.textContent = 'Аккаунт создан. Открой письмо от Firebase и подтверди почту, затем нажми «Я подтвердил почту».';
      authResend.hidden = false;
      authConfirmed.hidden = false;
    } else {
      const credential = await waitForAuthResponse(window.ScreenCallAuth.login(email, password), 'Firebase не ответил за 20 секунд. Проверь интернет и настройки Firebase, затем попробуй ещё раз.');
      await waitForAuthResponse(credential.user.reload(), 'Firebase не смог проверить аккаунт за 20 секунд. Попробуй ещё раз.');
      if (!credential.user.emailVerified) {
        authHint.textContent = 'Почта ещё не подтверждена. Проверь входящие и папку «Спам».';
        authResend.hidden = false;
        authConfirmed.hidden = false;
        return;
      }

      let savedNick = cleanNick(localStorage.getItem('sc-nick') || '');
      if (!savedNick) {
        if (!nick || nick.length < 3) {
          authHint.textContent = 'Для первого входа укажи ник, который будут видеть друзья.';
          $('nick-field').hidden = false;
          return;
        }
        savedNick = nick;
        localStorage.setItem('sc-nick', savedNick);
      }
      me = savedNick;

      // Перед подключением явно передаём Firebase ID token в Socket.IO.
      // Это исключает гонку, когда ПК ещё не успел обновить состояние авторизации.
      const idToken = await waitForAuthResponse(credential.user.getIdToken(), 'Не удалось получить токен входа от Firebase. Попробуй ещё раз.');
      socket.auth = { token: idToken };
      if (socket.connected) socket.disconnect();
      socket.connect();
      setStatus('подключаемся…', 'wait');
      authSubmitButton.disabled = true;
      authSubmitButton.textContent = 'Подключаемся…';
    }
  } catch (error) {
    console.error('Screen Call sign-in failed:', {
      code: error?.code || 'no-code',
      message: error?.message || String(error),
      name: error?.name || 'Error'
    });
    const messages = {
      'auth/email-already-in-use': 'Этот адрес уже зарегистрирован. Переключись на «Войти».',
      'auth/invalid-email': 'Проверь адрес электронной почты.',
      'auth/weak-password': 'Пароль должен содержать минимум 6 символов.',
      'auth/invalid-credential': 'Неверная почта или пароль.',
      'auth/user-not-found': 'Аккаунт не найден.',
      'auth/wrong-password': 'Неверная почта или пароль.',
      'auth/too-many-requests': 'Слишком много попыток. Попробуй позже.',
      'auth/network-request-failed': 'Нет соединения с Firebase. Проверь интернет.',
      'auth/internal-error': 'Firebase вернул внутреннюю ошибку. Закрой приложение полностью, открой снова и повтори вход. Если ошибка останется, проверь настройки Firebase.',
      'auth/operation-not-allowed': 'В Firebase не включён вход по электронной почте и паролю.',
      'auth/invalid-api-key': 'Неверный Firebase API key в настройках приложения.',
    };
    const rawMessage = String(error?.message || 'Не удалось выполнить вход.');
    const code = String(error?.code || '');
    const fallback = rawMessage.toLowerCase() === 'internal error'
      ? 'Firebase вернул внутреннюю ошибку авторизации.'
      : rawMessage;
    showAuthError((messages[code] || fallback) + (code && !messages[code] ? ' Код: ' + code : ''));
  } finally {
    authSubmitInProgress = false;
    authSubmitButton.disabled = false;
    authSubmitButton.textContent = authMode === 'register' ? 'Зарегистрироваться' : 'Войти';
  }
});

authResend.addEventListener('click', async () => {
  try {
    await window.ScreenCallAuth.resendVerification();
    authHint.textContent = 'Письмо отправлено повторно. Проверь также папку «Спам».';
  } catch (error) {
    showAuthError(error.message || 'Не удалось отправить письмо.');
  }
});

authConfirmed.addEventListener('click', async () => {
  try {
    const user = await window.ScreenCallAuth.reloadCurrentUser();
    if (!user?.emailVerified) {
      return showAuthError('Пока не вижу подтверждения. Открой ссылку из письма и попробуй снова.');
    }
    const savedNick = cleanNick(localStorage.getItem('sc-nick') || '');
    if (!savedNick) {
      $('nick-field').hidden = false;
      return showAuthError('Введи ник для друзей и нажми «Войти».');
    }
    me = savedNick;
    socket.auth = (callback) => user.getIdToken().then((token) => callback({ token })).catch(() => callback({}));
    if (!socket.connected) socket.connect();
    setStatus('подключаемся…', 'wait');
  } catch (error) {
    showAuthError(error.message || 'Не удалось проверить почту.');
  }
});

$('auth-reset').addEventListener('click', async () => {
  const email = emailInput.value.trim();
  if (!email) return showAuthError('Сначала введи свою почту.');
  try {
    await window.ScreenCallAuth.resetPassword(email);
    authHint.textContent = 'Письмо для смены пароля отправлено.';
    showAuthError('');
  } catch (error) {
    showAuthError(error.message || 'Не удалось отправить письмо.');
  }
});

$('add-form').addEventListener('submit', (e) => {
  e.preventDefault();

  const input = $('add-input');
  const nick = cleanNick(input.value);

  if (!nick) return;

  socket.emit('add-friend', nick);

  input.value = '';
});

$('change-nick').addEventListener('click', () => {
  if (!confirm('Выйти из аккаунта Screen Call?')) {
    return;
  }

  localEnd();
  socket.disconnect();
  window.ScreenCallAuth?.logout().finally(() => location.reload());
});

acceptBtn.addEventListener('click', () => {
  if (!pendingIncoming) return;

  socket.emit('call-accept', {
    callId: pendingIncoming,
  });

  incomingBox.hidden = true;

  stopRing();
});

declineBtn.addEventListener('click', () => {
  if (pendingIncoming) {
    socket.emit('call-decline', {
      callId: pendingIncoming,
    });
  }

  pendingIncoming = null;
  incomingBox.hidden = true;

  stopRing();
});

hangupBtn.addEventListener('click', () => {
  if (call.active) {
    socket.emit('hangup');
    localEnd('Звонок завершён');
  } else if (pendingOutgoing) {
    socket.emit('call-cancel');

    pendingOutgoing = null;

    refresh();
  }
});

shareBtn.addEventListener('click', startShare);
micBtn.addEventListener('click', toggleMic);

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!selectedChat || !text) return;
  socket.emit('chat-send', { to: selectedChat, text });
  chatInput.value = '';
});

chatCloseBtn.addEventListener('click', () => {
  selectedChat = null;
  chatPanel.hidden = true;
});

chatNotificationsBtn?.addEventListener('click', enableNotifications);
notificationsSettingsBtn?.addEventListener('click', enableNotifications);

profileSettingsOpen?.addEventListener('click', openProfileSettings);
$('profile-logout-button')?.addEventListener('click', () => {
  $('profile-settings').hidden = true;
  $('change-nick')?.click();
});
profileCardOpen?.addEventListener('click', openProfileSettings);
activeCallBanner?.addEventListener('click', () => {
  // Во время исходящего вызова тоже открываем экран звонка,
  // чтобы пользователь мог отменить вызов, пока друг не ответил.
  if (!call.active && !pendingOutgoing && !groupVoice) return;
  callDrawer.hidden = !callDrawer.hidden;
});
callDrawerHome?.addEventListener('click', () => {
  callDrawer.hidden = true;
  closeWorkspace();
});
if ($('call-stage-slot') && $('call-controls-slot')) {
  const stage = document.querySelector('.stage');
  const controls = document.querySelector('.panel .block');
  if (stage) $('call-stage-slot').append(stage);
  if (controls) $('call-controls-slot').append(controls);
}
$('advent-open')?.addEventListener('click',openAdventCalendar);
$('advent-close')?.addEventListener('click',closeAdventCalendar);

adventModal?.addEventListener('click',event=>{if(event.target===adventModal)closeAdventCalendar();});
profileSettingsClose?.addEventListener('click', closeProfileSettings);
profileSettingsCancel?.addEventListener('click', closeProfileSettings);
profileSettings?.addEventListener('click', event => { if (event.target === profileSettings) closeProfileSettings(); });
avatarChoices?.addEventListener('click', event => { const button = event.target.closest('[data-avatar]'); if (!button) return; selectedProfileAvatar = button.dataset.avatar; avatarChoices.querySelectorAll('[data-avatar]').forEach(item => item.classList.toggle('selected', item === button)); setAvatarElement(profilePreviewAvatar, selectedProfileAvatar, frameChoices.querySelector('[data-frame].selected')?.dataset.frame || 'none'); });
avatarUpload?.addEventListener('change', async () => {
  const file = avatarUpload.files?.[0]; if (!file) return;
  try {
    selectedProfileAvatar = await imageFileToDataUrl(file);
    avatarChoices.querySelectorAll('[data-avatar]').forEach(item => item.classList.remove('selected'));
    setAvatarElement(profilePreviewAvatar, selectedProfileAvatar, frameChoices.querySelector('[data-frame].selected')?.dataset.frame || 'none');
    toast('Аватар загружен. Нажми «Сохранить».');
  } catch (error) { avatarUpload.value = ''; toast(error.message || 'Не удалось загрузить аватар.'); }
});
profileBackgroundUpload?.addEventListener('change', async () => {
  const file = profileBackgroundUpload.files?.[0]; if (!file) return;
  try {
    selectedProfileBackground = await imageFileToDataUrl(file);
    profileBackground.value = 'custom';
    setProfileBackground(profilePreview, selectedProfileBackground);
    toast('Фон профиля загружен. Нажми «Сохранить».');
  } catch (error) { profileBackgroundUpload.value = ''; toast(error.message || 'Не удалось загрузить фон.'); }
});
appBackgroundUpload?.addEventListener('change', async () => {
  const file = appBackgroundUpload.files?.[0];
  if (!file) { selectedAppBackground = ''; return; }
  try {
    selectedAppBackground = await imageFileToDataUrl(file);
    toast('Фон приложения загружен. Нажми «Сохранить».');
  } catch (error) { appBackgroundUpload.value = ''; toast(error.message || 'Не удалось загрузить фон приложения.'); }
});
$('app-background-remove')?.addEventListener('click', () => {
  selectedAppBackground = '';
  if (appBackgroundUpload) appBackgroundUpload.value = '';
  toast('Картинка фона будет убрана после сохранения.');
});
frameChoices?.addEventListener('click', event => {
  const button = event.target.closest('[data-frame]'); if (!button) return;
  frameChoices.querySelectorAll('[data-frame]').forEach(item => item.classList.toggle('selected', item === button));
  profilePreviewAvatar.className = `avatar-badge frame-${button.dataset.frame}`;
});
profileBackground?.addEventListener('change', () => {
  if (profileBackground.value !== 'custom') selectedProfileBackground = '';
  setProfileBackground(profilePreview, profileBackground.value === 'custom' ? (selectedProfileBackground || myProfile.background) : profileBackground.value);
});
profileSettingsForm?.addEventListener('submit', event => {
  event.preventDefault();
  const selectedAvatar = avatarChoices.querySelector('[data-avatar].selected');
  const selectedFrame = frameChoices.querySelector('[data-frame].selected');
  const background = profileBackground.value === 'custom' ? (selectedProfileBackground || myProfile.background) : profileBackground.value;
  myProfile = {
    ...myProfile,
    avatar: selectedProfileAvatar || selectedAvatar?.dataset.avatar || '🙂',
    background,
    frame: selectedFrame?.dataset.frame || 'none',
    bubbles: chatBubbleStyle.value,
    appTheme: appThemeSelect.value,
    appBackground: selectedAppBackground
  };
  applyProfileAppearance();
  profileCache.set(me, myProfile);
  socket.emit('profile-update', myProfile);
  closeProfileSettings();
});
openWorkspaceBtn.addEventListener('click',openWorkspace);
dmCallBtn?.addEventListener('click',()=>{ if(activeFriend) startCall(activeFriend); });
workspaceClose.addEventListener('click',closeWorkspace);
$('mobile-chat-back')?.addEventListener('click',()=>workspace.classList.remove('mobile-chat-open'));
dmHomeBtn.addEventListener('click',()=>{
  workspace.classList.remove('mobile-chat-open');
  workspaceMode='dm';activeGroupId=null;activeChannelId=null;activeFriend=null;
  if (dmCallBtn) dmCallBtn.hidden = true;
  workspaceTitle.textContent='Личные сообщения';workspaceChannelTitle.textContent='Выбери друга';
  workspaceSubtitle.textContent='Переписка один на один';workspaceChatInput.disabled=true;
  $('workspace-send-btn').disabled=true;leaveGroupCallBtn.hidden=true;
  renderWorkspaceNav();workspaceMessagesData=[];renderWorkspaceMessages();
});
createGroupBtn.addEventListener('click', () => {
  showActionDialog({
    title: 'Создать группу',
    label: 'Название группы',
    placeholder: 'Например: Друзья',
    maxLength: 40,
    submitText: 'Создать группу',
    onSubmit: (name) => socket.emit('group-create', { name })
  });
});
deleteGroupBtn?.addEventListener('click', () => {
  const group=groups.find(g=>g.id===activeGroupId);
  if(!group||group.owner!==me)return;
  if(confirm('Удалить группу «'+group.name+'» целиком? Все её текстовые и голосовые каналы и сообщения будут удалены у всех участников.'))socket.emit('group-delete',{groupId:group.id});
});
inviteGroupBtn.addEventListener('click', () => {
  if (!activeGroupId) return;
  showActionDialog({
    title: 'Добавить участника',
    label: 'Ник друга',
    placeholder: 'Введи ник друга',
    maxLength: 20,
    submitText: 'Добавить',
    onSubmit: (nickname) => socket.emit('group-invite', { groupId: activeGroupId, nickname })
  });
});
createChannelBtn.addEventListener('click', () => {
  if (!activeGroupId) return;
  showActionDialog({title:'Создать текстовый канал',label:'Название канала',placeholder:'Например: новости',maxLength:24,submitText:'Создать',onSubmit:(name)=>socket.emit('group-channel-create',{groupId:activeGroupId,name,type:'text'})});
});
createVoiceChannelBtn?.addEventListener('click',()=>{
  if(!activeGroupId)return;
  showActionDialog({title:'Создать голосовой канал',label:'Название голосовой комнаты',placeholder:'Например: Общение',maxLength:24,submitText:'Создать голосовой канал',onSubmit:(name)=>socket.emit('group-channel-create',{groupId:activeGroupId,name,type:'voice'})});
});
async function waitForWorkspaceAuthUser() {
  const getUser = () => window.ScreenCallAuth?.currentUser?.() || null;
  let user = getUser();
  if (user) return user;

  user = await new Promise(resolve => {
    let finished = false;
    const finish = value => {
      if (finished) return;
      finished = true;
      window.removeEventListener('screen-call-auth-state', onAuthState);
      clearTimeout(timeout);
      resolve(value || getUser());
    };
    const onAuthState = event => {
      if (event.detail) finish(event.detail);
    };
    window.addEventListener('screen-call-auth-state', onAuthState);
    const timeout = setTimeout(() => finish(getUser()), 12000);
    // Recheck after installing the listener to avoid missing a just-completed sign-in.
    if (getUser()) finish(getUser());
  });

  if (!user) throw new Error('Не удалось получить сессию входа. Обнови страницу и войди в аккаунт заново.');
  return user;
}

async function uploadWorkspaceFile(file, scopeOverride = '') {
  if (!file) return;
  const max = 1024 * 1024 * 1024;
  if (file.size < 1 || file.size > max) throw new Error('Максимальный размер файла — 1 ГБ.');
  const user = await waitForWorkspaceAuthUser();
  const scope = scopeOverride || (workspaceMode === 'dm' ? 'direct' : 'group');
  const body = { scope, name: file.name, size: file.size, contentType: file.type || 'application/octet-stream' };
  if (scope === 'direct') body.to = activeFriend;
  else { body.groupId = activeGroupId; if (scope === 'group' || scope === 'channel-avatar') body.channelId = activeChannelId; }
  const token = await user.getIdToken();
  const response = await fetch('/api/files/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Не удалось подготовить загрузку.');
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhr.open('PUT', result.url);
    Object.entries(result.headers || {}).forEach(([key, value]) => xhr.setRequestHeader(key, value));
    xhr.upload.onprogress = event => { if(event.lengthComputable && workspaceAttachBtn) workspaceAttachBtn.textContent = Math.round(event.loaded/event.total*100)+'%'; };
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('Хранилище отклонило файл: HTTP '+xhr.status));
    xhr.onerror = () => reject(new Error('Ошибка сети при загрузке файла.'));
    xhr.send(file);
  });
  if (scope === 'group-avatar' || scope === 'channel-avatar') {
    socket.emit('group-media-set', { groupId: activeGroupId, channelId: scope === 'channel-avatar' ? activeChannelId : '', key: result.key });
    return;
  }
  const attachment = { key: result.key, name: file.name, type: file.type || 'application/octet-stream', size: file.size };
  if (scope === 'direct') socket.emit('chat-send', { to: activeFriend, text: '', attachment });
  else socket.emit('group-chat-send', { groupId: activeGroupId, channelId: activeChannelId, text: '', attachment });
}
workspaceAttachBtn?.addEventListener('click', () => {
  if (!activeFriend && workspaceMode !== 'group') return toast('Сначала открой чат или текстовый канал.');
  workspaceFileInput.click();
});
workspaceFileInput?.addEventListener('change', async () => {
  const file = workspaceFileInput.files?.[0]; if (!file) return;
  workspaceAttachBtn.disabled = true; workspaceAttachBtn.textContent = '0%';
  try { await uploadWorkspaceFile(file); toast('Файл загружен и отправлен'); }
  catch(error) { toast(error.message || 'Не удалось отправить файл.'); }
  finally { workspaceAttachBtn.disabled = false; workspaceAttachBtn.textContent = '📎'; workspaceFileInput.value = ''; }
});
groupPhotoBtn?.addEventListener('click', () => chooseWorkspacePhoto('group-avatar'));
channelPhotoBtn?.addEventListener('click', () => chooseWorkspacePhoto('channel-avatar'));
function chooseWorkspacePhoto(scope) {
  const picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'image/*';
  picker.onchange = async () => { const file = picker.files?.[0]; if(!file)return; try { await uploadWorkspaceFile(file, scope); toast('Фото загружено'); } catch(error) { toast(error.message || 'Не удалось загрузить фото.'); } };
  picker.click();
}
let workspaceMessageSending = false;
workspaceChatForm.addEventListener('submit',e=>{
  e.preventDefault();
  const text=workspaceChatInput.value.trim();
  if(!text || workspaceMessageSending)return;
  if(!(workspaceMode==='dm'&&activeFriend) && !(workspaceMode==='group'&&activeGroupId&&activeChannelId))return;
  workspaceMessageSending=true;
  const sendButton=$('workspace-send-btn');
  if(sendButton)sendButton.disabled=true;
  if(workspaceMode==='dm')socket.emit('chat-send',{to:activeFriend,text});
  else socket.emit('group-chat-send',{groupId:activeGroupId,channelId:activeChannelId,text});
  workspaceChatInput.value='';
  setTimeout(()=>{workspaceMessageSending=false;if(sendButton)sendButton.disabled=!workspaceChatInput.value.trim();},900);
});
leaveGroupCallBtn.addEventListener('click',leaveGroupVoice);
groupCallLeaveBtn?.addEventListener('click',leaveGroupVoice);
groupScreenShareBtn?.addEventListener('click',startGroupScreenShare);
groupCallMicBtn?.addEventListener('click',()=>groupMicBtn.click());
groupMicBtn.addEventListener('click',()=>{
  if(!groupVoice||!micStream)return;
  micOn=!micOn;
  for(const track of micStream.getAudioTracks())track.enabled=micOn;
  groupMicBtn.textContent=micOn?'Микрофон вкл':'Микрофон выкл';
  if(groupCallMicBtn)groupCallMicBtn.textContent=groupMicBtn.textContent;
  groupMicBtn.classList.toggle('off',!micOn);if(groupCallMicBtn)groupCallMicBtn.classList.toggle('off',!micOn);
});

sysChk.addEventListener('change', () => {
  applyLocalTracks();
});

motionChk.addEventListener('change', () => {
  if (screenStream) {
    screenStream.getVideoTracks()[0].contentHint =
      motionChk.checked ? 'motion' : 'detail';
  }

  tuneSender();
});

muteBtn.addEventListener('click', () => {
  remoteAudio.muted = !remoteAudio.muted;

  muteBtn.textContent = remoteAudio.muted
    ? '🔇'
    : '🔊';
});

volumeEl.addEventListener('input', () => {
  remoteAudio.volume = Number(volumeEl.value) / 100;

  if (remoteAudio.volume > 0 && remoteAudio.muted) {
    remoteAudio.muted = false;
    muteBtn.textContent = '🔊';
  }
});

document.addEventListener('keydown', (e) => {
  if (
    e.altKey &&
    e.shiftKey &&
    e.key.toLowerCase() === 's'
  ) {
    e.preventDefault();
    startShare();
  }
});

/* ================= статистика ================= */

let prev = {
  t: 0,
  sent: 0,
  recv: 0,
  audio: 0,
};

const prettyRate = (kbps) =>
  kbps >= 1000
    ? (kbps / 1000).toFixed(1) + ' Мбит/с'
    : Math.round(kbps) + ' кбит/с';

async function pollStats() {
  if (!pc || pc.connectionState !== 'connected') {
    statsEl.textContent = '';
    return;
  }

  let out;
  let inb;
  let outAudio;
  let rtt = null;

  try {
    const report = await pc.getStats();

    report.forEach((r) => {
      const kind = r.kind || r.mediaType;

      if (r.type === 'outbound-rtp' && kind === 'video') {
        out = r;
      } else if (r.type === 'outbound-rtp' && kind === 'audio') {
        outAudio = r;
      } else if (r.type === 'inbound-rtp' && kind === 'video') {
        inb = r;
      } else if (
        r.type === 'candidate-pair' &&
        r.nominated &&
        r.currentRoundTripTime != null
      ) {
        rtt = r.currentRoundTripTime * 1000;
      }
    });
  } catch {
    return;
  }

  const now = performance.now();
  const dt = (now - prev.t) / 1000;

  const bits = [];

  if (prev.t && dt > 0) {
    if (out) {
      const kbps =
        ((out.bytesSent - prev.sent) * 8) / dt / 1000;

      if (kbps > 1) {
        bits.push('⬆ ' + prettyRate(kbps));
      }

      if (out.framesPerSecond) {
        bits.push(out.framesPerSecond + ' fps');
      }

      if (out.frameWidth) {
        bits.push(out.frameWidth + '×' + out.frameHeight);
      }
    }

    if (outAudio) {
      const kbps =
        ((outAudio.bytesSent - prev.audio) * 8) / dt / 1000;

      if (kbps > 1) {
        bits.push('🔊 ' + prettyRate(kbps));
      }
    }

    if (inb) {
      const kbps =
        ((inb.bytesReceived - prev.recv) * 8) / dt / 1000;

      if (kbps > 1) {
        bits.push('⬇ ' + prettyRate(kbps));
      }
    }
  }

  if (rtt != null) {
    bits.push('RTT ' + Math.round(rtt) + ' мс');
  }

  statsEl.textContent = bits.join(' · ');

  prev = {
    t: now,
    sent: out?.bytesSent ?? 0,
    recv: inb?.bytesReceived ?? 0,
    audio: outAudio?.bytesSent ?? 0,
  };
}

setInterval(pollStats, 1000);

/* ================= старт ================= */

const saved = cleanNick(localStorage.getItem('sc-nick') || '');
if (saved) me = saved;
$('nick-field').hidden = !!saved;
refresh();
setStatus('ожидаем входа…', 'wait');

window.addEventListener('screen-call-auth-state', async (event) => {
  const user = event.detail;
  if (!user) {
    if (socket.connected) socket.disconnect();
    overlay.hidden = false;
    return;
  }

  try {
    await user.reload();
    if (!user.emailVerified) {
      if (socket.connected) socket.disconnect();
      overlay.hidden = false;
      authHint.textContent = 'Подтверди почту по ссылке из письма, затем нажми «Я подтвердил почту».';
      authResend.hidden = false;
      authConfirmed.hidden = false;
      return;
    }

    const nick = cleanNick(localStorage.getItem('sc-nick') || '');
    if (!nick) {
      overlay.hidden = false;
      $('nick-field').hidden = false;
      return;
    }

    me = nick;
    if (!socket.connected) socket.connect();
    setStatus('подключаемся…', 'wait');
  } catch (error) {
    console.warn('Firebase session refresh failed:', error);
    overlay.hidden = false;
  }
});
