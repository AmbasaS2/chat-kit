import test from 'node:test';
import assert from 'node:assert/strict';
import {hashText,sourceOf,snapshot,current,originalSpan,replaceSpan,selectionEdit,activeCanonical,swipeDeletionOrder,menuActions,settingsWithDefaults,maskText,safeSlashValue} from '../core.js';
import {parseProfileList,modelCommands,applyModel,applyPreset,samplingValues} from '../connection.js';

test('source and swipe identity reject stale target',()=>{
    let msg={mes:'First',swipe_id:0,swipes:['First','Second']},chat=[msg],scope={chat,chatId:'fixture'};
    let target=snapshot(scope,0);assert.equal(sourceOf(msg),'First');assert(current(scope,target));
    msg.swipe_id=1;assert(!current(scope,target));msg.swipe_id=0;
    assert(!current({...scope,chatId:'other'},target));chat.push({mes:'Later'});assert(!current(scope,target,{range:true}));
    assert.equal(sourceOf({mes:'stale',swipes:['First'],swipe_id:1}),null);
});
test('unique partial edit preserves markup and rejects ambiguous ranges',()=>{
    const source='Look at the **blue** sky.';
    assert.equal(replaceSpan(source,originalSpan(source,'blue'),'bright blue'),'Look at the **bright blue** sky.');
    assert.equal(originalSpan('go go','go'),null);
    assert.equal(replaceSpan(source,originalSpan(source,'the blue sky'),'the **red** sky'),'Look at the **red** sky.');
    assert.equal(replaceSpan(source,originalSpan(source,'the blue sky'),'the red sky'),null);
});
function fixture(){
    const raw='The door opened. The room was quiet.';
    const units=[{start:0,end:16,sourceText:raw.slice(0,16),ko:'문이 열렸다.'},{start:17,end:raw.length,sourceText:raw.slice(17),ko:'방이 조용했다.'}];
    return {mes:raw,extra:{display_text:'문이 열렸다. 방이 조용했다.',phraseDesk:{activeKey:'one',variants:{one:{original:raw,activeMode:'ko',canonical:{complete:true,source:raw,sourceHash:hashText(raw),units,groups:{sentence:units.map(u=>({start:u.start,end:u.end}))}}}}}}};
}
test('translated selection resolves smallest verified unit; stale or partial data rejected',()=>{
    let msg=fixture();
    const result=selectionEdit(msg,'조용했다');
    assert.equal(result.text,'The room was quiet.');
    assert.equal(result.translation,'방이 조용했다.');
    assert.equal(result.unitIndex,1);
    // An ambiguous translation never resolves to the first matching occurrence.
    msg.extra.phraseDesk.variants.one.canonical.units[0].ko='방이 조용했다.';
    assert.equal(selectionEdit(msg,'조용했다'),null);
    msg=fixture();msg.extra.phraseDesk.variants.one.canonical.sourceHash='bad';assert.equal(activeCanonical(msg),null);
    msg=fixture();msg.extra.phraseDesk.variants.one.canonical.complete=false;assert.equal(selectionEdit(msg,'문이 열렸다'),null);
});
test('only noncurrent swipes removed in descending order',()=>{
    assert.deepEqual(swipeDeletionOrder(5,2),[4,3,1,0]);
    assert.deepEqual(swipeDeletionOrder(1,0),[]);assert.deepEqual(swipeDeletionOrder(3,8),[]);
});
test('feature flags and aliases have independent state',()=>{
    const s=settingsWithDefaults({menu:{alias:false}});
    assert(!menuActions(s,{swipes:['a','b']},2,0).includes('alias'));
    assert(menuActions(s,{swipes:['a','b']},2,0).includes('swipes'));
    assert(!menuActions(s,{swipes:['a']},1,0).includes('truncate'));
    assert.equal(maskText('ALEX Alex Alex','Alex','user'),'ALEX user user');
});
test('connection commands reject command injection before mutation',()=>{
    assert.throws(()=>safeSlashValue('bad | /reload-page'));
    assert.deepEqual(parseProfileList('["Profile A","Profile B"]'),['Profile A','Profile B']);
    assert.deepEqual(modelCommands({api:'custom',model:'Model A'}),['/api quiet=true "custom"','/proxy "None"','/model quiet=true "Model A"']);
    assert.equal(samplingValues({name:'one',temp:3,top:.9}),null);
});
test('failed model edit restores prior connection and verifies result',async()=>{
    let state='Model A';const log=[];
    const run=async c=>{log.push(c);if(c==='/model')return state;if(c.includes('Model B'))throw Error('unavailable');if(c.includes('Model A'))state='Model A';return '';};
    await assert.rejects(()=>applyModel(run,{model:'Model B'},{model:'Model A'}));
    assert(log.includes('/model quiet=true "Model A"'));
});
test('preset modification preserves connection model',async()=>{
    let model='Model A',preset='Preset A';
    const run=async c=>{if(c==='/model')return model;if(c==='/preset')return preset;if(c.startsWith('/preset ')){preset='Preset B';model='Model X';}if(c.startsWith('/model quiet=true'))model='Model A';return '';};
    await applyPreset(run,'Preset B',{model:'Model A',preset:'Preset A'});assert.equal(model,'Model A');assert.equal(preset,'Preset B');
});
