import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFile(path.join(root, file), 'utf8');
const [moduleSource, css, zhCnRaw, manifestRaw] = await Promise.all([
    read('index.js'),
    read('style.css'),
    read('i18n/zh-cn.json'),
    read('manifest.json'),
]);
const manifest = JSON.parse(manifestRaw);
const version = manifest.version;
const appVersion = moduleSource.match(/const APP_VERSION = '([^']+)'/)?.[1];
if (!appVersion || version !== appVersion) {
    throw new Error(`manifest version ${version} does not match APP_VERSION ${appVersion}`);
}
JSON.parse(zhCnRaw);

// Tavern Helper places a script's content inside <script type="module"> in
// srcdoc HTML. Escape an accidental closing-tag sequence in the embedded strings.
const literal = value => JSON.stringify(value).replace(/<\/script/gi, '<\\/script');

const loader = [
    '/**',
    ` * SillyCode v${version} — Tavern Helper global script loader.`,
    ' * Generated from index.js, style.css and i18n/zh-cn.json by',
    ' * tools/build-tavern-helper.mjs. Edit those source files, then rebuild.',
    ' */',
    '(() => {',
    "    'use strict';",
    `    const VERSION = ${literal(version)};`,
    `    const CSS = ${literal(css)};`,
    `    const MODULE_SOURCE = ${literal(moduleSource)};`,
    `    const ZH_CN_DATA = ${literal(zhCnRaw)};`,
    '',
    "    const hostWindow = window.parent;",
    '    const hostDocument = hostWindow.document;',
    '',
    '    const previous = hostWindow.__sillycodeTH;',
    '    if (previous && typeof previous.dispose === \'function\') {',
    '        try { previous.dispose(); } catch (error) { console.warn(\'[SillyCode] Previous script cleanup failed.\', error); }',
    '    }',
    '',
    "    if (hostDocument.getElementById('sillycode-titlebar')) {",
    "        console.warn('[SillyCode] The SillyCode extension is already active. Disable it before enabling this global script.');",
    '        return;',
    '    }',
    '',
    '    try {',
    '        const ctx = hostWindow.SillyTavern?.getContext?.();',
    '        const locale = ctx?.getCurrentLocale?.();',
    "        if (locale === 'zh-cn' && typeof ctx.addLocaleData === 'function') {",
    '            ctx.addLocaleData(locale, JSON.parse(ZH_CN_DATA));',
    '        }',
    '    } catch (error) {',
    "        console.warn('[SillyCode] Could not load translations.', error);",
    '    }',
    '',
    "    hostDocument.getElementById('sillycode-th-style')?.remove();",
    "    hostDocument.getElementById('sillycode-th-runner')?.remove();",
    '    const style = hostDocument.createElement(\'style\');',
    "    style.id = 'sillycode-th-style';",
    '    style.textContent = CSS;',
    '    hostDocument.head.append(style);',
    '',
    '    let moduleUrl = \'\';',
    '    let runnerUrl = \'\';',
    '    let runner = null;',
    '    let disposed = false;',
    '    const state = { version: VERSION, module: null, dispose: null };',
    '    const dispose = () => {',
    '        if (disposed) return;',
    '        disposed = true;',
    "        window.removeEventListener('pagehide', dispose);",
    '        try { state.module?.onDisable?.(); } catch (error) { console.warn(\'[SillyCode] Could not clean up SillyCode.\', error); }',
    '        try { runner?.remove(); } catch { /* already gone */ }',
    '        try { style.remove(); } catch { /* already gone */ }',
    '        if (moduleUrl) { try { hostWindow.URL.revokeObjectURL(moduleUrl); } catch { /* ignore */ } }',
    '        if (runnerUrl) { try { hostWindow.URL.revokeObjectURL(runnerUrl); } catch { /* ignore */ } }',
    '        if (hostWindow.__sillycodeTH === state) delete hostWindow.__sillycodeTH;',
    '    };',
    '    state.dispose = dispose;',
    '    hostWindow.__sillycodeTH = state;',
    "    window.addEventListener('pagehide', dispose, { once: true });",
    '',
    '    try {',
    "        moduleUrl = hostWindow.URL.createObjectURL(new hostWindow.Blob([MODULE_SOURCE], { type: 'text/javascript;charset=utf-8' }));",
    '        const runnerSource = [',
    "            '(async () => {',",
    "            '    try {',",
    "            '        const mod = await import(' + JSON.stringify(moduleUrl) + ');',",
    "            '        if (!window.__sillycodeTH) return;',",
    "            '        window.__sillycodeTH.module = mod;',",
    "            '        mod.onActivate();',",
    "            '    } catch (error) {',",
    "            '        console.error(\"SillyCode global script could not start.\", error);',",
    "            '        window.__sillycodeTH?.dispose?.();',",
    "            '    }',",
    "            '})();',",
    "        ].join('\\n');",
    "        runnerUrl = hostWindow.URL.createObjectURL(new hostWindow.Blob([runnerSource], { type: 'text/javascript;charset=utf-8' }));",
    "        runner = hostDocument.createElement('script');",
    "        runner.id = 'sillycode-th-runner';",
    "        runner.type = 'module';",
    '        runner.src = runnerUrl;',
    "        runner.addEventListener('error', () => dispose(), { once: true });",
    '        hostDocument.head.append(runner);',
    '    } catch (error) {',
    "        console.error('SillyCode global script could not start.', error);",
    '        dispose();',
    '    }',
    '})();',
    '',
].join('\n');

const scriptTree = {
    type: 'script',
    enabled: false,
    name: 'SillyCode',
    id: 'sillycode-global-script',
    content: loader,
    info: `SillyCode v${version} — VS Code 风格的 SillyTavern 全站外壳（全局脚本版）。启用前请先在扩展列表中停用 SillyCode 扩展，避免重复加载。`,
    button: { enabled: false, buttons: [] },
    data: {},
    export_with: { data: false, button: false },
};

const outDir = path.join(root, 'tavern-helper');
await fs.mkdir(outDir, { recursive: true });
const pretty = path.join(outDir, 'SillyCode.global.js');
const jsonFile = path.join(outDir, 'SillyCode.global.json');
const jsonText = JSON.stringify(scriptTree, null, 2) + '\n';
await fs.writeFile(pretty, loader, 'utf8');
await fs.writeFile(jsonFile, jsonText, 'utf8');
console.log(`SillyCode v${version}: wrote ${path.relative(root, pretty)} (${Buffer.byteLength(loader)} bytes) and ${path.relative(root, jsonFile)} (${Buffer.byteLength(jsonText)} bytes)`);
