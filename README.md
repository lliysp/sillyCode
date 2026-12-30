# sillyCode

![sillyCode — 给 SillyTavern 换上的 VS Code 外壳](docs/showcase.png)

*展示图中的蓝色主文本 / 红色引用文本来自 SillyTavern「主要文本 / 引用文本」颜色设置示例；主题默认色没有改动。下方聊天预览同样使用这套示例配色。*

把 SillyTavern 做成 VS Code 的样子。桌面和手机共用一套 IDE 外壳：聊天记录是打开的编辑器标签，输入区是终端，状态栏和资源管理器都来自真实的 SillyTavern 数据。

**Light+ / Dark+** · **桌面 + 手机** · **SillyTavern 1.20.1+** · 无构建步骤

## 特性

### VS Code 外壳

- 标题栏、标签页、面包屑、Activity Bar、资源管理器、终端输入区、状态栏和 Quick Pick。
- 桌面端带 90px 宽的原生聊天缩略 minimap；手机端（≤768px）自动隐藏 minimap，聊天区占满宽度。
- 最新一条 AI 回复只在名字 / 时间 / 操作图标那一行标浅绿；正文不染色。
- 版本切换使用源码注释风格的 `<!-- n：SillyCode -->` 行和 `<` / `>` 按钮；原生 `2/3 >` 翻页 / reroll 控件隐藏，切换仍走原生 swipe。
- 长文件名标签自动截断为省略号，关闭 `×` 固定在标签框内；手机端同时保留顶栏 `+` / `…` 按钮。
- 消息操作图标默认折在原生 `…` 按钮后；点开后可再点 `…` 或点空白处收起，不受 SillyTavern「自动展开消息操作菜单」设置影响。
- 输入区的输入框、提示符、发送按钮与终端共用同一套底色和主题强调色；手机端原生抽屉底部停在状态栏上方，不会被蓝条盖住。
- 输入框右下角的拖拽斜纹已移除；终端 `…` 与标题栏 `…` 是同一份菜单，但分别贴着各自的触发按钮弹出。
- 原生抽屉打开时，点 `…` 会先收起当前抽屉而不是弹出菜单；菜单点空白处或再点一次 `…` 即可收起。
- 思考过程显示为 C 风格块注释（`/* reasoning · … */`），不是气泡或灰色卡片。

### 欢迎页与聊天

- 原生 `.welcomePanel` 重排为欢迎首页：`欢迎` 标签、开始入口（新建聊天、选择角色 / 群组、临时聊天、打开最近聊天、管理预设、导入角色卡）和真实最近聊天列表。
- 最近聊天使用原生数据与原生操作：打开、置顶、改名、删除、展开更多、最近聊天设置。
- 手机端 `最近聊天` 在 `开始` 之上；桌面端左右分栏。
- Markdown、代码块、引用、原生编辑、删除、swipe、附件、媒体和消息操作都由 SillyTavern 负责，本扩展不改聊天数据。
- 正文颜色跟随 SillyTavern「用户设置 → 主题颜色 → 主要文本」；如果所选颜色与当前编辑器底色对比度太低，会回退到主题自带的可读颜色。
- 引用文本（引用块、行内引用和引用内的加粗文字）跟随 SillyTavern「用户设置 → 主题颜色 → 引用文本」设置，Light+ / Dark+ 都会立即生效。
- 聊天文字大小可在状态栏 `Aa`、`视图 → 文字大小…` 或 `…` 菜单的 `文字大小…` 调节：12–24px 滑块，实时预览，可恢复默认，选择保存在本地。正文、名字/时间行和底部版本注释一起缩放；正文里的标题与代码块按 `em` 跟随。

### 导航

- 桌面 Activity Bar 固定五个图标，并绑定到原生抽屉：
  1. **预设** → `#ai-config-button`
  2. **API 连接** → `#sys-settings-button`
  3. **扩展程序** → `#extensions-settings-button`
  4. **用户设置** → `#user-settings-button`
  5. **角色管理** → `#rightNavHolder`
- 其余导航在「转到」菜单：搜索角色、切换资源管理器、AI 配置、世界书、角色管理、扩展程序、用户设置、API 连接。
- 搜索角色会打开原生角色抽屉并聚焦搜索框；世界书 / 预设 / API 等仍是原生界面，不复制数据。

### 配色与原生面板

- 外壳 Light+：暖纸白 `#fbfaf7`、chrome `#f0efec`、VS Code 蓝 `#007acc`；Dark+：VS Code Dark 原配色 `#1e1e1e` / `#252526` / `#007acc`。
- 状态栏主题按钮或 `Ctrl+K Ctrl+T` 打开 Quick Pick 切换 Light+ / Dark+；选择保存在本地。
- Light+ 的原生预设 / API / 扩展 / 用户 / 角色抽屉、设置面板和弹窗使用 weBlog 参考的灰白：白色主面 `#ffffff`、浅灰嵌入面 `#f5f6f7`；输入控件为灰框透明底，滑动条为浅灰轨道，标题条为纯色浅灰。
- 所有界面去边框、去阴影 / 模糊；只保留 checkbox / radio / range 等原生表单指示。
- 中英文界面词条见 `i18n/zh-cn.json`，其它语言回退英文。

