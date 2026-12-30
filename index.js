/**
 * SillyCode v0.9.11.
 * Mobile-first editor shell for SillyTavern 1.20.x.
 *
 * The theme never rewrites message data. It reads the public context API,
 * listens to public events and decorates the native DOM. The native composer,
 * message buttons, editing, swipes, media and attachments stay in charge.
 */

const THEME_CLASS = 'sillycode-theme';
const COLOR_STORAGE_KEY = 'sillycode.colorTheme';
const FONT_SIZE_STORAGE_KEY = 'sillycode.fontSize';
const COLOR_THEMES = ['light', 'dark'];
const DEFAULT_COLOR_THEME = 'light';
const FONT_SIZE_MIN = 12;
const FONT_SIZE_MAX = 24;
const FONT_SIZE_DEFAULT_MOBILE = 14;
const FONT_SIZE_DEFAULT_DESKTOP = 15;
const VERSION_BRAND = 'SillyCode';
const HOME_BRAND = 'sillyCode';
const APP_VERSION = '0.9.11';
const LOGO_PATH = 'M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z';

const NATIVE_DRAWERS = {
    presets: { selector: '#ai-config-button', icon: 'fa-sliders', label: 'AI Configuration' },
    api: { selector: '#sys-settings-button', icon: 'fa-plug', label: 'API Connections' },
    formatting: { selector: '#advanced-formatting-button', icon: 'fa-font', label: 'AI Response Formatting' },
    world: { selector: '#WI-SP-button', icon: 'fa-book-atlas', label: 'World Info' },
    characters: { selector: '#rightNavHolder', icon: 'fa-address-card', label: 'Character Management' },
    settings: { selector: '#user-settings-button', icon: 'fa-user-cog', label: 'User Settings' },
    backgrounds: { selector: '#backgrounds-button', icon: 'fa-image', label: 'Backgrounds' },
    extensions: { selector: '#extensions-settings-button', icon: 'fa-cubes', label: 'Extensions' },
    persona: { selector: '#persona-management-button', icon: 'fa-face-smile', label: 'Persona Management' },
};

const MENU_LABELS = {
    file: 'File',
    edit: 'Edit',
    selection: 'Selection',
    view: 'View',
    go: 'Go',
    run: 'Run',
    terminal: 'Terminal',
    help: 'Help',
};

/** @type {null | ReturnType<typeof createUi>} */
let ui = null;

function getCtx() {
    const api = globalThis.SillyTavern;
    if (!api || typeof api.getContext !== 'function') {
        throw new Error('SillyTavern context is not available.');
    }
    return api.getContext();
}

function tr(ctx, text) {
    return typeof ctx.translate === 'function' ? ctx.translate(text) : text;
}

function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
}

function setAttr(node, name, value) {
    if (node && node.getAttribute(name) !== value) node.setAttribute(name, value);
}

function setHidden(node, hidden) {
    if (node && node.hidden !== hidden) node.hidden = hidden;
}

function createIcon(icon, extraClass = '') {
    const i = document.createElement('i');
    i.className = `fa-solid ${icon}${extraClass ? ` ${extraClass}` : ''}`;
    i.setAttribute('aria-hidden', 'true');
    return i;
}

function createLogo() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.classList.add('sillycode-logo');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', LOGO_PATH);
    svg.append(path);
    return svg;
}

function getCharacterName(ctx) {
    try {
        if (ctx.groupId) {
            const group = ctx.groups?.find(group => String(group.id) === String(ctx.groupId));
            if (group?.name) return group.name;
        }
        const character = ctx.characterId !== undefined ? ctx.characters?.[ctx.characterId] : null;
        if (character?.name) return character.name;
        return typeof ctx.name2 === 'string' ? ctx.name2 : '';
    } catch {
        return '';
    }
}

function getPresetName(ctx) {
    try {
        const manager = ctx.getPresetManager?.();
        const name = manager?.getSelectedPresetName?.();
        return typeof name === 'string' ? name.trim() : '';
    } catch {
        return '';
    }
}

function getPresetNames(ctx) {
    try {
        const names = ctx.getPresetManager?.()?.getPresetList?.()?.preset_names;
        if (Array.isArray(names)) return names.map(String);
        if (names && typeof names === 'object') return Object.keys(names);
    } catch {
        // Explorer falls back to the current preset only.
    }
    return [];
}

function getCurrentLoreName(ctx) {
    try {
        const names = ctx.getWorldInfoNames?.() ?? [];
        const validName = value => {
            const name = typeof value === 'string' ? value.trim() : '';
            return name && (!names.length || names.includes(name)) ? name : '';
        };
        const chatBound = validName(ctx.chatMetadata?.world_info);
        if (chatBound) return chatBound;
        // A character's primary lorebook lives on the character card, not in
        // chat metadata or the global World Info selector.
        const characterId = ctx.characterId;
        const character = characterId !== null && characterId !== undefined && characterId !== ''
            ? ctx.characters?.[Number(characterId)]
            : null;
        const characterBound = validName(character?.data?.extensions?.world);
        if (characterBound) return characterBound;
        const selected = validName(document.querySelector('#world_info option:checked')?.textContent);
        if (selected) return selected;
        const edited = validName(document.querySelector('#world_editor_select option:checked')?.textContent);
        if (edited) return edited;
        if (names.length) return names[0];
    } catch {
        // No lore selected.
    }
    return '';
}

function getChatLength(ctx) {
    return Array.isArray(ctx.chat) ? ctx.chat.length : 0;
}

function getWelcomePanel() {
    return document.querySelector('#chat > .welcomePanel');
}

/*
 * A selected character with an empty chat is still a chat page, not the
 * welcome screen. Only having no chat, character or group means home.
 */
function isWelcomeState(ctx = getCtx()) {
    try {
        if (ctx.getCurrentChatId?.() || ctx.groupId || (ctx.characterId !== undefined && ctx.characterId !== null)) return false;
        const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
        const hasNonWelcomeMessage = chat.some(message => {
            if (!message) return false;
            const type = message.extra?.type ?? message.type;
            return type !== 'assistant_message' && type !== 'welcome_prompt';
        });
        if (hasNonWelcomeMessage) return false;
        // Refresh replaces the native panel briefly; a real message marks a temporary chat.
        if (document.querySelector('#chat > .mes:not([type="assistant_message"]):not([type="welcome_prompt"])')) return false;
        return true;
    } catch {
        return false;
    }
}

function isMobileLayout() {
    return window.matchMedia('(max-width: 768px)').matches;
}

function loadStoredColorTheme() {
    try {
        const stored = localStorage.getItem(COLOR_STORAGE_KEY);
        if (COLOR_THEMES.includes(stored)) return stored;
    } catch {
        // localStorage can be unavailable in privacy modes.
    }
    return DEFAULT_COLOR_THEME;
}

function normalizeBodyFontSize(value) {
    if (value === null || value === undefined || value === '') return null;
    const size = Number(value);
    if (!Number.isFinite(size)) return null;
    return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(size)));
}

function loadStoredBodyFontSize() {
    try {
        const stored = localStorage.getItem(FONT_SIZE_STORAGE_KEY);
        return stored === null ? null : normalizeBodyFontSize(stored);
    } catch {
        // localStorage can be unavailable in privacy modes.
        return null;
    }
}

function defaultBodyFontSize() {
    return isMobileLayout() ? FONT_SIZE_DEFAULT_MOBILE : FONT_SIZE_DEFAULT_DESKTOP;
}

function effectiveBodyFontSize() {
    return ui?.bodyFontSize ?? defaultBodyFontSize();
}

function findLatestAssistant() {
    const chat = document.querySelector('#chat');
    if (!chat) return null;
    for (let node = chat.lastElementChild; node; node = node.previousElementSibling) {
        if (!(node instanceof HTMLElement) || !node.classList.contains('mes')) continue;
        if (node.getAttribute('is_user') === 'true') continue;
        if (node.getAttribute('is_system') === 'true') continue;
        if (node.classList.contains('smallSysMes')) continue;
        if (node.getAttribute('type') === 'assistant_message') continue;
        if (node.querySelector('.welcomePanel')) continue;
        return node;
    }
    return null;
}

function getTextarea() {
    return document.querySelector('#send_textarea');
}

function isDraftDirty() {
    if (ui?.welcome) return false;
    const textarea = getTextarea();
    return !!ui?.generating || (textarea ? textarea.value.trim().length > 0 : false);
}

function getProblemItems(ctx) {
    const items = [];
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    for (let index = 0; index < chat.length; index++) {
        const message = chat[index];
        if (!message || message.is_user || message.is_system) continue;
        if (typeof message.mes === 'string' && !message.mes.trim()) {
            items.push(ctx.t`Empty reply at floor ${index + 1}`);
        }
    }
    if (ui && ui.tokens === null) items.push(tr(ctx, 'Token count unavailable'));
    return items;
}

function createUi() {
    return {
        els: {},
        eventListeners: [],
        domListeners: [],
        rafId: 0,
        tokenTimer: 0,
        watchTimer: 0,
        tokenSeq: 0,
        tokens: undefined,
        latest: null,
        lastChatId: undefined,
        chatScrollTarget: null,
        generating: false,
        justStopped: false,
        genStartFloor: 0,
        genStartLastText: '',
        term: { kind: 'idle' },
        colorTheme: DEFAULT_COLOR_THEME,
        panelMode: 'terminal',
        outputLog: [],
        lastTermMessage: '',
        explorer: {
            charName: '',
            chatId: '',
            worlds: [],
            presets: [],
            chats: [],
            chatsKey: '',
            extensions: [],
            extensionsLoaded: false,
            collapsed: new Set(),
            seq: 0,
        },
        explorerTimer: 0,
        explorerForceChats: false,
        explorerRaf: 0,
        minimapRaf: 0,
        minimapViewportRaf: 0,
        minimapKey: '',
        quickPickOpen: false,
        quickPickIndex: 0,
        qpItems: [],
        bodyFontSize: null,
        fontSizeOpen: false,
        activeMenu: null,
        moreMenuOpen: false,
        moreMenuAnchor: null,
        pointerDownOpenDrawers: null,
        pointerSnapshotTimer: 0,
        statusViewOpen: false,
        terminalCollapsed: false,
        resizeRaf: 0,
        chordAt: 0,
        composerObserver: null,
        welcome: false,
        welcomePanel: null,
        welcomeObserver: null,
    };
}

/* ------------------------------------------------------------------ */
/* Theme (Color Theme)                                                */
/* ------------------------------------------------------------------ */

function applyColorTheme(theme, { persist = true } = {}) {
    if (!ui || !COLOR_THEMES.includes(theme)) return;
    const ctx = getCtx();
    const light = theme === 'light';
    ui.colorTheme = theme;
    document.body.setAttribute('data-sillycode-theme', theme);
    syncUserMainTextColor();

    if (persist) {
        try {
            localStorage.setItem(COLOR_STORAGE_KEY, theme);
        } catch {
            // The choice still applies for this page view.
        }
    }

    const label = light ? 'Light+' : 'Dark+';
    setText(ui.els.themeLabel, label);
    ui.els.themeIcon.className = `fa-solid ${light ? 'fa-sun' : 'fa-moon'} sillycode-theme-icon`;
    ui.els.themeButton.title = `${tr(ctx, 'Color Theme')} · ${label} (Ctrl+K Ctrl+T)`;
    ui.els.themeButton.setAttribute('aria-label', `${tr(ctx, 'Color Theme')}: ${label}`);

    for (const item of ui.qpItems) {
        const on = item.value === theme;
        item.el.classList.toggle('is-selected', on);
        item.el.setAttribute('aria-selected', String(on));
        setText(item.check, on ? '✓' : '');
    }

    if (ui.statusViewOpen) renderStatusView();
    scheduleMinimapRender(true);
}

function applyBodyFontSize(size, { persist = true } = {}) {
    if (!ui) return;
    const normalized = normalizeBodyFontSize(size);
    ui.bodyFontSize = normalized;
    if (normalized === null) {
        document.body.style.removeProperty('--sillycode-body-font-size');
    } else {
        document.body.style.setProperty('--sillycode-body-font-size', `${normalized}px`);
    }
    if (persist) {
        try {
            if (normalized === null) localStorage.removeItem(FONT_SIZE_STORAGE_KEY);
            else localStorage.setItem(FONT_SIZE_STORAGE_KEY, String(normalized));
        } catch {
            // The choice still applies for this page view.
        }
    }
    updateFontSizePicker();
}

/*
 * The chat body follows SillyTavern's "Main Text" color from User Settings
 * when that color is readable on SillyCode's current editor background.
 * SillyTavern's dark-theme default is too pale for Light+, so keep the
 * theme's own readable fallback in that case instead of making chat unreadable.
 */
function parseCssRgb(value) {
    const match = String(value).match(/rgba?\(([^)]+)\)/);
    if (!match) return null;
    const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    if (parts.length < 3 || parts.slice(0, 3).some(part => !Number.isFinite(part))) return null;
    const alpha = Number.isFinite(parts[3]) ? Math.max(0, Math.min(1, parts[3])) : 1;
    return { r: parts[0], g: parts[1], b: parts[2], a: alpha };
}

function colorLuminance(color) {
    const linear = channel => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
}

