import {categories, exhibits} from './exhibits.js';
import {createGLRenderer} from './gl-renderer.js';
import {createCanvasRenderer} from './canvas-renderer.js';

const byId = id => document.getElementById(id);
const stage = byId('stage');
const index = byId('index');
const filters = byId('filters');
const sliders = byId('sliders');
const fpsOut = byId('fps');
const renderIndicator = byId('render-indicator');
const pauseButton = byId('pause');
const fullscreenButton = byId('fullscreen');
const quality = byId('quality');
const panel = byId('instrument');
const panelToggle = byId('parameters');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');

let canvas = byId('art');
let renderer;
let paused = reduceMotion.matches;
let selected = -1;
let filter = categories[0];
let params = [];
let reveal = 0;
let elapsed = 0;
let visible = true;
let requested = 0;
let lastFrame = 0;
let frames = 0;
let frameTime = 0;
let slowWindows = 0;
let fastWindows = 0;
let adaptive = 1;
let scaleReset = true;
let isTouch = coarse.matches;
const pointer = [0,0];
const target = [0,0];
let active = 0;
let targetActive = 0;
let trackedPointer = null;
const number = n => String(n + 1).padStart(2,'0');

function useFallback(replace = true) {
  renderer?.dispose?.();
  if (replace) {
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
  }
  renderer = createCanvasRenderer(canvas);
  scaleReset = true;
  updateBackend();
}

function updateBackend() {
  const label = renderer?.label ?? 'UNAVAILABLE';
  byId('backend').textContent = {WEBGL2:'WebGL2', 'CANVAS 2D':'二维渲染', UNAVAILABLE:'渲染不可用'}[label];
  stage.dataset.renderer = label;
  renderIndicator.textContent = renderer ? (paused ? '画面已暂停' : '画面实时生成') : '渲染不可用';
  const live = document.querySelector('.live');
  live.querySelector('span').textContent = renderer ? (paused ? '渲染已暂停' : '实时渲染') : '渲染不可用';
  live.classList.toggle('inactive', !renderer || paused);
}

try {
  if (new URLSearchParams(location.search).get('renderer') !== 'canvas') renderer = createGLRenderer(canvas);
  if (!renderer) useFallback();
} catch (error) {
  console.warn('WebGL2 initialization failed',error);
  useFallback();
}
canvas.addEventListener('webglcontextlost', () => {
  useFallback();
  invalidate();
}, {once:true});
updateBackend();

function invalidate() {
  if (!requested && renderer && visible && !document.hidden) requested = requestAnimationFrame(render);
}

function resize() {
  scaleReset = true;
  invalidate();
}

function surfaceSize() {
  const {width,height} = stage.getBoundingClientRect();
  const mobile = coarse.matches || width < 580;
  const fallback = renderer.label === 'CANVAS 2D';
  const mode = quality.value;
  const density = Math.min(window.devicePixelRatio || 1,mobile ? 1.35 : 1.7);
  const preset = {low:.50,medium:.78,high:1}[mode];
  const initial = fallback ? .77 : renderer.software ? .76 : mobile ? .83 : 1;
  const initialBudget = renderer.software ? Math.sqrt(355000 / Math.max(1,width * height)) : Infinity;
  const startScale = Math.min(density * initial,initialBudget);
  const desired = mode === 'auto' ? startScale * adaptive : Math.max(.55,density * preset);
  const area = fallback ? 620000 : mobile ? 950000 : 1650000;
  const fit = Math.min(desired,Math.sqrt(area / Math.max(1,width * height)));
  const full = document.fullscreenElement === stage || stage.classList.contains('fullscreen-fallback');
  const origin = full ? [0,0] : innerWidth <= 700 ? [0,-.10] : [.25,.025];
  renderer.resize(Math.max(1,Math.round(width * fit)),Math.max(1,Math.round(height * fit)),Math.max(1,height),origin);
  scaleReset = false;
}

function logFrame(delta) {
  if (delta <= 0) return;
  frames++;
  frameTime += delta;
  if (frameTime < 950) return;
  const fps = Math.round(frames * 1000 / frameTime);
  fpsOut.value = fps + ' 帧/秒';
  frames = frameTime = 0;
  if (quality.value !== 'auto') return;
  const max = renderer.software ? 1 : 1.17;
  slowWindows = fps < 45 ? slowWindows + 1 : 0;
  fastWindows = fps >= 57 ? fastWindows + 1 : 0;
  const floor = renderer.software ? .39 : .48;
  if (slowWindows >= 2 && adaptive > floor) {
    adaptive = Math.max(floor,adaptive * (fps < 30 ? .72 : .84));
    slowWindows = fastWindows = 0;
    scaleReset = true;
  } else if (fastWindows >= 6 && adaptive < max) {
    adaptive = Math.min(max,adaptive * 1.08);
    fastWindows = 0;
    scaleReset = true;
  }
}

