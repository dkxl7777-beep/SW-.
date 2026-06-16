import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

let aiInstance: GoogleGenAI | null = null;

function getGeminiClient() {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY_MISSING");
    }
    aiInstance = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiInstance;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // 1. Health Check & Config Check
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      hasApiKey: !!process.env.GEMINI_API_KEY,
    });
  });

  // 2. Chat Endpoint using gemini-3.5-flash
  app.post("/api/ditto/chat", async (req, res) => {
    try {
      const { history, systemInstruction } = req.body;

      if (!history || !Array.isArray(history)) {
        return res.status(400).json({ error: "Invalid history payload." });
      }

      const client = getGeminiClient();

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: history,
        config: {
          systemInstruction: systemInstruction || "You are Dito, a friendly classmate.",
          temperature: 0.7,
        },
      });

      res.json({ text: response.text });
    } catch (err: any) {
      console.error("Gemini API Error:", err);
      if (err.message === "GEMINI_API_KEY_MISSING") {
        return res.status(500).json({
          error: "API key is missing on the server secrets. Please set GEMINI_API_KEY.",
        });
      }
      res.status(500).json({ error: err.message || "An error occurred with Gemini API." });
    }
  });

  // 3. Simulated Email Sending Endpoint
  app.post("/api/ditto/email", (req, res) => {
    const { name, email, grade, stuClass, num, content } = req.body;
    
    console.log("=========================================");
    console.log(`📧 [이메일 전송 시뮬레이션]`);
    console.log(`수신자: ${name} (${email})`);
    console.log(`정보: ${grade}학년 ${stuClass}반 ${num}번`);
    console.log(`내용 길이: ${content?.length || 0} 자`);
    console.log("=========================================");

    res.json({
      success: true,
      message: `입력해 주신 메일(${email})로 발표 저작 자료를 발송 완료했습니다! 마이홈스쿨 메일함을 꼭 확인해봐!`,
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
