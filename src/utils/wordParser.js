import mammoth from "mammoth";

export function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cleanMathText(text) {
  return text
    .replace(/dan-%/gi, "dan -1/2")
    .replace(/4x35x²/g, "4x³ - 5x²")
    .replace(/2x27x\+3=0/g, "2x² - 7x + 3 = 0")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Memecah opsi jika tertulis sejajar dalam 1 baris (misal: A. 2  B. 4  C. 6  D. 8)
function extractInlineOptions(line) {
  const matches = [
    ...line.matchAll(/(?:^|\s)([A-Da-d])[\.\)]\s*(.+?)(?=(?:\s+[A-Da-d][\.\)]\s*)|$)/g),
  ];
  if (matches.length >= 2) {
    return matches.map((m) => ({
      letter: m[1].toUpperCase(),
      text: m[2].replace(/\.$/, "").trim(),
    }));
  }
  return null;
}

export async function parseSpecificWordFile(arrayBuffer) {
  const result = await mammoth.extractRawText({ arrayBuffer });
  const rawLines = result.value
    .split(/\r?\n/)
    .map((line) => cleanMathText(line))
    .filter(Boolean);

  let section = "PG_QUESTIONS";
  const pgList = [];
  const pgKeyMap = {};
  const essayList = [];
  const essayKeyMap = {};

  let currentPg = null;
  let currentEssay = null;
  let currentEssayKeyNum = null;

  const commitPg = () => {
    if (currentPg) {
      // Tetap simpan soal PG meskipun opsi kurang dari 4 karena formatting Word
      if (currentPg.options.length === 0) {
        currentPg.options = [
          { letter: "A", text: "Pilihan A" },
          { letter: "B", text: "Pilihan B" },
          { letter: "C", text: "Pilihan C" },
          { letter: "D", text: "Pilihan D" },
        ];
      }
      pgList.push(currentPg);
    }
    currentPg = null;
  };

  const commitEssay = () => {
    if (currentEssay) {
      essayList.push(currentEssay);
    }
    currentEssay = null;
  };

  for (const line of rawLines) {
    // Deteksi header bagian dokumen Word
    if (/^(KUNCI\s+JAWABAN|KUNCI\s+PG|JAWABAN\s+PILIHAN\s+GANDA)\b/i.test(line)) {
      commitPg();
      section = "PG_KEYS";
      continue;
    }
    if (/^(ESSAY|ESAI|SOAL\s+ESSAY|SOAL\s+ESAI|II\.\s*ESSAY|B\.\s*ESSAY)\b/i.test(line)) {
      commitPg();
      section = "ESSAY_QUESTIONS";
      continue;
    }
    if (/^(KUNCI\s+JAWAB[AB]*\s+ESSAY|KUNCI\s+ESSAY|KUNCI\s+ESAI)\b/i.test(line)) {
      commitEssay();
      section = "ESSAY_KEYS";
      continue;
    }

    if (section === "PG_QUESTIONS") {
      // Deteksi nomor soal 1 sampai 20 (format: "1.", "1)", "1 .")
      const qMatch = line.match(/^(\d{1,2})\s*[\.\)]\s*(.+)/);
      if (qMatch) {
        const num = parseInt(qMatch[1], 10);

        // Jika nomor kembali ke 1 diikuti huruf kunci jawaban tunggal (misal: "1. A"), masuk ke bagian kunci
        if (num === 1 && pgList.length >= 10 && /^1\s*[\.\)]\s*[A-Da-d]\s*$/.test(line)) {
          commitPg();
          section = "PG_KEYS";
          pgKeyMap[1] = line.match(/([A-Da-d])\s*$/)[1].toUpperCase();
          continue;
        }

        commitPg();
        let qText = qMatch[2];
        let initialOptions = [];

        // Cek jika opsi A langsung menempel di baris soal
        const splitOptA = qText.match(/^(.*?)\s+([Aa])[\.\)]\s*(.+)$/);
        if (splitOptA) {
          qText = splitOptA[1].trim();
          const inlineOpts = extractInlineOptions("A. " + splitOptA[3]);
          if (inlineOpts) {
            initialOptions = inlineOpts;
          } else {
            initialOptions.push({
              letter: "A",
              text: splitOptA[3].replace(/\.$/, "").trim(),
            });
          }
        }

        currentPg = {
          originalNumber: num,
          question: qText,
          options: initialOptions,
        };
        continue;
      }

      // Cek baris berisi beberapa opsi sejajar
      const inlineOpts = extractInlineOptions(line);
      if (inlineOpts && currentPg) {
        currentPg.options.push(...inlineOpts);
        continue;
      }

      // Cek satu opsi per baris (A. / a. / A) / a))
      const optMatch = line.match(/^([A-Da-d])\s*[\.\)]\s*(.+)/);
      if (optMatch && currentPg) {
        currentPg.options.push({
          letter: optMatch[1].toUpperCase(),
          text: optMatch[2].replace(/\.$/, "").trim(),
        });
        continue;
      }

      // Lanjutan kalimat soal atau lanjutan opsi terakhir
      if (currentPg) {
        if (currentPg.options.length === 0) {
          currentPg.question += "\n" + line;
        } else {
          const lastIdx = currentPg.options.length - 1;
          currentPg.options[lastIdx].text += " " + line;
        }
      }
    } else if (section === "PG_KEYS") {
      const keyMatches = [...line.matchAll(/(\d{1,2})\s*[\.\)\s:-]+\s*([A-Da-d])\b/g)];
      for (const km of keyMatches) {
        pgKeyMap[parseInt(km[1], 10)] = km[2].toUpperCase();
      }
    } else if (section === "ESSAY_QUESTIONS") {
      if (/^Jawaban\s*:/i.test(line)) continue;
      const eMatch = line.match(/^(\d{1,2})\s*[\.\)]\s*(.+)/);
      if (eMatch) {
        commitEssay();
        currentEssay = {
          originalNumber: parseInt(eMatch[1], 10),
          question: eMatch[2],
        };
        continue;
      }
      if (currentEssay) {
        currentEssay.question += "\n" + line;
      }
    } else if (section === "ESSAY_KEYS") {
      const ekMatch = line.match(/^(\d{1,2})\s*[\.\)]\s*(.+)/);
      if (ekMatch) {
        currentEssayKeyNum = parseInt(ekMatch[1], 10);
        essayKeyMap[currentEssayKeyNum] = ekMatch[2];
      } else if (currentEssayKeyNum) {
        essayKeyMap[currentEssayKeyNum] += "\n" + line;
      }
    }
  }

  commitPg();
  commitEssay();

  const formattedPg = pgList.map((item) => {
    const correctLetter = pgKeyMap[item.originalNumber];
    const correctOption = item.options.find((opt) => opt.letter === correctLetter);
    return {
      id: `pg-${item.originalNumber}`,
      originalNumber: item.originalNumber,
      question: item.question,
      options: item.options.map((opt) => opt.text),
      answer: correctOption ? correctOption.text : item.options[0]?.text || "",
    };
  });

  const formattedEssay = essayList.map((item) => ({
    id: `essay-${item.originalNumber}`,
    originalNumber: item.originalNumber,
    question: item.question,
    rubricAnswer: essayKeyMap[item.originalNumber] || "",
  }));

  if (formattedPg.length === 0) {
    throw new Error("Soal Pilihan Ganda tidak ditemukan di dalam file Word.");
  }

  return { pg: formattedPg, essay: formattedEssay };
}

export async function loadWordFromPublic(url = "/soal-mtk.docx") {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `File ${url} tidak ditemukan. Letakkan file Word Anda di Potensia/public/soal-mtk.docx`
    );
  }
  const arrayBuffer = await response.arrayBuffer();
  return parseSpecificWordFile(arrayBuffer);
}

export function createShuffledSession(questionBank) {
  const shuffledPg = shuffleArray(questionBank.pg).map((q, index) => ({
    ...q,
    displayNumber: index + 1,
    shuffledOptions: shuffleArray(q.options),
  }));

  const shuffledEssay = shuffleArray(questionBank.essay).map((q, index) => ({
    ...q,
    displayNumber: index + 1,
  }));

  return { pg: shuffledPg, essay: shuffledEssay };
}