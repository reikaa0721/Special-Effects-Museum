import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {exhibits} from '../public/js/exhibits.js';

const root = process.env.BASE_URL || 'http://localhost:3000/';
const results = process.env.RESULTS_DIR || 'test-results';
const smoke = process.env.SMOKE === '1';
const launch = {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: process.env.SOFTWARE_GL === '1' ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] : []
};
await mkdir(results,{recursive:true});
const browser = await chromium.launch(launch);
const desktop = {viewport:{width:1440,height:960}};
const phone = {viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true};
const issues = [];

function observe(page) {
  page.on('pageerror', error => issues.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' || (message.type() === 'warning' && /renderer failed|initialization failed/i.test(message.text()))) {
      issues.push(message.text());
    }
  });
}

async function verifyBackend(page, label) {
  await page.waitForFunction(value => document.querySelector('#stage').dataset.renderer === value,label);
}

async function open(page, query = '', hash = '') {
  const response = await page.goto(new URL(query + hash,root).href) ?? await page.reload();
  assert.equal(response?.status(),200);
  await page.evaluate(() => document.fonts.ready);
}

async function digest(page, filename) {
  const rect = await page.locator('#stage').boundingBox();
  const pixels = await page.screenshot({
    path: filename,
    scale:'css',
    clip:{x:rect.x + rect.width*.12,y:rect.y + rect.height*.16,width:rect.width*.76,height:rect.height*.68}
  });
  return createHash('sha256').update(pixels).digest('hex');
}

async function sweep(view, label, directory) {
  const page = await browser.newPage({...view,reducedMotion:'reduce'});
  observe(page);
  await mkdir(directory,{recursive:true});
  const digests = new Set();
  await open(page,label === 'CANVAS 2D' ? '?renderer=canvas' : '');
  await verifyBackend(page,label);
  for (const [i,exhibit] of exhibits.entries()) {
    if (i) await page.locator('#next').evaluate(button => button.click());
    assert.equal(await page.locator('#exhibit-title').textContent(),exhibit.name);
    assert.equal(await page.locator('input[type=range]').count(),3);
    assert.equal(await page.locator('#stage').getAttribute('data-renderer'),label);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.locator('#stage').getAttribute('data-renderer'),label);
    const hash = await digest(page,`${directory}/${String(i+1).padStart(2,'0')}-${exhibit.id}.png`);
    assert(!digests.has(hash),`${exhibit.id} repeats another frame`);
    digests.add(hash);
  }
  await page.close();
  return digests.size;
}

async function measure(page, exhibit, settle = 6500) {
  await open(page,'','#exhibit=' + exhibit);
  await verifyBackend(page,'WEBGL2');
  await page.waitForTimeout(settle);
  const metrics = await page.evaluate(async () => {
    const canvas = document.querySelector('#art');
    const rect = canvas.getBoundingClientRect();
    const gl = canvas.getContext('webgl2');
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const initial = [canvas.width,canvas.height];
    const frames = [];
    await new Promise(resolve => {
      let start, last;
      function sample(now) {
        start ??= now;
        if (last) frames.push(now - last);
        last = now;
        if (now - start < 2400) requestAnimationFrame(sample);
        else resolve();
      }
      requestAnimationFrame(sample);
    });
    const sorted = frames.toSorted((a,b) => a-b);
    return {
      resolution:initial,
      endResolution:[canvas.width,canvas.height],
      viewport:[rect.width,rect.height].map(Math.round),
      gpu: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      meanFps:Math.round(1000 * frames.length / frames.reduce((a,b) => a+b,0)),
      p95FrameMs:Math.round(sorted[Math.ceil(sorted.length*.95)-1]*10)/10,
      displayFps:document.querySelector('#fps').value
    };
  });
  assert.match(metrics.displayFps,/^\d+ 帧\/秒$/);
  return {exhibit,...metrics};
}

