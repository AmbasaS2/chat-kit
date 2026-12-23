/** Pure helpers. Never inspect a different message or a different swipe. */
export const DEFAULTS = Object.freeze({
    contextMenu: true, longPress: true, selectionEdit: true,
    menu: {swipes:true, hide:true, jump:true, alias:true, reload:true, remove:true, truncate:true},
    aliasSource: '', aliasReplacement: 'user', aliasAuto: true,
    profileVariable: '', sampling: [],
});
export function settingsWithDefaults(saved = {}) {
    return {...DEFAULTS, ...saved, menu:{...DEFAULTS.menu, ...saved.menu},
        sampling: Array.isArray(saved.sampling) ? saved.sampling : []};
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
export function exactSpan(source, selection) {
    const text=String(selection??'').trim();
    if (!text) return null;
    const start=source.indexOf(text);
    if (start<0 || source.indexOf(text,start+1)>=0) return null;
    return {start,end:start+text.length,text:source.slice(start,start+text.length)};
}
// Markup-aware fallback for a single, unique span. Never guess among duplicates.
function readableIndex(source) {
    const out=[], map=[]; let i=0;
    while (i<source.length) {
        const tag=source.slice(i).match(/^<\/?[A-Za-z][^>]*>/);
        if (tag) { i+=tag[0].length; continue; }
        const md=source.slice(i).match(/^(?:\*{1,3}|_{1,3}|~~|\x60{1,3})/);
        if(md) { i+=md[0].length; continue; }
        const char=source[i];
        if (/\s/.test(char)) {
            if (out.length && out.at(-1)!==' ') {out.push(' ');map.push(i);}
        } else {out.push(char);map.push(i);}
        i++;
    }
    return {text:out.join(''),map};
}
export function originalSpan(source, selection) {
    const exact=exactSpan(source,selection);
    if(exact) return exact;
    const needle=String(selection).replace(/\s+/g,' ').trim();
    if(!needle) return null;
    const {text,map}=readableIndex(source), start=text.indexOf(needle);
    if(start<0 || text.indexOf(needle,start+1)>=0) return null;
    const a=map[start], b=map[start+needle.length-1]+1;
    const part=source.slice(a,b);
    // Never construct a range crossing a structural HTML tag, link, or code fence.
    if (/<[^>]+>|\]\(|\x60/.test(part)) return null;
    return {start:a,end:b,text:part};
}
function structure(text) {
    return (String(text).match(/<[^>]*>|\[[^\]]*\]\([^)]*\)|\x60+|\*+|_+|~~|\[\[\/?PDU-[^\]]+\]\]|\{\{[^}]+\}\}/g)||[]);
}
export function compatibleMarkup(before, after) {
    return JSON.stringify(structure(before))===JSON.stringify(structure(after));
}
export function replaceSpan(source, span, replacement) {
    if(!span || source.slice(span.start,span.end)!==span.text || !compatibleMarkup(span.text,replacement)) return null;
    return source.slice(0,span.start)+replacement+source.slice(span.end);
}
export function activeCanonical(msg) {
    const extra=msg?.extra, root=extra?.phraseDesk, state=root?.variants?.[root.activeKey]||root;
    if(!root || !state) return null;
    const mode=state.activeMode||root.activeMode||'';
    let language='';try{language=mode.includes(':lang:')?decodeURIComponent(mode.split(':lang:').at(-1)):'';}catch{return null;}
    let record=state.canonical;
    if(language && record && String(record.targetLanguage||'ko')!==language) record=state.canonicals?.[language];
    if(!record?.complete || !Array.isArray(record.units) || record.partial) return null;
    const source=record.source ?? (record.pdSharedSource===true ? state.original : null);
    if(typeof source!=='string' || hashText(source)!==record.sourceHash ||
       (state.original && state.original!==source)) return null;
    let end=0;
    for(const u of record.units) {
        if(!Number.isInteger(u.start)||!Number.isInteger(u.end)||u.start<end||u.end<=u.start||
            source.slice(u.start,u.end)!==u.sourceText||typeof u.ko!=='string') return null;
        end=u.end;
    }
    return {root,state,record,source,mode,language};
}
function containsReadable(haystack, needle) {
    const h=readableIndex(haystack).text, n=String(needle).replace(/\s+/g,' ').trim();
    return n && h.includes(n);
}
function renderRange(source,units,start,end) {
    let cursor=start, out='';
    for(const u of units) {
        if(u.end<=start || u.start>=end) continue;
        if(u.start<cursor || u.end>end) return null;
        out+=source.slice(cursor,u.start)+u.ko; cursor=u.end;
    }
    return out+source.slice(cursor,end);
}
export function translationSpan(msg, selection) {
    const data=activeCanonical(msg), raw=sourceOf(msg);
    if(!data || raw===null) return null;
    const {source,record}=data;
    if(raw.replace(/\r\n/g,'\n')!==source)return null;
    // Prefer the smallest exact canonical unit, then the corresponding sentence.
    const units=record.units.map((u,index)=>({start:u.start,end:u.end,translation:u.ko,unitIndex:index}));
    const groups=(record.groups?.sentence||[]).map(g=>({start:g.start,end:g.end,translation:renderRange(source,record.units,g.start,g.end),unitIndex:null}));
    const search=candidates=>candidates.filter(c=>typeof c.translation==='string'&&containsReadable(c.translation,selection));
    let hits=search(units);
    if(hits.length>1) return null;
    if(!hits.length) hits=search(groups);
    if(hits.length!==1) return null;
    const hit=hits[0], sourceText=source.slice(hit.start,hit.end);
    const span=raw===source ? {start:hit.start,end:hit.end,text:sourceText} : exactSpan(raw,sourceText);
    if(!span) return null;
    return {...span, translation:hit.translation, unitIndex:hit.unitIndex, canonical:data};
}
export function selectionEdit(msg, selection) {
    const raw=sourceOf(msg);
    if(raw===null) return null;
    const direct=originalSpan(raw,selection);
    if(direct) return direct;
    // A selected translation is not the source. Use only verified alignment.
    return translationSpan(msg,selection);
}
export function swipeDeletionOrder(count, keep) {
    if(!Number.isSafeInteger(count)||!Number.isSafeInteger(keep)||count<2||keep<0||keep>=count) return [];
    return Array.from({length:count},(_,i)=>count-1-i).filter(i=>i!==keep);
}
export function menuActions(settings, msg, count, index) {
    const result=[];
    if(settings.menu.swipes && Array.isArray(msg?.swipes) && msg.swipes.length>1) result.push('swipes');
    if(settings.menu.hide && !(msg?.is_system&&!msg?.is_user&&msg?.extra?.type&&msg.extra.type!=='narrator'))result.push('hide');
    for(const key of ['jump','alias','reload','remove']) if(settings.menu[key]) result.push(key);
    if(settings.menu.truncate && count>index+1) result.push('truncate');
    return result;
}
export function maskText(text, from, to) {
    return from ? String(text).split(from).join(to) : String(text);
}
export function safeSlashValue(value) {
    const s=String(value??'');
    if(/[|\r\n\\]|\{\{|\}\}/.test(s)) throw new Error('Unsafe command argument');
    return JSON.stringify(s);
}
