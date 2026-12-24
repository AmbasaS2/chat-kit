import {hashText as fixtureHash} from './scripts/extensions/third-party/chat-kit/core.js';
export let name1='Alex';export let is_send_press=false;export let chat_metadata={};
export let isChatLoading=false;
window.fixtureInfoReads={profile:0,model:0,preset:0,historyTokens:0};
export let itemizedPrompts=new Proxy([{mesId:3,main_api:'openai',oaiConversationTokens:12345}],{get(target,key,receiver){if(key==='at')window.fixtureInfoReads.historyTokens++;return Reflect.get(target,key,receiver);}});
window.fixtureSetPromptState=(prompts,loading=false)=>{itemizedPrompts=prompts;isChatLoading=loading;};
export const chat=[{mes:'The **blue** sky.',name:'Alex',is_user:true},{mes:'The window was open.',name:'Character',swipe_id:1,swipes:['The door was open.','The window was open.','The window was shut.']},{mes:'Alex waved.',name:'Character'},{mes:'The stars rose. The long night was quiet.',name:'Character',extra:{display_text:'별이 떠올랐다. 긴 밤은 조용했다.',phraseDesk:{}}}];
const listeners={};
export const es={on(n,f){(listeners[n]??=[]).push(f)},removeListener(n,f){listeners[n]=listeners[n]?.filter(x=>x!==f)},async emit(n,...a){for(const f of listeners[n]||[])await f(...a)}};
export const events=Object.fromEntries(['CHAT_CHANGED','MESSAGE_EDITED','MESSAGE_UPDATED','MESSAGE_DELETED','MESSAGE_SWIPE_DELETED','MESSAGE_SWIPED','MORE_MESSAGES_LOADED','CHARACTER_MESSAGE_RENDERED','USER_MESSAGE_RENDERED','MESSAGE_RECEIVED'].map(x=>[x,x]));
export const getCurrentChatId=()=> window.fixtureChatId||'fixture';
export const main_api='openai';
export const extractMessageFromData=data=>data?.choices?.[0]?.message?.content;
export const isSwipingAllowed=()=>true;
export const isGenerating=()=>false;
export const saveSettingsDebounced=()=>{};
export const saveChatConditional=async()=>{window.saveCount=(window.saveCount||0)+1};
export function render(){document.querySelector('#chat').innerHTML='';chat.forEach((m,i)=>{
 const e=document.createElement('div');e.className='mes';e.setAttribute('mesid',i);
 const block=document.createElement('div');block.className='mes_block';e.append(block);
 const header=document.createElement('div');header.className='ch_name';block.append(header);
 let n=document.createElement('span');n.className='name_text';n.textContent=m.name;header.append(n);
 const time=document.createElement('small');time.className='timestamp';time.textContent=' 10:20';header.append(time);
 const count=document.createElement('span');count.className='tokenCounterDisplay';count.textContent=m.extra?.token_count!=null?m.extra.token_count+'t':'';e.append(count);
 let text=document.createElement('div');text.className='mes_text';text.textContent=m.extra?.display_text||m.mes;text.innerHTML=text.innerHTML.replace(/\*\*(.*?)\*\*/g,'<b>$1</b>');block.append(text);document.querySelector('#chat').append(e);
});}
export function updateMessageBlock(i,m){const e=document.querySelector('[mesid="'+i+'"] .mes_text');e.textContent=m.extra?.display_text||m.mes;e.innerHTML=e.innerHTML.replace(/\*\*(.*?)\*\*/g,'<b>$1</b>');}
export function ensureSwipes(m){
 if(!Array.isArray(m.swipes))m.swipes=[m.mes];
 if(m.swipe_id==null)m.swipe_id=0;
 if(!Array.isArray(m.swipe_info))m.swipe_info=m.swipes.map(()=>({extra:{}}));
}
export function syncMesToSwipe(i){const m=chat[i];m.swipes[m.swipe_id]=m.mes;m.swipe_info[m.swipe_id]={extra:structuredClone(m.extra||{}),send_date:m.send_date};return true;}
export async function swipe(_,direction,{forceMesId:i,forceSwipeId:id}){
 const m=chat[i];if(direction!=='right'||id>=m.swipes.length)throw Error('Invalid swipe');
 syncMesToSwipe(i);m.swipe_id=id;m.mes=m.swipes[id];m.extra=structuredClone(m.swipe_info[id].extra);render();await es.emit('MESSAGE_SWIPED',i);
}
export async function deleteMessage(i){chat.splice(i,1);render();await es.emit('MESSAGE_DELETED',chat.length);}
export async function deleteSwipe(i,n){const m=chat[n];m.swipes.splice(i,1);if(i<m.swipe_id)m.swipe_id--;await es.emit('MESSAGE_SWIPE_DELETED',{messageId:n,swipeId:i,newSwipeId:m.swipe_id});}
// Fixture-owned native display persistence, mirroring the integration contract.
globalThis[Symbol.for('phrase-desk.chat-kit.v1')]={
 prepareIndependent({message,source,nextSource,display,nextDisplay}){
    if(message.mes!==source||message.extra?.display_text!==display||!message.extra?.phraseDesk)return null;
    const old=message.extra.phraseDesk;
    const write=()=>{if(message.mes!==nextSource)throw Error('stale');message.extra.phraseDesk={correctedDisplay:nextDisplay};message.extra.display_text=nextDisplay;};
    return {commit(){if(message.extra.phraseDesk!==old)throw Error('stale');write();},commitFork(id){if(message.swipe_id!==id)throw Error('stale');write();}};
 },
 prepare({message,source,nextSource,unitIndex,translation}){
    const root=message.extra?.phraseDesk,state=root?.variants?.[root.activeKey],u=state?.canonical?.units?.[unitIndex];
    if(message.mes!==source||!u||state.canonical.units.length!==1)return null;
    const write=()=>{if(message.mes!==nextSource)throw Error('stale');const key=fixtureHash(nextSource);
        message.extra.phraseDesk={activeKey:key,variants:{[key]:{original:nextSource,activeMode:'full',canonical:{source:nextSource,sourceHash:key,complete:true,units:[{start:0,end:nextSource.length,sourceText:nextSource,ko:translation}]}}}};
        message.extra.display_text=translation;};
    return {commit(){if(message.extra.phraseDesk!==root)throw Error('stale');write();},commitFork(id){if(message.swipe_id!==id)throw Error('stale');write();}};
 },
 prepareDisplay({message,source,display,nextDisplay}){
    if(message.mes!==source||message.extra?.display_text!==display||!message.extra?.phraseDesk)return null;
    const swipe=message.swipe_id;
    return {commit(){
        if(message.mes!==source||message.swipe_id!==swipe||message.extra.display_text!==display)throw Error('stale');
        message.extra.phraseDesk={...message.extra.phraseDesk,correctedDisplay:nextDisplay};
        message.extra.display_text=nextDisplay;
    }};
 }
};
window.fixtureChat=chat;window.fixtureRender=render;window.fixtureEmit=es.emit.bind(es);
render();