## 安装

要求 **SillyTavern 1.20.1 或更新版本**，桌面使用 Chrome / Edge。

```sh
cd SillyTavern/data/default-user/extensions
git clone https://github.com/lliysp/sillyCode.git SillyCode
```

然后重启或刷新 SillyTavern，在「扩展程序」中启用 **SillyCode**（目录名保持 `SillyCode`）。也可以在 GitHub 下载 ZIP，解压后把目录改名为 `SillyCode` 放进 `data/default-user/extensions/`。

- 没有外部依赖，也没有构建步骤。
- `manifest.json` 的 `auto_update` 为 `false`；更新时直接在扩展目录执行 `git pull`。
- 预览中的 Seraphina / 沈砚秋、聊天消息和世界书 Eldoria 全部是合成测试数据，不包含真实用户数据。

### 酒馆助手全局脚本版（可选）

SillyCode 也可以作为 [酒馆助手（JS-Slash-Runner）](https://github.com/N0VI028/JS-Slash-Runner) 的**全局脚本**运行，不必保留 SillyCode 第三方扩展：

1. 先安装并启用酒馆助手。
2. 在 SillyTavern 扩展管理中停用 SillyCode 扩展（两个版本不要同时启用；同时启用时全局脚本会跳过挂载）。
3. 打开「酒馆助手 → 脚本库 → 全局脚本」，导入 [`tavern-helper/SillyCode.global.json`](tavern-helper/SillyCode.global.json) 并启用，然后刷新 SillyTavern。

全局脚本是自包含的：`index.js`、`style.css` 和中文词条都打包在 JSON 里，不额外请求 CDN。关闭脚本会通过 `pagehide` 清理界面、事件和注入的样式；禁用后可以再次启用。要更新脚本时，修改源文件后运行 `node tools/build-tavern-helper.mjs` 重新生成。

## 预览

展示图见页首；更多 Light+ / Dark+ 截图在 [`docs/`](docs/)：

- 首页：[Light+ 桌面](docs/preview-home-light.png) · [Dark+ 桌面](docs/preview-home-dark.png) · [Light+ 手机](docs/preview-home-mobile.png) · [空态](docs/preview-home-empty.png)
- 聊天：[Light+ 桌面](docs/preview-desktop-light.png) · [Dark+ 桌面](docs/preview-desktop-dark.png) · [Light+ 手机](docs/preview-mobile-light.png) · [Dark+ 手机](docs/preview-mobile-dark.png)
- 原生面板：[预设面板 Light+](docs/preview-presets-light.png) · [提示词列表 Light+](docs/preview-presets-prompts-light.png) · [手机角色面板](docs/preview-mobile-character-drawer.png)
- 其它：[主题选择](docs/preview-quickpick.png) · [手机资源管理器](docs/preview-mobile-explorer.png) · [手机更多菜单](docs/preview-mobile-menu.png) · [手机消息操作](docs/preview-mobile-message-actions.png) · [长文件名标签 · 桌面](docs/preview-long-tab-light.png) · [长文件名标签 · 手机](docs/preview-long-tab-mobile.png)

![Light+ 桌面聊天](docs/preview-desktop-light.png)

## 兼容性与已知限制

- 建立在 SillyTavern 1.20.1 的原生 DOM / 事件 / 抽屉选择器上；后续版本若改动这些结构，可能需要适配。
- 本轮代码只修改扩展目录，没有改 SillyTavern 核心文件。
- 最后几个版本主要改 CSS / 表现层；真实 API 的流式 / 非流式生成、真机触摸、超大聊天和部分原生控件交互没有在每次发布前全部重跑。
- 与其它深度改造顶栏 / 消息 DOM 的扩展同开时可能冲突，建议单独使用。

## 开发

```text
index.js          扩展入口、原生事件桥接、外壳 / 资源管理器 / 终端 / 主题逻辑
style.css         全部样式与 Light+ / Dark+ 变量
manifest.json     SillyTavern 扩展清单
i18n/zh-cn.json   简体中文界面词条
docs/             预览截图与展示图
tavern-helper/    酒馆助手全局脚本（SillyCode.global.json / SillyCode.global.js）
tools/            全局脚本构建脚本
```

没有依赖安装和构建步骤；修改源文件后刷新 SillyTavern 即可加载。

---

非 Microsoft 或 SillyTavern 官方产品。VS Code 是 Microsoft 的商标；SillyTavern 归其作者所有。
