import {safeSlashValue} from './core.js';
const arg=safeSlashValue;
export function parseProfileList(value) {
    let parsed=value;
    if(typeof value==='string') {try{parsed=JSON.parse(value);}catch{return [];}}
    return Array.isArray(parsed) ? parsed.filter(x=>typeof x==='string'&&x.trim()) : [];
}
export function parseProfile(value) {
    if(value && typeof value==='object'&&!Array.isArray(value))return value;
    try { const v=JSON.parse(String(value)); return v&&typeof v==='object'&&!Array.isArray(v)?v:null; } catch{return null;}
}
export function modelCommands(profile) {
    const commands=[];
    if(profile.api) commands.push('/api quiet=true '+arg(profile.api));
    if(profile['api-url']) commands.push('/api-url quiet=true connect=false '+arg(profile['api-url']));
    commands.push('/proxy '+arg(profile.proxy||'None'));
    if(profile.model) commands.push('/model quiet=true '+arg(profile.model));
    if(profile['secret-id']) commands.push('/secret-id quiet=true '+arg(profile['secret-id']));
    return commands;
}
export async function connectionSnapshot(run) {
    const result={};
    for (const [key,command] of Object.entries({api:'/api','api-url':'/api-url quiet=true',model:'/model',proxy:'/proxy','secret-id':'/secret-id quiet=true',preset:'/preset',profile:'/profile'})) {
        result[key]=await run(command);
    }
    return result;
}
export async function applyModel(run, profile, before) {
    if(!profile?.model) throw new Error('No model');
    // Validate all arguments before changing any setting.
    const commands=modelCommands(profile), rollback=modelCommands(before);
    try {
        for(const c of commands) await run(c);
        if(String(await run('/model'))!==String(profile.model)) throw new Error('Model verification failed');
    } catch(error) {
        for(const c of rollback) try{await run(c);}catch{}
        throw error;
    }
}
export async function applyPreset(run, preset, before) {
    const select='/preset '+arg(preset), rollbackPreset=before.preset?'/preset '+arg(before.preset):null, preserve=modelCommands(before);
    try{
        await run(select);
        for(const c of preserve) await run(c);
        if(String(await run('/preset'))!==String(preset)||String(await run('/model'))!==String(before.model)) throw new Error('Preset verification failed');
    }catch(error){
        if(rollbackPreset) try{await run(rollbackPreset);}catch{}
        for(const c of preserve) try{await run(c);}catch{}
        throw error;
    }
}
export function samplingValues(record) {
    const temp=Number(record.temp), top=Number(record.top);
    if(!String(record.name||'').trim()||!Number.isFinite(temp)||temp<0||temp>2||!Number.isFinite(top)||top<0||top>1||
        !['','auto','none','minimal','low','medium','high','xhigh'].includes(record.reasoning||'')) return null;
    return {name:String(record.name).trim(),temp,top,reasoning:record.reasoning||''};
}
