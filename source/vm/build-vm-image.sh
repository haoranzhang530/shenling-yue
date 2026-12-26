#!/usr/bin/env bash
# Shenling Yue · 从 Ubuntu cloud image 生成可启动虚拟机镜像（需要 qemu-img / cloud-localds 或 genisoimage / VBoxManage）
# 用法：bash vm/build-vm-image.sh --base /path/ubuntu-24.04-server-cloudimg-amd64.img [--out dist/shenling-yue-vm]
# 注意：本脚本不会在本仓库默认环境自动运行（无 qemu-img/VBoxManage）；在具备虚拟化工具的主机上运行。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VER="$(python3 -c "import json;print(json.load(open('$ROOT/version.json',encoding='utf-8'))['version'])")"
BASE=""
OUT="$ROOT/dist/shenling-yue-vm"
while [ $# -gt 0 ]; do
  case "$1" in
    --base) BASE="${2:-}"; shift 2;;
    --out) OUT="${2:-}"; shift 2;;
    *) echo "未知参数：$1"; exit 2;;
  esac
done
[ -n "$BASE" ] && [ -f "$BASE" ] || { echo "请用 --base 指定本地 Ubuntu cloud image（qcow2/img）"; exit 2; }
command -v qemu-img >/dev/null 2>&1 || { echo "缺少 qemu-img（apt install qemu-utils）"; exit 2; }
mkdir -p "$OUT"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT

echo "① 准备 cloud-init seed 与服务端文件"
cp -r "$ROOT/server-kit" "$WORK/server-kit"
cp "$ROOT/server.py" "$ROOT/apikeys.py" "$ROOT/billing.py" "$ROOT/index.html" "$ROOT/platform.html" "$ROOT/xingyan.html" "$ROOT/manifest.webmanifest" "$ROOT/sw.js" "$ROOT/version.json" "$WORK/server-kit/"
cp -r "$ROOT/css" "$ROOT/js" "$WORK/server-kit/"
cp "$ROOT/server-kit/start_server.py" "$WORK/server-kit/"
cp "$ROOT/server-kit/server.env.example" "$WORK/server-kit/server.env.example"
# 把服务端打进 seed 的 user-data（base64 gzip）
tar -C "$WORK" -czf "$WORK/payload.tgz" server-kit
PAYLOAD_B64="$(base64 -w0 "$WORK/payload.tgz" 2>/dev/null || base64 "$WORK/payload.tgz" | tr -d '\n')"
python3 - "$ROOT/vm/cloud-init/user-data" "$WORK/user-data" "$PAYLOAD_B64" <<'PY'
import sys
tpl, out, b64 = sys.argv[1:4]
s = open(tpl, encoding='utf-8').read().replace('__PAYLOAD_B64__', b64)
open(out, 'w', encoding='utf-8').write(s)
PY
cp "$WORK/user-data" "$WORK/seed-user-data"
cp "$ROOT/vm/cloud-init/meta-data" "$WORK/seed-meta-data"
SEED="$WORK/seed.iso"
if command -v cloud-localds >/dev/null 2>&1; then
  cloud-localds "$SEED" "$WORK/seed-user-data" "$WORK/seed-meta-data"
elif command -v genisoimage >/dev/null 2>&1; then
  genisoimage -output "$SEED" -volid cidata -joliet -rock "$WORK/seed-user-data" "$WORK/seed-meta-data" >/dev/null 2>&1
elif command -v mkisofs >/dev/null 2>&1; then
  mkisofs -output "$SEED" -volid cidata -joliet -rock "$WORK/seed-user-data" "$WORK/seed-meta-data" >/dev/null 2>&1
else
  echo "缺少 cloud-localds / genisoimage / mkisofs，无法生成 cloud-init seed"; exit 2
fi

echo "② 复制基础镜像并注入 seed"
QCOW="$OUT/shenling-yue-vm-v${VER}.qcow2"
qemu-img convert -O qcow2 "$BASE" "$QCOW"
qemu-img resize "$QCOW" +2G >/dev/null 2>&1 || true
# 把 seed 作为额外磁盘挂载（VirtualBox / QEMU 启动时添加 seed.iso 为光驱）
cp "$SEED" "$OUT/shenling-yue-seed-v${VER}.iso"
echo "  qcow2: $QCOW"
echo "  seed : $OUT/shenling-yue-seed-v${VER}.iso"

if command -v VBoxManage >/dev/null 2>&1; then
  echo "③ VBoxManage 生成 VDI / OVA（如已安装 VirtualBox）"
  VDI="$OUT/shenling-yue-vm-v${VER}.vdi"
  VBoxManage convertfromraw "$QCOW" "$VDI" --format VDI >/dev/null 2>&1 || true
fi
cat > "$OUT/README.txt" <<EOF
Shenling Yue VM 镜像已生成（v$VER）。
- 磁盘：$(basename "$QCOW")（附带 seed ISO：$(basename "$OUT/shenling-yue-seed-v${VER}.iso")）
- 启动方式：QEMU 示例：
  qemu-system-x86_64 -m 2048 -smp 2 -drive file=$QCOW,if=virtio -drive file=$OUT/shenling-yue-seed-v${VER}.iso,media=cdrom -netdev user,id=n0,hostfwd=tcp::8080-:8080 -device virtio-net-pci,netdev=n0
- VirtualBox / VMware：导入磁盘并挂载 seed ISO 为光驱，网络设 NAT 并转发 8080。
- 首次启动 cloud-init 会自动安装并启动 Shenling Yue（/opt/shenling-yue，端口 8080）。
- 真机/公网部署前请配置 HTTPS 与密钥（不要在镜像里内置密钥）。
EOF
echo "✓ 输出目录：$OUT"
