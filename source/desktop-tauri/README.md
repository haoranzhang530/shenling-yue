# Shenling Yue · Tauri 桌面端（Rust）

Tauri 2 源码工程，目标平台 Windows / Linux / macOS。Tauri 使用系统 WebView（Windows WebView2、macOS WKWebView、Linux WebKitGTK），体积显著小于 Electron。

> **如实说明**：当前构建环境没有 Rust / Cargo 工具链，也没有 Windows / macOS 原生 SDK，因此**没有在本机编译出 Tauri 二进制**；本目录交付的是可构建工程与脚本，需要在对应系统上执行 `bash scripts/build-tauri.sh`（或 `cargo tauri build`）生成安装包。Electron 版本已提供真实构建产物。

## 构建

1. 安装 Rust（<https://rustup.rs>）与 Tauri CLI：`cargo install tauri-cli --version "^2"`
2. Linux 额外依赖（Debian/Ubuntu）：`sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev build-essential curl wget file`
3. 在项目根目录准备前端与随包服务端：
   ```bash
   bash scripts/prepare-tauri.sh
   ```
4. 构建：
   ```bash
   cd desktop-tauri/src-tauri
   cargo tauri build
   ```
   产物在 `desktop-tauri/src-tauri/target/release/bundle/`（Linux `.deb/.AppImage`、Windows `.msi/.exe`、macOS `.app/.dmg`）。

## 运行方式

- Rust 端启动时会尝试在资源目录寻找 `server.py` 并调用系统 `python3` / `python` 启动本地服务（`127.0.0.1:8080`）；成功则窗口加载 `http://127.0.0.1:8080/index.html`。
- 没有 Python 时窗口加载内置静态前端（`www/index.html`），可在应用内连接远程 `server.py`。
- 密钥仍只来自环境变量或 `deploy/llm.env`，不会打包进安装包。
- Tauri 的权限/能力配置在 `src-tauri/capabilities/default.json`；窗口只加载本地地址。
