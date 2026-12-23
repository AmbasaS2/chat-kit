import {chat,es,events} from '../script.js';export const extension_settings={};
export function getContext(){return {chat,eventSource:es,eventTypes:events,powerUserSettings:{message_token_count_enabled:true},getTokenCountAsync:async text=>text.length};}
window.fixtureSettings=extension_settings;
