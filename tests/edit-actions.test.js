import test from 'node:test';
import assert from 'node:assert/strict';
import {rewriteMessages,reverseMessages,rewriteResult,requestEditResult,appendManualSwipe} from '../edit-actions.js';
import {canFork,snapshot} from '../core.js';

test('rewrite sends only a bounded passage, neighboring message text and instruction',()=>{
    const source='He **smiled**. She left.',span={start:3,end:13,text:'**smiled**'};
    const messages=rewriteMessages(source,span,'**smiled**','More playful.');
    assert.deepEqual(JSON.parse(messages[1].content),{before:'He ',selected:'**smiled**',after:'. She left.',instruction:'More playful.'});
    assert.equal(rewriteResult('{"replacement":"**grinned**"}',source,span),'**grinned**');
    assert.equal(rewriteResult('```json\n{"replacement":"**grinned**"}\n```',source,span),'**grinned**');
    for(const raw of ['not json','{"replacement":""}','{"replacement":"**grinned**","other":"x"}'])assert.throws(()=>rewriteResult(raw,source,span));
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
    assert.doesNotThrow(()=>reverseMessages(source,span,'**미소**','웃었다.'));
});

import {manualReplace,sameEditorText} from '../core.js';
test('manual edits preserve surrounding text and reject stale selections',()=>{
    const span={start:1,end:6,text:'**a**'};
    assert.equal(manualReplace('x**a**y',span,'b'),'xby');
    assert.equal(manualReplace('x**c**y',span,'b'),null);
    assert.ok(sameEditorText('<info>\r\n_</info>','<info>\n_</info>'));
});
test('restore missing, mismatched and partial AI markers without guessing protected content',()=>{
    const fix=(text,replacement,draft)=>rewriteResult(JSON.stringify({replacement}),text,{start:0,end:text.length,text},draft);
    assert.equal(fix('**smiled**','grinned'),'**grinned**');
    assert.equal(fix('**smiled**','*grinned'),'**grinned**');
    assert.equal(fix('He **smiled**.','He laughed.'),'He **laughed**.');
    assert.equal(fix('[안녕]','반가워]'),'[반가워]');
    assert.equal(fix('**a**','b','a'),'b');
    assert.throws(()=>fix('<b>a</b>','b'));
    assert.throws(()=>fix('a {{user}}','a'));
    assert.throws(()=>fix('a','<i>a</i>'));
});

test('uncertain emphasis remains reviewable only for a draft',()=>{
    const text='He **went** home.',span={start:0,end:text.length,text};
    const raw=JSON.stringify({replacement:'They returned.'});
    assert.equal(rewriteResult(raw,text,span,text,true),'They returned.');
    assert.throws(()=>rewriteResult(raw,text,span));
    assert.throws(()=>rewriteResult('{"replacement":"<div>unsafe</div>"}',text,span,text,true));
});

test('edit and reverse requests recover only closed prose and retry syntax once',async()=>{
    const source='(winter)',span={start:0,end:source.length,text:source};
    const host={main_api:'openai',extractMessageFromData:data=>data.text};
    const messages=[{role:'system',content:'Edit.'},{role:'user',content:'winter'}];
    const run=(replies,finish='stop',draft)=>requestEditResult({host,source,span,draft,messages,signal:new AbortController().signal},
        async()=>({text:replies.shift(),finish_reason:finish}));
    for(const draft of [undefined,source]){
        assert.equal(await run(['｛replacement："spring，[]"'],'stop',draft),'(spring，[])');
        assert.equal(await run(['{"replacement":"spring\nrain",}'],'stop',draft),'(spring\nrain)');
        assert.equal(await run(['{"replacement":"unfinished','{"replacement":"rain"}'],'stop',draft),'(rain)');
    }
    for(const finish of ['length','max_tokens','unknown']){
        const replies=['{"replacement":"summer"','{"replacement":"wrong"}'];
        await assert.rejects(run(replies,finish));
        assert.equal(replies.length,1);
    }
    const bad=['{"replacement":"unfinished','bad','unused'];
    await assert.rejects(run(bad));
    assert.deepEqual(bad,['unused']);
    assert.throws(()=>rewriteResult('{"replacement":"a","replacement":"b"}',source,span));
});
