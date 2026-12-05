import { spawn, execFile } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { readFile, stat, writeFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const root = path.dirname(fileURLToPath(import.meta.url));
const checkOnly = process.argv.includes('--check');
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const config = JSON.parse(await readFile(path.join(root, 'theme.config.json'), 'utf8'));
const themeCss = await readFile(path.join(root, 'theme.css'), 'utf8');
const executablePath = config.executablePath;

if (!executablePath) throw new Error('theme.config.json 缺少 executablePath。');
const exeStat = await stat(executablePath).catch(() => null);
if (!exeStat?.isFile()) throw new Error(`找不到 Devin 客户端：${executablePath}`);

const imageMimeTypes = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
};

async function loadImage(configured, defaultNames, label) {
  const candidates = configured
    ? [path.isAbsolute(configured) ? configured : path.resolve(root, configured)]
    : defaultNames.map((name) => path.join(root, name));

  for (const candidate of candidates) {
    const info = await stat(candidate).catch(() => null);
    if (!info?.isFile()) {
      if (configured) throw new Error(`${label}不存在：${candidate}`);
      continue;
    }
    if (info.size > 25 * 1024 * 1024) throw new Error(`${label}超过 25 MB，请压缩后再使用。`);
    const mime = imageMimeTypes[path.extname(candidate).toLowerCase()];
    if (!mime) throw new Error(`${label}仅支持 PNG、JPG、JPEG、WebP、AVIF 或 SVG。`);
    const bytes = await readFile(candidate);
    return { path: candidate, dataUri: `data:${mime};base64,${bytes.toString('base64')}` };
  }
  return null;
}

const background = await loadImage(
  config.backgroundImage?.trim(),
  ['background.png', 'background.jpg', 'background.jpeg', 'background.webp', 'background.avif', 'background.svg'],
  '全局背景图',
);
const chatBackground = await loadImage(
  config.chatBackgroundImage?.trim(),
  ['chat-background.png', 'chat-background.jpg', 'chat-background.jpeg', 'chat-background.webp', 'chat-background.avif', 'chat-background.svg'],
  '聊天背景图',
) || background;
const numberInRange = (value, fallback, min, max) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};
const opacity = numberInRange(config.backgroundOpacity, 0.3, 0, 1);
const overlay = numberInRange(config.darkOverlay, 0.6, 0, 0.95);
const position = String(config.backgroundPosition || 'right center');
if (!/^[\w\s%.-]+$/.test(position)) throw new Error('backgroundPosition 含有无效字符。');

const generatedVariables = `:root {
  --sakura-bg-image: ${background ? `url("${background.dataUri}")` : 'none'};
  --sakura-chat-bg-image: ${chatBackground ? `url("${chatBackground.dataUri}")` : 'none'};
  --sakura-bg-opacity: ${opacity};
  --sakura-bg-position: ${position};
  --sakura-overlay: ${overlay};
}\n`;
const finalCss = generatedVariables + themeCss;

console.log('[樱夜少女] Devin 路径检查通过。');
console.log(background ? `[樱夜少女] 已载入全局背景图：${background.path}` : '[樱夜少女] 尚未放入全局背景图，当前使用深色渐变。');
console.log(chatBackground ? `[樱夜少女] 已载入聊天背景图：${chatBackground.path}` : '[樱夜少女] 尚未放入聊天背景图，聊天区回退到全局背景。');

if (checkOnly) {
  console.log(`[樱夜少女] 自检完成，主题 CSS ${finalCss.length} 字符；未启动或修改 Devin。`);
  process.exit(0);
}

async function isDevinRunning() {
  const quotedPath = executablePath.replaceAll("'", "''");
  const script = `
    Get-CimInstance Win32_Process |
      Where-Object {
        $_.ExecutablePath -ieq '${quotedPath}' -and
        $_.CommandLine -notmatch "--type=" -and
        $_.CommandLine -notmatch "--require="
      } |
      Select-Object -First 1 -ExpandProperty ProcessId
  `;
  const { stdout } = await execFileAsync('powershell.exe', [
    '-NoProfile',
    '-Command',
    script,
  ], {
    windowsHide: true,
    encoding: 'utf8',
  });
  return Boolean(stdout.trim());
}

if (await isDevinRunning()) {
  console.error('\n[樱夜少女] 检测到 Devin 正在运行。普通启动方式没有开放本地样式接口，不能直接注入。');
  console.error('请先保存工作并正常退出所有 Devin 窗口，再双击“启动樱夜主题.cmd”。');
  console.error('本加载器不会强制结束进程，避免丢失未保存内容。');
  process.exit(2);
}

