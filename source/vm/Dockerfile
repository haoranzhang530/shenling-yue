# Shenling Yue · 服务端容器镜像（仅 Python 标准库，无第三方依赖）
# 构建（在项目根目录）：docker build -f vm/Dockerfile -t shenling-yue:1.4.2 .
# 运行：docker run --rm -p 8080:8080 -v shenling-yue-data:/data shenling-yue:1.4.2
FROM python:3.12-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    SY_HOST=0.0.0.0 \
    SY_SYNC_DIR=/data/sync \
    SY_BILLING_DIR=/data/billing \
    SY_API_KEY_DIR=/data/api_keys

COPY server.py apikeys.py billing.py ./
COPY server-kit/start_server.py ./
COPY index.html platform.html xingyan.html manifest.webmanifest sw.js version.json ./
COPY css ./css
COPY js ./js
COPY server-kit/server.env.example ./server.env.example

RUN mkdir -p /data/sync /data/billing /data/api_keys
VOLUME ["/data"]
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD python3 -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8080/api/ping',timeout=3)" || exit 1

CMD ["python3", "start_server.py", "8080"]
