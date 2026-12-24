# Chat Kit

Contextual message tools for SillyTavern. No permanent composer buttons.

## Phrase Desk compatibility

| Feature | Behaviour |
| --- | --- |
| Selection controls | With Phrase Desk 1.6.68 or later, Aa and the pencil appear and dismiss together. Chat Kit also works independently. |
| Copy | Original and translated text are separate actions. Translation copy uses the verified target-language cache for the current swipe rather than a bilingual projection. |
| Passage editing | Verified single translation units allow paired editing. Ambiguous or multiple units show a reference instead of guessing alignment. |
| Retranslation | Only an explicit retranslation or AI edit request makes an API request. |

Mode-specific display-only corrections may not map exactly to the target-only translation cache. The tool never copies a mixed original/translation display as the target-only text.

## Message menu

Right-click a message on desktop. On mobile, double-tap its header or blank message space without blocking native text selection.

| Action | Behaviour |
| --- | --- |
| Chat History | Last recorded conversation tokens included in a Chat Completion prompt, not a live total. |
| Clean swipes | Keep only the current swipe, after confirmation. |
| Jump to chat position | First, middle, latest or message number. |
| Capture alias | Enter multiple names separated by commas (e.g. Mina, Mina Vale); longer matches take priority. The replacement is retained. Saved messages and prompts stay unchanged, and active masking resets on chat change or reload. |
| Connection settings | Model, preset, connection profile and sampling settings. |
| Hide / unhide range | Inclusive first-through-here and here-through-latest ranges, even if only one message is included. |
| Delete through latest | Selected message through the latest, including a one-message range at the end. |

Hiding excludes messages from the prompt; deleting permanently removes chat messages. Separate lorebooks and memory records are not deleted automatically.

## Edit passage

Select text → pencil → edit original or verified translation → save.

- Clear the original field to delete only that passage.
- Use the message menu for whole-message deletion.
- Saving as a new swipe is available for the latest swipeable character message.
- AI editing requires an active Chat Completion connection.

## Extension settings

Explore the four annotated groups in the interactive settings tab. Choose menu triggers, chat information, individual menu items and the selection pencil independently.

# 한국어

한국어 사용설명서는 별도 페이지 원본을 사용합니다.
