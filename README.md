# InsightEngine

Upload technical PDFs and ask questions about them. Answers cite the page they came from. FastAPI and ChromaDB backend, React/Vite frontend, Gemini for chat and embeddings.

![InsightEngine](screenshots/dashboard_dark.png)

```bash
cp .env.example .env    # add GOOGLE_API_KEY
./run.sh
```

Open http://localhost:8501. The API runs on http://localhost:8000. A light mode screenshot is in `screenshots/`.
