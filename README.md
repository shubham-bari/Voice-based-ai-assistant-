# Voice-Enabled Virtual Assistant (Mini Project)

A very simple implementation of a **voice-enabled virtual assistant** using:
- **FastAPI** backend (free, lightweight)
- **Vanilla HTML/CSS/JS** one-page frontend
- Browser **Web Speech API** for speech-to-text and text-to-speech
- **LangChain** to manage LLM conversation flow
- **Groq API** as the chat model provider (`langchain-groq`)

No database is used.

## Features
- One-page chat UI
- Speech input -> text transcription in browser
- LangChain prompt + conversation history to LLM
- Assistant reply shown in UI and optional voice playback
- Real LLM integration using API key
- Graceful fallback mode when no API key is configured

## Project Structure
```text
app/main.py
frontend/index.html
frontend/style.css
frontend/app.js
.env.example
requirements.txt
```

## Setup
1. Create virtual environment and install dependencies:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

2. Add environment variables:
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` and set your key/model.

3. Run server:
   ```bash
   uvicorn app.main:app --reload
   ```

4. Open in browser:
   - [http://127.0.0.1:8000](http://127.0.0.1:8000)

## Pipeline Overview
1. User speaks using the mic button.
2. Browser Web Speech API converts speech to text.
3. Frontend sends text + chat history to FastAPI (`/api/chat`).
4. Backend builds a LangChain chain (`Prompt -> Groq LLM -> Text parser`).
5. Frontend displays the returned LLM output.

## API Key Notes
Create key in Groq Console and set it in `.env`:
- `GROQ_API_KEY`
- `GROQ_MODEL` (example: `llama-3.1-8b-instant`)

The backend uses LangChain with Groq as model provider.