async function getFreePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  await new Promise((resolve) => server.close(resolve));
  if (!port) throw new Error('无法分配本地调试端口。');
  return port;
}

const argvMarker = '// Sakura theme session: restored when the loader exits.';
const argvPath = path.join(process.env.USERPROFILE || '', '.devin', 'argv.json');
const argvBackupPath = `${argvPath}.sakura-backup`;
let argvRestore = null;

function setRemoteDebuggingPort(source, port) {
  const activeSetting = /^[ \t]*"remote-debugging-port"\s*:\s*"?\d+"?\s*,?[ \t]*$/m;
  if (activeSetting.test(source)) {
    return source.replace(activeSetting, (line) => {
      const comma = line.trimEnd().endsWith(',') ? ',' : '';
      return `\t"remote-debugging-port": "${port}"${comma}`;
    });
  }

  const closingBrace = source.lastIndexOf('}');
  if (closingBrace < 0) throw new Error('Devin argv.json 缺少结束花括号。');
  const before = source.slice(0, closingBrace).trimEnd();
  const comma = before.endsWith('{') || before.endsWith(',') ? '' : ',';
  return `${before}${comma}\n\n\t${argvMarker}\n` +
    `\t"remote-debugging-port": "${port}"\n${source.slice(closingBrace)}`;
}

async function configureDebugPort(port) {
  const current = await readFile(argvPath, 'utf8');
  const backup = await readFile(argvBackupPath, 'utf8').catch(() => null);
  let original = current;

  if (current.includes(argvMarker)) {
    if (!backup) {
      throw new Error('检测到上次异常退出，但 argv.json 备份缺失；已停止，避免覆盖原配置。');
    }
    original = backup;
  } else {
    await writeFile(argvBackupPath, current, 'utf8');
  }

  argvRestore = { path: argvPath, contents: original };
  await writeFile(argvPath, setRemoteDebuggingPort(current, port), 'utf8');
}

function restoreArgv() {
  if (!argvRestore) return;
  const restore = argvRestore;
  argvRestore = null;
  try {
    writeFileSync(restore.path, restore.contents, 'utf8');
  } catch {
    // 配置恢复失败时保留备份文件，下次启动会用它修复。
  }
}

const port = await getFreePort();
await configureDebugPort(port);
let childExited = false;
let spawnError = null;
const childEnvironment = { ...process.env };
delete childEnvironment.ELECTRON_RUN_AS_NODE;
const child = spawn(executablePath, [
  '--remote-debugging-address=127.0.0.1',
  `--remote-debugging-port=${port}`,
], {
  env: childEnvironment,
  stdio: 'ignore',
  windowsHide: false,
});
child.on('error', (error) => { spawnError = error; });
child.on('exit', () => { childExited = true; });

const runtimePath = path.join(root, 'runtime.json');
writeFileSync(runtimePath, JSON.stringify({
  loaderPid: process.pid,
  devinPid: child.pid,
  port,
}), 'utf8');
process.on('exit', () => {
  try { rmSync(runtimePath); } catch {}
  restoreArgv();
  if (!childExited) {
    try { child.kill(); } catch {}
  }
});

async function fetchJson(route) {
  const response = await fetch(`http://127.0.0.1:${port}${route}`);
  if (!response.ok) throw new Error(`本地接口返回 ${response.status}`);
  return response.json();
}

async function waitForDevTools() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (spawnError) throw spawnError;
    if (childExited) throw new Error('Devin 在样式接口就绪前退出了。');
    try {
      return await fetchJson('/json/version');
    } catch {
      await delay(250);
    }
  }
  throw new Error('等待 Devin 样式接口超时（20 秒）。请确认没有安全软件拦截本地回环连接。');
}