function syncUserMainTextColor() {
    if (!ui) return;
    const ctx = getCtx();
    const body = document.body;
    body.style.removeProperty('--sillycode-user-body-color');

    const raw = ctx.powerUserSettings?.main_text_color;
    if (typeof raw !== 'string' || !raw.trim()) return;

    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;';
    probe.style.color = raw.trim();
    if (!probe.style.color) return;
    body.append(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    const color = parseCssRgb(computed);
    if (!color) return;

    const dark = ui.colorTheme === 'dark';
    const background = dark ? { r: 30, g: 30, b: 30 } : { r: 251, g: 250, b: 247 };
    const blended = {
        r: color.r * color.a + background.r * (1 - color.a),
        g: color.g * color.a + background.g * (1 - color.a),
        b: color.b * color.a + background.b * (1 - color.a),
    };
    const first = colorLuminance(blended);
    const second = colorLuminance(background);
    const contrast = (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
    if (contrast < 3) return;

    body.style.setProperty('--sillycode-user-body-color', computed);
}

function updateQuickPickActive() {
    if (!ui) return;
    const visible = ui.qpItems.filter(item => !item.el.hidden);
    if (!visible.length) {
        ui.quickPickIndex = 0;
        return;
    }
    ui.quickPickIndex = Math.max(0, Math.min(ui.quickPickIndex, visible.length - 1));
    for (const item of ui.qpItems) item.el.classList.remove('is-active');
    const active = visible[ui.quickPickIndex];
    active.el.classList.add('is-active');
    active.el.scrollIntoView({ block: 'nearest' });
}

function filterQuickPick(query) {
    if (!ui) return;
    const ctx = getCtx();
    const needle = query.trim().toLowerCase();
    let visibleCount = 0;
    for (const item of ui.qpItems) {
        const haystack = `${item.value} ${item.label} ${item.search}`.toLowerCase();
        const show = !needle || haystack.includes(needle);
        item.el.hidden = !show;
        if (show) visibleCount++;
    }
    setHidden(ui.els.qpEmpty, visibleCount > 0);
    const current = ui.qpItems.findIndex(item => item.value === ui.colorTheme && !item.el.hidden);
    ui.quickPickIndex = current >= 0 ? ui.qpItems.filter(item => !item.el.hidden).indexOf(ui.qpItems[current]) : 0;
    updateQuickPickActive();
}

function openThemeQuickPick() {
    if (!ui) return;
    const ctx = getCtx();
    closeTopMenu();
    closeMoreMenu();
    if (ui.fontSizeOpen) closeFontSizePicker();
    setHidden(ui.els.quickPick, false);
    ui.quickPickOpen = true;
    document.body.classList.add('sillycode-quickpick-open');
    ui.els.qpSearch.value = '';
    ui.els.qpSearch.placeholder = tr(ctx, 'Search color themes…');
    filterQuickPick('');
    try {
        ui.els.qpSearch.focus({ preventScroll: true });
        ui.els.qpSearch.select?.();
    } catch {
        // Focus is best-effort.
    }
}

function closeThemeQuickPick() {
    if (!ui || !ui.quickPickOpen) return;
    const hadFocus = ui.els.quickPick.contains(document.activeElement);
    ui.quickPickOpen = false;
    setHidden(ui.els.quickPick, true);
    document.body.classList.remove('sillycode-quickpick-open');
    if (hadFocus) {
        try {
            ui.els.themeButton.focus({ preventScroll: true });
        } catch {
            // Focus is best-effort.
        }
    }
}

function updateFontSizePicker() {
    if (!ui) return;
    const size = effectiveBodyFontSize();
    const custom = ui.bodyFontSize !== null;
    const ctx = getCtx();
    if (ui.els.fontSizeRange) {
        ui.els.fontSizeRange.value = String(size);
        ui.els.fontSizeRange.setAttribute('aria-valuetext', `${size}px`);
    }
    setText(ui.els.fontSizeValue, String(size));
    setText(ui.els.fontSizeButtonValue, String(size));
    if (ui.els.fontSizeDec) ui.els.fontSizeDec.disabled = size <= FONT_SIZE_MIN;
    if (ui.els.fontSizeInc) ui.els.fontSizeInc.disabled = size >= FONT_SIZE_MAX;
    if (ui.els.fontSizeReset) {
        ui.els.fontSizeReset.disabled = !custom;
        ui.els.fontSizeReset.title = custom ? tr(ctx, 'Restore default text size') : '';
    }
    if (ui.els.fontSizeButton) {
        const label = tr(ctx, 'Text Size');
        ui.els.fontSizeButton.title = `${label} · ${size}px`;
        ui.els.fontSizeButton.setAttribute('aria-label', `${label}: ${size}px`);
    }
}

function openFontSizePicker() {
    if (!ui) return;
    closeTopMenu();
    closeMoreMenu();
    if (ui.quickPickOpen) closeThemeQuickPick();
    setHidden(ui.els.fontSize, false);
    ui.fontSizeOpen = true;
    document.body.classList.add('sillycode-fontsize-open');
    updateFontSizePicker();
    try {
        ui.els.fontSizeRange.focus({ preventScroll: true });
    } catch {
        // Focus is best-effort.
    }
}

function closeFontSizePicker() {
    if (!ui || !ui.fontSizeOpen) return;
    const hadFocus = ui.els.fontSize.contains(document.activeElement);
    ui.fontSizeOpen = false;
    setHidden(ui.els.fontSize, true);
    document.body.classList.remove('sillycode-fontsize-open');
    if (hadFocus) {
        try {
            ui.els.fontSizeButton.focus({ preventScroll: true });
        } catch {
            // Focus is best-effort.
        }
    }
}

function selectQuickPick(theme) {
    if (!ui) return;
    applyColorTheme(theme);
    closeThemeQuickPick();
}

function moveQuickPick(delta) {
    if (!ui || !ui.quickPickOpen) return;
    const visible = ui.qpItems.filter(item => !item.el.hidden);
    if (!visible.length) return;
    ui.quickPickIndex = (ui.quickPickIndex + delta + visible.length) % visible.length;
    updateQuickPickActive();
}

/* ------------------------------------------------------------------ */
/* DOM                                                                */
/* ------------------------------------------------------------------ */

function buildTitlebar(ctx, els) {
    const holder = document.querySelector('#top-settings-holder');
    const titlebar = createEl('header', 'sillycode-titlebar');
    titlebar.id = 'sillycode-titlebar';

    const left = createEl('div', 'sillycode-tb-left');
    els.logoButton = createEl('button', 'sillycode-logo-button');
    els.logoButton.type = 'button';
    els.logoButton.id = 'sillycode-logo-button';
    els.logoButton.append(createLogo());
    els.logoButton.title = tr(ctx, 'Toggle Explorer');
    els.logoButton.setAttribute('aria-label', tr(ctx, 'Toggle Explorer'));
    els.logoButton.setAttribute('aria-expanded', 'false');
    els.logoButton.addEventListener('click', () => toggleExplorer());
    left.append(els.logoButton);

    els.menus = createEl('nav', 'sillycode-menus');
    els.menus.setAttribute('aria-label', tr(ctx, 'Application menu'));
    els.menuButtons = {};
    for (const [key, labelKey] of Object.entries(MENU_LABELS)) {
        const button = createEl('button', 'sillycode-menubtn', tr(ctx, labelKey));
        button.type = 'button';
        button.dataset.menu = key;
        button.setAttribute('aria-haspopup', 'menu');
        button.setAttribute('aria-expanded', 'false');
        button.addEventListener('click', event => {
            event.stopPropagation();
            toggleTopMenu(key, button);
        });
        els.menus.append(button);
        els.menuButtons[key] = button;
    }
    left.append(els.menus);
    titlebar.append(left);

    const docTitle = createEl('div', 'sillycode-doc-title');
    els.titleFile = createEl('span', 'sillycode-title-file');
    els.titleDot = createEl('span', 'sillycode-title-dot');
    els.titleDot.hidden = true;
    els.titleSep1 = createEl('span', 'sillycode-title-sep', '·');
    els.titleChar = createEl('span', 'sillycode-title-char');
    docTitle.append(els.titleFile, els.titleDot, els.titleSep1, els.titleChar);
    titlebar.append(docTitle);

    els.tbCenter = createEl('div', 'sillycode-tb-center');
    titlebar.append(els.tbCenter);

    els.tbActions = createEl('div', 'sillycode-tb-actions');
    const action = (icon, label, extraClass, handler) => {
        const button = createEl('button', `sillycode-tb-action ${extraClass}`.trim());
        button.type = 'button';
        button.append(createIcon(icon));
        button.title = label;
        button.setAttribute('aria-label', label);
        button.addEventListener('click', handler);
        els.tbActions.append(button);
        return button;
    };
    els.actionSearch = action('fa-magnifying-glass', tr(ctx, 'Search characters'), 'sillycode-search-button', () => openCharacterSearch());
    els.actionExplorer = action('fa-folder-tree', tr(ctx, 'Toggle Explorer'), 'sillycode-explorer-button', () => toggleExplorer());
    els.actionMore = action('fa-ellipsis', tr(ctx, 'More'), 'sillycode-more-button', event => {
        event.stopPropagation();
        toggleMoreMenu(els.actionMore);
    });
    els.actionMore.setAttribute('aria-haspopup', 'menu');
    els.actionMore.setAttribute('aria-expanded', 'false');
    els.actionExplorer.setAttribute('aria-expanded', 'false');
    titlebar.append(els.tbActions);

    els.tbLayout = createEl('div', 'sillycode-tb-layout');
    els.layoutExplorer = createEl('button', 'sillycode-layout-button');
    els.layoutExplorer.type = 'button';
    els.layoutExplorer.append(createIcon('fa-table-columns'));
    els.layoutExplorer.title = tr(ctx, 'Toggle Explorer');
    els.layoutExplorer.setAttribute('aria-label', tr(ctx, 'Toggle Explorer'));
    els.layoutExplorer.setAttribute('aria-expanded', 'true');
    els.layoutExplorer.addEventListener('click', () => toggleExplorer());
    els.layoutTerminal = createEl('button', 'sillycode-layout-button');
    els.layoutTerminal.type = 'button';
    els.layoutTerminal.append(createIcon('fa-terminal'));
    els.layoutTerminal.title = tr(ctx, 'Toggle terminal');
    els.layoutTerminal.setAttribute('aria-label', tr(ctx, 'Toggle terminal'));
    els.layoutTerminal.setAttribute('aria-expanded', 'true');
    els.layoutTerminal.addEventListener('click', () => toggleTerminal());
    els.tbLayout.append(els.layoutExplorer, els.layoutTerminal);
    titlebar.append(els.tbLayout);

    holder.prepend(titlebar);
    els.titlebar = titlebar;
    els.titleDocTitle = docTitle;
}

function fileIcon(className, text) {
    return createEl('span', `sillycode-ficon ${className}`, text);
}

function buildTabs(ctx, els) {
    const tabs = createEl('div', 'sillycode-tabs');
    tabs.id = 'sillycode-tabs';

    const welcomeTab = createEl('button', 'sillycode-tab sillycode-tab-welcome');
    welcomeTab.type = 'button';
    welcomeTab.dataset.tabAction = 'welcome';
    welcomeTab.setAttribute('role', 'tab');
    welcomeTab.setAttribute('aria-selected', 'false');
    welcomeTab.title = tr(ctx, 'Welcome');
    welcomeTab.append(createLogo(), createEl('span', 'sillycode-tab-label', tr(ctx, 'Welcome')));
    tabs.append(welcomeTab);
    els.tabWelcome = welcomeTab;

    const chatTab = createEl('div', 'sillycode-tab is-active sillycode-tab-chat');
    const chatMain = createEl('button', 'sillycode-tab-main');
    chatMain.type = 'button';
    chatMain.setAttribute('role', 'tab');
    chatMain.setAttribute('aria-selected', 'true');
    chatMain.dataset.tabAction = 'chat';
    chatMain.title = tr(ctx, 'Current chat');
    els.tabChatFile = createEl('span', 'sillycode-tab-label');
    els.tabChatDot = createEl('span', 'sillycode-tab-dot');
    els.tabChatDot.hidden = true;
    chatMain.append(fileIcon('md', 'M'), els.tabChatFile, els.tabChatDot);
    els.tabChatClose = createEl('button', 'sillycode-tab-close');
    els.tabChatClose.type = 'button';
    els.tabChatClose.dataset.tabAction = 'close-chat';
    els.tabChatClose.title = tr(ctx, 'Close chat');
    els.tabChatClose.setAttribute('aria-label', tr(ctx, 'Close chat'));
    els.tabChatClose.append(createIcon('fa-xmark'));
    chatTab.append(chatMain, els.tabChatClose);
    tabs.append(chatTab);
    els.tabChatMain = chatMain;
    els.tabChat = chatTab;

    const makeTab = (action, iconClass, iconText, label) => {
        const button = createEl('button', 'sillycode-tab');
        button.type = 'button';
        button.dataset.tabAction = action;
        button.title = label;
        button.append(fileIcon(iconClass, iconText), createEl('span', 'sillycode-tab-label', label));
        tabs.append(button);
        return button;
    };

    els.tabCharacter = makeTab('character', 'yaml', 'Y', tr(ctx, 'character.yaml'));
    els.tabCharacter.title = tr(ctx, 'Character settings');
    els.tabState = makeTab('state', 'json', '{ }', tr(ctx, 'state.json'));
    els.tabState.title = tr(ctx, 'Chat state');

    const tools = createEl('div', 'sillycode-tab-tools');
    els.tabNew = createEl('button', 'sillycode-tab-tool');
    els.tabNew.type = 'button';
    els.tabNew.dataset.tabAction = 'new-chat';
    els.tabNew.title = tr(ctx, 'New chat');
    els.tabNew.setAttribute('aria-label', tr(ctx, 'New chat'));
    els.tabNew.append(createIcon('fa-plus'));
    els.tabMore = createEl('button', 'sillycode-tab-tool sillycode-more-button');
    els.tabMore.type = 'button';
    els.tabMore.dataset.tabAction = 'more';
    els.tabMore.title = tr(ctx, 'More');
    els.tabMore.setAttribute('aria-label', tr(ctx, 'More'));
    els.tabMore.append(createIcon('fa-ellipsis'));
    els.tabMore.setAttribute('aria-haspopup', 'menu');
    tools.append(els.tabNew, els.tabMore);
    tabs.append(tools);

    tabs.addEventListener('click', event => {
        const target = event.target.closest('[data-tab-action]');
        if (!target || !tabs.contains(target)) return;
        const action = target.dataset.tabAction;
        switch (action) {
            case 'welcome':
                closeExplorerOnMobile();
                if (ui?.welcome) {
                    const chat = document.querySelector('#chat');
                    if (chat) chat.scrollTop = 0;
                } else {
                    clickNative('#option_close_chat');
                }
                break;
            case 'chat':
                closeExplorerOnMobile();
                focusInput();
                break;
            case 'close-chat':
                closeExplorerOnMobile();
                clickNative('#option_close_chat');
                break;
            case 'character':
                closeExplorerOnMobile();
                openNativeDrawer('characters');
                break;
            case 'state':
                closeExplorerOnMobile();
                openStatusView();
                break;
            case 'new-chat':
                closeExplorerOnMobile();
                clickNative('#option_start_new_chat');
                break;
            case 'more':
                event.stopPropagation();
                toggleMoreMenu();
                break;
        }
    });
    els.tabs = tabs;
}

function buildCrumb(ctx, els) {
    const crumb = createEl('div', 'sillycode-crumb');
    crumb.id = 'sillycode-crumb';
    const path = createEl('div', 'sillycode-crumb-path');
    els.crumbChar = createEl('span', 'sillycode-crumb-item sillycode-crumb-char');
    els.crumbFile = createEl('span', 'sillycode-crumb-item sillycode-crumb-file');
    els.crumbFloor = createEl('span', 'sillycode-crumb-item sillycode-crumb-floor');
    path.append(
        els.crumbChar,
        createEl('span', 'sillycode-crumb-item sillycode-crumb-static', tr(ctx, 'chats')),
        els.crumbFile,
        els.crumbFloor,
    );
    els.chip = createEl('span', 'sillycode-chip');
    els.chip.hidden = true;
    crumb.append(path, els.chip);
    els.crumb = crumb;
}

function buildMinimap(ctx, els) {
    const minimap = createEl('button', 'sillycode-minimap');
    minimap.type = 'button';
    minimap.id = 'sillycode-minimap';
    minimap.title = tr(ctx, 'Jump in chat');
    minimap.setAttribute('aria-label', tr(ctx, 'Jump in chat'));
    els.minimapCanvas = createEl('canvas', 'sillycode-minimap-canvas');
    els.minimapCanvas.setAttribute('aria-hidden', 'true');
    els.minimapViewport = createEl('span', 'sillycode-minimap-viewport');
    els.minimapViewport.setAttribute('aria-hidden', 'true');
    minimap.append(els.minimapCanvas, els.minimapViewport);
    minimap.addEventListener('click', event => {
        const chat = document.querySelector('#chat');
        if (!chat) return;
        const rect = minimap.getBoundingClientRect();
        const ratio = event.detail === 0 ? 0.5 : Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
        chat.scrollTop = Math.max(0, ratio * chat.scrollHeight - chat.clientHeight / 2);
    });
    els.minimap = minimap;
}

function buildVersionRow(ctx, els) {
    const row = createEl('div', 'sillycode-version-comment');
    row.id = 'sillycode-version-comment';
    row.hidden = true;

    const previous = createEl('button', 'sillycode-version-arrow sillycode-version-prev');
    previous.type = 'button';
    previous.textContent = '<';
    previous.title = tr(ctx, 'Previous version');
    previous.setAttribute('aria-label', tr(ctx, 'Previous version'));
    previous.addEventListener('click', () => stepCommentSwipe(-1));

    const body = createEl('span', 'sillycode-version-body');
    body.textContent = `!-- 1：${VERSION_BRAND} --`;

    const next = createEl('button', 'sillycode-version-arrow sillycode-version-next');
    next.type = 'button';
    next.textContent = '>';
    next.title = tr(ctx, 'Next version');
    next.setAttribute('aria-label', tr(ctx, 'Next version'));
    next.addEventListener('click', () => stepCommentSwipe(1));

    row.append(previous, body, next);
    els.versionRow = row;
    els.versionPrev = previous;
    els.versionNext = next;
    els.versionBody = body;
}

function createPanelPane(name, child) {
    const pane = createEl('div', `sillycode-pane sillycode-pane-${name}`);
    pane.dataset.pane = name;
    if (child) pane.append(child);
    return pane;
}

function buildTerminal(ctx, els) {
    const term = createEl('div', 'sillycode-term');
    term.id = 'sillycode-term';
    term.dataset.panel = 'terminal';

    const head = createEl('div', 'sillycode-panel-head');
    const tabs = createEl('div', 'sillycode-ptabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', tr(ctx, 'Terminal'));
    els.panelButtons = {};
    const panelDefs = [
        ['problems', 'Problems'],
        ['output', 'Output'],
        ['debug', 'Debug'],
        ['terminal', 'Terminal'],
    ];
    for (const [key, labelKey] of panelDefs) {
        const button = createEl('button', 'sillycode-ptab');
        button.type = 'button';
        button.setAttribute('role', 'tab');
        button.dataset.panel = key;
        const label = createEl('span', '', tr(ctx, labelKey));
        button.append(label);
        if (key === 'problems') {
            els.problemBadge = createEl('span', 'sillycode-pbadge', '0');
            button.append(els.problemBadge);
        }
        const on = key === 'terminal';
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', String(on));
        button.addEventListener('click', () => setPanelMode(key));
        tabs.append(button);
        els.panelButtons[key] = button;
    }
    const tools = createEl('div', 'sillycode-panel-tools');
    els.panelTools = tools;
    els.panelMore = createEl('button', 'sillycode-panel-more sillycode-more-button');
    els.panelMore.type = 'button';
    els.panelMore.title = tr(ctx, 'More');
    els.panelMore.setAttribute('aria-label', tr(ctx, 'More'));
    els.panelMore.setAttribute('aria-haspopup', 'menu');
    els.panelMore.setAttribute('aria-expanded', 'false');
    els.panelMore.append(createIcon('fa-ellipsis'));
    els.panelMore.addEventListener('click', event => {
        event.stopPropagation();
        toggleMoreMenu(els.panelMore);
    });
    tools.append(els.panelMore);
    head.append(tabs, tools);

    const body = createEl('div', 'sillycode-panel-body');

    const terminalPane = createEl('div', 'sillycode-pane sillycode-pane-terminal');
    terminalPane.dataset.pane = 'terminal';
    const path = createEl('div', 'sillycode-term-head');
    els.termPreset = createEl('span', 'sillycode-term-preset');
    els.termFloor = createEl('span', 'sillycode-term-floor');
    path.append(
        createEl('span', 'sillycode-term-title', 'SillyTavern'),
        createEl('span', 'sillycode-term-sep', '▸'),
        els.termPreset,
        createEl('span', 'sillycode-term-sep', '▸'),
        els.termFloor,
    );
    els.termHead = path;
    els.termLog = createEl('div', 'sillycode-term-log');
    els.termLog.id = 'sillycode-term-log';
    els.termLog.setAttribute('role', 'status');
    els.termGlyph = createEl('span', 'sillycode-term-glyph');
    els.termGlyph.setAttribute('aria-hidden', 'true');
    els.termMsg = createEl('span', 'sillycode-term-msg');
    els.termLog.append(els.termGlyph, els.termMsg);
    const welcomeTerm = createEl('div', 'sillycode-welcome-term-line');
    welcomeTerm.append(
        createEl('span', 'sillycode-welcome-term-ps', `PS ${HOME_BRAND}>`),
        createEl('span', 'sillycode-welcome-term-hint', tr(ctx, 'Choose a character or recent chat to start')),
    );
    els.welcomeTerm = welcomeTerm;
    terminalPane.append(path, els.termLog, welcomeTerm);

    els.problemsList = createEl('div', 'sillycode-pane-list');
    const problemsPane = createPanelPane('problems', els.problemsList);
    els.outputList = createEl('div', 'sillycode-pane-list');
    const outputPane = createPanelPane('output', els.outputList);
    els.debugPre = createEl('pre', 'sillycode-debug-pre');
    const debugPane = createPanelPane('debug', els.debugPre);

    body.append(terminalPane, problemsPane, outputPane, debugPane);
    term.append(head, body);
    els.term = term;
    els.termBody = body;
}

function buildStatusbar(ctx, els) {
    const statusbar = createEl('div', 'sillycode-statusbar');
    statusbar.id = 'sillycode-statusbar';
    const left = createEl('div', 'sillycode-status-left');
    const right = createEl('div', 'sillycode-status-right');

    const branch = createEl('span', 'sillycode-status-item sillycode-status-branch');
    branch.append(createIcon('fa-code-branch', 'sillycode-status-icon'));
    els.branch = createEl('span', 'sillycode-status-value');
    branch.append(els.branch);
    branch.title = tr(ctx, 'Current chat file');

    const preset = createEl('span', 'sillycode-status-item sillycode-status-preset');
    preset.append(createIcon('fa-sliders', 'sillycode-status-icon'));
    els.preset = createEl('span', 'sillycode-status-value');
    preset.append(els.preset);
    preset.title = tr(ctx, 'Current preset');

    els.problemsStatus = createEl('button', 'sillycode-status-item sillycode-status-problems');
    els.problemsStatus.type = 'button';
    els.problemsStatus.title = tr(ctx, 'Problems');
    els.problemsStatus.append(createEl('span', 'sillycode-status-problems-icon', '⊗'), createEl('span', 'sillycode-status-problems-count', '0'));
    els.problemsStatus.addEventListener('click', () => {
        setPanelMode('problems');
        if (ui?.terminalCollapsed) toggleTerminal();
    });

    const fontSizeButton = createEl('button', 'sillycode-status-item sillycode-fontsize-button');
    fontSizeButton.type = 'button';
    fontSizeButton.id = 'sillycode-fontsize-button';
    fontSizeButton.setAttribute('aria-haspopup', 'dialog');
    fontSizeButton.append(createEl('span', 'sillycode-fontsize-button-glyph', 'Aa'));
    els.fontSizeButtonValue = createEl('span', 'sillycode-fontsize-button-value', '14');
    fontSizeButton.append(els.fontSizeButtonValue);
    fontSizeButton.addEventListener('click', () => openFontSizePicker());
    els.fontSizeButton = fontSizeButton;

    const themeButton = createEl('button', 'sillycode-status-item sillycode-theme-button');
    themeButton.type = 'button';
    themeButton.id = 'sillycode-theme-button';
    themeButton.setAttribute('aria-haspopup', 'dialog');
    els.themeIcon = createEl('i', 'fa-solid fa-sun sillycode-theme-icon');
    els.themeIcon.setAttribute('aria-hidden', 'true');
    els.themeLabel = createEl('span', 'sillycode-theme-label');
    themeButton.append(els.themeIcon, els.themeLabel);
    themeButton.addEventListener('click', () => openThemeQuickPick());
    els.themeButton = themeButton;

    els.ln = createEl('span', 'sillycode-status-item sillycode-status-ln');
    els.col = createEl('span', 'sillycode-status-item sillycode-status-col');
    els.lang = createEl('span', 'sillycode-status-item sillycode-status-lang', 'Markdown');
    els.tokens = createEl('span', 'sillycode-status-item sillycode-status-tokens', 'Σ …');
    els.tokens.title = tr(ctx, 'Chat history tokens');

    left.append(branch, preset, els.problemsStatus);
    right.append(els.fontSizeButton, els.themeButton, els.ln, els.col, els.lang, els.tokens);
    statusbar.append(left, right);
    els.statusbar = statusbar;
}

function buildExplorer(ctx, els) {
    const backdrop = createEl('div', 'sillycode-explorer-backdrop');
    backdrop.id = 'sillycode-explorer-backdrop';
    backdrop.addEventListener('click', () => {
        document.body.classList.remove('sillycode-explorer-open');
        updateExplorerAria();
    });

    const explorer = createEl('aside', 'sillycode-explorer');
    explorer.id = 'sillycode-explorer';
    explorer.setAttribute('aria-label', tr(ctx, 'Explorer'));
    const head = createEl('div', 'sillycode-explorer-head');
    head.append(createEl('span', 'sillycode-explorer-title', tr(ctx, 'Explorer')));
    els.explorerClose = createEl('button', 'sillycode-explorer-close');
    els.explorerClose.type = 'button';
    els.explorerClose.title = tr(ctx, 'Close');
    els.explorerClose.setAttribute('aria-label', tr(ctx, 'Close'));
    els.explorerClose.append(createIcon('fa-xmark'));
    els.explorerClose.addEventListener('click', () => toggleExplorer());
    head.append(els.explorerClose);
    els.explorerTree = createEl('div', 'sillycode-tree');
    els.explorerTree.id = 'sillycode-tree';
    els.explorerTree.addEventListener('click', event => {
        const row = event.target.closest('[data-tree-action]');
        if (!row || !ui || !ui.els.explorerTree.contains(row)) return;
        void handleTreeAction(row.dataset.treeAction, row.dataset.treeValue ?? '');
    });
    explorer.append(head, els.explorerTree);
    els.explorer = explorer;
    els.explorerBackdrop = backdrop;
}

function buildActivity(ctx, els) {
    const activity = createEl('aside', 'sillycode-activity');
    activity.id = 'sillycode-activity';
    activity.setAttribute('aria-label', tr(ctx, 'Activity Bar'));
    const buttons = {};
    const add = (key, icon, label, handler) => {
        const button = createEl('button', 'sillycode-activity-button');
        button.type = 'button';
        button.dataset.activity = key;
        button.append(createIcon(icon));
        button.title = label;
        button.setAttribute('aria-label', label);
        button.addEventListener('click', handler);
        activity.append(button);
        buttons[key] = button;
        return button;
    };

    add('presets', 'fa-sliders', tr(ctx, 'Presets'), () => openNativeDrawer('presets'));
    add('api', 'fa-plug', tr(ctx, 'API Connections'), () => openNativeDrawer('api'));
    add('extensions', 'fa-cubes', tr(ctx, 'Extensions'), () => openNativeDrawer('extensions'));
    add('settings', 'fa-user', tr(ctx, 'User Settings'), () => openNativeDrawer('settings'));
    add('characters', 'fa-address-card', tr(ctx, 'Character Management'), () => openNativeDrawer('characters'));
    els.activity = activity;
    els.activityButtons = buttons;
}

function buildMoreMenu(ctx, els) {
    const menu = createEl('div', 'sillycode-popover sillycode-moremenu');
    menu.id = 'sillycode-moremenu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    const items = [
        ...Object.entries(NATIVE_DRAWERS).map(([key, entry]) => ({ key, icon: entry.icon, label: entry.label })),
        { key: 'theme-picker', icon: 'fa-circle-half-stroke', label: 'Color Theme…' },
        { key: 'fontsize-picker', icon: 'fa-text-height', label: 'Text Size…' },
    ];
    for (const item of items) {
        const button = createEl('button', 'sillycode-menuitem');
        button.type = 'button';
        button.setAttribute('role', 'menuitem');
        button.dataset.more = item.key;
        button.append(createIcon(item.icon, 'sillycode-menuitem-icon'), createEl('span', 'sillycode-menuitem-label', tr(ctx, item.label)));
        menu.append(button);
    }
    menu.addEventListener('click', event => {
        const button = event.target.closest('[data-more]');
        if (!button || !ui) return;
        const key = button.dataset.more;
        closeMoreMenu();
        if (key === 'theme-picker') {
            openThemeQuickPick();
            return;
        }
        if (key === 'fontsize-picker') {
            openFontSizePicker();
            return;
        }
        openNativeDrawer(key);
    });
    els.moreMenu = menu;
}

function buildTopMenuPopover(ctx, els) {
    const menu = createEl('div', 'sillycode-popover sillycode-topmenu');
    menu.id = 'sillycode-topmenu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    menu.addEventListener('click', event => {
        const button = event.target.closest('[data-command]');
        if (!button || !ui) return;
        if (button.disabled) return;
        const command = button.dataset.command;
        const arg = button.dataset.arg ?? '';
        closeTopMenu();
        void runCommand(command, arg);
    });
    els.topMenu = menu;
}

