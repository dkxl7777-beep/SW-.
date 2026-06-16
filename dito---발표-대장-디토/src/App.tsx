import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import confetti from "canvas-confetti";
import ReactMarkdown from "react-markdown";
import {
  Send, Sparkles, Download, Mail, BookOpen, User,
  HelpCircle, ChevronRight, GraduationCap, Award,
  Clock, Flame, CheckCircle, AlertTriangle,
  FolderHeart, RefreshCw, FileText
} from "lucide-react";
import { StudentInfo, ChatMessage } from "./types";

const DEFAULT_SYSTEM_INSTRUCTION = `You are '디토 (Dito)', a friendly, encouraging, and smart AI learning coach designed for 5th-grade elementary school students in South Korea. 
Always use kind, warm, and gentle informal Korean (해요체/반말 mix, e.g. "~해봐요!", "~였어요!", "~해요!", "~할까요? 와 정말 신난다!") appropriate for 11-12 year olds.
Use emojis frequently (e.g., 🚀, 💡, 📝, 🎨, ✨).
Always design presentation layouts/templates using Markdown with child-friendly annotations inside blockquotes or brackets. 
When giving a presentation outline, PPT framework, or card news design, make sure to give the kids actionable, exciting design tips inside markdown blockquotes.
Focus on 5th-grade subjects in South Korea (such as 국어-발표하기, 사회-우리나라의 역사/초등지리, 과학-태양계와 별/용해와 솔루션) to make it highly relevant to their school curriculum!`;

interface SavedDocument {
  id: string;
  title: string;
  content: string;
  timestamp: string;
}

