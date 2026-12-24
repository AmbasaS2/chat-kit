// Bilingual Chat Kit guide; each example has independent state.
export function chatKitGuideMarkup(language){
 const ko=language==='ko',t=(a,b)=>ko?a:b;
 const e=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ex=(id,title,hint)=>'<section class="ck-guide-example" id="chat-kit-'+id+'">'+(title?'<h4>'+e(title)+'</h4>':'')+'<p class="ck-guide-hint">'+e(hint)+'</p><div class="chat-kit-web-panel" data-ck-preview="'+id+'"></div></section>';
 const notes=(...items)=>'<aside class="callout blue_bg ck-guide-notes">'+items.map(([a,b])=>'<div><strong>'+e(a)+'</strong><p>'+e(b)+'</p></div>').join('')+'</aside>';
 const sec=(title,body)=>'<section class="guide-section ck-guide-section"><h3>'+e(title)+'</h3>'+body+'</section>';
 return '<h2>'+t('⚡ 간단 사용 설명','⚡ Quick start')+'</h2>'+
 '<ul><li>'+t('PC: 메시지 우클릭','Desktop: right-click a message')+'</li><li>'+t('모바일: 메시지 이름·빈 여백 더블탭','Mobile: double-tap the message header or blank space')+'</li><li>'+t('문장 수정: 본문 드래그 → 연필','Passage editing: select text → pencil')+'</li></ul>'+
 '<h2>'+t('📖 사용 설명서','📖 User guide')+'</h2>'+
 '<p class="ck-guide-hint">'+t('아래 예시 화면은 실제 채팅과 API 연결에 영향을 주지 않습니다.','The examples below do not affect actual chats or API connections.')+'</p>'+
 sec(t('1. 메시지 메뉴','1. Message menu'),
  ex('menu','',t('메뉴에서 복사, 이동, 스와이프 청소, 숨기기 및 삭제를 사용해 보세요. 다른 메시지를 우클릭하거나 이름·빈 여백을 더블탭하면 대상이 바뀝니다.','Try copying, jumping, cleaning swipes, hiding and deleting. Right-click another message or double-tap its header or blank space to change the target.'))+
  notes([t('복사','Copy'),t('원문 복사와 번역문 복사는 별도 항목입니다. 번역문 복사는 현재 스와이프의 번역문이 확인된 경우에 표시됩니다.','Original and translated text are separate actions. Translation copying appears when the current swipe has a verified translation.')],
        [t('숨기기 / 삭제','Hide / Delete'),t('범위 숨기기·해제와 최신까지 삭제는 마지막 메시지에서도 사용할 수 있습니다. 이 경우 최신까지의 범위에는 선택한 메시지 한 개만 포함됩니다. 숨기기는 프롬프트에서 제외하는 동작이며 삭제는 되돌릴 수 없습니다. 별도로 저장한 로어북과 기억은 삭제하지 않습니다.','Range actions remain available on the last message, where a through-latest range contains just that message. Hiding excludes messages from the prompt; deletion is permanent. Separate lorebooks and saved memories are unaffected.')] ))+
 sec(t('2. 이름 가리기와 연결 설정','2. Name masking and connection settings'),
  ex('alias',t('이름 가리기','Name masking'),t('대상 이름과 표시할 이름을 입력하고 적용해 보세요.','Enter names and their replacement, then select Apply.'))+
  notes([t('대상 이름','Names to hide'),t('쉼표로 여러 이름을 입력할 수 있습니다. 겹치는 이름은 긴 이름부터 처리합니다. 저장된 채팅과 프롬프트는 변경하지 않으며, 표시할 이름은 유지하고 채팅 전환·새로고침 시 가리기 상태만 해제합니다.','Separate multiple names with commas. Longer matches take priority. Saved chats and prompts remain unchanged. The replacement is retained; active masking resets on chat change or refresh.')])+
  ex('connection',t('연결 설정','Connection settings'),t('모델, 프리셋, 연결 프로필 및 샘플링 설정을 열어 보세요.','Open the model, preset, connection profile and sampling settings.')))+
 sec(t('3. 문장 수정','3. Passage editing'),
  ex('edit','',t('원문을 드래그해 연필을 누르고, 선택한 문장만 수정하여 저장해 보세요.','Select part of the original, choose the pencil, edit the selection and save.'))+
  notes([t('선택 구간 편집','Edit the selected passage'),t('원문을 비우고 저장하면 선택한 구간만 삭제됩니다. 문장 수정 되돌리기는 메시지 메뉴에서 사용할 수 있습니다.','Clear the original field to remove the selected passage. Undo editing from the message menu.')],
        [t('새 스와이프 / AI 수정','New swipe / AI edit'),t('새 스와이프로 저장은 스와이프가 가능한 최신 AI 메시지에서 사용할 수 있습니다. AI 수정은 활성 Chat Completion 연결이 필요합니다.','Save as a new swipe is available on a swipeable latest AI message. AI editing requires an active Chat Completion connection.')]))+
 sec(t('4. Phrase Desk 연동','4. Phrase Desk compatibility'),
  ex('paired','',t('원문의 마지막 문장을 드래그해 Aa와 연필을 확인해 보세요. 다른 곳을 누르면 함께 사라집니다.','Select the final sentence in the original to see Aa and the pencil. Click elsewhere to dismiss both.'))+
  notes([t('드래그 버튼','Selection controls'),t('Phrase Desk 1.6.68 이상과 함께 사용하면 표현 기능(Aa)과 문장 수정(연필) 버튼이 동일한 선택 상태에서 함께 표시·해제됩니다. 별도의 연동 설정은 필요하지 않으며 Chat Kit 단독 사용도 가능합니다.','With Phrase Desk 1.6.68 or later, Aa (expressions) and the pencil (passage editing) share the same selection lifecycle. No additional integration switch is needed; Chat Kit also works independently.')],
        [t('원문과 번역문','Original and translation'),t('대응이 확인된 단일 번역 단위만 양쪽을 함께 편집할 수 있습니다. 불확실하거나 여러 단위에 걸친 번역문은 참고용으로 표시합니다. 복사할 때 병기 원문이 섞인 화면을 번역문 대신 사용하지 않습니다.','Only a verified single translation unit supports paired editing. Ambiguous or multi-unit translations are reference-only. A mixed bilingual display is never copied as the translation.')],
        [t('API 호출','API requests'),t('수동 편집과 복사는 모델을 호출하지 않습니다. Chat Kit에서 AI 수정 또는 저장 후 재번역을 명시적으로 실행할 때만 모델 요청이 발생합니다.','Manual editing and copying do not call a model. Chat Kit requests a model only for an explicit AI edit or retranslation after saving.')]))+
 sec(t('5. 확장 설정','5. Extension settings'),
  ex('settings','',t('체크박스를 바꿔 메시지 메뉴의 표시 항목을 확인해 보세요.','Toggle the checkboxes to preview the visible message menu items.'))+
  notes([t('메뉴 열기','Open menu'),t('PC 우클릭과 모바일 더블탭을 각각 켜거나 끌 수 있습니다. 모바일에서는 본문 텍스트 선택이 유지됩니다.','Toggle the desktop right-click and mobile double-tap triggers independently. Mobile text selection remains available.')],
        [t('채팅 정보 표시','Chat information'),t('연결 프로필, 모델, 프리셋, Chat History 및 정보 제목을 선택합니다. Chat History는 마지막으로 기록된 Chat Completion 프롬프트의 채팅 기록 토큰 수이며 전체 채팅의 실시간 합계가 아닙니다.','Choose connection profile, model, preset, Chat History and labels. Chat History is the last recorded number of chat-history tokens in a Chat Completion prompt, not a live total.')],
        [t('메뉴 항목 표시','Menu items'),t('원문 복사, 번역문 복사 등 각 메뉴를 독립적으로 켜거나 끌 수 있습니다. 스와이프 청소, 번역문 복사, 수정 되돌리기는 실행 가능한 메시지에서만 나타납니다.','Choose each individual action, including original and translation copying. Swipe cleanup, translation copying and undo appear only for eligible messages.')],
        [t('문장 편집','Passage editing'),t('드래그 수정 버튼을 끄면 연필 버튼이 나타나지 않습니다. Phrase Desk의 표현 기능 설정은 Phrase Desk에서 관리합니다.','Disabling the selection edit button hides the pencil. Phrase Desk expression settings are managed in Phrase Desk.')]));
}
export function chatKitGuide($,l){
 const quick=$('h2,h3').filter((_,n)=>/간단 사용 설명|Quick start/i.test($(n).text().trim())).first();
 const manual=$('h2,h3').filter((_,n)=>/사용 설명서|User guide/i.test($(n).text().trim())).first();
 if(!quick.length||!manual.length)throw Error('Chat Kit guide boundaries missing: '+l);
 let anchor=quick;while(anchor.parent().length&&anchor.parent()[0].type!=='root')anchor=anchor.parent();
 // This draft's markdown contains only the introduction and guide sections.
 anchor.nextAll().remove();anchor.replaceWith(chatKitGuideMarkup(l));
}