function buildOverlays(ctx, els) {
    // Theme Quick Pick.
    const quickPick = createEl('div', 'sillycode-quickpick');
    quickPick.id = 'sillycode-quickpick';
    quickPick.hidden = true;
    const qpBackdrop = createEl('div', 'sillycode-overlay-backdrop');
    qpBackdrop.dataset.overlayClose = 'quickpick';
    const qpPanel = createEl('div', 'sillycode-quickpick-panel');
    qpPanel.setAttribute('role', 'dialog');
    qpPanel.setAttribute('aria-modal', 'true');
    qpPanel.setAttribute('aria-label', tr(ctx, 'Color Theme'));
    const qpSearchRow = createEl('div', 'sillycode-qp-searchrow');
    qpSearchRow.append(createIcon('fa-magnifying-glass', 'sillycode-qp-searchicon'));
    els.qpSearch = createEl('input', 'sillycode-qp-search');
    els.qpSearch.type = 'search';
    els.qpSearch.autocomplete = 'off';
    els.qpSearch.spellcheck = false;
    els.qpSearch.setAttribute('aria-label', tr(ctx, 'Search color themes…'));
    const qpList = createEl('div', 'sillycode-qp-list');
    qpList.id = 'sillycode-qp-list';
    qpList.setAttribute('role', 'listbox');
    qpList.setAttribute('aria-label', tr(ctx, 'Color Theme'));
    els.qpList = qpList;
    els.qpEmpty = createEl('div', 'sillycode-qp-empty', tr(ctx, 'No matching color themes'));
    els.qpEmpty.hidden = true;
    qpSearchRow.append(els.qpSearch);

    const templates = [
        { value: 'light', label: 'Light+', desc: 'Warm paper light', search: 'light plus light+ 浅色 暖纸白 sun', swatches: ['#fbfaf7', '#f0efec', '#2f2f2f', '#005fb8', '#9a4d22', '#2ea043'] },
        { value: 'dark', label: 'Dark+', desc: 'Current dark palette', search: 'dark plus dark+ 深色 夜间 moon', swatches: ['#1e1e1e', '#252526', '#cccccc', '#4fc1ff', '#ce9178', '#2ea043'] },
    ];
    els.qpItems = [];
    for (const template of templates) {
        const item = createEl('button', 'sillycode-qp-item');
        item.type = 'button';
        item.setAttribute('role', 'option');
        item.dataset.theme = template.value;
        item.dataset.themePreview = template.value;
        const swatches = createEl('span', 'sillycode-qp-swatches');
        for (const color of template.swatches) {
            const swatch = createEl('span', 'sillycode-qp-swatch');
            swatch.style.backgroundColor = color;
            swatches.append(swatch);
        }
        const text = createEl('span', 'sillycode-qp-text');
        const name = createEl('span', 'sillycode-qp-name', template.label);
        if (template.value === 'light') name.append(createEl('span', 'sillycode-qp-tag', tr(ctx, 'default')));
        const desc = createEl('span', 'sillycode-qp-desc', tr(ctx, template.desc));
        text.append(name, desc);
        const check = createEl('span', 'sillycode-qp-check');
        item.append(swatches, text, check);
        item.addEventListener('click', () => selectQuickPick(template.value));
        qpList.append(item);
        els.qpItems.push({ value: template.value, label: template.label, desc: tr(ctx, template.desc), search: template.search, el: item, check });
    }
    els.qpSearch.addEventListener('input', () => filterQuickPick(els.qpSearch.value));
    qpPanel.append(qpSearchRow, qpList, els.qpEmpty);
    quickPick.append(qpBackdrop, qpPanel);
    els.quickPick = quickPick;
    els.qpPanel = qpPanel;

    // Text size overlay.
    const fontSize = createEl('div', 'sillycode-quickpick sillycode-fontsize');
    fontSize.id = 'sillycode-fontsize';
    fontSize.hidden = true;
    const fsBackdrop = createEl('div', 'sillycode-overlay-backdrop');
    fsBackdrop.dataset.overlayClose = 'fontsize';
    const fsPanel = createEl('div', 'sillycode-fontsize-panel');
    fsPanel.setAttribute('role', 'dialog');
    fsPanel.setAttribute('aria-modal', 'true');
    const fsHead = createEl('div', 'sillycode-fontsize-head');
    const fsTitle = createEl('span', 'sillycode-fontsize-title', tr(ctx, 'Text Size'));
    fsTitle.id = 'sillycode-fontsize-title';
    fsPanel.setAttribute('aria-labelledby', fsTitle.id);
    const fsClose = createEl('button', 'sillycode-fontsize-close', '×');
    fsClose.type = 'button';
    fsClose.title = tr(ctx, 'Close');
    fsClose.setAttribute('aria-label', tr(ctx, 'Close'));
    fsClose.addEventListener('click', () => closeFontSizePicker());
    fsHead.append(fsTitle, fsClose);

    const fsPreview = createEl('div', 'sillycode-fontsize-preview');
    fsPreview.append(
        createEl('span', 'sillycode-fontsize-preview-label', tr(ctx, 'Preview')),
        createEl('span', 'sillycode-fontsize-preview-text', tr(ctx, 'Text preview sample')),
    );

    const fsReadout = createEl('div', 'sillycode-fontsize-readout');
    fsReadout.append(createEl('span', 'sillycode-fontsize-caption', tr(ctx, 'Chat text size')));
    const fsValueWrap = createEl('span', 'sillycode-fontsize-readout-value');
    els.fontSizeValue = createEl('span', 'sillycode-fontsize-value', '14');
    els.fontSizeValue.setAttribute('aria-live', 'polite');
    fsValueWrap.append(els.fontSizeValue, createEl('span', 'sillycode-fontsize-unit', 'px'));
    fsReadout.append(fsValueWrap);

    const fsSlider = createEl('div', 'sillycode-fontsize-slider');
    els.fontSizeDec = createEl('button', 'sillycode-fontsize-step', 'A−');
    els.fontSizeDec.type = 'button';
    els.fontSizeDec.title = tr(ctx, 'Decrease text size');
    els.fontSizeDec.setAttribute('aria-label', tr(ctx, 'Decrease text size'));
    els.fontSizeInc = createEl('button', 'sillycode-fontsize-step', 'A+');
    els.fontSizeInc.type = 'button';
    els.fontSizeInc.title = tr(ctx, 'Increase text size');
    els.fontSizeInc.setAttribute('aria-label', tr(ctx, 'Increase text size'));
    els.fontSizeRange = createEl('input', 'sillycode-fontsize-range');
    els.fontSizeRange.type = 'range';
    els.fontSizeRange.id = 'sillycode-fontsize-range';
    els.fontSizeRange.min = String(FONT_SIZE_MIN);
    els.fontSizeRange.max = String(FONT_SIZE_MAX);
    els.fontSizeRange.step = '1';
    els.fontSizeRange.setAttribute('aria-label', tr(ctx, 'Chat text size'));
    els.fontSizeDec.addEventListener('click', () => applyBodyFontSize(effectiveBodyFontSize() - 1));
    els.fontSizeInc.addEventListener('click', () => applyBodyFontSize(effectiveBodyFontSize() + 1));
    els.fontSizeRange.addEventListener('input', () => applyBodyFontSize(Number(els.fontSizeRange.value)));
    fsSlider.append(els.fontSizeDec, els.fontSizeRange, els.fontSizeInc);

    const fsFoot = createEl('div', 'sillycode-fontsize-foot');
    els.fontSizeReset = createEl('button', 'sillycode-fontsize-reset', tr(ctx, 'Restore default text size'));
    els.fontSizeReset.type = 'button';
    els.fontSizeReset.addEventListener('click', () => applyBodyFontSize(null));
    const fsDone = createEl('button', 'sillycode-fontsize-done', tr(ctx, 'Done'));
    fsDone.type = 'button';
    fsDone.addEventListener('click', () => closeFontSizePicker());
    fsFoot.append(els.fontSizeReset, fsDone);

    fsPanel.append(fsHead, fsPreview, fsReadout, fsSlider, fsFoot);
    fontSize.append(fsBackdrop, fsPanel);
    els.fontSize = fontSize;

    // 状态.json overlay.
    const statusView = createEl('div', 'sillycode-statusview');
    statusView.id = 'sillycode-statusview';
    statusView.hidden = true;
    const statusBackdrop = createEl('div', 'sillycode-overlay-backdrop');
    statusBackdrop.dataset.overlayClose = 'statusview';
    const statusPanel = createEl('div', 'sillycode-statusview-panel');
    statusPanel.setAttribute('role', 'dialog');
    statusPanel.setAttribute('aria-modal', 'true');
    statusPanel.setAttribute('aria-label', tr(ctx, 'Chat state'));
    const statusHead = createEl('div', 'sillycode-statusview-head');
    statusHead.append(createEl('span', 'sillycode-statusview-title', tr(ctx, 'state.json')));
    els.statusViewClose = createEl('button', 'sillycode-statusview-close');
    els.statusViewClose.type = 'button';
    els.statusViewClose.title = tr(ctx, 'Close');
    els.statusViewClose.setAttribute('aria-label', tr(ctx, 'Close'));
    els.statusViewClose.append(createIcon('fa-xmark'));
    els.statusViewClose.addEventListener('click', () => closeStatusView());
    statusHead.append(els.statusViewClose);
    els.statusPre = createEl('pre', 'sillycode-statusview-pre');
    statusPanel.append(statusHead, els.statusPre);
    statusView.append(statusBackdrop, statusPanel);
    els.statusView = statusView;
    els.statusPanel = statusPanel;
    els.overlayBackdrops = [statusBackdrop];
}

