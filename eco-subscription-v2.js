(function(){
  'use strict';
  const ADMIN='nurislombekm';
  const ADMIN_URL='https://t.me/'+ADMIN;
  const DAY=86400000;
  const jsonCache=window.__ecoJsonCacheV2||(window.__ecoJsonCacheV2={});
  const $=(s,r=document)=>r.querySelector(s);
  function clean(v){return String(v||'').trim().replace(/\D/g,'')}
  function now(){return Date.now()}
  function fp(){try{return String(window.getDeviceFingerprint?.()||'').toUpperCase()}catch(e){return ''}}
  function summary(){try{return window.getDeviceSummary?.()||''}catch(e){return ''}}
  function tgId(){try{return clean(window.tgUserId||tgUserId||'')}catch(e){return clean(window.tgUserId||'')}}
  function tgName(){try{return window.tgUser||tgUser||'Гость'}catch(e){return window.tgUser||'Гость'}}
  async function fetchJsonSafeV2(url,fallback,timeout=5000,ttl=25000){
    const c=jsonCache[url]; if(c && now()-c.time<ttl)return c.data;
    const controller=new AbortController(); const t=setTimeout(()=>controller.abort(),timeout);
    try{const r=await fetch(url+(url.includes('?')?'&':'?')+'v='+now(),{cache:'no-store',signal:controller.signal}); if(!r.ok)return c?c.data:fallback; const data=await r.json(); jsonCache[url]={time:now(),data}; return data}
    catch(e){return c?c.data:fallback} finally{clearTimeout(t)}
  }
  function listRecord(list,id){
    id=clean(id); if(!list||!id)return null;
    const sources=[list.subscriptions,list.users,list.active,list];
    for(const src of sources){
      if(!src)continue;
      if(Array.isArray(src)){
        const found=src.find(x=>clean(typeof x==='object'?(x.id||x.user_id||x.telegram_id||x.uid):x)===id);
        if(found)return typeof found==='object'?found:{active:true};
      }
      if(typeof src==='object'){
        if(src[id]!==undefined||src[String(id)]!==undefined)return src[id]??src[String(id)];
        const e=Object.entries(src).find(([k])=>clean(k)===id); if(e)return e[1];
      }
    }
    return null;
  }
  function active(rec){
    if(!rec)return false; if(rec===true)return true; if(typeof rec!=='object')return false;
    if(rec.active===false || rec.status==='off' || rec.status==='blocked')return false;
    const exp=rec.expires||rec.exp||rec.until||rec.end;
    if(exp){const d=new Date(String(exp).includes('T')?exp:exp+'T23:59:59'); if(Number.isFinite(d.getTime()) && now()>d.getTime())return false;}
    return rec.active===true || rec.status==='active' || !('active' in rec);
  }
  function devicesOf(rec){
    if(!rec||typeof rec!=='object')return [];
    const raw=rec.devices||rec.fingerprints||rec.fp_list||rec.allowed_devices||rec.device||rec.fingerprint||rec.fp||[];
    const arr=Array.isArray(raw)?raw:[raw];
    return arr.map(x=>String(typeof x==='object'?(x.fp||x.fingerprint||x.device||''):x).trim().toUpperCase()).filter(Boolean);
  }
  function tierOf(rec){return (rec&&typeof rec==='object'&&(rec.tier||rec.plan||rec.level))||'Eco Pro'}
  function expOf(rec){return (rec&&typeof rec==='object'&&(rec.expires||rec.exp||rec.until||rec.end))||'без срока'}
  async function loadListsV2(){
    const fallbackSub={subscriptions:{}};
    const fallback={users:{}};
    const [subs,banned,devices]=await Promise.all([
      fetchJsonSafeV2('./subscriptions.json',fallbackSub,5000),
      fetchJsonSafeV2('./banned_users.json',fallback,5000),
      fetchJsonSafeV2('./device_locks.json',fallback,5000)
    ]);
    window.accessLists=window.accessLists||{};
    window.accessLists.subscriptions=subs||fallbackSub;
    window.accessLists.banned=banned||fallback;
    window.accessLists.devices=devices||fallback;
    window.accessLists.premium={subscriptions:{}}; // premium_users больше не источник доступа
    return window.accessLists;
  }
  window.loadLists=loadListsV2;
  function banReasonV2(id){
    const rec=listRecord(window.accessLists?.banned,id);
    if(!active(rec))return '';
    return typeof rec==='object'?(rec.reason||'Доступ заблокирован администратором.'):'Доступ заблокирован администратором.';
  }
  window.banReason=banReasonV2;
  function subRec(id){return listRecord(window.accessLists?.subscriptions,id)}
  window.getSubscriptionRecord=function(id){return subRec(id||tgId())};
  function deviceLockReasonV2(id){
    const current=fp();
    const rec=subRec(id);
    const allowed=devicesOf(rec);
    if(allowed.length && current && !allowed.includes(current)){
      return {blocked:true,reason:'Вход с другого устройства. Подписка привязана не к этому устройству.',expected:allowed.join(', ')};
    }
    const lock=listRecord(window.accessLists?.devices,id);
    if(lock&&typeof lock==='object'&&lock.active!==false){
      const expected=String(lock.fingerprint||lock.fp||'').trim().toUpperCase();
      if(expected&&current&&expected!==current)return {blocked:true,reason:lock.reason||'Вход с нового устройства заблокирован.',expected};
    }
    return {blocked:false,reason:'',expected:allowed.join(', ')};
  }
  window.deviceLockReason=function(id){const r=deviceLockReasonV2(id||tgId());return r.blocked?r.reason:''};
  function reportSuspicious(status,reason,expected){
    const key='eco_suspicious_report_'+clean(tgId())+'_'+status+'_'+fp();
    const last=Number(localStorage.getItem(key)||0);
    if(now()-last<DAY)return;
    localStorage.setItem(key,String(now()));
    window.sendDeviceControlReport?.(tgName(),tgId(),{status,reason,fingerprint:fp(),summary:summary(),expected});
  }
  function isPremiumV2(idOverride){
    const id=clean(idOverride)||tgId(); if(!id)return false;
    if(banReasonV2(id))return false;
    const rec=subRec(id); if(!active(rec))return false;
    if(deviceLockReasonV2(id).blocked)return false;
    return true;
  }
  window.hasPremium=function(id){return isPremiumV2(id)};
  window.hasAnyFullAccessNow=isPremiumV2;
  function updateBadge(){
    const el=$('#premium-badge'); if(!el)return;
    if(isPremiumV2()){
      const rec=subRec(tgId()); el.textContent='👑 '+tierOf(rec); el.classList.remove('hidden');
    }else el.classList.add('hidden');
  }
  window.updatePremiumBadge=updateBadge;
  window.refreshPremiumBadge=async function(){try{await loadListsV2()}catch(e){} updateBadge(); try{window.renderLimit?.()}catch(e){}};
  function subscriptionText(){
    return `Здравствуйте! Хочу активировать подписку Eco Pro.\nTelegram ID: ${tgId()||'-'}\nУстройство FP: ${fp()||'-'}\n${summary()}\n\nПосле оплаты добавьте меня в subscriptions.json.`;
  }
  window.copyDeviceId=function(){navigator.clipboard?.writeText(fp())};
  window.copySubscriptionData=function(){navigator.clipboard?.writeText(subscriptionText()); const e=$('#pay-error'); if(e){e.style.color='#38bdf8'; e.textContent='Данные скопированы. Отправьте их @'+ADMIN+'.'}};
  window.openSubscriptionModal=function(){
    const uid=$('#pay-user-id'); if(uid)uid.textContent=tgId()||'Откройте через Telegram Mini App';
    const dev=$('#pay-device-id'); if(dev)dev.textContent=fp()||'-';
    const pay=$('#paywall'); if(pay)pay.classList.remove('hidden');
    const sub=$('.pay-sub'); if(sub)sub.innerHTML='Для премиум-доступа напишите администратору. Новый формат активации: файл <b>subscriptions.json</b>, где подписка привязывается к Telegram ID и устройству.';
    const note=$('.pay-note'); if(note)note.innerHTML='Отправьте администратору Telegram ID и FP устройства. После добавления в <b>subscriptions.json</b> доступ активируется автоматически.';
    const e=$('#pay-error'); if(e){e.style.color='#f87171'; e.textContent='Для активации напишите @'+ADMIN+' и отправьте скопированные данные.';}
  };
  window.showPaywall=function(msg=''){window.openSubscriptionModal(); const e=$('#pay-error'); if(e&&msg){e.style.color='#f87171';e.textContent=msg}};
  window.hidePaywall=function(){$('#paywall')?.classList.add('hidden')};
  window.activateAccessCode=function(){window.openSubscriptionModal()};
  window.checkAccess=async function(showMsg=true){
    try{await loadListsV2()}catch(e){}
    const id=tgId();
    if(!id){updateBadge(); if(showMsg)window.showPaywall('Откройте сайт через Telegram Mini App, чтобы сайт увидел Telegram ID.'); return false;}
    const br=banReasonV2(id); if(br){updateBadge(); if(showMsg)window.showPaywall(br); window.sendBlockedVisitReport?.(tgName(),id,{reason:br}); return false;}
    const rec=subRec(id);
    if(!active(rec)){updateBadge(); if(showMsg)window.showPaywall('Подписка не активна. Напишите @'+ADMIN+' для активации через subscriptions.json.'); return false;}
    const dr=deviceLockReasonV2(id);
    if(dr.blocked){updateBadge(); reportSuspicious('blocked_new_device',dr.reason,dr.expected); if(showMsg)window.showPaywall(dr.reason); return false;}
    const allowed=devicesOf(rec);
    if(!allowed.length){reportSuspicious('need_bind_device','Подписка активна, но устройство ещё не привязано в subscriptions.json.',fp());}
    window.unlocked=true; updateBadge(); window.hidePaywall(); try{window.renderLimit?.()}catch(e){} return true;
  };
  window.debugSubscriptionInfo=async function(){await loadListsV2(); const id=tgId(); const rec=subRec(id); const dr=deviceLockReasonV2(id); const info={telegramId:id,fingerprint:fp(),subscription:rec,active:active(rec),deviceBlocked:dr.blocked,expected:dr.expected}; console.log('SUBSCRIPTION V2 DEBUG',info); alert('ID: '+(id||'-')+'\nFP: '+(fp()||'-')+'\nПодписка: '+(rec?'найдена':'нет')+'\nАктивна: '+(active(rec)?'да':'нет')+'\nУстройство: '+(dr.blocked?'заблокировано':'ок')+'\nРазрешено: '+(dr.expected||'-')); return info};
  window.guardedAction=async function(fn){try{window.buttonPop?.(event)}catch(e){} const ok=await (window.withOneSecondLoader?window.withOneSecondLoader(()=>window.checkAccess(true)):window.checkAccess(true)); if(ok)fn()};
  window.guardedStart=async function(mode){try{window.buttonPop?.(event)}catch(e){} const ok=await (window.withOneSecondLoader?window.withOneSecondLoader(()=>window.checkAccess(true)):window.checkAccess(true)); if(ok)window.startTest(mode)};
  document.addEventListener('DOMContentLoaded',()=>{window.refreshPremiumBadge(); const btn=$('#activate-sub-drawer span'); if(btn)btn.textContent='Активировать подписку';});
})();
