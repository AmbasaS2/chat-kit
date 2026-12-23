import {chat,es} from '../script.js';
export async function hideChatMessageRange(start,end,unhide){
    for(let i=start;i<=end;i++)chat[i].is_system=!unhide;
    await es.emit('MESSAGE_UPDATED',start);
}
