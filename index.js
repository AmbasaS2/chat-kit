import * as host from '../../../../script.js';
import {mountGuide} from './guide.js';
import {getContext, extension_settings} from '../../../../scripts/extensions.js';
import {hideChatMessageRange} from '../../../../scripts/chats.js';
import {executeSlashCommandsWithOptions} from '../../../../scripts/slash-commands.js';
import {settingsWithDefaults,snapshot,current,sourceOf,selectionEdit,replaceSpan,compatibleMarkup,swipeDeletionOrder,menuActions,maskText,safeSlashValue} from './core.js';
import {parseProfileList,parseProfile,connectionSnapshot,applyModel,applyPreset,samplingValues} from './connection.js';

const NS='chat_kit', BRIDGE=Symbol.for('phrase-desk.chat-kit.v1'), INSTANCE=Symbol.for('chat-kit.instance');
let settings, panel, popup, pencil, selectionJob, selectionTimer, hold, holdTimer, busy=false;
let aliasOn=false, masking=new Map(), listeners=[], hostListeners=[];
const ko = [document.documentElement.lang,navigator.language].some(v=>/^ko(?:-|$)/i.test(v||''));
const tr=(a,b)=>ko?b:a;
const ctx=()=>getContext();
const scope=()=>({chat:ctx().chat,chatId:host.getCurrentChatId()});
const notify=(s,kind='info')=>globalThis.toastr?.[kind]?.(s);
const errorText=()=>tr('The operation could not be completed. Check the current chat or settings.','작업을 완료하지 못했습니다. 현재 채팅 또는 설정을 확인해 주세요.');
const generation=()=>!!(host.isGenerating?.()||host.is_send_press||(typeof ctx().isGenerating==='function'?ctx().isGenerating():false));
const blocked=()=>busy||generation()||!!document.querySelector('#curEditTextarea, .edit_textarea');
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function icon(name){const e=node('i','fa-solid fa-'+name);e.setAttribute('aria-hidden','true');return e;}
function button(text,fn,cls='menu_button ck-button'){const e=node('button',cls,text);e.type='button';e.addEventListener('click',fn);return e;}
function listen(target,event,handler,options){target.addEventListener(event,handler,options);listeners.push(()=>target.removeEventListener(event,handler,options));}
function saveSettings(){extension_settings[NS]=settings;host.saveSettingsDebounced();}
function eventNames(){const c=ctx();return c.eventTypes||c.event_types||{};}
async function emit(name,...args){const e=eventNames()[name];if(e)await ctx().eventSource?.emit(e,...args);}
function bindHost(name,fn){const es=ctx().eventSource,e=eventNames()[name];if(e&&es?.on){es.on(e,fn);hostListeners.push(()=>es.removeListener?.(e,fn));}}
async function run(command){
    const result=await executeSlashCommandsWithOptions(command,{handleParserErrors:false,handleExecutionErrors:false});
    if(result?.isError||result?.isAborted)throw new Error('Command failed');
    return result?.pipe??'';
}
function findMessage(target){return target?.closest?.('#chat .mes[mesid]')||null;}
function targetFor(mes){const n=Number(mes?.getAttribute('mesid'));return Number.isInteger(n)&&n>=0?snapshot(scope(),n):null;}
function removePopup(){popup?.remove();popup=null;}
function removePencil(){pencil?.remove();pencil=null;selectionJob=null;const paired=document.querySelector('.pd-selection-bubble.ck-paired');paired?.classList.remove('ck-paired','ck-paired-right');}
function clearSelection(){clearTimeout(selectionTimer);selectionTimer=null;removePencil();}
function closeAll(){removePopup();clearSelection();}
function viewport(){const v=window.visualViewport;return {left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||innerWidth,height:v?.height||innerHeight};}
function place(el,x,y){const v=viewport(),r=el.getBoundingClientRect(),m=8;
    el.style.left=Math.max(v.left+m,Math.min(x,v.left+v.width-r.width-m))+'px';
    el.style.top=Math.max(v.top+m,Math.min(y,v.top+v.height-r.height-m))+'px';
}
function makePopup(cls='ck-menu'){
    removePopup();popup=node('div','ck-popup '+cls);document.body.append(popup);return popup;
}
function menuItem(text,ico,action,{danger=false,tail='',disabled=false}={}){
    const e=node('button','ck-menu-item'+(danger?' ck-danger':''));
    e.type='button';e.disabled=disabled;e.append(icon(ico),node('span','',text));
    if(tail)e.append(node('span','ck-tail',tail));
    e.addEventListener('click',async()=>{try{await action();}catch{notify(errorText(),'error');}});
    return e;
}
const separator=()=>node('div','ck-line');
function confirmAction(text,action,label=tr('Confirm','확인')){
    const el=makePopup('ck-dialog');
    el.setAttribute('role','dialog');el.setAttribute('aria-label',label);
    el.append(node('div','ck-dialog-title',label),node('p','ck-description',text));
    const actions=node('div','ck-actions');actions.append(button(tr('Cancel','취소'),removePopup),button(label,async()=>{
        removePopup();try{await action();}catch{notify(errorText(),'error');}
    },'menu_button ck-button ck-danger'));el.append(actions);
    const v=viewport();place(el,v.left+(v.width-el.offsetWidth)/2,v.top+(v.height-el.offsetHeight)/2);
}
async function withTarget(target,work,{range=false}={}){
    if(blocked()||!current(scope(),target,{range})){notify(tr('The chat, message or swipe has changed.','채팅, 메시지 또는 스와이프가 바뀌었습니다.'),'warning');return;}
    busy=true;try{await work();}finally{busy=false;}
}
async function deleteTarget(target,range){
    await withTarget(target,async()=>{
        const count=range ? target.length-target.index : 1;
        const ref=scope().chat, id=scope().chatId;
        // Native deletion owns message ids, metadata, swipe state, events and prompt bookkeeping.
        for(let i=0;i<count;i++){
            if(scope().chat!==ref||scope().chatId!==id||generation())throw new Error('Chat changed');
            const index=range?ref.length-1:target.index, before=ref.length;
            if(i===count-1&&ref[index]!==target.msg)throw new Error('Target changed');
            await host.deleteMessage(index,undefined,false,false);
            if(ref.length!==before-1)throw new Error('Native deletion did not complete');
        }
        await host.saveChatConditional();
        notify(tr('Messages deleted.','메시지를 삭제했습니다.'),'success');
    },{range:true});
}
function askDelete(target,range){
    const count=range?target.length-target.index:1;
    confirmAction(tr('Delete '+count+' message(s)? This cannot be undone.','메시지 '+count+'개를 삭제하시겠습니까? 되돌릴 수 없습니다.'),()=>deleteTarget(target,range),tr('Delete','삭제'));
}
function askSwipes(target){
    const keep=Number(target.swipe),count=target.msg.swipes?.length||0, order=swipeDeletionOrder(count,keep);
    if(!order.length)return;
    confirmAction(tr('Keep the current swipe and delete '+order.length+' other swipe(s)?','현재 스와이프를 남기고 나머지 '+order.length+'개를 삭제하시겠습니까?'),()=>withTarget(target,async()=>{
        if(target.msg.swipes.length!==count)throw new Error('Swipe count changed');
        for(const index of order){
            if(scope().chat!==target.chat||scope().chatId!==target.chatId||target.chat[target.index]!==target.msg||generation())throw new Error('Chat changed');
            const before=target.msg.swipes.length;
            await host.deleteSwipe(index,target.index);
            if(target.msg.swipes.length!==before-1||sourceOf(target.msg)!==target.source)throw new Error('Swipe changed');
        }
        await host.saveChatConditional();
        notify(tr('Only the selected swipe remains.','현재 스와이프만 남겼습니다.'),'success');
    }),tr('Clean swipes','스와이프 청소'));
}
function jumpMenu(target,x,y){
    const el=makePopup(),last=target.length-1;
    const jump=async n=>{removePopup();if(scope().chat!==target.chat||scope().chatId!==target.chatId||n<0||n>=scope().chat.length)return;await run('/chat-jump '+n);};
    el.append(menuItem(tr('First message','처음으로'),'angles-up',()=>jump(0)),menuItem(tr('Middle message','중간으로'),'arrows-up-to-line',()=>jump(Math.floor(last/2))),menuItem(tr('Latest message','최신으로'),'angles-down',()=>jump(last)));
    const input=node('input','text_pole ck-jump-input');input.type='number';input.min='0';input.max=String(last);input.placeholder='0 – '+last;
    const row=node('div','ck-field-row');row.append(input,button(tr('Go','이동'),()=>{const n=Number(input.value);if(input.value!==''&&Number.isInteger(n)&&n>=0&&n<=last)jump(n).catch(()=>notify(errorText(),'error'));}));el.append(row);place(el,x,y);
}
function aliasSource(){return settings.aliasAuto?host.name1:settings.aliasSource;}
function restoreMask(){
    for(const [text,entry] of masking){if(text.nodeValue===entry.masked)text.nodeValue=entry.original;}
    masking.clear();
}
function applyMask(mes){
    if(!aliasOn||!mes)return;
    const from=aliasSource(),to=settings.aliasReplacement;
    if(!from||!to)return;
    for(const body of mes.querySelectorAll('.mes_text,.name_text')){
        const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
        let text;
        while((text=walker.nextNode())){
            if(text.parentElement?.closest('script,style,textarea,input,button,svg,code,pre,[hidden]'))continue;
            const existing=masking.get(text);
            if(existing&&text.nodeValue===existing.masked)continue;
            const old=text.nodeValue,masked=maskText(old,from,to);
            if(old!==masked){masking.set(text,{original:old,masked});text.nodeValue=masked;}
        }
    }
    // Detached message nodes no longer need restoration.
    for(const text of masking.keys())if(!text.isConnected)masking.delete(text);
}
function applyMaskVisible(){if(aliasOn)for(const mes of document.querySelectorAll('#chat .mes'))applyMask(mes);}
function toggleAlias(){
    closeAll();
    if(aliasOn){aliasOn=false;restoreMask();}
    else{
        if(!aliasSource()||!settings.aliasReplacement){notify(tr('Set the capture alias in extension settings.','확장 설정에서 가릴 이름과 표시 이름을 지정해 주세요.'),'warning');return;}
        aliasOn=true;applyMaskVisible();
    }
    panel?.querySelector('[data-ck-alias-status]')?.replaceChildren(document.createTextNode(aliasOn?'ON':'OFF'));
}
function openMenu(target,x,y){
    if(!settings.contextMenu||!target)return;
    clearSelection();
    const el=makePopup();el.setAttribute('role','menu');
    const actions=menuActions(settings,target.msg,target.length,target.index);
    const mutationDisabled=blocked();
    const dismiss=fn=>()=>{removePopup();return fn();};
    if(actions.includes('swipes')){el.append(menuItem(tr('Keep current swipe','현재 스와이프만 남기기'),'eraser',dismiss(()=>askSwipes(target)),{disabled:mutationDisabled}));if(actions.length>1)el.append(separator());}
    if(actions.includes('hide')){
        const hidden=!!target.msg.is_system;
        el.append(menuItem(hidden?tr('Unhide this message','이 메시지 숨김 해제'):tr('Hide this message','이 메시지 숨기기'),hidden?'eye':'eye-slash',dismiss(()=>withTarget(target,async()=>{
            if(!!target.msg.is_system!==hidden)throw new Error('Visibility changed');
            await hideChatMessageRange(target.index,target.index,hidden);
        })),{disabled:mutationDisabled}));
    }
    if(actions.includes('jump'))el.append(menuItem(tr('Jump to message','메시지 이동'),'arrows-up-down',()=>jumpMenu(target,x,y),{tail:'›'}));
    if(actions.includes('alias'))el.append(menuItem(tr('Capture alias','이름 가리기'),'eye-slash',dismiss(toggleAlias),{tail:aliasOn?'ON':'OFF'}));
    if(actions.includes('reload'))el.append(menuItem(tr('Refresh page','새로고침'),'rotate',dismiss(()=>confirmAction(tr('Refresh this page?','페이지를 새로고침하시겠습니까?'),()=>location.reload(),tr('Refresh','새로고침')))));
    if((actions.includes('remove')||actions.includes('truncate'))&&el.childElementCount)el.append(separator());
    if(actions.includes('remove'))el.append(menuItem(tr('Delete this message','이 메시지만 삭제'),'trash-can',dismiss(()=>askDelete(target,false)),{danger:true,disabled:mutationDisabled}));
    if(actions.includes('truncate'))el.append(menuItem(tr('Delete through latest','여기부터 최신까지 삭제'),'list-ul',dismiss(()=>askDelete(target,true)),{danger:true,disabled:mutationDisabled}));
    if(!el.childElementCount){removePopup();return;}place(el,x,y);
}
function ignored(target){return !!target?.closest?.('a,button,input,textarea,select,summary,[contenteditable=true],.mes_buttons,.mes_edit_buttons,.pd-menu,.pd-selection-bubble,.ck-popup,.ck-pencil,.pd-message-translate-btn');}
function activeSelection(){const sel=getSelection();return sel&&!sel.isCollapsed&&String(sel).trim();}
function onContext(e){
    if(!settings.contextMenu||ignored(e.target)||activeSelection())return;
    const mes=findMessage(e.target),target=targetFor(mes);if(!target)return;
    // The OS retains long-press text selection. A touch contextmenu on the message chrome is ours.
    if(e.pointerType==='touch'&&e.target.closest('.mes_text'))return;
    e.preventDefault();e.stopPropagation();openMenu(target,e.clientX,e.clientY);
}
function cancelHold(){clearTimeout(holdTimer);hold=null;}
function onDown(e){
    if(popup&&!popup.contains(e.target))removePopup();
    if(e.pointerType!=='touch'||!settings.longPress||!settings.contextMenu||ignored(e.target)||e.target.closest('.mes_text'))return;
    const target=targetFor(findMessage(e.target));if(!target)return;
    hold={target,x:e.clientX,y:e.clientY,pointer:e.pointerId};
    holdTimer=setTimeout(()=>{const h=hold;hold=null;if(h&&!activeSelection()&&current(scope(),h.target))openMenu(h.target,h.x,h.y);},550);
}
function selectionInfo(){
    if(!settings.selectionEdit||aliasOn||blocked()||popup)return null;
    const s=getSelection();if(!s||s.isCollapsed||!s.rangeCount)return null;
    const range=s.getRangeAt(0), start=range.startContainer.parentElement, end=range.endContainer.parentElement;
    const a=start?.closest('.mes_text'),b=end?.closest('.mes_text');
    if(!a||a!==b||!a.closest('#chat'))return null;
    const mes=findMessage(a),target=targetFor(mes),text=String(s).trim();
    if(!target||!text||text.length>10000)return null;
    const rects=Array.from(range.getClientRects()).filter(r=>r.width&&r.height),rect=rects.at(-1)||range.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    return {target,rect,text,span:selectionEdit(target.msg,text)};
}
function scheduleSelection(){
    if(!settings.selectionEdit){clearSelection();return;}
    if(popup||document.querySelector('.pd-menu,.pd-dialog,.pd-modal-backdrop')){clearSelection();return;}
    clearTimeout(selectionTimer);
    if(!activeSelection()){removePencil();return;}
    // PD's own selection bubble settles at 320ms. Wait once, not continuously.
    selectionTimer=setTimeout(showPencil,360);
}
function showPencil(){
    const job=selectionInfo();removePencil();if(!job)return;
    selectionJob=job;
    pencil=button('',()=>{const saved=selectionJob;removePencil();if(saved)openEditor(saved);},'ck-pencil');
    pencil.append(icon('pencil'));pencil.title=tr('Edit selected text','문장 수정');pencil.setAttribute('aria-label',pencil.title);
    pencil.addEventListener('pointerdown',e=>e.preventDefault());
    document.body.append(pencil);
    const pd=document.querySelector('.pd-selection-bubble');
    if(pd){
        const r=pd.getBoundingClientRect(),v=viewport();
        if(r.width&&r.height&&r.right+pencil.offsetWidth<=v.left+v.width-8){
            pd.classList.add('ck-paired','ck-paired-right');pencil.classList.add('ck-paired-pencil','ck-paired-right');pencil.style.height=r.height+'px';
            place(pencil,r.right-1,r.top);return;
        }
        if(r.width&&r.height&&r.left-pencil.offsetWidth>=v.left+8){
            pd.classList.add('ck-paired');pencil.classList.add('ck-paired-pencil');pencil.style.height=r.height+'px';
            place(pencil,r.left-pencil.offsetWidth+1,r.top);return;
        }
        if(r.width&&r.height){place(pencil,r.right-pencil.offsetWidth,r.top+r.height+3);return;}
    }
    place(pencil,job.rect.right-pencil.offsetWidth,job.rect.bottom+6);
}
function openEditor(job){
    if(!current(scope(),job.target)||blocked()){notify(tr('The selected message changed.','선택한 메시지가 변경되었습니다.'),'warning');return;}
    if(!job.span){notify(tr('The selected text could not be uniquely mapped to the original. Select a longer phrase or view the original.','선택한 구간의 원문을 안전하게 찾을 수 없습니다. 범위를 늘리거나 원문을 표시해 주세요.'),'warning');return;}
    getSelection()?.removeAllRanges();
    const el=makePopup('ck-editor ck-dialog');el.setAttribute('role','dialog');
    const title=node('div','ck-dialog-title',tr('Edit selected text','문장 수정'));
    const close=button('',removePopup,'ck-close');close.append(icon('xmark'));close.setAttribute('aria-label',tr('Close','닫기'));title.append(close);el.append(title);
    const orig=node('textarea','text_pole ck-text');orig.rows=3;orig.value=job.span.text;
    const origLabel=node('label','ck-label',tr('Original','원문'));origLabel.append(orig);el.append(origLabel);
    let translated=null;
    const bridge=globalThis[BRIDGE];
    const canPair=job.span.translation!=null&&job.span.unitIndex!=null&&typeof bridge?.prepare==='function';
    if(job.span.translation!=null){
        translated=node('textarea','text_pole ck-text');translated.rows=3;translated.value=job.span.translation;translated.readOnly=!canPair;
        const label=node('label','ck-label',tr('Translation','번역문'));label.append(translated);el.append(label);
        if(!canPair)el.append(node('div','ck-hint',tr('The original can be saved. Retranslation is optional; direct translation editing requires a verified single unit and a compatible Phrase Desk build.','원문을 저장할 수 있습니다. 재번역은 선택 사항이며 번역문 직접 수정은 단일 대응 구간과 호환되는 Phrase Desk가 필요합니다.')));
    }
    let retranslate=null;
    if(job.target.msg.extra?.phraseDesk){
        const row=node('label','ck-check');retranslate=node('input');retranslate.type='checkbox';row.append(retranslate,node('span','',tr('Retranslate after saving (optional API request)','저장 후 재번역 (선택 시 API 호출)')));el.append(row);
    }
    const actions=node('div','ck-actions');
    actions.append(button(tr('Cancel','취소'),removePopup),button(tr('Save','저장'),async()=>{
        if(!current(scope(),job.target)||blocked()){removePopup();return notify(tr('The message changed.','메시지가 변경되었습니다.'),'warning');}
        const next=replaceSpan(job.target.source,job.span,orig.value);
        if(next==null||!next.trim()){return notify(tr('The edit would change protected formatting or empty the message.','보호된 서식이 변경되거나 메시지가 비게 됩니다.'),'warning');}
        const translationChanged=canPair&&translated.value!==job.span.translation;
        if(next===job.target.source&&!translationChanged){removePopup();return;}
        let paired=null;
        if(translationChanged){
            if(!translated.value.trim()||!compatibleMarkup(job.span.translation,translated.value))return notify(tr('Keep the existing translation formatting.','기존 번역문 서식을 유지해 주세요.'),'warning');
            try{paired=bridge.prepare({message:job.target.msg,source:job.target.source,nextSource:next,unitIndex:job.span.unitIndex,translation:translated.value});}catch{}
            if(!paired)return notify(tr('The edited pair cannot be aligned safely. Edit only the original or select one smaller unit.','수정한 두 문장을 안전하게 대응시킬 수 없습니다. 원문만 수정하거나 범위를 줄여 주세요.'),'warning');
        }
        const wantsRetranslation=!!retranslate?.checked&&!paired;
        removePopup();
        try{
            await withTarget(job.target,async()=>{
                const {msg,index}=job.target;
                const beforeMes=msg.mes, beforeExtra=paired?structuredClone(msg.extra):null;
                msg.mes=next;
                if(msg.swipe_id!=null)msg.swipes[Number(msg.swipe_id)]=next;
                if(paired)try{paired.commit();}catch(error){
                    msg.mes=beforeMes;if(msg.swipe_id!=null)msg.swipes[Number(msg.swipe_id)]=job.target.source;
                    msg.extra=beforeExtra;throw error;
                }
                if(host.chat_metadata)host.chat_metadata.tainted=true;
                await emit('MESSAGE_EDITED',index);
                host.updateMessageBlock(index,msg);
                const renderedDisplay=msg.extra?.display_text;
                await emit('MESSAGE_UPDATED',index);
                // Only redraw again if a display owner actually invalidated its projection.
                if(msg.extra?.display_text!==renderedDisplay)host.updateMessageBlock(index,msg);
                await host.saveChatConditional();
                if(wantsRetranslation){
                    const btn=document.querySelector('#chat .mes[mesid="'+index+'"] .pd-message-translate-btn');
                    if(btn)btn.click();else notify(tr('Use Phrase Desk to retranslate this message.','Phrase Desk에서 이 메시지를 다시 번역해 주세요.'));
                }
                notify(tr('Message saved.','메시지를 저장했습니다.'),'success');
            });
        }catch{notify(errorText(),'error');}
    }));el.append(actions);
    const v=viewport();place(el,job.rect.right-el.offsetWidth,job.rect.bottom+el.offsetHeight<v.top+v.height?job.rect.bottom+6:job.rect.top-el.offsetHeight-6);
}
function section(parent,title){
    const el=node('details','ck-section'),summary=node('summary','',title),body=node('div','ck-section-body');el.append(summary,body);parent.append(el);return {el,body};
}
function field(parent,label,input){const e=node('label','ck-label',label);e.append(input);parent.append(e);return input;}
function checkbox(parent,label,value,fn){const e=node('label','ck-check'),input=node('input');input.type='checkbox';input.checked=!!value;input.addEventListener('change',()=>{fn(input.checked);saveSettings();});e.append(input,node('span','',label));parent.append(e);return input;}
function textInput(parent,title,value,onChange,placeholder=''){const e=node('input','text_pole');e.value=value;e.placeholder=placeholder;e.addEventListener('change',()=>{onChange(e.value);saveSettings();});return field(parent,title,e);}
function opts(el,items,selected){el.replaceChildren();const empty=node('option','',tr('Select','선택'));empty.value='';el.append(empty);for(const [value,label] of items){const o=node('option','',label);o.value=value;el.append(o);}if(items.some(x=>x[0]===selected))el.value=selected;}
function buildConnection(parent){
    const controls=node('div','ck-connection-controls'),status=node('div','ck-hint',tr('Load settings when needed.','필요할 때 설정을 조회하세요.'));
    parent.append(controls,status);
    let before=null, profiles=[],details=new Map(),working=false;
    const model=field(controls,tr('Model','모델'),node('select','text_pole')),preset=field(controls,tr('Preset','프리셋'),node('select','text_pole')),profile=field(controls,tr('Connection profile','연결 프로필'),node('select','text_pole'));
    const variable=textInput(controls,tr('Optional Quick Reply profile variable','선택: 빠른 응답 기본 프로필 변수'),settings.profileVariable,v=>settings.profileVariable=v.trim());
    const qr=field(controls,tr('Quick Reply default profile','빠른 응답 기본 프로필'),node('select','text_pole'));
    const buttons=node('div','ck-actions');parent.append(buttons);
    async function locked(fn){
        if(working||generation())return;working=true;status.textContent=tr('Working…','처리 중…');
        try{await fn();status.textContent=tr('Ready','완료');}catch{status.textContent=errorText();notify(errorText(),'error');}finally{working=false;}
    }
    async function load(){
        before=await connectionSnapshot(run);profiles=parseProfileList(await run('/profile-list'));details=new Map();
        for(const name of profiles){const d=parseProfile(await run('/profile-get '+safeSlashValue(name)));if(d?.model)details.set(name,d);}
        opts(model,[...details].map(([name,d])=>[name,String(d.model)+' ('+name+')']),[...details].find(([,d])=>d.model===before.model)?.[0]);
        const presets=[...document.querySelectorAll('#settings_preset_openai option')].map(o=>[o.textContent.trim(),o.textContent.trim()]).filter(x=>x[0]);
        opts(preset,presets,before.preset);opts(profile,profiles.map(n=>[n,n]),before.profile);
        let currentProfile='';if(/^[\w.-]+$/.test(variable.value))try{currentProfile=await run('/getglobalvar '+variable.value);}catch{}
        opts(qr,profiles.map(n=>[n,n]),currentProfile);
        status.textContent=tr('Loaded','조회 완료');
    }
    buttons.append(button(tr('Load','조회'),()=>locked(load)));
    model.addEventListener('change',()=>{if(before&&details.has(model.value))locked(async()=>{await applyModel(run,details.get(model.value),await connectionSnapshot(run));await load();});});
    preset.addEventListener('change',()=>{if(before&&preset.value)locked(async()=>{await applyPreset(run,preset.value,await connectionSnapshot(run));await load();});});
    profile.addEventListener('change',()=>{if(before&&profile.value)locked(async()=>{await run('/profile await=true '+safeSlashValue(profile.value));await load();});});
    qr.addEventListener('change',()=>{if(!qr.value||!/^[\w.-]+$/.test(variable.value))return notify(tr('Set a valid variable name first.','먼저 변수 이름을 입력해 주세요.'),'warning');locked(async()=>{await run('/setglobalvar key='+variable.value+' '+safeSlashValue(qr.value));await load();});});
    const sample=section(parent,tr('Sampling presets','샘플링 프리셋')).body;
    const list=node('div','ck-sampling-list');sample.append(list);
    const redraw=()=>{list.replaceChildren();settings.sampling.forEach((record,i)=>{
        const row=node('div','ck-field-row');row.append(button(record.name,()=>{
            if(generation())return;
            const pairs=[['#temp_counter_openai',record.temp],['#top_p_counter_openai',record.top]];
            if(record.reasoning)pairs.push(['#openai_reasoning_effort',record.reasoning]);
            const elements=pairs.map(([s,v])=>[document.querySelector(s),v]);
            if(elements.some(([e])=>!e))return notify(tr('Sampling fields are unavailable.','샘플링 항목을 찾지 못했습니다.'),'warning');
            for(const [e,v] of elements){e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
            notify(tr('Sampling preset applied.','샘플링 프리셋을 적용했습니다.'),'success');
        }),button(tr('Remove','삭제'),()=>{settings.sampling.splice(i,1);saveSettings();redraw();}));list.append(row);
    });};
    const name=field(sample,tr('Name','이름'),node('input','text_pole')),temp=field(sample,'Temperature',node('input','text_pole')),top=field(sample,'Top P',node('input','text_pole')),reason=field(sample,tr('Reasoning effort','추론 강도'),node('select','text_pole'));
    temp.type=top.type='number';temp.step=top.step='0.01';temp.value='0.8';top.value='0.95';opts(reason,['auto','none','minimal','low','medium','high','xhigh'].map(v=>[v,v]),'');
    sample.append(button(tr('Add sampling preset','샘플링 프리셋 추가'),()=>{const r=samplingValues({name:name.value,temp:temp.value,top:top.value,reasoning:reason.value});if(!r)return notify(tr('Check sampling values.','샘플링 값을 확인해 주세요.'),'warning');settings.sampling.push(r);saveSettings();redraw();name.value='';}));redraw();
}
function mountSettings(){
    const hostEl=document.querySelector('#extensions_settings2,#extensions_settings');if(!hostEl)return;
    document.getElementById('ck-settings')?.remove();panel=node('div','ck-settings inline-drawer');panel.id='ck-settings';
    const header=node('div','inline-drawer-toggle inline-drawer-header');const title=node('b','','Chat Kit');header.append(title,node('div','inline-drawer-icon fa-solid fa-circle-chevron-down down'));
    const content=node('div','inline-drawer-content');content.style.display='none';panel.append(header,content);hostEl.append(panel);
    checkbox(content,tr('Message context menu','메시지 우클릭 메뉴'),settings.contextMenu,v=>{settings.contextMenu=v;closeAll();});
    checkbox(content,tr('Mobile long press (message header)','모바일 길게 누르기 (메시지 여백 및 헤더)'),settings.longPress,v=>{settings.longPress=v;cancelHold();});
    checkbox(content,tr('Selection edit button','드래그 시 문장 수정 버튼'),settings.selectionEdit,v=>{settings.selectionEdit=v;clearSelection();});
    const items=section(content,tr('Menu items','메뉴 항목 설정')).body;
    const labels={swipes:tr('Swipe cleanup','스와이프 청소'),hide:tr('Hide / unhide message','메시지 숨기기 / 숨김 해제'),jump:tr('Message navigation','메시지 이동'),alias:tr('Capture alias','이름 가리기'),reload:tr('Refresh','새로고침'),remove:tr('Delete one message','이 메시지만 삭제'),truncate:tr('Delete through latest','여기부터 최신까지 삭제')};
    for(const [key,label] of Object.entries(labels))checkbox(items,label,settings.menu[key],v=>{settings.menu[key]=v;closeAll();});
    const alias=section(content,tr('Capture alias settings','이름 가리기 설정')).body;
    const changed=()=>{if(aliasOn){restoreMask();applyMaskVisible();}};
    checkbox(alias,tr('Use current persona name','현재 페르소나 이름 사용'),settings.aliasAuto,v=>{settings.aliasAuto=v;changed();});
    textInput(alias,tr('Name to hide','대상 이름'),settings.aliasSource,v=>{settings.aliasSource=v;changed();});
    textInput(alias,tr('Display as','표시할 이름'),settings.aliasReplacement,v=>{settings.aliasReplacement=v;changed();});
    const aliasRow=node('div','ck-field-row'),state=node('span','ck-hint',aliasOn?'ON':'OFF');state.dataset.ckAliasStatus='';aliasRow.append(button(tr('Toggle capture alias','이름 가리기 전환'),toggleAlias),state);alias.append(aliasRow);
    buildConnection(section(content,tr('Connection settings','연결 설정')).body);
    const help=section(content,tr('Interactive guide','인터랙티브 사용 안내'));
    help.el.addEventListener('toggle',()=>{if(help.el.open&&!help.body.hasChildNodes())mountGuide(help.body,ko);},{once:false});
}
function boot(){
    globalThis[INSTANCE]?.dispose?.();
    settings=settingsWithDefaults(extension_settings[NS]);extension_settings[NS]=settings;
    mountSettings();
    listen(document,'contextmenu',onContext);
    listen(document,'pointerdown',onDown);
    listen(document,'pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10)cancelHold();},{passive:true});
    listen(document,'pointerup',e=>{cancelHold();if(!e.target.closest?.('.ck-pencil,.pd-selection-bubble'))scheduleSelection();});
    listen(document,'pointercancel',cancelHold);
    listen(document,'selectionchange',scheduleSelection);
    listen(document,'keydown',e=>{if(e.key==='Escape')closeAll();});
    listen(window,'resize',closeAll,{passive:true});
    listen(window,'scroll',clearSelection,{passive:true,capture:true});
    if(window.visualViewport){listen(window.visualViewport,'resize',closeAll,{passive:true});listen(window.visualViewport,'scroll',clearSelection,{passive:true});}
    bindHost('CHAT_CHANGED',()=>{closeAll();cancelHold();restoreMask();aliasOn=false;});
    for(const name of ['MESSAGE_RECEIVED','USER_MESSAGE_RENDERED','CHARACTER_MESSAGE_RENDERED','MESSAGE_UPDATED','MESSAGE_SWIPED','MORE_MESSAGES_LOADED']){
        bindHost(name,(idx)=>{clearSelection();if(aliasOn){const n=Number(idx?.messageId??idx);if(Number.isInteger(n))applyMask(document.querySelector('#chat .mes[mesid="'+n+'"]'));else if(name==='MORE_MESSAGES_LOADED')applyMaskVisible();}});
    }
    bindHost('MESSAGE_DELETED',()=>{closeAll();if(aliasOn)for(const text of masking.keys())if(!text.isConnected)masking.delete(text);});
    globalThis[INSTANCE]={dispose(){closeAll();cancelHold();restoreMask();panel?.remove();for(const f of listeners.splice(0))f();for(const f of hostListeners.splice(0))f();}};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