function render(now) {
  requested = 0;
  if (!renderer || !visible || document.hidden || selected < 0) return;
  if (scaleReset) surfaceSize();
  const delta = lastFrame ? now - lastFrame : 0;
  lastFrame = now;
  if (!paused) {
    elapsed += Math.min(delta,65) * .001 * params[2] * 1.39;
    reveal += Math.min(delta,65);
  }
  const currentActive = targetActive;
  pointer[0] += (target[0] - pointer[0]) * (paused ? 1 : .21);
  pointer[1] += (target[1] - pointer[1]) * (paused ? 1 : .21);
  active += (currentActive - active) * (paused ? 1 : .16);
  try {
    renderer.draw(exhibits[selected],elapsed,params,pointer,active);
  } catch (error) {
    console.warn('Exhibit renderer failed',error);
    if (renderer.label !== 'CANVAS 2D') {
      useFallback();
      invalidate();
    } else {
      renderer = null;
      updateBackend();
    }
    return;
  }
  if (!paused) {
    if (reveal > 230) logFrame(delta);
    invalidate();
  }
}

function resetTiming() {
  frames = frameTime = lastFrame = slowWindows = fastWindows = reveal = 0;
  fpsOut.value = '— 帧/秒';
}
new ResizeObserver(resize).observe(stage);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (!visible) {
    cancelAnimationFrame(requested);
    requested = 0;
  }
  resetTiming();
  invalidate();
}).observe(stage);
document.addEventListener('visibilitychange', () => {
  resetTiming();
  if (document.hidden) {
    cancelAnimationFrame(requested);
    requested = 0;
  } else invalidate();
});

function setPointer(event, strength) {
  const rect = stage.getBoundingClientRect();
  target[0] = Math.max(-1,Math.min(1,(event.clientX - rect.left) / rect.width * 2 - 1));
  target[1] = Math.max(-1,Math.min(1,1 - (event.clientY - rect.top) / rect.height * 2));
  targetActive = strength;
  invalidate();
}

function gestureLabel() { byId('gesture').textContent = isTouch ? '轻触或横向拖动' : '移动指针探索'; }
gestureLabel();
const onArt = event => !event.target.closest('button, .instrument');
stage.addEventListener('pointermove', event => {
  if (onArt(event) && (trackedPointer === event.pointerId || (event.pointerType === 'mouse' && trackedPointer === null))) setPointer(event,trackedPointer === null ? .75 : 1);
});
stage.addEventListener('pointerdown', event => {
  if (!onArt(event) || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
  trackedPointer = event.pointerId;
  isTouch = event.pointerType !== 'mouse';
  gestureLabel();
  stage.setPointerCapture(event.pointerId);
  setPointer(event,1);
});
function releasePointer(event) {
  if (event.pointerId !== trackedPointer) return;
  trackedPointer = null;
  targetActive = 0;
  if (event.type === 'pointerup' && event.pointerType === 'mouse') {
    const hit = document.elementFromPoint(event.clientX,event.clientY);
    targetActive = stage.contains(hit) && !hit.closest('button, .instrument') ? .75 : 0;
  }
  invalidate();
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type,releasePointer);
stage.addEventListener('pointerleave', () => {
  if (trackedPointer === null) {
    targetActive = 0;
    invalidate();
  }
});

function syncControls() {
  [...sliders.children].forEach((row,i) => {
    const input = row.querySelector('input');
    const output = row.querySelector('output');
    input.value = Math.round(params[i] * 100);
    output.value = i === 2 ? (params[i] * 1.39).toFixed(2) + '×' : input.value + '%';
    input.setAttribute('aria-valuetext',output.value);
    input.style.setProperty('--fill',input.value + '%');
  });
}

function buildSliders(exhibit) {
  sliders.replaceChildren();
  exhibit.parameters.forEach(([name], i) => {
    const row = document.createElement('div');
    row.className = 'control';
    const label = document.createElement('label');
    label.className = 'control-label';
    label.htmlFor = 'parameter-' + i;
    const title = document.createElement('span');
    title.textContent = name;
    const output = document.createElement('output');
    output.htmlFor = label.htmlFor;
    output.setAttribute('aria-hidden','true');
    label.append(title,output);
    const input = document.createElement('input');
    input.id = label.htmlFor;
    input.type = 'range';
    input.min = 0;
    input.max = 100;
    input.addEventListener('input', () => {
      params[i] = Number(input.value) / 100;
      syncControls();
      invalidate();
    });
    row.append(label,input);
    sliders.append(row);
  });
  syncControls();
}

function updateCurrentLink() {
  for (const link of index.querySelectorAll('a')) {
    if (link.dataset.exhibit === exhibits[selected].id) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
}

function select(which,{historyEntry = true, scroll = false} = {}) {
  if (which < 0) return;
  const exhibit = exhibits[which];
  if (selected !== which) {
    selected = which;
    params = exhibit.parameters.map(([,value]) => value);
    elapsed = 0;
    active = targetActive = 0;
    resetTiming();
    const id = number(which);
    byId('figure').textContent = `${id} / ${exhibits.length}`;
    byId('classification').firstElementChild.textContent = id;
    byId('classification').lastChild.nodeValue = ' ' + exhibit.method;
    byId('exhibit-title').textContent = exhibit.name;
    byId('description').textContent = exhibit.description;
    canvas.setAttribute('aria-label',exhibit.name + '。' + exhibit.description);
    buildSliders(exhibit);
    updateCurrentLink();
    invalidate();
  }
  const hash = '#exhibit=' + exhibit.id;
  if (historyEntry && location.hash !== hash) history.pushState(null,'',hash);
  if (scroll) {
    byId('exhibition').scrollIntoView({block:'start'});
    stage.setAttribute('tabindex','-1');
    stage.focus({preventScroll:true});
  }
}

function buildIndex() {
  index.replaceChildren();
  exhibits.forEach((exhibit,i) => {
    if (filter !== categories[0] && exhibit.category !== filter) return;
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#exhibit=' + exhibit.id;
    link.dataset.exhibit = exhibit.id;
    for (const [className,content] of [['number',number(i)],['name',exhibit.name],['category',exhibit.category],['arrow','↗']]) {
      const span = document.createElement('span');
      span.className = className;
      span.textContent = content;
      if (className === 'arrow') span.setAttribute('aria-hidden','true');
      link.append(span);
    }
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(i,{scroll:true});
    });
    item.append(link);
    index.append(item);
  });
  updateCurrentLink();
}

