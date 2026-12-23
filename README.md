# Chat Kit

Contextual message tools for SillyTavern 1.20+. No permanent composer buttons.

## Installation

**Extensions → Install extension**:

```text
https://github.com/AmbasaS2/chat-kit
```

Reload SillyTavern after installing or updating.

## Message menu

Right-click a message on desktop, or long-press the message's header/name or blank margin on mobile. Long-pressing message text remains available for native text selection.

| Action | What it does |
|---|---|
| Clean swipes | Keep the active swipe and delete the others after confirmation, when there are multiple swipes. |
| Hide / unhide | Exclude or restore the selected message in the model prompt. |
| Jump to chat position | Go to the first, middle, latest or a numbered message. |
| Capture alias | Open a compact name/replacement editor and apply or remove the display-only alias. |
| Connection settings | View the current model, preset and connection profile; choose another or adjust sampling. |
| Refresh | Reload after confirmation. |
| Delete this message | Delete the selected message after confirmation. |
| Delete through latest | Delete the selected message and all later messages after confirming the count. |

Deleting chat messages does not delete separate lorebooks or memory records. Back up important chats.

## Edit selected text

Select text within a single message and press the pencil. Phrase Desk 1.6.68 or newer places the pencil together with Aa; Chat Kit also works independently. The editor wraps long text and centers in the visible viewport. Clearing the original field removes only that selected range, including complete inline emphasis. To delete the entire message, use the message menu.

For a translated selection, Chat Kit uses exact source-verified translation units where available. A verified single unit can be edited on both sides with Phrase Desk 1.6.67+. Multiple or partial aligned units show the translation for reference while you edit the original. If a previous translation has no reliable alignment, the same compact editor shows the selected text and the original; select the corresponding source range yourself, then edit it. Chat Kit never guesses a translation's source. Keep existing structural markup. Retranslation is an explicit optional request.

## Connection and aliases

Open **Connection settings** from the message menu. The current values are read on opening; saved choices are read only when opening each list. Model changes use saved API information; preset changes preserve the existing connection where supported. Capture aliases change display text only and reset on chat change or reload. They are not a security or redaction boundary. Quick Reply-specific profile settings belong to the Quick Reply set.

## Settings

The extension tab contains only three switches: context menu, mobile long press, and selection edit button. The interactive guide lives on the [website](https://ambasas2.github.io/en/chat-kit.html) and in [docs/demo.html](docs/demo.html). It uses fictional examples and does not alter real chats.

Local data stays local. Chat Kit uses delegated events and on-demand reads, not continuous polling or observers.

# 한국어

채팅에서 필요한 순간에만 사용하는 실리태번 1.20 이상용 도구입니다. 입력창에 고정 버튼을 추가하지 않습니다.

## 사용법

PC에서는 메시지를 우클릭하고 모바일에서는 메시지 헤더나 빈 여백을 길게 누릅니다. 본문 길게 누르기는 텍스트 선택을 유지합니다.

- **스와이프 청소**: 스와이프가 여러 개일 때 현재 스와이프만 남깁니다.
- **숨기기 / 숨김 해제**: 선택한 메시지를 프롬프트에서 제외하거나 복구합니다.
- **채팅 바로가기**: 처음, 중간, 최신 또는 지정한 메시지 번호로 이동합니다.
- **이름 가리기**: 대상 이름과 표시할 이름을 설정하고 적용하거나 해제합니다. 채팅 전환 및 새로고침 시 해제됩니다. 저장된 메시지와 프롬프트는 바뀌지 않습니다.
- **연결 설정**: 현재 모델, 프리셋, 연결 프로필을 확인하고 변경합니다. 샘플링 설정 및 사용자 프리셋도 여기에서 관리합니다. 빠답 전용 연결 프로필은 빠답에서 설정합니다.
- **새로고침**, **이 메시지만 삭제**, **최신까지 삭제**: 확인 후 실행합니다. 메모리와 로어북 등 별도 저장 데이터는 자동 삭제되지 않습니다.

## 문장 수정

드래그한 구간의 연필 버튼을 누릅니다. 수정창은 화면 가운데에 표시됩니다. 원문 칸을 비워 저장하면 선택한 범위만 삭제됩니다. 완전한 강조 서식도 함께 삭제하며 메시지 전체 삭제는 메시지 메뉴에서 실행합니다. Phrase Desk 1.6.68 이상에서는 Aa와 연필을 동시에 표시합니다. 원문과 번역문의 대응 정보가 있는 경우 정확한 범위를 표시합니다. 검증된 단일 번역 단위는 프데 1.6.67 이상에서 양쪽을 수정할 수 있습니다. 여러 단위의 번역문은 참고용으로 표시합니다. 대응 정보가 없는 과거 번역문은 선택한 문장과 원문을 표시하며, 원문에서 직접 수정할 범위를 선택할 수 있습니다. 자동 재번역 요청은 보내지 않습니다.

확장 설정에는 우클릭, 모바일 길게 누르기, 드래그 수정 버튼 스위치만 둡니다.

[한국어 사용설명서 및 인터랙티브 사용 안내](https://ambasas2.github.io/ko/chat-kit.html)

## Development

```sh
npm run check
```

GPL-3.0-or-later.
