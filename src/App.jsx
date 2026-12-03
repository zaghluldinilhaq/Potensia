import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Play,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Award,
  RotateCcw,
  Sparkles,
  HelpCircle,
  ClipboardCheck,
  Home,
  Loader2,
  Upload,
  Clock,
  Shuffle,
  Layers,
  ShieldCheck,
  Bookmark,
  Download,
} from "lucide-react";
import {
  loadWordFromPublic,
  parseSpecificWordFile,
  createShuffledSession,
} from "./utils/wordParser";

export default function App() {
  const [view, setView] = useState("dashboard"); // 'dashboard' | 'exam' | 'result'
  const [loadingWord, setLoadingWord] = useState(true);
  const [wordError, setWordError] = useState("");
  const [sourceName, setSourceName] = useState("soal-mtk.docx");
  const [questionBank, setQuestionBank] = useState({ pg: [], essay: [] });

  const [examData, setExamData] = useState({ pg: [], essay: [] });
  const [activeSection, setActiveSection] = useState("pg"); // 'pg' | 'essay'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pgAnswers, setPgAnswers] = useState({});
  const [essayAnswers, setEssayAnswers] = useState({});
  const [flaggedQuestions, setFlaggedQuestions] = useState({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Modal saat ujian berlangsung
  const [showIncompleteModal, setShowIncompleteModal] = useState(false);
  const [unansweredList, setUnansweredList] = useState({ pg: [], essay: [] });
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Pelacakan unduhan lembar essay & popup sebelum keluar dari halaman hasil
  const [essayDownloaded, setEssayDownloaded] = useState(false);
  const [pendingLeaveAction, setPendingLeaveAction] = useState(null); // 'dashboard' | 'restart' | null

  // Otomatis baca public/soal-mtk.docx di latar belakang tanpa login
  useEffect(() => {
    let active = true;
    async function initQuestions() {
      try {
        setLoadingWord(true);
        setWordError("");
        const parsed = await loadWordFromPublic("/soal-mtk.docx");
        if (!active) return;
        setQuestionBank(parsed);
        setSourceName("soal-mtk.docx");
      } catch (err) {
        if (!active) return;
        setWordError(err.message);
      } finally {
        if (active) setLoadingWord(false);
      }
    }
    initQuestions();
    return () => {
      active = false;
    };
  }, []);

  // Stopwatch waktu pengerjaan
  useEffect(() => {
    if (view !== "exam") return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [view]);

  const formatTime = (sec) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const rem = sec % 60;
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(
      rem
    ).padStart(2, "0")}`;
  };

  const handleManualFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setWordError("");
      const buffer = await file.arrayBuffer();
      const parsed = await parseSpecificWordFile(buffer);
      setQuestionBank(parsed);
      setSourceName(file.name);
    } catch (err) {
      setWordError(err.message);
    }
  };

  // Setiap masuk ke latihan: PG diacak sesama PG, Essay diacak sesama Essay
  const handleStartExam = () => {
    if (questionBank.pg.length === 0) return;
    const shuffled = createShuffledSession(questionBank);
    setExamData(shuffled);
    setPgAnswers({});
    setEssayAnswers({});
    setFlaggedQuestions({});
    setActiveSection("pg");
    setCurrentIndex(0);
    setElapsedSeconds(0);
    setEssayDownloaded(false);
    setPendingLeaveAction(null);
    setShowIncompleteModal(false);
    setShowConfirmModal(false);
    setView("exam");
  };

  const toggleFlag = (questionId) => {
    setFlaggedQuestions((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  const handleFinishClick = () => {
    const emptyPg = examData.pg
      .filter((q) => !pgAnswers[q.id])
      .map((q) => q.displayNumber);
    const emptyEssay = examData.essay
      .filter((q) => !essayAnswers[q.id] || essayAnswers[q.id].trim() === "")
      .map((q) => q.displayNumber);

    if (emptyPg.length > 0 || emptyEssay.length > 0) {
      setUnansweredList({ pg: emptyPg, essay: emptyEssay });
      setShowIncompleteModal(true);
    } else {
      setShowConfirmModal(true);
    }
  };

  const getPgScoreResult = () => {
    const total = examData.pg.length;
    if (total === 0) return { correct: 0, total: 0, score: 0 };
    let correct = 0;
    examData.pg.forEach((q) => {
      if (pgAnswers[q.id] === q.answer) correct += 1;
    });
    const rawScore = (correct / total) * 100;
    return {
      correct,
      total,
      score: Number.isInteger(rawScore) ? rawScore : Number(rawScore.toFixed(2)),
    };
  };

  // Mengunduh khusus Soal & Jawaban Essay dalam format .doc untuk diperiksa manual oleh guru
  const handleDownloadEssayDoc = () => {
    const tanggal = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const essayItemsHtml = examData.essay
      .map((q, idx) => {
        const safeQuestion = q.question.replace(/\n/g, "<br/>");
        const userText = essayAnswers[q.id]?.trim()
          ? essayAnswers[q.id].replace(/\n/g, "<br/>")
          : "<i>(Tidak ada jawaban yang diisi)</i>";

        return `
          <div style="margin-bottom: 18px; border: 1px solid #cbd5e1; padding: 12px 16px; border-radius: 6px;">
            <p style="margin: 0 0 8px 0; font-weight: bold; color: #0f172a;">
              Soal Essay No. ${idx + 1} (Nomor Asli Bank Soal: #${q.originalNumber})
            </p>
            <p style="margin: 0 0 10px 0; color: #1e293b;">${safeQuestion}</p>
            <div style="background-color: #f8fafc; border-left: 3px solid #2563eb; padding: 10px 12px;">
              <p style="margin: 0 0 4px 0; font-size: 11pt; font-weight: bold; color: #2563eb;">Jawaban Siswa:</p>
              <p style="margin: 0; color: #0f172a;">${userText}</p>
            </div>
            <p style="margin: 10px 0 0 0; font-size: 10pt; color: #64748b;">
              Skor / Catatan Guru: ....................................................
            </p>
          </div>
        `;
      })
      .join("");

    const docHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8" />
          <title>Lembar Jawaban Essay Potensia</title>
        </head>
        <body style="font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #0f172a;">
          <h2 style="margin-bottom: 4px; color: #1d4ed8;">LEMBAR JAWABAN ESSAY MATEMATIKA — POTENSIA</h2>
          <p style="margin-top: 0; color: #475569; font-size: 10pt;">
            Tanggal Pengerjaan: ${tanggal} &nbsp;|&nbsp; Durasi Tes: ${formatTime(
      elapsedSeconds
    )} &nbsp;|&nbsp; Status: Koreksi Manual Guru
          </p>
          <p style="margin: 12px 0 18px 0; font-size: 11pt;">
            Nama Siswa: .................................................... &nbsp;&nbsp;&nbsp; Kelas: ..........................
          </p>
          <hr style="border: none; border-top: 1px solid #cbd5e1; margin-bottom: 18px;" />
          ${essayItemsHtml}
        </body>
      </html>
    `;

    const blob = new Blob(["\ufeff", docHtml], {
      type: "application/msword;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Lembar-Jawaban-Essay-Potensia-${new Date()
      .toISOString()
      .slice(0, 10)}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setEssayDownloaded(true);
  };

  // Cek apakah essay sudah diunduh sebelum meninggalkan halaman hasil
  const handleLeaveResultRequest = (targetAction) => {
    if (!essayDownloaded && examData.essay.length > 0) {
      setPendingLeaveAction(targetAction);
      return;
    }
    if (targetAction === "restart") {
      handleStartExam();
    } else {
      setView("dashboard");
    }
  };

  const executePendingLeaveAction = () => {
    const action = pendingLeaveAction;
    setPendingLeaveAction(null);
    if (action === "restart") {
      handleStartExam();
    } else {
      setView("dashboard");
    }
  };

  // ==================== 1. DASHBOARD BELAJAR MATEMATIKA ====================
  if (view === "dashboard") {
    return (
      <div>
        <header className="topbar">
          <div className="topbar-inner">
            <div className="brand-btn">
              <div className="brand-logo">∑</div>
              <div>
                <div className="brand-title">Potensia</div>
                <div style={{ fontSize: "12px", color: "#64748b" }}>
                  Dashboard Belajar & Tes Matematika
                </div>
              </div>
            </div>

            <div className="badge-nologin">
              <ShieldCheck size={16} />
              <span>Masuk Tanpa Login</span>
            </div>
          </div>
        </header>

        <main className="dashboard-container">
          <div>
            <div className="pill-tag">
              <Shuffle size={14} />
              <span>Soal Teracak Otomatis Setiap Masuk Latihan</span>
            </div>

            <h1 className="hero-title">
              Uji Pemahaman <span>Matematika</span> dengan Nyaman & Fokus
            </h1>

            <p className="hero-desc">
              Selamat mengerjakan dengan baik dan jujur.
            </p>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">
                  <Layers size={15} />
                  <span>Pilihan Ganda</span>
                </div>
                <div className="stat-value">{questionBank.pg.length} Soal</div>
                <div className="stat-sub">Poin Sempurna: 100</div>
              </div>

              <div className="stat-card">
                <div className="stat-label" style={{ color: "#0d9488" }}>
                  <BookOpen size={15} />
                  <span>Soal Essay</span>
                </div>
                <div className="stat-value">{questionBank.essay.length} Soal</div>
                <div className="stat-sub">Diperiksa Manual Guru</div>
              </div>

              <div className="stat-card">
                <div className="stat-label" style={{ color: "#059669" }}>
                  <Sparkles size={15} />
                  <span>Pengacakan</span>
                </div>
                <div className="stat-value">Terpisah</div>
                <div className="stat-sub">PG & Essay Diacak Ulang</div>
              </div>
            </div>

            <button
              className="btn-primary-lg"
              onClick={handleStartExam}
              disabled={loadingWord || questionBank.pg.length === 0}
            >
              <Play size={18} fill="currentColor" />
              <span>Masuk ke Latihan</span>
            </button>
          </div>

          <div className="bank-card">
            <div className="bank-header">
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div className="bank-icon">
                  <FileText size={22} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "16px" }}>Status Bank Soal</div>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>
                    Sinkronisasi Dokumen Word
                  </div>
                </div>
              </div>
              <span className="status-pill">Siap Digunakan</span>
            </div>

            {loadingWord ? (
              <div
                className="info-box"
                style={{ display: "flex", alignItems: "center", gap: "10px" }}
              >
                <Loader2 size={18} />
                <span>Memuat soal dari public/soal-mtk.docx...</span>
              </div>
            ) : wordError ? (
              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: "14px",
                  padding: "16px",
                  fontSize: "13px",
                  color: "#b91c1c",
                }}
              >
                <p style={{ fontWeight: 700, marginBottom: "6px" }}>
                  File Word soal-mtk.docx belum terbaca:
                </p>
                <p style={{ marginBottom: "12px" }}>{wordError}</p>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#2563eb",
                    color: "#fff",
                    padding: "8px 14px",
                    borderRadius: "10px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Upload size={15} />
                  <span>Pilih File Word (.docx)</span>
                  <input
                    type="file"
                    accept=".docx"
                    onChange={handleManualFileChange}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="info-box">
                  <div className="info-row">
                    <span style={{ color: "#64748b" }}>Sumber Data Aktif</span>
                    <strong>{sourceName}</strong>
                  </div>
                  <div
                    className="info-row"
                    style={{
                      borderTop: "1px solid #e2e8f0",
                      marginTop: "6px",
                      paddingTop: "10px",
                    }}
                  >
                    <span style={{ color: "#64748b" }}>Jumlah Butir Soal</span>
                    <strong style={{ color: "#2563eb" }}>
                      {questionBank.pg.length} Pilihan Ganda • {questionBank.essay.length}{" "}
                      Essay
                    </strong>
                  </div>
                </div>

                <div className="rules-box">
                  <strong style={{ color: "#1e40af" }}>Ketentuan Sesi Ujian:</strong>
                  <ul>
                    <li>File Word tidak ditampilkan; soal muncul satu per satu.</li>
                    <li>Urutan soal & opsi jawaban PG diacak otomatis setiap sesi.</li>
                    <li>Urutan soal Essay diacak terpisah pada bagian Essay.</li>
                    <li>Kunci jawaban terbuka otomatis setelah Anda menekan Selesai.</li>
                  </ul>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    );
  }

  // ==================== 2. HALAMAN UJIAN ====================
  if (view === "exam") {
    const activeList = activeSection === "pg" ? examData.pg : examData.essay;
    const currentQuestion = activeList[currentIndex];
    const answeredPgCount = Object.keys(pgAnswers).length;
    const answeredEssayCount = Object.values(essayAnswers).filter(
      (v) => v && v.trim() !== ""
    ).length;

    const totalQuestions = examData.pg.length + examData.essay.length;
    const totalAnswered = answeredPgCount + answeredEssayCount;
    const progressPercent =
      totalQuestions > 0 ? Math.round((totalAnswered / totalQuestions) * 100) : 0;

    const globalQuestionNumber =
      activeSection === "pg"
        ? currentIndex + 1
        : examData.pg.length + currentIndex + 1;

    const isCurrentFlagged = currentQuestion
      ? Boolean(flaggedQuestions[currentQuestion.id])
      : false;

    return (
      <div>
        <header className="topbar">
          <div className="topbar-inner">
            <div className="topbar-left">
              <button
                className="brand-btn"
                onClick={() => setView("dashboard")}
                title="Kembali ke Dashboard"
              >
                <div className="brand-logo">∑</div>
                <span className="brand-title">Potensia</span>
              </button>

              <nav className="nav-tabs">
                <button
                  className={`nav-tab ${activeSection === "pg" ? "active" : ""}`}
                  onClick={() => {
                    setActiveSection("pg");
                    setCurrentIndex(0);
                  }}
                >
                  Pilihan Ganda
                </button>
                <button
                  className={`nav-tab ${activeSection === "essay" ? "active" : ""}`}
                  onClick={() => {
                    setActiveSection("essay");
                    setCurrentIndex(0);
                  }}
                >
                  Essay
                </button>
              </nav>
            </div>

            <div className="topbar-right">
              <div className="timer-box">
                <Clock size={17} color="#64748b" />
                <span>{formatTime(elapsedSeconds)}</span>
              </div>

              <div className="progress-box">
                <div className="progress-label">
                  Soal {globalQuestionNumber} dari {totalQuestions}
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              <button className="btn-finish" onClick={handleFinishClick}>
                <CheckCircle2 size={17} />
                <span>Selesai</span>
              </button>
            </div>
          </div>
        </header>

        <main className="exam-workspace">
          <div className="question-card">
            <div>
              <div className="question-meta">
                <span className="question-num-tag">
                  {activeSection === "pg"
                    ? `SOAL NO. ${currentIndex + 1}`
                    : `SOAL ESSAY NO. ${currentIndex + 1}`}
                </span>
                <span className="question-type-tag">
                  {activeSection === "pg" ? "Pilihan Ganda" : "Essay (Koreksi Guru)"}
                </span>
              </div>

              <p className="question-text">{currentQuestion?.question}</p>

              {activeSection === "pg" && currentQuestion && (
                <div className="options-list">
                  {currentQuestion.shuffledOptions.map((optionText, idx) => {
                    const label = ["A", "B", "C", "D"][idx];
                    const selected = pgAnswers[currentQuestion.id] === optionText;
                    return (
                      <button
                        key={idx}
                        className={`option-item ${selected ? "selected" : ""}`}
                        onClick={() =>
                          setPgAnswers((prev) => ({
                            ...prev,
                            [currentQuestion.id]: optionText,
                          }))
                        }
                      >
                        <span className="radio-circle">
                          {selected && <span className="radio-dot" />}
                        </span>
                        <span className="option-label">
                          <strong>{label}.</strong> {optionText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeSection === "essay" && currentQuestion && (
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#64748b",
                      marginBottom: "8px",
                      textTransform: "uppercase",
                    }}
                  >
                    Jawaban Essay Anda:
                  </label>
                  <textarea
                    className="essay-textarea"
                    value={essayAnswers[currentQuestion.id] || ""}
                    onChange={(e) =>
                      setEssayAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: e.target.value,
                      }))
                    }
                    placeholder="Tuliskan langkah penyelesaian dan jawaban Anda di sini..."
                  />
                </div>
              )}
            </div>

            <div className="question-footer">
              {currentQuestion && (
                <button
                  className={`btn-flag ${isCurrentFlagged ? "active" : ""}`}
                  onClick={() => toggleFlag(currentQuestion.id)}
                >
                  <Bookmark size={15} fill="currentColor" />
                  <span>Ragu-ragu</span>
                </button>
              )}

              <div className="nav-arrows">
                <button
                  className="btn-prev"
                  disabled={activeSection === "pg" && currentIndex === 0}
                  onClick={() => {
                    if (currentIndex > 0) {
                      setCurrentIndex(currentIndex - 1);
                    } else if (activeSection === "essay") {
                      setActiveSection("pg");
                      setCurrentIndex(examData.pg.length - 1);
                    }
                  }}
                >
                  <ChevronLeft size={16} />
                  <span>Sebelumnya</span>
                </button>

                {activeSection === "essay" && currentIndex === examData.essay.length - 1 ? (
                  <button className="btn-finish" onClick={handleFinishClick}>
                    <span>Selesai</span>
                    <CheckCircle2 size={16} />
                  </button>
                ) : (
                  <button
                    className="btn-next"
                    onClick={() => {
                      if (currentIndex < activeList.length - 1) {
                        setCurrentIndex(currentIndex + 1);
                      } else if (activeSection === "pg") {
                        setActiveSection("essay");
                        setCurrentIndex(0);
                      }
                    }}
                  >
                    <span>Selanjutnya</span>
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <aside className="nav-panel">
            <h3 className="nav-panel-title">Peta Navigasi Soal</h3>

            <div className="nav-grid">
              {examData.pg.map((q, idx) => {
                const filled = Boolean(pgAnswers[q.id]);
                const flagged = Boolean(flaggedQuestions[q.id]);
                const active = activeSection === "pg" && currentIndex === idx;

                let statusClass = "";
                if (active) statusClass = "current";
                else if (flagged) statusClass = "flagged";
                else if (filled) statusClass = "answered";

                return (
                  <button
                    key={q.id}
                    className={`nav-num-btn ${statusClass}`}
                    onClick={() => {
                      setActiveSection("pg");
                      setCurrentIndex(idx);
                    }}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="nav-grid nav-grid-essay">
              {examData.essay.map((q, idx) => {
                const filled = Boolean(essayAnswers[q.id]?.trim());
                const flagged = Boolean(flaggedQuestions[q.id]);
                const active = activeSection === "essay" && currentIndex === idx;

                let statusClass = "";
                if (active) statusClass = "current";
                else if (flagged) statusClass = "flagged";
                else if (filled) statusClass = "answered";

                return (
                  <button
                    key={q.id}
                    className={`nav-num-btn ${statusClass}`}
                    onClick={() => {
                      setActiveSection("essay");
                      setCurrentIndex(idx);
                    }}
                  >
                    E{idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="legend-grid">
              <div className="legend-item">
                <span className="legend-dot" style={{ background: "#10b981" }} />
                <span>Sudah Dijawab</span>
              </div>
              <div className="legend-item">
                <span className="legend-dot" style={{ background: "#f59e0b" }} />
                <span>Ragu-ragu</span>
              </div>
              <div className="legend-item">
                <span className="legend-dot" style={{ background: "#e2e8f0" }} />
                <span>Belum Dijawab</span>
              </div>
              <div className="legend-item">
                <span
                  className="legend-dot"
                  style={{ background: "#ffffff", border: "2px solid #2563eb" }}
                />
                <span>Dibuka</span>
              </div>
            </div>
          </aside>
        </main>

        {/* Modal Peringatan Soal Belum Diisi */}
        {showIncompleteModal && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "#fef3c7",
                  color: "#d97706",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "16px",
                }}
              >
                <AlertTriangle size={24} />
              </div>
              <h3 style={{ fontSize: "18px", fontWeight: 800, marginBottom: "8px" }}>
                Masih Ada Soal yang Belum Diisi!
              </h3>
              <p style={{ fontSize: "14px", color: "#475569", marginBottom: "14px" }}>
                Silakan periksa kembali nomor soal berikut yang masih kosong sebelum mengakhiri
                ujian:
              </p>

              <div
                style={{
                  background: "#fffbeb",
                  border: "1px solid #fde68a",
                  borderRadius: "12px",
                  padding: "14px",
                  fontSize: "13px",
                  color: "#92400e",
                }}
              >
                {unansweredList.pg.length > 0 && (
                  <p style={{ marginBottom: "6px" }}>
                    <strong>Pilihan Ganda:</strong> Nomor {unansweredList.pg.join(", ")}
                  </p>
                )}
                {unansweredList.essay.length > 0 && (
                  <p>
                    <strong>Essay:</strong> Nomor {unansweredList.essay.join(", ")}
                  </p>
                )}
              </div>

              <div className="modal-actions">
                <button
                  style={{ background: "#2563eb", color: "#ffffff" }}
                  onClick={() => setShowIncompleteModal(false)}
                >
                  Isi Soal Kosong
                </button>
                <button
                  style={{ border: "1px solid #cbd5e1", color: "#334155" }}
                  onClick={() => {
                    setShowIncompleteModal(false);
                    setShowConfirmModal(true);
                  }}
                >
                  Tetap Selesai
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Konfirmasi Akhir */}
        {showConfirmModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ textAlign: "center" }}>
              <div
                style={{
                  width: "54px",
                  height: "54px",
                  borderRadius: "16px",
                  background: "#eff6ff",
                  color: "#2563eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                }}
              >
                <HelpCircle size={28} />
              </div>
              <h3 style={{ fontSize: "19px", fontWeight: 800, marginBottom: "8px" }}>
                Apakah Anda yakin dengan jawaban Anda?
              </h3>
              <p style={{ fontSize: "14px", color: "#64748b" }}>
                Nilai Pilihan Ganda akan dihitung otomatis (poin sempurna 100) dan jawaban Essay
                akan diperiksa secara manual oleh guru.
              </p>

              <div className="modal-actions">
                <button
                  style={{ border: "1px solid #cbd5e1", color: "#334155" }}
                  onClick={() => setShowConfirmModal(false)}
                >
                  Periksa Lagi
                </button>
                <button
                  style={{ background: "#10b981", color: "#ffffff" }}
                  onClick={() => {
                    setShowConfirmModal(false);
                    setView("result");
                  }}
                >
                  Ya, Yakin
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. HALAMAN HASIL & EVALUASI ====================
  const pgResult = getPgScoreResult();

  return (
    <div className="result-container">
      <div className="result-header-card">
        <div className="result-top">
          <div>
            <span className="badge-nologin" style={{ marginBottom: "10px" }}>
              <CheckCircle2 size={15} />
              <span>Ujian Selesai • Durasi {formatTime(elapsedSeconds)}</span>
            </span>
            <h1 style={{ fontSize: "28px", fontWeight: 800 }}>
              Hasil Evaluasi Matematika Potensia
            </h1>
            <p style={{ fontSize: "14px", color: "#64748b", marginTop: "4px" }}>
              Kunci jawaban dibuka setelah ujian selesai untuk bahan evaluasi Anda.
            </p>
          </div>

          <div className="score-box">
            <div style={{ fontSize: "12px", fontWeight: 800, color: "#1d4ed8" }}>
              NILAI PILIHAN GANDA
            </div>
            <div className="score-number">{pgResult.score}</div>
            <div style={{ fontSize: "12px", color: "#475569", marginTop: "4px" }}>
              Benar {pgResult.correct} dari {pgResult.total} soal (Poin Sempurna: 100)
            </div>
          </div>
        </div>

        <div className="teacher-note">
          <ClipboardCheck size={20} />
          <span>
            <strong>Catatan Bagian Essay:</strong> Jawaban essay Anda akan{" "}
            <strong>diperiksa secara manual oleh guru</strong>. Pastikan Anda sudah
            mengunduh lembar jawaban essay di bawah sebelum kembali ke beranda.
          </span>
        </div>
      </div>

      {/* Rincian Pilihan Ganda */}
      <div className="review-section">
        <h2
          style={{
            fontSize: "18px",
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Award size={20} color="#2563eb" />
          <span>Rincian Jawaban Pilihan Ganda</span>
        </h2>

        {examData.pg.map((q, idx) => {
          const userAns = pgAnswers[q.id];
          const isCorrect = userAns === q.answer;
          return (
            <div key={q.id} className={`review-item ${isCorrect ? "correct" : "wrong"}`}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                  marginBottom: "8px",
                }}
              >
                <strong style={{ fontSize: "14px" }}>
                  {idx + 1}. {q.question}
                </strong>
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    padding: "2px 10px",
                    borderRadius: "999px",
                    background: isCorrect ? "#dcfce7" : "#fee2e2",
                    color: isCorrect ? "#15803d" : "#b91c1c",
                    height: "fit-content",
                  }}
                >
                  {isCorrect ? "Benar" : "Salah"}
                </span>
              </div>
              <div style={{ fontSize: "13px", color: "#334155" }}>
                <p>
                  Jawaban Anda: <strong>{userAns || "(Tidak dijawab)"}</strong>
                </p>
                {!isCorrect && (
                  <p style={{ color: "#15803d", marginTop: "2px" }}>
                    Kunci Jawaban: <strong>{q.answer}</strong>
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Lembar Jawaban Essay + Tombol Unduh Khusus Essay */}
      <div className="review-section">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "8px",
          }}
        >
          <h2
            style={{
              fontSize: "18px",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <BookOpen size={20} color="#0d9488" />
            <span>Lembar Jawaban Essay (Diperiksa Manual oleh Guru)</span>
          </h2>

          <button
            onClick={handleDownloadEssayDoc}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              background: essayDownloaded ? "#059669" : "#0d9488",
              color: "#ffffff",
              padding: "10px 16px",
              borderRadius: "10px",
              fontSize: "13px",
              fontWeight: 700,
              boxShadow: "0 2px 6px rgba(13, 148, 136, 0.25)",
            }}
          >
            {essayDownloaded ? <CheckCircle2 size={16} /> : <Download size={16} />}
            <span>
              {essayDownloaded
                ? "Lembar Essay Sudah Diunduh (.doc)"
                : "Unduh Lembar Jawaban Essay (.doc)"}
            </span>
          </button>
        </div>

        {examData.essay.map((q, idx) => (
          <div key={q.id} className="review-item" style={{ background: "#f8fafc" }}>
            <p style={{ fontSize: "14px", fontWeight: 700, marginBottom: "8px" }}>
              {idx + 1}. {q.question}
            </p>
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px",
                fontSize: "14px",
                whiteSpace: "pre-line",
              }}
            >
              {essayAnswers[q.id]?.trim() ? (
                essayAnswers[q.id]
              ) : (
                <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                  Tidak ada jawaban yang ditulis.
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Tombol Navigasi Bawah (Mengecek unduhan essay sebelum keluar) */}
      <div style={{ display: "flex", justifyContent: "center", gap: "14px", flexWrap: "wrap" }}>
        <button
          className="btn-primary-lg"
          onClick={() => handleLeaveResultRequest("restart")}
        >
          <RotateCcw size={17} />
          <span>Masuk Latihan Lagi (Acak Ulang Soal)</span>
        </button>
        <button
          onClick={() => handleLeaveResultRequest("dashboard")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: "#ffffff",
            border: "1px solid #cbd5e1",
            padding: "14px 24px",
            borderRadius: "14px",
            fontWeight: 700,
            fontSize: "14px",
            color: "#334155",
          }}
        >
          <Home size={17} />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      {/* Popup Peringatan Sebelum Kembali ke Beranda Jika Essay Belum Diunduh */}
      {pendingLeaveAction && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                background: "#fef3c7",
                color: "#d97706",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "16px",
              }}
            >
              <AlertTriangle size={24} />
            </div>

            <h3 style={{ fontSize: "18px", fontWeight: 800, marginBottom: "8px" }}>
              Pastikan Jawaban Essay Sudah Diunduh!
            </h3>
            <p style={{ fontSize: "14px", color: "#475569", lineHeight: 1.6 }}>
              Anda belum mengunduh file <strong>Lembar Jawaban Essay (.doc)</strong>.
              Karena bagian essay diperiksa secara manual oleh guru, jawaban akan hilang
              jika Anda meninggalkan halaman ini tanpa mengunduhnya terlebih dahulu.
            </p>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                marginTop: "22px",
              }}
            >
              <button
                onClick={() => {
                  handleDownloadEssayDoc();
                  executePendingLeaveAction();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  background: "#0d9488",
                  color: "#ffffff",
                  padding: "12px 16px",
                  borderRadius: "12px",
                  fontSize: "14px",
                  fontWeight: 700,
                }}
              >
                <Download size={16} />
                <span>Unduh Essay (.doc) & Lanjutkan</span>
              </button>

              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  onClick={() => setPendingLeaveAction(null)}
                  style={{
                    flex: 1,
                    border: "1px solid #cbd5e1",
                    color: "#334155",
                    padding: "11px",
                    borderRadius: "12px",
                    fontSize: "13px",
                    fontWeight: 700,
                  }}
                >
                  Batal
                </button>
                <button
                  onClick={executePendingLeaveAction}
                  style={{
                    flex: 1,
                    background: "#f1f5f9",
                    color: "#475569",
                    padding: "11px",
                    borderRadius: "12px",
                    fontSize: "13px",
                    fontWeight: 700,
                  }}
                >
                  Tetap Kembali Tanpa Unduh
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}