/* ------------------------------------------------------------------ */
/* Theme picker items are built inside buildOverlays.                 */
/* ------------------------------------------------------------------ */

function buildDom() {
    const holder = document.querySelector('#top-settings-holder');
    const sheld = document.querySelector('#sheld');
    const chat = document.querySelector('#chat');
    const form = document.querySelector('#form_sheld');
    const sendForm = document.querySelector('#send_form');
    if (!holder || !sheld || !chat || !form || !sendForm) return null;

    const ctx = getCtx();
    const els = {};
    els.qpItems = [];

    buildTitlebar(ctx, els);
    buildTabs(ctx, els);
    buildCrumb(ctx, els);
    buildMinimap(ctx, els);
    buildVersionRow(ctx, els);

    sheld.insertBefore(els.tabs, chat);
    sheld.insertBefore(els.crumb, chat);
    sheld.insertBefore(els.minimap, form);
    chat.append(els.versionRow);

    buildTerminal(ctx, els);
    form.insertBefore(els.term, sendForm);

    buildStatusbar(ctx, els);
    buildExplorer(ctx, els);
    buildActivity(ctx, els);
    buildMoreMenu(ctx, els);
    buildTopMenuPopover(ctx, els);
    buildOverlays(ctx, els);

    document.body.append(els.explorerBackdrop, els.explorer, els.activity, els.statusbar, els.moreMenu, els.topMenu, els.quickPick, els.fontSize, els.statusView);
    return els;
}

/* ------------------------------------------------------------------ */
/* Native bridges                                                     */
/* ------------------------------------------------------------------ */

function clickNative(selector) {
    const element = document.querySelector(selector);
    if (element instanceof HTMLElement) element.click();
}

function getDrawerContent(drawer) {
    return drawer?.querySelector(':scope > .drawer-content') ?? null;
}

function getDrawerToggle(drawer) {
    return drawer?.querySelector(':scope > .drawer-toggle') ?? null;
}

function getOpenNativeDrawerContent() {
    return [...document.querySelectorAll('.drawer-content.openDrawer')]
        .filter(content => content.getBoundingClientRect().height > 10);
}

function closeOpenNativeDrawers() {
    for (const content of getOpenNativeDrawerContent()) {
        const toggle = content.parentElement?.querySelector(':scope > .drawer-toggle');
        if (toggle instanceof HTMLElement) toggle.click();
    }
}

function rememberNativeDrawersAtPointerDown() {
    if (!ui) return;
    ui.pointerDownOpenDrawers = new Set(
        getOpenNativeDrawerContent().map(content => content.id).filter(Boolean),
    );
    clearTimeout(ui.pointerSnapshotTimer);
    ui.pointerSnapshotTimer = setTimeout(() => {
        if (!ui) return;
        ui.pointerSnapshotTimer = 0;
        ui.pointerDownOpenDrawers = null;
    }, 3000);
}

function openNativeDrawer(key) {
    const entry = NATIVE_DRAWERS[key];
    if (!entry) return;
    closeExplorerOnMobile();
    const drawer = document.querySelector(entry.selector);
    const content = getDrawerContent(drawer);
    if (!content) return;
    const toggle = getDrawerToggle(drawer);
    if (!toggle) return;
    const isOpen = content.classList.contains('openDrawer');
    // Native SillyTavern closes an open drawer on pointer-up when the press
    // lands on our titlebar / activity bar. In that case the drawer was open
    // for this gesture, so do not immediately reopen it from the click.
    const wasOpenAtPointerDown = !!(content.id && ui?.pointerDownOpenDrawers?.has(content.id));
    if (isOpen || !wasOpenAtPointerDown) toggle.click();
}

function openCharacterSearch() {
    closeExplorerOnMobile();
    const drawer = document.querySelector(NATIVE_DRAWERS.characters.selector);
    const content = getDrawerContent(drawer);
    const alreadyOpen = !!content?.classList.contains('openDrawer');
    if (!alreadyOpen) getDrawerToggle(drawer)?.click();
    const delay = alreadyOpen ? 0 : 320;
    setTimeout(() => {
        if (!ui) return;
        const form = document.querySelector('#form_character_search_form');
        if (form && getComputedStyle(form).display === 'none') document.querySelector('#rm_button_search')?.click();
        document.querySelector('#character_search_bar')?.focus();
    }, delay);
}

function openNativeWorld(name = '') {
    closeExplorerOnMobile();
    const drawer = document.querySelector(NATIVE_DRAWERS.world.selector);
    const content = getDrawerContent(drawer);
    const alreadyOpen = !!content?.classList.contains('openDrawer');
    if (!alreadyOpen) getDrawerToggle(drawer)?.click();
    if (!name) return;
    const attempt = () => {
        const select = document.querySelector('#world_editor_select');
        if (!select) return;
        const option = [...select.options].find(option => option.textContent?.trim() === name);
        if (!option) return;
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    if (alreadyOpen) attempt();
    else setTimeout(attempt, 360);
}

function selectNativePreset(name) {
    try {
        const ctx = getCtx();
        const manager = ctx.getPresetManager?.();
        const select = manager?.select?.[0];
        if (!select) return false;
        const option = [...select.options].find(option => option.textContent?.trim() === name);
        if (!option) return false;
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    } catch {
        return false;
    }
}

function focusInput() {
    const textarea = getTextarea();
    if (!textarea) return;
    try {
        textarea.focus({ preventScroll: true });
    } catch {
        textarea.focus();
    }
}

function clearInput() {
    const textarea = getTextarea();
    if (!textarea) return;
    textarea.value = '';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
}

function createWelcomeAction(ctx, icon, label, handler, { disabled = false } = {}) {
    const button = createEl('button', 'sillycode-welcome-action');
    button.type = 'button';
    button.append(createIcon(icon), createEl('span', 'sillycode-welcome-action-label', tr(ctx, label)));
    if (disabled) button.disabled = true;
    button.addEventListener('click', event => {
        event.preventDefault();
        closeExplorerOnMobile();
        handler();
    });
    return button;
}

function handleWelcomeTemporaryClick() {
    closeExplorerOnMobile();
}

function closeRecentActions(list = document) {
    for (const row of list.querySelectorAll('.recentChat.is-actions-open')) {
        row.classList.remove('is-actions-open');
        const more = row.querySelector('.sillycode-recent-more');
        if (more) more.setAttribute('aria-expanded', 'false');
    }
}

function decorateWelcomePanel(ctx, panel) {
    if (!ui || !panel || panel.dataset.sillycodeWelcomeBuilt === '1') return;

    const headerTitle = panel.querySelector(':scope > .welcomeHeaderTitle');
    const header = panel.querySelector(':scope > .welcomeHeader');
    const recent = panel.querySelector(':scope > .welcomeRecent');
    const shortcuts = header?.querySelector('.welcomeShortcuts') ?? null;
    const recentList = recent?.querySelector('.recentChatList') ?? null;
    if (!recent || !recentList) return;

    const recentChats = [...recentList.querySelectorAll('.recentChat')];
    const title = createEl('h1', 'sillycode-welcome-title', HOME_BRAND);
    const subtitle = createEl('p', 'sillycode-welcome-subtitle', tr(ctx, 'Pick a character or a recent chat to begin.'));
    const copy = createEl('div', 'sillycode-welcome-hero-copy');
    copy.append(title, subtitle);
    const watermark = createEl('div', 'sillycode-welcome-watermark', '</>');
    watermark.setAttribute('aria-hidden', 'true');
    const hero = createEl('header', 'sillycode-welcome-hero');
    hero.append(copy, watermark);

    const start = createEl('section', 'sillycode-welcome-start');
    start.append(createEl('h2', 'sillycode-welcome-section-title', tr(ctx, 'Start')));
    const actions = createEl('div', 'sillycode-welcome-actions');
    actions.append(
        createWelcomeAction(ctx, 'fa-plus', 'New chat', () => clickNative('#option_start_new_chat')),
        createWelcomeAction(ctx, 'fa-user-group', 'Select character or group', () => openNativeDrawer('characters')),
    );

    const temporary = shortcuts?.querySelector('.openTemporaryChat') ?? null;
    if (temporary) {
        temporary.classList.remove('menu_button', 'menu_button_icon');
        temporary.classList.add('sillycode-welcome-action');
        temporary.addEventListener('click', handleWelcomeTemporaryClick);
        actions.append(temporary);
    }

    const openRecent = createWelcomeAction(ctx, 'fa-clock-rotate-left', 'Open recent chat', () => {
        const first = panel.querySelector('.recentChat:not(.hidden)') ?? panel.querySelector('.recentChat');
        if (first instanceof HTMLElement) first.click();
    }, { disabled: recentChats.length === 0 });
    openRecent.title = tr(ctx, 'Open a recent chat');
    actions.append(
        openRecent,
        createWelcomeAction(ctx, 'fa-sliders', 'Manage presets', () => openNativeDrawer('presets')),
        createWelcomeAction(ctx, 'fa-file-import', 'Import character card', () => clickNative('#character_import_button')),
    );
    start.append(actions);

    recent.classList.add('sillycode-welcome-recent');
    const recentHead = createEl('div', 'sillycode-welcome-recent-head');
    recentHead.append(createEl('h2', 'sillycode-welcome-section-title', tr(ctx, 'Recent chats')));
    const settings = headerTitle?.querySelector('.recentChatsSettings') ?? null;
    if (settings) {
        settings.classList.add('sillycode-welcome-recent-settings');
        if (!settings.dataset.sillycodeNativeTitle) settings.dataset.sillycodeNativeTitle = settings.title || '';
        settings.title = tr(ctx, 'Recent chats settings');
        settings.setAttribute('aria-label', settings.title);
        recentHead.append(settings);
    }
    recent.prepend(recentHead);

    for (const item of recentChats) {
        const nameRow = item.querySelector('.chatNameContainer');
        if (!nameRow) continue;
        for (const action of item.querySelectorAll('.chatActions button')) {
            if (action.title && !action.hasAttribute('aria-label')) action.setAttribute('aria-label', action.title);
        }
        if (nameRow.querySelector('.sillycode-recent-more')) continue;
        const more = createEl('button', 'sillycode-recent-more');
        more.type = 'button';
        more.textContent = '⋯';
        more.title = tr(ctx, 'More actions');
        more.setAttribute('aria-label', tr(ctx, 'More actions'));
        more.setAttribute('aria-expanded', 'false');
        more.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            const opening = !item.classList.contains('is-actions-open');
            closeRecentActions(recentList);
            if (opening) {
                item.classList.add('is-actions-open');
                more.setAttribute('aria-expanded', 'true');
            }
        });
        nameRow.append(more);
    }

    const empty = recentList.querySelector('.noRecentChat');
    if (empty) {
        const emptyText = empty.querySelector('span');
        if (emptyText) {
            emptyText.setAttribute('data-i18n', 'No recent chats yet');
            emptyText.textContent = tr(ctx, 'No recent chats yet');
        }
    }

    const footer = createEl('footer', 'sillycode-welcome-footer');
    if (shortcuts) {
        for (const link of shortcuts.querySelectorAll('a[href]')) {
            link.classList.add('sillycode-welcome-footer-link');
            footer.append(link);
        }
    }

    const columns = createEl('div', 'sillycode-welcome-columns');
    columns.append(start, recent);
    const shell = createEl('div', 'sillycode-welcome-shell');
    shell.append(hero, columns, footer);
    panel.append(shell);
    if (headerTitle) headerTitle.hidden = true;
    if (header) header.hidden = true;
    panel.classList.add('sillycode-welcome-panel');
    if (panel.classList.contains('recentHidden')) panel.dataset.sillycodeWelcomeRecentHidden = '1';
    panel.classList.remove('recentHidden');
    panel.dataset.sillycodeWelcomeBuilt = '1';
    closeRecentActions(recentList);
}

function watchWelcomePanel() {
    if (!ui || ui.welcomeObserver) return;
    const chat = document.querySelector('#chat');
    if (!chat) return;
    const observer = new MutationObserver(() => {
        if (!ui || !ui.welcome) return;
        if (getWelcomePanel() !== ui.welcomePanel) {
            sync();
            scheduleExplorerRefresh();
        }
    });
    observer.observe(chat, { childList: true });
    ui.welcomeObserver = observer;
}

function restoreWelcomePanel(panel) {
    if (!panel || panel.dataset.sillycodeWelcomeBuilt !== '1') return;
    const headerTitle = panel.querySelector(':scope > .welcomeHeaderTitle');
    const header = panel.querySelector(':scope > .welcomeHeader');
    const shortcuts = header?.querySelector('.welcomeShortcuts') ?? null;
    const shell = panel.querySelector(':scope > .sillycode-welcome-shell');
    const recent = shell?.querySelector('.sillycode-welcome-recent') ?? null;
    if (!shell || !recent) return;

    const settings = shell.querySelector('.recentChatsSettings');
    if (settings && headerTitle) {
        const hideButton = headerTitle.querySelector('.hideRecentChats');
        if (hideButton) headerTitle.insertBefore(settings, hideButton);
        else headerTitle.append(settings);
        settings.classList.remove('sillycode-welcome-recent-settings');
        settings.removeAttribute('aria-label');
        if (settings.dataset.sillycodeNativeTitle !== undefined) {
            settings.title = settings.dataset.sillycodeNativeTitle;
            delete settings.dataset.sillycodeNativeTitle;
        }
    }
    if (shortcuts) {
        const separator = shortcuts.querySelector('.welcomeShortcutsSeparator');
        for (const link of [...shell.querySelectorAll('.sillycode-welcome-footer-link')]) {
            link.classList.remove('sillycode-welcome-footer-link');
            if (separator) shortcuts.insertBefore(link, separator);
            else shortcuts.append(link);
        }
    }
    const temporary = shell.querySelector('.openTemporaryChat');
    if (temporary && shortcuts) {
        temporary.removeEventListener('click', handleWelcomeTemporaryClick);
        temporary.classList.remove('sillycode-welcome-action');
        temporary.classList.add('menu_button', 'menu_button_icon');
        shortcuts.append(temporary);
    }
    recent.querySelector(':scope > .sillycode-welcome-recent-head')?.remove();
    panel.append(recent);
    shell.remove();

    for (const more of panel.querySelectorAll('.sillycode-recent-more')) more.remove();
    closeRecentActions(panel);
    for (const action of panel.querySelectorAll('.chatActions button[aria-label]')) {
        if (action.getAttribute('aria-label') === action.title) action.removeAttribute('aria-label');
    }
    const emptyText = panel.querySelector('.noRecentChat span');
    if (emptyText) {
        emptyText.setAttribute('data-i18n', 'No recent chats');
        emptyText.textContent = tr(getCtx(), 'No recent chats');
    }
    if (headerTitle) headerTitle.hidden = false;
    if (header) header.hidden = false;
    recent.classList.remove('sillycode-welcome-recent');
    panel.classList.remove('sillycode-welcome-panel');
    delete panel.dataset.sillycodeWelcomeBuilt;
    if (panel.dataset.sillycodeWelcomeRecentHidden === '1') {
        panel.classList.add('recentHidden');
        delete panel.dataset.sillycodeWelcomeRecentHidden;
    } else {
        delete panel.dataset.sillycodeWelcomeRecentHidden;
    }
}

