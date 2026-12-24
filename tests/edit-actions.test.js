import test from 'node:test';
import assert from 'node:assert/strict';
import {rewriteMessages,reverseMessages,rewriteResult,appendManualSwipe} from '../edit-actions.js';
import {canFork,snapshot} from '../core.js';

test('rewrite sends only a bounded passage, neighboring message text and instruction',()=>{
    const source='He **smiled**. She left.',span={start:3,end:13,text:'**smiled**'};
    const messages=rewriteMessages(source,span,'**smiled**','More playful.');
    assert.deepEqual(JSON.parse(messages[1].content),{before:'He ',selected:'**smiled**',after:'. She left.',instruction:'More playful.'});
    assert.equal(rewriteResult('{"replacement":"**grinned**"}',source,span),'**grinned**');
    assert.equal(rewriteResult('```json\n{"replacement":"**grinned**"}\n```',source,span),'**grinned**');
    for(const raw of ['not json','{"replacement":""}','{"replacement":"grinned"}','{"replacement":"**grinned**","other":"x"}'])assert.throws(()=>rewriteResult(raw,source,span));
});
function fixture(){
    const m={mes:'old',swipe_id:0,swipes:['old'],swipe_info:[{extra:{}}],extra:{display_text:'translated',phraseDesk:{stored:true}}};
    const chat=[m], target=snapshot({chat,chatId:'A'},0);
    const host={isSwipingAllowed:()=>true,ensureSwipes(){},syncMesToSwipe(){m.swipe_info[0]={extra:structuredClone(m.extra)};return true;},
        async swipe(_,direction,args){assert.equal(args.forceSwipeId,1);m.swipe_id=1;m.mes=m.swipes[1];m.extra=structuredClone(m.swipe_info[1].extra);},
        async saveChatConditional(){host.saved=true;}};
    return {m,chat,target,host,isCurrent:()=>true,isSameChat:()=>true};
}
test('new swipe uses native switch and retains old translation without copying it to the new branch',async()=>{
    const f=fixture();await appendManualSwipe({...f,next:'new'});
    assert.deepEqual(f.m.swipes,['old','new']);assert.equal(f.m.swipe_info[0].extra.display_text,'translated');
    assert.equal(f.m.extra.phraseDesk,undefined);assert.equal(f.host.saved,true);
});
test('fork rejects stale targets and non-latest or user messages',async()=>{
    const f=fixture();f.chat.push({mes:'later'});
    assert.equal(canFork(f.target,f.chat),false);
    await assert.rejects(()=>appendManualSwipe({...f,next:'new'}));
    assert.deepEqual(f.m.swipes,['old']);
    f.chat.pop();f.m.is_user=true;assert.equal(canFork(f.target,f.chat),false);
    f.m.is_user=false;await assert.rejects(()=>appendManualSwipe({...f,next:'new',isCurrent:()=>false}));
});
test('if native switching fails without switching, only the newly added branch is removed',async()=>{
    const f=fixture();f.host.swipe=async()=>{};
    await assert.rejects(()=>appendManualSwipe({...f,next:'new'}));
    assert.deepEqual(f.m.swipes,['old']);assert.equal(f.m.swipe_info[0].extra.display_text,'translated');
});

test('reverse edit uses only the verified original and edited translation, preserving surrounding text',()=>{
    const source='He paused. He smiled.',span={start:11,end:21,text:'He smiled.'};
    const messages=reverseMessages(source,span,'그는 미소 지었다.','그는 웃었다.');
    assert.deepEqual(JSON.parse(messages[1].content),{before:'He paused. ',selected:'He smiled.',after:'',previousTranslation:'그는 미소 지었다.',translation:'그는 웃었다.'});
    assert.equal(rewriteResult('{"replacement":"He laughed."}',source,span),'He laughed.');
    assert.throws(()=>reverseMessages(source,{...span,start:0},'그는 미소 지었다.','그는 웃었다.'));
    assert.throws(()=>reverseMessages(source,span,'**미소**','웃었다.'));
});