class CdpClient {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.onAttached = null;
    this.ws.addEventListener('message', (event) => this.handleMessage(event.data));
    this.ws.addEventListener('close', () => this.rejectPending(new Error('本地样式连接已关闭。')));
  }

  open() {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('连接 Devin 样式接口超时。')), 8000);
      this.ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      this.ws.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new Error('无法连接 Devin 本地样式接口。'));
      }, { once: true });
    });
  }

  send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++this.nextId;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method} 执行超时。`));
      }, 8000);
      this.pending.set(id, { resolve, reject, timer });
      const message = { id, method, params };
      if (sessionId) message.sessionId = sessionId;
      this.ws.send(JSON.stringify(message));
    });
  }

  handleMessage(raw) {
    const message = JSON.parse(raw);
    if (message.id) {
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      clearTimeout(pending.timer);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result || {});
      return;
    }
    if (message.method === 'Target.attachedToTarget' && this.onAttached) {
      const { sessionId, targetInfo } = message.params;
      Promise.resolve(this.onAttached(sessionId, targetInfo)).catch((error) => {
        console.error(`[樱夜少女] 某个界面注入失败：${error.message}`);
      });
    }
  }

  rejectPending(error) {
    for (const { reject, timer } of this.pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    this.pending.clear();
  }

  close() {
    this.ws.close();
  }
}

function createBootstrap(css) {
  return `(() => {
    try { window.__sakuraDevinThemeRestore?.(); } catch {}
    const CSS = ${JSON.stringify(css)};
    const STYLE_ID = 'sakura-devin-theme';
    const roots = new Set();
    let observer = null;

    const applyRoot = (root) => {
      if (!root) return;
      const host = root.head || root.documentElement || root;
      if (!host) return;
      roots.add(root);
      let style = root.querySelector?.('#' + STYLE_ID);
      if (!style) {
        style = document.createElement('style');
        style.id = STYLE_ID;
        host.appendChild(style);
      }
      if (style.textContent !== CSS) style.textContent = CSS;
    };

    const scan = (node) => {
      if (!node) return;
      if (node.shadowRoot) applyRoot(node.shadowRoot);
      const elements = node.querySelectorAll?.('*');
      if (!elements) return;
      for (const element of elements) {
        if (element.shadowRoot) {
          applyRoot(element.shadowRoot);
          scan(element.shadowRoot);
        }
      }
    };

    const restore = () => {
      observer?.disconnect();
      for (const root of roots) root.querySelector?.('#' + STYLE_ID)?.remove();
      roots.clear();
      if (window.__sakuraDevinThemeRestore === restore) delete window.__sakuraDevinThemeRestore;
    };

    const start = () => {
      if (!document.documentElement) return;
      applyRoot(document);
      scan(document);
      observer = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node.nodeType === 1) scan(node);
          }
        }
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
      window.__sakuraDevinThemeRestore = restore;
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  })();`;
}

const bootstrap = createBootstrap(finalCss);
let version;
try {
  version = await waitForDevTools();
} catch (error) {
  if (!childExited) child.kill();
  throw error;
}

restoreArgv();
console.log('[樱夜少女] 临时调试端口配置已从 argv.json 恢复。');

const cdp = new CdpClient(version.webSocketDebuggerUrl);
await cdp.open();
const initialized = new Set();
const initializing = new Set();
let announced = false;

async function initializeSession(sessionId, targetInfo) {
  if (!['page', 'iframe'].includes(targetInfo.type)) return;
  if (targetInfo.url?.startsWith('devtools://')) return;
  if (initialized.has(sessionId) || initializing.has(sessionId)) return;
  initializing.add(sessionId);
  try {
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: bootstrap }, sessionId);
    await cdp.send('Runtime.evaluate', { expression: bootstrap, awaitPromise: false }, sessionId);
    initialized.add(sessionId);
    if (!announced) {
      announced = true;
      console.log('[樱夜少女] 主题已注入。请保持这个黑色启动窗口开启；关闭 Devin 后启动器会一起退出。');
    }
  } finally {
    initializing.delete(sessionId);
  }
}

cdp.onAttached = initializeSession;
await cdp.send('Target.setDiscoverTargets', { discover: true });
await cdp.send('Target.setAutoAttach', {
  autoAttach: true,
  waitForDebuggerOnStart: false,
  flatten: true,
});

const { targetInfos } = await cdp.send('Target.getTargets');
for (const targetInfo of targetInfos) {
  if (!['page', 'iframe'].includes(targetInfo.type) || targetInfo.url?.startsWith('devtools://')) continue;
  try {
    const { sessionId } = await cdp.send('Target.attachToTarget', {
      targetId: targetInfo.targetId,
      flatten: true,
    });
    await initializeSession(sessionId, targetInfo);
  } catch (error) {
    console.error(`[樱夜少女] 已有界面连接提示：${error.message}`);
  }
}

let stopping = false;
async function shutdown(exitCode) {
  if (stopping) return;
  stopping = true;
  await Promise.allSettled([...initialized].map((sessionId) => cdp.send('Runtime.evaluate', {
    expression: 'window.__sakuraDevinThemeRestore?.()',
  }, sessionId)));
  cdp.close();
  if (!childExited) child.kill();
  process.exit(exitCode);
}

child.on('exit', () => {
  childExited = true;
  cdp.close();
  process.exit(0);
});
process.on('SIGINT', () => { void shutdown(0); });
process.on('SIGTERM', () => { void shutdown(0); });