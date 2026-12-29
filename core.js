/** Pure helpers. Never inspect a different message or a different swipe. */
export const DEFAULTS = Object.freeze({
    contextMenu: true, mobileDoubleTap: true, selectionEdit: true,
    chatInfo: Object.freeze({profile:false,model:false,preset:false,historyTokens:false,labels:false}),
    menu: Object.freeze({undo:true, copy:true, copyTranslation:true, swipes:true, jump:true, alias:true, connection:true, reload:true, hide:true, rangeHide:true, remove:true, truncate:true}),
    aliasSource: '', aliasReplacement: 'user', aliasAuto: true,
    sampling: [],
});
export function settingsWithDefaults(saved = {}) {
    const {profileVariable: _removed, menu: savedMenu, longPress, mobileDoubleTap, ...rest} = saved || {};
    return {...DEFAULTS, ...rest,
        mobileDoubleTap:typeof mobileDoubleTap==='boolean'?mobileDoubleTap:rest.contextMenu!==false&&longPress!==false,
        menu:Object.fromEntries(Object.keys(DEFAULTS.menu).map(key=>[key,savedMenu?.[key]!==false])),
        chatInfo:Object.fromEntries(Object.keys(DEFAULTS.chatInfo).map(key=>[key,rest.chatInfo?.[key]===true])),
        sampling: Array.isArray(rest.sampling) ? rest.sampling : []};
}
// The host stores these counts with its per-chat prompt itemizations. Do not
// calculate tokens from the chat or inspect older prompt bodies.
export function recentHistoryTokens(prompts,chatLength){
    const entry=Array.isArray(prompts)?prompts.at(-1):null;
    const count=entry?.oaiConversationTokens;
    if(entry?.main_api!=='openai'||!Number.isInteger(entry.mesId)||entry.mesId<0||entry.mesId>=chatLength||!Number.isSafeInteger(count)||count<0)return null;
    return count;
}
export function hashText(value = '') {
    let h = 2166136261;
    for (let i=0;i<value.length;i++) { h ^= value.charCodeAt(i); h += (h<<1)+(h<<4)+(h<<7)+(h<<8)+(h<<24); }
    return (h>>>0).toString(36);
}
export function sourceOf(msg) {
    if (!msg) return null;
    if (msg.swipe_id !== undefined && msg.swipe_id !== null) {
        const i=Number(msg.swipe_id);
        if (!Number.isInteger(i) || i<0 || typeof msg.swipes?.[i] !== 'string') return null;
        return msg.swipes[i];
    }
    return typeof msg.mes === 'string' ? msg.mes : null;
}
export function snapshot(scope, index) {
    const msg=scope.chat?.[index], source=sourceOf(msg);
    if (!msg || source===null) return null;
    return {chatId:scope.chatId, chat:scope.chat, index, msg, source, swipe:msg.swipe_id,
        display:msg.extra?.display_text, length:scope.chat.length, last:scope.chat.at(-1)};
}
export function current(scope, target, {range=false}={}) {
    return !!target && scope.chatId===target.chatId && scope.chat===target.chat &&
        scope.chat[target.index]===target.msg && target.msg.swipe_id===target.swipe &&
        sourceOf(target.msg)===target.source && target.msg.extra?.display_text===target.display &&
        (!range || (scope.chat.length===target.length && scope.chat.at(-1)===target.last));
}
// Map visible text to raw offsets, keeping markup out of replacement boundaries.
// Normalize browser smart punctuation, entities, whitespace and line breaks.
function readableIndex(source) {
    const out=[], map=[], ends=[];
    const push=(value,start,end)=>{
        for(const c of value) {
            if(/[\u200B-\u200D\uFEFF]/u.test(c))continue;
            const n=c.replace(/[“”„‟]/g,'"').replace(/[‘’‚‛]/g,"'").replace(/…/g,'...').replace(/\s/g,' ');
            for(let j=0;j<n.length;j++){
                if(n[j]===' '&&(!out.length||out.at(-1)===' ')){if(out.at(-1)===' ')ends[ends.length-1]=end;continue;}
                out.push(n[j]);map.push(start);ends.push(end);
            }
        }
    };
    const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',hellip:'…'};
    for(let i=0;i<source.length;){
        if(source.startsWith('<!--',i)){const stop=source.indexOf('-->',i+4);i=stop<0?source.length:stop+3;continue;}
        const opaque=source.slice(i).match(/^<(script|style|template|noscript)\b[^>]*>/i);
        if(opaque){
            const close=new RegExp('</'+opaque[1]+'\\s*>','ig');close.lastIndex=i+opaque[0].length;
            const hit=close.exec(source);i=hit?close.lastIndex:source.length;continue;
        }
        // A Markdown destination is metadata, not visible link text.
        if(source.startsWith('](',i)){
            let depth=1,j=i+2;
            for(;j<source.length&&source[j]!=='\n';j++){
                if(source[j]==='\\'){j++;continue;}
                if(source[j]==='(')depth++;else if(source[j]===')'&&!--depth)break;
            }
            if(!depth){i=j+1;continue;}
        }
        const tag=source.slice(i).match(/^<\/?[A-Za-z][^>]*>/);
        if(tag){if(/^<\/?(?:br|p|div|li|blockquote|hr)\b/i.test(tag[0]))push(' ',i,i+tag[0].length);i+=tag[0].length;continue;}
        const entity=source.slice(i).match(/^&(#x[0-9a-f]+|#\d+|[a-z]+);/i);
        if(entity){const key=entity[1].toLowerCase();let val=entities[key];if(key.startsWith('#')){const n=key.startsWith('#x')?parseInt(key.slice(2),16):Number(key.slice(1));if(n>0&&n<=0x10ffff)val=String.fromCodePoint(n);}if(val!==undefined){push(val,i,i+entity[0].length);i+=entity[0].length;continue;}}
        const md=source.slice(i).match(/^(?:\*{1,3}|(?<!\w)_{1,3}|~~|\x60{1,3})/);
        if(md){i+=md[0].length;continue;}
        const next=String.fromCodePoint(source.codePointAt(i));push(next,i,i+next.length);i+=next.length;
    }
    return {text:out.join(''),map,ends};
}
export const readableText=value=>readableIndex(String(value??'')).text.trim();
const readable=readableText;
function allMatches(hay,needle){
    const found=[];if(!needle)return found;
    for(let i=hay.indexOf(needle);i>=0;i=hay.indexOf(needle,i+1))found.push(i);
    return found;
}
function contextScore(hay,start,length,context){
    if(!context)return 0;
    const before=readable(context.before),after=readable(context.after),left=hay.slice(0,start).trimEnd(),right=hay.slice(start+length).trimStart();
    let l=0,r=0;
    while(l<before.length&&l<left.length&&before.at(-1-l)===left.at(-1-l))l++;
    while(r<after.length&&r<right.length&&after[r]===right[r])r++;
    return l+r;
}
function projectionMatch(hay,needle,context){
    if(typeof context?.full!=='string'||!Number.isInteger(context.start)||!Number.isInteger(context.end))return null;
    const visible=readableIndex(context.full);
    if(visible.text.trim()!==hay.trim())return null;
    let from=visible.ends.findIndex(end=>end>context.start);
    if(from<0)return -1;
    let to=from;while(to<visible.map.length&&visible.map[to]<context.end)to++;
    while(from<to&&visible.text[from]===' ')from++;
    while(to>from&&visible.text[to-1]===' ')to--;
    if(visible.text.slice(from,to)!==needle)return -1;
    const offset=from-(visible.text.length-visible.text.trimStart().length)+(hay.length-hay.trimStart().length);
    return hay.slice(offset,offset+needle.length)===needle?offset:-1;
}
function chooseMatch(hay,needle,context){
    const projected=projectionMatch(hay,needle,context);
    if(projected!==null)return projected;
    const matches=allMatches(hay,needle);
    if(matches.length===1)return matches[0];
    if(!matches.length||!context)return -1;
    const scored=matches.map(start=>({start,score:contextScore(hay,start,needle.length,context)})).sort((a,b)=>b.score-a.score);
    return scored[0].score>=6&&scored[0].score>scored[1].score?scored[0].start:-1;
}
export function exactSpan(source,selection,context){
    const text=String(selection??'').trim(),start=chooseMatch(source,text,context);
    return start<0?null:{start,end:start+text.length,text:source.slice(start,start+text.length)};
}
export function originalSpan(source,selection,context){
    // Locate the rendered occurrence before trying literal matching: a visually
    // identical word can occur both as literal text and as an encoded entity.
    const exact=typeof context?.full==='string'?null:exactSpan(source,selection,context);
    if(exact)return exact;
    const needle=readable(selection);
    if(!needle)return null;
    const {text,map,ends}=readableIndex(source),start=chooseMatch(text,needle,context);
    if(start<0)return null;
    let a=map[start],b=ends[start+needle.length-1];
    const part=source.slice(a,b);
    // Do not automatically select markup spanning structural HTML, links or code.
    if(/<[^>]+>|\]\(|\x60/.test(part))return null;
    return {start:a,end:b,text:part};
}
function structure(text) {
    return (String(text).match(/<[^>]*>|\[[^\]]*\]\([^)]*\)|\x60+|\*+|_+|~~|\[\[\/?PDU-[^\]]+\]\]|\{\{[^}]+\}\}/g)||[]);
}
export function compatibleMarkup(before, after) {
    return JSON.stringify(structure(before))===JSON.stringify(structure(after));
}
const inlineEmphasis=token=>/^(?:\*{1,3}|_{1,3}|~~)$/.test(token);
function balancedInlineEmphasis(text){
    const stack=[];
    for(const token of structure(text)){
        // Only balanced inline emphasis is eligible for removal. HTML, links,
        // code fences, template/translation placeholders stay protected.
        if(!inlineEmphasis(token))return false;
        if(stack.at(-1)===token)stack.pop();
        else if(stack.includes(token))return false;
        else stack.push(token);
    }
    return stack.length===0;
}
function removeSelectedSpan(source,span){
    if(!balancedInlineEmphasis(span.text))return null;
    let left=source.slice(0,span.start),right=source.slice(span.end);
    // Removing the entire content of an emphasized word/sentence must not
    // leave an empty delimiter pair. Only remove the immediately enclosing
    // matching inline markers, never neighboring words or structural tags.
    const l=left.match(/(\*+|_+|~+)$/)?.[0],r=right.match(/^(\*+|_+|~+)/)?.[0];
    if(l&&r&&l===r&&inlineEmphasis(l)){
        const before=left.slice(0,-l.length),after=right.slice(r.length);
        const escapes=before.match(/\\+$/)?.[0]?.length||0;
        const intraword=l.startsWith('_')&&/[\p{L}\p{N}]$/u.test(before)&&/^[\p{L}\p{N}]/u.test(after);
        if(escapes%2===0&&!intraword){left=before;right=after;}
        else return null;
    }else if(l&&r&&l[0]===r[0])return null; // do not merge mismatched delimiter runs
    return left+right;
}
// Explicit edits are allowed to change formatting. Never splice a stale range.
export function manualReplace(source,span,value){
    if(!span||span.start<0||span.end>source.length||span.start>=span.end||
        source.slice(span.start,span.end)!==span.text)return null;
    if(value==='')return removeSelectedSpan(source,span)??(source.slice(0,span.start)+source.slice(span.end));
    return source.slice(0,span.start)+value+source.slice(span.end);
}
export const sameEditorText=(a,b)=>a.replace(/\r\n?/g,'\n')===b.replace(/\r\n?/g,'\n');

