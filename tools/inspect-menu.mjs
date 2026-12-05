import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const runtime = JSON.parse(await readFile(path.join(root, 'runtime.json'), 'utf8'));

async function inspectMenu() {
  const list = await fetch(`http://127.0.0.1:${runtime.port}/json/list`).then((response) => response.json());
  const target = list.find((item) => item.type === 'page');
  if (!target) throw new Error('没有找到 Devin 主页面。');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('连接 Devin 菜单接口超时。')), 5000);
    ws.addEventListener('open', () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
    ws.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('连接 Devin 菜单接口失败。'));
    }, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const item = pending.get(message.id);
    if (!item) return;
    pending.delete(message.id);
    clearTimeout(item.timer);
    if (message.error) item.reject(new Error(`${item.method} 失败：${message.error.message}`));
    else item.resolve(message.result || {});
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`${method} 超时。`));
    }, 6000);
    pending.set(id, { resolve, reject, timer, method });
    ws.send(JSON.stringify({ id, method, params }));
  });

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true });
    return result.result?.value;
  };

  const item = await evaluate(`JSON.stringify((() => {
    const candidates = [...document.querySelectorAll('[role="menubar"] [role="menuitem"], .menubar-menu-button')]
      .filter((node) => node.getBoundingClientRect().width > 0);
    const findItem = (label) => candidates.find((node) => node.textContent.trim().toLowerCase() === label.toLowerCase());
    const file = findItem('file') || candidates[0];
    if (!file) return null;
    const rect = file.getBoundingClientRect();
    return {
      label: file.textContent.trim(),
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
      count: candidates.length,
    };
  })())`);

  if (!item) throw new Error('顶部菜单栏没有找到可点击项目。');

  const clickFile = async () => evaluate(`(() => {
    const candidates = [...document.querySelectorAll('[role="menubar"] [role="menuitem"], .menubar-menu-button')]
      .filter((node) => node.getBoundingClientRect().width > 0);
    const file = candidates.find((node) => node.textContent.trim().toLowerCase() === 'file') || candidates[0];
    if (!file) return false;
    const rect = file.getBoundingClientRect();
    const options = { bubbles: true, cancelable: true, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
    file.dispatchEvent(new MouseEvent('mousedown', options));
    file.dispatchEvent(new MouseEvent('mouseup', options));
    file.click();
    return true;
  })()`);

  if (!(await clickFile())) throw new Error('页面内没有找到 File 菜单按钮。');
  await new Promise((resolve) => setTimeout(resolve, 600));

  const state = await evaluate(`JSON.stringify((() => {
    const rectangles = [...document.querySelectorAll('.context-view, .monaco-menu, .monaco-menu-container, [role="menu"]')]
      .map((node) => {
        const style = getComputedStyle(node);
        const rect = node.getBoundingClientRect();
        return {
          className: typeof node.className === 'string' ? node.className.slice(0, 120) : '',
          role: node.getAttribute('role'),
          display: style.display,
          visibility: style.visibility,
          pointerEvents: style.pointerEvents,
          backgroundColor: style.backgroundColor,
          zIndex: style.zIndex,
          position: style.position,
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      });
    const fullscreenBlockers = rectangles.filter((item) => item.width >= innerWidth - 2 && item.height >= innerHeight - 2);
    const visibleMenus = rectangles.filter((item) => item.display !== 'none' && item.visibility !== 'hidden' && item.width > 8 && item.height > 8);
    return {
      clicked: ${JSON.stringify(item)},
      menuOpened: visibleMenus.length > 0,
      visibleMenus,
      fullscreenBlockers,
    };
  })())`);

  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  ws.close();
  return JSON.parse(state);
}

console.log(JSON.stringify(await inspectMenu()));