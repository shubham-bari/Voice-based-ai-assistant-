import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field

load_dotenv()

app = FastAPI(title="Voice Assistant Mini Project")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIR = Path(__file__).resolve().parents[1] / "frontend"


class ChatRequest(BaseModel):
    message: str
    history: list[dict[str, str]] = Field(default_factory=list)


class ChatResponse(BaseModel):
    reply: str


def build_langchain_history(history: list[dict[str, str]]) -> list[HumanMessage | AIMessage]:
    cleaned_history: list[HumanMessage | AIMessage] = []
    for item in history[-8:]:
        role = item.get("role", "")
        content = item.get("content", "")
        if role in {"user", "assistant"} and content.strip():
            if role == "user":
                cleaned_history.append(HumanMessage(content=content.strip()))
            else:
                cleaned_history.append(AIMessage(content=content.strip()))
    return cleaned_history


def fallback_response(user_message: str) -> str:
    return (
        "I heard: "
        f"'{user_message}'. "
        "I am running in fallback mode because no LLM API key is configured. "
        "Add your key in .env to get real conversational responses."
    )


def classify_llm_error(error_text: str) -> str:
    msg = (error_text or "").lower()
    if "resource_exhausted" in msg or "quota" in msg or "429" in msg or "rate limit" in msg:
        return (
            "Groq API rate limit or quota exceeded for this key/project. "
            "Try again shortly or use another model/key."
        )
    if "api key not valid" in msg or "permission denied" in msg or "401" in msg or "403" in msg:
        return "Groq API key is invalid or unauthorized. Please verify GROQ_API_KEY."
    if "model" in msg and "not found" in msg:
        return "Configured Groq model is not available. Check GROQ_MODEL in .env."
    return "I could not reach Groq API right now. Please check your key, model, and internet connection."


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest) -> ChatResponse:
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    api_key = os.getenv("GROQ_API_KEY", "").strip()
    model = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant").strip()

    if not api_key:
        return ChatResponse(reply=fallback_response(message))

    prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "You are a concise and helpful voice-enabled virtual assistant for a student mini project. "
                "Keep answers short and clear.",
            ),
            MessagesPlaceholder(variable_name="history"),
            ("human", "{input}"),
        ]
    )

    try:
        llm = ChatGroq(
            model=model,
            api_key=api_key,
            temperature=0.5,
        )
        chain = prompt | llm | StrOutputParser()
        reply = chain.invoke(
            {
                "history": build_langchain_history(payload.history),
                "input": message,
            }
        ).strip()
        if not reply:
            raise ValueError("Empty assistant reply from Groq.")
        return ChatResponse(reply=reply)
    except Exception as exc:
        error_text = str(exc)
        friendly_message = classify_llm_error(error_text)
        return ChatResponse(
            reply=(
                f"{friendly_message} "
                f"(details: {error_text})"
            )
        )


@app.get("/")
async def serve_index() -> FileResponse:
    return FileResponse(FRONTEND_DIR / "index.html")


app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
