# Chat Kit

Contextual chat management for SillyTavern 1.20+. Nothing is added to the message input bar.

## Installation

Open **Extensions → Install extension**, enter the URL below, and reload SillyTavern.

```text
https://github.com/AmbasaS2/chat-kit
```

## Quick start

- **Desktop:** right-click an unselected message. **Mobile:** long-press the message header or margin; normal long-press on message text remains available for native text selection.
- Select a single phrase inside a message to reveal the pencil. When Phrase Desk's selection button is shown, the pencil sits alongside it rather than adding another toolbar.
- Open **Extensions → Chat Kit** for feature toggles, capture aliases, connection settings and the interactive practice panel.

## Tools

| Tool | Behavior |
|---|---|
| Keep current swipe | Deletes other swipes of that message via native swipe deletion after confirmation. |
| Delete this message | Deletes only the selected message; a target check prevents stale edits. |
| Delete through latest | Confirms the number of messages and deletes from latest through the selected message, inclusive. |
| Hide / unhide | Excludes or restores the selected message in the prompt via SillyTavern’s native hide API. |
| Jump | Go to the first, middle, latest or a specified message index. |
| Edit selected text | Replaces only a verified source span. Existing markup must remain intact. |
| Capture alias | Changes visible message text and author names only. Off by default; resets on chat change or reload. |
| Refresh | Confirms before reloading the page. |

### Phrase Desk

Chat Kit can read a complete, verified canonical translation record from Phrase Desk and resolve a translated selection to its original unit or sentence. Partial or ambiguous alignments are refused; select a longer phrase or display the original.

The editor changes the original and the active swipe through the usual SillyTavern message events. Phrase Desk 1.6.67 or later enables manual original/translated pair edits for a verified single translation unit. If no bridge is installed or if a paired edit cannot be validated, edit the original and optionally request retranslation. No API request is performed automatically by Chat Kit; using the explicitly selected retranslation option invokes Phrase Desk.

### Connection settings

Open the **Connection settings** section and press **Load** to populate saved connection profiles, models and available presets. Model changes use the corresponding saved API configuration. Preset changes preserve the previous connection where supported. Applying a connection profile intentionally applies its configuration. Create and apply your own sampling presets. The optional Quick Reply profile variable accepts a global variable name, if a Quick Reply set reads one.

### Privacy and performance

Chat Kit uses the local SillyTavern chat, extension settings and existing command interfaces. Nothing is uploaded by Chat Kit. Capture aliases affect the DOM only (including copied visible text while enabled); they are not a security or redaction boundary. Disable alias mode before editing. Chat Kit uses delegated events and a short selection debounce, not continuous chat scanning, polling, or a MutationObserver. It does not rewrite other extensions' toolbar layouts.

The interactive practice panel uses fictional data and cannot change your chat. A standalone demo is in [docs/demo.html](docs/demo.html).

## Korean / 한국어

**확장 프로그램 → 확장 설치**에서 위 저장소 주소를 입력하세요. 입력창에 고정 버튼을 만들지 않습니다.

- PC에서 메시지를 우클릭하거나 모바일에서 메시지 헤더 및 여백을 길게 눌러 관리 메뉴를 엽니다. 본문을 길게 누르면 일반 텍스트 선택을 유지합니다.
- 드래그 후 연필 버튼을 눌러 선택 구간만 수정합니다. Phrase Desk의 Aa 버튼이 있으면 옆에 표시합니다.
- 메시지 단독 삭제, 선택 메시지부터 최신까지 삭제, 현재 스와이프만 남기기는 확인 후 실행합니다.
- 메시지 숨기기 및 숨김 해제는 실리태번의 기본 하이드 기능으로 해당 메시지만 프롬프트에서 제외하거나 복구합니다.
- 처음, 중간, 최신 및 직접 입력한 번호로 이동할 수 있습니다.
- 이름 가리기는 표시용으로만 동작합니다. 다른 채팅으로 이동하거나 새로고침하면 해제됩니다.
- 원문과 번역문 대응이 모호하면 추측하지 않습니다. Phrase Desk 1.6.67 이상과 연동되면 정확한 단일 번역 구간의 양쪽을 수정할 수 있습니다. 복잡한 구간은 원문 저장 후 필요 시 재번역하세요.
- 확장 설정에서 각 기능을 끄고 켤 수 있습니다. 연결 설정의 **조회** 버튼을 누른 뒤 모델, 프리셋, 프로필 및 샘플링을 관리하세요.
- **인터랙티브 사용 안내**에서 가상의 메시지로 기능을 체험할 수 있습니다.

삭제는 이미 저장된 로어북이나 별도 메모리 기록을 자동으로 제거하지 않습니다. 중요한 채팅은 삭제 전 백업하세요.

## Development

```sh
npm run check
```

GPL-3.0-or-later.
