import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../index.js',import.meta.url),'utf8');
const start=source.indexOf('const UI_COPY =');
const end=source.indexOf('const ctx=',start);
function harness(locale){
 let reads=0;
 const h=new Function('getContext','document','navigator',source.slice(start,end)+'\nreturn {tr,uiLocale,UI_COPY};')(
  ()=>{reads++;return {getCurrentLocale:()=>locale};}, {documentElement:{lang:'ko'}},{language:'ko-KR'});
 return {...h,reads:()=>reads};
}
test('host locale wins over browser and document language without repeated host reads',()=>{
 for(const [loc,expected] of [['en-US','Save'],['ko-KR','저장'],['ja-JP','保存'],['zh-CN','保存'],['zh-Hant-HK','儲存'],['es-MX','Guardar'],['fr-FR','Save']]){
  const h=harness(loc);assert.equal(h.tr('Save','저장'),expected,loc);assert.equal(h.tr('Save','저장'),expected);assert.equal(h.reads(),1);
 }
});
test('all explicit UI literals and dynamic count messages have translations',()=>{
 const h=harness('ja-JP');
 for(const m of source.matchAll(/\btr\(\s*('(?:\\.|[^'\\])*')\s*,\s*('(?:\\.|[^'\\])*')/g)){
  const key=new Function('return '+m[1])();
  assert.ok(Object.hasOwn(h.UI_COPY,key),key);
 }
 for(const loc of ['ja-JP','zh-CN','zh-TW','es-ES']){
  const h=harness(loc);
  for(const key of ['Delete {0} message(s)? This cannot be undone.','Keep the current swipe and delete {0} other swipe(s)?','Unhid {0} message(s).','Hid {0} message(s).']){
   const value=h.tr(key,'',42);assert.ok(value.includes('42'));assert.ok(!value.includes('{0}'));assert.notEqual(value,key.replace('{0}','42'));
  }
 }
});
