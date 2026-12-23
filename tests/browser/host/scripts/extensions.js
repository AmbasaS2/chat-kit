import {chat,es,events} from '../script.js';export const extension_settings={};
export function getContext(){return {chat,eventSource:es,eventTypes:events};}
window.fixtureSettings=extension_settings;
