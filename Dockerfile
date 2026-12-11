FROM node:22-alpine AS frontend
WORKDIR /build
COPY web/package*.json ./
RUN npm ci
COPY data/lexicon.json data/programs.json /data/
COPY web/ .
RUN npm run build
FROM python:3.12-slim
WORKDIR /atlas
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app app
COPY data/*.json data/
COPY --from=frontend /build/dist web/dist
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","3000","--no-access-log"]
