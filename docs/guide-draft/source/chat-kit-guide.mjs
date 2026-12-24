// Bilingual Chat Kit guide; each example has independent state.
export function chatKitGuideMarkup(language){
 const ko=language==='ko',t=(a,b)=>ko?a:b;
 const e=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const sides=(alone,phrase)=>'<span data-ck-alone>'+e(alone)+'</span><span data-ck-phrase hidden>'+e(phrase)+'</span>';
 const ex=(id,title,hint,phraseHint)=>'<section class="ck-guide-example" id="chat-kit-'+id+'">'+(title?'<h4>'+e(title)+'</h4>':'')+'<p class="ck-guide-hint">'+(phraseHint?sides(hint,phraseHint):e(hint))+'</p><div class="chat-kit-web-panel" data-ck-preview="'+id+'"></div></section>';
 const notes=(...items)=>'<aside class="callout blue_bg ck-guide-notes">'+items.map(([a,b,mode])=>'<div'+(mode==='phrase'?' data-ck-phrase hidden':mode==='alone'?' data-ck-alone':'')+'><strong>'+e(a)+'</strong><p>'+e(b)+'</p></div>').join('')+'</aside>';
 const settingNotes=(...items)=>'<div class="ck-guide-settings-notes">'+items.map(([title,body,phrase])=>'<aside class="callout blue_bg ck-guide-notes"><div><strong>'+e(title)+'</strong><p>'+e(body)+'</p>'+(phrase?'<p data-ck-phrase hidden>'+e(phrase)+'</p>':'')+'</div></aside>').join('')+'</div>';
 const sec=(title,body)=>'<section class="guide-section ck-guide-section"><h3>'+e(title)+'</h3>'+body+'</section>';
 return '<div class="ck-guide-mode"><label><input type="checkbox" data-ck-mode /> '+e(t('Phrase Desk 사용 중','I use Phrase Desk'))+'</label><p>'+e(t('사용 환경에 맞게 설명서만 변경합니다. 실제 확장 설정에는 영향을 주지 않습니다.','Changes this guide only, not your extension settings.'))+'</p></div>'+
 '<h2>'+t('⚡ 간단 사용 설명','⚡ Quick start')+'</h2>'+
 '<ul><li>'+t('PC: 메시지 우클릭','Desktop: right-click a message')+'</li><li>'+t('모바일: 메시지 이름·빈 여백 더블탭','Mobile: double-tap the message header or blank space')+'</li><li>'+t('문장 수정: 본문 드래그 → 연필','Passage editing: select text → pencil')+'</li></ul>'+
 '<h2>'+t('📖 사용 설명서','📖 User guide')+'</h2>'+
 '<p class="ck-guide-hint">'+t('아래 예시 화면은 실제 채팅과 API 연결에 영향을 주지 않습니다.','The examples below do not affect actual chats or API connections.')+'</p>'+
 sec(t('1. 메시지 메뉴','1. Message menu'),
  ex('menu','',t('메뉴에서 복사, 이동, 스와이프 청소, 숨기기 및 삭제를 사용해 보세요. 다른 메시지를 우클릭하거나 이름·빈 여백을 더블탭하면 대상이 바뀝니다.','Try copying, jumping, cleaning swipes, hiding and deleting. Right-click another message or double-tap its header or blank space to change the target.'))+
  notes([t('원문 복사','Copy original'),t('화면에 표시되는 내용과 관계없이 저장된 메시지의 원문을 복사합니다.','Copies the original stored message.'),'alone'],
        [t('원문 / 번역문 복사','Copy original / translation'),t('번역문 복사는 현재 스와이프에 유효한 Phrase Desk 번역 데이터가 있을 때만 나타납니다. 원문과 번역문을 별도로 복사하며 병기 원문이 섞인 화면을 번역문으로 복사하지 않습니다.','Translation copying appears only when the current swipe has valid Phrase Desk translation data. Original and translation are separate; mixed bilingual displays are never copied as translations.'),'phrase'],
        [t('숨기기 / 삭제','Hide / Delete'),t('범위 숨기기·해제와 최신까지 삭제는 마지막 메시지에서도 사용할 수 있습니다. 이 경우 최신까지의 범위에는 선택한 메시지 한 개만 포함됩니다. 숨기기는 프롬프트에서 제외하는 동작이며 삭제는 되돌릴 수 없습니다. 별도로 저장한 로어북과 기억은 삭제하지 않습니다.','Range actions remain available on the last message, where a through-latest range contains just that message. Hiding excludes messages from the prompt; deletion is permanent. Separate lorebooks and saved memories are unaffected.')] ))+
 sec(t('2. 이름 가리기와 연결 설정','2. Name masking and connection settings'),
  ex('alias',t('이름 가리기','Name masking'),t('대상 이름과 표시할 이름을 입력하고 적용해 보세요.','Enter names and their replacement, then select Apply.'))+
  notes([t('대상 이름','Names to hide'),t('쉼표로 여러 이름을 입력할 수 있습니다. 겹치는 이름은 긴 이름부터 처리합니다. 저장된 채팅과 프롬프트는 변경하지 않으며, 표시할 이름은 유지하고 채팅 전환·새로고침 시 가리기 상태만 해제합니다.','Separate multiple names with commas. Longer matches take priority. Saved chats and prompts remain unchanged. The replacement is retained; active masking resets on chat change or refresh.')])+
  ex('connection',t('연결 설정','Connection settings'),t('모델, 프리셋, 연결 프로필 및 샘플링 설정을 열어 보세요.','Open the model, preset, connection profile and sampling settings.')))+
 sec(t('3. 문장 수정','3. Passage editing'),
  ex('edit','',t('원문을 드래그해 연필을 누르고, 선택한 문장만 수정하여 저장해 보세요.','Select part of the original, choose the pencil, edit the selection and save.'),t('원문의 마지막 문장을 드래그해 Aa와 연필을 확인하고 문장 수정 또는 표현 기능을 사용해 보세요.','Select the last sentence to reveal Aa and the pencil, then try passage editing or expression actions.'))+
  notes([t('선택 구간 편집','Edit the selected passage'),t('원문을 비우고 저장하면 선택한 구간만 삭제됩니다. 문장 수정 되돌리기는 메시지 메뉴에서 사용할 수 있습니다.','Clear the original field to remove the selected passage. Undo editing from the message menu.')],
        [t('새 스와이프 / AI 수정','New swipe / AI edit'),t('수정문을 새 스와이프로 저장하는 기능은 스와이프가 가능한 최신 AI 메시지에서 사용할 수 있습니다. 수동 편집은 모델을 호출하지 않으며 AI 수정에는 활성 Chat Completion 연결이 필요합니다.','Saving edited text as a new swipe is available on a swipeable latest AI message. Manual editing does not call a model; AI editing needs an active Chat Completion connection.')],
        [t('Aa와 연필','Aa and the pencil'),t('Phrase Desk 1.6.68 이상과 함께 사용하면 표현 기능(Aa)과 문장 수정(연필) 버튼이 동일한 선택 상태에서 함께 나타나고 사라집니다. 별도의 연동 설정은 필요하지 않습니다.','With Phrase Desk 1.6.68 or later, Aa (expressions) and the pencil (passage editing) share the same selection lifecycle. No additional integration setting is required.'),'phrase'],
        [t('번역문 편집 / 재번역','Translation editing / retranslation'),t('대응이 확인된 단일 번역 단위만 원문과 번역문을 함께 편집할 수 있습니다. 불확실하거나 여러 단위에 걸친 번역은 참고용으로 표시합니다. 저장 후 재번역을 선택한 경우에만 재번역을 요청합니다.','Only a verified single unit can be edited as a pair. Ambiguous or multi-unit translations are reference-only. Retranslation is requested only if explicitly selected after saving.'),'phrase']))+
 sec(t('4. 확장 설정','4. Extension settings'),
  ex('settings','',t('네 영역의 체크박스를 바꿔 메시지 메뉴의 표시 항목을 확인해 보세요. 메뉴와 글꼴 크기는 실리태번 테마에 맞춰 조정됩니다.','Toggle the four groups of checkboxes to preview the visible menu items. Menu and type sizes follow the SillyTavern theme font scale.'))+
  settingNotes([t('메뉴 열기','Open menu'),t('PC 우클릭과 모바일 더블탭을 각각 켜거나 끌 수 있습니다. 모바일에서는 본문 텍스트 선택이 유지됩니다.','Toggle the desktop right-click and mobile double-tap triggers independently. Mobile text selection remains available.')],
        [t('채팅 정보 표시','Chat information'),t('연결 프로필, 모델, 프리셋, Chat History 및 정보 제목을 선택합니다. Chat History는 마지막으로 기록된 Chat Completion 프롬프트의 채팅 기록 토큰 수이며 전체 채팅의 실시간 합계가 아닙니다.','Choose connection profile, model, preset, Chat History and labels. Chat History is the last recorded number of chat-history tokens in a Chat Completion prompt, not a live total.')],
        [t('메뉴 항목 표시','Menu items'),t('각 메뉴를 독립적으로 켜거나 끌 수 있습니다. 스와이프 청소와 수정 되돌리기는 실행 가능한 메시지에서만 나타납니다.','Toggle each menu action independently. Swipe cleanup and undo appear only for eligible messages.'),t('실제 확장 설정에는 번역문 복사 체크박스가 항상 표시됩니다. 켜 두어도 유효한 번역 데이터가 있는 메시지에서만 복사 메뉴가 나타납니다.','The translation-copy checkbox is always present in the actual extension settings. When enabled, the action appears only for messages with valid translation data.')],
        [t('문장 편집','Passage editing'),t('드래그 수정 버튼을 끄면 연필 버튼이 나타나지 않습니다.','Disabling the selection edit button hides the pencil.'),t('Aa 버튼의 사용 여부는 Phrase Desk에서 관리합니다.','Manage the Aa button in Phrase Desk.')]));

}
export function chatKitGuide($,l){
 const quick=$('h2,h3').filter((_,n)=>/간단 사용 설명|Quick start/i.test($(n).text().trim())).first();
 const manual=$('h2,h3').filter((_,n)=>/사용 설명서|User guide/i.test($(n).text().trim())).first();
 if(!quick.length||!manual.length)throw Error('Chat Kit guide boundaries missing: '+l);
 let anchor=quick;while(anchor.parent().length&&anchor.parent()[0].type!=='root')anchor=anchor.parent();
 // This draft's markdown contains only the introduction and guide sections.
 anchor.nextAll().remove();anchor.replaceWith(chatKitGuideMarkup(l));
}