function syncWelcomeMode(ctx) {
    if (!ui) return false;
    const welcome = isWelcomeState(ctx);
    if (!welcome) {
        if (ui.welcome) {
            if (ui.welcomePanel) restoreWelcomePanel(ui.welcomePanel);
            ui.welcome = false;
            document.body.classList.remove('sillycode-welcome');
            ui.welcomeObserver?.disconnect();
            ui.welcomeObserver = null;
            ui.welcomePanel = null;
        }
        return false;
    }

    const entered = !ui.welcome;
    ui.welcome = true;
    document.body.classList.add('sillycode-welcome');
    watchWelcomePanel();

    const panel = getWelcomePanel();
    if (panel) {
        if (ui.welcomePanel !== panel || panel.dataset.sillycodeWelcomeBuilt !== '1') {
            decorateWelcomePanel(ctx, panel);
            ui.welcomePanel = panel;
            renderExplorer();
        }
    } else if (ui.welcomePanel) {
        ui.welcomePanel = null;
    }

    if (entered) scheduleExplorerRefresh();
    return true;
}

function getVersionInfo(lastMes) {
    const ctx = getCtx();
    const mesId = Number(lastMes?.getAttribute('mesid'));
    const message = Number.isInteger(mesId) ? ctx.chat?.[mesId] : null;
    const total = Math.max(1, message?.swipes?.length ?? message?.swipe_info?.length ?? 1);
    const rawIndex = Number(message?.swipe_id ?? lastMes?.getAttribute('swipeid') ?? 0);
    const index = Number.isFinite(rawIndex) ? Math.max(0, Math.min(total - 1, rawIndex)) : 0;
    return { index, total };
}

function stepCommentSwipe(direction) {
    if (!ui || ui.generating || !ui.latest || ui.els.versionRow.hidden) return;
    const arrow = ui.latest.querySelector(direction < 0 ? '.swipe_left' : '.swipe_right');
    if (arrow instanceof HTMLElement) arrow.click();
}

function renderVersionRow() {
    if (!ui) return;
    const els = ui.els;
    const row = els.versionRow;
    const chat = document.querySelector('#chat');
    if (!row || !chat) return;

    const mesNodes = chat.querySelectorAll(':scope > .mes');
    const lastMes = mesNodes.length ? mesNodes[mesNodes.length - 1] : null;
    const shouldShow = !ui.generating && !!ui.latest && ui.latest === lastMes;
    const wasNearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight <= 96;

    // Native repaints can clear the messages while leaving this row in
    // place (then the new .mes nodes land below it). Keep it after the last
    // floor, not merely attached to #chat.
    if (row.parentElement !== chat || chat.lastElementChild !== row) chat.append(row);
    if (row.hidden === shouldShow) row.hidden = !shouldShow;

    if (shouldShow) {
        const { index } = getVersionInfo(lastMes);
        setText(els.versionBody, `!-- ${index + 1}：${VERSION_BRAND} --`);
        if (els.versionPrev.disabled) els.versionPrev.disabled = false;
        if (els.versionNext.disabled) els.versionNext.disabled = false;
        if (wasNearBottom) chat.scrollTop = chat.scrollHeight;
    }
}

function settleChatAtLatest(ctx) {
    if (!ui?.chatScrollTarget) return;
    const chatId = ctx.getCurrentChatId?.() || '';
    if (!chatId || chatId !== ui.chatScrollTarget) {
        ui.chatScrollTarget = null;
        return;
    }
    const chat = document.querySelector('#chat');
    if (!chat) return;
    const messageNodes = chat.querySelectorAll(':scope > .mes');
    const lastMessage = messageNodes[messageNodes.length - 1];
    if (!lastMessage) return;
    const lastMessageId = Number(lastMessage.getAttribute('mesid'));
    const lastChatIndex = Array.isArray(ctx.chat) && ctx.chat.length ? ctx.chat.length - 1 : -1;
    if (lastChatIndex < 0 || lastMessageId !== lastChatIndex) return;
    chat.scrollTop = chat.scrollHeight;
    ui.chatScrollTarget = null;
}

/*
 * The native hamburger and wand menus only need to belong to #leftSendForm by
 * default. Moving the same nodes keeps their original handlers and Popper
 * anchors; the terminal panel header is where they live in SillyCode.
 */
function ensureComposerMenuPlacement(ctx) {
    if (!ui) return;
    const tools = ui.els.panelTools;
    const more = ui.els.panelMore;
    if (!tools || !more) return;

    const buttons = [
        [document.querySelector('#options_button'), 'Chat options'],
        [document.querySelector('#extensionsMenuButton'), 'Extensions'],
    ];
    for (const [button, labelKey] of buttons) {
        if (!button) continue;
        if (button.parentElement !== tools) tools.insertBefore(button, more);
        if (!button.hasAttribute('title')) {
            button.setAttribute('title', tr(ctx, labelKey));
            button.dataset.sillycodeAddedTitle = '1';
        }
        if (!button.hasAttribute('aria-label')) {
            button.setAttribute('aria-label', button.getAttribute('title') || tr(ctx, labelKey));
            button.dataset.sillycodeAddedAria = '1';
        }
    }
}

function watchComposerMenus() {
    if (!ui) return;
    const ctx = getCtx();
    ensureComposerMenuPlacement(ctx);
    if (ui.composerObserver) return;
    const tools = ui.els.panelTools;
    if (document.querySelector('#options_button')?.parentElement === tools
        && document.querySelector('#extensionsMenuButton')?.parentElement === tools) {
        return;
    }
    const left = document.querySelector('#leftSendForm');
    if (!left) return;
    ui.composerObserver = new MutationObserver(() => {
        if (!ui) return;
        ensureComposerMenuPlacement(getCtx());
        if (document.querySelector('#options_button')?.parentElement === ui.els.panelTools
            && document.querySelector('#extensionsMenuButton')?.parentElement === ui.els.panelTools) {
            ui.composerObserver?.disconnect();
            ui.composerObserver = null;
        }
    });
    ui.composerObserver.observe(left, { childList: true });
}

function restoreComposerMenus() {
    const left = document.querySelector('#leftSendForm');
    if (!left) return;
    for (const selector of ['#options_button', '#extensionsMenuButton']) {
        const button = document.querySelector(selector);
        if (!button) continue;
        if (button.dataset.sillycodeAddedTitle) {
            button.removeAttribute('title');
            delete button.dataset.sillycodeAddedTitle;
        }
        if (button.dataset.sillycodeAddedAria) {
            button.removeAttribute('aria-label');
            delete button.dataset.sillycodeAddedAria;
        }
        if (button.parentElement !== left) left.append(button);
    }
}

/* ------------------------------------------------------------------ */
/* Shell state                                                        */
/* ------------------------------------------------------------------ */

function isExplorerOpen() {
    if (isMobileLayout()) return document.body.classList.contains('sillycode-explorer-open');
    return !document.body.classList.contains('sillycode-explorer-collapsed');
}

function updateExplorerAria() {
    if (!ui) return;
    const open = isExplorerOpen();
    setAttr(ui.els.logoButton, 'aria-expanded', String(open));
    setAttr(ui.els.actionExplorer, 'aria-expanded', String(open));
    setAttr(ui.els.layoutExplorer, 'aria-expanded', String(open));
}

function toggleExplorer() {
    if (!ui) return;
    if (isMobileLayout()) {
        const open = !document.body.classList.contains('sillycode-explorer-open');
        document.body.classList.toggle('sillycode-explorer-open', open);
    } else {
        document.body.classList.toggle('sillycode-explorer-collapsed');
    }
    updateExplorerAria();
}

function closeExplorerOnMobile() {
    if (!ui || !isMobileLayout()) return;
    if (!document.body.classList.contains('sillycode-explorer-open')) return;
    document.body.classList.remove('sillycode-explorer-open');
    updateExplorerAria();
}

function updateTerminalAria() {
    if (!ui) return;
    const open = !ui.terminalCollapsed;
    setAttr(ui.els.layoutTerminal, 'aria-expanded', String(open));
}

function toggleTerminal() {
    if (!ui || isMobileLayout()) return;
    ui.terminalCollapsed = !ui.terminalCollapsed;
    document.body.classList.toggle('sillycode-terminal-collapsed', ui.terminalCollapsed);
    updateTerminalAria();
    scheduleMinimapRender(true);
}

function resetMoreMenuPosition() {
    const menu = ui?.els.moreMenu;
    if (!menu) return;
    menu.style.removeProperty('top');
    menu.style.removeProperty('right');
    menu.style.removeProperty('bottom');
    menu.style.removeProperty('max-height');
}

