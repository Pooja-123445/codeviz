FROM eclipse-temurin:17-jdk-alpine

# Create non-root user for isolated Java execution
RUN addgroup -S codeviz && adduser -S codeviz -G codeviz \
    && apk add --no-cache python3 py3-pip

WORKDIR /app

COPY requirements.txt .
RUN pip3 install --no-cache-dir --break-system-packages -r requirements.txt

COPY app/ ./app/
COPY tracing/ ./tracing/

RUN mkdir -p /work && chown -R codeviz:codeviz /work /app

USER codeviz

EXPOSE 8002

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://localhost:8002/health')"

CMD ["python3", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8002"]
