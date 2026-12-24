# Chat Kit

Contextual message management and passage editing for SillyTavern.

## ⚡ Quick start

- Desktop: right-click a message.
- Mobile: double-tap the message header or blank space.
- Passage editing: select text, then choose the pencil.

## 📖 User guide

### Message menu

Copy original text, clean swipes, jump to a message, mask names, change connection settings, refresh ST, hide or delete messages. Inclusive ranges also work on the last message. Translation copying is available when the current swipe has valid Phrase Desk translation data.

### Name masking

Separate names with commas; longest matches take priority. Saved chats and prompts remain unchanged. The replacement is retained and active masking resets on chat change or refresh.

### Passage editing

Edit the selected original or a verified translation. Saving edited text as a new swipe is available on a swipeable latest AI message. AI editing requires Chat Completion.

With Phrase Desk 1.6.68 or later, Aa and the pencil share the same selection lifecycle; translation editing and retranslation require no additional integration switch. Copying and manual editing do not call models.

### Extension settings

The settings are grouped into four sections: menu triggers, chat information, individual menu items and passage editing. Menu and settings text match the SillyTavern theme font size. Chat History is the last recorded number of chat-history tokens in a Chat Completion prompt.
