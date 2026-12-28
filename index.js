import * as host from '../../../../script.js';
import {getContext, extension_settings} from '../../../../scripts/extensions.js';
import {hideChatMessageRange} from '../../../../scripts/chats.js';
import {executeSlashCommandsWithOptions} from '../../../../scripts/slash-commands.js';
import {bilingualSelection,rewriteTarget,settingsWithDefaults,recentHistoryTokens,snapshot,current,sourceOf,cachedTranslation,selectionEdit,replaceSpan,compatibleMarkup,swipeDeletionOrder,menuActions,aliasNames,createAliasMasker,safeSlashValue,originalSpan,activeCanonical,readableText,displayKey,applyDisplayPatch,mapCorrectedSelection,EditHistory,visibilityRuns,canFork} from './core.js';
import {parseProfileList,parseProfile,connectionSnapshot,applyModel,applyPreset,samplingValues} from './connection.js';

const NS='chat_kit', BRIDGE=Symbol.for('phrase-desk.chat-kit.v1'), PD_SYNC=Symbol.for('phrase-desk.selection-sync.v1'), CK_SYNC=Symbol.for('chat-kit.selection-ready.v1'), INSTANCE=Symbol.for('chat-kit.instance');
let settings, panel, popup, pencil, selectionJob, selectionTimer, touchDown, touchClick, firstTap, lastPointerType, busy=false;
const history=new EditHistory();
let ownEdit=null,scrollEpoch=0,overlayFrame=0,rewriteTask=null;
const overlayQueue=new Map();
let aliasOn=false, aliasMasker=null, masking=new Map(), listeners=[], hostListeners=[], popupAnchor=null, pairedBubble=null;
// Extension-authored text only. ST locale is fixed for the current page; resolve once on first display.
const UI_COPY = Object.freeze({
  "The operation could not be completed. Check the current chat or settings.": [
    "操作を完了できませんでした。現在のチャットまたは設定を確認してください。",
    "无法完成操作。请检查当前聊天或设置。",
    "No se pudo completar la operación. Revisa el chat o los ajustes actuales.",
    "無法完成操作。請檢查當前聊天或設定。"
  ],
  "Apply to original after saving (optional API request)": [
    "保存後に原文へ反映（選択時にAPIを使用）",
    "保存后同步到原文（选中时调用 API）",
    "Aplicar al original al guardar (solicitud API opcional)",
    "儲存後同步至原文（選取時呼叫 API）"
  ],
  "Could not apply the translation to the original. No edit was saved.": [
    "翻訳を原文に反映できませんでした。変更は保存されていません。",
    "无法将译文同步到原文。未保存修改。",
    "No se pudo aplicar la traducción al original. No se guardaron los cambios.",
    "無法將譯文同步至原文。未儲存修改。"
  ],
  "Back": [
    "戻る",
    "返回",
    "Volver",
    "返回"
  ],
  "Close": [
    "閉じる",
    "关闭",
    "Cerrar",
    "關閉"
  ],
  "Confirm": [
    "確認",
    "确认",
    "Confirmar",
    "確認"
  ],
  "Cancel": [
    "キャンセル",
    "取消",
    "Cancelar",
    "取消"
  ],
  "The chat, message or swipe has changed.": [
    "チャット、メッセージ、またはスワイプが変更されました。",
    "聊天、消息或滑动版本已更改。",
    "El chat, mensaje o variante ha cambiado.",
    "聊天、訊息或滑動版本已更改。"
  ],
  "Messages deleted.": [
    "メッセージを削除しました。",
    "已删除消息。",
    "Mensajes eliminados.",
    "已刪除訊息。"
  ],
  "Delete": [
    "削除",
    "删除",
    "Eliminar",
    "刪除"
  ],
  "Only the selected swipe remains.": [
    "選択中のスワイプのみ残しました。",
    "仅保留所选滑动版本。",
    "Solo queda la variante seleccionada.",
    "僅保留所選滑動版本。"
  ],
  "Clean swipes": [
    "スワイプ整理",
    "清理滑动版本",
    "Limpiar variantes",
    "清理滑動版本"
  ],
  "Jump to chat position": [
    "チャット内移動",
    "跳转聊天位置",
    "Ir a una posición del chat",
    "跳轉聊天位置"
  ],
  "First message": [
    "最初",
    "第一条",
    "Primer mensaje",
    "第一條"
  ],
  "Middle message": [
    "中央",
    "中间",
    "Mensaje central",
    "中間"
  ],
  "Latest message": [
    "最新",
    "最新",
    "Último mensaje",
    "最新"
  ],
  "Message number": [
    "メッセージ番号",
    "消息编号",
    "Número de mensaje",
    "訊息編號"
  ],
  "Go": [
    "移動",
    "前往",
    "Ir",
    "前往"
  ],
  "Capture alias": [
    "名前を隠す",
    "隐藏姓名",
    "Ocultar nombre",
    "隱藏姓名"
  ],
  "Names to hide (comma-separated)": [
    "隠す名前（カンマ区切り）",
    "要隐藏的姓名（逗号分隔）",
    "Nombres que ocultar (separados por comas)",
    "要隱藏的姓名（逗號分隔）"
  ],
  "Display as": [
    "表示名",
    "显示为",
    "Mostrar como",
    "顯示為"
  ],
  "Unmask": [
    "解除",
    "取消隐藏",
    "Revelar",
    "取消隱藏"
  ],
  "Apply": [
    "適用",
    "应用",
    "Aplicar",
    "套用"
  ],
  "Enter both names.": [
    "両方の名前を入力してください。",
    "请输入两个姓名。",
    "Introduce ambos nombres.",
    "請輸入兩個姓名。"
  ],
  "Hide / unhide range": [
    "範囲の非表示・解除",
    "隐藏/取消隐藏范围",
    "Ocultar/mostrar intervalo",
    "隱藏/取消隱藏範圍"
  ],
  "First through here": [
    "最初からここまで",
    "从第一条到此处",
    "Desde el inicio hasta aquí",
    "從第一條到此處"
  ],
  "Here through latest": [
    "ここから最新まで",
    "从此处到最新",
    "Desde aquí hasta el final",
    "從此處到最新"
  ],
  " unhide": [
    " を表示",
    " 取消隐藏",
    " mostrar",
    " 取消隱藏"
  ],
  " hide": [
    " を非表示",
    " 隐藏",
    " ocultar",
    " 隱藏"
  ],
  "None": [
    "未選択",
    "未选择",
    "Sin seleccionar",
    "未選擇"
  ],
  "Not counted": [
    "未集計",
    "未统计",
    "Sin contar",
    "未統計"
  ],
  "Unavailable": [
    "未確認",
    "未确认",
    "No disponible",
    "未確認"
  ],
  "Last recorded chat history included in a Chat Completion prompt, not a live total.": [
    "直近のチャット補完プロンプトに含まれた履歴の記録値です。全チャットのリアルタイム合計ではありません。",
    "最近一次聊天补全提示中包含的聊天记录统计值，并非全部聊天的实时总计。",
    "Último recuento del historial incluido en un prompt de Chat Completion; no es el total en directo.",
    "最近一次聊天補全提示中包含的聊天記錄統計值，並非全部聊天的實時總計。"
  ],
  "Undo edit": [
    "編集を元に戻す",
    "撤销编辑",
    "Deshacer edición",
    "撤銷編輯"
  ],
  "Copy original": [
    "原文をコピー",
    "复制原文",
    "Copiar original",
    "複製原文"
  ],
  "Copy translation": [
    "翻訳文をコピー",
    "复制译文",
    "Copiar traducción",
    "複製譯文"
  ],
  "On": [
    "使用中",
    "使用中",
    "Activo",
    "使用中"
  ],
  "Connection settings": [
    "接続設定",
    "连接设置",
    "Ajustes de conexión",
    "連線設定"
  ],
  "Refresh ST": [
    "STを再読み込み",
    "刷新 ST",
    "Recargar ST",
    "重新整理 ST"
  ],
  "Refresh SillyTavern?": [
    "SillyTavernを再読み込みしますか？",
    "刷新 SillyTavern 吗？",
    "¿Recargar SillyTavern?",
    "重新整理 SillyTavern 嗎？"
  ],
  "Unhide this message": [
    "このメッセージだけ表示",
    "仅取消隐藏此消息",
    "Mostrar solo este mensaje",
    "僅取消隱藏此訊息"
  ],
  "Hide this message": [
    "このメッセージだけ非表示",
    "仅隐藏此消息",
    "Ocultar solo este mensaje",
    "僅隱藏此訊息"
  ],
  "Delete this message": [
    "このメッセージだけ削除",
    "仅删除此消息",
    "Eliminar solo este mensaje",
    "僅刪除此訊息"
  ],
  "Delete through latest": [
    "最新まで削除",
    "删除至最新",
    "Eliminar hasta el final",
    "刪除至最新"
  ],
  "Edit selected text": [
    "選択テキストを編集",
    "编辑选中文本",
    "Editar texto seleccionado",
    "編輯選中文本"
  ],
  "No matching edit to undo.": [
    "元に戻せる編集がありません。",
    "没有可撤销的编辑。",
    "No hay una edición que deshacer.",
    "沒有可撤銷的編輯。"
  ],
  "The translation changed. Undo is unavailable.": [
    "翻訳が変更されたため元に戻せません。",
    "翻译已更改，无法撤销。",
    "La traducción cambió; no se puede deshacer.",
    "翻譯已更改，無法撤銷。"
  ],
  "Edit undone.": [
    "編集を元に戻しました。",
    "已撤销编辑。",
    "Edición deshecha.",
    "已撤銷編輯。"
  ],
  "Original copied.": [
    "原文をコピーしました。",
    "已复制原文。",
    "Original copiado.",
    "已複製原文。"
  ],
  "Translation copied.": [
    "翻訳文をコピーしました。",
    "已复制译文。",
    "Traducción copiada.",
    "已複製譯文。"
  ],
  "The translation changed.": [
    "翻訳が変更されました。",
    "翻译已更改。",
    "La traducción ha cambiado.",
    "翻譯已更改。"
  ],
  "Keep the existing translation formatting.": [
    "既存の翻訳の書式を維持してください。",
    "请保留现有译文格式。",
    "Conserva el formato de la traducción existente.",
    "請保留現有譯文格式。"
  ],
  "Phrase Desk could not accept this correction. Refresh or update Phrase Desk and try again.": [
    "Phrase Deskに修正を保存できませんでした。更新または再読み込みしてから再試行してください。",
    "无法将修正保存到 Phrase Desk。请刷新或更新后重试。",
    "Phrase Desk no pudo guardar la corrección. Recárgalo o actualízalo y vuelve a intentarlo.",
    "無法將修正儲存到 Phrase Desk。請重新整理或更新後重試。"
  ],
  "Translation saved.": [
    "翻訳を保存しました。",
    "已保存译文。",
    "Traducción guardada.",
    "已儲存譯文。"
  ],
  "Save edited text as a new swipe": [
    "修正した文章を新しいスワイプとして保存",
    "将修改后的文本另存为新滑动版本",
    "Guardar el texto editado como una nueva variante",
    "將修改後的文字另存為新滑動版本"
  ],
  "Close the other editor or wait for generation.": [
    "別のエディターを閉じるか、生成が終わるまでお待ちください。",
    "请关闭其他编辑器或等待生成完成。",
    "Cierra el otro editor o espera a que termine la generación.",
    "請關閉其他編輯器或等待生成完成。"
  ],
  "Rewriting…": [
    "AI編集中…",
    "AI 修改中…",
    "Editando con IA…",
    "AI 修改中…"
  ],
  "Rewrite complete": [
    "AI編集完了",
    "AI 修改完成",
    "Edición con IA completada",
    "AI 修改完成"
  ],
  "Rewrite failed": [
    "AI編集失敗",
    "AI 修改失败",
    "Error de edición con IA",
    "AI 修改失敗"
  ],
  "Rewrite stopped": [
    "AI編集を停止しました",
    "AI 修改已停止",
    "Edición con IA detenida",
    "AI 修改已停止"
  ],
  "Stop": [
    "停止",
    "停止",
    "Detener",
    "停止"
  ],
  "View result": [
    "結果を見る",
    "查看结果",
    "Ver resultado",
    "查看結果"
  ],
  "Continue editing": [
    "編集を続ける",
    "继续编辑",
    "Continuar editando",
    "繼續編輯"
  ],
  "Finish or close the existing rewrite first.": [
    "進行中のAI編集結果を先に処理してください。",
    "请先处理当前的 AI 修改结果。",
    "Termina o cierra la edición con IA en curso.",
    "請先處理當前的 AI 修改結果。"
  ],
  "The selected message changed.": [
    "選択したメッセージが変更されました。",
    "选中的消息已更改。",
    "El mensaje seleccionado ha cambiado.",
    "選中的訊息已更改。"
  ],
  "AI rewriting requires an active Chat Completion connection.": [
    "AI編集には有効なチャット補完接続が必要です。",
    "AI 修改需要有效的聊天补全连接。",
    "La edición con IA requiere una conexión de Chat Completion activa.",
    "AI 修改需要有效的聊天補全連線。"
  ],
  "Enter a valid original and edit instruction.": [
    "原文と編集指示を確認してください。",
    "请检查原文和修改指令。",
    "Introduce un original y una instrucción válidos.",
    "請檢查原文和修改指令。"
  ],
  "Use Phrase Desk to translate this swipe.": [
    "Phrase Deskでこのスワイプを翻訳してください。",
    "请使用 Phrase Desk 翻译这个滑动版本。",
    "Usa Phrase Desk para traducir esta variante.",
    "請使用 Phrase Desk 翻譯這個滑動版本。"
  ],
  "Saved as a new swipe.": [
    "新しいスワイプとして保存しました。",
    "已另存为新滑动版本。",
    "Guardado como nueva variante.",
    "已另存為新滑動版本。"
  ],
  "Original": [
    "原文",
    "原文",
    "Original",
    "原文"
  ],
  "Full translation": [
    "翻訳全文",
    "完整译文",
    "Traducción completa",
    "完整譯文"
  ],
  "Translation": [
    "翻訳",
    "译文",
    "Traducción",
    "譯文"
  ],
  "Selected text": [
    "選択したテキスト",
    "选中文本",
    "Texto seleccionado",
    "選中文本"
  ],
  "Translation is shown for reference.": [
    "翻訳は参考表示です。",
    "译文仅供参考。",
    "La traducción se muestra como referencia.",
    "譯文僅供參考。"
  ],
  "Retranslate after saving (optional API request)": [
    "保存後に再翻訳（任意のAPIリクエスト）",
    "保存后重新翻译（可选 API 请求）",
    "Volver a traducir al guardar (petición API opcional)",
    "儲存後重新翻譯（可選 API 請求）"
  ],
  "Edit instruction": [
    "編集指示",
    "修改指令",
    "Instrucción de edición",
    "修改指令"
  ],
  "Rewrite": [
    "書き直す",
    "重写",
    "Reescribir",
    "重寫"
  ],
  "AI edit": [
    "AI編集",
    "AI 修改",
    "Editar con IA",
    "AI 修改"
  ],
  "Save": [
    "保存",
    "保存",
    "Guardar",
    "儲存"
  ],
  "The message changed.": [
    "メッセージが変更されました。",
    "消息已更改。",
    "El mensaje ha cambiado.",
    "訊息已更改。"
  ],
  "Keep protected formatting, or select a complete formatted span.": [
    "保護された書式を維持するか、完全な書式範囲を選択してください。",
    "请保留受保护的格式，或选择完整的格式区间。",
    "Conserva el formato protegido o selecciona un fragmento con formato completo.",
    "請保留受保護的格式，或選擇完整的格式區間。"
  ],
  "Use the message menu to delete the entire message.": [
    "メッセージ全体を削除するにはメニューを使用してください。",
    "请使用消息菜单删除整条消息。",
    "Usa el menú del mensaje para eliminarlo por completo.",
    "請使用訊息菜單刪除整條訊息。"
  ],
  "Enable swipes on the latest character message to save a new swipe.": [
    "新しいスワイプを保存するには、最新のキャラクターメッセージのスワイプを有効にしてください。",
    "请启用最新角色消息的滑动功能，以保存新版本。",
    "Habilita las variantes del último mensaje del personaje para guardar una nueva.",
    "請啓用最新角色訊息的滑動功能，以儲存新版本。"
  ],
  "Save the original as a new swipe first, then edit its translation.": [
    "原文を先に新しいスワイプとして保存してから翻訳を編集してください。",
    "请先将原文另存为新滑动版本，再编辑译文。",
    "Guarda primero el original como nueva variante y después edita su traducción.",
    "請先將原文另存為新滑動版本，再編輯譯文。"
  ],
  "Change the original before creating a new swipe.": [
    "原文を変更してから新しいスワイプを作成してください。",
    "请先修改原文，再创建新滑动版本。",
    "Modifica el original antes de crear una variante.",
    "請先修改原文，再創建新滑動版本。"
  ],
  "Save original and display edits separately.": [
    "原文と翻訳の編集は別々に保存してください。",
    "请分别保存原文和译文的修改。",
    "Guarda por separado las ediciones del original y de la traducción.",
    "請分別儲存原文和譯文的修改。"
  ],
  "The edited pair cannot be aligned safely. Edit the fields separately.": [
    "原文と翻訳を安全に対応付けできません。個別に編集してください。",
    "无法安全对齐原文与译文。请分别编辑。",
    "No se pueden alinear los textos de forma segura. Edítalos por separado.",
    "無法安全對齊原文與譯文。請分別編輯。"
  ],
  "Use Phrase Desk to retranslate this message.": [
    "Phrase Deskでこのメッセージを再翻訳してください。",
    "请使用 Phrase Desk 重新翻译此消息。",
    "Usa Phrase Desk para volver a traducir este mensaje.",
    "請使用 Phrase Desk 重新翻譯此訊息。"
  ],
  "Message saved.": [
    "メッセージを保存しました。",
    "已保存消息。",
    "Mensaje guardado.",
    "已儲存訊息。"
  ],
  "Full original (no verified match)": [
    "原文全文（対応未確認）",
    "完整原文（未确认对应关系）",
    "Original completo (sin correspondencia verificada)",
    "完整原文（未確認對應關係）"
  ],
  "Save original": [
    "原文を保存",
    "保存原文",
    "Guardar original",
    "儲存原文"
  ],
  "Keep the existing formatting.": [
    "既存の書式を維持してください。",
    "请保留现有格式。",
    "Conserva el formato existente.",
    "請保留現有格式。"
  ],
  "Save translation": [
    "翻訳を保存",
    "保存译文",
    "Guardar traducción",
    "儲存譯文"
  ],
  "Model": [
    "モデル",
    "模型",
    "Modelo",
    "模型"
  ],
  "Preset": [
    "プリセット",
    "预设",
    "Preajuste",
    "預設"
  ],
  "Connection profile": [
    "接続プロファイル",
    "连接配置",
    "Perfil de conexión",
    "連線設定檔"
  ],
  "Sampling": [
    "サンプリング",
    "采样",
    "Ajustes de muestreo",
    "採樣"
  ],
  "Loading…": [
    "読み込み中…",
    "加载中…",
    "Cargando…",
    "載入中…"
  ],
  "No saved options.": [
    "保存された項目がありません。",
    "没有已保存的选项。",
    "No hay opciones guardadas.",
    "沒有已儲存的選項。"
  ],
  "Sampling settings": [
    "サンプリング設定",
    "采样设置",
    "Ajustes de muestreo",
    "採樣設定"
  ],
  "Reasoning effort": [
    "推論強度",
    "推理强度",
    "Esfuerzo de razonamiento",
    "推理強度"
  ],
  "Check the sampling fields.": [
    "サンプリング項目を確認してください。",
    "请检查采样参数。",
    "Revisa los campos de muestreo.",
    "請檢查採樣參數。"
  ],
  "Sampling applied.": [
    "サンプリングを適用しました。",
    "已应用采样设置。",
    "Muestreo aplicado.",
    "已套用採樣設定。"
  ],
  "Remove": [
    "削除",
    "删除",
    "Eliminar",
    "刪除"
  ],
  "Preset name": [
    "プリセット名",
    "预设名称",
    "Nombre del preajuste",
    "預設名稱"
  ],
  "Save preset": [
    "保存",
    "保存",
    "Guardar preajuste",
    "儲存"
  ],
  "Enter a name and valid values.": [
    "名前と有効な値を入力してください。",
    "请输入名称和有效参数。",
    "Introduce un nombre y valores válidos.",
    "請輸入名稱和有效參數。"
  ],
  "Open menu": [
    "メニューを開く",
    "打开菜单",
    "Abrir menú",
    "打開菜單"
  ],
  "Right-click menu": [
    "右クリックメニュー",
    "右键菜单",
    "Menú de clic derecho",
    "右鍵菜單"
  ],
  "Mobile double tap": [
    "モバイルでダブルタップ",
    "移动端双击",
    "Doble toque en móvil",
    "行動端雙擊"
  ],
  "Menu items": [
    "メニュー項目の表示",
    "显示菜单项目",
    "Mostrar opciones del menú",
    "顯示選單項目"
  ],
  "Hide / unhide this message": [
    "このメッセージだけ非表示・解除",
    "仅隐藏／取消隐藏此消息",
    "Ocultar/mostrar solo este mensaje",
    "僅隱藏／取消隱藏此訊息"
  ],
  "Chat information": [
    "チャット情報",
    "聊天信息",
    "Información del chat",
    "聊天信息"
  ],
  "Show information labels": [
    "情報のラベルも表示",
    "显示信息标签",
    "Mostrar etiquetas de información",
    "顯示信息標籤"
  ],
  "Passage editing": [
    "文章編集",
    "段落编辑",
    "Edición de texto",
    "段落編輯"
  ],
  "Selection edit button": [
    "選択編集ボタン",
    "选中文本编辑按钮",
    "Botón de edición de selección",
    "選中文本編輯按鈕"
  ],
  "Chat History": [
    "チャット履歴",
    "聊天记录",
    "Historial del chat",
    "聊天記錄"
  ],
  "Delete {0} message(s)? This cannot be undone.": [
    "メッセージ{0}件を削除しますか？元に戻せません。",
    "删除 {0} 条消息吗？此操作无法撤销。",
    "¿Eliminar {0} mensaje(s)? No se puede deshacer.",
    "刪除 {0} 條訊息嗎？此操作無法撤銷。"
  ],
  "Keep the current swipe and delete {0} other swipe(s)?": [
    "現在のスワイプを残して他の{0}件を削除しますか？",
    "保留当前滑动版本并删除其余 {0} 个版本吗？",
    "¿Conservar la variante actual y eliminar las otras {0}?",
    "保留當前滑動版本並刪除其餘 {0} 個版本嗎？"
  ],
  "Unhid {0} message(s).": [
    "メッセージ{0}件を表示しました。",
    "已取消隐藏 {0} 条消息。",
    "Se mostraron {0} mensaje(s).",
    "已取消隱藏 {0} 條訊息。"
  ],
  "Hid {0} message(s).": [
    "メッセージ{0}件を非表示にしました。",
    "已隐藏 {0} 条消息。",
    "Se ocultaron {0} mensaje(s).",
    "已隱藏 {0} 條訊息。"
  ],
  "Temperature": [
    "温度",
    "温度",
    "Temperatura",
    "溫度"
  ]
});
let cachedUiLocale;
function uiLocale(){
    if(cachedUiLocale!==undefined)return cachedUiLocale;
    try {
        const code=String(getContext()?.getCurrentLocale?.() || document.documentElement.lang || navigator.language || 'en').toLowerCase().replaceAll('_','-');
        cachedUiLocale=Intl.getCanonicalLocales(code)[0].toLowerCase();
    } catch { cachedUiLocale='en'; }
    return cachedUiLocale;
}
function tr(a,b,...values){
    const lang=uiLocale();
    const index=/^ja(?:-|$)/.test(lang)?0:/^zh-(?:hant|tw|hk|mo)(?:-|$)/.test(lang)?3:/^zh(?:-|$)/.test(lang)?1:/^es(?:-|$)/.test(lang)?2:-1;
    const text=/^ko(?:-|$)/.test(lang)?b:(index>=0?UI_COPY[a]?.[index]||a:a);
    return text.replace(/\{(\d+)\}/g,(match,i)=>values[Number(i)]===undefined?match:String(values[Number(i)]));
}
const ctx=()=>getContext();
const scope=()=>({chat:ctx().chat,chatId:host.getCurrentChatId()});
const notify=(s,kind='info')=>globalThis.toastr?.[kind]?.(s);
const errorText=()=>tr('The operation could not be completed. Check the current chat or settings.','작업을 완료하지 못했습니다. 현재 채팅 또는 설정을 확인해 주세요.');
const generation=()=>!!(host.isGenerating?.()||host.is_send_press||(typeof ctx().isGenerating==='function'?ctx().isGenerating():false));
const blocked=()=>busy||generation()||!!document.querySelector('#curEditTextarea, .edit_textarea');
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function icon(name){const e=node('i','fa-solid fa-'+name);e.setAttribute('aria-hidden','true');return e;}
function button(text,fn,cls='menu_button ck-button'){const e=node('button',cls,text);e.type='button';e.addEventListener('click',fn);return e;}
function listen(target,event,handler,options){target.addEventListener(event,handler,options);listeners.push(()=>target.removeEventListener(event,handler,options));}
function saveSettings(){extension_settings[NS]=settings;host.saveSettingsDebounced();}
function eventNames(){const c=ctx();return c.eventTypes||c.event_types||{};}
async function emit(name,...args){const e=eventNames()[name];if(e)await ctx().eventSource?.emit(e,...args);}
function bindHost(name,fn){const es=ctx().eventSource,e=eventNames()[name];if(e&&es?.on){es.on(e,fn);hostListeners.push(()=>es.removeListener?.(e,fn));}}
async function run(command){
    const result=await executeSlashCommandsWithOptions(command,{handleParserErrors:false,handleExecutionErrors:false});
    if(result?.isError||result?.isAborted)throw new Error('Command failed');
    return result?.pipe??'';
}
function findMessage(target){return target?.closest?.('#chat .mes[mesid]')||null;}
function mounted(index){return document.querySelector('#chat .mes[mesid="'+index+'"]');}
function targetFor(mes){const n=Number(mes?.getAttribute('mesid'));return Number.isInteger(n)&&n>=0?snapshot(scope(),n):null;}
function removePopup(){popup?._ckSaveAbort?.abort();popup?.remove();popup=null;popupAnchor=null;}
function removePencil(){pencil?.remove();pencil=null;selectionJob=null;pairedBubble?.classList.remove('ck-paired','ck-paired-right');pairedBubble=null;}
function coordinatedSelection(){const sync=globalThis[PD_SYNC];return typeof sync?.dismiss==='function'?sync:null;}
function clearLocalSelection(){clearTimeout(selectionTimer);selectionTimer=null;removePencil();}
function clearSelection(){
    if(settings.selectionEdit)try{coordinatedSelection()?.dismiss();}catch{}
    clearLocalSelection();
}
function closeAll(){resetTouch();removePopup();clearSelection();}
function viewport(){const v=window.visualViewport;return {left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||innerWidth,height:v?.height||innerHeight};}
function place(el,x,y){
    const v=viewport(),m=8;
    el.style.setProperty('--ck-max-width',Math.max(0,v.width-m*2)+'px');
    el.style.setProperty('--ck-max-height',Math.max(0,v.height-m*2)+'px');
    const r=el.getBoundingClientRect();
    el.style.left=Math.max(v.left+m,Math.min(x,v.left+v.width-r.width-m))+'px';
    el.style.top=Math.max(v.top+m,Math.min(y,v.top+v.height-r.height-m))+'px';
    if(el===popup)popupAnchor={x,y};
}
function repositionPopup(){
    resetTouch();
    if(popup&&popupAnchor){if(popupAnchor.center)placeEditor(popup);else place(popup,popupAnchor.x,popupAnchor.y);}
    clearSelection();
}
function makePopup(cls='ck-menu'){
    removePopup();popup=node('div','ck-popup '+cls);document.body.append(popup);return popup;
}
function menuItem(text,ico,action,{danger=false,tail='',disabled=false,submenu=false}={}){
    const e=node('button','ck-menu-item'+(danger?' ck-danger':''));
    e.type='button';e.disabled=disabled;
    if(ico)e.append(icon(ico));
    e.append(node('span','ck-menu-label',text));
    if(tail)e.append(node('span','ck-tail',tail));
    if(submenu){const chevron=icon('chevron-right');chevron.classList.add('ck-chevron');e.append(chevron);}
    e.addEventListener('click',async()=>{try{await action();}catch{notify(errorText(),'error');}});
    return e;
}
function panelHeader(el,title,back){
    const bar=node('div','ck-dialog-title');
    if(back){const backButton=button('',back,'ck-close');backButton.append(icon('chevron-left'));backButton.setAttribute('aria-label',tr('Back','뒤로'));bar.append(backButton);}
    bar.append(node('span','ck-panel-title',title));
    const close=button('',removePopup,'ck-close');close.append(icon('xmark'));close.setAttribute('aria-label',tr('Close','닫기'));bar.append(close);el.append(bar);
}
const separator=()=>node('div','ck-line');
function confirmAction(text,action,label=tr('Confirm','확인')){
    const el=makePopup('ck-dialog');
    el.setAttribute('role','dialog');el.setAttribute('aria-label',label);
    el.append(node('div','ck-dialog-title',label),node('p','ck-description',text));
    const actions=node('div','ck-actions');actions.append(button(tr('Cancel','취소'),removePopup),button(label,async()=>{
        removePopup();try{await action();}catch{notify(errorText(),'error');}
    },'menu_button ck-button ck-danger'));el.append(actions);
    const v=viewport();place(el,v.left+(v.width-el.offsetWidth)/2,v.top+(v.height-el.offsetHeight)/2);
}
async function withTarget(target,work,{range=false}={}){
    if(blocked()||!current(scope(),target,{range})){notify(tr('The chat, message or swipe has changed.','채팅, 메시지 또는 스와이프가 바뀌었습니다.'),'warning');return;}
    busy=true;try{await work();}finally{busy=false;}
}
async function deleteTarget(target,range){
    await withTarget(target,async()=>{
        const count=range ? target.length-target.index : 1;
        const ref=scope().chat, id=scope().chatId;
        // Native deletion owns message ids, metadata, swipe state, events and prompt bookkeeping.
        for(let i=0;i<count;i++){
            if(scope().chat!==ref||scope().chatId!==id||generation())throw new Error('Chat changed');
            const index=range?ref.length-1:target.index, before=ref.length;
            if(i===count-1&&ref[index]!==target.msg)throw new Error('Target changed');
            await host.deleteMessage(index,undefined,false,false);
            if(ref.length!==before-1)throw new Error('Native deletion did not complete');
        }
        await host.saveChatConditional();
        notify(tr('Messages deleted.','메시지를 삭제했습니다.'),'success');
    },{range:true});
}
function askDelete(target,range){
    const count=range?target.length-target.index:1;
    confirmAction(tr('Delete {0} message(s)? This cannot be undone.','메시지 {0}개를 삭제하시겠습니까? 되돌릴 수 없습니다.',count),()=>deleteTarget(target,range),tr('Delete','삭제'));
}
function askSwipes(target){
    const keep=Number(target.swipe),count=target.msg.swipes?.length||0, order=swipeDeletionOrder(count,keep);
    if(!order.length)return;
    confirmAction(tr('Keep the current swipe and delete {0} other swipe(s)?','현재 스와이프를 남기고 나머지 {0}개를 삭제하시겠습니까?',order.length),()=>withTarget(target,async()=>{
        if(target.msg.swipes.length!==count)throw new Error('Swipe count changed');
        history.drop(target.msg);
        for(const index of order){
            if(scope().chat!==target.chat||scope().chatId!==target.chatId||target.chat[target.index]!==target.msg||generation())throw new Error('Chat changed');
            const before=target.msg.swipes.length;
            await host.deleteSwipe(index,target.index);
            if(target.msg.swipes.length!==before-1||sourceOf(target.msg)!==target.source)throw new Error('Swipe changed');
        }
        await host.saveChatConditional();
        notify(tr('Only the selected swipe remains.','현재 스와이프만 남겼습니다.'),'success');
    }),tr('Clean swipes','스와이프 청소'));
}
function jumpMenu(target,x,y){
    const el=makePopup(),last=target.length-1;
    panelHeader(el,tr('Jump to chat position','채팅 바로가기'),()=>openMenu(target,x,y));
    const jump=async n=>{removePopup();if(scope().chat!==target.chat||scope().chatId!==target.chatId||n<0||n>=scope().chat.length)return;await run('/chat-jump '+n);};
    el.append(menuItem(tr('First message','처음'),'angles-up',()=>jump(0)),menuItem(tr('Middle message','중간'),'arrows-up-down',()=>jump(Math.floor(last/2))),menuItem(tr('Latest message','최신'),'angles-down',()=>jump(last)));
    const input=node('input','text_pole ck-jump-input');input.type='number';input.min='0';input.max=String(last);input.placeholder='0 – '+last;input.setAttribute('aria-label',tr('Message number','메시지 번호'));
    const row=node('div','ck-field-row');row.append(input,button(tr('Go','이동'),()=>{const n=Number(input.value);if(input.value!==''&&Number.isInteger(n)&&n>=0&&n<=last)jump(n).catch(()=>notify(errorText(),'error'));}));el.append(row);place(el,x,y);
}
function aliasSource(){return settings.aliasAuto?host.name1:settings.aliasSource;}
function restoreMask(){
    for(const [text,entry] of masking){if(text.nodeValue===entry.masked)text.nodeValue=entry.original;}
    masking.clear();
}
function applyMask(mes){
    if(!aliasOn||!aliasMasker||!mes)return;
    for(const body of mes.querySelectorAll('.mes_text,.name_text')){
        const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
        let text;
        while((text=walker.nextNode())){
            if(text.parentElement?.closest('script,style,textarea,input,button,svg,code,pre,[hidden]'))continue;
            const existing=masking.get(text);
            if(existing&&text.nodeValue===existing.masked)continue;
            const old=text.nodeValue,masked=aliasMasker(old);
            if(old!==masked){masking.set(text,{original:old,masked});text.nodeValue=masked;}
        }
    }
    // Detached message nodes no longer need restoration.
    for(const text of masking.keys())if(!text.isConnected)masking.delete(text);
}
function applyMaskVisible(){if(aliasOn)for(const mes of document.querySelectorAll('#chat .mes'))applyMask(mes);}
function applyAliasState(active){
    restoreMask();
    const names=active?aliasNames(settings.aliasAuto?[aliasSource()]:aliasSource()):[];
    aliasOn=names.length>0&&!!settings.aliasReplacement;
    aliasMasker=aliasOn?createAliasMasker(names,settings.aliasReplacement):null;
    if(aliasOn)applyMaskVisible();
}
function aliasMenu(target,x,y){
    const el=makePopup('ck-dialog ck-compact-panel');
    panelHeader(el,tr('Capture alias','이름 가리기'),()=>openMenu(target,x,y));
    const from=node('input','text_pole'),to=node('input','text_pole');
    from.value=aliasSource()||'';to.value=settings.aliasReplacement||'user';
    field(el,tr('Names to hide (comma-separated)','대상 이름 (쉼표로 구분)'),from);field(el,tr('Display as','표시할 이름'),to);
    const actions=node('div','ck-actions');
    if(aliasOn)actions.append(button(tr('Unmask','해제'),()=>{applyAliasState(false);removePopup();}));
    actions.append(button(tr('Apply','적용'),()=>{
        const source=from.value.trim(),replacement=to.value.trim();
        const auto=source===host.name1,names=aliasNames(auto?[source]:source);
        if(!names.length||!replacement)return notify(tr('Enter both names.','이름을 입력해 주세요.'),'warning');
        settings.aliasAuto=auto;settings.aliasSource=auto?'':names.join(', ');settings.aliasReplacement=replacement;
        saveSettings();applyAliasState(true);removePopup();
    }));el.append(actions);place(el,x,y);
}
async function changeVisibility(target,start,end,unhide,refs){
    await withTarget(target,async()=>{
        if(!refs.every((msg,i)=>target.chat[start+i]===msg))throw Error('Range changed');
        const {runs,count}=visibilityRuns(target.chat,start,end,unhide);
        if(!count)return;
        for(const [a,b] of runs){
            if(scope().chat!==target.chat||scope().chatId!==target.chatId||generation()||!refs.every((msg,i)=>target.chat[start+i]===msg))throw Error('Range changed');
            await hideChatMessageRange(a,b,unhide);
        }
        notify(unhide?tr('Unhid {0} message(s).','메시지 {0}개의 숨김을 해제했습니다.',count):tr('Hid {0} message(s).','메시지 {0}개를 숨겼습니다.',count),'success');
    },{range:true});
}
function visibilityMenu(target,x,y){
    if(!current(scope(),target,{range:true}))return removePopup();
    const el=makePopup();panelHeader(el,tr('Hide / unhide range','범위 숨기기 / 해제'),()=>openMenu(target,x,y));
    const ranges=[
        [0,target.index,tr('First through here','처음부터 여기까지')],
        [target.index,target.length-1,tr('Here through latest','여기부터 최신까지')],
    ];
    // Both endpoints are inclusive, including a one-message range. Avoid
    // duplicate choices when there is only one message in the chat.
    if(target.length===1)ranges.shift();
    let added=0;
    for(const [start,end,label] of ranges){
        if(end<start)continue;
        const refs=target.chat.slice(start,end+1);
        if(added)el.append(separator());
        for(const unhide of [false,true]){
            const {count}=visibilityRuns(target.chat,start,end,unhide);
            const text=label+(unhide?tr(' unhide',' 숨김 해제'):tr(' hide',' 숨기기'));
            el.append(menuItem(text,unhide?'eye':'eye-slash',()=>{removePopup();return changeVisibility(target,start,end,unhide,refs);},{disabled:!count||blocked(),tail:String(count)}));
        }
        added++;
    }
    place(el,x,y);
}
const chatInfoFields=[['profile','Connection profile','연결 프로필'],['model','Model','모델'],['preset','Preset','프리셋'],['historyTokens','Chat History','Chat History']];
function activeModel(context){
    const api=context.mainApi??host.main_api;
    if(api==='openai')return context.getChatCompletionModel?.();
    if(api==='novel')return host.nai_settings?.model;
    if(api==='textgenerationwebui'){
        const s=context.textCompletionSettings;
        if(s?.type==='ooba')return s.custom_model;
        if(s?.type==='huggingface')return 'tgi';
        if(s?.type)return s[s.type+'_model'];
    }
}
function addChatInfo(el,target){
    const selected=chatInfoFields.filter(([key])=>settings.chatInfo[key]);
    if(!selected.length)return;
    // Only read already-loaded host state, and only for the enabled fields.
    let context;
    const getHost=()=>context??=ctx();
    const read=key=>{
        switch(key){
            case 'profile':{
                const manager=extension_settings.connectionManager;
                return manager?.profiles?.find(p=>p.id===manager.selectedProfile)?.name||tr('None','미선택');
            }
            case 'model':return activeModel(getHost());
            case 'preset':return getHost().getPresetManager?.()?.getSelectedPresetName?.();
            case 'historyTokens':{
                const count=!host.isChatLoading&&host.getCurrentChatId()===target.chatId?recentHistoryTokens(host.itemizedPrompts,target.chat.length):null;
                return count===null?tr('Not counted','미집계'):count.toLocaleString(uiLocale())+'t';
            }
        }
    };
    const header=node('div','ck-chat-info');header.setAttribute('role','presentation');
    for(const [key,en,kr] of selected){
        const label=tr(en,kr);let value;
        try{value=read(key);}catch{}
        value=String(value||tr('Unavailable','미확인'));
        if(aliasOn&&aliasMasker)value=aliasMasker(value);
        const row=node('div','ck-chat-info-row');
        const detail=key==='historyTokens'?tr('Last recorded chat history included in a Chat Completion prompt, not a live total.','ST의 최근 Chat Completion 프롬프트에 포함된 채팅 기록 집계값입니다. 전체 채팅의 실시간 합계가 아닙니다.'):'';
        row.title=label+': '+value+(detail?'\n'+detail:'');
        if(settings.chatInfo.labels)row.append(node('span','ck-chat-info-label',label));
        row.append(node('span','ck-chat-info-value',value));header.append(row);
    }
    el.append(header,separator());
}
function openMenu(target,x,y){
    if(!target)return false;
    resetTouch();
    clearSelection();
    const el=makePopup();el.setAttribute('role','menu');
    addChatInfo(el,target);
    const actions=menuActions(settings,target.msg,target.length,target.index);
    const mutationDisabled=blocked();
    const dismiss=fn=>()=>{removePopup();return fn();};
    const separate=()=>{if(el.childElementCount&&!el.lastElementChild.classList.contains('ck-line'))el.append(separator());};
    if(settings.menu.undo&&undoRecord(target))el.append(menuItem(tr('Undo edit','문장 수정 되돌리기'),'rotate-left',dismiss(()=>undoEdit(target)),{disabled:mutationDisabled}));
    if(actions.includes('copy'))el.append(menuItem(tr('Copy original','원문 복사'),'copy',dismiss(()=>copyOriginal(target))));
    if(actions.includes('copyTranslation'))el.append(menuItem(tr('Copy translation','번역문 복사'),'copy',dismiss(()=>copyTranslation(target))));
    if(actions.includes('swipes'))el.append(menuItem(tr('Clean swipes','스와이프 청소'),'eraser',dismiss(()=>askSwipes(target)),{disabled:mutationDisabled}));
    if(actions.includes('jump'))el.append(menuItem(tr('Jump to chat position','채팅 바로가기'),'arrows-up-down',()=>jumpMenu(target,x,y),{submenu:true}));
    if(actions.includes('alias'))el.append(menuItem(tr('Capture alias','이름 가리기'),'eye-slash',()=>aliasMenu(target,x,y),{tail:aliasOn?tr('On','사용 중'):'',submenu:true}));
    if(actions.includes('connection'))el.append(menuItem(tr('Connection settings','연결 설정'),'plug',()=>connectionMenu(target,x,y),{submenu:true}));
    if(actions.includes('reload'))el.append(menuItem(tr('Refresh ST','ST 새로고침'),'rotate',dismiss(()=>confirmAction(tr('Refresh SillyTavern?','ST를 새로고침하시겠습니까?'),()=>location.reload(),tr('Refresh ST','ST 새로고침')))));
    if(actions.includes('hide')||actions.includes('rangeHide')){
        separate();
        const hidden=!!target.msg.is_system;
        if(actions.includes('hide'))el.append(menuItem(hidden?tr('Unhide this message','이 메시지만 숨김 해제'):tr('Hide this message','이 메시지만 숨기기'),hidden?'eye':'eye-slash',
            dismiss(()=>changeVisibility(target,target.index,target.index,hidden,[target.msg])),{disabled:mutationDisabled}));
        if(actions.includes('rangeHide'))el.append(menuItem(tr('Hide / unhide range','범위 숨기기 / 해제'),'eye-slash',()=>visibilityMenu(target,x,y),{disabled:mutationDisabled,submenu:true}));
    }
    if(actions.includes('remove')||actions.includes('truncate'))separate();
    if(actions.includes('remove'))el.append(menuItem(tr('Delete this message','이 메시지만 삭제'),'trash-can',dismiss(()=>askDelete(target,false)),{danger:true,disabled:mutationDisabled}));
    if(actions.includes('truncate'))el.append(menuItem(tr('Delete through latest','최신까지 삭제'),'scissors',dismiss(()=>askDelete(target,true)),{danger:true,disabled:mutationDisabled}));
    if(el.lastElementChild?.classList.contains('ck-line'))el.lastElementChild.remove();
    if(!el.childElementCount){removePopup();return false;}place(el,x,y);return true;
}
function ignored(target){return !!target?.closest?.('a,button,input,textarea,select,summary,[contenteditable=true],.mes_buttons,.mes_edit_buttons,.pd-menu,.pd-selection-bubble,.ck-popup,.ck-pencil,.pd-message-translate-btn');}
function activeSelection(){const sel=getSelection();return sel&&!sel.isCollapsed&&String(sel).trim();}
function onContext(e){
    // Mobile Safari can emit contextmenu as a MouseEvent without pointerType.
    // A physical mouse press replaces the last touch provenance in onDown.
    if(!settings.contextMenu||lastPointerType==='touch'||e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||ignored(e.target)||activeSelection())return;
    const mes=findMessage(e.target),target=targetFor(mes);if(!target)return;
    if(openMenu(target,e.clientX,e.clientY)){e.preventDefault();e.stopPropagation();}
}
function resetTouch(){touchDown=touchClick=firstTap=null;}
function updateMobileGesture(){
    document.documentElement.classList.toggle('ck-mobile-double-tap',settings.mobileDoubleTap);
    resetTouch();
}
function touchMessage(target){
    if(ignored(target)||target?.closest?.('.mes_reasoning,.mes_reasoning_details,.mes_button,.menu_button,[role=button],.pd-dialog,.pd-modal-backdrop,label,img,video,audio,canvas,svg,iframe,object,embed,pre,code,[contenteditable=true]'))return null;
    const mes=findMessage(target);
    if(!mes)return null;
    return target===mes||target.matches('.mes_block')||target.closest('.ch_name,.name_text,.timestamp,.mes_text')?mes:null;
}
function blankTap(mes,x,y){
    // Only a confirmed double tap reaches layout hit-testing. A single tap,
    // selection drag, scrolling and chat rendering never inspect text geometry.
    const hit=document.elementFromPoint(x,y);
    if(touchMessage(hit)!==mes)return false;
    const body=hit.closest('.mes_text');
    if(!body)return true; // already-allowed header or empty message/card padding
    const caret=document.caretRangeFromPoint?.(x,y);
    const pos=caret?null:document.caretPositionFromPoint?.(x,y);
    const text=caret?.startContainer??pos?.offsetNode,offset=caret?.startOffset??pos?.offset;
    if(!text||!body.contains(text))return false;
    // Empty leaf/line break is unambiguously blank; otherwise an element
    // boundary without a measurable nearby text run is ambiguous.
    if(text.nodeType!==Node.TEXT_NODE)return text===hit&&(!hit.childNodes.length||hit.childNodes.length===1&&hit.firstChild.nodeName==='BR');
    if(!hit.contains(text)||!text.length||!Number.isInteger(offset)||offset<0||offset>text.length)return false;
    const range=document.createRange();
    // The caret API snaps to the nearest insertion point, even in trailing
    // whitespace. Measure only the adjacent characters, never the full message.
    range.setStart(text,Math.max(0,offset-1));
    range.setEnd(text,Math.min(text.length,offset+1));
    let measured=false;
    for(const rect of range.getClientRects()){
        if(!rect.width||!rect.height)continue;
        measured=true;
        // Be conservative at glyph boundaries to leave native word selection alone.
        if(x>=rect.left-3&&x<=rect.right+3&&y>=rect.top-2&&y<=rect.bottom+2)return false;
    }
    return measured;
}
function onDown(e){
    scrollEpoch++;
    lastPointerType=e.pointerType||'mouse';
    touchDown=touchClick=null;
    if(e.target.closest?.('.pd-selection-bubble')&&!coordinatedSelection())clearSelection();
    if(rewriteTask&&e.target.closest?.('.ck-rewrite-status')){resetTouch();return;}
    if(popup&&!popup.contains(e.target))removePopup();
    if(lastPointerType!=='touch'||e.isPrimary===false||!settings.mobileDoubleTap){resetTouch();return;}
    const mes=touchMessage(e.target);
    if(!mes){resetTouch();return;}
    if(firstTap?.mes!==mes)firstTap=null;
    touchDown={mes,pointer:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};
}
function onMove(e){
    if(touchDown&&e.pointerId===touchDown.pointer&&Math.hypot(e.clientX-touchDown.x,e.clientY-touchDown.y)>12)resetTouch();
}
function onUp(e){
    const down=touchDown;touchDown=null;
    if(down){
        const time=performance.now();
        if(e.pointerType==='touch'&&e.isPrimary!==false&&e.pointerId===down.pointer&&down.mes.isConnected&&touchMessage(e.target)===down.mes&&time-down.time<=350&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<=12){
            touchClick={mes:down.mes,x:e.clientX,y:e.clientY,time};
        }else resetTouch();
    }
    if(!e.target.closest?.('.ck-pencil,.pd-selection-bubble'))scheduleSelection();
}
function finishTouchClick(e){
    if(!touchClick)return;
    const tap=touchClick;touchClick=null;
    if(!settings.mobileDoubleTap||!tap.mes.isConnected||touchMessage(e.target)!==tap.mes||performance.now()-tap.time>500||activeSelection()){resetTouch();return;}
    const previous=firstTap;
    if(previous?.mes===tap.mes&&tap.time-previous.time<=450&&Math.hypot(tap.x-previous.x,tap.y-previous.y)<=36){
        resetTouch();
        // Open only after the second native click arrives. Mounting a menu under
        // a still-pressed finger can select its text or retarget a synthetic click.
        if(!blankTap(tap.mes,previous.x,previous.y)||!blankTap(tap.mes,tap.x,tap.y))return;
        const target=targetFor(tap.mes);
        if(target&&openMenu(target,tap.x,tap.y))e.preventDefault();
    }else firstTap=tap;
}
function selectionInfo(){
    if(!settings.selectionEdit||aliasOn||blocked()||popup)return null;
    if(coordinatedSelection()&&document.activeElement?.matches('textarea,input,select'))return null;
    const s=getSelection();if(!s||s.isCollapsed||!s.rangeCount)return null;
    const range=s.getRangeAt(0),element=n=>n.nodeType===1?n:n.parentElement,start=element(range.startContainer),end=element(range.endContainer);
    const a=start?.closest('.mes_text'),b=end?.closest('.mes_text');
    if(!a||a!==b||!a.closest('#chat'))return null;
    const mes=findMessage(a),target=targetFor(mes),text=String(s).trim();
    if(!target||!text||text.length>10000)return null;
    const rects=Array.from(range.getClientRects()).filter(r=>r.width&&r.height),rect=rects.at(-1)||range.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    return {target,rect,text,range:range.cloneRange(),body:a};
}
function sameRange(a,b){
    return !!a&&!!b&&a.startContainer===b.startContainer&&a.endContainer===b.endContainer&&a.startOffset===b.startOffset&&a.endOffset===b.endOffset;
}
function scheduleSelection(){
    // With a coordinator the host selection event owns the single debounce,
    // including dismissal. Keep the independent path for standalone/older hosts.
    if(coordinatedSelection())return;
    if(!settings.selectionEdit||popup||document.querySelector('.pd-menu,.pd-dialog,.pd-modal-backdrop')){clearSelection();return;}
    clearTimeout(selectionTimer);
    if(!activeSelection()){removePencil();return;}
    // If integrated Phrase Desk is present, its settled selection event draws
    // our adjacent control synchronously, before the browser paints. The
    // one-shot fallback covers disabled/older PD and selections it doesn't use.
    const delay=globalThis[PD_SYNC]?420:globalThis[BRIDGE]?340:110;
    const live=getSelection();
    if(pencil&&selectionJob&&live?.rangeCount&&sameRange(selectionJob.range,live.getRangeAt(0))&&(!pairedBubble||pairedBubble.isConnected))return;
    selectionTimer=setTimeout(()=>{selectionTimer=null;if(!coordinatedSelection())showPencil();},delay);
}
function showPencil(pdOverride){
    const job=selectionInfo();
    if(!job){removePencil();return;}
    const pd=pdOverride===undefined?document.querySelector('.pd-selection-bubble'):pdOverride;
    if(pairedBubble&&pairedBubble!==pd){pairedBubble.classList.remove('ck-paired','ck-paired-right');pairedBubble=null;}
    if(!pencil){
        pencil=button('',()=>{
            const saved=selectionJob;clearSelection();
            if(saved)resolveEditJob(saved);
        },'ck-pencil');
        pencil.append(icon('pencil'));pencil.title=tr('Edit selected text','문장 수정');pencil.setAttribute('aria-label',pencil.title);
        pencil.addEventListener('pointerdown',e=>e.preventDefault());
        document.body.append(pencil);
    }
    // Reuse the exact selection control; do not tear down and repaint it.
    selectionJob=job;
    pencil.classList.remove('ck-paired-pencil','ck-paired-right');
    for(const name of ['width','height','bg','ink','radius','shadow','active'])pencil.style.removeProperty('--ck-pencil-'+name);
    if(pd?.isConnected){
        const r=pd.getBoundingClientRect(),v=viewport(),gap=0;
        if(r.width&&r.height){
            // Match the current companion material without watching its layout.
            const style=getComputedStyle(pd);
            pencil.style.setProperty('--ck-pencil-width',r.width+'px');
            pencil.style.setProperty('--ck-pencil-height',r.height+'px');
            pencil.style.setProperty('--ck-pencil-bg',style.background);
            pencil.style.setProperty('--ck-pencil-ink',style.color);
            pencil.style.setProperty('--ck-pencil-radius',style.borderRadius);
            pencil.style.setProperty('--ck-pencil-shadow',style.boxShadow);
            const active=style.getPropertyValue('--pd-surface-hover').trim();if(active)pencil.style.setProperty('--ck-pencil-active',active);
            const width=r.width;
            pairedBubble=pd;pd.classList.remove('ck-paired','ck-paired-right');
            if(r.right+gap+width<=v.left+v.width-8){
                pd.classList.add('ck-paired');pencil.classList.add('ck-paired-pencil');place(pencil,r.right,r.top);return;
            }
            if(r.left-gap-width>=v.left+8){
                pd.classList.add('ck-paired','ck-paired-right');pencil.classList.add('ck-paired-pencil','ck-paired-right');place(pencil,r.left-width,r.top);return;
            }
            place(pencil,r.right-width,r.bottom+3);return;
        }
    }
    place(pencil,job.rect.right-pencil.offsetWidth,job.rect.bottom+6);
}
function onPhraseSelectionReady(pd,state='ready'){
    clearTimeout(selectionTimer);selectionTimer=null;
    if(state==='dismiss'||!settings.selectionEdit||popup||document.querySelector('.pd-menu,.pd-dialog,.pd-modal-backdrop')){removePencil();return;}
    showPencil(pd||null);
}
onPhraseSelectionReady.supportsLifecycle=true;
// Read the visible text once, at the point where editing is requested.
function visibleParts(body,range=null){
    let before='',selected='',after='';
    const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
    let n,previousBlock=null;
    while((n=walker.nextNode())){
        const e=n.parentElement;
        if(!e||e.closest('script,style,noscript,template,button,textarea,svg,[hidden],[aria-hidden="true"]')||
            !e.getClientRects().length||getComputedStyle(e).visibility==='hidden')continue;
        const t=n.nodeValue||'';
        const block=e.closest('p,div,li,blockquote,pre,td,th,h1,h2,h3,h4,h5,h6')||body;
        const boundary=previousBlock&&previousBlock!==block?'\n':'';previousBlock=block;
        if(!range){selected+=boundary+t;continue;}
        const a=range.comparePoint(n,0),b=range.comparePoint(n,t.length);
        if(b<0){before+=boundary+t;continue;}if(a>0){after+=boundary+t;continue;}
        const start=n===range.startContainer?range.startOffset:0,end=n===range.endContainer?range.endOffset:t.length;
        if(start||!selected)before+=boundary;else selected+=boundary;
        before+=t.slice(0,start);selected+=t.slice(start,end);after+=t.slice(end);
    }
    return {before:before.slice(-160),after:after.slice(0,160),full:before+selected+after,start:before.length,end:before.length+selected.length,selected};
}
const OVERLAY='chatKitTranslationEdits';
function translationView(msg){
    const base=msg?.extra?.display_text,source=sourceOf(msg);
    if(typeof base!=='string'||source===null||!base||!msg.extra?.phraseDesk&&!msg.extra?.phraseDeskOriginal)return null;
    const key=displayKey(source,base),patch=msg.extra?.[OVERLAY]?.[key];
    return {base,key,patch,text:applyDisplayPatch(base,patch)};
}
function removeLegacyOverlay(msg,key){
    for(const extra of new Set([msg.extra,msg.swipe_info?.[Number(msg.swipe_id)]?.extra].filter(Boolean))){
        if(!extra[OVERLAY]||!Object.hasOwn(extra[OVERLAY],key))continue;
        const entries={...extra[OVERLAY]};delete entries[key];
        if(Object.keys(entries).length)extra[OVERLAY]=entries;else delete extra[OVERLAY];
    }
}
function paintOverlay(target,force=false){
    if(!target||!current(scope(),target))return;
    const view=translationView(target.msg),mes=mounted(target.index),body=mes?.querySelector('.mes_text');
    if(!view||!body||body.querySelector('textarea,input,[contenteditable=true]'))return;
    const shown=readableText(visibleParts(body).full);
    // Never replace an original preview or another display.
    if(!force&&shown!==readableText(view.base))return;
    if(!force&&view.text===view.base)return;
    host.updateMessageBlock(target.index,{...target.msg,extra:{...target.msg.extra,display_text:view.text}});
    if(aliasOn)applyMask(mes);
}
function queueOverlay(index){
    const target=snapshot(scope(),index);
    if(!target||!translationView(target.msg)?.patch)return;
    overlayQueue.set(index,target);
    if(overlayFrame)return;
    overlayFrame=requestAnimationFrame(()=>{
        overlayFrame=0;
        const jobs=[...overlayQueue.values()];overlayQueue.clear();
        for(const t of jobs)paintOverlay(t);
    });
}
function clearOverlayQueue(){
    if(overlayFrame)cancelAnimationFrame(overlayFrame);overlayFrame=0;overlayQueue.clear();
}
function queueMountedOverlays(){
    if(!ctx().chat.some(msg=>msg.extra?.[OVERLAY]))return;
    for(const mes of document.querySelectorAll('#chat .mes[mesid]'))queueOverlay(Number(mes.getAttribute('mesid')));
}
function resolveEditJob(job){
    if(!current(scope(),job.target)||!job.body.isConnected)return;
    const context=visibleParts(job.body,job.range);
    if(!context.selected.trim())return;
    job.context=context;
    const view=translationView(job.target.msg);
    const shown=readableText(context.full),source=readableText(job.target.source);
    if(view&&shown!==source){
        // Match against the currently displayed translation, including any local edits.
        job.displaySpan=originalSpan(view.text,job.text,context);
        const inner=bilingualSelection(job.target.msg,view.text,job.displaySpan);
        if(inner&&inner!==job.displaySpan){
            job.displaySpan=inner;
            job.text=inner.text;
            job.context={full:view.text,start:inner.start,end:inner.end,selected:inner.text,
                before:view.text.slice(Math.max(0,inner.start-160),inner.start),after:view.text.slice(inner.end,inner.end+160)};
        }
        if(!job.displaySpan&&view.text.trim()){
            job.displaySpan={start:0,end:view.text.length,text:view.text};job.fullDisplay=true;
        }
        job.view=view;
        if(job.displaySpan&&!job.fullDisplay){
            let basis=view.text,span=job.displaySpan;
            if(view.patch){span=mapCorrectedSelection(view.base,basis,view.patch,span);basis=view.base;}
            let native=null;
            try{native=globalThis[BRIDGE]?.displayEditInfo?.({message:job.target.msg,source:job.target.source});}catch{}
            if(native){span=mapCorrectedSelection(native.base,basis,native.patch,span);basis=native.base;}
            if(span&&(view.patch||native)){
                job.span=selectionEdit(job.target.msg,span.text,{full:basis,start:span.start,end:span.end,
                    before:basis.slice(Math.max(0,span.start-160),span.start),after:basis.slice(span.end,span.end+160)});
                job.corrected=true;
            }else if(!view.patch&&!native)job.span=selectionEdit(job.target.msg,job.text,job.context);
        }else if(!view.patch)job.span=selectionEdit(job.target.msg,job.text,job.context);
    }else job.span=originalSpan(job.target.source,job.text,context);
    openEditor(job);
}
function captureScroll(index){
    const chat=document.getElementById('chat'),mes=mounted(index);
    return {chat,top:mes?.getBoundingClientRect().top,epoch:scrollEpoch,id:scope().chatId,msg:scope().chat[index]};
}
function restoreScroll(anchor,index){
    const apply=()=>{
        if(scrollEpoch!==anchor.epoch||scope().chatId!==anchor.id||scope().chat[index]!==anchor.msg||!Number.isFinite(anchor.top))return;
        const mes=mounted(index);if(!mes)return;
        const delta=mes.getBoundingClientRect().top-anchor.top;
        if(Math.abs(delta)<1)return;
        if(anchor.chat&&anchor.chat.scrollHeight>anchor.chat.clientHeight+1){anchor.chat.scrollTop+=delta;}
        else window.scrollBy({top:delta,behavior:'instant'});
    };
    apply();requestAnimationFrame(apply);
}
function setTokenCount(msg,index,value){
    const extra=msg.extra??={};
    const slot=msg.swipe_info?.[Number(msg.swipe_id)]?.extra;
    for(const e of new Set([extra,slot].filter(Boolean))){
        if(value==null)delete e.token_count;else e.token_count=value;
    }
    const counter=mounted(index)?.querySelector('.tokenCounterDisplay');
    if(counter)counter.textContent=value==null?'':value+'t';
}
function needsTokenCount(msg){
    return !!ctx().powerUserSettings?.message_token_count_enabled||Number.isFinite(msg.extra?.token_count);
}
async function refreshTokens(target){
    const count=ctx().getTokenCountAsync;
    if(typeof count!=='function')return;
    const reasoning=target.msg.extra?.reasoning||'';
    try{
        const value=await count(reasoning+target.source,0);
        const now=scope();
        // A late result may not write into a different message or swipe.
        if(now.chat!==target.chat||now.chatId!==target.chatId||now.chat[target.index]!==target.msg||
            sourceOf(target.msg)!==target.source||target.msg.swipe_id!==target.swipe||(target.msg.extra?.reasoning||'')!==reasoning||
            !Number.isFinite(value)||value<0)return;
        setTokenCount(target.msg,target.index,value);await host.saveChatConditional();
    }catch{}
}
async function mutateSource(target,next,paired=null){
    const {msg,index}=target,anchor=captureScroll(index),previous=msg.mes;
    const recalc=next!==target.source&&needsTokenCount(msg),previousExtra=paired?structuredClone(msg.extra):null;
    ownEdit=msg;
    try{
        msg.mes=next;if(msg.swipe_id!=null)msg.swipes[Number(msg.swipe_id)]=next;
        if(paired)try{paired.commit();}catch(error){
            msg.mes=previous;if(msg.swipe_id!=null)msg.swipes[Number(msg.swipe_id)]=target.source;
            msg.extra=previousExtra;throw error;
        }
        if(recalc)setTokenCount(msg,index,null);
        if(host.chat_metadata)host.chat_metadata.tainted=true;
        if(next!==target.source)await emit('MESSAGE_EDITED',index);
        const live=()=>scope().chat===target.chat&&scope().chatId===target.chatId&&target.chat[index]===msg&&msg.swipe_id===target.swipe&&sourceOf(msg)===next;
        if(!live())throw Error('Edit target changed');
        host.updateMessageBlock(index,msg);
        const renderedDisplay=msg.extra?.display_text;
        await emit('MESSAGE_UPDATED',index);
        if(!live())throw Error('Edit target changed');
        if(msg.extra?.display_text!==renderedDisplay)host.updateMessageBlock(index,msg);
        restoreScroll(anchor,index);
        await host.saveChatConditional();
        if(recalc&&live()){const saved=snapshot(scope(),index);if(saved)void refreshTokens(saved);}
    }finally{ownEdit=null;}
}
function historyRecord(target,afterSource,details={}){
    return {msg:target.msg,chat:target.chat,chatId:target.chatId,swipe:target.swipe,beforeSource:target.source,afterSource,...details};
}
function undoRecord(target){
    const record=history.latest(target);
    if(!record)return null;
    if(record.kind==='paired'){
        const unit=activeCanonical(target.msg)?.record?.units?.[record.unitIndex];
        if(!unit||unit.ko!==record.newTranslation)return null;
    }
    if(record.kind==='native-display'||record.kind==='independent'){
        const view=translationView(target.msg);
        if(!view||view.base!==record.afterDisplay)return null;
    }
    return record;
}
async function undoEdit(target){
    const record=undoRecord(target);if(!record)return notify(tr('No matching edit to undo.','되돌릴 수정 기록이 없습니다.'),'warning');
    await withTarget(target,async()=>{
        let pair=null;
        if(record.kind==='paired'){
            pair=globalThis[BRIDGE]?.prepare?.({message:target.msg,source:target.source,nextSource:record.beforeSource,unitIndex:record.unitIndex,translation:record.oldTranslation});
            if(!pair)return notify(tr('The translation changed. Undo is unavailable.','번역문이 변경되어 되돌릴 수 없습니다.'),'warning');
        }
        if(record.kind==='independent'){
            pair=globalThis[BRIDGE]?.prepareIndependent?.({message:target.msg,source:target.source,nextSource:record.beforeSource,
                display:record.afterDisplay,nextDisplay:record.beforeDisplay});
            if(!pair)return notify(tr('The translation changed. Undo is unavailable.','번역문이 변경되어 되돌릴 수 없습니다.'),'warning');
        }
        if(record.kind==='native-display'){
            const prepared=globalThis[BRIDGE]?.prepareDisplay?.({message:target.msg,source:target.source,
                display:record.afterDisplay,nextDisplay:record.beforeDisplay});
            if(!prepared)return notify(tr('The translation changed. Undo is unavailable.','번역문이 변경되어 되돌릴 수 없습니다.'),'warning');
            await mutateSource(target,target.source,prepared);
        }else await mutateSource(target,record.beforeSource,pair);
        history.remove(record);
        notify(tr('Edit undone.','수정을 되돌렸습니다.'),'success');
    });
}
async function copyText(text){
    try{await navigator.clipboard.writeText(text);}
    catch{
        const active=document.activeElement,el=node('textarea');el.value=text;
        el.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';
        document.body.append(el);el.focus({preventScroll:true});el.select();
        try{if(!document.execCommand('copy'))throw Error('Copy failed');}
        finally{el.remove();active?.focus?.({preventScroll:true});}
    }
}
async function copyOriginal(target){
    if(!current(scope(),target))return;
    await copyText(target.source);
    notify(tr('Original copied.','원문을 복사했습니다.'),'success');
}
async function copyTranslation(target){
    if(!current(scope(),target))return;
    const text=cachedTranslation(target.msg);
    if(text===null)return notify(tr('The translation changed.','번역문이 변경되었습니다.'),'warning');
    await copyText(text);
    notify(tr('Translation copied.','번역문을 복사했습니다.'),'success');
}
function editCheck(el,label,checked=false){
    const row=node('label','ck-check'),input=node('input');input.type='checkbox';input.checked=checked;
    row.append(input,node('span','',label));el.append(row);return input;
}
function forkOption(el,job,draft){
    if(!canFork(job.target,scope().chat)&&!draft?.newSwipe)return null;
    const input=editCheck(el,tr('Save edited text as a new swipe','수정문을 새 스와이프로 저장'),!!draft?.newSwipe);
    input.classList.add('ck-fork-choice');return input;
}
function discardRewrite(task=rewriteTask){
    if(!task||rewriteTask!==task)return;
    rewriteTask=null;task.controller.abort();task.status.remove();
    for(const off of task.cleanups)off();
}
function resumeRewrite(task){
    if(rewriteTask!==task||!current(scope(),task.job.target)){discardRewrite(task);return;}
    if(blocked()||popup?.classList.contains('ck-editor'))return notify(tr('Close the other editor or wait for generation.','열려 있는 편집창을 닫거나 생성을 마친 뒤 다시 시도해 주세요.'),'warning');
    const draft=task.draft,job=task.job;
    discardRewrite(task);
    openEditor(job,draft);
}
function showRewriteStatus(task,state){
    const status=task.status;status.replaceChildren();
    const symbol=icon(state==='pending'?'hourglass-half':state==='complete'?'check':state==='error'?'circle-exclamation':'circle-stop');
    const label=node('span','ck-task-label',state==='pending'?tr('Rewriting…','AI 수정 중…'):state==='complete'?tr('Rewrite complete','AI 수정 완료'):state==='error'?tr('Rewrite failed','AI 수정 실패'):tr('Rewrite stopped','AI 수정 중지됨'));
    status.append(symbol,label);
    if(state==='pending'){
        status.append(button(tr('Stop','중지'),()=>{
            if(rewriteTask!==task)return;
            task.controller.abort();task.state='stopped';showRewriteStatus(task,'stopped');
        }));
    }else{
        status.append(button(state==='complete'?tr('View result','결과 보기'):tr('Continue editing','편집 계속'),()=>resumeRewrite(task)));
        const close=button('',()=>discardRewrite(task),'ck-close');close.append(icon('xmark'));close.setAttribute('aria-label',tr('Close','닫기'));status.append(close);
    }
}
async function beginRewrite(job,draft){
    if(rewriteTask)return notify(tr('Finish or close the existing rewrite first.','진행 중인 AI 수정 결과를 먼저 처리해 주세요.'),'warning');
    const target=rewriteTarget(job);
    if(!target||!current(scope(),job.target)||blocked())return notify(tr('The selected message changed.','선택한 메시지가 변경되었습니다.'),'warning');
    if(host.main_api!=='openai')return notify(tr('AI rewriting requires an active Chat Completion connection.','AI 수정은 Chat Completion 연결에서 사용할 수 있습니다.'),'warning');
    const {source,span,field}=target;
    if(field==='translation'&&translationView(job.target.msg)?.text!==source)
        return notify(tr('The translation changed.','번역문이 변경되었습니다.'),'warning');
    if(!draft[field]?.trim()||!draft.instruction.trim()||replaceSpan(source,span,draft[field])==null)return notify(tr('Enter a valid original and edit instruction.','원문과 수정 지시를 확인해 주세요.'),'warning');
    const status=node('div','ck-popup ck-rewrite-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const task={job,draft,controller:new AbortController(),status,state:'pending',cleanups:[]};
    rewriteTask=task;
    // Scope these handlers to a single user-requested job, including review time.
    const events=eventNames(),es=ctx().eventSource;
    for(const name of ['CHAT_CHANGED','MESSAGE_EDITED','MESSAGE_UPDATED','MESSAGE_SWIPED','MESSAGE_DELETED','MESSAGE_SWIPE_DELETED']){
        const event=events[name];if(!event||!es?.on)continue;
        const invalidate=()=>{if(name==='CHAT_CHANGED'||!current(scope(),job.target))discardRewrite(task);};
        es.on(event,invalidate);task.cleanups.push(()=>es.removeListener?.(event,invalidate));
    }
    removePopup();clearSelection();document.body.append(status);showRewriteStatus(task,'pending');
    try{
        const {requestRewrite}=await import('./edit-actions.js');
        task.controller.signal.throwIfAborted();
        const replacement=await requestRewrite({host,source,span,draft:draft[field],
            instruction:draft.instruction,signal:task.controller.signal});
        if(rewriteTask!==task||task.state!=='pending')return;
        if(!current(scope(),job.target)){discardRewrite(task);return;}
        task.draft={...draft,[field]:replacement};task.state='complete';showRewriteStatus(task,'complete');
    }catch{
        if(rewriteTask!==task||task.state!=='pending')return;
        if(!current(scope(),job.target)){discardRewrite(task);return;}
        task.state='error';showRewriteStatus(task,'error');
    }
}
function canSaveFork(target){return canFork(target,scope().chat)&&!!host.isSwipingAllowed?.();}
function requestRetranslation(message,index){
    const btn=mounted(index)?.querySelector('.pd-message-translate-btn'),bridge=globalThis[BRIDGE];
    if(btn&&typeof bridge?.retranslate==='function'){
        if(bridge.retranslate({message,source:sourceOf(message),button:btn}))return;
    }else if(btn){btn.click();return;}
    notify(tr('Use Phrase Desk to retranslate this message.','Phrase Desk에서 이 메시지를 다시 번역해 주세요.'),'warning');
}
async function saveFork(target,next,retranslate,paired=null){
    const {appendManualSwipe}=await import('./edit-actions.js');
    const index=target.index,anchor=captureScroll(index);
    const same=()=>scope().chat===target.chat&&scope().chatId===target.chatId&&target.chat[index]===target.msg;
    const id=await appendManualSwipe({host,target,next,isCurrent:()=>current(scope(),target)&&!generation()&&!document.querySelector('#curEditTextarea, .edit_textarea'),isSameChat:same});
    restoreScroll(anchor,index);
    if(paired){
        if(!same()||target.msg.swipe_id!==id||sourceOf(target.msg)!==next)throw Error('Swipe changed');
        paired.commitFork(id);
        host.updateMessageBlock(index,target.msg);
        await emit('MESSAGE_UPDATED',index);
        await host.saveChatConditional();
    }
    if(retranslate){
        // Allow the existing swipe-render hook to reattach the translation button.
        await new Promise(resolve=>setTimeout(resolve,70));
        if(same()&&target.msg.swipe_id===id&&sourceOf(target.msg)===next){
            requestRetranslation(target.msg,index);
        }
    }
    notify(tr('Saved as a new swipe.','새 스와이프로 저장했습니다.'),'success');
}
function openEditor(job,draft=null){
    if(!current(scope(),job.target)||blocked()){notify(tr('The selected message changed.','선택한 메시지가 변경되었습니다.'),'warning');return;}
    getSelection()?.removeAllRanges();
    const el=makePopup('ck-editor ck-dialog');el.setAttribute('role','dialog');
    panelHeader(el,tr('Edit selected text','문장 수정'));
    const target=job.target,manual=!job.span,span=job.span??{start:0,end:target.source.length,text:target.source};
    const aiTarget=rewriteTarget(job),translationOnly=aiTarget?.field==='translation';
    const orig=node('textarea',manual?'ck-text ck-original-full':'ck-text');orig.rows=manual?7:5;orig.value=draft?.original??span.text;
    field(el,manual?tr('Full original (no verified match)','원문 전체 (자동 대응 없음)'):tr('Original','원문'),orig);
    let translated=null;
    const bridge=globalThis[BRIDGE],canonical=span.canonical;
    const canPair=!manual&&!job.corrected&&!job.view?.patch&&span.translation!=null&&span.unitIndex!=null&&
        canonical?.record?.complete&&!canonical.record.partial&&!canonical?.state?.manualDisplayEdits?.[canonical?.mode]&&typeof bridge?.prepare==='function';
    const initialTranslation=canPair?span.translation:(job.displaySpan?.text??span.translation);
    if(initialTranslation!=null){
        translated=node('textarea','ck-text');translated.rows=5;translated.value=draft?.translation??initialTranslation;
        translated.readOnly=!canPair&&!job.displaySpan;
        field(el,job.fullDisplay?tr('Full translation','전체 번역문'):tr('Translation','번역문'),translated);
        if(translated.readOnly)el.append(node('div','ck-hint',tr('Translation is shown for reference.','번역문은 참고용입니다.')));
    }
    if(translationOnly)el.append(node('div','ck-hint',tr('AI edits only the selected translation.','AI는 선택한 번역문만 수정합니다.')));
    let instruction=null;
    const fork=forkOption(el,job,draft);
    let forkTouched=!!draft;
    fork?.addEventListener('change',()=>{forkTouched=true;});
    const hasPD=!!(target.msg.extra?.phraseDesk||target.msg.extra?.phraseDeskOriginal);
    const forwardLabel=tr('Retranslate after saving (optional API request)','저장 후 재번역 (선택 시 API 호출)');
    const reverseLabel=tr('Apply to original after saving (optional API request)','저장 후 원문에 반영 (선택 시 API 호출)');
    const sync=hasPD?editCheck(el,forwardLabel,!!draft?.retranslate):null;
    let direction='forward';
    const changes=()=>({sourceChanged:orig.value!==span.text,translationChanged:!!translated&&!translated.readOnly&&translated.value!==initialTranslation});
    const syncOptions=()=>{
        const {sourceChanged,translationChanged}=changes();
        const nextDirection=translationChanged&&!sourceChanged?'reverse':'forward';
        if(sync){
            if(direction!==nextDirection){sync.checked=false;direction=nextDirection;}
            sync.nextElementSibling.textContent=direction==='reverse'?reverseLabel:forwardLabel;
            sync.disabled=translationChanged?(sourceChanged||!canPair||host.main_api!=='openai'):!sourceChanged;
            if(sync.disabled)sync.checked=false;
        }
        if(fork){
            // Do not clear a user's new-swipe choice while AI editing is being prepared.
            fork.disabled=translationChanged&&!sourceChanged&&!(direction==='reverse'&&sync?.checked);
            if(fork.disabled)fork.checked=false;
        }
    };
    orig.addEventListener('input',syncOptions);translated?.addEventListener('input',syncOptions);sync?.addEventListener('change',syncOptions);
    const actions=node('div','ck-actions');
    const revealInstruction=()=>{
        instruction=node('textarea','ck-text ck-instruction');instruction.rows=2;
        instruction.maxLength=1500;instruction.value=draft?.instruction??'';
        const label=node('label','ck-label ck-instruction-row',tr('Edit instruction','수정 지시'));
        label.append(instruction);el.insertBefore(label,fork?.closest('label')||sync?.closest('label')||actions);
    };
    const ai=button(draft?tr('Rewrite','재작성'):tr('AI edit','AI 수정'),()=>{
        if(!settings.selectionEdit||!aiTarget)return;
        if(!instruction){
            revealInstruction();ai.textContent=tr('Rewrite','재작성');
            if(!translationOnly&&fork&&!forkTouched&&!fork.disabled&&canSaveFork(target))fork.checked=true;
            placeEditor(el);instruction.focus({preventScroll:true});return;
        }
        void beginRewrite(job,{original:orig.value,translation:translated?.value,instruction:instruction.value,newSwipe:!!fork?.checked,retranslate:direction==='forward'&&!!sync?.checked});
    });
    const save=button(tr('Save','저장'),async()=>{
        if(!current(scope(),target)||blocked()){if(!el._ckSaveAbort)removePopup();return notify(tr('The message changed.','메시지가 변경되었습니다.'),'warning');}
        const {sourceChanged,translationChanged}=changes();
        let next=replaceSpan(target.source,span,orig.value.trim()?orig.value:'');
        if(next==null)return notify(tr('Keep protected formatting, or select a complete formatted span.','서식이 보호된 구간입니다. 서식을 유지하거나 완전한 강조 구간을 선택해 주세요.'),'warning');
        if(!next.trim())return notify(tr('Use the message menu to delete the entire message.','메시지 전체 삭제는 우클릭 메뉴에서 해 주세요.'),'warning');
        if(next===target.source&&!translationChanged){removePopup();return;}
        const reverse=translationChanged&&!sourceChanged&&direction==='reverse'&&!!sync?.checked&&canPair;
        const forward=sourceChanged&&!translationChanged&&direction==='forward'&&!!sync?.checked;
        const newSwipe=!!fork?.checked,translation=translated?.value;
        if(newSwipe&&!canSaveFork(target))return notify(tr('Enable swipes on the latest character message to save a new swipe.','ST에서 최신 AI 메시지의 스와이프가 활성화되어야 합니다.'),'warning');
        const view=translationView(target.msg);
        let nextDisplay=view?.text;
        if(translationChanged){
            if(!translation.trim()||!compatibleMarkup(initialTranslation,translation))
                return notify(tr('Keep the existing translation formatting.','기존 번역문 서식을 유지해 주세요.'),'warning');
            if(!view||view.key!==job.view?.key||view.text!==job.view.text)
                return notify(tr('The translation changed.','번역문이 변경되었습니다.'),'warning');
            const displaySpan=canPair?originalSpan(view.text,initialTranslation,job.context):job.displaySpan;
            nextDisplay=displaySpan&&replaceSpan(view.text,displaySpan,translation);
            // The native canonical bridge may render an aligned pair even if the
            // exact displayed projection has different formatting.
            if(!canPair&&(!nextDisplay||!nextDisplay.trim()))return notify(tr('Keep the existing translation formatting.','기존 번역문 서식을 유지해 주세요.'),'warning');
        }
        let committing=false;
        const controller=reverse?new AbortController():null;
        if(controller)el._ckSaveAbort=controller;
        save.disabled=true;ai.disabled=true;orig.disabled=true;if(translated)translated.disabled=true;
        if(fork)fork.disabled=true;if(sync)sync.disabled=true;
        try{
            await withTarget(target,async()=>{
                if(reverse){
                    const {requestReverse}=await import('./edit-actions.js');
                    const replacement=await requestReverse({host,source:target.source,span,previousTranslation:initialTranslation,translation,signal:controller.signal});
                    controller.signal.throwIfAborted();
                    if(popup!==el||!current(scope(),target)||generation())throw Error('Stale edit');
                    next=replaceSpan(target.source,span,replacement);
                    if(!next?.trim())throw Error('Invalid edit');
                }
                const changed=next!==target.source;
                if(newSwipe&&!changed)return notify(tr('Change the original before creating a new swipe.','원문을 수정한 뒤 새 스와이프로 저장해 주세요.'),'warning');
                let prepared=null,details={kind:'source'};
                // The existing aligned bridge is authoritative. A source-only
                // fork intentionally starts without old translation data.
                if(translationChanged&&canPair){
                    try{prepared=bridge.prepare({message:target.msg,source:target.source,nextSource:next,unitIndex:span.unitIndex,translation});}catch{}
                    if(prepared)details={kind:'paired',unitIndex:span.unitIndex,oldTranslation:initialTranslation,newTranslation:translation};
                }
                if(translationChanged&&!prepared&&changed&&view&&nextDisplay){
                    try{prepared=bridge?.prepareIndependent?.({message:target.msg,source:target.source,nextSource:next,display:view.base,nextDisplay});}catch{}
                    if(prepared)details={kind:'independent',beforeDisplay:view.text,afterDisplay:nextDisplay};
                }
                if(translationChanged&&!prepared&&!changed&&view&&nextDisplay){
                    try{prepared=bridge?.prepareDisplay?.({message:target.msg,source:target.source,display:view.base,nextDisplay});}catch{}
                    if(prepared)details={kind:'native-display',beforeDisplay:view.text,afterDisplay:nextDisplay};
                }
                // With no requested API call, keep a verified displayed translation
                // attached to the edited source, rather than guessing a new alignment.
                if(!translationChanged&&!forward&&!newSwipe&&changed&&view&&typeof bridge?.prepareIndependent==='function'){
                    if(canPair)try{prepared=bridge.prepare({message:target.msg,source:target.source,nextSource:next,unitIndex:span.unitIndex,translation:initialTranslation});}catch{}
                    if(prepared)details={kind:'paired',unitIndex:span.unitIndex,oldTranslation:initialTranslation,newTranslation:initialTranslation};
                    else{
                        try{prepared=bridge.prepareIndependent({message:target.msg,source:target.source,nextSource:next,display:view.base,nextDisplay:view.text});}catch{}
                        if(prepared)details={kind:'independent',beforeDisplay:view.text,afterDisplay:view.text};
                    }
                }
                if((translationChanged&&(!prepared||newSwipe&&typeof prepared.commitFork!=='function'))||
                    (!translationChanged&&!forward&&!newSwipe&&changed&&view&&typeof bridge?.prepareIndependent==='function'&&!prepared))
                    return notify(tr('Phrase Desk could not accept this correction. Refresh or update Phrase Desk and try again.','Phrase Desk에 번역문을 저장할 수 없습니다. 업데이트 또는 새로고침 후 다시 시도해 주세요.'),'warning');
                if(popup!==el||!current(scope(),target)||generation())throw Error('Stale edit');
                committing=true;delete el._ckSaveAbort;removePopup();
                if(newSwipe){await saveFork(target,next,forward,prepared);return;}
                await mutateSource(target,next,prepared);
                if(prepared&&view?.patch){removeLegacyOverlay(target.msg,view.key);await host.saveChatConditional();}
                history.push(historyRecord(target,next,details));
                if(forward){
                    requestRetranslation(target.msg,target.index);
                }
                notify(tr('Message saved.','메시지를 저장했습니다.'),'success');
            });
        }catch{
            if(!controller?.signal.aborted)notify(reverse&&!committing?tr('Could not apply the translation to the original. No edit was saved.','번역문을 원문에 반영하지 못했습니다. 수정 사항을 저장하지 않았습니다.'):errorText(),'error');
        }finally{
            if(popup===el){
                delete el._ckSaveAbort;save.disabled=false;ai.disabled=!aiTarget;orig.disabled=false;if(translated)translated.disabled=false;
                syncOptions();
            }
        }
    });
    ai.disabled=!aiTarget;
    actions.append(button(tr('Cancel','취소'),removePopup),ai,save);el.append(actions);
    if(draft)revealInstruction();
    syncOptions();placeEditor(el);
}
function placeEditor(el){
    const v=viewport();
    el.style.setProperty('--ck-max-width',Math.max(0,v.width-16)+'px');
    el.style.setProperty('--ck-max-height',Math.max(0,v.height-16)+'px');
    const r=el.getBoundingClientRect();
    place(el,v.left+(v.width-r.width)/2,v.top+(v.height-r.height)/2);
    if(el===popup)popupAnchor={center:true};
}
function field(parent,label,input){const e=node('label','ck-label');e.append(node('span','ck-label-text',label),input);parent.append(e);return input;}
function checkbox(parent,label,value,key){const e=node('label','ck-check'),input=node('input');input.type='checkbox';input.checked=!!value;input.dataset.ckSetting=key;e.append(input,node('span','',label));parent.append(e);return input;}
function opts(el,items,selected){el.replaceChildren();for(const [value,label] of items){const o=node('option','',label);o.value=value;el.append(o);}if(items.some(x=>x[0]===selected))el.value=selected;}
function connectionMenu(target,x,y){
    const el=makePopup('ck-dialog ck-compact-panel');
    panelHeader(el,tr('Connection settings','연결 설정'),()=>openMenu(target,x,y));
    const rows=node('div','ck-connection-list');el.append(rows);
    const items=[
        ['model',tr('Model','모델'),'microchip'],
        ['preset',tr('Preset','프리셋'),'sliders'],
        ['profile',tr('Connection profile','연결 프로필'),'plug'],
    ];
    const values=new Map();
    for(const [key,label,ico] of items){
        const row=menuItem(label,ico,()=>connectionChoices(target,key,label,x,y),{submenu:true});
        const value=node('span','ck-current','—');row.querySelector('.ck-menu-label').append(value);
        values.set(key,value);rows.append(row);
    }
    rows.append(menuItem(tr('Sampling','샘플링 설정'),'sliders',()=>samplingMenu(target,x,y),{submenu:true}));
    place(el,x,y);
    // Only read local connection status on explicit menu open, not on boot.
    (async()=>{for(const [key] of items){
        if(popup!==el)return;
        try{values.get(key).textContent=String(await run('/'+key)||'—');}catch{values.get(key).textContent='—';}
    }if(popup===el)place(el,x,y);})();
}
async function connectionChoices(target,key,label,x,y){
    const el=makePopup('ck-dialog ck-compact-panel');
    panelHeader(el,label,()=>connectionMenu(target,x,y));
    const list=node('div','ck-choice-list'),status=node('div','ck-hint',tr('Loading…','조회 중…'));el.append(status,list);place(el,x,y);
    try{
        const before=await connectionSnapshot(run);
        if(popup!==el)return;
        const choices=[];
        if(key==='preset'){
            for(const o of document.querySelectorAll('#settings_preset_openai option')){
                const name=o.textContent.trim();if(name)choices.push({name,selected:name===before.preset,apply:async()=>applyPreset(run,name,await connectionSnapshot(run))});
            }
        }else{
            const names=parseProfileList(await run('/profile-list'));
            for(const name of names){
                if(popup!==el)return;
                if(key==='profile')choices.push({name,selected:name===before.profile,apply:()=>run('/profile await=true '+safeSlashValue(name))});
                else{
                    const d=parseProfile(await run('/profile-get '+safeSlashValue(name)));
                    if(d?.model)choices.push({name:String(d.model),detail:name,selected:d.model===before.model&&name===before.profile,apply:async()=>applyModel(run,d,await connectionSnapshot(run))});
                }
            }
        }
        if(popup!==el)return;
        let working=false;status.remove();
        for(const c of choices){
            const row=menuItem(c.name,c.selected?'check':null,async()=>{
                if(working||generation())return;working=true;row.disabled=true;
                try{await c.apply();if(popup===el)connectionMenu(target,x,y);}
                catch{notify(errorText(),'error');}
                finally{working=false;row.disabled=false;}
            });
            if(c.detail)row.querySelector('.ck-menu-label').append(node('span','ck-current',c.detail));
            list.append(row);
        }
        if(!choices.length)list.append(node('p','ck-hint',tr('No saved options.','저장된 항목이 없습니다.')));
        place(el,x,y);
    }catch{if(popup===el)status.textContent=errorText();}
}
function samplingMenu(target,x,y){
    const el=makePopup('ck-dialog ck-compact-panel');
    panelHeader(el,tr('Sampling settings','샘플링 설정'),()=>connectionMenu(target,x,y));
    const fields=[['#temp_counter_openai',tr('Temperature','Temperature')],['#top_p_counter_openai','Top P'],['#openai_reasoning_effort',tr('Reasoning effort','추론 강도')]];
    const originals=fields.map(([selector])=>document.querySelector(selector));
    const controls=node('div','ck-sampling-fields');el.append(controls);
    const read=()=>({name:'Sampling',temp:temp.value,top:top.value,reasoning:reason.value});
    const temp=node('input','text_pole'),top=node('input','text_pole'),reason=node('select','text_pole');
    temp.type=top.type='number';temp.step=top.step='0.01';
    temp.min=top.min='0';temp.max='2';top.max='1';
    temp.value=originals[0]?.value||'0.8';top.value=originals[1]?.value||'0.95';
    const choices=originals[2]?.options?[...originals[2].options].map(o=>[o.value,o.textContent]):[['','—'],...['auto','none','minimal','low','medium','high','xhigh'].map(v=>[v,v])];
    opts(reason,choices,originals[2]?.value||'');
    field(controls,fields[0][1],temp);field(controls,fields[1][1],top);field(controls,fields[2][1],reason);
    const list=node('div','ck-sampling-list');el.append(list);
    const setFields=r=>{temp.value=r.temp;top.value=r.top;reason.value=r.reasoning;};
    const apply=r=>{
        if(generation()||!samplingValues(r)||!originals[0]||!originals[1]||r.reasoning&&!originals[2])return notify(tr('Check the sampling fields.','샘플링 항목을 확인해 주세요.'),'warning');
        [r.temp,r.top,r.reasoning].forEach((v,i)=>{if(!originals[i]||(i===2&&!v))return;originals[i].value=String(v);originals[i].dispatchEvent(new Event('input',{bubbles:true}));originals[i].dispatchEvent(new Event('change',{bubbles:true}));});
        removePopup();notify(tr('Sampling applied.','샘플링을 적용했습니다.'),'success');
    };
    function redraw(){list.replaceChildren();for(const [i,r] of settings.sampling.entries()){
        const row=node('div','ck-field-row');row.append(button(r.name,()=>{setFields(r);apply(r);}),button(tr('Remove','삭제'),()=>{settings.sampling.splice(i,1);saveSettings();redraw();}));list.append(row);
    }}
    redraw();
    const actions=node('div','ck-actions');
    const name=node('input','text_pole');name.placeholder=tr('Preset name','프리셋 이름');name.setAttribute('aria-label',name.placeholder);
    const saveRow=node('div','ck-field-row');saveRow.append(name,button(tr('Save preset','저장'),()=>{const r=samplingValues({...read(),name:name.value});if(!r)return notify(tr('Enter a name and valid values.','이름과 유효한 값을 입력해 주세요.'),'warning');settings.sampling.push(r);saveSettings();name.value='';redraw();place(el,x,y);}));
    actions.append(button(tr('Apply','적용'),()=>apply(read())));el.append(saveRow,actions);place(el,x,y);
}
function mountSettings(){
    const hostEl=document.querySelector('#extensions_settings2,#extensions_settings');if(!hostEl)return;
    document.getElementById('ck-settings')?.remove();panel=node('div','ck-settings inline-drawer');panel.id='ck-settings';
    const header=node('div','inline-drawer-toggle inline-drawer-header');const title=node('b','','Chat Kit');header.append(title,node('div','inline-drawer-icon fa-solid fa-circle-chevron-down down'));
    const content=node('div','inline-drawer-content');content.style.display='none';panel.append(header,content);hostEl.append(panel);
    const group=label=>{const section=node('section','ck-settings-group');section.append(node('div','ck-settings-title',label));content.append(section);return section;};
    const opening=group(tr('Open menu','메뉴 열기'));
    checkbox(opening,tr('Right-click menu','우클릭 메뉴'),settings.contextMenu,'contextMenu');
    checkbox(opening,tr('Mobile double tap','모바일 더블탭'),settings.mobileDoubleTap,'mobileDoubleTap');
    const info=group(tr('Chat information','채팅 정보 표시')),grid=node('div','ck-info-grid');info.append(grid);
    for(const [key,en,kr] of chatInfoFields)checkbox(grid,tr(en,kr),settings.chatInfo[key],key);
    checkbox(info,tr('Show information labels','정보 제목 함께 표시'),settings.chatInfo.labels,'labels');
    const menu=group(tr('Menu items','메뉴 항목 표시')),menuGrid=node('div','ck-info-grid');menu.append(menuGrid);
    const menuFields=[
        ['undo',tr('Undo edit','문장 수정 되돌리기')],
        ['copy',tr('Copy original','원문 복사')],
        ['copyTranslation',tr('Copy translation','번역문 복사')],
        ['swipes',tr('Clean swipes','스와이프 청소')],
        ['jump',tr('Jump to chat position','채팅 바로가기')],
        ['alias',tr('Capture alias','이름 가리기')],
        ['connection',tr('Connection settings','연결 설정')],
        ['reload',tr('Refresh ST','ST 새로고침')],
        ['hide',tr('Hide / unhide this message','이 메시지만 숨기기 / 해제')],
        ['rangeHide',tr('Hide / unhide range','범위 숨기기 / 해제')],
        ['remove',tr('Delete this message','이 메시지만 삭제')],
        ['truncate',tr('Delete through latest','최신까지 삭제')],
    ];
    for(const [key,label] of menuFields)checkbox(menuGrid,label,settings.menu[key],'menu.'+key);
    const editing=group(tr('Passage editing','문장 편집'));
    checkbox(editing,tr('Selection edit button','드래그 수정 버튼'),settings.selectionEdit,'selectionEdit');
    content.addEventListener('change',e=>{
        const key=e.target.dataset?.ckSetting,v=e.target.checked;
        if(key==='contextMenu'){settings.contextMenu=v;closeAll();}
        else if(key==='mobileDoubleTap'){settings.mobileDoubleTap=v;updateMobileGesture();removePopup();}
        else if(key==='selectionEdit'){settings.selectionEdit=v;clearLocalSelection();if(!v)discardRewrite();}
        else if(Object.hasOwn(settings.chatInfo,key)){settings.chatInfo[key]=v;removePopup();}
        else if(key?.startsWith('menu.')&&Object.hasOwn(settings.menu,key.slice(5))){settings.menu[key.slice(5)]=v;removePopup();}
        else return;
        saveSettings();
    });
}
function boot(){
    globalThis[INSTANCE]?.dispose?.();
    settings=settingsWithDefaults(extension_settings[NS]);extension_settings[NS]=settings;
    mountSettings();updateMobileGesture();
    listen(document,'contextmenu',onContext);
    listen(document,'click',e=>{
        finishTouchClick(e);
        const toggle=e.target.closest?.('.pd-message-translate-btn');
        if(toggle){const target=targetFor(findMessage(toggle));if(target)queueOverlay(target.index);}
    });
    listen(document,'pointerdown',onDown);
    listen(document,'pointermove',onMove,{passive:true});
    listen(document,'pointerup',onUp);
    listen(document,'pointercancel',resetTouch);
    listen(document,'selectionchange',scheduleSelection);
    listen(document,'keydown',e=>{scrollEpoch++;if(e.key==='Escape')closeAll();});
    listen(document,'wheel',()=>{scrollEpoch++;resetTouch();},{passive:true,capture:true});
    listen(document,'touchmove',()=>scrollEpoch++,{passive:true,capture:true});
    listen(window,'resize',repositionPopup,{passive:true});
    listen(window,'scroll',()=>{resetTouch();clearSelection();},{passive:true,capture:true});
    if(window.visualViewport){listen(window.visualViewport,'resize',repositionPopup,{passive:true});listen(window.visualViewport,'scroll',repositionPopup,{passive:true});}
    bindHost('CHAT_CHANGED',()=>{closeAll();applyAliasState(false);history.clear();clearOverlayQueue();queueMountedOverlays();});
    bindHost('MESSAGE_EDITED',idx=>{resetTouch();const msg=ctx().chat[Number(idx)];if(msg&&msg!==ownEdit)history.drop(msg);});
    bindHost('MESSAGE_SWIPE_DELETED',()=>{resetTouch();history.clear();});
    for(const name of ['MESSAGE_RECEIVED','USER_MESSAGE_RENDERED','CHARACTER_MESSAGE_RENDERED','MESSAGE_UPDATED','MESSAGE_SWIPED','MORE_MESSAGES_LOADED']){
        bindHost(name,(idx)=>{resetTouch();clearSelection();const id=Number(idx?.messageId??idx);if(name==='MORE_MESSAGES_LOADED')queueMountedOverlays();else if(Number.isInteger(id))queueOverlay(id);if(aliasOn){const n=Number(idx?.messageId??idx);if(Number.isInteger(n))applyMask(document.querySelector('#chat .mes[mesid="'+n+'"]'));else if(name==='MORE_MESSAGES_LOADED')applyMaskVisible();}});
    }
    bindHost('MESSAGE_DELETED',()=>{closeAll();history.prune(ctx().chat);clearOverlayQueue();queueMountedOverlays();if(aliasOn)for(const text of masking.keys())if(!text.isConnected)masking.delete(text);});
    queueMountedOverlays();
    globalThis[CK_SYNC]=onPhraseSelectionReady;
    globalThis[INSTANCE]={dispose(){if(globalThis[CK_SYNC]===onPhraseSelectionReady)delete globalThis[CK_SYNC];discardRewrite();removePopup();clearLocalSelection();resetTouch();document.documentElement.classList.remove('ck-mobile-double-tap');applyAliasState(false);history.clear();clearOverlayQueue();panel?.remove();for(const f of listeners.splice(0))f();for(const f of hostListeners.splice(0))f();}};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
