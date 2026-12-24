import { chromium } from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve('.'),host=resolve('tests/browser/host');
const prefix='/scripts/extensions/third-party/chat-kit/';
const server=createServer(async(req,res)=>{
    try{
        const url=new URL(req.url,'http://localhost').pathname;
        const base=url.startsWith(prefix)?root:host;
        const rel=url.startsWith(prefix)?url.slice(prefix.length):url==='/'?'index.html':url.slice(1);
        const path=resolve(base,rel);
        if(!path.startsWith(base+sep))throw Error('path');
        res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css'})[extname(path)]||'text/plain');
        res.end(await readFile(path));
    }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
try{
    for(const width of [1100,360]){
        const p=await browser.newPage({viewport:{width,height:740},locale:'ko-KR',isMobile:width===360,hasTouch:width===360});
        const errors=[];p.on('pageerror',e=>errors.push(e.message));
        await p.goto('http://127.0.0.1:'+server.address().port+'/index.html');
        await p.locator('#ck-settings').waitFor();
        assert.equal(await p.locator('#ck-settings input').count(),20);
        assert.equal(await p.locator('#ck-settings input:checked').count(),15);
        assert.deepEqual(await p.locator('.ck-settings-title').allTextContents(),['메뉴 열기','채팅 정보 표시','메뉴 항목 표시','문장 편집']);
        assert.equal(await p.locator('#ck-settings .ck-guide').count(),0);
        await p.locator('#ck-settings .inline-drawer-header').click();
        const checks=await p.locator('#ck-settings .ck-check').evaluateAll(rows=>rows.map(row=>{
            const a=row.querySelector('input').getBoundingClientRect(),b=row.querySelector('span').getBoundingClientRect();
            return {height:row.getBoundingClientRect().height,gap:b.left-a.right,top:a.top};
        }));
        assert(checks.every(c=>c.height>=25&&c.gap>=0&&c.gap<=5));
        assert(checks[1].top-checks[0].top>=25);
        const columns=await p.locator('.ck-info-grid').evaluateAll(rows=>rows.map(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length));
        assert.deepEqual(columns,[2,2]);
        await p.locator('#extensions_settings2').evaluate(e=>e.style.maxWidth='220px');
        assert.deepEqual(await p.locator('.ck-info-grid').evaluateAll(rows=>rows.map(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length)),[1,1]);
        await p.locator('#extensions_settings2').evaluate(e=>e.style.removeProperty('max-width'));
        await p.locator('#ck-settings .inline-drawer-header').click();
        assert.equal(await p.locator('#nonQRFormItems').innerText(),'Composer');
        const menu=async idx=>{await p.evaluate(()=>getSelection()?.removeAllRanges());await p.locator('[mesid="'+idx+'"] .name_text').click({button:'right'});await p.locator('.ck-menu').waitFor();};
        const fit=async selector=>{const box=await p.locator(selector).boundingBox();assert(box.x>=0&&box.x+box.width<=width+1);assert(box.y>=0&&box.y+box.height<=741);};
        const centered=async()=>{await fit('.ck-editor');const r=await p.locator('.ck-editor').boundingBox();assert(Math.abs(r.x+r.width/2-width/2)<2);assert(Math.abs(r.y+r.height/2-370)<2);};
        const touchMenu=async selector=>{
            const header=p.locator(selector);
            await header.tap();assert.equal(await p.locator('.ck-menu').count(),0);
            await header.tap();await p.locator('.ck-menu').waitFor();
        };
        if(width===360)await touchMenu('[mesid="1"] .name_text');else await menu(1);
        await fit('.ck-menu');
        const baseMenu=await p.locator('.ck-menu').boundingBox();assert.equal(baseMenu.width,230);
        assert.equal(await p.locator('.ck-chat-info').count(),0);
        assert.deepEqual(await p.evaluate(()=>fixtureInfoReads),{profile:0,model:0,preset:0,historyTokens:0});
        await p.keyboard.press('Escape');
        const set=async(key,on)=>{const panel=p.locator('#ck-settings .inline-drawer-content');if(!(await panel.isVisible()))await p.locator('#ck-settings .inline-drawer-header').click();await panel.locator('[data-ck-setting="'+key+'"]').setChecked(on);};
        // Mobile: genuine touchscreen taps, native long press, scrolling, stale
        // headers, settings toggles and body selection must remain separate.
        if(width===360){
            const header=p.locator('[mesid="1"] .name_text');
            const body=p.locator('[mesid="1"] .mes_text');
            const absent=async()=>assert.equal(await p.locator('.ck-menu').count(),0);
            const gesture=async(el,type='pointerdown',extra={})=>el.dispatchEvent(type,{pointerType:'touch',pointerId:5,isPrimary:true,clientX:90,clientY:110,...extra});
            assert.equal(await header.evaluate(e=>getComputedStyle(e).userSelect),'none');
            assert.equal(await header.evaluate(e=>getComputedStyle(e.closest('.ch_name')).touchAction),'manipulation');
            assert.notEqual(await body.evaluate(e=>getComputedStyle(e).userSelect),'none');
            // Long press must not open, even when Safari supplies a MouseEvent.
            await gesture(header);await p.waitForTimeout(610);
            await gesture(header,'contextmenu');await absent();
            await header.dispatchEvent('contextmenu',{button:2});await absent();
            await gesture(header,'pointerup');await header.dispatchEvent('click');await absent();
            // A drag and a cancelled gesture are not taps.
            await header.tap();await gesture(header);await gesture(header,'pointermove',{clientX:130});
            await gesture(header,'pointerup',{clientX:130});await header.dispatchEvent('click');await absent();
            await header.tap();await gesture(header);await gesture(header,'pointercancel');await absent();
            // Separated taps, different message and rerender are not a pair.
            await header.tap();await p.waitForTimeout(510);await header.tap();await absent();
            await p.locator('[mesid="0"] .name_text').tap();await absent();
            await p.evaluate(()=>fixtureRender());await header.tap();await absent();
            await p.evaluate(()=>window.dispatchEvent(new Event('scroll')));await header.tap();await absent();
            await p.evaluate(()=>fixtureEmit('MESSAGE_SWIPED',1));await header.tap();await absent();
            await p.keyboard.press('Escape');
            // Blank message padding, trailing space, and paragraph gaps may open
            // the menu; rendered text and links still belong to native selection.
            await body.evaluate(e=>{
                e.innerHTML='<p style="margin:12px 0 22px;line-height:1.5">Short <b>bold</b> line.</p><p style="margin:22px 0 12px">Second <em>paragraph</em> <a href="#fixture">link</a>.</p><p style="margin:12px 0"><br></p>';
            });
            await body.scrollIntoViewIfNeeded();
            const points=await body.evaluate(e=>{
                const [a,b,c]=e.querySelectorAll('p'),ar=a.getBoundingClientRect(),br=b.getBoundingClientRect(),cr=c.getBoundingClientRect(),outer=e.closest('.mes').getBoundingClientRect();
                const textPoint=n=>{const r=document.createRange();r.setStart(n,1);r.setEnd(n,2);const rect=r.getBoundingClientRect();return [(rect.left+rect.right)/2,(rect.top+rect.bottom)/2];};
                const end=document.createRange();end.setStart(a.lastChild,a.lastChild.length-1);end.setEnd(a.lastChild,a.lastChild.length);
                const er=end.getBoundingClientRect();
                return {word:textPoint(a.firstChild),bold:textPoint(a.querySelector('b').firstChild),link:textPoint(b.querySelector('a').firstChild),
                    endWord:[(er.left+er.right)/2,(er.top+er.bottom)/2],nearEnd:[er.right+14,(er.top+er.bottom)/2],
                    trailing:[ar.right-10,(ar.top+ar.bottom)/2],gap:[ar.left+12,(ar.bottom+br.top)/2],
                    empty:[cr.right-12,(cr.top+cr.bottom)/2],padding:[outer.left+4,(ar.top+ar.bottom)/2]};
            });
            await p.evaluate(()=>{
                window.fixtureCaretReads=0;
                const caret=document.caretRangeFromPoint.bind(document);
                document.caretRangeFromPoint=(x,y)=>{fixtureCaretReads++;return caret(x,y);};
            });
            const pointTap=point=>p.touchscreen.tap(...point);
            const fresh=async()=>{await p.keyboard.press('Escape');await p.evaluate(()=>getSelection()?.removeAllRanges());};
            const doublePoint=async(point,opens)=>{
                await fresh();
                const before=await p.evaluate(()=>fixtureCaretReads);
                await pointTap(point);await absent();
                assert.equal(await p.evaluate(()=>fixtureCaretReads),before,'single tap must not inspect text layout');
                await pointTap(point);
                if(opens){
                    await p.locator('.ck-menu').waitFor({timeout:2000});await fit('.ck-menu');
                    assert.equal(await p.evaluate(()=>String(getSelection())), '');
                }else await absent();
            };
            await doublePoint(points.word,false);
            await doublePoint(points.bold,false);
            await fresh();await pointTap(points.endWord);await pointTap(points.nearEnd);await absent();
            await fresh();await pointTap(points.nearEnd);await pointTap(points.endWord);await absent();
            await doublePoint(points.trailing,true);
            await doublePoint(points.gap,true);
            await doublePoint(points.empty,true);
            await doublePoint(points.padding,true);
            // Existing selection must win over even a verified blank double tap.
            await fresh();
            await p.evaluate(()=>{
                const n=document.querySelector('[mesid="1"] .mes_text b').firstChild,r=document.createRange();r.selectNodeContents(n);
                const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
            });
            assert.notEqual(await p.evaluate(()=>getComputedStyle(document.querySelector('[mesid="1"] .mes_text')).userSelect),'none');
            for(let i=0;i<2;i++){
                const init={pointerType:'touch',pointerId:6,isPrimary:true,clientX:points.gap[0],clientY:points.gap[1]};
                await body.dispatchEvent('pointerdown',init);await body.dispatchEvent('pointerup',init);await body.dispatchEvent('click');
            }
            await absent();assert.equal(await p.evaluate(()=>String(getSelection())),'bold');
            await fresh();
            // A link receives its own click, not the contextual menu.
            await body.locator('a').evaluate(a=>a.addEventListener('click',e=>e.preventDefault()));
            await doublePoint(points.link,false);
            await fresh();
            await p.evaluate(()=>fixtureRender());
            await p.evaluate(()=>getSelection()?.removeAllRanges());
            // Translation/action buttons in the message header are excluded.
            await p.evaluate(()=>{
                const btn=document.createElement('button');btn.className='pd-message-translate-btn';btn.textContent='T';
                document.querySelector('[mesid="1"] .ch_name').append(btn);
            });
            const pd=p.locator('[mesid="1"] .pd-message-translate-btn');
            await pd.tap();await pd.tap();await absent();await pd.evaluate(e=>e.remove());
            // Menu text is non-selectable but jump input and the editor retain normal input behavior.
            await touchMenu('[mesid="1"] .name_text');
            assert.equal(await p.locator('.ck-menu-item').first().evaluate(e=>getComputedStyle(e).userSelect),'none');
            assert.equal(await p.evaluate(()=>String(getSelection())), '');
            await p.keyboard.press('Escape');
            await set('mobileDoubleTap',false);
            assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('ck-mobile-double-tap')),false);
            await p.locator('#ck-settings .inline-drawer-header').click();
            await header.tap();await header.tap();await absent();
            const blank=await body.evaluate(e=>{const r=e.getBoundingClientRect();return [r.right-8,(r.top+r.bottom)/2];});
            await pointTap(blank);await pointTap(blank);await absent();
            await menu(1);await p.keyboard.press('Escape');
            await set('mobileDoubleTap',true);await set('contextMenu',false);
            await p.locator('#ck-settings .inline-drawer-header').click();
            await header.click({button:'right'});await absent();
            await touchMenu('[mesid="1"] .name_text');await p.keyboard.press('Escape');
            await set('contextMenu',true);await p.locator('#ck-settings .inline-drawer-header').click();
            // Reset the menu fixture's cached-read assertions for later tests.
            assert.deepEqual(await p.evaluate(()=>fixtureInfoReads),{profile:0,model:0,preset:0,historyTokens:0});
        }
        await set('labels',true);await p.locator('#ck-settings .inline-drawer-header').click();
        await menu(1);assert.equal(await p.locator('.ck-chat-info').count(),0);assert.equal((await p.locator('.ck-menu').boundingBox()).height,baseMenu.height);
        assert.deepEqual(await p.evaluate(()=>fixtureInfoReads),{profile:0,model:0,preset:0,historyTokens:0});
        await p.keyboard.press('Escape');await set('model',true);await set('labels',false);await p.locator('#ck-settings .inline-drawer-header').click();
        await menu(1);assert.deepEqual(await p.locator('.ck-chat-info-value').allTextContents(),['Model A']);
        assert.equal(await p.locator('.ck-chat-info-label').count(),0);
        assert.deepEqual(await p.evaluate(()=>fixtureInfoReads),{profile:0,model:1,preset:0,historyTokens:0});
        await p.keyboard.press('Escape');for(const key of ['profile','preset','historyTokens','labels'])await set(key,true);
        await p.locator('#ck-settings .inline-drawer-header').click();
        await p.evaluate(()=>window.fixtureModel='provider/model-with-a-very-long-name-that-cannot-fit');
        if(width===360)await touchMenu('[mesid="1"] .timestamp');else await menu(1);
        assert.equal((await p.locator('.ck-menu').boundingBox()).width,baseMenu.width);await fit('.ck-menu');
        assert.deepEqual(await p.locator('.ck-chat-info-label').allTextContents(),['연결 프로필','모델','프리셋','Chat History']);
        assert.deepEqual(await p.locator('.ck-chat-info-value').allTextContents(),['Profile A','provider/model-with-a-very-long-name-that-cannot-fit','Preset A','12,345t']);
        // Chat information uses 80% of the host theme font; menu actions use 90%.
        const menuFonts=()=>p.locator('.ck-menu').evaluate(el=>[
            el.querySelector('.ck-chat-info-label'),el.querySelector('.ck-chat-info-value'),
            el.querySelector('.ck-menu-item'),el.querySelector('.ck-menu-item .ck-menu-label')
        ].map(node=>parseFloat(getComputedStyle(node).fontSize)));
        assert.deepEqual(await menuFonts(),[12,12,13.5,13.5]);
        await p.evaluate(()=>document.documentElement.style.setProperty('--mainFontSize','20px'));
        try{
            assert.deepEqual(await menuFonts(),[16,16,18,18]);
        }finally{
            await p.evaluate(()=>document.documentElement.style.removeProperty('--mainFontSize'));
        }
        assert(await p.locator('.ck-chat-info-value').nth(1).evaluate(e=>e.scrollWidth>e.clientWidth&&getComputedStyle(e).textOverflow==='ellipsis'));
        assert.deepEqual(await p.evaluate(()=>fixtureInfoReads),{profile:1,model:2,preset:1,historyTokens:1});
        assert(Object.values(await p.evaluate(()=>fixtureSettings.chat_kit.chatInfo)).every(Boolean));
        await p.keyboard.press('Escape');await p.evaluate(()=>fixtureSetPromptState([{mesId:3,main_api:'openai',oaiConversationTokens:12345}],true));
        await menu(1);assert.equal(await p.locator('.ck-chat-info-value').last().innerText(),'미집계');
        await p.keyboard.press('Escape');await p.evaluate(async()=>{window.fixtureChatId='other';fixtureSetPromptState([]);await fixtureEmit('CHAT_CHANGED');});
        await menu(1);assert.equal(await p.locator('.ck-chat-info-value').last().innerText(),'미집계');
        await p.keyboard.press('Escape');await p.evaluate(async()=>{window.fixtureChatId='fixture';window.fixtureModel='Model A';fixtureSetPromptState([]);await fixtureEmit('CHAT_CHANGED');});
        for(const key of ['profile','model','preset','historyTokens','labels'])await set(key,false);
        await p.locator('#ck-settings .inline-drawer-header').click();await menu(1);
        assert.equal(await p.locator('.ck-chat-info').count(),0);assert.equal((await p.locator('.ck-menu').boundingBox()).height,baseMenu.height);
        assert.equal(await p.locator('.ck-menu-item').first().evaluate(e=>getComputedStyle(e).fontSize),'13.5px');

        // Every visible top-level item is independent, including the two hide actions.
        const menuItems={
            copy:'원문 복사',swipes:'스와이프 청소',jump:'채팅 바로가기',alias:'이름 가리기',connection:'연결 설정',
            reload:'ST 새로고침',hide:'이 메시지만 숨기기',rangeHide:'범위 숨기기 / 해제',
            remove:'이 메시지만 삭제',truncate:'최신까지 삭제',
        };
        const menuKeys=['undo','copyTranslation',...Object.keys(menuItems)];
        const menuLabels=()=>p.locator('.ck-menu-item .ck-menu-label').allTextContents();
        const closeSettings=async()=>{if(await p.locator('#ck-settings .inline-drawer-content').isVisible())await p.locator('#ck-settings .inline-drawer-header').click();};
        const delimiters=()=>p.locator('.ck-menu').evaluate(el=>[...el.children].map(child=>child.classList.contains('ck-line')));
        await p.keyboard.press('Escape');await menu(1);
        // Independent copy options, with a synthetic target-only cache and a bilingual display.
        await p.keyboard.press('Escape');
        await p.evaluate(()=>{
            const msg=fixtureChat[1],raw=msg.swipes[msg.swipe_id],translation='창문이 열려 있었다.';
            window.fixtureOriginalExtra=msg.extra;
            msg.extra={...(msg.extra||{}),phraseDesk:{original:raw,activeMode:'full:side_sentence:v8:lang:ko',translations:{'ko:lang:ko':translation}},display_text:raw+' ('+translation+')'};
            window.fixtureClipboardDescriptor=Object.getOwnPropertyDescriptor(navigator,'clipboard');
            Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.fixtureCopied=text;}}});
        });
        await menu(1);assert((await menuLabels()).includes('번역문 복사'));
        await p.getByRole('button',{name:'번역문 복사',exact:true}).click();assert.equal(await p.evaluate(()=>fixtureCopied),'창문이 열려 있었다.');
        await menu(1);await p.getByRole('button',{name:'원문 복사',exact:true}).click();assert.equal(await p.evaluate(()=>fixtureCopied),'The window was open.');
        await set('menu.copyTranslation',false);await closeSettings();await menu(1);assert(!(await menuLabels()).includes('번역문 복사'));assert((await menuLabels()).includes('원문 복사'));
        await p.keyboard.press('Escape');await set('menu.copyTranslation',true);await set('menu.copy',false);await closeSettings();await menu(1);
        assert((await menuLabels()).includes('번역문 복사'));assert(!(await menuLabels()).includes('원문 복사'));
        await p.keyboard.press('Escape');await set('menu.copy',true);await closeSettings();
        await p.evaluate(()=>{fixtureChat[1].extra=fixtureOriginalExtra;if(fixtureClipboardDescriptor)Object.defineProperty(navigator,'clipboard',fixtureClipboardDescriptor);else delete navigator.clipboard;});
        await menu(1);
        const originalLabels=await menuLabels();
        for(const [key,label] of Object.entries(menuItems)){
            await p.keyboard.press('Escape');await set('menu.'+key,false);await closeSettings();await menu(1);
            assert.deepEqual(await menuLabels(),originalLabels.filter(x=>x!==label));
            const lines=await delimiters();
            assert(!lines[0]&&!lines.at(-1)&&lines.every((line,i)=>!line||!lines[i-1]));
            await p.keyboard.press('Escape');await set('menu.'+key,true);await closeSettings();
        }
        for(const key of menuKeys)await set('menu.'+key,false);
        await closeSettings();
        const cancelled=await p.locator('[mesid="1"] .name_text').evaluate(el=>!el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
        assert.equal(cancelled,false);assert.equal(await p.locator('.ck-menu').count(),0);
        await set('historyTokens',true);await closeSettings();await menu(1);
        assert.equal(await p.locator('.ck-chat-info').count(),1);
        assert.equal(await p.locator('.ck-menu .ck-line').count(),0);
        assert.equal(await p.locator('.ck-menu-item').count(),0);
        await p.keyboard.press('Escape');await set('historyTokens',false);await closeSettings();
        // Serialize the setting just as ST would, then reinitialize the extension.
        await p.evaluate(async()=>{
            fixtureSettings.chat_kit=JSON.parse(JSON.stringify(fixtureSettings.chat_kit));
            await import('/scripts/extensions/third-party/chat-kit/index.js?settings-reload');
        });
        assert.equal(await p.locator('#ck-settings [data-ck-setting^="menu."]:checked').count(),0);
        assert.equal(await p.locator('#ck-settings').count(),1);
        await set('menu.rangeHide',true);await closeSettings();await menu(1);
        assert.deepEqual(await menuLabels(),[menuItems.rangeHide]);assert.deepEqual(await delimiters(),[false]);
        await p.keyboard.press('Escape');
        for(const key of menuKeys)await set('menu.'+key,true);
        await closeSettings();await menu(1);
        assert.deepEqual(await menuLabels(),originalLabels);
        await p.getByRole('button',{name:'스와이프 청소',exact:true}).click();await p.getByRole('button',{name:'스와이프 청소',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[1].swipes.length===1);
        await menu(1);await p.getByRole('button',{name:'이 메시지만 숨기기',exact:true}).click();await p.waitForFunction(()=>fixtureChat[1].is_system===true);
        await menu(1);await p.getByRole('button',{name:'이 메시지만 숨김 해제',exact:true}).click();await p.waitForFunction(()=>fixtureChat[1].is_system===false);
        await menu(1);
        const labels=await p.locator('.ck-menu-item').allTextContents();
        assert(labels.includes('ST 새로고침'));
        assert(!labels.includes('새로고침'));
        assert(labels.indexOf('이 메시지만 숨기기')>labels.indexOf('ST 새로고침'));
        await p.getByRole('button',{name:'ST 새로고침',exact:true}).click();
        await p.getByText('ST를 새로고침하시겠습니까?',{exact:true}).waitFor();
        await p.getByRole('button',{name:'취소',exact:true}).click();
        await menu(1);
        assert(labels.findIndex(l=>l.includes('범위 숨기기 / 해제'))<labels.indexOf('이 메시지만 삭제'));
        await p.getByRole('button',{name:'범위 숨기기 / 해제',exact:true}).click();
        await p.getByRole('button',{name:/처음부터 여기까지 숨기기/}).click();
        await p.waitForFunction(()=>fixtureChat.slice(0,2).every(m=>m.is_system));
        await menu(1);await p.getByRole('button',{name:'범위 숨기기 / 해제',exact:true}).click();
        await p.getByRole('button',{name:/처음부터 여기까지 숨김 해제/}).click();
        await p.waitForFunction(()=>fixtureChat.slice(0,2).every(m=>!m.is_system));
        // Range actions still cover the last message when individual actions are disabled.
        await p.keyboard.press('Escape');await set('menu.hide',false);await set('menu.remove',false);await closeSettings();
        const lastIndex=await p.evaluate(()=>fixtureChat.length-1);
        await menu(lastIndex);
        assert((await menuLabels()).includes('최신까지 삭제'));
        await p.getByRole('button',{name:'최신까지 삭제',exact:true}).click();
        await p.getByText('메시지 1개를 삭제하시겠습니까? 되돌릴 수 없습니다.',{exact:true}).waitFor();
        await p.getByRole('button',{name:'취소',exact:true}).click();
        await menu(lastIndex);await p.getByRole('button',{name:'범위 숨기기 / 해제',exact:true}).click();
        await p.getByRole('button',{name:/여기부터 최신까지 숨기기/}).click();
        await p.waitForFunction(i=>fixtureChat[i].is_system===true,lastIndex);
        await menu(lastIndex);await p.getByRole('button',{name:'범위 숨기기 / 해제',exact:true}).click();
        await p.getByRole('button',{name:/여기부터 최신까지 숨김 해제/}).click();
        await p.waitForFunction(i=>!fixtureChat[i].is_system,lastIndex);
        await set('menu.hide',true);await set('menu.remove',true);await closeSettings();
        await menu(1);await p.getByRole('button',{name:'채팅 바로가기',exact:true}).click();await fit('.ck-menu');await p.getByRole('button',{name:'뒤로',exact:true}).click();
        await p.getByRole('button',{name:'이름 가리기',exact:true}).click();await fit('.ck-dialog');await p.getByRole('button',{name:'적용',exact:true}).click();
        assert.equal(await p.locator('[mesid="0"] .name_text').innerText(),'user');assert.equal(await p.evaluate(()=>fixtureChat[0].name),'Alex');
        await menu(1);await p.getByRole('button',{name:/이름 가리기/}).click();await p.getByRole('button',{name:'해제',exact:true}).click();
        assert.equal(await p.locator('[mesid="0"] .name_text').innerText(),'Alex');
        // Multiple names share a display alias. Long names match first and
        // neither persisted messages nor source strings are modified.
        const hiddenBody=p.locator('[mesid="2"] .mes_text');
        const actualBody=await hiddenBody.textContent();
        await hiddenBody.evaluate(e=>{e.textContent='Alex Example waved to Alex.';});
        await menu(1);await p.getByRole('button',{name:'이름 가리기',exact:true}).click();
        const aliasFields=p.locator('.ck-dialog input');
        await aliasFields.nth(0).fill('Alex, Alex Example');await aliasFields.nth(1).fill('guest');
        await p.getByRole('button',{name:'적용',exact:true}).click();
        assert.equal(await hiddenBody.textContent(),'guest waved to guest.');
        assert.equal(await p.locator('[mesid="0"] .name_text').textContent(),'guest');
        assert.equal(await p.evaluate(()=>fixtureChat[2].mes),'Alex waved.');
        await menu(1);await p.getByRole('button',{name:/이름 가리기/}).click();
        assert.equal(await p.locator('.ck-dialog input').nth(0).inputValue(),'Alex, Alex Example');
        assert.equal(await p.locator('.ck-dialog input').nth(1).inputValue(),'guest');
        await p.getByRole('button',{name:'해제',exact:true}).click();
        assert.equal(await hiddenBody.textContent(),'Alex Example waved to Alex.');
        await hiddenBody.evaluate((e,text)=>{e.textContent=text;},actualBody);
        await menu(1);await p.getByRole('button',{name:'연결 설정',exact:true}).click();await p.getByText('Model A',{exact:true}).waitFor();await fit('.ck-dialog');
        await p.getByRole('button',{name:/프리셋.*Preset A/}).click();await p.getByRole('button',{name:'Preset B',exact:true}).click();await p.locator('.ck-dialog .ck-current').filter({hasText:'Preset B'}).waitFor();
        await p.getByRole('button',{name:'닫기',exact:true}).click();
        // A coordinated selection has no independent fallback timer. Its paired
        // controls are cleared in the same turn even while the range remains.
        await p.evaluate(()=>{
            const key=Symbol.for('chat-kit.selection-ready.v1');
            globalThis[Symbol.for('phrase-desk.selection-sync.v1')]={dismiss(){document.querySelector('.pd-selection-bubble')?.remove();globalThis[key](null,'dismiss');}};
            window.fixtureSelect=()=>{const s=getSelection(),r=document.createRange();r.selectNodeContents(document.querySelector('[mesid="0"] b'));s.removeAllRanges();s.addRange(r);};
            window.fixtureReady=()=>{let pd=document.querySelector('.pd-selection-bubble');if(!pd){pd=document.createElement('button');pd.className='pd-selection-bubble';pd.textContent='Aa';document.body.append(pd);}globalThis[key](pd,'ready');};
            fixtureSelect();
        });
        await p.waitForTimeout(480);assert.equal(await p.locator('.ck-pencil').count(),0);
        const pair=()=>p.evaluate(()=>[!!document.querySelector('.pd-selection-bubble'),!!document.querySelector('.ck-pencil')]);
        await p.evaluate(()=>fixtureReady());assert.deepEqual(await pair(),[true,true]);
        if(width===360){
            const body=p.locator('[mesid="0"] .mes_text');
            for(let i=0;i<2;i++){
                const init={pointerType:'touch',isPrimary:true,pointerId:6,clientX:80,clientY:100};
                await body.dispatchEvent('pointerdown',init);await body.dispatchEvent('pointerup',init);await body.dispatchEvent('click');
            }
            assert.equal(await p.locator('.ck-menu').count(),0);assert.deepEqual(await pair(),[true,true]);
        }
        await p.locator('.pd-selection-bubble').dispatchEvent('pointerdown',{pointerType:'mouse',button:0});assert.deepEqual(await pair(),[true,true]);
        assert.deepEqual(await p.evaluate(()=>{window.dispatchEvent(new Event('scroll'));return [!!document.querySelector('.pd-selection-bubble'),!!document.querySelector('.ck-pencil')];}),[false,false]);
        await p.waitForTimeout(480);assert.deepEqual(await pair(),[false,false]);
        await p.evaluate(()=>fixtureReady());assert.deepEqual(await pair(),[true,true]);
        await p.evaluate(()=>globalThis[Symbol.for('phrase-desk.selection-sync.v1')].dismiss());assert.deepEqual(await pair(),[false,false]);
        await p.evaluate(()=>fixtureReady());assert.deepEqual(await pair(),[true,true]);
        await p.keyboard.press('Escape');assert.deepEqual(await pair(),[false,false]);
        // The synchronous hook must create the adjacent button in the same JS turn.
        assert.equal(await p.evaluate(()=>{
            fixtureSelect();fixtureReady();
            return !!document.querySelector('.ck-paired-pencil');
        }),true);
        const pdButton=p.locator('.pd-selection-bubble'),pen=p.locator('.ck-pencil');
        const [pdBox,penBox]=await Promise.all([pdButton.boundingBox(),pen.boundingBox()]);
        assert.equal(pdBox.width,penBox.width);assert.equal(pdBox.height,penBox.height);
        assert(Math.abs(pdBox.y-penBox.y)<2);assert(Math.abs(penBox.x-pdBox.x-pdBox.width)<2);
        const styleOf=async el=>el.evaluate(e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.color];});
        assert.deepEqual(await styleOf(pdButton),await styleOf(pen));
        assert.equal(await pdButton.evaluate(e=>e.classList.contains('ck-paired')),true);
        const baseStyle=await styleOf(pen);await pen.hover();assert.deepEqual(await styleOf(pen),baseStyle);
        assert.equal(await pen.evaluate(e=>getComputedStyle(e).opacity),'1');
        await pen.click();await p.locator('.ck-editor').waitFor();await centered();
        assert.deepEqual(await pair(),[false,false]);
        assert.equal(await p.locator('.ck-editor textarea').inputValue(),'blue');
        const fieldAppearance=async()=>{
            const fields=p.locator('.ck-editor textarea');
            for(const info of await fields.evaluateAll(nodes=>nodes.map(el=>{
                const s=getComputedStyle(el),dialog=getComputedStyle(el.closest('.ck-editor'));
                return {opacity:s.opacity,filter:s.filter,bg:s.backgroundColor,ink:s.color,fill:s.webkitTextFillColor,
                    dialogBg:dialog.backgroundColor,dialogInk:dialog.color,height:el.getBoundingClientRect().height,readonly:el.readOnly};
            }))){
                assert.equal(info.opacity,'1');assert.equal(info.filter,'none');assert.equal(info.bg,info.dialogBg);
                assert.equal(info.ink,info.dialogInk);assert.equal(info.fill,info.dialogInk);assert(info.height>=105);assert(!info.readonly);
            }
            const box=await p.locator('.ck-editor').boundingBox();assert(box.width>=Math.min(510,width-17));
        };
        await fieldAppearance();
        await p.evaluate(()=>{document.documentElement.style.setProperty('--SmartThemeBodyColor','#ededed');document.documentElement.style.setProperty('--SmartThemeBlurTintColor','#252525');});
        await fieldAppearance();
        await p.evaluate(()=>{document.documentElement.style.removeProperty('--SmartThemeBodyColor');document.documentElement.style.removeProperty('--SmartThemeBlurTintColor');});
        await p.locator('.ck-editor textarea').fill('silver');await p.getByRole('button',{name:'저장',exact:true}).click();await p.waitForFunction(()=>fixtureChat[0].mes==='The **silver** sky.');
        await p.evaluate(()=>{
            const s=getSelection(),r=document.createRange();r.selectNodeContents(document.querySelector('[mesid="0"] b'));s.removeAllRanges();s.addRange(r);
            globalThis[Symbol.for('chat-kit.selection-ready.v1')](document.querySelector('.pd-selection-bubble'));
        });
        await p.locator('.ck-pencil').click();await p.locator('.ck-editor textarea').fill('');await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[0].mes==='The  sky.');
        await p.waitForFunction(()=>fixtureChat[0].extra?.token_count===fixtureChat[0].mes.length);
        await set('menu.undo',false);await closeSettings();await menu(0);
        assert.equal(await p.getByRole('button',{name:'문장 수정 되돌리기',exact:true}).count(),0);
        await p.keyboard.press('Escape');await set('menu.undo',true);await closeSettings();
        await menu(0);await p.getByRole('button',{name:'문장 수정 되돌리기',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[0].mes==='The **silver** sky.');
        await menu(0);await p.getByRole('button',{name:'문장 수정 되돌리기',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[0].mes==='The **blue** sky.');
        await menu(0);assert.equal(await p.getByRole('button',{name:'문장 수정 되돌리기',exact:true}).count(),0);
        await p.keyboard.press('Escape');
        await p.evaluate(()=>document.querySelector('.pd-selection-bubble')?.remove());
        // Unmapped translations remain independently editable; the original is
        // directly editable without another selection or another dialog.
        const selectTranslation=async()=>{await p.evaluate(()=>{
            const sel=getSelection(),range=document.createRange();range.selectNodeContents(document.querySelector('[mesid="3"] .mes_text'));sel.removeAllRanges();sel.addRange(range);
            globalThis[Symbol.for('chat-kit.selection-ready.v1')](null);
        });await p.locator('.ck-pencil').click();};
        await selectTranslation();
        const original=p.locator('.ck-original-full');
        await original.waitFor();await centered();await fieldAppearance();
        assert.equal(await original.evaluate(e=>e.readOnly),false);
        const style=await original.evaluate(e=>[getComputedStyle(e).whiteSpace,getComputedStyle(e).overflowWrap]);
        assert.deepEqual(style,['pre-wrap','anywhere']);
        await original.fill('The sun rose. The long night was quiet.');
        await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[3].mes==='The sun rose. The long night was quiet.');
        await selectTranslation();
        await p.getByRole('button',{name:'저장',exact:true}).waitFor();
        await p.locator('.ck-editor textarea').nth(1).fill('해가 떠올랐다. 긴 밤은 조용했다.');
        await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>document.querySelector('[mesid="3"] .mes_text').textContent.startsWith('해가'));
        assert.equal(await p.evaluate(()=>fixtureChat[3].mes),'The sun rose. The long night was quiet.');
        assert.equal(await p.evaluate(()=>fixtureChat[3].extra.display_text),'해가 떠올랐다. 긴 밤은 조용했다.');
        assert.equal(await p.evaluate(()=>fixtureChat[3].extra.phraseDesk.correctedDisplay),'해가 떠올랐다. 긴 밤은 조용했다.');
        assert.equal(await p.evaluate(()=>Object.hasOwn(fixtureChat[3].extra,'chatKitTranslationEdits')),false);
        await p.evaluate(async()=>{fixtureRender();await fixtureEmit('MESSAGE_UPDATED',3);});
        await p.waitForFunction(()=>document.querySelector('[mesid="3"] .mes_text').textContent.startsWith('해가'));
        await menu(3);await p.getByRole('button',{name:'문장 수정 되돌리기',exact:true}).click();
        await p.waitForFunction(()=>document.querySelector('[mesid="3"] .mes_text').textContent.startsWith('별이'));
        assert.equal(await p.evaluate(()=>window.fixtureAIImports||0),0);
        // A source-only fork starts with a fresh native swipe cache. Old originals
        // and old translation data are retained even from a translated display.
        await selectTranslation();
        await p.locator('.ck-original-full').fill('The sun shone. The long night was quiet.');
        await p.getByLabel('수정문을 새 스와이프로 저장',{exact:true}).check();
        await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[3].swipe_id===1);
        assert.equal(await p.evaluate(()=>fixtureChat[3].swipes[0]),'The sun rose. The long night was quiet.');
        assert.equal(await p.evaluate(()=>fixtureChat[3].swipe_info[0].extra.display_text),'별이 떠올랐다. 긴 밤은 조용했다.');
        assert.equal(await p.evaluate(()=>Object.hasOwn(fixtureChat[3].extra,'phraseDesk')),false);
        assert.equal(await p.evaluate(()=>window.fixtureAIImports||0),0);

        const selectWord=async word=>{
            await p.evaluate(word=>{
                const el=document.querySelector('[mesid="3"] .mes_text'),text=el.firstChild;
                const i=text.nodeValue.indexOf(word),r=document.createRange(),s=getSelection();
                r.setStart(text,i);r.setEnd(text,i+word.length);s.removeAllRanges();s.addRange(r);
                globalThis[Symbol.for('chat-kit.selection-ready.v1')](null);
            },word);
            await p.locator('.ck-pencil').click();await p.locator('.ck-editor').waitFor();
        };
        const request=async word=>{
            await selectWord(word);
            await p.getByRole('button',{name:'AI 수정',exact:true}).click();
            await p.locator('.ck-instruction').fill('Use a brighter word.');
            assert.equal(await p.getByLabel('수정문을 새 스와이프로 저장',{exact:true}).isChecked(),true);
            await p.getByRole('button',{name:'재작성',exact:true}).click();
            await p.getByText('AI 수정 중…',{exact:true}).waitFor();
            assert.equal(await p.locator('.ck-editor').count(),0);await fit('.ck-rewrite-status');
        };
        await request('sun');
        await p.waitForFunction(()=>window.fixtureRequestCount===1);
        const requestBody=await p.evaluate(()=>JSON.parse(fixtureRewriteMessages[1].content));
        assert.deepEqual(requestBody,{before:'The ',selected:'sun',after:' shone. The long night was quiet.',instruction:'Use a brighter word.'});
        // The job is independent of the editor and other context panels.
        await menu(0);await p.getByRole('button',{name:'연결 설정',exact:true}).click();
        await p.getByText('Model A',{exact:true}).waitFor();
        await p.evaluate(()=>fixtureResolveRewrite('moon'));
        await p.getByText('AI 수정 완료',{exact:true}).waitFor();
        assert.equal(await p.locator('.ck-editor').count(),0);
        assert.equal(await p.locator('.ck-connection-list').count(),1);
        assert.equal(await p.evaluate(()=>fixtureChat[3].mes),'The sun shone. The long night was quiet.');
        await p.getByRole('button',{name:'결과 보기',exact:true}).click();
        assert.equal(await p.locator('.ck-editor textarea').first().inputValue(),'moon');
        await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[3].swipe_id===2);
        assert.deepEqual(await p.evaluate(()=>fixtureChat[3].swipes),['The sun rose. The long night was quiet.','The sun shone. The long night was quiet.','The moon shone. The long night was quiet.']);
        assert.equal(await p.evaluate(()=>fixtureChat[3].swipe_info[0].extra.display_text),'별이 떠올랐다. 긴 밤은 조용했다.');

        await request('moon');await p.waitForFunction(()=>window.fixtureRequestCount===2);
        await p.getByRole('button',{name:'중지',exact:true}).click();
        await p.waitForFunction(()=>window.fixtureAbortCount===1);
        await p.getByText('AI 수정 중지됨',{exact:true}).waitFor();
        await p.getByRole('button',{name:'편집 계속',exact:true}).click();
        assert.equal(await p.locator('.ck-editor textarea').first().inputValue(),'moon');
        await p.getByRole('button',{name:'취소',exact:true}).click();

        await request('moon');await p.waitForFunction(()=>window.fixtureRequestCount===3);
        await p.evaluate(async()=>{window.fixtureChatId='elsewhere';await fixtureEmit('CHAT_CHANGED');});
        await p.waitForFunction(()=>window.fixtureAbortCount===2);
        assert.equal(await p.locator('.ck-rewrite-status').count(),0);
        await p.evaluate(async()=>{window.fixtureChatId='fixture';await fixtureEmit('CHAT_CHANGED');});
        // Invalidated swipes and late completions cannot edit the original.
        await request('moon');await p.waitForFunction(()=>window.fixtureRequestCount===4);
        await p.evaluate(async()=>{const m=fixtureChat[3];m.mes='The stars shone.';m.swipes[m.swipe_id]=m.mes;fixtureRender();await fixtureEmit('MESSAGE_EDITED',3);});
        await p.waitForFunction(()=>window.fixtureAbortCount===3);
        assert.equal(await p.locator('.ck-rewrite-status').count(),0);
        assert.equal(await p.evaluate(()=>fixtureChat[3].mes),'The stars shone.');

        // A translated selection must send the verified original, not the displayed target text.
        await p.evaluate(async()=>{
            const {hashText}=await import('/scripts/extensions/third-party/chat-kit/core.js');
            const m=fixtureChat[3],source=m.mes,key=hashText(source),ko='별이 빛났다.';
            const state={original:source,activeMode:'full',canonical:{source,sourceHash:key,complete:true,units:[{start:0,end:source.length,sourceText:source,ko}]}};
            m.extra={display_text:ko,phraseDesk:{activeKey:key,variants:{[key]:state}}};
            fixtureRender();
        });
        await selectTranslation();
        assert.equal(await p.locator('.ck-editor textarea').first().inputValue(),'The stars shone.');
        await p.getByRole('button',{name:'AI 수정',exact:true}).click();
        await fit('.ck-editor');
        await p.locator('.ck-instruction').fill('Use a more vivid verb.');
        await p.getByRole('button',{name:'재작성',exact:true}).click();
        await p.waitForFunction(()=>window.fixtureRequestCount===5);
        assert.equal(await p.evaluate(()=>JSON.parse(fixtureRewriteMessages[1].content).selected),'The stars shone.');
        await p.evaluate(()=>fixtureResolveRewrite('The stars sparkled.'));
        await p.getByRole('button',{name:'결과 보기',exact:true}).click();
        assert.equal(await p.locator('.ck-editor textarea').first().inputValue(),'The stars sparkled.');
        await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[3].swipe_id===3);
        assert.equal(await p.evaluate(()=>fixtureChat[3].swipe_info[2].extra.display_text),'별이 빛났다.');
        assert.equal(await p.evaluate(()=>fixtureChat[3].mes),'The stars sparkled.');

        // Verified reverse edit: the checkbox requests exactly one model call.
        await p.evaluate(async()=>{
            const {hashText}=await import('/scripts/extensions/third-party/chat-kit/core.js');
            const m=fixtureChat[3],source=m.mes,key=hashText(source),ko='별이 반짝였다.';
            m.extra={display_text:ko,phraseDesk:{activeKey:key,variants:{[key]:{original:source,activeMode:'full',canonical:{source,sourceHash:key,complete:true,units:[{start:0,end:source.length,sourceText:source,ko}]}}}}};
            fixtureRender();
        });
        await selectTranslation();
        await p.locator('.ck-editor textarea').nth(1).fill('별이 희미하게 빛났다.');
        const reverse=p.getByLabel('저장 후 원문에 반영 (선택 시 API 호출)',{exact:true});
        assert.equal(await reverse.isEnabled(),true);await reverse.check();
        await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>window.fixtureRequestCount===6);
        assert.equal(await p.evaluate(()=>JSON.parse(fixtureRewriteMessages[1].content).selected),'The stars sparkled.');
        await p.evaluate(()=>fixtureResolveRewrite('The stars glimmered.'));
        await p.waitForFunction(()=>fixtureChat[3].mes==='The stars glimmered.'&&fixtureChat[3].extra.display_text==='별이 희미하게 빛났다.');
        await selectTranslation();
        await p.locator('.ck-editor textarea').first().fill('The stars faded.');
        await p.locator('.ck-editor textarea').nth(1).fill('별이 희미해졌다.');
        assert.equal(await p.getByLabel('저장 후 재번역 (선택 시 API 호출)',{exact:true}).isDisabled(),true);
        await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[3].mes==='The stars faded.'&&fixtureChat[3].extra.display_text==='별이 희미해졌다.');
        assert.equal(await p.evaluate(()=>window.fixtureRequestCount),6);
        await selectTranslation();
        await p.locator('.ck-editor textarea').nth(1).fill('별빛이 사라졌다.');
        assert.equal(await reverse.isChecked(),false);
        await p.getByRole('button',{name:'저장',exact:true}).click();
        await p.waitForFunction(()=>fixtureChat[3].extra.display_text==='별빛이 사라졌다.');
        assert.equal(await p.evaluate(()=>fixtureChat[3].mes),'The stars faded.');
        assert.equal(await p.evaluate(()=>window.fixtureRequestCount),6);

        await menu(2);await p.getByRole('button',{name:'이 메시지만 삭제',exact:true}).click();await p.getByRole('button',{name:'삭제',exact:true}).click();await p.waitForFunction(()=>fixtureChat.length===3);
        assert.deepEqual(errors,[]);await p.close();console.log(width+'px: compact contextual menu, touch, settings, connection, edit and synchronous companion passed');
    }
}finally{await browser.close();server.close();}
