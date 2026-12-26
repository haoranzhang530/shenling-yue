# Shenling Yue · 双端（手机与电脑）虚拟机兼容版

本目录让同一套 Shenling Yue 在 **电脑虚拟机** 与 **手机虚拟机 / 模拟器** 中都能运行并互相连接（双端互联 / 同一 `server.py`）。

## 包含什么

| 端 | 在虚拟机 / 模拟器里的用法 |
|---|---|
| **电脑虚拟机**（VirtualBox / VMware / Hyper-V / Parallels / WSL2 / 云主机） | 安装 Python 3 后运行 `server-kit` 的 `start-linux.sh` / `start-windows.bat` / `start-macos.command`；或在虚拟机内直接跑随包静态页面 + Electron/桌面启动器。宿主机浏览器访问 `http://<虚拟机IP>:8080/` 或做端口转发 `8080→8080`。 |
| **手机虚拟机 / 安卓模拟器**（Android Studio AVD、Genymotion、Waydroid、虚拟机里的 x86_64/arm64 Android） | 安装 `download/shenling-yue-v1.4.2.apk`（`adb install`）；模拟器内用 `http://10.0.2.2:8080`（Android 模拟器 NAT 宿主机别名）或 `http://<电脑虚拟机IP>:8080` 作为在线服务地址。 |
| **双端互联** | 在手机与电脑应用内打开「实用中心 → 双端互联」，填写同一个 `server.py` 地址与 6 位互联码；或使用 USB 有线网络共享。虚拟机网络为 NAT 时请把宿主机 8080 转发到虚拟机（VirtualBox: 设置 → 网络 → 高级 → 端口转发；VMware: NAT 设置 → 端口转发；Hyper-V: `Add-VMNetworkAdapterExtendedAcl` / `netsh interface portproxy`）。 |
| **iOS 虚拟机** | iOS 模拟器需要 macOS + Xcode：使用 `mobile-ios/` Capacitor 工程；或直接用 Safari 打开网页版安装 PWA。 |

## 一键 / 容器运行

```bash
# Docker（需要宿主有 Docker；本仓库不含镜像，首次会构建）
docker build -f vm/Dockerfile -t shenling-yue:1.4.2 .
docker run --rm -p 8080:8080 -v shenling-yue-data:/data shenling-yue:1.4.2

# 或 docker compose
docker compose -f vm/docker-compose.yml up -d
```

Dockerfile 只使用 Python 3.12 官方镜像 + 标准库服务端，不打包任何密钥；真正的密钥通过 `-e SY_LLM_API_KEY=...` 或挂载 `deploy/llm.env` 注入。

## 生成可启动虚拟机镜像（可选，需本机有 qemu-img / VBoxManage）

当前构建环境没有 `qemu-img` / `VBoxManage` / Docker 守护进程，因此**没有在本机产出 `.ova/.qcow2/.vdi` 磁盘镜像**；交付的是可复现的构建套件（`build-vm-image.sh` + `cloud-init/`）：

```bash
# 以一个 Ubuntu 22.04/24.04 cloud image 为基础（自行下载到本地）
bash vm/build-vm-image.sh --base ubuntu-24.04-server-cloudimg-amd64.img --out dist/shenling-yue-vm
# 产出：shenling-yue-vm.qcow2 / .vmdk / .vdi / .ova（按已安装工具自动选择）
```

`cloud-init/user-data` 会安装 `python3`、把服务端复制到 `/opt/shenling-yue` 并注册 systemd 服务 `shenling-yue.service`（端口 8080，开机自启）。

## 虚拟机使用如实说明

- 虚拟机内没有独立 GPU 也能运行：页面为静态 HTML/CSS/JS；本地原生 Qwen 推理为 CPU 推理（需把模型文件放进虚拟机并配置），否则使用 90 词 TinyLM 教学引擎或连接远程 `server.py`。
- 安卓模拟器内语音朗读取决于模拟器是否带 TTS 引擎；WebView 不支持语音输入（与 APK 相同）。
- 模拟器 / 虚拟机的 NAT 网络下，手机端与电脑端要互相访问必须配置端口转发或使用桥接网络；这不是应用 bug。
- 充值页为演示不产生真实扣费；未办理 ICP 备案，公开运营前请按 `docs/ICP-COMPLIANCE.md` 办理。
