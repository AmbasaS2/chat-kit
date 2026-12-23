/** Interactive practice panel: all data is fictional and stays inside this element. */
export function mountGuide(parent, korean=false){
    const t=(en,ko)=>korean?ko:en;
    const make=(tag,cls='',text='')=>{let e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
    const btn=(text,fn)=>{const e=make('button','ck-guide-button',text);e.type='button';e.addEventListener('click',fn);return e;};
    const root=make('section','ck-guide');
    const nav=make('nav','ck-guide-nav'),body=make('div','ck-guide-body');
    root.append(nav,body);parent.append(root);
    const demos=[
        {title:t('Menu','메뉴'),render(){
            const original=[t('The window was open.','창문이 열려 있었다.'),t('A bird flew past.','새 한 마리가 지나갔다.'),t('The room grew quiet.','방이 조용해졌다.')];
            let messages=original.map(text=>({text,hidden:false})), swipes=3,selected=1;
            const chat=make('div','ck-guide-example'),actions=make('div','ck-guide-actions'),status=make('p','ck-guide-status');
            const draw=()=>{chat.replaceChildren();messages.forEach((m,i)=>{let item=btn('#'+i+' '+m.text+(m.hidden?t(' (hidden)',' (숨김)'):''),()=>{selected=i;draw();});item.classList.toggle('ck-guide-selected',i===selected);chat.append(item);});if(!messages.length)chat.append(make('div','',t('No messages','메시지 없음')));};
            body.append(make('p','',t('Choose a message, then try the context menu actions.','메시지를 선택한 뒤 우클릭 메뉴에 해당하는 동작을 체험하세요.')),chat,actions,status);
            actions.append(btn(t('Keep swipe','스와이프 청소'),()=>{swipes=1;status.textContent=t('One swipe remains.','현재 스와이프 1개만 남았습니다.');}),
                btn(t('Hide / unhide','숨김 / 숨김 해제'),()=>{if(messages[selected]){messages[selected].hidden=!messages[selected].hidden;draw();status.textContent=messages[selected].hidden?t('Excluded from prompt.','프롬프트에서 제외했습니다.'):t('Restored to prompt.','프롬프트에 복원했습니다.');}}),
                btn(t('Delete one','이 메시지만 삭제'),()=>{if(messages.length){messages.splice(selected,1);selected=Math.min(selected,messages.length-1);draw();status.textContent=t('Message deleted.','메시지 1개를 삭제했습니다.');}}),
                btn(t('Delete through latest','최신까지 삭제'),()=>{if(messages.length){messages.splice(selected);selected=Math.max(0,messages.length-1);draw();status.textContent=t('Range deleted.','선택한 구간을 삭제했습니다.');}}),
                btn(t('Reset','초기화'),()=>{messages=original.map(text=>({text,hidden:false}));swipes=3;selected=1;draw();status.textContent=t('Three swipes.','스와이프 3개.');}));draw();status.textContent=t('Three swipes.','스와이프 3개.');
        }},
        {title:t('Edit','문장 수정'),render(){
            const display=make('div','ck-guide-example',t('The bird flew across the sky.','새가 하늘을 가로질러 날았다.'));
            const label1=make('label','ck-guide-label',t('Original','원문')),label2=make('label','ck-guide-label',t('Translation','번역문'));
            const original=make('textarea','ck-guide-input'),translated=make('textarea','ck-guide-input');
            original.rows=translated.rows=2;original.value='The bird flew across the sky.';translated.value='새가 하늘을 가로질러 날았다.';
            label1.append(original);label2.append(translated);body.append(make('p','',t('Select text in a chat to reveal the pencil. The corresponding original is shown with its translation when available.','채팅을 드래그해 연필 버튼을 누릅니다. 대응 정보가 있으면 원문과 번역문이 함께 표시됩니다.')),display,label1,label2,btn(t('Save practice edit','연습용 수정 저장'),()=>{display.textContent=korean?translated.value:original.value;}));
        }},
        {title:t('Capture alias','이름 가리기'),render(){
            const from=make('input','ck-guide-input'),to=make('input','ck-guide-input');from.value='Alex';to.value='user';
            const result=make('div','ck-guide-example');const label1=make('label','ck-guide-label',t('Name','대상 이름')),label2=make('label','ck-guide-label',t('Display as','표시할 이름'));
            label1.append(from);label2.append(to);let active=false;
            const sample='Alex, the train is here.';
            const refresh=()=>{result.textContent=active&&from.value?sample.split(from.value).join(to.value):sample;};
            body.append(make('p','',t('The capture alias changes display text only. It does not change the saved chat.','이름 가리기는 화면 표시만 변경합니다. 저장된 채팅은 바뀌지 않습니다.')),label1,label2,result,btn(t('Toggle alias','이름 가리기 전환'),()=>{active=!active;refresh();}));from.addEventListener('input',refresh);to.addEventListener('input',refresh);refresh();
        }},
        {title:t('Connections','연결 설정'),render(){
            const output=make('div','ck-guide-example');let model='Model A',preset='Preset A',profile='Profile A';
            const update=()=>output.textContent=t('Model','모델')+': '+model+'\n'+t('Preset','프리셋')+': '+preset+'\n'+t('Profile','프로필')+': '+profile;
            body.append(make('p','',t('Open Extension settings → Chat Kit → Connection settings. Load the available values before changing them.','확장 설정 → Chat Kit → 연결 설정에서 조회한 뒤 변경합니다.')),output,btn(t('Change model','모델 변경'),()=>{model=model==='Model A'?'Model B':'Model A';update();}),btn(t('Change preset','프리셋 변경'),()=>{preset=preset==='Preset A'?'Preset B':'Preset A';update();}),btn(t('Apply profile','연결 프로필 적용'),()=>{profile='Profile B';model='Model B';preset='Preset B';update();}));update();
        }},
    ];
    const buttons=demos.map((demo,i)=>btn(demo.title,()=>show(i)));
    nav.append(...buttons);
    function show(i){body.replaceChildren();buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));demos[i].render();}
    root.append(make('small','ck-guide-note',t('Practice only. No real chats or settings are changed.','연습용 예시이며 실제 채팅이나 설정은 변경되지 않습니다.')));
    show(0);return root;
}