function positionMoreMenu() {
    if (!ui) return;
    const menu = ui.els.moreMenu;
    const anchor = ui.moreMenuAnchor;
    resetMoreMenuPosition();
    if (!(anchor instanceof HTMLElement) || !anchor.isConnected) return;
    if (anchor !== ui.els.panelMore) return;
    const rect = anchor.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const titleHeight = parseFloat(getComputedStyle(document.body).getPropertyValue('--sillycode-titlebar-h')) || 0;
    const defaultMaxHeight = parseFloat(getComputedStyle(menu).maxHeight) || window.innerHeight;
    const availableHeight = Math.max(160, rect.top - titleHeight - 18);
    menu.style.top = 'auto';
    menu.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 6)}px`;
    menu.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    menu.style.maxHeight = `${Math.min(defaultMaxHeight, availableHeight)}px`;
}

function toggleMoreMenu(anchor = null) {
    if (!ui) return;
    closeTopMenu();
    if (!ui.moreMenuOpen) {
        const openDrawers = getOpenNativeDrawerContent();
        const hadOpenDrawerAtPointerDown = !!ui.pointerDownOpenDrawers?.size;
        if (openDrawers.length || hadOpenDrawerAtPointerDown) {
            closeOpenNativeDrawers();
            ui.pointerDownOpenDrawers = null;
            clearTimeout(ui.pointerSnapshotTimer);
            ui.pointerSnapshotTimer = 0;
            return;
        }
    }
    ui.moreMenuOpen = !ui.moreMenuOpen;
    ui.moreMenuAnchor = ui.moreMenuOpen && anchor instanceof HTMLElement ? anchor : null;
    setHidden(ui.els.moreMenu, !ui.moreMenuOpen);
    const expanded = String(ui.moreMenuOpen);
    setAttr(ui.els.actionMore, 'aria-expanded', expanded);
    setAttr(ui.els.panelMore, 'aria-expanded', expanded);
    document.body.classList.toggle('sillycode-more-open', ui.moreMenuOpen);
    if (ui.moreMenuOpen) positionMoreMenu();
    else resetMoreMenuPosition();
}

function closeMoreMenu() {
    if (!ui) return;
    ui.moreMenuOpen = false;
    ui.moreMenuAnchor = null;
    setHidden(ui.els.moreMenu, true);
    resetMoreMenuPosition();
    setAttr(ui.els.actionMore, 'aria-expanded', 'false');
    setAttr(ui.els.panelMore, 'aria-expanded', 'false');
    document.body.classList.remove('sillycode-more-open');
}

function toggleTopMenu(key, button) {
    if (!ui) return;
    if (ui.activeMenu?.key === key) {
        closeTopMenu();
        return;
    }
    closeMoreMenu();
    buildTopMenuItems(key);
    ui.activeMenu = { key, button };
    setHidden(ui.els.topMenu, false);
    setAttr(button, 'aria-expanded', 'true');
    const rect = button.getBoundingClientRect();
    ui.els.topMenu.style.left = `${Math.max(4, Math.min(rect.left, window.innerWidth - 244))}px`;
    ui.els.topMenu.style.top = `${Math.round(rect.bottom)}px`;
}

function closeTopMenu() {
    if (!ui || !ui.activeMenu) return;
    setAttr(ui.activeMenu.button, 'aria-expanded', 'false');
    ui.activeMenu = null;
    setHidden(ui.els.topMenu, true);
}

function menuItems(ctx) {
    const hasChat = getChatLength(ctx) > 0;
    const chatId = ctx.getCurrentChatId?.() || '';
    const busy = !!ui?.generating;
    return {
        file: [
            { label: 'New chat', command: 'native-click', arg: '#option_start_new_chat' },
            { label: 'Manage chat files', command: 'native-click', arg: '#option_select_chat' },
            { label: 'Save chat', command: 'save-chat', disabled: !chatId },
            { separator: true },
            { label: 'Close chat', command: 'native-click', arg: '#option_close_chat', disabled: !chatId },
        ],
        edit: [
            { label: 'Edit last message', command: 'edit-last', disabled: !hasChat || busy },
            { label: 'Delete messages', command: 'native-click', arg: '#option_delete_mes', disabled: !hasChat || busy },
        ],
        selection: [
            { label: 'Select input text', command: 'select-input' },
            { label: 'Clear input', command: 'clear-input' },
            { label: 'Copy last reply', command: 'copy-last', disabled: !hasChat },
        ],
        view: [
            { label: 'Toggle Explorer', command: 'toggle-explorer' },
            { label: 'Toggle terminal', command: 'toggle-terminal' },
            { label: 'Color Theme…', command: 'theme-picker' },
            { label: 'Text Size…', command: 'fontsize-picker' },
            { label: 'Toggle fullscreen', command: 'toggle-fullscreen' },
        ],
        go: [
            { label: 'Search characters', command: 'search-characters' },
            { label: 'Toggle Explorer', command: 'toggle-explorer' },
            { separator: true },
            { label: 'AI Configuration', command: 'drawer', arg: 'presets' },
            { label: 'World Info', command: 'drawer', arg: 'world' },
            { label: 'Character Management', command: 'drawer', arg: 'characters' },
            { label: 'Extensions', command: 'drawer', arg: 'extensions' },
            { label: 'User Settings', command: 'drawer', arg: 'settings' },
            { label: 'API Connections', command: 'drawer', arg: 'api' },
        ],
        run: [
            { label: 'Continue', command: 'native-click', arg: '#option_continue', disabled: !hasChat || busy },
            { label: 'Stop generation', command: 'native-click', arg: '#mes_stop', disabled: !busy },
        ],
        terminal: [
            { label: 'Focus input', command: 'focus-input' },
            { label: 'Toggle terminal', command: 'toggle-terminal', disabled: isMobileLayout() },
            { label: 'Clear input', command: 'clear-input' },
        ],
        help: [
            { label: 'SillyTavern docs', command: 'open-docs' },
            { label: 'About SillyCode', command: 'about' },
        ],
    };
}

function buildTopMenuItems(key) {
    const ctx = getCtx();
    const definitions = menuItems(ctx)[key] ?? [];
    const menu = ui.els.topMenu;
    menu.replaceChildren();
    for (const definition of definitions) {
        if (definition.separator) {
            menu.append(createEl('div', 'sillycode-menu-separator'));
            continue;
        }
        const button = createEl('button', 'sillycode-menuitem');
        button.type = 'button';
        button.setAttribute('role', 'menuitem');
        button.dataset.command = definition.command;
        if (definition.arg !== undefined) button.dataset.arg = definition.arg;
        button.disabled = !!definition.disabled;
        button.append(createEl('span', 'sillycode-menuitem-label', tr(ctx, definition.label)));
        menu.append(button);
    }
}

async function runCommand(command, arg) {
    const ctx = getCtx();
    try {
        switch (command) {
            case 'native-click':
                clickNative(arg);
                break;
            case 'save-chat':
                await ctx.saveChat();
                break;
            case 'drawer':
                openNativeDrawer(arg);
                break;
            case 'select-input': {
                const textarea = getTextarea();
                if (textarea) {
                    textarea.focus();
                    textarea.select();
                }
                break;
            }
            case 'focus-input':
                focusInput();
                break;
            case 'clear-input':
                clearInput();
                break;
            case 'copy-last': {
                const messages = document.querySelectorAll('#chat > .mes');
                for (let index = messages.length - 1; index >= 0; index--) {
                    if (messages[index].getAttribute('is_user') !== 'true') {
                        messages[index].querySelector('.mes_copy')?.click();
                        break;
                    }
                }
                break;
            }
            case 'edit-last': {
                const messages = document.querySelectorAll('#chat > .mes');
                messages[messages.length - 1]?.querySelector('.mes_edit')?.click();
                break;
            }
            case 'toggle-explorer':
                toggleExplorer();
                break;
            case 'search-characters':
                openCharacterSearch();
                break;
            case 'toggle-terminal':
                toggleTerminal();
                break;
            case 'theme-picker':
                openThemeQuickPick();
                break;
            case 'fontsize-picker':
                openFontSizePicker();
                break;
            case 'toggle-fullscreen':
                if (document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
                break;
            case 'open-docs':
                window.open('https://docs.sillytavern.app/', '_blank', 'noopener');
                break;
            case 'about':
                openStatusView();
                break;
        }
    } catch (error) {
        console.warn('SillyCode: command failed.', command, error);
    }
}

/* ------------------------------------------------------------------ */
/* Explorer                                                           */
/* ------------------------------------------------------------------ */

function explorerRow({
    action,
    value,
    icon = '',
    iconClass = '',
    label,
    bold = false,
    muted = false,
    tag = '',
    tagClass = '',
    selected = false,
    dirty = false,
    folder = false,
    collapsed = false,
    level = 0,
    title = '',
}) {
    const isButton = !!action;
    const row = createEl(isButton ? 'button' : 'div', 'sillycode-tree-row');
    if (isButton) row.type = 'button';
    if (action) row.dataset.treeAction = action;
    if (value !== undefined) row.dataset.treeValue = String(value);
    if (title) row.title = title;
    if (selected) {
        row.classList.add('is-selected');
        row.setAttribute('aria-current', 'page');
    }
    if (folder) {
        row.classList.add('is-folder');
        row.setAttribute('aria-expanded', String(!collapsed));
    }
    if (level) row.style.setProperty('--sillycode-level', String(level));

    const chev = createEl('span', 'sillycode-chev', folder ? (collapsed ? '▸' : '▾') : '');
    chev.setAttribute('aria-hidden', 'true');
    row.append(chev);
    if (icon) row.append(createEl('span', `sillycode-ficon ${iconClass}`.trim(), icon));
    else if (folder) {
        const folderIcon = createEl('span', 'sillycode-folder-icon');
        folderIcon.append(createIcon(collapsed ? 'fa-folder' : 'fa-folder-open'));
        row.append(folderIcon);
    }
    row.append(createEl('span', `sillycode-tree-label${bold ? ' is-bold' : ''}${muted ? ' is-muted' : ''}`, label));
    if (tag !== '' && tag !== null && tag !== undefined) {
        row.append(createEl('span', `sillycode-tree-tag ${tagClass}`.trim(), String(tag)));
    }
    if (dirty) {
        const dot = createEl('span', 'sillycode-tree-dot');
        dot.dataset.dirtyDot = '';
        row.append(dot);
    }
    return row;
}

function renderWelcomeExplorer(ctx) {
    if (!ui) return;
    const tree = ui.els.explorerTree;
    const data = ui.explorer;
    const collapsed = data.collapsed;
    const section = key => !collapsed.has(key);
    const fragment = document.createDocumentFragment();
    const scrollTop = tree.scrollTop;

    fragment.append(explorerRow({
        action: 'characters',
        label: HOME_BRAND,
        bold: true,
        title: tr(ctx, 'Character Management'),
    }));
    fragment.append(explorerRow({
        action: 'welcome-home',
        label: tr(ctx, 'Welcome'),
        selected: true,
        title: tr(ctx, 'Welcome'),
    }));

    const recentRows = [...document.querySelectorAll('#chat .welcomePanel .recentChat')];
    fragment.append(explorerRow({
        action: 'folder',
        value: 'welcome-recent',
        label: tr(ctx, 'Recent chats'),
        tag: recentRows.length ? String(recentRows.length) : '',
        folder: true,
        collapsed: !section('welcome-recent'),
    }));
    if (section('welcome-recent')) {
        if (recentRows.length) {
            for (let index = 0; index < recentRows.length; index += 1) {
                const row = recentRows[index];
                const label = (row.querySelector('.chatName')?.textContent ?? '').replace(/\s+/g, ' ').trim()
                    || row.getAttribute('data-file') || tr(ctx, 'Untitled');
                fragment.append(explorerRow({ action: 'welcome-chat', value: index, icon: 'M', iconClass: 'md', label, muted: true }));
            }
        } else {
            fragment.append(explorerRow({ label: tr(ctx, 'No recent chats yet'), muted: true }));
        }
    }

    const characters = Array.isArray(ctx.characters) ? ctx.characters : [];
    fragment.append(explorerRow({
        action: 'folder',
        value: 'welcome-characters',
        label: tr(ctx, 'Home characters'),
        tag: characters.length ? String(characters.length) : '',
        folder: true,
        collapsed: !section('welcome-characters'),
    }));
    if (section('welcome-characters')) {
        if (characters.length) {
            for (let index = 0; index < characters.length; index += 1) {
                const character = characters[index];
                if (character?.name) {
                    fragment.append(explorerRow({ action: 'welcome-character', value: index, label: String(character.name) }));
                }
            }
        } else {
            fragment.append(explorerRow({ label: tr(ctx, 'No characters'), muted: true }));
        }
    }

    fragment.append(explorerRow({
        action: 'folder',
        value: 'lore',
        label: tr(ctx, 'World Info'),
        tag: data.worlds.length ? String(data.worlds.length) : '',
        folder: true,
        collapsed: !section('lore'),
    }));
    if (section('lore')) {
        if (data.worlds.length) {
            for (const name of data.worlds) {
                fragment.append(explorerRow({ action: 'world', value: name, icon: '§', iconClass: 'lore', label: `${name}.lore`, title: tr(ctx, 'World Info') }));
            }
        } else {
            fragment.append(explorerRow({ label: '—', muted: true }));
        }
    }

    fragment.append(explorerRow({
        action: 'folder',
        value: 'presets',
        label: tr(ctx, 'presets'),
        tag: data.presets.length ? String(data.presets.length) : '',
        folder: true,
        collapsed: !section('presets'),
    }));
    if (section('presets')) {
        if (data.presets.length) {
            for (const name of data.presets) {
                fragment.append(explorerRow({ action: 'preset', value: name, icon: 'M', iconClass: 'md', label: `${name}.md`, muted: name !== getPresetName(ctx), title: tr(ctx, 'Current preset') }));
            }
        } else {
            fragment.append(explorerRow({ label: getPresetName(ctx) || '—', muted: true }));
        }
    }

    fragment.append(explorerRow({
        action: 'folder',
        value: 'extensions',
        label: tr(ctx, 'Home extensions'),
        tag: data.extensions.length ? String(data.extensions.length) : '',
        folder: true,
        collapsed: !section('extensions'),
    }));
    if (section('extensions')) {
        if (data.extensions.length) {
            for (const name of data.extensions) {
                fragment.append(explorerRow({ action: 'extension', value: name, icon: 'E', iconClass: 'ext', label: name, muted: true, title: tr(ctx, 'Extensions') }));
            }
        } else {
                fragment.append(explorerRow({ action: 'extension', value: '', icon: 'E', iconClass: 'ext', label: tr(ctx, 'Home extensions'), title: tr(ctx, 'Extensions') }));
        }
    }

    tree.replaceChildren(fragment);
    tree.scrollTop = scrollTop;
    updateExplorerDirty();
}

function renderExplorer() {
    if (!ui) return;
    const ctx = getCtx();
    if (ui.welcome) {
        renderWelcomeExplorer(ctx);
        return;
    }
    const tree = ui.els.explorerTree;
    const data = ui.explorer;
    const collapsed = data.collapsed;
    const charName = data.charName || getCharacterName(ctx) || 'SillyTavern';
    const chatId = data.chatId;
    const file = `${chatId || tr(ctx, 'Untitled')}.md`;
    const dirtyMark = isDraftDirty();
    const fragment = document.createDocumentFragment();

    const scrollTop = tree.scrollTop;
    const section = key => !collapsed.has(key);

    fragment.append(explorerRow({
        action: 'characters',
        label: charName,
        bold: true,
        tag: chatId || '',
        tagClass: 'tag-plain',
        dirty: true,
        title: tr(ctx, 'Character Management'),
    }));

    fragment.append(explorerRow({
        action: 'folder',
        value: 'chats',
        label: tr(ctx, 'chats'),
        tag: data.chats.length ? String(data.chats.length) : '',
        folder: true,
        collapsed: !section('chats'),
    }));
    if (section('chats')) {
        fragment.append(explorerRow({
            action: 'chat',
            value: chatId,
            icon: 'M',
            iconClass: 'md',
            label: file,
            bold: true,
            selected: true,
            tag: dirtyMark ? tr(ctx, 'Unsaved') : '',
            tagClass: 'tag-orange',
            dirty: dirtyMark,
        }));
        fragment.append(explorerRow({ action: 'characters', icon: 'Y', iconClass: 'yaml', label: tr(ctx, 'character.yaml'), title: tr(ctx, 'Character settings') }));
        fragment.append(explorerRow({ action: 'state-json', icon: '{ }', iconClass: 'json', label: tr(ctx, 'state.json'), title: tr(ctx, 'Chat state'), dirty: dirtyMark }));
        const others = data.chats.filter(name => name !== chatId);
        for (const name of others) {
            fragment.append(explorerRow({ action: 'chat', value: name, icon: 'M', iconClass: 'md', label: `${name}.md`, muted: true }));
        }
        if (!data.chats.length) {
            fragment.append(explorerRow({ label: '—', muted: true }));
        }
    }

    fragment.append(explorerRow({
        action: 'folder',
        value: 'lore',
        label: 'lore',
        tag: data.worlds.length ? String(data.worlds.length) : '',
        folder: true,
        collapsed: !section('lore'),
    }));
    if (section('lore')) {
        if (data.worlds.length) {
            for (const name of data.worlds) {
                fragment.append(explorerRow({ action: 'world', value: name, icon: '§', iconClass: 'lore', label: `${name}.lore`, title: tr(ctx, 'World Info') }));
            }
        } else {
            fragment.append(explorerRow({ label: '—', muted: true }));
        }
    }

    fragment.append(explorerRow({
        action: 'folder',
        value: 'presets',
        label: tr(ctx, 'presets'),
        tag: data.presets.length ? String(data.presets.length) : '',
        folder: true,
        collapsed: !section('presets'),
    }));
    if (section('presets')) {
        if (data.presets.length) {
            for (const name of data.presets) {
                fragment.append(explorerRow({ action: 'preset', value: name, icon: 'M', iconClass: 'md', label: `${name}.md`, muted: name !== getPresetName(ctx), title: tr(ctx, 'Current preset') }));
            }
        } else {
            fragment.append(explorerRow({ label: getPresetName(ctx) || '—', muted: true }));
        }
    }

    fragment.append(explorerRow({
        action: 'folder',
        value: 'extensions',
        label: tr(ctx, 'extensions'),
        tag: data.extensions.length ? String(data.extensions.length) : '',
        folder: true,
        collapsed: !section('extensions'),
    }));
    if (section('extensions')) {
        if (data.extensions.length) {
            for (const name of data.extensions) {
                fragment.append(explorerRow({ action: 'extension', value: name, icon: 'E', iconClass: 'ext', label: name, muted: true, title: tr(ctx, 'Extensions') }));
            }
        } else {
            fragment.append(explorerRow({ action: 'extension', value: '', icon: 'E', iconClass: 'ext', label: tr(ctx, 'Extensions'), title: tr(ctx, 'Extensions') }));
        }
    }

    tree.replaceChildren(fragment);
    tree.scrollTop = scrollTop;
    updateExplorerDirty();
}

function folderCollapsed(key) {
    return ui.explorer.collapsed.has(key);
}

function updateExplorerDirty() {
    if (!ui) return;
    const dirty = isDraftDirty();
    for (const node of ui.els.explorerTree.querySelectorAll('[data-dirty-dot]')) {
        node.hidden = !dirty;
    }
    const chatRow = ui.els.explorerTree.querySelector(`[data-tree-action="chat"][data-tree-value="${CSS.escape(ui.explorer.chatId ?? '')}"]`);
    if (chatRow) {
        const tag = chatRow.querySelector('.sillycode-tree-tag');
        if (tag) {
            tag.textContent = dirty ? tr(getCtx(), 'Unsaved') : '';
            tag.classList.toggle('tag-orange', dirty);
        }
    }
}

async function refreshExplorer({ forceChats = false } = {}) {
    if (!ui) return;
    const ctx = getCtx();
    const seq = ++ui.explorer.seq;
    const character = ctx.characterId !== undefined ? ctx.characters?.[ctx.characterId] : null;
    const data = ui.explorer;
    data.charName = getCharacterName(ctx);
    data.chatId = ctx.getCurrentChatId?.() || '';
    data.worlds = ctx.getWorldInfoNames?.() ?? [];
    data.presets = getPresetNames(ctx);

    if (!data.extensionsLoaded) {
        data.extensionsLoaded = true;
        try {
            const response = await fetch('/api/extensions/discover');
            if (response.ok) {
                const list = await response.json();
                if (ui?.explorer.seq === seq) {
                    ui.explorer.extensions = list.map(item => String(item.name).replace(/^third-party\//, ''));
                }
            }
        } catch {
            // The extensions folder still links to the native Extensions panel.
        }
    }

    if (!ctx.groupId && character?.avatar) {
        const key = character.avatar;
        if (forceChats || data.chatsKey !== key || !data.chats.length) {
            try {
                const response = await fetch('/api/characters/chats', {
                    method: 'POST',
                    headers: ctx.getRequestHeaders(),
                    body: JSON.stringify({ avatar_url: character.avatar, simple: true }),
                });
                if (response.ok) {
                    const result = await response.json();
                    const chats = Object.values(result)
                        .map(item => String(item?.file_name ?? '').replace(/\.jsonl$/i, ''))
                        .filter(Boolean);
                    if (!ui || ui.explorer.seq !== seq) return;
                    ui.explorer.chats = chats;
                    ui.explorer.chatsKey = key;
                }
            } catch {
                // Keep showing the current chat row even when the list fails.
            }
        }
    } else if (ctx.groupId) {
        data.chats = data.chatId ? [data.chatId] : [];
        data.chatsKey = `group:${ctx.groupId}`;
    } else {
        data.chats = [];
        data.chatsKey = '';
    }

    if (!ui || ui.explorer.seq !== seq) return;
    renderExplorer();
}

function scheduleExplorerRefresh(forceChats = false) {
    if (!ui) return;
    if (forceChats) ui.explorerForceChats = true;
    if (ui.explorerRaf) return;
    ui.explorerRaf = requestAnimationFrame(() => {
        if (!ui) return;
        ui.explorerRaf = 0;
        clearTimeout(ui.explorerTimer);
        ui.explorerTimer = setTimeout(() => {
            if (!ui) return;
            ui.explorerTimer = 0;
            const force = ui.explorerForceChats;
            ui.explorerForceChats = false;
            void refreshExplorer({ forceChats: force });
        }, 60);
    });
}

async function handleTreeAction(action, value) {
    if (!ui) return;
    const ctx = getCtx();
    try {
        switch (action) {
            case 'folder':
                if (ui.explorer.collapsed.has(value)) ui.explorer.collapsed.delete(value);
                else ui.explorer.collapsed.add(value);
                renderExplorer();
                break;
            case 'welcome-home':
                closeExplorerOnMobile();
                document.querySelector('#chat')?.scrollTo?.({ top: 0 });
                break;
            case 'welcome-chat': {
                closeExplorerOnMobile();
                const recent = document.querySelectorAll('#chat .welcomePanel .recentChat')[Number(value)];
                if (recent instanceof HTMLElement) recent.click();
                break;
            }
            case 'welcome-character':
                closeExplorerOnMobile();
                if (typeof ctx.selectCharacterById === 'function') await ctx.selectCharacterById(Number(value));
                break;
            case 'chat':
                closeExplorerOnMobile();
                if (value && value !== ui.explorer.chatId) await ctx.openCharacterChat(value);
                focusInput();
                break;
            case 'characters':
                openNativeDrawer('characters');
                break;
            case 'state-json':
                closeExplorerOnMobile();
                openStatusView();
                break;
            case 'world':
                openNativeWorld(value);
                break;
            case 'preset':
                selectNativePreset(value);
                closeExplorerOnMobile();
                break;
            case 'extension':
                openNativeDrawer('extensions');
                break;
        }
    } catch (error) {
        console.warn('SillyCode: explorer action failed.', action, error);
    }
}

/* ------------------------------------------------------------------ */
/* Status view (状态.json)                                             */
/* ------------------------------------------------------------------ */

function buildStatusSnapshot() {
    const ctx = getCtx();
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    const chatId = ctx.getCurrentChatId?.() || '';
    return {
        file: `${chatId || tr(ctx, 'Untitled')}.md`,
        character: getCharacterName(ctx) || null,
        chatFile: chatId || null,
        floor: chat.length,
        preset: getPresetName(ctx) || null,
        lore: getCurrentLoreName(ctx) || null,
        theme: ui?.colorTheme === 'dark' ? 'Dark+' : 'Light+',
        generating: !!ui?.generating,
        tokens: ui?.tokens ?? null,
        renderedFloors: document.querySelectorAll('#chat > .mes').length,
        messages: {
            user: chat.filter(message => message?.is_user).length,
            assistant: chat.filter(message => message && !message.is_user && !message.is_system).length,
            system: chat.filter(message => message?.is_system).length,
        },
        viewport: { width: window.innerWidth, height: window.innerHeight, layout: isMobileLayout() ? 'mobile' : 'desktop' },
        version: `SillyCode ${APP_VERSION}`,
    };
}

function renderStatusView() {
    if (!ui || !ui.els.statusPre) return;
    ui.els.statusPre.textContent = JSON.stringify(buildStatusSnapshot(), null, 2);
}

function openStatusView() {
    if (!ui) return;
    closeTopMenu();
    closeMoreMenu();
    renderStatusView();
    setHidden(ui.els.statusView, false);
    ui.statusViewOpen = true;
    document.body.classList.add('sillycode-statusview-open');
    try {
        ui.els.statusViewClose.focus({ preventScroll: true });
    } catch {
        // Focus is best-effort.
    }
}

function closeStatusView() {
    if (!ui || !ui.statusViewOpen) return;
    ui.statusViewOpen = false;
    setHidden(ui.els.statusView, true);
    document.body.classList.remove('sillycode-statusview-open');
}

/* ------------------------------------------------------------------ */
/* Explorer / minimap / panel rendering                               */
/* ------------------------------------------------------------------ */

function renderTokens() {
    if (!ui) return;
    if (ui.welcome) {
        setText(ui.els.tokens, 'Σ 0');
        return;
    }
    const tokens = ui.tokens;
    setText(ui.els.tokens, tokens === undefined ? 'Σ …' : tokens === null ? 'Σ —' : `Σ ${tokens}`);
}

function updateColumn() {
    if (!ui) return;
    if (ui.welcome) {
        setText(ui.els.col, 'Col —');
        return;
    }
    const textarea = getTextarea();
    let column = 1;
    if (textarea) {
        const position = typeof textarea.selectionStart === 'number' ? textarea.selectionStart : 0;
        const before = textarea.value.slice(0, position);
        column = position - before.lastIndexOf('\n');
    }
    setText(ui.els.col, `Col ${column}`);
}

function updateDirtyDot() {
    if (!ui) return;
    const dirty = isDraftDirty();
    setHidden(ui.els.titleDot, !dirty);
    setHidden(ui.els.tabChatDot, !dirty);
    updateExplorerDirty();
}

function renderTerminal(ctx, relPath) {
    if (!ui) return;
    if (ui.welcome) return;
    const t = ctx.t;
    let glyph = '✓';
    let message = '';
    let state = 'idle';

    switch (ui.term.kind) {
        case 'generating':
            glyph = '⏺';
            message = t`Generating reply…`;
            state = 'working';
            break;
        case 'saved':
            glyph = '✓';
            message = t`Saved ${relPath} · +${ui.term.delta}`;
            state = 'ok';
            break;
        case 'updated':
            glyph = '✓';
            message = t`Saved ${relPath}`;
            state = 'ok';
            break;
        case 'stopped':
            glyph = '■';
            message = t`Generation stopped`;
            state = 'stopped';
            break;
        case 'opened':
            glyph = '✓';
            message = t`Opened ${relPath}`;
            state = 'ok';
            break;
        default:
            glyph = '✓';
            message = t`Ready`;
            state = 'idle';
            break;
    }

    if (message && message !== ui.lastTermMessage) {
        ui.lastTermMessage = message;
        ui.outputLog.push({ glyph, text: message, state });
        if (ui.outputLog.length > 12) ui.outputLog.shift();
    }

    setText(ui.els.termGlyph, glyph);
    setText(ui.els.termMsg, message);
    setAttr(ui.els.termLog, 'data-state', state);
}

function renderPanelPanes(ctx) {
    if (!ui) return;
    const problems = getProblemItems(ctx);
    setText(ui.els.problemBadge, String(problems.length));
    setText(ui.els.problemsStatus.lastElementChild, String(problems.length));
    if (ui.panelMode === 'problems') {
        ui.els.problemsList.replaceChildren();
        if (problems.length) {
            for (const problem of problems) {
                ui.els.problemsList.append(createEl('div', 'sillycode-problem-item', `⊗ ${problem}`));
            }
        } else {
            ui.els.problemsList.append(createEl('div', 'sillycode-pane-empty', tr(ctx, 'No problems detected')));
        }
    } else if (ui.panelMode === 'output') {
        ui.els.outputList.replaceChildren();
        if (ui.outputLog.length) {
            for (const entry of ui.outputLog) {
                const line = createEl('div', 'sillycode-pane-line');
                line.append(createEl('span', 'sillycode-pane-glyph', entry.glyph), createEl('span', 'sillycode-pane-text', entry.text));
                ui.els.outputList.append(line);
            }
        } else {
            ui.els.outputList.append(createEl('div', 'sillycode-pane-empty', tr(ctx, 'No output yet')));
        }
    } else if (ui.panelMode === 'debug') {
        const chat = ctx.chat ?? [];
        const lines = [
            `theme    ${ui.colorTheme === 'dark' ? 'Dark+' : 'Light+'}`,
            `viewport ${window.innerWidth}×${window.innerHeight} ${isMobileLayout() ? 'mobile' : 'desktop'}`,
            `floor    ${chat.length} · rendered ${document.querySelectorAll('#chat > .mes').length}`,
            `tokens   ${ui.tokens === undefined ? 'pending' : ui.tokens === null ? 'unavailable' : ui.tokens}`,
            `state    ${ui.generating ? 'generating' : 'idle'} · panel ${ui.panelMode}`,
        ];
        setText(ui.els.debugPre, lines.join('\n'));
    }
}

function setPanelMode(key) {
    if (!ui) return;
    if (!['problems', 'output', 'debug', 'terminal'].includes(key)) return;
    ui.panelMode = key;
    ui.els.term.dataset.panel = key;
    for (const [name, button] of Object.entries(ui.els.panelButtons)) {
        const on = name === key;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', String(on));
    }
    renderPanelPanes(getCtx());
}

function scheduleMinimapRender(force = false) {
    if (!ui) return;
    if (force) ui.minimapKey = '';
    if (ui.minimapRaf) return;
    ui.minimapRaf = requestAnimationFrame(() => {
        if (!ui) return;
        ui.minimapRaf = 0;
        renderMinimap();
    });
}

function readCssColor(name, fallback) {
    const value = getComputedStyle(document.body).getPropertyValue(name).trim();
    return value || fallback;
}

function renderMinimap() {
    if (!ui) return;
    const canvas = ui.els.minimapCanvas;
    const minimap = ui.els.minimap;
    if (!canvas || !minimap) return;
    const rect = minimap.getBoundingClientRect();
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);
    if (width < 2 || height < 2) return;
    const ctx = getCtx();
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    const last = chat[chat.length - 1];
    const key = `${ui.colorTheme}|${width}x${height}|${chat.length}|${last?.mes?.length ?? 0}|${last?.swipe_id ?? 0}`;
    if (key === ui.minimapKey) {
        updateMinimapViewport();
        return;
    }
    ui.minimapKey = key;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);

    const narrow = width < 32;
    const left = narrow ? 2 : 9;
    const right = narrow ? 2 : 8;
    const top = narrow ? 4 : 8;
    const bottom = narrow ? 2 : 8;
    const usableWidth = Math.max(2, width - left - right);
    const colors = {
        assistant: readCssColor('--sillycode-minimap-text', '#9cdcfe'),
        user: readCssColor('--sillycode-minimap-user', '#9dbe8a'),
        add: readCssColor('--sillycode-minimap-add', '#2ea043'),
    };

    const latestAssistant = (() => {
        for (let index = chat.length - 1; index >= 0; index--) {
            const message = chat[index];
            if (message && !message.is_user && !message.is_system) return index;
        }
        return -1;
    })();

    const descriptors = [];
    let totalLines = 0;
    for (let index = 0; index < chat.length; index++) {
        const message = chat[index];
        const text = typeof message?.mes === 'string' ? message.mes : '';
        const lines = Math.max(1, Math.min(5, Math.ceil(text.length / (narrow ? 16 : 72))));
        const kind = index === latestAssistant ? 'add' : message?.is_user ? 'user' : 'assistant';
        descriptors.push({ lines, kind, index });
        totalLines += lines;
    }
    if (!totalLines) {
        updateMinimapViewport();
        return;
    }

    const unit = Math.min(3.2, Math.max(0.55, (height - top - bottom) / totalLines));
    const barHeight = Math.max(0.8, Math.min(2.2, unit * 0.62));
    let y = top;
    for (const descriptor of descriptors) {
        context.fillStyle = colors[descriptor.kind];
        context.globalAlpha = descriptor.kind === 'add' ? 0.95 : 0.8;
        for (let line = 0; line < descriptor.lines; line++) {
            const seed = ((descriptor.index * 37 + line * 19) % 50) / 100;
            const barWidth = usableWidth * (0.45 + seed * 0.55);
            context.fillRect(left, y, barWidth, barHeight);
            y += unit;
        }
    }
    context.globalAlpha = 1;
    updateMinimapViewport();
}

function updateMinimapViewport() {
    if (!ui) return;
    const chat = document.querySelector('#chat');
    const viewport = ui.els.minimapViewport;
    if (!chat || !viewport) return;
    const maxScroll = Math.max(1, chat.scrollHeight - chat.clientHeight);
    const ratio = Math.min(1, Math.max(0, chat.scrollTop / maxScroll));
    const visibleRatio = Math.min(1, Math.max(0.08, chat.clientHeight / Math.max(1, chat.scrollHeight)));
    viewport.style.top = `${ratio * (1 - visibleRatio) * 100}%`;
    viewport.style.height = `${visibleRatio * 100}%`;
}

function scheduleMinimapViewport() {
    if (!ui || ui.minimapViewportRaf) return;
    ui.minimapViewportRaf = requestAnimationFrame(() => {
        if (!ui) return;
        ui.minimapViewportRaf = 0;
        updateMinimapViewport();
    });
}

/* ------------------------------------------------------------------ */
/* Sync                                                               */
/* ------------------------------------------------------------------ */

function sync() {
    if (!ui) return;
    const ctx = getCtx();
    const t = ctx.t;
    const chatId = ctx.getCurrentChatId?.() || '';
    const file = `${chatId || t`Untitled`}.md`;
    const charName = getCharacterName(ctx);
    const presetName = getPresetName(ctx);
    const floor = getChatLength(ctx);
    const relPath = `chats/${charName || '—'}/${file}`;
    const els = ui.els;
    ensureComposerMenuPlacement(ctx);
    const welcome = syncWelcomeMode(ctx);

    if (welcome) {
        const welcomeLabel = tr(ctx, 'Welcome');
        setText(els.titleFile, welcomeLabel);
        setText(els.titleSep1, '—');
        setText(els.titleChar, HOME_BRAND);
        setHidden(els.titleSep1, false);
        setHidden(els.titleChar, false);
        setHidden(els.titleDot, true);
        setText(els.tbCenter, `${welcomeLabel} — ${HOME_BRAND}`);
        els.tbCenter.title = `${welcomeLabel} — ${HOME_BRAND}`;

        els.tabWelcome.classList.add('is-active');
        els.tabWelcome.setAttribute('aria-selected', 'true');
        els.tabChat.classList.remove('is-active');
        els.tabChatMain.setAttribute('aria-selected', 'false');
        for (const tab of [els.tabChat, els.tabCharacter, els.tabState]) setHidden(tab, true);
        setHidden(els.crumb, true);

        setText(els.termPreset, presetName || '—');
        setText(els.termFloor, '');
        renderPanelPanes(ctx);
        setText(els.branch, tr(ctx, 'No chat open'));
        setText(els.preset, presetName || '—');
        setText(els.ln, 'Ln —');
        updateColumn();
        renderTokens();
        updateDirtyDot();
    } else {
        setText(els.titleFile, file);
        setText(els.titleSep1, '·');
        setText(els.titleChar, charName);
        setHidden(els.titleSep1, !charName);
        setHidden(els.titleChar, !charName);
        setText(els.tbCenter, `${file} — ${charName || '—'}`);
        els.tbCenter.title = `${file} — ${charName || '—'}`;

        els.tabWelcome.classList.remove('is-active');
        els.tabWelcome.setAttribute('aria-selected', 'false');
        els.tabChat.classList.add('is-active');
        els.tabChatMain.setAttribute('aria-selected', 'true');
        for (const tab of [els.tabChat, els.tabCharacter, els.tabState]) setHidden(tab, false);
        setHidden(els.crumb, false);

        setText(els.tabChatFile, file);
        setAttr(els.tabChatFile, 'title', file);
        setText(els.crumbChar, charName || 'SillyTavern');
        setText(els.crumbFile, file);
        setText(els.crumbFloor, t`Floor ${floor}`);

        setText(els.termPreset, presetName || '—');
        setText(els.termFloor, t`Floor ${floor}`);
        renderTerminal(ctx, relPath);
        renderPanelPanes(ctx);

        setText(els.branch, chatId || '—');
        setText(els.preset, presetName || '—');
        setText(els.ln, `Ln ${floor}`);
        updateColumn();
        renderTokens();
        updateDirtyDot();
    }

    if (ui.lastChatId !== chatId) {
        document.querySelectorAll('#chat .mes.sillycode-latest').forEach(node => node.classList.remove('sillycode-latest'));
        ui.latest = null;
        ui.lastChatId = chatId;
    }

    // The native mesid is the real chat index. It stays right when old messages
    // are collapsed behind "Show more messages", which a CSS counter cannot do.
    for (const node of document.querySelectorAll('#chat > .mes[mesid]')) {
        const line = String(Number(node.getAttribute('mesid')) + 1);
        if (node.getAttribute('data-sillycode-line') !== line) node.setAttribute('data-sillycode-line', line);
    }

    const latest = findLatestAssistant();
    if (latest !== ui.latest) {
        ui.latest?.classList.remove('sillycode-latest');
        if (latest && !latest.classList.contains('sillycode-latest')) latest.classList.add('sillycode-latest');
        ui.latest = latest;
    }

    if (latest) {
        setText(els.chip, t`+1 floor · Applied`);
        setHidden(els.chip, false);
    } else {
        setHidden(els.chip, true);
    }

    renderVersionRow();
    settleChatAtLatest(ctx);
    if (ui.statusViewOpen) renderStatusView();
    scheduleMinimapRender();
}

/* ------------------------------------------------------------------ */
/* Public events                                                      */
/* ------------------------------------------------------------------ */

function handleMessageChanged() {
    if (!ui) return;
    scheduleSync();
    scheduleTokenCount();
}

function handleChatChanged(type) {
    if (!ui) return;
    const ctx = getCtx();
    if (type === ctx.eventTypes.CHAT_CHANGED
        || type === ctx.eventTypes.CHAT_LOADED
        || type === ctx.eventTypes.CHAT_CREATED) {
        const chatId = ctx.getCurrentChatId?.() || '';
        ui.chatScrollTarget = chatId || null;
    }
    ui.lastChatId = undefined;
    ui.latest = null;
    ui.term = { kind: 'opened' };
    ui.tokens = undefined;
    scheduleSync();
    scheduleTokenCount();
    scheduleExplorerRefresh(true);
}

function handleConfigChanged() {
    if (!ui) return;
    syncUserMainTextColor();
    scheduleSync();
    scheduleExplorerRefresh(false);
}

function handleReady() {
    if (!ui) return;
    const chatId = getCtx().getCurrentChatId?.() || '';
    if (chatId) ui.chatScrollTarget = chatId;
    syncUserMainTextColor();
    scheduleSync();
    scheduleTokenCount(150);
    scheduleExplorerRefresh(true);
}

function handleGenerationStarted(type, options, dryRun) {
    if (!ui || dryRun) return;
    if (type === 'quiet') return;
    if (options?.quiet_prompt && !options?.quietToLoud) return;
    ui.generating = true;
    ui.justStopped = false;
    const chat = getCtx().chat;
    ui.genStartFloor = getChatLength(getCtx());
    ui.genStartLastText = Array.isArray(chat) && chat.length ? String(chat[chat.length - 1]?.mes ?? '') : '';
    ui.term = { kind: 'generating' };
    watchGeneration();
    scheduleSync();
}

function handleGenerationEnded() {
    if (!ui || !ui.generating) return;
    finishGeneration();
}

/*
 * SillyTavern emits GENERATION_ENDED only when the stop button disappears.
 * A request rejected before the stop button is shown (for example with no API
 * connection) never emits it, so a watchdog runs only while we believe a
 * generation is active and checks the public isGenerating() flag.
 */
function watchGeneration() {
    if (!ui || !ui.generating) return;
    clearTimeout(ui.watchTimer);
    ui.watchTimer = setTimeout(() => {
        if (!ui) return;
        ui.watchTimer = 0;
        if (!ui.generating) return;
        const ctx = getCtx();
        const busy = typeof ctx.isGenerating === 'function' ? ctx.isGenerating() : true;
        if (busy) {
            // A streaming reply joins the DOM before its final MESSAGE_RECEIVED
            // event. Reflect the latest message while a generation is active.
            scheduleSync();
            watchGeneration();
            return;
        }
        finishGeneration();
    }, 350);
}

function finishGeneration() {
    if (!ui || !ui.generating) return;
    ui.generating = false;
    clearTimeout(ui.watchTimer);
    ui.watchTimer = 0;

    if (ui.justStopped) {
        ui.justStopped = false;
    } else {
        const chat = getCtx().chat ?? [];
        const delta = getChatLength(getCtx()) - ui.genStartFloor;
        const lastText = chat.length ? String(chat[chat.length - 1]?.mes ?? '') : '';
        if (delta > 0) {
            ui.term = { kind: 'saved', delta };
        } else if (lastText !== ui.genStartLastText) {
            ui.term = { kind: 'updated' };
        } else {
            // Nothing was written: the request failed before reaching the API.
            ui.term = { kind: 'stopped' };
        }
    }
    scheduleSync();
    scheduleTokenCount();
}

function handleGenerationStopped() {
    if (!ui || !ui.generating) return;
    ui.generating = false;
    ui.justStopped = true;
    clearTimeout(ui.watchTimer);
    ui.watchTimer = 0;
    ui.term = { kind: 'stopped' };
    scheduleSync();
    scheduleTokenCount();
}

function scheduleSync() {
    if (!ui || ui.rafId) return;
    ui.rafId = requestAnimationFrame(() => {
        if (!ui) return;
        ui.rafId = 0;
        sync();
    });
}

function scheduleTokenCount(delay = 450) {
    if (!ui) return;
    clearTimeout(ui.tokenTimer);
    ui.tokenTimer = setTimeout(() => {
        if (!ui) return;
        ui.tokenTimer = 0;
        void updateTokenCount();
    }, delay);
}

async function updateTokenCount() {
    const current = ui;
    if (!current) return;
    const ctx = getCtx();
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    const seq = ++current.tokenSeq;

    if (current.welcome) {
        current.tokens = 0;
        renderTokens();
        return;
    }

    if (!chat.length) {
        current.tokens = 0;
        renderTokens();
        return;
    }

    // Native per-message counters, when enabled, avoid another tokenizer call.
    const cachedCounts = chat.map(message => Number(message?.extra?.token_count));
    if (cachedCounts.every(count => Number.isFinite(count) && count > 0)) {
        current.tokens = cachedCounts.reduce((total, count) => total + count, 0);
        renderTokens();
        return;
    }

    const text = chat.map(message => (typeof message?.mes === 'string' ? message.mes : '')).filter(Boolean).join('\n');
    if (!text) {
        current.tokens = 0;
        renderTokens();
        return;
    }

    try {
        const count = await ctx.getTokenCountAsync(text, 0);
        if (ui !== current || seq !== current.tokenSeq) return;
        current.tokens = Number.isFinite(count) ? Math.round(count) : null;
    } catch {
        if (ui !== current || seq !== current.tokenSeq) return;
        current.tokens = null;
    }
    renderTokens();
    renderPanelPanes(getCtx());
}

/* ------------------------------------------------------------------ */
/* Input, resize and keyboard                                         */
/* ------------------------------------------------------------------ */

function handleResize() {
    if (!ui || ui.resizeRaf) return;
    ui.resizeRaf = requestAnimationFrame(() => {
        if (!ui) return;
        ui.resizeRaf = 0;
        updateExplorerAria();
        updateTerminalAria();
        sync();
        updateFontSizePicker();
        if (ui.moreMenuOpen) positionMoreMenu();
        scheduleMinimapRender(true);
    });
}

function closeOpenMessageActions() {
    for (const buttons of document.querySelectorAll('#chat .extraMesButtons.sillycode-actions-open')) {
        buttons.classList.remove('sillycode-actions-open');
        const hint = buttons.parentElement?.querySelector('.extraMesButtonsHint');
        if (hint instanceof HTMLElement) hint.setAttribute('aria-expanded', 'false');
    }
}

function handleMessageActionsClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const hint = target.closest('#chat .extraMesButtonsHint');
    if (hint) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const buttons = hint.parentElement?.querySelector(':scope > .extraMesButtons');
        if (!(buttons instanceof HTMLElement)) return;
        const isOpen = buttons.classList.contains('sillycode-actions-open');
        closeOpenMessageActions();
        if (!isOpen) {
            buttons.classList.add('sillycode-actions-open');
            hint.setAttribute('aria-expanded', 'true');
        }
        return;
    }
    if (!target.closest('#chat .extraMesButtons, #chat .extraMesButtonsHint')) closeOpenMessageActions();
}

function handleDocumentClick(event) {
    if (!ui) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (ui.activeMenu && !target.closest('#sillycode-topmenu') && !target.closest('.sillycode-menubtn')) {
        closeTopMenu();
    }
    if (ui.moreMenuOpen && !target.closest('#sillycode-moremenu') && !target.closest('.sillycode-more-button')) {
        closeMoreMenu();
    }
    if (ui.quickPickOpen && !target.closest('.sillycode-quickpick-panel')) {
        if (target.closest('[data-overlay-close="quickpick"]') || target.id === 'sillycode-quickpick') closeThemeQuickPick();
    }
    if (ui.fontSizeOpen && !target.closest('.sillycode-fontsize-panel')) {
        if (target.closest('[data-overlay-close="fontsize"]') || target.id === 'sillycode-fontsize') closeFontSizePicker();
    }
    if (ui.statusViewOpen && !target.closest('.sillycode-statusview-panel')) {
        if (target.closest('[data-overlay-close="statusview"]') || target.id === 'sillycode-statusview') closeStatusView();
    }
    if (!target.closest('.sillycode-recent-more') && !target.closest('.recentChat .chatActions')) {
        closeRecentActions();
    }
}

function handleDocumentKeydown(event) {
    if (!ui) return;
    const key = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;
    if (event.key === 'Escape') closeRecentActions();

    if (ui.fontSizeOpen && event.key === 'Escape') {
        event.preventDefault();
        closeFontSizePicker();
        return;
    }

    if (ui.quickPickOpen) {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeThemeQuickPick();
            return;
        }
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            moveQuickPick(1);
            return;
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            moveQuickPick(-1);
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            const visible = ui.qpItems.filter(item => !item.el.hidden);
            const chosen = visible[ui.quickPickIndex];
            if (chosen) selectQuickPick(chosen.value);
            return;
        }
    }

    if (modifier && !event.altKey && !event.shiftKey && key === 'k') {
        ui.chordAt = performance.now();
        event.preventDefault();
        return;
    }
    if (modifier && !event.altKey && !event.shiftKey && key === 't') {
        if (ui.chordAt && performance.now() - ui.chordAt < 1500) {
            ui.chordAt = 0;
            event.preventDefault();
            openThemeQuickPick();
            return;
        }
    }
    if (!['control', 'shift', 'alt', 'meta'].includes(key)) ui.chordAt = 0;

    if (event.key === 'Escape') {
        if (ui.activeMenu) {
            closeTopMenu();
            return;
        }
        if (ui.moreMenuOpen) {
            closeMoreMenu();
            return;
        }
        if (ui.statusViewOpen) {
            closeStatusView();
            return;
        }
        if (getOpenNativeDrawerContent().length) {
            closeOpenNativeDrawers();
            return;
        }
        if (isMobileLayout() && document.body.classList.contains('sillycode-explorer-open')) {
            document.body.classList.remove('sillycode-explorer-open');
            updateExplorerAria();
        }
    }
}

function bindEvents(ctx) {
    const types = ctx.eventTypes;

    const structureEvents = [
        types.MESSAGE_RECEIVED,
        types.MESSAGE_SENT,
        types.MESSAGE_EDITED,
        types.MESSAGE_SWIPED,
        types.MESSAGE_DELETED,
        types.MESSAGE_UPDATED,
        types.MESSAGE_SWIPE_DELETED,
        types.CHARACTER_MESSAGE_RENDERED,
        types.USER_MESSAGE_RENDERED,
        types.MORE_MESSAGES_LOADED,
    ];
    for (const type of structureEvents) addEvent(ctx, type, handleMessageChanged);

    addEvent(ctx, types.APP_READY, handleReady);

    const chatEvents = [
        types.CHAT_CHANGED,
        types.CHAT_LOADED,
        types.CHAT_CREATED,
        types.CHAT_DELETED,
        types.CHAT_RENAMED,
    ];
    for (const type of chatEvents) addEvent(ctx, type, () => handleChatChanged(type));

    const configEvents = [
        types.PRESET_CHANGED,
        types.SETTINGS_UPDATED,
        types.MAIN_API_CHANGED,
        types.OAI_PRESET_CHANGED_AFTER,
        types.CONNECTION_PROFILE_LOADED,
        types.GROUP_UPDATED,
        types.CHARACTER_EDITED,
        types.CHARACTER_RENAMED,
        types.WORLDINFO_UPDATED,
        types.WORLDINFO_ENTRIES_LOADED,
    ];
    if (types.THEME_UPDATED) configEvents.push(types.THEME_UPDATED);
    for (const type of configEvents) addEvent(ctx, type, handleConfigChanged);

    addEvent(ctx, types.GENERATION_STARTED, handleGenerationStarted);
    addEvent(ctx, types.GENERATION_ENDED, handleGenerationEnded);
    addEvent(ctx, types.GENERATION_STOPPED, handleGenerationStopped);
}

function addEvent(ctx, type, handler) {
    if (!type) return;
    ctx.eventSource.on(type, handler);
    ui.eventListeners.push([type, handler]);
}

function bindDom(ctx) {
    const textarea = getTextarea();
    const onInput = () => {
        updateColumn();
        updateDirtyDot();
    };
    if (textarea) {
        for (const type of ['input', 'keyup', 'click', 'focus', 'select']) {
            textarea.addEventListener(type, onInput);
            ui.domListeners.push([textarea, type, onInput]);
        }
    }

    const chat = document.querySelector('#chat');
    if (chat) {
        const onScroll = () => scheduleMinimapViewport();
        chat.addEventListener('scroll', onScroll, { passive: true });
        ui.domListeners.push([chat, 'scroll', onScroll, { passive: true }]);
    }

    const onResize = () => handleResize();
    window.addEventListener('resize', onResize, { passive: true });
    ui.domListeners.push([window, 'resize', onResize, { passive: true }]);

    // Native drawers close on pointer-up when the press is outside them. Keep
    // a snapshot so our click handler can distinguish closing an open drawer
    // from opening a fresh one on the same gesture.
    window.addEventListener('pointerdown', rememberNativeDrawersAtPointerDown, true);
    ui.domListeners.push([window, 'pointerdown', rememberNativeDrawersAtPointerDown, true]);

    const onClick = event => handleDocumentClick(event);
    document.addEventListener('click', onClick);
    ui.domListeners.push([document, 'click', onClick]);

    document.addEventListener('click', handleMessageActionsClick, true);
    ui.domListeners.push([document, 'click', handleMessageActionsClick, true]);

    const onKeydown = event => handleDocumentKeydown(event);
    document.addEventListener('keydown', onKeydown);
    ui.domListeners.push([document, 'keydown', onKeydown]);
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                          */
/* ------------------------------------------------------------------ */

function mount() {
    if (ui) return;
    if (document.querySelector('#sillycode-titlebar')) return;
    const ctx = getCtx();
    const els = buildDom();
    if (!els) return;

    ui = createUi();
    ui.els = els;
    ui.qpItems = els.qpItems;
    ui.explorer.collapsed = new Set();
    document.documentElement.classList.add('sillycode-theme-root');
    document.body.classList.add(THEME_CLASS);
    ui.colorTheme = loadStoredColorTheme();
    applyColorTheme(ui.colorTheme, { persist: false });
    ui.bodyFontSize = loadStoredBodyFontSize();
    applyBodyFontSize(ui.bodyFontSize, { persist: false });

    bindEvents(ctx);
    bindDom(ctx);
    updateExplorerAria();
    updateTerminalAria();
    watchComposerMenus();

    sync();
    scheduleTokenCount(200);
    void refreshExplorer({ forceChats: true });
}

function dispose() {
    if (!ui) return;
    const current = ui;
    ui = null;
    closeOpenMessageActions();

    if (current.rafId) cancelAnimationFrame(current.rafId);
    if (current.tokenTimer) clearTimeout(current.tokenTimer);
    if (current.watchTimer) clearTimeout(current.watchTimer);
    if (current.pointerSnapshotTimer) clearTimeout(current.pointerSnapshotTimer);
    if (current.explorerTimer) clearTimeout(current.explorerTimer);
    if (current.explorerRaf) cancelAnimationFrame(current.explorerRaf);
    if (current.minimapRaf) cancelAnimationFrame(current.minimapRaf);
    if (current.minimapViewportRaf) cancelAnimationFrame(current.minimapViewportRaf);
    if (current.resizeRaf) cancelAnimationFrame(current.resizeRaf);
    current.composerObserver?.disconnect();
    current.composerObserver = null;
    current.welcomeObserver?.disconnect();
    current.welcomeObserver = null;

    for (const [type, handler] of current.eventListeners) {
        getCtx().eventSource.removeListener(type, handler);
    }
    for (const [target, type, handler, options] of current.domListeners) {
        target.removeEventListener(type, handler, options);
    }

    document.querySelectorAll('#chat .mes.sillycode-latest').forEach(node => node.classList.remove('sillycode-latest'));
    document.querySelectorAll('#chat .mes[data-sillycode-line]').forEach(node => node.removeAttribute('data-sillycode-line'));
    restoreWelcomePanel(current.welcomePanel);
    restoreComposerMenus();
    current.els.titlebar?.remove();
    current.els.tabs?.remove();
    current.els.crumb?.remove();
    current.els.minimap?.remove();
    current.els.versionRow?.remove();
    current.els.term?.remove();
    current.els.statusbar?.remove();
    current.els.explorer?.remove();
    current.els.explorerBackdrop?.remove();
    current.els.activity?.remove();
    current.els.moreMenu?.remove();
    current.els.topMenu?.remove();
    current.els.quickPick?.remove();
    current.els.fontSize?.remove();
    current.els.statusView?.remove();

    for (const cls of [
        THEME_CLASS,
        'sillycode-explorer-open',
        'sillycode-explorer-collapsed',
        'sillycode-terminal-collapsed',
        'sillycode-quickpick-open',
        'sillycode-fontsize-open',
        'sillycode-more-open',
        'sillycode-statusview-open',
        'sillycode-welcome',
    ]) {
        document.body.classList.remove(cls);
    }
    document.documentElement.classList.remove('sillycode-theme-root');
    document.body.removeAttribute('data-sillycode-theme');
    if (document.body.style.removeProperty) {
        document.body.style.removeProperty('--sillycode-level');
        document.body.style.removeProperty('--sillycode-user-body-color');
        document.body.style.removeProperty('--sillycode-body-font-size');
    }
}

/** @returns {boolean} */
function tryMount() {
    try {
        mount();
        return !!ui;
    } catch (error) {
        console.error('SillyCode could not start.', error);
        return false;
    }
}

export function onActivate() {
    if (ui) return;
    if (!document.querySelector('#sheld')) {
        document.addEventListener('DOMContentLoaded', () => { tryMount(); }, { once: true });
        return;
    }
    tryMount();
}

export function onDisable() {
    dispose();
}