export default function App() {
  // --- Student Auth State ---
  const [studentInfo, setStudentInfo] = useState<StudentInfo>({
    name: "",
    grade: 5,
    stuClass: "",
    num: "",
    email: "",
  });
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // --- Core Chat State ---
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [serverWarning, setServerWarning] = useState<string | null>(null);

  // --- Dito interactive states ---
  const [ditoMood, setDitoMood] = useState<"greeting" | "idle" | "thinking" | "happy">("greeting");
  const [studyTime, setStudyTime] = useState(0); // in seconds
  const [studyPoints, setStudyPoints] = useState(50); // initial study engagement score
  const [savedDocs, setSavedDocs] = useState<SavedDocument[]>([]);
  const [docTitleInput, setDocTitleInput] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // --- Load localStorage on mount ---
  useEffect(() => {
    const cachedInfo = localStorage.getItem("dito-student-info");
    if (cachedInfo) {
      try {
        const parsed = JSON.parse(cachedInfo);
        setStudentInfo(parsed);
      } catch (e) {
        console.error("Cache parsing error", e);
      }
    }

    const cachedDocs = localStorage.getItem("dito-saved-documents");
    if (cachedDocs) {
      try {
        setSavedDocs(JSON.parse(cachedDocs));
      } catch (e) {
        console.error("Docs parsing error", e);
      }
    }
  }, []);

  // --- Increment study time every second when logged in ---
  useEffect(() => {
    let interval: any;
    if (isLoggedIn) {
      interval = setInterval(() => {
        setStudyTime((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isLoggedIn]);

  // --- Scroll to bottom when messages update ---
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // --- Handle Login submission ---
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentInfo.name.trim() || !studentInfo.stuClass.trim() || !studentInfo.num.trim() || !studentInfo.email.trim()) {
      alert("모든 빈칸을 예쁘게 채워줘요! 👍");
      return;
    }
    localStorage.setItem("dito-student-info", JSON.stringify(studentInfo));
    setIsLoggedIn(true);
    setDitoMood("idle");
    initiateDitto(studentInfo);
  };

  // --- Log out helper ---
  const handleLogout = () => {
    if (confirm("발표 기지에서 잠시 나갈까요? 공부 기록은 안전하게 보존돼요!")) {
      setIsLoggedIn(false);
      setMessages([]);
      setStudyTime(0);
    }
  };

  // --- Start initial session greeting with custom context ---
  const initiateDitto = async (info: StudentInfo) => {
    const initialInstruction = DEFAULT_SYSTEM_INSTRUCTION;
    const initialPrompt = `
      [Student Login Information]
      - Name: ${info.name}
      - Grade: ${info.grade}학년
      - Class: ${info.stuClass}반
      - Number: ${info.num}번
      - Email: ${info.email}

      [System Trigger]
      Start the session by welcoming the student warmly. Call them "${info.name} 친구" or equivalent. 
      Mention that you're super excited to help them prepare a high-scoring 5th-grade presentation!
      Ask them:
      1) 어떤 주제로 발표를 준비하는지? (예: 사회 역사 수업, 과학 태양계 관찰보고서 등)
      2) 어떤 발표 형식으로 만들어보고 싶은지? (예: 보물상자 보고서, 조리 정연 PPT 슬라이드 기획안, 재미 가득 카드뉴스, 당당한 발표 대본 등)
      Keep your response highly readable, filled with nice emojis, and structure your questions cleanly.`;

    setLoading(true);
    setDitoMood("thinking");

    try {
      const response = await fetch("/api/ditto/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: [{ role: "user", parts: [{ text: initialPrompt }] }],
          systemInstruction: initialInstruction,
        }),
      });

      const data = await response.json();
      if (response.ok && data.text) {
        setMessages([{ role: "model", parts: [{ text: data.text }] }]);
        setDitoMood("happy");
      } else {
        setServerWarning(data.error || "Gemini 서버와의 대화에 실패했어요.");
        setDitoMood("idle");
      }
    } catch (e) {
      console.error(e);
      setServerWarning("서버 오프라인이거나 네트워크 연결에 장애가 있습니다.");
      setDitoMood("idle");
    } finally {
      setLoading(false);
    }
  };

  // --- Chat Message Sending ---
  const handleSendMessage = async (textToSend?: string) => {
    const targetText = textToSend || userInput;
    if (!targetText.trim() || loading) return;

    const updatedUserMsg: ChatMessage = {
      role: "user",
      parts: [{ text: targetText.trim() }],
    };

    const newHistory = [...messages, updatedUserMsg];
    setMessages(newHistory);
    setUserInput("");
    setLoading(true);
    setDitoMood("thinking");

    // Earn some study experience points!
    setStudyPoints((prev) => prev + 15);

    try {
      const response = await fetch("/api/ditto/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: newHistory,
          systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
        }),
      });

      const data = await response.json();

      if (response.ok && data.text) {
        setMessages((prev) => [...prev, { role: "model", parts: [{ text: data.text }] }]);
        setDitoMood("happy");
        // Extra points for completing a step of conversation!
        setStudyPoints((prev) => prev + 25);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "model",
            parts: [
              { text: `⚠️ **디토 통신 오류:** ${data.error || "응답을 받지 못했어요. 죄송해요!"}` },
            ],
          },
        ]);
        setDitoMood("idle");
      }
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          parts: [
            { text: `🔴 **네트워크 장치 장애:** 서버를 구성 중이거나 API 키가 설정되지 않았을 수 있습니다.\n\n상세 정보: ${e.message}` },
          ],
        },
      ]);
      setDitoMood("idle");
    } finally {
      setLoading(false);
    }
  };

  // --- Prompt Shortcut Helpers ---
  const handleShortcutClick = (shortcutType: string) => {
    let msg = "";
    switch (shortcutType) {
      case "topic":
        msg = "디토야! 우리 5학년 1학기 사회나 과학 시간에 배우는 주제 중에서 발표하면 좋은 멋진 주제 3가지만 기발하게 추천해줘! 💡";
        break;
      case "ppt":
        msg = "발표에 써먹을 수 있는 알찬 PPT 화면 구성 방법(도입부, 관람 포인트, 정리하기) 레이아웃을 표 형태로 이쁘게 짜줘! 📊";
        break;
      case "script":
        msg = "발표할 때 긴장하지 않고 씩씩하게 말할 수 있는 발표 오프닝 멘트 대본 예시와 팁을 알려줘! 📝";
        break;
      case "cardnews":
        msg = "환경보호나 태양계 탐사를 다루는 한눈에 들어오는 카드뉴스 내용 4컷 스토리보드를 구성해줘! 📱";
        break;
      default:
        return;
    }
    handleSendMessage(msg);
  };

  // --- Save Document Locally ---
  const handleSaveDoc = () => {
    const modelMessages = messages.filter((m) => m.role === "model");
    if (modelMessages.length === 0) {
      alert("보관함에 저장할 만한 발표 가이드라인 대화가 아직 없어요! 😊");
      return;
    }
    const lastContent = modelMessages[modelMessages.length - 1].parts[0].text;
    const title = docTitleInput.trim() || `${studentInfo.name}의 발표자료 기획안 (${new Date().toLocaleDateString()})`;

    const newDoc: SavedDocument = {
      id: Date.now().toString(),
      title,
      content: lastContent,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const updated = [newDoc, ...savedDocs];
    setSavedDocs(updated);
    localStorage.setItem("dito-saved-documents", JSON.stringify(updated));
    setDocTitleInput("");
    setShowSaveModal(false);

    confetti({
      particleCount: 50,
      angle: 60,
      spread: 55,
      origin: { x: 0 },
    });
    alert("📝 내 발표 보관함에 저장이 완료되었어요!");
  };

  const handleDeleteSavedDoc = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("이 저장된 보관 자료를 삭제할까요?")) {
      const filtered = savedDocs.filter((d) => d.id !== id);
      setSavedDocs(filtered);
      localStorage.setItem("dito-saved-documents", JSON.stringify(filtered));
    }
  };

  const handleApplySavedDoc = (content: string) => {
    // Add the saved content as model response so they can view/print
    setMessages((prev) => [
      ...prev,
      { role: "user", parts: [{ text: "💾 내 보관함에서 꺼내온 자료를 살펴보고 싶어!" }] },
      { role: "model", parts: [{ text: content }] },
    ]);
  };

  // --- Print/Export PDF + Sim Email ---
  const handleExportToPDF = () => {
    const botMessages = messages.filter((m) => m.role === "model");
    if (botMessages.length === 0) {
      alert("아직 디토와 만든 발표 저작 양식이 없어요! 먼저 대화를 나누어서 멋진 템플릿을 완성해보세요! 🚀");
      return;
    }

    // Capture the latest rendered message inner HTML
    const latestBubbleNode = document.getElementById(`msg-${messages.length - 1}`);
    const fallbackText = botMessages[botMessages.length - 1].parts[0].text;
    const innerHtmlToUse = latestBubbleNode ? latestBubbleNode.innerHTML : fallbackText;

    // Create container and styled document
    const element = document.createElement("div");
    element.style.padding = "35px";
    element.style.backgroundColor = "#FFFFFF";
    element.style.color = "#111827";
    element.style.fontFamily = "'Gothic A1', AppleSDGothicNeo, sans-serif";
    element.innerHTML = `
      <div style="border: 3px dashed #6C5CE7; padding: 24px; margin-bottom: 30px; border-radius: 16px; background-color: #F8F9FA;">
        <h1 style="color:#6C5CE7; margin-top:0; margin-bottom: 8px; font-size: 26px; font-family:'Gaegu', cursive;">🤖 발표 대장 디토와 완성한 저작 계획서</h1>
        <p style="margin: 4px 0; font-size: 15px; color: #4B5563;">
          🎉 <b>작성자:</b> 5학년 ${studentInfo.stuClass}반 ${studentInfo.num}번 <b>${studentInfo.name}</b> 친구
        </p>
        <p style="margin: 4px 0; font-size: 15px; color: #4B5563;">
          📧 <b>발송 이메일:</b> ${studentInfo.email}
        </p>
        <p style="margin: 4px 0; font-size: 13px; color: #9CA3AF;">
          인쇄일자: ${new Date().toLocaleString()} (학습지 번정)
        </p>
      </div>
      <div class="markdown-body" style="font-size: 15px; line-height: 1.8;">
        ${innerHtmlToUse}
      </div>
    `;

    const html2pdf = (window as any).html2pdf;
    if (!html2pdf) {
      alert("PDF 라이브러리가 준비되지 않았습니다. 인터넷 상태를 확인해 주세요.");
      return;
    }

    const opt = {
      margin: 15,
      filename: `${studentInfo.name}_디토_발표자료_${new Date().toISOString().slice(0,10)}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, letterRendering: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    };

    // Trigger visual confetti
    confetti({
      particleCount: 150,
      spread: 80,
      origin: { y: 0.6 },
    });

    html2pdf()
      .set(opt)
      .from(element)
      .save()
      .then(() => {
        // Run full-stack simulation logging / email request
        return fetch("/api/ditto/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: studentInfo.name,
            email: studentInfo.email,
            grade: studentInfo.grade,
            stuClass: studentInfo.stuClass,
            num: studentInfo.num,
            content: fallbackText,
          }),
        });
      })
      .then((res) => res.json())
      .then((data) => {
        alert(
          `🎉 축하해요, ${studentInfo.name} 친구!\n\n1. [${opt.filename}] 파일이 다운로드 폴더에 안전하게 PDF 파일로 저장되었습니다!\n2. 입력해 준 메일(${studentInfo.email})로도 디토서버가 마법처럼 완벽전송해 주었답니다! 꼭 메일함을 확인하러 가 보세요! `
        );
        setStudyPoints((prev) => prev + 50); // huge points for exporting!
      })
      .catch((err) => {
        console.error("PDF Export error:", err);
        alert("🔴 PDF 변환 중 예기치 못한 작은 오류가 생렸어요. 다시 가볍게 시도해봐요!");
      });
  };

  // --- Translate ticking duration to readable string ---
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}분 ${remainder}초`;
  };

  return (
    <div className="min-h-screen bg-[#F4F5F9] text-slate-800 font-sans antialiased flex flex-col items-center justify-center p-2 sm:p-4">
      {/* Background patterns */}
      <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-60"></div>

      {serverWarning && (
        <div id="env-secrets-panel" className="w-full max-w-4xl bg-amber-50 border-b-4 border-amber-500 rounded-xl p-4 mb-4 shadow-sm z-50 flex items-start gap-3">
          <AlertTriangle className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-amber-900 text-sm">💡 디토의 똑똑한 두뇌 연결법 (Settings & Secrets)</h4>
            <p className="text-xs text-amber-800 leading-relaxed mt-1">
              {serverWarning} <br />
              <b>해결 방법:</b> 화면 오른쪽 위 톱니바퀴 ⚙️ (Settings)의 <b>Secrets</b> 메뉴에서 
              <code className="bg-amber-100 rounded px-1 py-0.5 mx-1">GEMINI_API_KEY</code>를 발급 받아서 적어주시면, 
              디토가 마법처럼 눈을 뜨고 훌륭한 학교 무대를 준비해 준답니다!
            </p>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!isLoggedIn ? (
          // ================= [1단계: 로그인 정보 입력 화면] =================
          <motion.div
            key="login"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-md bg-white border border-slate-200 shadow-xl rounded-2xl p-6 sm:p-8 z-10 relative overflow-hidden"
            id="login-screen"
          >
            {/* Top decorative badge */}
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#6C5CE7] rounded-bl-full flex justify-end p-4 text-white font-display text-sm font-bold opacity-10">
              Dito
            </div>

            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-purple-50 ring-4 ring-purple-50 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-bounce">
                <span className="text-4xl text-indigo-700">🤖</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-800 tracking-tight">👋 안녕! 난 발표 머신 디토야!</h2>
              <p className="text-slate-500 text-sm mt-1.5 leading-normal">
                친구들의 멋진 학교 무대를 기획하고 <br />
                발표 저작 자료(PPT/보고서)를 쉽게 만들도록 도와줄게!
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5 flex flex-col" id="input-group-name">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <User size={13} className="text-[#6C5CE7]" /> 이름
                </label>
                <input
                  type="text"
                  required
                  placeholder="예: 홍길동"
                  className="w-full border border-slate-200 focus:border-[#6C5CE7] rounded-xl px-4 py-3 text-sm transition outline-none"
                  value={studentInfo.name}
                  onChange={(e) => setStudentInfo({ ...studentInfo, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5 flex flex-col" id="input-group-grade">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <GraduationCap size={13} className="text-[#6C5CE7]" /> 학년
                  </label>
                  <input
                    type="number"
                    readOnly
                    value={studentInfo.grade}
                    className="w-full border border-slate-150 bg-slate-50 text-slate-400 font-bold text-center rounded-xl py-3 text-sm outline-none"
                  />
                </div>

                <div className="space-y-1.5 flex flex-col" id="input-group-class">
                  <label className="text-xs font-bold text-slate-700 text-center">반</label>
                  <input
                    type="number"
                    required
                    placeholder="예: 3"
                    className="w-full border border-slate-200 focus:border-[#6C5CE7] rounded-xl text-center py-3 text-sm transition outline-none"
                    value={studentInfo.stuClass}
                    onChange={(e) => setStudentInfo({ ...studentInfo, stuClass: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5 flex flex-col" id="input-group-num">
                  <label className="text-xs font-bold text-slate-700 text-center">번호</label>
                  <input
                    type="number"
                    required
                    placeholder="예: 14"
                    className="w-full border border-slate-200 focus:border-[#6C5CE7] rounded-xl text-center py-3 text-sm transition outline-none"
                    value={studentInfo.num}
                    onChange={(e) => setStudentInfo({ ...studentInfo, num: e.target.value })}
                  />
                </div>
              </div>

              <p className="text-[11px] text-[#6C5CE7] bg-purple-50 px-3 py-1.5 rounded-lg text-center leading-normal">
                💡 <b>초등 5학년 교육 매칭:</b> 국어 발표하기 단원부터 사회 지리와 역사 단원, 과학 은하 단원까지의 맞춤 가이드를 구성해요!
              </p>

              <div className="space-y-1.5 flex flex-col" id="input-group-email">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Mail size={13} className="text-[#6C5CE7]" /> 완성본 보낼 이메일 주소
                </label>
                <input
                  type="email"
                  required
                  placeholder="예: child@school.es.kr"
                  className="w-full border border-slate-200 focus:border-[#6C5CE7] rounded-xl px-4 py-3 text-sm transition outline-none"
                  value={studentInfo.email}
                  onChange={(e) => setStudentInfo({ ...studentInfo, email: e.target.value })}
                />
              </div>

              <button
                type="submit"
                id="btn-login-submit"
                className="w-full mt-4 bg-[#6C5CE7] hover:bg-[#5544D2] text-white font-bold py-3.5 px-4 rounded-xl shadow-lg shadow-purple-100 hover:scale-[1.01] transition duration-200 flex items-center justify-center gap-2 transform active:scale-98"
              >
                디토와 토할 준비 끝! 시작하기 🚀
              </button>
            </form>
          </motion.div>
        ) : (
          // ================= [2단계: 메인 챗봇 대화 화면] =================
          <motion.div
            key="chat"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-5xl h-[92vh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden z-10"
            id="chat-screen"
          >
            {/* Left sidebar: Stats, shortcuts, saved docs */}
            <div className="w-full md:w-80 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0">
              {/* Header profile */}
              <div className="p-5 bg-white border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#6C5CE7] rounded-xl flex items-center justify-center font-display text-white font-bold text-xl">
                    {studentInfo.name ? studentInfo.name.charAt(0) : "D"}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm leading-tight">{studentInfo.name} 친구</h4>
                    <span className="text-[11px] text-slate-400 font-bold block mt-0.5">
                      5학년 {studentInfo.stuClass}반 {studentInfo.num}번
                    </span>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 px-2.5 py-1.5 rounded-lg transition font-medium"
                >
                  종료
                </button>
              </div>

              {/* Study Stats Widget */}
              <div className="p-4 border-b border-slate-100 grid grid-cols-2 gap-2 bg-slate-50/50">
                <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center">
                  <Clock size={16} className="text-[#6C5CE7] mb-1" />
                  <span className="text-[10px] text-slate-400 font-bold">집중 공부 시간</span>
                  <span className="text-xs font-bold text-slate-700 mt-0.5">{formatTime(studyTime)}</span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center">
                  <Flame size={16} className="text-amber-500 mb-1 animate-pulse" />
                  <span className="text-[10px] text-slate-400 font-bold">디토 공부 점수</span>
                  <span className="text-xs font-bold text-slate-700 mt-0.5">{studyPoints} 점</span>
                </div>
              </div>

              {/* Dito Character Reaction Box */}
              <div className="p-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50/20">
                <div className="w-12 h-12 bg-purple-50 border border-purple-100/50 rounded-2xl flex items-center justify-center text-2xl relative">
                  {ditoMood === "greeting" && (
                    <span className="animate-wiggle">👋</span>
                  )}
                  {ditoMood === "idle" && "😊"}
                  {ditoMood === "thinking" && (
                    <span className="animate-spin duration-300">💭</span>
                  )}
                  {ditoMood === "happy" && "🏆"}

                  {/* Little state glow */}
                  <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"></span>
                </div>
                <div>
                  <h5 className="text-slate-700 font-bold text-xs">학습 코치 디토 수석</h5>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
                    {ditoMood === "thinking" && "생각 고리 연결 중... 기다려줘!"}
                    {ditoMood === "happy" && "우와, 기막힌 기획이 나왔어요!"}
                    {ditoMood === "idle" && "친구의 질문을 언제나 기다려요!"}
                    {ditoMood === "greeting" && "환영해요! 멋지게 기획해요!"}
                  </p>
                </div>
              </div>

              {/* Saved documents container */}
              <div className="flex-1 overflow-y-auto p-4 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold text-slate-600 flex items-center gap-1.5">
                    <FolderHeart size={14} className="text-red-500" /> 내 발표 보관함 ({savedDocs.length})
                  </span>
                  {messages.length > 0 && (
                    <button
                      onClick={() => setShowSaveModal(true)}
                      className="text-[10px] bg-purple-50 hover:bg-purple-100 text-[#6C5CE7] font-bold px-2 py-1 rounded transition"
                    >
                      현재 기록물 보관 💾
                    </button>
                  )}
                </div>

                {savedDocs.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-2xl p-4 text-center my-2">
                    <span className="text-2xl mb-1 text-slate-300">🎒</span>
                    <p className="text-[10px] text-slate-400 leading-normal">
                      아직 보관소에 저장된 문서가 없어요.<br />
                      디토와 유익한 한마당을 이룬 후 단번에 저장해 보아요!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 flex-1">
                    {savedDocs.map((doc) => (
                      <div
                        key={doc.id}
                        onClick={() => handleApplySavedDoc(doc.content)}
                        className="bg-slate-50 hover:bg-slate-100 border border-slate-150 rounded-lg p-3 cursor-pointer transition group relative flex justify-between items-start"
                      >
                        <div>
                          <h6 className="font-bold text-xs text-slate-700 line-clamp-1">{doc.title}</h6>
                          <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                            <Clock size={10} />
                            <span>{doc.timestamp}</span>
                          </div>
                        </div>
                        <button
                          onClick={(e) => handleDeleteSavedDoc(doc.id, e)}
                          className="text-slate-300 hover:text-red-600 p-0.5 rounded transition"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right main panel: Chat messages and bottom input */}
            <div className="flex-1 flex flex-col min-w-0 bg-white">
              {/* Chat room banner */}
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-white z-10 shadow-xs">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 bg-green-500 rounded-full"></div>
                  <h3 className="font-bold text-slate-800 text-sm">발표 대장 디토와 대화 중</h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportToPDF}
                    id="btn-export-pdf"
                    className="bg-[#2ECC71] hover:bg-[#27AE60] text-white text-xs font-bold py-2.5 px-4 rounded-xl flex items-center gap-1.5 shadow-md shadow-green-100 active:scale-95 transition"
                  >
                    <Download size={13} />
                    <span>메일로 쏘기 & PDF 저장</span>
                  </button>
                </div>
              </div>

              {/* Message scroll list */}
              <div className="flex-1 overflow-y-auto p-6 bg-[#F4F5F9] space-y-6" id="chat-messages">
                <AnimatePresence initial={false}>
                  {messages.map((msg, index) => {
                    const isBot = msg.role === "model";
                    return (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex ${isBot ? "justify-start" : "justify-end"}`}
                      >
                        <div className={`flex items-start gap-4 max-w-[85%] sm:max-w-[75%] ${isBot ? "" : "flex-row-reverse"}`}>
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0 ${
                            isBot ? "bg-[#6C5CE7] text-white" : "bg-slate-200 text-slate-600"
                          }`}>
                            {isBot ? "🤖" : studentInfo.name ? studentInfo.name.charAt(0) : "홍"}
                          </div>
                          <div
                            className={`rounded-2xl px-5 py-4 text-sm shadow-sm leading-relaxed ${
                              isBot
                                ? "bg-white text-slate-800 rounded-tl-none border border-slate-200"
                                : "bg-[#6C5CE7] text-white rounded-tr-none shadow-md"
                            }`}
                          >
                            {isBot ? (
                              <div className="markdown-body" id={`msg-${index}`}>
                                <ReactMarkdown>{msg.parts[0].text}</ReactMarkdown>
                              </div>
                            ) : (
                              <p className="whitespace-pre-wrap font-medium">{msg.parts[0].text}</p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {loading && (
                  <div className="flex justify-start">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-full bg-[#6C5CE7] text-white flex items-center justify-center text-lg shrink-0 animate-pulse">
                        🤖
                      </div>
                      <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none px-5 py-4 text-sm flex items-center gap-2 shadow-sm text-slate-500">
                        <span className="w-2 h-2 bg-[#6C5CE7] rounded-full animate-bounce"></span>
                        <span className="w-2 h-2 bg-[#6C5CE7] rounded-full animate-bounce delay-100"></span>
                        <span className="w-2 h-2 bg-[#6C5CE7] rounded-full animate-bounce delay-200"></span>
                        <span className="text-slate-600 font-bold pl-1.5 text-xs">디토 생각 보따리가 돌고 있어요...</span>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Shortcuts panel (before input) */}
              <div className="p-3 bg-slate-50 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  onClick={() => handleShortcutClick("topic")}
                  className="bg-white hover:bg-purple-50/50 border border-slate-200 hover:border-[#6C5CE7]/30 p-2 rounded-xl text-center shadow-xs text-[11px] font-bold text-slate-600 transition duration-150 flex items-center justify-center gap-1"
                >
                  💡 사회/과학 주제 추천
                </button>
                <button
                  onClick={() => handleShortcutClick("ppt")}
                  className="bg-white hover:bg-purple-50/50 border border-slate-200 hover:border-[#6C5CE7]/30 p-2 rounded-xl text-center shadow-xs text-[11px] font-bold text-slate-600 transition duration-150 flex items-center justify-center gap-1"
                >
                  📊 멋진 PPT 발표 양식
                </button>
                <button
                  onClick={() => handleShortcutClick("cardnews")}
                  className="bg-white hover:bg-purple-50/50 border border-slate-200 hover:border-[#6C5CE7]/30 p-2 rounded-xl text-center shadow-xs text-[11px] font-bold text-slate-600 transition duration-150 flex items-center justify-center gap-1"
                >
                  📱 인기 가득 카드뉴스
                </button>
                <button
                  onClick={() => handleShortcutClick("script")}
                  className="bg-white hover:bg-purple-50/50 border border-slate-200 hover:border-[#6C5CE7]/30 p-2 rounded-xl text-center shadow-xs text-[11px] font-bold text-slate-600 transition duration-150 flex items-center justify-center gap-1"
                >
                  📝 발표 당당 대본 팁
                </button>
              </div>

              {/* Chat action box */}
              <div className="p-4 border-t border-slate-200 bg-white flex gap-3 items-center">
                <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center gap-2 shadow-xs">
                  <input
                    type="text"
                    placeholder="디토에게 궁금한 것을 물어보세요..."
                    className="bg-transparent flex-1 outline-none text-slate-700 text-sm"
                    value={userInput}
                    id="user-input"
                    onChange={(e) => setUserInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleSendMessage();
                      }
                    }}
                    disabled={loading}
                  />
                </div>
                <button
                  onClick={() => handleSendMessage()}
                  id="btn-send"
                  disabled={loading || !userInput.trim()}
                  className="w-12 h-12 bg-[#6C5CE7] hover:bg-[#5544D2] text-white rounded-xl flex items-center justify-center shadow-lg shadow-purple-100 shrink-0 transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send size={18} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Save Document Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl border border-indigo-100">
            <h3 className="font-display text-lg text-indigo-600 font-bold mb-2">💾 발표 보관함에 저장하기</h3>
            <p className="text-xs text-slate-500 leading-normal mb-4">
              디토가 마지막에 제시한 맞춤 발표 가이드를 나만의 가방에 쏘옥 보관할게요. 멋진 제목을 적어볼까요?
            </p>
            <input
              type="text"
              placeholder="예: 우리 동네 지리 발표안"
              className="w-full border-2 border-slate-200 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-sm outline-none transition mb-4"
              value={docTitleInput}
              onChange={(e) => setDocTitleInput(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowSaveModal(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 py-2 rounded-xl text-xs font-bold transition"
              >
                취소
              </button>
              <button
                onClick={handleSaveDoc}
                className="flex-1 bg-[#6C5CE7] hover:bg-[#5544D2] text-white py-2 rounded-xl text-xs font-bold transition"
              >
                보관하기 🚀
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