function step(delta) { select((selected + delta + exhibits.length) % exhibits.length); }
byId('previous').addEventListener('click', () => step(-1));
byId('next').addEventListener('click', () => step(1));
byId('reset').addEventListener('click', () => {
  params = exhibits[selected].parameters.map(([,value]) => value);
  elapsed = 0;
  syncControls();
  invalidate();
});
quality.addEventListener('change', () => {
  adaptive = 1;
  resetTiming();
  resize();
});

function setPaused(value) {
  paused = value;
  pauseButton.setAttribute('aria-pressed',String(paused));
  pauseButton.setAttribute('aria-label',paused ? '播放动画' : '暂停动画');
  pauseButton.title = pauseButton.getAttribute('aria-label');
  resetTiming();
  updateBackend();
  invalidate();
}
pauseButton.addEventListener('click', () => setPaused(!paused));
reduceMotion.addEventListener('change',event => setPaused(event.matches));
setPaused(paused);

function fullscreenState() {
  const open = document.fullscreenElement === stage || stage.classList.contains('fullscreen-fallback');
  fullscreenButton.setAttribute('aria-pressed',String(open));
  fullscreenButton.setAttribute('aria-label',open ? '退出全屏' : '进入全屏');
  fullscreenButton.title = fullscreenButton.getAttribute('aria-label');
  resize();
}

async function toggleFullscreen() {
  if (document.fullscreenElement === stage) {
    await document.exitFullscreen();
  } else if (stage.classList.contains('fullscreen-fallback')) {
    stage.classList.remove('fullscreen-fallback');
    document.body.classList.remove('fullscreen-open');
  } else {
    try {
      if (!stage.requestFullscreen) throw new Error('Fullscreen API unavailable');
      await stage.requestFullscreen();
    } catch {
      stage.classList.add('fullscreen-fallback');
      document.body.classList.add('fullscreen-open');
    }
  }
  fullscreenState();
}
fullscreenButton.addEventListener('click',toggleFullscreen);
document.addEventListener('fullscreenchange',fullscreenState);
function setPanel(open) {
  panel.hidden = !open;
  panelToggle.setAttribute('aria-expanded',String(open));
  panelToggle.querySelector('span').textContent = open ? '收起参数' : '调节参数';
  if (!open && panel.contains(document.activeElement)) panelToggle.focus();
}
panelToggle.addEventListener('click', () => setPanel(panel.hidden));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden) {
    setPanel(false);
    return;
  }
  if (event.key === 'Escape' && stage.classList.contains('fullscreen-fallback')) toggleFullscreen();
  if (!byId('exhibition').contains(document.activeElement) || event.target.matches('input,select')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    step(event.key === 'ArrowLeft' ? -1 : 1);
    event.preventDefault();
  }
});

function fromHash() {
  const match = location.hash.match(/^#exhibit=([a-z-]+)$/);
  return match ? exhibits.findIndex(exhibit => exhibit.id === match[1]) : -1;
}
window.addEventListener('hashchange', () => {
  const which = fromHash();
  if (which >= 0) select(which,{historyEntry:false,scroll:true});
  else if (!location.hash) select(0,{historyEntry:false});
});
select(Math.max(0,fromHash()),{historyEntry:false});
for (const name of categories) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.setAttribute('aria-pressed',String(name === filter));
  button.addEventListener('click', () => {
    filter = name;
    for (const item of filters.children) item.setAttribute('aria-pressed',String(item === button));
    buildIndex();
  });
  filters.append(button);
}
buildIndex();
