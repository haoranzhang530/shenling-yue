# Xingyan V1.2 Pro · 官方网站

**在线访问：** https://haoranzhang530.github.io/shenling-yue/

- 官网首页（Shenling Yue 品牌重制）：`index.html` —— 角色图鉴、深度体验、**多元登录方式**、多模态 AIGC、星玥会馆、下载专区、FAQ、更新日志；配 `icon.svg` 全新 S 形星轨图标
- 网页版应用（免安装）：`app.html`（完整功能，含首页 / 社区 / 工坊 / 对话 / 会员 / 应用介绍 / 我的；静态托管下真实支付被禁用、双端互联为离线模式）
- **安卓 APK 下载**（点击即浏览器下载）：`download/shenling-yue-v1.1.5.apk`（1021 KB，Android 6.0+，离线可用；仅联网权限用于版本自动更新检查与打开新版下载页）
- 网页离线包：`download/shenling-yue-v1.1.5.zip`
- 版本自动更新清单：`version.json`（网页版 / APK 启动后自动检查）
- 星玥训练场（从零训练 Tiny LM × Omni-Lite）：`app.html#/lab`
- **Xingyan V1.2 Pro 模型页**：`xingyan.html` —— 约 888,888,888 兆亿参数名义规格、主字典 888888888兆亿余字 + 核心 8888 词表、资源下界与 8888 词表真实缩比实例；如实标注名义架构不宣称本地实例化
- **API 开放服务平台**：`platform.html` —— Shenling Yue 品牌 API Key 控制台、OpenAI 兼容接口文档与 Playground；在静态站点中作为文档页，创建 Key / 调用接口需在本机运行主项目 `server.py`（`./serve.sh`，访问 `http://127.0.0.1:8080/platform.html`）
- 资源：`official.css` / `official.js` / `agents.js`（角色数据）/ `avatars/`（角色头像 SVG）/ `shots/`（真实应用截图）/ `css/` `js/`（网页版应用）

## 说明

这是一个由主项目 `shenling-yue/official/build-site.sh` 生成并同步的静态官网 + 离线演示网页。当前 GitHub Pages 静态站不携带任何密钥，对话由本地演示引擎生成；在电脑上运行主项目的 `server.py`（`serve.sh` 自动读取本机 `deploy/llm.env` 里的 DeepSeek 密钥）后，对话会经 `/api/chat` 调用 DeepSeek `/chat/completions`，由真实大模型生成，严格模式下失败/离线直接提示、不再用本地引擎顶替。语音使用浏览器语音合成（APK 内为安卓系统 TTS），角色形象由程序化 SVG 生成；「充值与会员」在本仓库（静态官网）中为本地演示实现，不产生真实扣费（通过 `<meta name="sy-billing-disabled">` 明确关闭后端支付探测）。

双端同步 / USB 有线直连 / 可选真实支付（Stripe）需要在本机运行主项目内的 `server.py`；GitHub Pages 上「双端互联」显示为离线模式，可扫码打开、导出/导入 JSON 备份。

APK 为演示自签名版本（v1/v2/v3），未上架应用商店；APK 内双端互联为离线模式、WebView 不支持语音输入。
