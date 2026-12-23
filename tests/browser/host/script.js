export let name1='Alex';export let is_send_press=false;export let chat_metadata={};
export const chat=[{mes:'The **blue** sky.',name:'Alex',is_user:true},{mes:'The window was open.',name:'Character',swipe_id:1,swipes:['The door was open.','The window was open.','The window was shut.']},{mes:'Alex waved.',name:'Character'},{mes:'The stars rose. The long night was quiet.',name:'Character',extra:{display_text:'별이 떠올랐다. 긴 밤은 조용했다.',phraseDesk:{}}}];
const listeners={};
export const es={on(n,f){(listeners[n]??=[]).push(f)},removeListener(n,f){listeners[n]=listeners[n]?.filter(x=>x!==f)},async emit(n,...a){for(const f of listeners[n]||[])await f(...a)}};
export const events=Object.fromEntries(['CHAT_CHANGED','MESSAGE_EDITED','MESSAGE_UPDATED','MESSAGE_DELETED','MESSAGE_SWIPE_DELETED','MESSAGE_SWIPED','MORE_MESSAGES_LOADED','CHARACTER_MESSAGE_RENDERED','USER_MESSAGE_RENDERED','MESSAGE_RECEIVED'].map(x=>[x,x]));
export const getCurrentChatId=()=> 'fixture';
export const isGenerating=()=>false;
export const saveSettingsDebounced=()=>{};
export const saveChatConditional=async()=>{window.saveCount=(window.saveCount||0)+1};
export function render(){document.querySelector('#chat').innerHTML='';chat.forEach((m,i)=>{
 const e=document.createElement('div');e.className='mes';e.setAttribute('mesid',i);
 let n=document.createElement('div');n.className='name_text';n.textContent=m.name;e.append(n);const count=document.createElement('span');count.className='tokenCounterDisplay';count.textContent=m.extra?.token_count!=null?m.extra.token_count+'t':'';e.append(count);
 let text=document.createElement('div');text.className='mes_text';text.textContent=m.extra?.display_text||m.mes;text.innerHTML=text.innerHTML.replace(/\*\*(.*?)\*\*/g,'<b>$1</b>');e.append(text);document.querySelector('#chat').append(e);
});}
export function updateMessageBlock(i,m){const e=document.querySelector('[mesid="'+i+'"] .mes_text');e.textContent=m.extra?.display_text||m.mes;e.innerHTML=e.innerHTML.replace(/\*\*(.*?)\*\*/g,'<b>$1</b>');}
export async function deleteMessage(i){chat.splice(i,1);render();await es.emit('MESSAGE_DELETED',chat.length);}
export async function deleteSwipe(i,n){const m=chat[n];m.swipes.splice(i,1);if(i<m.swipe_id)m.swipe_id--;await es.emit('MESSAGE_SWIPE_DELETED',{messageId:n,swipeId:i,newSwipeId:m.swipe_id});}
// Fixture-owned native display persistence, mirroring the integration contract.
globalThis[Symbol.for('phrase-desk.chat-kit.v1')]={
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
