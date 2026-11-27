# Kadam (కదం / कदम)

> **Your voice-first government assistance companion**

Kadam enables citizens to speak naturally in their native languages (such as Telugu and English) to navigate, understand, and resolve issues with government schemes and services.

---

## Architecture (Day 1: Voice Foundation)

```
kadam/
├── frontend/       # React + TypeScript + Vite UI
├── backend/        # Express.js + Multer + Sarvam Saaras v4 integration
├── .gitignore      # Secrets & artifact protection
└── README.md
```

## Day 1 Goals

- [ ] Backend health check endpoint
- [ ] Browser microphone recording (MediaRecorder)
- [ ] Express proxy endpoint forwarding audio securely to Sarvam AI
- [ ] English and Telugu speech recognition via Sarvam Saaras v4
- [ ] Real-time display of transcript, detected language, and confidence score
