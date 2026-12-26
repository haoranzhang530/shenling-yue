# Shenling Yue · iOS / Apple 端（Capacitor 工程 + PWA）

苹果端提供两条路径，均不伪造「已在 Linux 上编译出 .ipa」：

1. **iOS PWA（立即可用，无需 Xcode）**：iPhone / iPad 用 Safari 打开 `https://haoranzhang530.github.io/shenling-yue/app.html` → 分享 → 「添加到主屏幕」，即可全屏独立窗口运行（manifest 为 standalone，含 apple-touch-icon 与移动端 meta；离线资源由 Service Worker 缓存）。
2. **原生 iOS 工程（需 macOS + Xcode 构建）**：本目录是由 Capacitor 6 生成的真实 Xcode 工程（`ios/App/App.xcodeproj`、`AppDelegate.swift`、`Info.plist`、AppIcon 资源等）。在 macOS 上执行：
   ```bash
   # 项目根目录
   bash scripts/prepare-ios.sh          # 把最新前端复制到 mobile-ios/www 并同步到 ios/App/App/public
   cd mobile-ios
   npm install                          # 安装 Capacitor 依赖（@capacitor/core / ios / cli）
   npx cap sync ios                     # 需要 CocoaPods（brew install cocoapods）
   npx cap open ios                     # 用 Xcode 打开；选择签名团队后 Build / Archive 生成 .ipa
   ```
   - 应用标识：`com.shenlingyue.app`（可在 Xcode 或 `capacitor.config.json` 修改）；
   - 版本：`1.4.2`（在 Xcode Target → General → Version 中对应修改）；
   - 需要 Apple Developer 账号才能安装到真机 / 上架 App Store（自签名或免费账号仅限 7 天调试）。

## 重要边界（如实说明）

- 本机为 Linux 环境，**没有 Xcode / iOS SDK / macOS**，因此仓库只提供 iOS PWA 与可构建的 Capacitor Xcode 工程，**不提供已签名的 `.ipa`**；不要相信任何声称在 Linux 上直接产出 iOS 二进制的说法。
- iOS 应用内无法运行 Python `server.py`：真实大模型对话 / 同步 / API 平台需在应用内「实用中心 → 在线服务」填写已部署的 `server.py` 地址（服务端已内置 CORS）；未连接时明确提示，不使用本地演示冒充。
- 语音朗读使用 iOS 系统 TTS（Web Speech / 原生能力取决于 WebView 支持）；充值页为演示不产生真实扣费。