export function replaceSpan(source,span,replacement){
    if(!span||source.slice(span.start,span.end)!==span.text)return null;
    if(replacement==='')return removeSelectedSpan(source,span);
    if(!compatibleMarkup(span.text,replacement))return null;
    return source.slice(0,span.start)+replacement+source.slice(span.end);
}
export function activeCanonical(msg) {
    const extra=msg?.extra,root=extra?.phraseDesk,raw=sourceOf(msg);
    if(!root||raw===null)return null;
    // Source-verified swipe takes priority over an outdated activeKey.
    const normalized=raw.replace(/\r\n/g,'\n'),state=root.variants?.[hashText(normalized)]||root.variants?.[root.activeKey]||root;
    const mode=state.activeMode||root.activeMode||'';
    let language='ko';try{if(/:lang:[^:]+$/.test(mode))language=decodeURIComponent(mode.split(':lang:').at(-1));}catch{return null;}
    let record=state.canonical;
    if(String(record?.targetLanguage||'ko')!==language||!record)record=state.canonicals?.[language];
    if(!record||!Array.isArray(record.units)||!record.units.length||(!record.complete&&!record.partial))return null;
    const source=record.source??(record.pdSharedSource===true?state.original:null);
    if(typeof source!=='string'||hashText(source)!==record.sourceHash||(state.original&&state.original!==source))return null;
    if(normalized!==source&&readable(normalized)!==readable(source))return null;
    let end=0;
    for(const u of record.units){
        if(!Number.isInteger(u.start)||!Number.isInteger(u.end)||u.start<end||u.end<=u.start||
            source.slice(u.start,u.end)!==u.sourceText||typeof u.ko!=='string')return null;
        end=u.end;
    }
    return {root,state,record,source,mode,language};
}
function rawSpan(raw,source,start,end){
    if(start<0||end>source.length||start>=end)return null;
    if(raw===source)return {start,end,text:raw.slice(start,end)};
    const before=source.slice(Math.max(0,start-100),start),after=source.slice(end,end+100);
    return originalSpan(raw,source.slice(start,end),{before,after});
}
function translationProjection(source,units){
    let text='',cursor=0;const ranges=[];
    for(let index=0;index<units.length;index++){
        const u=units[index];
        text+=source.slice(cursor,u.start);
        const start=text.length;
        text+=u.ko;
        ranges.push({index,start,end:text.length});
        cursor=u.end;
    }
    return {text:text+source.slice(cursor),ranges};
}
export function translationSpan(msg,selection,context){
    const data=activeCanonical(msg),raw=sourceOf(msg);
    if(!data||raw===null)return null;
    const {source,record}=data,needle=readable(selection);
    if(!needle)return null;
    // A complete projection has known positions across adjacent translation units.
    // Recover a multi-unit span only when it is uniquely located in that projection.
    let projection=translationProjection(source,record.units);
    if(record.partial===true){
        const fallback=record.fallbackKorean??(record.pdSharedFallback===true?record.plainKorean:'');
        if(typeof fallback==='string'&&fallback){
            const ranges=[];
            for(const anchor of record.fallbackAnchors||[]){
                const index=record.units.findIndex(u=>String(u.id)===String(anchor.id));
                if(index>=0&&Number.isInteger(anchor.start)&&Number.isInteger(anchor.end)&&anchor.start>=0&&anchor.end<=fallback.length&&fallback.slice(anchor.start,anchor.end)===record.units[index].ko)
                    ranges.push({index,start:anchor.start,end:anchor.end});
            }
            projection={text:fallback,ranges};
        }else if(!record.complete)return null;
    }
    const visible=readableIndex(projection.text);
    const match=chooseMatch(visible.text,needle,context);
    if(match>=0){
        const from=visible.map[match],to=visible.ends[match+needle.length-1];
        const covered=projection.ranges.filter(r=>r.start<to&&r.end>from).sort((a,b)=>a.start-b.start);
        if(covered.length){
            const first=covered[0],last=covered.at(-1),a=record.units[first.index],b=record.units[last.index];
            // Complete records carry exact source glue, including surrounding quotes.
            // Partial records can span contiguous anchors only when every intervening
            // piece of source/target glue is also verified.
            const complete=record.complete&&!record.partial;
            const trusted=complete||covered.every((r,i)=>{
                if(!i)return true;
                const prev=covered[i-1],left=record.units[prev.index],right=record.units[r.index];
                const gap=source.slice(left.end,right.start);
                return r.index===prev.index+1&&prev.end<=r.start&&
                    /^[\s\p{P}]*$/u.test(gap)&&projection.text.slice(prev.end,r.start)===gap;
            });
            const left=Math.min(0,from-first.start),right=Math.max(0,to-last.end);
            // For partial records, punctuation outside the anchor is usable only
            // when the exact adjacent source glue is independently preserved.
            const leftGlue=source.slice(a.start+left,a.start),rightGlue=source.slice(b.end,b.end+right);
            const edges=complete||(!left||/^[\s\p{P}]+$/u.test(leftGlue)&&leftGlue===projection.text.slice(from,first.start))&&
                (!right||/^[\s\p{P}]+$/u.test(rightGlue)&&rightGlue===projection.text.slice(last.end,to));
            if(trusted&&edges){
                const span=rawSpan(raw,source,a.start+left,b.end+right);
                if(span)return {...span,translation:projection.text.slice(first.start+left,last.end+right),
                    unitIndex:first.index===last.index&&complete&&!a.info&&!left&&!right?first.index:null,canonical:data};
            }
        }
    }
    // Bilingual/separated display may differ from full projection. Prefer a single
    // verified unit, never choose the first of several matching units.
    if(record.partial&&allMatches(readable(projection.text),needle).length!==1)return null;
    const hits=record.units.map((u,index)=>({u,index})).filter(({u})=>readable(u.ko).includes(needle));
    if(hits.length===1){
        const {u,index}=hits[0],span=rawSpan(raw,source,u.start,u.end);
        if(span)return {...span,translation:u.ko,unitIndex:record.complete&&!record.partial&&!u.info?index:null,canonical:data};
    }
    return null;
}
export function selectionEdit(msg,selection,context){
    const raw=sourceOf(msg);
    if(raw===null)return null;
    const display=msg.extra?.display_text;
    const view=typeof context?.full==='string'?readable(context.full):null;
    const sourceView=view!==null&&view===readable(raw);
    const distinctDisplay=typeof display==='string'&&readable(display)!==readable(raw);
    if(distinctDisplay&&!sourceView)return translationSpan(msg,selection,context);
    const direct=originalSpan(raw,selection,context);
    if(direct)return direct;
    return sourceView?null:translationSpan(msg,selection,context);
}
export function manualSpan(source,start,end){
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>source.length||start>=end)return null;
    const text=source.slice(start,end);
    return text.trim()?{start,end,text}:null;
}
// Only ST's last character response can be switched back and forth natively.
export function canFork(target, chat) {
    const msg=target?.msg;
    return !!msg&&target.chat===chat&&chat[target.index]===msg&&target.index===chat.length-1&&
        !msg.is_user&&!msg.is_system&&!msg.extra?.isSmallSys&&msg.extra?.swipeable!==false;
}
export function swipeDeletionOrder(count, keep) {
    if(!Number.isSafeInteger(count)||!Number.isSafeInteger(keep)||count<2||keep<0||keep>=count) return [];
    return Array.from({length:count},(_,i)=>count-1-i).filter(i=>i!==keep);
}
export function canChangeVisibility(msg) {
    return !!msg&&!(msg.is_system&&!msg.is_user&&msg.extra?.type&&msg.extra.type!=='narrator');
}
export function visibilityRuns(chat,start,end,unhide){
    const runs=[];let count=0;
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>=chat.length)return {runs,count};
    for(let i=start;i<=end;i++){
        const msg=chat[i];
        if(!canChangeVisibility(msg)||!!msg.is_system===!unhide)continue;
        const last=runs.at(-1);if(last&&last[1]===i-1)last[1]=i;else runs.push([i,i]);
        count++;
    }
    return {runs,count};
}
// Read the saved target-language text for the current source only. Never copy
// a bilingual projection, another swipe, or a display owned by another extension.
export function cachedTranslation(msg) {
    const raw=sourceOf(msg),extra=msg?.extra,root=extra?.phraseDesk;
    if(raw===null||!root)return null;
    const normalized=raw.replace(/\r\n/g,'\n');
    const state=root.variants?.[hashText(normalized)]||root.variants?.[root.activeKey]||root;
    const original=state.original??(state===root?root.variants?.[root.pdOriginalVariant]?.original:null);
    if(typeof original!=='string'||!original||
        (normalized!==original&&normalized.trim()!==original.trim()&&readable(normalized)!==readable(original)))return null;
    if(state.originalHash&&state.originalHash!==hashText(original))return null;
    const mode=String(state.activeMode||root.activeMode||'');
    let language='ko';
    try{if(/:lang:[^:]+$/.test(mode))language=decodeURIComponent(mode.split(':lang:').at(-1));else if(!mode)language=String(state.canonical?.targetLanguage||'ko');}
    catch{return null;}
    const targetMode=(mode.startsWith('google:')?'google:ko:v1':'ko')+':lang:'+encodeURIComponent(language);
    const legacyMode=mode.startsWith('google:')?'google:ko:v1':'ko';
    const targetOnly=/^(?:google:)?ko(?::v1)?(?::lang:[^:]+)?$/.test(mode);
    const active=state===(root.variants?.[root.activeKey]||root);
    const display=extra.display_text;
    // A stamped, current target-only view includes manual display corrections.
    if(active&&state.showing&&targetOnly&&typeof display==='string'&&display.trim()&&
        extra.phraseDeskDisplayHash===hashText(display)+':'+display.length){
        const key=displayKey(raw,display);
        return applyDisplayPatch(display,extra.chatKitTranslationEdits?.[key]);
    }
    const record=String(state.canonical?.targetLanguage||'ko')===language&&state.canonical
        ?state.canonical:state.canonicals?.[language];
    let text;
    if(record){
        const source=record.source??(record.pdSharedSource===true?original:null);
        if(source!==original||record.sourceHash!==hashText(source)||(!record.complete&&!record.partial)||
            String(record.targetLanguage||'ko')!==language)return null;
        text=record.partial?(record.fallbackKorean||record.plainKorean):record.plainKorean;
    }else{
        const translations=state.translations||{};
        text=translations[targetMode]||(language==='ko'?translations[legacyMode]:null);
        if(typeof text!=='string'&&targetOnly)text=translations[mode];
    }
    if(typeof text!=='string'||!text.trim())return null;
    const patch=state.manualDisplayEdits?.[targetMode]||(language==='ko'?state.manualDisplayEdits?.[legacyMode]:null);
    if(patch?.baseHash===hashText(text)&&patch.baseLength===text.length&&
        Number.isSafeInteger(patch.start)&&Number.isSafeInteger(patch.end)&&
        patch.start>=0&&patch.end>=patch.start&&patch.end<=text.length&&typeof patch.replacement==='string'){
        text=text.slice(0,patch.start)+patch.replacement+text.slice(patch.end);
    }
    return text.trim()?text:null;
}
export function menuActions(settings, msg, count, index) {
    const result=[];
    if(settings.menu.copy)result.push('copy');
    if(settings.menu.copyTranslation&&cachedTranslation(msg)!==null)result.push('copyTranslation');
    if(settings.menu.swipes && Array.isArray(msg?.swipes) && msg.swipes.length>1) result.push('swipes');
    if(canChangeVisibility(msg)){
        if(settings.menu.hide)result.push('hide');
        if(settings.menu.rangeHide && count>0)result.push('rangeHide');
    }
    for(const key of ['jump','alias','connection','reload','remove']) if(settings.menu[key]) result.push(key);
    if(settings.menu.truncate && count>index) result.push('truncate');
    return result;
}
// Keep the persisted setting a string; automatic persona names may contain
// a literal comma and are supplied as a single-element array by the caller.
export function aliasNames(value) {
    const parts=Array.isArray(value)?value:String(value??'').split(/[,，]/u);
    return [...new Set(parts.map(name=>String(name??'').trim()).filter(Boolean))];
}
export function createAliasMasker(value, replacement) {
    const names=aliasNames(value).sort((a,b)=>b.length-a.length);
    if(!names.length)return text=>String(text);
    // Alternatives are literal, longest-first; one replacement pass cannot
    // reprocess the replacement or turn a longer name into a partial alias.
    const pattern=new RegExp(names.map(name=>name.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')).join('|'),'g');
    return text=>String(text).replace(pattern,()=>String(replacement));
}
export function maskText(text, from, to) {
    return createAliasMasker(from,to)(text);
}
export function safeSlashValue(value) {
    const s=String(value??'');
    if(/[|\r\n\\]|\{\{|\}\}/.test(s)) throw new Error('Unsafe command argument');
    return JSON.stringify(s);
}

// Store only the differing range, keyed to the exact source/display revision.
// These records never replace another display owner's cache.
export function displayPatch(base,next){
    if(base===next)return null;
    let start=0,end=base.length,tail=next.length;
    while(start<end&&start<tail&&base[start]===next[start])start++;
    while(end>start&&tail>start&&base[end-1]===next[tail-1]){end--;tail--;}
    return {start,end,text:base.slice(start,end),replacement:next.slice(start,tail)};
}
export function displayKey(source,base){return hashText(source)+':'+source.length+':'+hashText(base)+':'+base.length;}
export function applyDisplayPatch(base,patch){
    if(!patch||!Number.isSafeInteger(patch.start)||!Number.isSafeInteger(patch.end)||patch.start<0||patch.end<patch.start||patch.end>base.length||typeof patch.replacement!=='string'||base.slice(patch.start,patch.end)!==patch.text)return base;
    return base.slice(0,patch.start)+patch.replacement+base.slice(patch.end);
}
// Reverse only exact edit coordinates, never infer a correspondence for a
// selection that cuts through a replacement or consists solely of inserted text.
export function mapCorrectedSelection(base,shown,patch,span){
    if(!patch||!span||!Number.isSafeInteger(patch.start)||!Number.isSafeInteger(patch.end)||
        patch.start<0||patch.end<patch.start||patch.end>base.length||typeof patch.replacement!=='string'||
        base.slice(0,patch.start)+patch.replacement+base.slice(patch.end)!==shown||
        shown.slice(span.start,span.end)!==span.text)return null;
    const newEnd=patch.start+patch.replacement.length,delta=patch.end-newEnd;
    let {start,end}=span;
    if(end<=patch.start){}
    else if(start>=newEnd){start+=delta;end+=delta;}
    else if(start<=patch.start&&end>=newEnd)end+=delta;
    else return null;
    return start<end?{start,end,text:base.slice(start,end)}:null;
}
export class EditHistory {
    records=[];
    constructor(limit=20){this.limit=limit;}
    push(record){this.records.push(record);if(this.records.length>this.limit)this.records.shift();}
    latest(target){
        const record=this.records.findLast(r=>r.msg===target.msg&&r.chat===target.chat&&r.chatId===target.chatId&&r.swipe===target.swipe);
        return record?.afterSource===target.source?record:null;
    }
    remove(record){this.records=this.records.filter(r=>r!==record);}
    drop(msg){this.records=this.records.filter(r=>r.msg!==msg);}
    prune(chat){this.records=this.records.filter(r=>chat.includes(r.msg));}
    clear(){this.records=[];}
}

// Locate the inner translation when the selection includes Phrase Desk's
// enclosing brackets or a complete source/translation pair.
export function bilingualSelection(msg,display,selected){
    if(!selected)return null;
    const source=readable(sourceOf(msg));
    const pairs={'[':']','(':')','{':'}'};
    let text=selected.text,offset=selected.start;
    if(/^["“「『«].+["”」』»]$/s.test(text)){
        text=text.slice(1,-1);offset++;
    }
    const closeChar=text.at(-1);
    if(!Object.values(pairs).includes(closeChar))return selected;
    for(let i=0;i<text.length;i++){
        const close=pairs[text[i]];
        if(!close||close!==closeChar)continue;
        const left=offset+i;
        const before=readable(display.slice(0,left));
        const prefix=readable(text.slice(0,i));
        const adjacent=before.split(/[\]})]/).at(-1).trim();
        const anchor=prefix||adjacent;
        if(!anchor||!source.includes(anchor)||!before.endsWith(anchor))continue;
        const inner=text.slice(i+1,-1);
        if(!inner.trim()||inner.includes(close))continue;
        const start=left+1+inner.length-inner.trimStart().length;
        return {start,end:start+inner.trim().length,text:inner.trim()};
    }
    return selected;
}

export function rewriteTarget(job){
    if(job.span)return {source:job.target.source,span:job.span,field:'original'};
    if(job.fullDisplay||!job.view||!job.displaySpan)return null;
    const {start,end,text}=job.displaySpan;
    if(!text.trim()||job.view.text.slice(start,end)!==text)return null;
    return {source:job.view.text,span:job.displaySpan,field:'translation'};
}
