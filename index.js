import * as host from '../../../../script.js';
import {getContext, extension_settings} from '../../../../scripts/extensions.js';
import {hideChatMessageRange} from '../../../../scripts/chats.js';
import {executeSlashCommandsWithOptions} from '../../../../scripts/slash-commands.js';
import {settingsWithDefaults,snapshot,current,sourceOf,selectionEdit,replaceSpan,compatibleMarkup,swipeDeletionOrder,menuActions,maskText,safeSlashValue,manualSpan} from './core.js';
import {parseProfileList,parseProfile,connectionSnapshot,applyModel,applyPreset,samplingValues} from './connection.js';

const NS='chat_kit', BRIDGE=Symbol.for('phrase-desk.chat-kit.v1'), PD_SYNC=Symbol.for('phrase-desk.selection-sync.v1'), CK_SYNC=Symbol.for('chat-kit.selection-ready.v1'), INSTANCE=Symbol.for('chat-kit.instance');
let settings, panel, popup, pencil, selectionJob, selectionTimer, hold, holdTimer, busy=false;
let aliasOn=false, masking=new Map(), listeners=[], hostListeners=[], popupAnchor=null, pairedBubble=null;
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
function removePopup(){popup?.remove();popup=null;popupAnchor=null;}
function removePencil(){pencil?.remove();pencil=null;selectionJob=null;pairedBubble?.classList.remove('ck-paired','ck-paired-right');pairedBubble=null;}
function clearSelection(){clearTimeout(selectionTimer);selectionTimer=null;removePencil();}
function closeAll(){removePopup();clearSelection();}
function viewport(){const v=window.visualViewport;return {left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||innerWidth,height:v?.height||innerHeight};}
function place(el,x,y){
    const v=viewport(),m=8;
    el.style.setProperty('--ck-max-width',Math.max(0,v.width-m*2)+'px');
    el.style.setProperty('--ck-max-height',Math.max(0,v.height-m*2)+'px');
    const r=el.getBoundingClientRect();
    el.style.left=Math.max(v.left+m,Math.min(x,v.left+v.width-r.width-m))+'px';
    el.style.top=Math.max(v.top+m,Math.min(y,v.top+v.height-r.height-m))+'px';
    if(el===popup)popupAnchor={x,y};
}
function repositionPopup(){
    if(popup&&popupAnchor){if(popupAnchor.center)placeEditor(popup);else place(popup,popupAnchor.x,popupAnchor.y);}
    clearSelection();
}
function makePopup(cls='ck-menu'){
    removePopup();popup=node('div','ck-popup '+cls);document.body.append(popup);return popup;
}
function menuItem(text,ico,action,{danger=false,tail='',disabled=false,submenu=false}={}){
    const e=node('button','ck-menu-item'+(danger?' ck-danger':''));
    e.type='button';e.disabled=disabled;
    if(ico)e.append(icon(ico));
    e.append(node('span','ck-menu-label',text));
    if(tail)e.append(node('span','ck-tail',tail));
    if(submenu){const chevron=icon('chevron-right');chevron.classList.add('ck-chevron');e.append(chevron);}
    e.addEventListener('click',async()=>{try{await action();}catch{notify(errorText(),'error');}});
    return e;
}
function panelHeader(el,title,back){
    const bar=node('div','ck-dialog-title');
    if(back){const backButton=button('',back,'ck-close');backButton.append(icon('chevron-left'));backButton.setAttribute('aria-label',tr('Back','뒤로'));bar.append(backButton);}
    bar.append(node('span','ck-panel-title',title));
    const close=button('',removePopup,'ck-close');close.append(icon('xmark'));close.setAttribute('aria-label',tr('Close','닫기'));bar.append(close);el.append(bar);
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
    panelHeader(el,tr('Jump to chat position','채팅 바로가기'),()=>openMenu(target,x,y));
    const jump=async n=>{removePopup();if(scope().chat!==target.chat||scope().chatId!==target.chatId||n<0||n>=scope().chat.length)return;await run('/chat-jump '+n);};
    el.append(menuItem(tr('First message','처음'),'angles-up',()=>jump(0)),menuItem(tr('Middle message','중간'),'arrows-up-down',()=>jump(Math.floor(last/2))),menuItem(tr('Latest message','최신'),'angles-down',()=>jump(last)));
    const input=node('input','text_pole ck-jump-input');input.type='number';input.min='0';input.max=String(last);input.placeholder='0 – '+last;input.setAttribute('aria-label',tr('Message number','메시지 번호'));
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
function applyAliasState(active){
    restoreMask();aliasOn=!!active;
    if(aliasOn)applyMaskVisible();
}
function aliasMenu(target,x,y){
    const el=makePopup('ck-dialog ck-compact-panel');
    panelHeader(el,tr('Capture alias','이름 가리기'),()=>openMenu(target,x,y));
    const from=node('input','text_pole'),to=node('input','text_pole');
    from.value=aliasSource()||'';to.value=settings.aliasReplacement||'user';
    field(el,tr('Name to hide','대상 이름'),from);field(el,tr('Display as','표시할 이름'),to);
    const actions=node('div','ck-actions');
    if(aliasOn)actions.append(button(tr('Unmask','해제'),()=>{applyAliasState(false);removePopup();}));
    actions.append(button(tr('Apply','적용'),()=>{
        const source=from.value.trim(),replacement=to.value.trim();
        if(!source||!replacement)return notify(tr('Enter both names.','이름을 입력해 주세요.'),'warning');
        settings.aliasAuto=source===host.name1;settings.aliasSource=settings.aliasAuto?'':source;settings.aliasReplacement=replacement;
        saveSettings();applyAliasState(true);removePopup();
    }));el.append(actions);place(el,x,y);
}
function openMenu(target,x,y){
    if(!settings.contextMenu||!target)return;
    clearSelection();
    const el=makePopup();el.setAttribute('role','menu');
    const actions=menuActions(settings,target.msg,target.length,target.index);
    const mutationDisabled=blocked();
    const dismiss=fn=>()=>{removePopup();return fn();};
    if(actions.includes('swipes'))el.append(menuItem(tr('Clean swipes','스와이프 청소'),'eraser',dismiss(()=>askSwipes(target)),{disabled:mutationDisabled}));
    if(actions.includes('hide')){
        const hidden=!!target.msg.is_system;
        el.append(menuItem(hidden?tr('Unhide','숨김 해제'):tr('Hide','숨기기'),hidden?'eye':'eye-slash',dismiss(()=>withTarget(target,async()=>{
            if(!!target.msg.is_system!==hidden)throw new Error('Visibility changed');
            await hideChatMessageRange(target.index,target.index,hidden);
        })),{disabled:mutationDisabled}));
    }
    if(actions.includes('jump'))el.append(menuItem(tr('Jump to chat position','채팅 바로가기'),'arrows-up-down',()=>jumpMenu(target,x,y),{submenu:true}));
    if(actions.includes('alias'))el.append(menuItem(tr('Capture alias','이름 가리기'),'eye-slash',()=>aliasMenu(target,x,y),{tail:aliasOn?tr('On','사용 중'):'',submenu:true}));
    if(actions.includes('connection'))el.append(menuItem(tr('Connection settings','연결 설정'),'plug',()=>connectionMenu(target,x,y),{submenu:true}));
    if(actions.includes('reload'))el.append(menuItem(tr('Refresh','새로고침'),'rotate',dismiss(()=>confirmAction(tr('Refresh this page?','페이지를 새로고침하시겠습니까?'),()=>location.reload(),tr('Refresh','새로고침')))));
    if((actions.includes('remove')||actions.includes('truncate'))&&el.childElementCount)el.append(separator());
    if(actions.includes('remove'))el.append(menuItem(tr('Delete this message','이 메시지만 삭제'),'trash-can',dismiss(()=>askDelete(target,false)),{danger:true,disabled:mutationDisabled}));
    if(actions.includes('truncate'))el.append(menuItem(tr('Delete through latest','최신까지 삭제'),'scissors',dismiss(()=>askDelete(target,true)),{danger:true,disabled:mutationDisabled}));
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
    if(e.target.closest?.('.pd-selection-bubble'))clearSelection();
    if(popup&&!popup.contains(e.target))removePopup();
    if(e.pointerType!=='touch'||!settings.longPress||!settings.contextMenu||ignored(e.target)||e.target.closest('.mes_text'))return;
    const target=targetFor(findMessage(e.target));if(!target)return;
    hold={target,x:e.clientX,y:e.clientY,pointer:e.pointerId};
    holdTimer=setTimeout(()=>{const h=hold;hold=null;if(h&&!activeSelection()&&current(scope(),h.target))openMenu(h.target,h.x,h.y);},550);
}
function selectionInfo(){
    if(!settings.selectionEdit||aliasOn||blocked()||popup)return null;
    const s=getSelection();if(!s||s.isCollapsed||!s.rangeCount)return null;
    const range=s.getRangeAt(0),element=n=>n.nodeType===1?n:n.parentElement,start=element(range.startContainer),end=element(range.endContainer);
    const a=start?.closest('.mes_text'),b=end?.closest('.mes_text');
    if(!a||a!==b||!a.closest('#chat'))return null;
    const mes=findMessage(a),target=targetFor(mes),text=String(s).trim();
    if(!target||!text||text.length>10000)return null;
    const rects=Array.from(range.getClientRects()).filter(r=>r.width&&r.height),rect=rects.at(-1)||range.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    let context=null;
    try{
        const before=document.createRange(),after=document.createRange();
        before.selectNodeContents(a);before.setEnd(range.startContainer,range.startOffset);
        after.selectNodeContents(a);after.setStart(range.endContainer,range.endOffset);
        context={before:before.toString().slice(-160),after:after.toString().slice(0,160)};
    }catch{}
    return {target,rect,text,context,range:range.cloneRange()};
}
function sameRange(a,b){
    return !!a&&!!b&&a.startContainer===b.startContainer&&a.endContainer===b.endContainer&&a.startOffset===b.startOffset&&a.endOffset===b.endOffset;
}
function scheduleSelection(){
    if(!settings.selectionEdit||popup||document.querySelector('.pd-menu,.pd-dialog,.pd-modal-backdrop')){clearSelection();return;}
    clearTimeout(selectionTimer);
    if(!activeSelection()){removePencil();return;}
    // If integrated Phrase Desk is present, its settled selection event draws
    // our adjacent control synchronously, before the browser paints. The
    // one-shot fallback covers disabled/older PD and selections it doesn't use.
    const delay=globalThis[PD_SYNC]?420:globalThis[BRIDGE]?340:110;
    const live=getSelection();
    if(pencil&&selectionJob&&live?.rangeCount&&sameRange(selectionJob.range,live.getRangeAt(0))&&(!pairedBubble||pairedBubble.isConnected))return;
    selectionTimer=setTimeout(()=>showPencil(),delay);
}
function showPencil(pdOverride){
    const job=selectionInfo();
    if(!job){removePencil();return;}
    const pd=pdOverride===undefined?document.querySelector('.pd-selection-bubble'):pdOverride;
    if(pairedBubble&&pairedBubble!==pd){pairedBubble.classList.remove('ck-paired','ck-paired-right');pairedBubble=null;}
    if(!pencil){
        pencil=button('',()=>{
            const saved=selectionJob;removePencil();
            if(saved){saved.span=selectionEdit(saved.target.msg,saved.text,saved.context);openEditor(saved);}
        },'ck-pencil');
        pencil.append(icon('pencil'));pencil.title=tr('Edit selected text','문장 수정');pencil.setAttribute('aria-label',pencil.title);
        pencil.addEventListener('pointerdown',e=>e.preventDefault());
        document.body.append(pencil);
    }
    // Reuse the exact selection control; do not tear down and repaint it.
    selectionJob=job;
    pencil.classList.remove('ck-paired-pencil','ck-paired-right');
    for(const name of ['width','height','bg','ink','radius','shadow'])pencil.style.removeProperty('--ck-pencil-'+name);
    if(pd?.isConnected){
        const r=pd.getBoundingClientRect(),v=viewport(),gap=3;
        if(r.width&&r.height){
            // Match Aa's rendered theme and size once, without restyling Aa or
            // watching for changes. Independent compact buttons remain legible.
            const style=getComputedStyle(pd);
            pencil.style.setProperty('--ck-pencil-width',r.width+'px');
            pencil.style.setProperty('--ck-pencil-height',r.height+'px');
            pencil.style.setProperty('--ck-pencil-bg',style.background);
            pencil.style.setProperty('--ck-pencil-ink',style.color);
            pencil.style.setProperty('--ck-pencil-radius',style.borderRadius);
            pencil.style.setProperty('--ck-pencil-shadow',style.boxShadow);
            const width=r.width;
            pairedBubble=pd;pd.classList.remove('ck-paired','ck-paired-right');
            pencil.classList.add('ck-paired-pencil');
            if(r.right+gap+width<=v.left+v.width-8){place(pencil,r.right+gap,r.top);return;}
            if(r.left-gap-width>=v.left+8){place(pencil,r.left-gap-width,r.top);return;}
            place(pencil,r.right-width,r.bottom+gap);return;
        }
    }
    place(pencil,job.rect.right-pencil.offsetWidth,job.rect.bottom+6);
}
function onPhraseSelectionReady(pd){
    clearTimeout(selectionTimer);selectionTimer=null;
    if(!settings.selectionEdit||popup){removePencil();return;}
    showPencil(pd||null);
}
function openEditor(job){
    if(!current(scope(),job.target)||blocked()){notify(tr('The selected message changed.','선택한 메시지가 변경되었습니다.'),'warning');return;}
    if(!job.span){openManualEditor(job);return;}
    getSelection()?.removeAllRanges();
    const el=makePopup('ck-editor ck-dialog');el.setAttribute('role','dialog');
    panelHeader(el,tr('Edit selected text','문장 수정'));
    const orig=node('textarea','text_pole ck-text');orig.rows=3;orig.value=job.span.text;
    const origLabel=node('label','ck-label',tr('Original','원문'));origLabel.append(orig);el.append(origLabel);
    let translated=null;
    const bridge=globalThis[BRIDGE];
    const canPair=job.span.translation!=null&&job.span.unitIndex!=null&&typeof bridge?.prepare==='function';
    if(job.span.translation!=null){
        translated=node('textarea','text_pole ck-text');translated.rows=3;translated.value=job.span.translation;translated.readOnly=!canPair;
        const label=node('label','ck-label',job.span.manual?tr('Selected text','선택한 문장'):tr('Translation','번역문'));label.append(translated);el.append(label);
        if(!canPair&&!job.span.manual)el.append(node('div','ck-hint',tr('Translation is shown for reference.','번역문은 참고용입니다.')));
    }
    let retranslate=null;
    if(job.target.msg.extra?.phraseDesk||job.target.msg.extra?.phraseDeskOriginal){
        const row=node('label','ck-check');retranslate=node('input');retranslate.type='checkbox';row.append(retranslate,node('span','',tr('Retranslate after saving (optional API request)','저장 후 재번역 (선택 시 API 호출)')));el.append(row);
    }
    const actions=node('div','ck-actions');
    actions.append(button(tr('Cancel','취소'),removePopup),button(tr('Save','저장'),async()=>{
        if(!current(scope(),job.target)||blocked()){removePopup();return notify(tr('The message changed.','메시지가 변경되었습니다.'),'warning');}
        const deleting=!orig.value.trim();
        const next=replaceSpan(job.target.source,job.span,deleting?'':orig.value);
        if(next==null)return notify(tr('Keep protected formatting, or select a complete formatted span.','서식이 보호된 구간입니다. 서식을 유지하거나 완전한 강조 구간을 선택해 주세요.'),'warning');
        if(!next.trim())return notify(tr('Use the message menu to delete the entire message.','메시지 전체 삭제는 우클릭 메뉴에서 해 주세요.'),'warning');
        const translationChanged=!deleting&&canPair&&translated.value!==job.span.translation;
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
    placeEditor(el);
}
function placeEditor(el){
    const v=viewport();
    el.style.setProperty('--ck-max-width',Math.max(0,v.width-16)+'px');
    el.style.setProperty('--ck-max-height',Math.max(0,v.height-16)+'px');
    const r=el.getBoundingClientRect();
    place(el,v.left+(v.width-r.width)/2,v.top+(v.height-r.height)/2);
    if(el===popup)popupAnchor={center:true};
}
function openManualEditor(job){
    if(!current(scope(),job.target))return;
    getSelection()?.removeAllRanges();
    const el=makePopup('ck-editor ck-dialog');el.setAttribute('role','dialog');
    panelHeader(el,tr('Edit selected text','문장 수정'));
    const selected=node('div','ck-reference',job.text);
    field(el,tr('Selected text','선택한 문장'),selected);
    el.append(node('p','ck-hint',tr('The selected text could not be located in the original. Select the part to edit below.','선택한 문장의 원문 위치를 찾지 못했습니다. 아래 원문에서 바꿀 부분을 선택해 주세요.')));
    const source=node('textarea','text_pole ck-text ck-original-picker');source.value=job.target.source;source.rows=6;source.readOnly=true;source.wrap='soft';
    field(el,tr('Original','원문'),source);
    const next=button(tr('Edit selection','선택 구간 수정'),()=>{
        const span=manualSpan(job.target.source,source.selectionStart,source.selectionEnd);
        if(!span)return notify(tr('Select the text to edit.','수정할 원문을 선택해 주세요.'),'warning');
        openEditor({...job,span:{...span,translation:job.text,unitIndex:null,manual:true}});
    });
    const actions=node('div','ck-actions');actions.append(button(tr('Cancel','취소'),removePopup),next);el.append(actions);placeEditor(el);
}
function field(parent,label,input){const e=node('label','ck-label');e.append(node('span','ck-label-text',label),input);parent.append(e);return input;}
function checkbox(parent,label,value,fn){const e=node('label','ck-check'),input=node('input');input.type='checkbox';input.checked=!!value;input.addEventListener('change',()=>{fn(input.checked);saveSettings();});e.append(input,node('span','',label));parent.append(e);return input;}
function opts(el,items,selected){el.replaceChildren();for(const [value,label] of items){const o=node('option','',label);o.value=value;el.append(o);}if(items.some(x=>x[0]===selected))el.value=selected;}
function connectionMenu(target,x,y){
    const el=makePopup('ck-dialog ck-compact-panel');
    panelHeader(el,tr('Connection settings','연결 설정'),()=>openMenu(target,x,y));
    const rows=node('div','ck-connection-list');el.append(rows);
    const items=[
        ['model',tr('Model','모델'),'microchip'],
        ['preset',tr('Preset','프리셋'),'sliders'],
        ['profile',tr('Connection profile','연결 프로필'),'plug'],
    ];
    const values=new Map();
    for(const [key,label,ico] of items){
        const row=menuItem(label,ico,()=>connectionChoices(target,key,label,x,y),{submenu:true});
        const value=node('span','ck-current','—');row.querySelector('.ck-menu-label').append(value);
        values.set(key,value);rows.append(row);
    }
    rows.append(menuItem(tr('Sampling','샘플링 설정'),'sliders',()=>samplingMenu(target,x,y),{submenu:true}));
    place(el,x,y);
    // Only read local connection status on explicit menu open, not on boot.
    (async()=>{for(const [key] of items){
        if(popup!==el)return;
        try{values.get(key).textContent=String(await run('/'+key)||'—');}catch{values.get(key).textContent='—';}
    }if(popup===el)place(el,x,y);})();
}
async function connectionChoices(target,key,label,x,y){
    const el=makePopup('ck-dialog ck-compact-panel');
    panelHeader(el,label,()=>connectionMenu(target,x,y));
    const list=node('div','ck-choice-list'),status=node('div','ck-hint',tr('Loading…','조회 중…'));el.append(status,list);place(el,x,y);
    try{
        const before=await connectionSnapshot(run);
        if(popup!==el)return;
        const choices=[];
        if(key==='preset'){
            for(const o of document.querySelectorAll('#settings_preset_openai option')){
                const name=o.textContent.trim();if(name)choices.push({name,selected:name===before.preset,apply:async()=>applyPreset(run,name,await connectionSnapshot(run))});
            }
        }else{
            const names=parseProfileList(await run('/profile-list'));
            for(const name of names){
                if(popup!==el)return;
                if(key==='profile')choices.push({name,selected:name===before.profile,apply:()=>run('/profile await=true '+safeSlashValue(name))});
                else{
                    const d=parseProfile(await run('/profile-get '+safeSlashValue(name)));
                    if(d?.model)choices.push({name:String(d.model),detail:name,selected:d.model===before.model&&name===before.profile,apply:async()=>applyModel(run,d,await connectionSnapshot(run))});
                }
            }
        }
        if(popup!==el)return;
        let working=false;status.remove();
        for(const c of choices){
            const row=menuItem(c.name,c.selected?'check':null,async()=>{
                if(working||generation())return;working=true;row.disabled=true;
                try{await c.apply();if(popup===el)connectionMenu(target,x,y);}
                catch{notify(errorText(),'error');}
                finally{working=false;row.disabled=false;}
            });
            if(c.detail)row.querySelector('.ck-menu-label').append(node('span','ck-current',c.detail));
            list.append(row);
        }
        if(!choices.length)list.append(node('p','ck-hint',tr('No saved options.','저장된 항목이 없습니다.')));
        place(el,x,y);
    }catch{if(popup===el)status.textContent=errorText();}
}
function samplingMenu(target,x,y){
    const el=makePopup('ck-dialog ck-compact-panel');
    panelHeader(el,tr('Sampling settings','샘플링 설정'),()=>connectionMenu(target,x,y));
    const fields=[['#temp_counter_openai','Temperature'],['#top_p_counter_openai','Top P'],['#openai_reasoning_effort',tr('Reasoning effort','추론 강도')]];
    const originals=fields.map(([selector])=>document.querySelector(selector));
    const controls=node('div','ck-sampling-fields');el.append(controls);
    const read=()=>({name:'Sampling',temp:temp.value,top:top.value,reasoning:reason.value});
    const temp=node('input','text_pole'),top=node('input','text_pole'),reason=node('select','text_pole');
    temp.type=top.type='number';temp.step=top.step='0.01';
    temp.min=top.min='0';temp.max='2';top.max='1';
    temp.value=originals[0]?.value||'0.8';top.value=originals[1]?.value||'0.95';
    const choices=originals[2]?.options?[...originals[2].options].map(o=>[o.value,o.textContent]):[['','—'],...['auto','none','minimal','low','medium','high','xhigh'].map(v=>[v,v])];
    opts(reason,choices,originals[2]?.value||'');
    field(controls,fields[0][1],temp);field(controls,fields[1][1],top);field(controls,fields[2][1],reason);
    const list=node('div','ck-sampling-list');el.append(list);
    const setFields=r=>{temp.value=r.temp;top.value=r.top;reason.value=r.reasoning;};
    const apply=r=>{
        if(generation()||!samplingValues(r)||!originals[0]||!originals[1]||r.reasoning&&!originals[2])return notify(tr('Check the sampling fields.','샘플링 항목을 확인해 주세요.'),'warning');
        [r.temp,r.top,r.reasoning].forEach((v,i)=>{if(!originals[i]||(i===2&&!v))return;originals[i].value=String(v);originals[i].dispatchEvent(new Event('input',{bubbles:true}));originals[i].dispatchEvent(new Event('change',{bubbles:true}));});
        removePopup();notify(tr('Sampling applied.','샘플링을 적용했습니다.'),'success');
    };
    function redraw(){list.replaceChildren();for(const [i,r] of settings.sampling.entries()){
        const row=node('div','ck-field-row');row.append(button(r.name,()=>{setFields(r);apply(r);}),button(tr('Remove','삭제'),()=>{settings.sampling.splice(i,1);saveSettings();redraw();}));list.append(row);
    }}
    redraw();
    const actions=node('div','ck-actions');
    const name=node('input','text_pole');name.placeholder=tr('Preset name','프리셋 이름');name.setAttribute('aria-label',name.placeholder);
    const saveRow=node('div','ck-field-row');saveRow.append(name,button(tr('Save preset','저장'),()=>{const r=samplingValues({...read(),name:name.value});if(!r)return notify(tr('Enter a name and valid values.','이름과 유효한 값을 입력해 주세요.'),'warning');settings.sampling.push(r);saveSettings();name.value='';redraw();place(el,x,y);}));
    actions.append(button(tr('Apply','적용'),()=>apply(read())));el.append(saveRow,actions);place(el,x,y);
}
function mountSettings(){
    const hostEl=document.querySelector('#extensions_settings2,#extensions_settings');if(!hostEl)return;
    document.getElementById('ck-settings')?.remove();panel=node('div','ck-settings inline-drawer');panel.id='ck-settings';
    const header=node('div','inline-drawer-toggle inline-drawer-header');const title=node('b','','Chat Kit');header.append(title,node('div','inline-drawer-icon fa-solid fa-circle-chevron-down down'));
    const content=node('div','inline-drawer-content');content.style.display='none';panel.append(header,content);hostEl.append(panel);
    checkbox(content,tr('Message context menu','메시지 우클릭 메뉴'),settings.contextMenu,v=>{settings.contextMenu=v;closeAll();});
    checkbox(content,tr('Mobile long press','모바일 길게 누르기'),settings.longPress,v=>{settings.longPress=v;cancelHold();});
    checkbox(content,tr('Selection edit button','드래그 수정 버튼'),settings.selectionEdit,v=>{settings.selectionEdit=v;clearSelection();});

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
    listen(window,'resize',repositionPopup,{passive:true});
    listen(window,'scroll',clearSelection,{passive:true,capture:true});
    if(window.visualViewport){listen(window.visualViewport,'resize',repositionPopup,{passive:true});listen(window.visualViewport,'scroll',repositionPopup,{passive:true});}
    bindHost('CHAT_CHANGED',()=>{closeAll();cancelHold();restoreMask();aliasOn=false;});
    for(const name of ['MESSAGE_RECEIVED','USER_MESSAGE_RENDERED','CHARACTER_MESSAGE_RENDERED','MESSAGE_UPDATED','MESSAGE_SWIPED','MORE_MESSAGES_LOADED']){
        bindHost(name,(idx)=>{clearSelection();if(aliasOn){const n=Number(idx?.messageId??idx);if(Number.isInteger(n))applyMask(document.querySelector('#chat .mes[mesid="'+n+'"]'));else if(name==='MORE_MESSAGES_LOADED')applyMaskVisible();}});
    }
    bindHost('MESSAGE_DELETED',()=>{closeAll();if(aliasOn)for(const text of masking.keys())if(!text.isConnected)masking.delete(text);});
    globalThis[CK_SYNC]=onPhraseSelectionReady;
    globalThis[INSTANCE]={dispose(){if(globalThis[CK_SYNC]===onPhraseSelectionReady)delete globalThis[CK_SYNC];closeAll();cancelHold();restoreMask();panel?.remove();for(const f of listeners.splice(0))f();for(const f of hostListeners.splice(0))f();}};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