try {
  const desktopPage = await browser.newPage({...desktop,reducedMotion:'reduce'});
  observe(desktopPage);
  await desktopPage.addInitScript(() => {
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    window.testDrawCalls = 0;
    WebGL2RenderingContext.prototype.drawArrays = function(...args) {
      window.testDrawCalls++;
      return draw.apply(this,args);
    };
  });
  await open(desktopPage);
  await verifyBackend(desktopPage,'WEBGL2');
  await desktopPage.waitForFunction(() => document.querySelector('#art').width > 300);
  assert.equal(await desktopPage.locator('#pause').getAttribute('aria-pressed'),'true');
  const first = await digest(desktopPage);
  const box = await desktopPage.locator('#stage').boundingBox();
  await desktopPage.mouse.move(box.x + box.width*.51,box.y + box.height*.49);
  assert.notEqual(await digest(desktopPage),first,'Pointer should change the artwork');
  assert.equal(await desktopPage.locator('html').getAttribute('lang'),'zh-CN');
  assert.equal(await desktopPage.locator('#instrument').isHidden(),true);
  await desktopPage.getByRole('button',{name:'调节参数'}).click();
  assert.equal(await desktopPage.locator('#instrument').isVisible(),true);
  await desktopPage.locator('#parameter-0').focus();
  await desktopPage.keyboard.press('End');
  assert.equal(await desktopPage.locator('#parameter-0').inputValue(),'100');
  assert.equal(await desktopPage.locator('.control output').first().textContent(),'100%');
  await desktopPage.locator('#reset').click();
  assert.equal(await desktopPage.locator('#parameter-0').inputValue(),'62');
  await desktopPage.locator('#quality').selectOption('low');
  await desktopPage.waitForFunction(() => document.querySelector('#art').width < 800);
  await desktopPage.locator('#quality').selectOption('high');
  await desktopPage.waitForFunction(() => document.querySelector('#art').width > 900);
  await desktopPage.locator('#quality').selectOption('auto');
  await desktopPage.keyboard.press('Escape');
  assert.equal(await desktopPage.locator('#instrument').isHidden(),true);
  await desktopPage.locator('#fullscreen').click();
  await desktopPage.waitForFunction(() => document.fullscreenElement || document.querySelector('.fullscreen-fallback'));
  await desktopPage.getByRole('button',{name:'退出全屏'}).click();
  assert.equal(await desktopPage.locator('#fullscreen').getAttribute('aria-pressed'),'false');
  await desktopPage.locator('#next').click();
  assert.equal(await desktopPage.locator('#exhibit-title').textContent(),'极光之幕');
  await desktopPage.locator('#previous').click();
  assert.equal(await desktopPage.locator('#exhibit-title').textContent(),'事件视界');
  await desktopPage.getByRole('button',{name:'分形',exact:true}).click();
  assert.equal(await desktopPage.locator('#index li').count(),4);
  await desktopPage.locator('#index a[data-exhibit="julia"]').click();
  assert.match(desktopPage.url(),/#exhibit=julia$/);
  assert.equal(await desktopPage.locator('#exhibit-title').textContent(),'茱莉亚花园');
  await desktopPage.reload();
  assert.equal(await desktopPage.locator('#exhibit-title').textContent(),'茱莉亚花园');
  await desktopPage.locator('#next').click();
  await desktopPage.goBack();
  await desktopPage.waitForFunction(() => document.querySelector('#exhibit-title').textContent === '茱莉亚花园');
  await open(desktopPage);
  await desktopPage.locator('#pause').click();
  await desktopPage.waitForFunction(() => /^\d+ 帧\/秒$/.test(document.querySelector('#fps').value));
  await desktopPage.screenshot({path:results + '/desktop.png'});
  await desktopPage.locator('#pause').click();
  await desktopPage.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const pausedDraws = await desktopPage.evaluate(() => window.testDrawCalls);
  assert(pausedDraws > 0,'The live exhibit must issue WebGL draw calls');
  await desktopPage.waitForTimeout(350);
  assert.equal(await desktopPage.evaluate(() => window.testDrawCalls),pausedDraws,'Pause must stop the drawing loop');
  await desktopPage.close();

  const mobilePage = await browser.newPage({...phone,reducedMotion:'reduce'});
  observe(mobilePage);
  await open(mobilePage);
  await verifyBackend(mobilePage,'WEBGL2');
  assert(await mobilePage.evaluate(() => document.documentElement.scrollWidth === window.innerWidth));
  const mobileBox = await mobilePage.locator('#stage').boundingBox();
  const mobileFirst = await digest(mobilePage);
  const cdp = await mobilePage.context().newCDPSession(mobilePage);
  const y = mobileBox.y + mobileBox.height * .48;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:mobileBox.x+45,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mobileBox.x+mobileBox.width*.57,y}]});
  assert.notEqual(await digest(mobilePage),mobileFirst,'Touch should change the artwork');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await mobilePage.getByRole('button',{name:'调节参数'}).tap();
  assert.equal(await mobilePage.locator('#instrument').isVisible(),true);
  const range = await mobilePage.locator('#parameter-0').boundingBox();
  await mobilePage.touchscreen.tap(range.x + range.width * .25,range.y + range.height / 2);
  assert.notEqual(await mobilePage.locator('#parameter-0').inputValue(),'62');
  await mobilePage.getByRole('button',{name:'收起参数'}).tap();
  assert.equal(await mobilePage.locator('#instrument').isHidden(),true);
  await mobilePage.locator('#pause').click();
  await mobilePage.waitForFunction(() => /^\d+ 帧\/秒$/.test(document.querySelector('#fps').value));
  await mobilePage.screenshot({path:results + '/mobile.png'});
  await mobilePage.close();

  const noGpu = await browser.newPage({...phone,reducedMotion:'reduce'});
  observe(noGpu);
  await noGpu.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,...options) {
      return type === 'webgl2' ? null : get.call(this,type,...options);
    };
  });
  await open(noGpu);
  await verifyBackend(noGpu,'CANVAS 2D');
  await noGpu.close();

  const loss = await browser.newPage({...desktop,reducedMotion:'reduce'});
  observe(loss);
  await open(loss);
  await verifyBackend(loss,'WEBGL2');
  await loss.evaluate(() => document.querySelector('#art').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await verifyBackend(loss,'CANVAS 2D');
  await loss.close();

  const report = {root, interactions:'passed', softwareGL:process.env.SOFTWARE_GL === '1'};
  if (!smoke) {
    report.webgl2Exhibits = await sweep(desktop,'WEBGL2',results+'/webgl2');
    report.canvasExhibits = await sweep(desktop,'CANVAS 2D',results+'/canvas');
    const perfDesktop = await browser.newPage(desktop);
    observe(perfDesktop);
    report.desktop = [await measure(perfDesktop,'event-horizon'),await measure(perfDesktop,'mandelbrot')];
    await perfDesktop.close();
    const perfMobile = await browser.newPage(phone);
    observe(perfMobile);
    report.mobile = [await measure(perfMobile,'event-horizon')];
    await perfMobile.close();
  }
  assert.deepEqual(issues,[]);
  await writeFile(results + '/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
} finally {
  await browser.close();
}
