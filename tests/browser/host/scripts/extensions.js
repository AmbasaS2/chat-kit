import {chat,es,events} from '../script.js';export const extension_settings={};
Object.defineProperty(extension_settings,'connectionManager',{get(){window.fixtureInfoReads.profile++;return {selectedProfile:'p1',profiles:[{id:'p1',name:'Profile A'}]};}});
export function getContext(){return {chat,eventSource:es,eventTypes:events,powerUserSettings:{message_token_count_enabled:true},getTokenCountAsync:async text=>text.length,
    mainApi:'openai',getChatCompletionModel:()=>{window.fixtureInfoReads.model++;return window.fixtureModel||'Model A';},getPresetManager:()=>{window.fixtureInfoReads.preset++;return {getSelectedPresetName:()=>window.fixturePreset||'Preset A'};}};}
window.fixtureSettings=extension_settings;
