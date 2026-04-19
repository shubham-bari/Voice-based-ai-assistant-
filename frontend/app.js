const chatBox = document.getElementById("chatBox");
const chatForm = document.getElementById("chatForm");
const textInput = document.getElementById("textInput");
const micBtn = document.getElementById("micBtn");
const ttsToggleBtn = document.getElementById("ttsToggle");
const speechStatus = document.getElementById("speechStatus");

let ttsEnabled = true;
const history = [];
let isListening = false;

function isSecureOrLocalhost() {
  const host = window.location.hostname;
  return window.isSecureContext || host === "localhost" || host === "127.0.0.1";
}

function readableSpeechError(errorCode) {
  const messages = {
    "not-allowed": "Microphone permission denied. Allow mic access in browser settings.",
    "service-not-allowed": "Speech service blocked by browser/policy.",
    "audio-capture": "No working microphone found.",
    "no-speech": "No speech detected. Try speaking louder and closer to mic.",
    "network": "Speech recognition network issue. Check internet connection.",
    "aborted": "Mic capture stopped.",
  };
  return messages[errorCode] || `Speech recognition error: ${errorCode}`;
}

async function requestMicPermission() {
  if (!navigator.mediaDevices?.getUserMedia) return;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => track.stop());
}

function addMessage(role, text) {
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.textContent = `${role === "user" ? "You" : "Assistant"}: ${text}`;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function speak(text) {
  if (!ttsEnabled || !("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

async function sendMessage(message) {
  addMessage("user", message);
  history.push({ role: "user", content: message });

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history }),
    });

    if (!res.ok) {
      throw new Error(`Request failed with status ${res.status}`);
    }

    const data = await res.json();
    const reply = data.reply || "No response from assistant.";
    addMessage("assistant", reply);
    history.push({ role: "assistant", content: reply });
    speak(reply);
  } catch (error) {
    addMessage("assistant", "Network error. Is the backend running?");
  }
}

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = textInput.value.trim();
  if (!msg) return;
  textInput.value = "";
  await sendMessage(msg);
});

ttsToggleBtn.addEventListener("click", () => {
  ttsEnabled = !ttsEnabled;
  ttsToggleBtn.textContent = ttsEnabled ? "🔊 TTS: ON" : "🔇 TTS: OFF";
  if (!ttsEnabled) speechSynthesis.cancel();
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SpeechRecognition) {
  micBtn.disabled = true;
  micBtn.textContent = "🎤 Unsupported";
  speechStatus.textContent = "Speech-to-text not supported in this browser.";
} else if (!isSecureOrLocalhost()) {
  micBtn.disabled = true;
  micBtn.textContent = "🎤 Blocked";
  speechStatus.textContent = "Use HTTPS or localhost for mic access.";
} else {
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isListening = true;
    micBtn.textContent = "⏺️ Listening...";
    speechStatus.textContent = "Listening... speak now.";
  };

  recognition.onresult = async (event) => {
    const transcript = event.results[0][0].transcript.trim();
    speechStatus.textContent = `Transcribed: "${transcript}"`;
    if (!transcript) return;
    textInput.value = transcript;
    textInput.value = "";
    await sendMessage(transcript);
  };

  recognition.onerror = (event) => {
    const errorMessage = readableSpeechError(event.error);
    if (event.error !== "aborted") {
      addMessage("assistant", errorMessage);
    }
    speechStatus.textContent = errorMessage;
  };

  recognition.onend = () => {
    isListening = false;
    micBtn.textContent = "🎤 Speak";
    if (!speechStatus.textContent.startsWith("Transcribed:")) {
      speechStatus.textContent = "Mic idle";
    }
  };

  micBtn.addEventListener("click", async () => {
    if (isListening) {
      recognition.stop();
      return;
    }
    try {
      await requestMicPermission();
      speechStatus.textContent = "Starting mic...";
      recognition.start();
    } catch (error) {
      const message = "Microphone permission denied. Allow it and try again.";
      speechStatus.textContent = message;
      addMessage("assistant", message);
    }
  });
}

addMessage("assistant", "Hello! Ask me anything by typing or speaking.");
