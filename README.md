# 🎯 InsightEngine: A Knowledge Retrieval Platform

An advanced research assistant and developer platform leveraging Advanced RAG and Multimodal AI to index, search, and critique technical documents.

## 📸 Screenshots

<img width="1466" height="734" alt="RAG Dashboard" src="https://github.com/user-attachments/assets/ffd1174f-f748-4897-aa0d-86eabd670868" />

<img width="1466" height="734" alt="Multimodal Scanner" src="https://github.com/user-attachments/assets/e7615dd5-ca56-4e45-a30d-ae8b3e73d85d" />

> *Your personal research intern, powered by Gemini and Advanced RAG.*

InsightEngine is more than just a document viewer. It’s a platform designed for researchers, developers, and engineers who want to **talk to their documents** instead of just reading them. Whether you're scanning a 200-page academic paper or inspecting a specific detail in a user manual, InsightEngine finds the needle in the haystack instantly.

---

## 🚀 Key Features

### 1. 🔍 Advanced RAG (Retrieval-Augmented Generation)
InsightEngine utilizes a hybrid search strategy to query document partitions:
*   **Semantic Search:** Finds meaning and intent even if keywords don't match exactly.
*   **Keyword Matching:** Ensures specific system terms and codes aren't missed.
*   **Context-Aware answers:** Multi-page layout viewer with highlighted citation nodes.

### 2. 👁️ Multimodal Visual Extractor
Powered by multimodal intelligence, InsightEngine can "see" assets within your documents:
*   Extracts charts, formulas, diagrams, and figures on active pages.
*   Interactive bounding box scanner with live coordinate overlays.
*   Raw JSON schema explorer for developers to export visual metadata streams.

### 3. ✍️ Writing Coach Mode
Analyze retrieved research drafts and critique them based on professional guidelines:
*   Grammar scans, style evaluations, and revised copys generated side-by-side.
*   Selectable taxonomy configurations (technical, academic, business, general).

### 4. ☀️ Persistent Light Mode Toggle
*   A premium, high-density dashboard UI with a Sun/Moon toggle.
*   Saves preferences to localStorage and automatically switches theme classes.

---

## 🛠️ Technical Breakdown

*   **Brain:** Gemini 1.5 Pro & Gemini 1.5 Flash (Massive 1M+ token context window).
*   **API Layer:** FastAPI (High-performance, asynchronous Python).
*   **Vector Engine:** ChromaDB (Local, privacy-first embedding storage).
*   **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS v4.

---

## ⚡ Getting Started

1.  **Clone the Repo**
    ```bash
    git clone https://github.com/Shabbirh10/InsightEngine.git
    cd InsightEngine
    ```

2.  **Environment Setup**
    Create a `.env` file and add your Google API Key:
    ```env
    GOOGLE_API_KEY=your_api_key_here
    CHROMA_PERSIST_DIRECTORY=./chroma_db
    ```

3.  **Run the Platform**
    Start both services using the automation script:
    ```bash
    chmod +x run.sh
    ./run.sh
    ```
    This spins up the FastAPI backend (Port 8000) and the new Vite React UI (Port 8501).

---

## 🔮 Roadmap
- [ ] Integration with Pinecone for cloud-scale vector storage.
- [ ] Support for voice-to-query (Ask questions with your voice).
- [ ] GitHub Actions for automated RAG evaluation.

---
*Built by Shabbir Hardwarewala.*
