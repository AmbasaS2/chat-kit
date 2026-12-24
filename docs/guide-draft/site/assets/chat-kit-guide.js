/** Isolated, fictional web practice. No SillyTavern connection or API traffic. */
function mountGuide(parent,korean=false,kind="menu",withPhrase=false){
  const t=(en,ko)=>korean?ko:en;
  const make=(tag,cls='',text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=='')e.textContent=text;return e;};
  const button=(text,fn,cls='')=>{const e=make('button','ck-guide-button '+cls,text);e.type='button';e.addEventListener('click',fn);return e;};
  const note=txt=>make('p','ck-guide-note',txt);
  const row=(cls='ck-guide-actions')=>make('div',cls);
  const title=txt=>make('h3','ck-guide-title',txt);
  const label=(txt,input)=>{const l=make('label','ck-guide-label',txt);l.append(input);return l;};
  const field=(value='',type='text')=>{const e=make('input','ck-guide-input');e.type=type;e.value=value;return e;};
  const area=(value='',n=3)=>{const e=make('textarea','ck-guide-input');e.rows=n;e.value=value;return e;};
  const check=(txt,checked,fn)=>{const l=make('label','ck-guide-check'),e=make('input');e.type='checkbox';e.checked=checked;if(fn)e.addEventListener('change',()=>fn(e.checked));l.append(e,make('span','',txt));return {label:l,input:e};};
  const select=(values,active)=>{const e=make('select','ck-guide-input');for(const v of values){const o=make('option','',v);o.value=v;e.append(o);}e.value=active;return e;};
  const cloneMessages=()=>[
    {name:'Character',source:'The lantern was glowing.',translated:'등불이 빛나고 있었다.',hidden:false,swipes:1,user:true},
    {name:'Narrator',source:'The door opened slowly. Character A stepped inside.',translated:'문이 천천히 열렸다. 등장인물이 들어왔다.',hidden:false,swipes:1},
    {name:'Character',source:'Did you hear the bell?',translated:'',hidden:false,swipes:1,user:true},
    {name:'Narrator',source:'He turned toward the window. He smiled quietly.',translated:'그는 창가를 향해 돌아섰다. 그는 조용히 미소 지었다.',hidden:false,swipes:3},
  ].map(msg=>withPhrase?msg:{...msg,translated:''});
  const infoLabels={profile:t('Connection profile','연결 프로필'),model:t('Model','모델'),preset:t('Preset','프리셋'),historyTokens:'Chat History'};
  const itemLabels={undo:t('Undo edit','문장 수정 되돌리기'),copy:t('Copy original','원문 복사'),copyTranslation:t('Copy translation','번역문 복사'),swipes:t('Clean swipes','스와이프 청소'),jump:t('Jump to chat position','채팅 바로가기'),alias:t('Capture alias','이름 가리기'),connection:t('Connection settings','연결 설정'),reload:t('Refresh ST','ST 새로고침'),hide:t('Hide / unhide this message','이 메시지만 숨기기 / 해제'),rangeHide:t('Hide / unhide range','범위 숨기기 / 해제'),remove:t('Delete this message','이 메시지만 삭제'),truncate:t('Delete through latest','최신까지 삭제')};
  const defaults=()=>({contextMenu:true,mobileDoubleTap:true,selectionEdit:true,info:{profile:false,model:true,preset:true,historyTokens:true,labels:true},menu:Object.fromEntries(Object.keys(itemLabels).map(k=>[k,true]))});
  let editorSelection=null,selectionTimer=null;
  const tab=kind==='edit'?'edit':kind==='settings'?'settings':'menu', initialPage=['alias','connection'].includes(kind)?kind:'main';
  let settings=defaults(),messages=cloneMessages(),selected=3,page=initialPage,opened=true,aliasOn=false,aliasMasker=null,aliasSource='Character',aliasReplacement='user',info={profile:'Story profile',model:'Example model',preset:'Story',historyTokens:'16,566t'},sampling={temperature:'0.8',top_p:'0.9',max_tokens:'1024'},samplePresets=[],statusText='',draft=null,sampleCopy='';
  const root=make('section','ck-guide'),body=make('div','ck-guide-body'),status=make('p','ck-guide-status');
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  parent.append(root);root.append(body,status);
  function statusSet(text){statusText=text;status.textContent=text;}
  const m=()=>messages[selected]||null;
  const aliasNames=value=>[...new Set(String(value??'').split(/[,，]/u).map(s=>s.trim()).filter(Boolean))];
  const compileAlias=(names,replacement)=>{
    const pattern=new RegExp([...names].sort((a,b)=>b.length-a.length).map(name=>name.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')).join('|'),'g');
    return value=>String(value).replace(pattern,()=>replacement);
  };
  const masked=s=>aliasOn&&aliasMasker?aliasMasker(s):String(s);
  function reset(){window.getSelection()?.removeAllRanges();settings=defaults();messages=cloneMessages();selected=3;page=initialPage;opened=true;aliasOn=false;aliasMasker=null;aliasSource='Character';aliasReplacement='user';info={profile:'Story profile',model:'Example model',preset:'Story',historyTokens:'16,566t'};sampling={temperature:'0.8',top_p:'0.9',max_tokens:'1024'};samplePresets=[];draft=null;sampleCopy='';statusSet(t('Example reset.','체험 화면을 초기화했습니다.'));draw();}
  const showMenu=i=>{if(!messages[i])return;selected=i;opened=true;page='main';draw();};
  function chatView(){
    const chat=make('div','ck-guide-chat');
    if(!messages.length)chat.append(make('div','ck-guide-no-results',t('No messages. Reset the demo to start again.','메시지가 없습니다. 초기화하여 다시 체험할 수 있습니다.')));
    messages.forEach((msg,i)=>{
      const card=make('article','ck-guide-message'),head=make('div','ck-guide-header'),name=make('span','ck-guide-name'),blank=make('div','ck-guide-blank');
      name.append(make('span','ck-guide-avatar',masked(msg.name).slice(0,1)),make('span','',masked(msg.name)));
      head.append(name,make('span','ck-guide-tag','#'+i+(msg.hidden?' · '+t('Hidden','숨김'):'')+(msg.swipes>1?' · '+msg.swipes+' '+t('swipes','스와이프'):'')));
      card.classList.toggle('hidden-message',msg.hidden);card.setAttribute('aria-current',String(i===selected));
      card.append(head,make('p','ck-guide-text',masked(msg.source)));
      if(msg.translated)card.append(make('p','ck-guide-translation',masked(msg.translated)));
      blank.setAttribute('aria-label',t('Blank message space','메시지 빈 공간'));card.append(blank);
      card.addEventListener('contextmenu',e=>{if(!settings.contextMenu)return;e.preventDefault();showMenu(i);});
      let lastTap=0;
      for(const target of [head,blank])target.addEventListener('click',()=>{
        const now=Date.now();if(settings.mobileDoubleTap){if(lastTap&&now-lastTap<=450){lastTap=0;showMenu(i);}else lastTap=now;}
      });
      head.tabIndex=0;head.setAttribute('role','button');head.setAttribute('aria-label',t('Select message ','메시지 선택 ')+i);
      head.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showMenu(i);}});
      chat.append(card);
    });
    return chat;
  }
  function menuItem(txt,glyph,fn,{sub=false,tail='',disabled=false,danger=false}={}){
    const b=make('button','ck-guide-menu-item'+(danger?' danger':''));b.type='button';b.disabled=disabled;
    b.append(make('span','ck-guide-glyph',glyph),make('span','',txt));if(sub||tail)b.append(make('span','ck-guide-tail',sub?'›':tail));
    b.addEventListener('click',fn);return b;
  }
  function headBack(box,txt){const line=row('ck-guide-top');line.append(button('‹ '+t('Back','뒤로'),()=>{page=['model','preset','profile','sampling'].includes(page)?'connection':'main';draw();}),title(txt));box.append(line);}
  function divider(box){if(box.childElementCount&&!box.lastElementChild.classList.contains('ck-guide-line'))box.append(make('div','ck-guide-line'));}
  function submenu(id){page=id;draw();}
  function confirmDialog(txt,fn,action){page='confirm';draw();const box=body.querySelector('.ck-guide-popup');box.replaceChildren(title(txt));const actions=row();actions.append(button(t('Cancel','취소'),()=>{page='main';draw();}),button(action,()=>{fn();page='main';draw();},'danger'));box.append(actions);}
  async function copy(text,translated){sampleCopy=text;try{await navigator.clipboard.writeText(text);statusSet(translated?t('Translation copied.','번역문을 복사했습니다.'):t('Original copied.','원문을 복사했습니다.'));}catch{statusSet(t('Clipboard unavailable; the exact text is shown below.','클립보드에 접근할 수 없어 아래에 복사할 텍스트를 표시합니다.'));}draw();}
  function hideRange(a,b,unhide){let count=0;for(let i=a;i<=b;i++){const msg=messages[i];if(msg&&msg.hidden!==!unhide){msg.hidden=!unhide;count++;}}statusSet((unhide?t('Restored: ','숨김 해제: '):t('Hidden: ','숨김: '))+count);page='main';draw();}
  function removeRange(a,b){const count=b-a+1;messages.splice(a,count);selected=Math.max(0,Math.min(selected,messages.length-1));statusSet(t('Deleted: ','삭제: ')+count);}
  function jump(i){if(!Number.isInteger(i)||!messages[i])return;selected=i;page='main';opened=false;statusSet(t('Moved to message #','메시지 번호 #')+i);draw();body.querySelector('.ck-guide-message[aria-current="true"]')?.scrollIntoView({block:'nearest'});}
  function mainMenu(box,preview=false){
    const msg=m();if(!msg){box.append(note(t('Select an example message.','체험할 메시지를 선택하세요.')));return;}
    const keys=Object.keys(infoLabels).filter(k=>settings.info[k]);if(keys.length){
      const infoBox=make('div','ck-guide-menu-head');
      for(const k of keys){const line=make('div','ck-guide-info-row');if(settings.info.labels)line.append(make('span','',infoLabels[k]));line.append(make('span','',info[k]));infoBox.append(line);}box.append(infoBox);
    }
    const add=(k,glyph,fn,opts={})=>{if(settings.menu[k])box.append(menuItem(itemLabels[k],glyph,fn,opts));};
    if(msg.undo)add('undo','↶',()=>{Object.assign(msg,msg.undo);delete msg.undo;statusSet(t('Edit undone.','수정을 되돌렸습니다.'));draw();});
    add('copy','⧉',()=>copy(msg.source,false));
    if(msg.translated)add('copyTranslation','⧉',()=>copy(msg.translated,true));
    if(msg.swipes>1)add('swipes','⌫',()=>confirmDialog(t('Keep the current swipe only?','현재 스와이프만 남기시겠습니까?'),()=>{msg.swipes=1;statusSet(t('Only the current swipe remains.','현재 스와이프만 남겼습니다.'));},itemLabels.swipes));
    add('jump','↕',()=>submenu('jump'),{sub:true});add('alias','◉',()=>submenu('alias'),{sub:true});add('connection','⚙',()=>submenu('connection'),{sub:true});add('reload','↻',()=>confirmDialog(t('Reset the example screen?','체험 화면을 새로고침하시겠습니까?'),()=>{aliasOn=false;statusSet(t('Example refreshed.','체험 화면을 새로고침했습니다.'));},itemLabels.reload));
    if(settings.menu.hide||settings.menu.rangeHide)divider(box);
    if(settings.menu.hide)box.append(menuItem(msg.hidden?t('Unhide this message','이 메시지만 숨김 해제'):t('Hide this message','이 메시지만 숨기기'),'◉',()=>hideRange(selected,selected,msg.hidden)));
    add('rangeHide','◉',()=>submenu('visibility'),{sub:true});
    if(settings.menu.remove||settings.menu.truncate)divider(box);
    add('remove','×',()=>confirmDialog(t('Delete 1 message?','메시지 1개를 삭제하시겠습니까?'),()=>removeRange(selected,selected),t('Delete','삭제')),{danger:true});
    add('truncate','✂',()=>confirmDialog(t('Delete '+(messages.length-selected)+' message(s)?','메시지 '+(messages.length-selected)+'개를 삭제하시겠습니까?'),()=>removeRange(selected,messages.length-1),t('Delete','삭제')),{danger:true});
    if(box.lastElementChild?.classList.contains('ck-guide-line'))box.lastElementChild.remove();
    if(!box.childElementCount)box.append(note(t('All menu items are hidden.','표시할 메뉴 항목이 없습니다.')));
  }
  function popup(box){
    if(!opened){box.append(note(t('Open a message menu to practise.','메시지 메뉴를 열어 보세요.')));return;}
    if(page==='main'||!m()){mainMenu(box);return;}
    if(page==='confirm')return;
    if(page==='jump'){
      headBack(box,itemLabels.jump);[[t('First','처음'),0],[t('Middle','중간'),Math.floor((messages.length-1)/2)],[t('Latest','최신'),messages.length-1]].forEach(([txt,i])=>box.append(menuItem(txt,'↕',()=>jump(i))));
      const number=field(String(selected),'number');number.min='0';number.max=String(messages.length-1);box.append(label(t('Message number','메시지 번호'),number),button(t('Go','이동'),()=>jump(Number(number.value))));return;
    }
    if(page==='alias'){
      headBack(box,itemLabels.alias);const from=field(aliasSource),to=field(aliasReplacement);from.placeholder=t('Name, full name','이름, 전체 이름');
      box.append(label(t('Names to hide (comma-separated)','대상 이름'),from),label(t('Display as','표시할 이름'),to));
      const actions=row();if(aliasOn)actions.append(button(t('Unmask','해제'),()=>{aliasOn=false;page='main';draw();}));
      actions.append(button(t('Apply','적용'),()=>{const names=aliasNames(from.value);if(!names.length||!to.value.trim())return;aliasSource=names.join(', ');aliasReplacement=to.value.trim();aliasMasker=compileAlias(names,aliasReplacement);aliasOn=true;page='main';statusSet(t('Display alias applied.','표시할 이름을 적용했습니다.'));draw();},'primary'));box.append(actions);return;
    }
    if(page==='visibility'){
      headBack(box,itemLabels.rangeHide);
      const ranges=messages.length===1?[[selected,messages.length-1,t('Here through latest','여기부터 최신까지')]]:[[0,selected,t('First through here','처음부터 여기까지')],[selected,messages.length-1,t('Here through latest','여기부터 최신까지')]];
      for(const [a,b,txt] of ranges){for(const unhide of [false,true]){const count=messages.slice(a,b+1).filter(msg=>msg.hidden===unhide).length;box.append(menuItem(txt+(unhide?t(' unhide',' 숨김 해제'):t(' hide',' 숨기기')),'◉',()=>hideRange(a,b,unhide),{tail:String(count),disabled:count===0}));}divider(box);}
      if(box.lastElementChild?.classList.contains('ck-guide-line'))box.lastElementChild.remove();return;
    }
    if(page==='connection'){
      headBack(box,itemLabels.connection);for(const k of ['model','preset','profile'])box.append(menuItem(infoLabels[k],'⚙',()=>submenu(k),{sub:true,tail:info[k]}),note(info[k]));
      box.append(menuItem(t('Sampling settings','샘플링 설정'),'≡',()=>submenu('sampling'),{sub:true}));return;
    }
    if(['model','preset','profile'].includes(page)){
      const k=page;headBack(box,infoLabels[k]);
      const values=k==='model'?['Example model','Example small model']:k==='preset'?['Story','Concise']:['Story profile','Default profile'];
      for(const v of values)box.append(menuItem(v,v===info[k]?'✓':'○',()=>{info[k]=v;page='connection';statusSet(t('Example setting applied.','예시 설정을 적용했습니다.'));draw();}));
      return;
    }
    if(page==='sampling'){
      headBack(box,t('Sampling settings','샘플링 설정'));const inputs={};for(const [k,txt] of [['temperature','Temperature'],['top_p','Top P'],['max_tokens','Max tokens']]){const i=field(sampling[k],'number');i.step=k==='max_tokens'?'1':'0.1';inputs[k]=i;box.append(label(txt,i));}
      const values=()=>Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value]));
      const n=field('');n.placeholder=t('Preset name','프리셋 이름');box.append(label(t('Save preset','프리셋 저장'),n));
      const action=row();action.append(button(t('Save','저장'),()=>{if(n.value.trim()){samplePresets.push({name:n.value.trim(),values:values()});draw();}}),button(t('Apply','적용'),()=>{sampling=values();page='connection';statusSet(t('Example sampling applied.','예시 샘플링을 적용했습니다.'));draw();},'primary'));box.append(action);
      for(const p of samplePresets)box.append(button(p.name,()=>{sampling={...p.values};draw();}));return;
    }
  }
  function menuDemo(){
    const top=row('ck-guide-top');top.append(button(t('Reset example','초기화'),reset));
    const split=make('div','ck-guide-split'),stage=make('div','ck-guide-stage'),box=make('div','ck-guide-popup');
    stage.append(chatView());popup(box);split.append(stage,box);body.append(top,split);
    if(sampleCopy){const p=area(sampleCopy,2);p.readOnly=true;body.append(label(t('Copied text preview','복사할 텍스트 미리보기'),p));}
  }
  function settingsDemo(){
    const split=make('div','ck-guide-split'),form=make('div','ck-guide-settings'),preview=make('div','ck-guide-popup');
    form.append(make('div','ck-guide-settings-title','Chat Kit'));
    const group=name=>{const g=make('section','ck-guide-settings-group');g.append(make('b','',name));form.append(g);return g;};
    const open=group(t('Open menu','메뉴 열기'));
    for(const [k,name] of [['contextMenu',t('Right-click menu','우클릭 메뉴')],['mobileDoubleTap',t('Mobile double tap','모바일 더블탭')]])open.append(check(name,settings[k],v=>{settings[k]=v;refreshPreview();}).label);
    const infoGroup=group(t('Chat information','채팅 정보 표시'));
    const infoGrid=make('div','ck-guide-setting-grid');for(const [k,name] of Object.entries(infoLabels))infoGrid.append(check(name,settings.info[k],v=>{settings.info[k]=v;refreshPreview();}).label);
    infoGroup.append(infoGrid,check(t('Show information labels','정보 제목 함께 표시'),settings.info.labels,v=>{settings.info.labels=v;refreshPreview();}).label);
    const menuGroup=group(t('Menu items','메뉴 항목 표시'));
    const menuGrid=make('div','ck-guide-setting-grid');for(const [k,name] of Object.entries(itemLabels)){if(k==='copyTranslation'&&!withPhrase)continue;menuGrid.append(check(name,settings.menu[k],v=>{settings.menu[k]=v;refreshPreview();}).label);}
    menuGroup.append(menuGrid);
    const editGroup=group(t('Passage editing','문장 편집'));
    editGroup.append(check(t('Selection edit button','드래그 수정 버튼'),settings.selectionEdit,v=>{settings.selectionEdit=v;refreshPreview();}).label);
    function refreshPreview(){preview.replaceChildren();const temp=make('div','ck-guide-meta',t('Live menu preview','메뉴 미리보기'));preview.append(temp);mainMenu(preview,true);for(const el of [...preview.querySelectorAll('button')]){const display=make('div',el.className);display.append(...el.childNodes);el.replaceWith(display);}const state=make('div','ck-guide-line');preview.append(state,note(settings.selectionEdit?t('Selection pencil: enabled','드래그 수정 버튼: 사용 중'):t('Selection pencil: disabled','드래그 수정 버튼: 사용 안 함')));}
    if(!m()){messages=cloneMessages();selected=3;}
    refreshPreview();split.append(form,preview);body.append(split,button(t('Reset example','초기화'),reset));
  }
  function editorDemo(){
    let msg=messages.at(-1);if(!msg||msg.user){messages=cloneMessages();msg=messages.at(-1);}selected=messages.length-1;
    const stage=make('div','ck-guide-stage'),card=make('article','ck-guide-message'),header=make('div','ck-guide-header');
    if(!withPhrase)msg.translated='';
    header.append(make('span','ck-guide-name',msg.name),make('span','ck-guide-tag',msg.swipes+' '+t('swipes','스와이프')));
    const content=make('p','ck-guide-text',msg.source),translated=make('p','ck-guide-translation',msg.translated),buttons=row('ck-guide-select-actions'),editor=make('div','ck-guide-editor');
    editor.hidden=true;card.append(header,content);if(withPhrase)card.append(translated);card.append(buttons);stage.append(card);
    const controls=row('ck-guide-top');controls.append(button(t('Reset example','초기화'),reset));
    body.append(controls,stage,editor);
    function getDraft(){
      const sel=window.getSelection();if(!sel||sel.isCollapsed||!sel.rangeCount)return null;const range=sel.getRangeAt(0);
      if(withPhrase&&translated.contains(range.startContainer)&&translated.contains(range.endContainer)&&range.toString()==='그는 조용히 미소 지었다.'&&msg.source.includes('He smiled quietly.')){
        const start=msg.source.indexOf('He smiled quietly.');return {start,end:start+'He smiled quietly.'.length,source:'He smiled quietly.',paired:true,translation:'그는 조용히 미소 지었다.'};
      }
      if(!content.contains(range.startContainer)||!content.contains(range.endContainer))return null;
      if(range.startContainer!==content.firstChild||range.endContainer!==content.firstChild)return null;
      const start=range.startOffset,end=range.endOffset,source=msg.source.slice(start,end);if(!source.trim())return null;
      const paired=source==='He smiled quietly.'&&msg.translated.includes('그는 조용히 미소 지었다.');
      return {start,end,source,paired,translation:paired?'그는 조용히 미소 지었다.':msg.translated};
    }
    function showButtons(d){
      buttons.replaceChildren();if(withPhrase){const aa=button('Aa',()=>{
        const options=row('ck-guide-actions ck-guide-aa-menu');
        if(buttons.querySelector('.ck-guide-aa-menu')){buttons.querySelector('.ck-guide-aa-menu').remove();return;}
        options.append(button(t('Save expression','표현 저장'),()=>{statusSet(t('Example expression saved.','예시 표현을 저장했습니다.'));closeEditor();}),button(t('Learn about expression','표현 알아보기'),()=>{statusSet(t('Example only; no model request was made.','체험 화면에서는 모델을 호출하지 않습니다.'));closeEditor();}));buttons.append(options);
      });aa.title='Phrase Desk';buttons.append(aa);}
      if(settings.selectionEdit)buttons.append(button('✎ '+t('Edit','문장 수정'),()=>openEditor(d)));
    }
    function onSelection(){draft=getDraft();buttons.replaceChildren();if(draft)showButtons(draft);}
    editorSelection=onSelection;buttons.addEventListener('pointerdown',e=>{if(e.target.closest('button'))e.preventDefault();});
    content.addEventListener('mouseup',()=>{clearTimeout(selectionTimer);onSelection();});content.addEventListener('touchend',()=>{clearTimeout(selectionTimer);selectionTimer=setTimeout(onSelection,100);});content.addEventListener('keyup',onSelection);if(withPhrase){translated.addEventListener('mouseup',onSelection);translated.addEventListener('touchend',()=>{clearTimeout(selectionTimer);selectionTimer=setTimeout(onSelection,60);});}
    function closeEditor(){clearTimeout(selectionTimer);editor.hidden=true;draft=null;buttons.replaceChildren();window.getSelection()?.removeAllRanges();}
    function openEditor(d){
      clearTimeout(selectionTimer);editor.hidden=false;editor.replaceChildren(title(t('Edit selected text','문장 수정')));window.getSelection()?.removeAllRanges();buttons.replaceChildren();
      const orig=area(d.source,3),trans=area(d.translation,3);trans.readOnly=!d.paired;
      editor.append(label(t('Original','원문'),orig));if(d.translation)editor.append(label(d.paired?t('Translation','번역문'):t('Translation (reference)','번역문 (참고용)'),trans));
      const fork=check(t('Save as new swipe','새 스와이프로 저장'),false),retranslate=check(t('Retranslate after saving (optional API request)','저장 후 재번역 (선택 시 API 호출)'),false);
      editor.append(fork.label);if(msg.translated)editor.append(retranslate.label);
      const actions=row();let instruction=null;
      const ai=button(t('AI edit','AI 수정'),()=>{
        if(!instruction){instruction=area('',2);instruction.placeholder=t('Make the wording gentler.','더 자연스럽게 수정해 주세요.');editor.insertBefore(label(t('Edit instruction','수정 지시'),instruction),fork.label);ai.textContent=t('Rewrite','재작성');return;}
        if(!instruction.value.trim())return;orig.value='He offered a quiet smile.';fork.input.checked=true;statusSet(t('Fictional AI result; no API call was made.','예시 AI 수정 결과입니다. 실제 API는 호출하지 않았습니다.'));
      });actions.append(button(t('Cancel','취소'),closeEditor),ai,button(t('Save','저장'),()=>{
        const next=msg.source.slice(0,d.start)+orig.value+msg.source.slice(d.end);if(!next.trim()){statusSet(t('Use the message menu to delete the entire message.','메시지 전체 삭제는 메시지 메뉴를 사용하세요.'));return;}
        if(fork.input.checked&&orig.value===d.source){statusSet(t('Change the original before creating a new swipe.','새 스와이프로 저장하려면 원문을 수정하세요.'));return;}
        if(fork.input.checked&&d.paired&&trans.value!==d.translation){statusSet(t('Save the original as a new swipe first, then edit the translation.','새 스와이프로 원문을 먼저 저장한 뒤 번역문을 수정하세요.'));return;}
        msg.undo={source:msg.source,translated:msg.translated,swipes:msg.swipes};msg.source=next;if(fork.input.checked){msg.swipes++;msg.translated='';}else if(d.paired){msg.translated=msg.translated.replace(d.translation,trans.value);}content.textContent=msg.source;translated.textContent=msg.translated;header.lastElementChild.textContent=msg.swipes+' '+t('swipes','스와이프');closeEditor();statusSet(retranslate.input.checked?t('Saved. Retranslation was simulated, not sent.','저장했습니다. 재번역은 체험으로만 처리했습니다.'):t('Saved in the example.','체험 메시지에 저장했습니다.'));
      },'primary'));editor.append(actions,note(t('Empty the original field to delete only the selected passage. A real AI edit requires an active Chat Completion connection.','원문을 비우고 저장하면 선택한 부분만 삭제됩니다. AI 수정에는 Chat Completion 연결이 필요합니다.')));
    }
  }
  const onDocumentSelection=()=>{if(!root.isConnected||!editorSelection)return;clearTimeout(selectionTimer);selectionTimer=setTimeout(()=>editorSelection?.(),60);};
  if(tab==='edit')document.addEventListener('selectionchange',onDocumentSelection);
  function draw(){clearTimeout(selectionTimer);editorSelection=null;body.replaceChildren();status.textContent=statusText;if(tab==='menu')menuDemo();else if(tab==='settings')settingsDemo();else editorDemo();}
  draw();
  return ()=>{clearTimeout(selectionTimer);if(tab==='edit')document.removeEventListener('selectionchange',onDocumentSelection);root.remove();};
}

function mountChatKitGuide(scope,korean=false,initial=false){
  const mode=scope.querySelector('[data-ck-mode]');if(!mode)return {enabled:()=>false,dispose:()=>{}};
  const targets=[...scope.querySelectorAll('[data-ck-preview]')];
  let disposers=[];
  const render=()=>{
    const enabled=mode.checked;
    for(const el of scope.querySelectorAll('[data-ck-phrase]'))el.hidden=!enabled;
    for(const el of scope.querySelectorAll('[data-ck-alone]'))el.hidden=enabled;
    for(const fn of disposers)fn();
    disposers=targets.map(target=>mountGuide(target,korean,target.dataset.ckPreview,enabled));
  };
  mode.checked=Boolean(initial);mode.addEventListener('change',render);render();
  return {enabled:()=>mode.checked,dispose:()=>{mode.removeEventListener('change',render);for(const fn of disposers)fn();disposers=[];}};
}
if(document.querySelector('[data-ck-mode]'))mountChatKitGuide(document,document.documentElement.lang==='ko');
