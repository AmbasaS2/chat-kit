import test from 'node:test';
import assert from 'node:assert/strict';
import {hashText,sourceOf,cachedTranslation,snapshot,current,originalSpan,replaceSpan,selectionEdit,activeCanonical,swipeDeletionOrder,menuActions,settingsWithDefaults,recentHistoryTokens,aliasNames,createAliasMasker,maskText,safeSlashValue,manualSpan,displayPatch,displayKey,applyDisplayPatch,mapCorrectedSelection,EditHistory,visibilityRuns} from '../core.js';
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
test('menu preferences persist, missing items default to visible, and obsolete keys are discarded',()=>{
    const s=settingsWithDefaults({menu:{alias:false,remove:'false',unknown:false},profileVariable:'private-example',selectionEdit:false});
    assert(!menuActions(s,{swipes:['a','b']},2,0).includes('alias'));
    assert(!Object.hasOwn(s.menu,'unknown'));
    assert.equal(s.menu.remove,true);
    assert.equal(s.menu.copy,true);assert.equal(s.menu.undo,true);assert.equal(s.menu.rangeHide,true);
    assert.deepEqual(settingsWithDefaults(JSON.parse(JSON.stringify(s))).menu,s.menu);
    assert(menuActions(s,{swipes:['a','b']},2,0).includes('connection'));
    assert.equal(s.selectionEdit,false);
    assert(!Object.hasOwn(s,'profileVariable'));
    assert(menuActions(s,{swipes:['a','b']},2,0).includes('swipes'));
    assert(menuActions(s,{swipes:['a']},1,0).includes('truncate'));
    assert.equal(maskText('ALEX Alex Alex','Alex','user'),'ALEX user user');
});
test('chat information settings are opt-in and preserve existing controls',()=>{
    const defaults=settingsWithDefaults();
    assert.deepEqual(defaults.chatInfo,{profile:false,model:false,preset:false,historyTokens:false,labels:false});
    const settings=settingsWithDefaults({contextMenu:false,longPress:false,selectionEdit:false,chatInfo:{model:true,labels:true,profile:'true',extra:true,persona:true}});
    assert.deepEqual(settings.chatInfo,{profile:false,model:true,preset:false,historyTokens:false,labels:true});
    assert.equal(settings.contextMenu,false);assert.equal(settings.mobileDoubleTap,false);assert(!Object.hasOwn(settings,'longPress'));assert.equal(settings.selectionEdit,false);
    settings.chatInfo.model=false;assert.equal(defaults.chatInfo.model,false);
});
test('mobile gesture preference migrates once and remains independent of desktop right-click',()=>{
    assert.equal(settingsWithDefaults().mobileDoubleTap,true);
    assert.equal(settingsWithDefaults({longPress:true}).mobileDoubleTap,true);
    assert.equal(settingsWithDefaults({longPress:false}).mobileDoubleTap,false);
    assert.equal(settingsWithDefaults({contextMenu:false,longPress:true}).mobileDoubleTap,false);
    const mobileOnly=settingsWithDefaults({contextMenu:false,mobileDoubleTap:true,longPress:false});
    assert.equal(mobileOnly.mobileDoubleTap,true);assert.equal(mobileOnly.contextMenu,false);
    assert(!Object.hasOwn(mobileOnly,'longPress'));
    assert.deepEqual(settingsWithDefaults(JSON.parse(JSON.stringify(mobileOnly))),mobileOnly);
});
test('each menu item can be hidden independently without losing context-specific guards',()=>{
    const msg={swipes:['a','b']};
    const defaults=settingsWithDefaults();
    assert.equal(Object.keys(defaults.menu).length,12);
    assert(Object.values(defaults.menu).every(Boolean));
    const available=menuActions(defaults,msg,2,0);
    assert.equal(available.length,10); // undo is checked separately against actual editing history
    for(const key of available){
        const settings=settingsWithDefaults({menu:{[key]:false}});
        assert.deepEqual(menuActions(settings,msg,2,0),available.filter(action=>action!==key));
    }
    assert(!menuActions(defaults,{swipes:['a']},1,0).includes('swipes'));
    assert(menuActions(defaults,msg,1,0).includes('rangeHide'));
    assert(menuActions(settingsWithDefaults({menu:{hide:false}}),msg,1,0).includes('rangeHide'));
    assert(menuActions(defaults,msg,2,1).includes('truncate'));
    assert(menuActions(settingsWithDefaults({menu:{remove:false}}),msg,2,1).includes('truncate'));
    assert(!menuActions(defaults,{is_system:true,extra:{type:'system'}},2,0).includes('hide'));
    assert(!menuActions(defaults,{is_system:true,extra:{type:'system'}},2,0).includes('rangeHide'));
    const allOff=settingsWithDefaults({menu:Object.fromEntries(Object.keys(defaults.menu).map(key=>[key,false]))});
    assert.deepEqual(menuActions(allOff,msg,2,0),[]);
    assert.deepEqual(settingsWithDefaults(JSON.parse(JSON.stringify(allOff))).menu,allOff.menu);
    assert(Object.values(defaults.menu).every(Boolean));
});
test('cached native history count reads only the last available item',()=>{
    const item={mesId:2,main_api:'openai',oaiConversationTokens:12345};
    const entries=[null,item];Object.defineProperty(entries,0,{get(){throw Error('Older history read');}});
    assert.equal(recentHistoryTokens(entries,3),12345);
    assert.equal(recentHistoryTokens([{...item,oaiConversationTokens:0}],3),0);
    assert.equal(recentHistoryTokens(entries,2),null);
    assert.equal(recentHistoryTokens([{...item,main_api:'textgenerationwebui'}],3),null);
    assert.equal(recentHistoryTokens([{...item,oaiConversationTokens:'12345'}],3),null);
    assert.equal(recentHistoryTokens([],3),null);assert.equal(recentHistoryTokens(undefined,3),null);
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

test('browser punctuation, entities and repeated original with context',()=>{
    assert.equal(originalSpan('He said “hello” &amp; waved.','He said "hello" & waved.').text,'He said “hello” &amp; waved.');
    const raw='A long first paragraph says go. A different second paragraph says go.';
    const r=originalSpan(raw,'go',{before:'A different second paragraph says ',after:'.'});
    assert.equal(r.start,raw.lastIndexOf('go'));
});
test('multi-unit translation and old incomplete caches always have a safe manual path',()=>{
    const msg=fixture();
    const multi=selectionEdit(msg,'열렸다. 방이 조용했다.');
    assert.equal(multi.text,msg.mes);assert.equal(multi.unitIndex,null);
    msg.extra.phraseDesk.variants.one.canonical.complete=false;
    assert.equal(selectionEdit(msg,'방이 조용했다.'),null);
    const manual=manualSpan(msg.mes,17,msg.mes.length);
    assert.equal(replaceSpan(msg.mes,manual,'The room was warm.'),'The door opened. The room was warm.');
    assert.equal(manualSpan(msg.mes,0,0),null);
});
test('verified partial translation anchors and smart quotes',()=>{
    const msg=fixture(),rec=msg.extra.phraseDesk.variants.one.canonical;
    rec.complete=false;rec.partial=true;rec.units=[{...rec.units[1],id:'b',ko:'“방이 조용했다.”'}];
    rec.fallbackKorean='문이 열렸다. “방이 조용했다.”';
    const start=rec.fallbackKorean.indexOf('“');rec.fallbackAnchors=[{id:'b',start,end:rec.fallbackKorean.length}];
    const hit=selectionEdit(msg,'"방이 조용했다."');
    assert.equal(hit.text,'The room was quiet.');assert.equal(hit.unitIndex,null);
});

test('clearing a selected range removes complete emphasis but guards structural markup',()=>{
    const raw='Before *a quiet moment.* After.';
    const span=originalSpan(raw,'*a quiet moment.*');
    assert.equal(replaceSpan(raw,span,''),'Before  After.');
    const inside='The **blue** sky.';
    assert.equal(replaceSpan(inside,originalSpan(inside,'blue'),''),'The  sky.');
    const nested='Before **a *quiet* moment** after.';
    assert.equal(replaceSpan(nested,originalSpan(nested,'**a *quiet* moment**'),''),'Before  after.');
    assert.equal(replaceSpan(raw,originalSpan(raw,'*a quiet'),''),null);
    const html='Before <b>quiet</b> after.';
    assert.equal(replaceSpan(html,originalSpan(html,'<b>quiet</b>'),''),null);
    const code='Before `quiet` after.';
    assert.equal(replaceSpan(code,originalSpan(code,'`quiet`'),''),null);
});

test('rendered coordinates distinguish repeated encoded and formatted text',()=>{
    const raw='First &amp; then **&** again.';
    const full='First & then & again.';
    const context={full,start:full.indexOf('&'),end:full.indexOf('&')+1,before:'First ',after:' then & again.'};
    assert.equal(originalSpan(raw,'&',context).text,'&amp;');
    const second=full.lastIndexOf('&');
    assert.equal(originalSpan(raw,'&',{full,start:second,end:second+1}).start,raw.lastIndexOf('&'));
    const hidden='<style>.quiet{color:red}</style>quiet';
    assert.equal(originalSpan(hidden,'quiet',{full:'quiet',start:0,end:5}).start,hidden.lastIndexOf('quiet'));
});
test('source and translation containing the same word use displayed origin',()=>{
    const msg=fixture(),rec=msg.extra.phraseDesk.variants.one.canonical;
    rec.units[1].ko='door 방이 조용했다.';
    msg.extra.display_text='문이 열렸다. door 방이 조용했다.';
    const full=msg.extra.display_text,start=full.indexOf('door');
    assert.equal(selectionEdit(msg,'door',{full,start,end:start+4}).text,'The room was quiet.');
    const raw=msg.mes,j=raw.indexOf('door');
    assert.equal(selectionEdit(msg,'door',{full:raw,start:j,end:j+4}).text,'door');
});
test('display-only correction is a deterministic range tied to base revision',()=>{
    const base='문이 열렸다. 방이 조용했다.',next='문이 열렸다. 방이 환했다.';
    const patch=displayPatch(base,next);
    assert.equal(applyDisplayPatch(base,patch),next);
    assert.equal(applyDisplayPatch('different',patch),'different');
    assert.equal(displayPatch(base,base),null);
    assert.notEqual(displayKey('source',base),displayKey('changed',base));
    assert.notEqual(displayKey('source',base),displayKey('source',next));
});
test('history limits records and checks message, chat, source and swipe identity',()=>{
    const h=new EditHistory(2),msg={mes:'A',swipe_id:0,swipes:['A','Other']};
    const chat=[msg],scope={chat,chatId:'one'};
    const before=snapshot(scope,0);msg.mes=msg.swipes[0]='B';
    const record={...before,afterSource:'B'};h.push(record);
    assert.equal(h.latest(snapshot(scope,0)),record);
    msg.swipe_id=1;assert.equal(h.latest(snapshot(scope,0)),null);
    msg.swipe_id=0;assert.equal(h.latest(snapshot({...scope,chatId:'two'},0)),null);
    msg.mes=msg.swipes[0]='C';assert.equal(h.latest(snapshot(scope,0)),null);
    h.push({...before,afterSource:'C'});h.push({...before,afterSource:'C'});assert.equal(h.records.length,2);
    h.drop(msg);assert.equal(h.records.length,0);
});

test('visibility range changes only eligible messages and groups consecutive runs',()=>{
    const chat=[{}, {is_system:true,extra:{type:'generic'}}, {is_system:true}, {}, {}];
    assert.deepEqual(visibilityRuns(chat,0,4,false),{runs:[[0,0],[3,4]],count:3});
    assert.deepEqual(visibilityRuns(chat,0,4,true),{runs:[[2,2]],count:1});
    assert.deepEqual(visibilityRuns(chat,4,5,false),{runs:[],count:0});
});

test('complete units include verified surrounding quote glue in a multi-unit selection',()=>{
    const raw='"The door opened." She nodded.';
    const a=raw.indexOf('The'),b=raw.indexOf('"',1),c=raw.indexOf('She');
    const units=[{start:a,end:b,sourceText:raw.slice(a,b),ko:'문이 열렸다.'},{start:c,end:raw.length,sourceText:raw.slice(c),ko:'그녀는 고개를 끄덕였다.'}];
    const msg={mes:raw,extra:{display_text:'"문이 열렸다." 그녀는 고개를 끄덕였다.',phraseDesk:{activeKey:'k',variants:{k:{original:raw,activeMode:'ko',canonical:{complete:true,source:raw,sourceHash:hashText(raw),units}}}}}};
    const hit=selectionEdit(msg,msg.extra.display_text);
    assert.equal(hit.text,raw);
    assert.equal(hit.unitIndex,null);
    assert.equal(selectionEdit(msg,'"문이 열렸다."').text,'"The door opened."');
});
test('adjacent verified partial anchors map across preserved glue but not untranslated gaps',()=>{
    const msg=fixture(),rec=msg.extra.phraseDesk.variants.one.canonical;
    rec.complete=false;rec.partial=true;
    rec.units=rec.units.map((u,i)=>({...u,id:String(i)}));
    rec.fallbackKorean='문이 열렸다. 방이 조용했다.';
    rec.fallbackAnchors=rec.units.map(u=>({id:u.id,start:rec.fallbackKorean.indexOf(u.ko),end:rec.fallbackKorean.indexOf(u.ko)+u.ko.length}));
    assert.equal(selectionEdit(msg,'문이 열렸다. 방이 조용했다.').text,msg.mes);
    rec.fallbackKorean='문이 열렸다. 알 수 없는 문장. 방이 조용했다.';
    rec.fallbackAnchors[1].start=rec.fallbackKorean.indexOf(rec.units[1].ko);rec.fallbackAnchors[1].end=rec.fallbackKorean.length;
    assert.equal(selectionEdit(msg,rec.fallbackKorean),null);
});

test('a verified display correction maps back to its exact original range',()=>{
    const base='First bright then still.',shown='First dim then still.',patch=displayPatch(base,shown);
    const at=shown.indexOf('dim');
    assert.equal(mapCorrectedSelection(base,shown,patch,{start:at,end:at+3,text:'dim'}).text,'bright');
    const t=shown.indexOf('still');
    assert.equal(mapCorrectedSelection(base,shown,patch,{start:t,end:t+5,text:'still'}).text,'still');
    assert.equal(mapCorrectedSelection(base,shown,patch,{start:at+1,end:at+2,text:'i'}),null);
});

test('copy translation is independent, uses verified cached target-only text and never uses bilingual display',()=>{
    const raw='A fictional scene.',translated='가상의 장면.';
    const canonical={source:raw,sourceHash:hashText(raw),complete:true,plainKorean:translated,targetLanguage:'ko'};
    const state={original:raw,originalHash:hashText(raw),activeMode:'full:side_sentence:v8:lang:ko',canonical};
    const msg={mes:raw,extra:{phase:'test',phraseDesk:{activeKey:hashText(raw),variants:{[hashText(raw)]:state}},display_text:raw+' ('+translated+')'}};
    assert.equal(cachedTranslation(msg),translated);
    let actions=menuActions(settingsWithDefaults({menu:{copy:false}}),msg,1,0);
    assert(actions.includes('copyTranslation'));assert(!actions.includes('copy'));
    actions=menuActions(settingsWithDefaults({menu:{copyTranslation:false}}),msg,1,0);
    assert(actions.includes('copy'));assert(!actions.includes('copyTranslation'));
    assert.equal(cachedTranslation({mes:raw,extra:{display_text:translated}}),null);
    assert.equal(cachedTranslation({...msg,mes:'A different scene.'}),null);
    assert.equal(cachedTranslation({...msg,swipe_id:1,swipes:[raw,'Other swipe.']}),null);
    state.canonical={...canonical,sourceHash:'stale'};assert.equal(cachedTranslation(msg),null);
    state.canonical={...canonical,source:undefined,pdSharedSource:true,partial:true,complete:false,fallbackKorean:translated};assert.equal(cachedTranslation(msg),translated);
    state.canonical=null;state.translations={'full:side_sentence:v8:lang:ko':raw+' ('+translated+')'};assert.equal(cachedTranslation(msg),null);
    state.translations['ko:lang:ko']=translated;assert.equal(cachedTranslation(msg),translated);
    state.manualDisplayEdits={'ko:lang:ko':{baseHash:hashText(translated),baseLength:translated.length,start:0,end:3,replacement:'새로운'}};
    assert.equal(cachedTranslation(msg),'새로운 장면.');
    state.activeMode='ko:lang:ko';state.showing=true;
    msg.extra.display_text='수정한 번역문.';msg.extra.phraseDeskDisplayHash=hashText(msg.extra.display_text)+':'+msg.extra.display_text.length;
    assert.equal(cachedTranslation(msg),'수정한 번역문.');
    msg.extra.display_text='다른 확장의 표시';assert.equal(cachedTranslation(msg),'새로운 장면.');
});

test('comma-separated display aliases replace longer overlapping names once, literally',()=>{
    assert.deepEqual(aliasNames(' Rowan, Rowan Vale， Rowan, , Vale '),['Rowan','Rowan Vale','Vale']);
    assert.deepEqual(aliasNames(' , ， '),[]);
    const mask=createAliasMasker('Rowan, Rowan Vale','guest');
    assert.equal(mask('Rowan Vale met Rowan. ROWAN.'),'guest met guest. ROWAN.');
    assert.equal(mask('Rowan Vale and Rowan Vale'), 'guest and guest');
    assert.equal(maskText('Rowan and Rowan Vale','Rowan, Rowan Vale','Rowan Vale'),'Rowan Vale and Rowan Vale');
    assert.equal(maskText('A+B, A.B, [Name], AAB','A+B, A.B, [Name]','$&'),'$&, $&, $&, AAB');
    assert.equal(maskText('Rowan, Jr. met Rowan.',['Rowan, Jr.'],'guest'),'guest met Rowan.');
    assert.equal(maskText('unmodified',' , ','guest'),'unmodified');
    const s=settingsWithDefaults({aliasAuto:false,aliasSource:'Rowan, Rowan Vale',aliasReplacement:'guest'});
    assert.equal(settingsWithDefaults(JSON.parse(JSON.stringify(s))).aliasSource,'Rowan, Rowan Vale');
});

import {bilingualSelection,rewriteTarget} from '../core.js';
test('bilingual wrapper and pair selections resolve just the translation before matching',()=>{
    for(const [l,r] of [['[',']'],['(',')'],['{','}']]){
        const msg=fixture(),wrapped=l+'방이 조용했다.'+r;
        const display='The door opened. '+l+'문이 열렸다.'+r+'\nThe room was quiet.\n'+wrapped;
        msg.extra.display_text=display;
        for(const selected of [wrapped,'The room was quiet.\n'+wrapped,'방이 조용했다.']){
            const inner=bilingualSelection(msg,display,originalSpan(display,selected));
            assert.equal(inner.text,'방이 조용했다.');
            const hit=selectionEdit(msg,inner.text);
            assert.equal(hit.text,'The room was quiet.');
            assert.equal(rewriteTarget({span:hit,target:{source:msg.mes}}).field,'original');
        }
    }
});
test('unaligned AI edit replaces only the selected display occurrence and keeps brackets and source',()=>{
    const msg=fixture(),raw=msg.mes;
    const display='The door opened. [네.]\nThe room was quiet. [네.]';
    const start=display.lastIndexOf('네.');
    const span=originalSpan(display,'네.',{full:display,start,end:start+2});
    const job={target:{source:raw},view:{text:display},displaySpan:span};
    const ai=rewriteTarget(job);
    assert.equal(ai.field,'translation');
    assert.equal(replaceSpan(ai.source,ai.span,'그래.'),'The door opened. [네.]\nThe room was quiet. [그래.]');
    assert.equal(msg.mes,raw);
    assert.equal(rewriteTarget({...job,fullDisplay:true}),null);
    assert.equal(rewriteTarget({...job,view:{text:'changed'}}),null);
    assert.equal(rewriteTarget({target:job.target}),null);
});
