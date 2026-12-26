# Shenling Yue · Electron 桌面端

基于 Electron 的桌面客户端（Windows / Linux / macOS）。界面与网页版完全同源；启动时优先调用随包 `server.py`（本机有 Python 3 时启用完整双端互联 / API 平台 / 大模型网关），没有 Python 时自动退回内置 Node 静态服务器（可离线打开页面并在「实用中心 → 在线服务」连接远程 `server.py`）。

> 本仓库源码不包含 Electron 运行时。构建产物见 `dist/ShenlingYue-electron-<platform>-x64-v<版本>.zip`（如已在本机构建）；未随源码提交 `node_modules/` 与 Electron 二进制。

## 开发运行

```bash
cd electron
npm install        # 需要网络安装 electron（可设 ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/）
# 先把应用静态文件与 server.py / apikeys.py / billing.py 复制到 electron/ 目录（构建脚本会做）
npm start
```

## 打包

```bash
# 在项目根目录
bash scripts/build-electron.sh          # 默认构建 linux-x64、win32-x64、darwin-x64（已装 electron-packager 时）
```

或手工：

```bash
cd electron
npx electron-packager . "Shenling Yue" --platform=linux --arch=x64 --out=out --overwrite
```

## 运行模式与边界

- **Python 可用**：启动 `server.py --host 127.0.0.1`，数据保存在 Electron `userData/data/`，关闭窗口自动停止。
- **无 Python**：内置 Node 静态服务器只托管前端文件（`index.html`、`platform.html`、`xingyan.html`、`css/`、`js/` 等），不提供 `/api/*` 与 `/v1/*`；请在应用内连接远程 `server.py`。
- Electron 安装包体积较大（约 70–100 MB / 平台，已裁剪语言包）；不含任何密钥。
- 这是真实的 Electron 桌面应用；与 `desktop/` 的零依赖 Python 启动器并存，可按机器条件选用。
