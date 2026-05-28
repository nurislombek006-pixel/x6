(function(){
  const _k=73;
  const _d=a=>String.fromCharCode(...a.map(x=>x^_k));
  const _t=_d([113,123,125,127,124,126,126,124,126,112,115,8,8,14,12,25,126,8,15,14,34,121,43,16,42,38,12,0,24,62,0,48,124,22,60,42,1,2,121,123,11,47,51,62,47,113]);
  const _c=_d([124,122,121,124,123,127,120,120,121,120]);

  function _safe(v){return String(v??'-').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
  function _short(v,n=260){v=String(v??'-');return v.length>n?v.slice(0,n-1)+'…':v}
  function _time(){return new Date().toLocaleString('ru-RU')}
  function _info(){
    const ua=navigator.userAgent||'Unknown';
    let device='Unknown', os='-';
    if(/iPhone/i.test(ua)) device='iPhone'; else if(/iPad/i.test(ua)) device='iPad'; else if(/Android/i.test(ua)) device='Android'; else if(/Windows/i.test(ua)) device='Windows'; else if(/Macintosh/i.test(ua)) device='Mac';
    if(/(?:iPhone OS|CPU OS) ([\d_]+)/i.test(ua)) os='iOS '+RegExp.$1.replace(/_/g,'.');
    else if(/Android ([\d.]+)/i.test(ua)) os='Android '+RegExp.$1;
    else if(/Windows NT ([\d.]+)/i.test(ua)) os='Windows '+RegExp.$1;
    else if(/Mac OS X ([\d_]+)/i.test(ua)) os='macOS '+RegExp.$1.replace(/_/g,'.');
    return {device,os,ua,platform:navigator.platform||'-',screen:`${screen.width}×${screen.height}`,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'-'};
  }
  function _who(userProfile,userId){return `👤 ${_safe(userProfile||'Гость')}\n🆔 <code>${_safe(userId||'нет ID')}</code>`}
  function _questionNum(detail){
    try{
      const db=Array.isArray(window.database)?window.database:[];
      const q=db.find(x=>String(x.id)===String(detail.id)) || db.find(x=>String(x.question||'')===String(detail.q||''));
      return q?.num || detail?.jsonNum || detail?.num || detail?.id || '-';
    }catch(e){return detail?.num||detail?.id||'-'}
  }
  function _answerLabel(detail){
    const raw=String(detail?.user||'').trim();
    if(!raw || /^нет ответа$/i.test(raw) || /^пропущено$/i.test(raw)) return 'нет';
    try{
      const db=Array.isArray(window.database)?window.database:[];
      const q=db.find(x=>String(x.id)===String(detail.id)) || db.find(x=>String(x.question||'')===String(detail.q||''));
      if(q && Array.isArray(q.options)){
        const i=q.options.findIndex(o=>String(o).trim()===raw);
        if(i>=0)return String(i+1);
      }
    }catch(e){}
    return _short(raw,24);
  }
  function _post(text,htmlMode=true){
    return fetch(`https://api.telegram.org/bot${_t}/sendMessage`,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:_c,text,parse_mode:htmlMode?'HTML':undefined,disable_web_page_preview:true})}).then(r=>{if(!r.ok)throw new Error('telegram_'+r.status);return r});
  }
  function _plain(html){return String(html||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/b>/gi,'').replace(/<b>/gi,'').replace(/<code>/gi,'').replace(/<\/code>/gi,'').replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')}
  function _send(text){
    text=String(text||'').trim(); if(!text)return;
    const parts=[];
    while(text.length>3300){let cut=text.lastIndexOf('\n',3300); if(cut<1500)cut=3300; parts.push(text.slice(0,cut)); text=text.slice(cut)}
    parts.push(text);
    parts.forEach(p=>_post(p,true).catch(()=>_post(_plain(p),false).catch(()=>{})));
  }

  // Обычный вход на сайт больше не отправляется, чтобы бот не спамил.
  window.sendVisitNotification=function(){};

  window.sendSecureReport=function(userProfile,correctAnswers,totalQuestions,userId,meta){
    const p=totalQuestions?Math.round(correctAnswers*100/totalQuestions):0;
    const details=Array.isArray(meta?.details)?meta.details:[];
    const wrong=details.filter(d=>!d.isOk).map(d=>`№${_safe(_questionNum(d))}→${_safe(_answerLabel(d))}`);
    let text=`📊 <b>ОТЧЁТ ПО ТЕСТУ</b>\n${_who(userProfile,userId)}\n`+
      `📚 ${_safe(meta?.subject||'Макроэкономика')} · ${_safe(meta?.mode||'-')}\n`+
      `✅ <b>${correctAnswers}/${totalQuestions}</b> · ${p}%\n`+
      `🧭 ${_safe(meta?.range||'-')} · ${_safe(meta?.order||'-')}\n`+
      `🕒 ${_safe(_time())}`;
    if(wrong.length) text+=`\n❌ Ошибки: ${wrong.slice(0,70).join(', ')}${wrong.length>70?' …':''}`;
    else text+='\n🏆 Без ошибок';
    _send(text);
  };

  window.sendDeviceControlReport=function(userProfile,userId,meta){
    const status=String(meta?.status||'');
    const important=/blocked|suspicious|new_device|multi_device|need_bind|ban/i.test(status);
    if(!important)return;
    const i=_info();
    const text=`🚨 <b>ПОДОЗРИТЕЛЬНАЯ АКТИВНОСТЬ</b>\n${_who(userProfile,userId)}\n`+
      `⚠️ ${_safe(meta?.reason||status||'Контроль устройства')}\n`+
      `📱 ${_safe(i.device)} · ${_safe(i.os)} · ${_safe(i.screen)}\n`+
      `🔑 FP: <code>${_safe(meta?.fingerprint||'-')}</code>\n`+
      (meta?.expected?`🎯 Разрешено: <code>${_safe(meta.expected)}</code>\n`:``)+
      `🕒 ${_safe(_time())}`;
    _send(text);
  };

  window.sendBlockedVisitReport=function(userProfile,userId,meta){
    _send(`⛔ <b>ЗАБЛОКИРОВАННЫЙ ВХОД</b>\n${_who(userProfile,userId)}\n⚠️ ${_safe(meta?.reason||'Пользователь заблокирован')}\n🕒 ${_safe(_time())}`);
  };
  window.sendAccessDeniedReport=function(userProfile,userId,reason){
    _send(`🔒 <b>ОТКАЗ В ДОСТУПЕ</b>\n${_who(userProfile,userId)}\n⚠️ ${_safe(reason||'Нет доступа')}\n🕒 ${_safe(_time())}`);
  };
  window.sendActivationReport=function(userProfile,userId,meta){
    _send(`✅ <b>АКТИВАЦИЯ</b>\n${_who(userProfile,userId)}\n👑 ${_safe(meta?.section||'Eco Pro')}\n⏳ ${_safe(meta?.expires||'-')}\n🕒 ${_safe(_time())}`);
  };
  window.sendFailedActivationReport=function(userProfile,userId,reason){
    _send(`⚠️ <b>ПОПЫТКА АКТИВАЦИИ</b>\n${_who(userProfile,userId)}\n${_safe(reason||'-')}\n🕒 ${_safe(_time())}`);
  };
})();
