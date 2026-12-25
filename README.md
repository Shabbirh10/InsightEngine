# InsightEngine

A research assistant for technical documents. Upload PDFs, ask questions in plain English and get answers with citations pointing back to the page they came from. Search is hybrid (semantic plus keyword) over a local ChromaDB store, and Gemini handles generation.

![InsightEngine in dark mode](screenshots/dashboard_dark.png)
![InsightEngine in light mode](screenshots/dashboard_light.png)

## Features

- Hybrid retrieval that combines semantic search with keyword matching.
- Page viewer that highlights the cited passage so you can check the source.
- Visual extractor for pulling charts, diagrams and tables out of document pages.
- Writing coach that reviews drafts against a chosen style (technical, academic, business or general).
- Dark and light themes, saved in localStorage.

## Stack

FastAPI and ChromaDB on the backend, with Google Gemini for chat and embeddings. The frontend is React 19, Vite, TypeScript and Tailwind CSS v4.

## Run locally

You'll need Python 3 and Node.js installed.

```bash
cp .env.example .env     # add your GOOGLE_API_KEY
./run.sh
```

`run.sh` creates a virtualenv if needed, installs the Python and frontend dependencies, and starts both servers. The API runs on http://localhost:8000 and the UI on http://localhost:8501.

Chroma data is stored in `./chroma_db` by default. Set `CHROMA_PERSIST_DIRECTORY` in `.env` if you want it somewhere else.
