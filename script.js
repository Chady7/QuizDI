const STORAGE_KEY = "quiz-immuno-infection-v2";
let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
let visibleIds = QUESTIONS.map(q => q.id);
let wrongOnly = false;

const quizEl = document.getElementById("quiz");
const sectionFilter = document.getElementById("sectionFilter");
const yearFilter = document.getElementById("yearFilter");
const searchInput = document.getElementById("searchInput");
const progressText = document.getElementById("progressText");
const scoreText = document.getElementById("scoreText");

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function byId(id) {
  return QUESTIONS.find(q => q.id === id);
}

function userAnswer(q) {
  return state[q.id]?.answer ?? null;
}

function isRevealed(q) {
  return Boolean(state[q.id]?.revealed);
}

function isDetailOpen(q, optionIndex) {
  return Boolean(state[q.id]?.detailsOpen?.[optionIndex]);
}

function isAnswered(q) {
  const ans = userAnswer(q);
  if (ans === null || ans === undefined) return false;

  if (q.mode === "single") {
    return Number.isInteger(ans);
  }

  if (q.mode === "multiple") {
    return Array.isArray(ans) && ans.some(v => v === true);
  }

  if (q.mode === "truefalse") {
    // Une question V/F est considérée répondue seulement quand toutes les propositions ont reçu Vrai ou Faux.
    // Avant, le code testait seulement une valeur true, ce qui faisait apparaître le corrigé après un clic sur “Vrai”.
    return Array.isArray(ans) && q.options.every((_, i) => ans[i] === true || ans[i] === false);
  }

  return false;
}

function hasPartialAnswer(q) {
  const ans = userAnswer(q);
  if (q.mode === "single") return Number.isInteger(ans);
  if (!Array.isArray(ans)) return false;
  return ans.some(v => v === true || v === false);
}

function isCorrect(q) {
  const ans = userAnswer(q);
  if (!isAnswered(q)) return false;

  if (q.mode === "single") {
    return ans === q.answers[0];
  }

  if (q.mode === "multiple") {
    return q.options.every((_, i) => Boolean(ans[i]) === Boolean(q.answers[i]));
  }

  if (q.mode === "truefalse") {
    return q.options.every((_, i) => ans[i] === Boolean(q.answers[i]));
  }

  return false;
}

function fillFilters() {
  const sections = ["Toutes", ...new Set(QUESTIONS.map(q => q.section).filter(Boolean))];
  sectionFilter.innerHTML = sections.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");

  const years = ["Toutes", ...new Set(QUESTIONS.map(q => q.year).filter(Boolean))];
  yearFilter.innerHTML = years.map(y => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join("");
}

function applyFilters() {
  const sec = sectionFilter.value;
  const year = yearFilter.value;
  const query = searchInput.value.trim().toLowerCase();

  visibleIds = QUESTIONS.filter(q => {
    if (sec !== "Toutes" && q.section !== sec) return false;
    if (year !== "Toutes" && q.year !== year) return false;
    if (wrongOnly && (!isAnswered(q) || isCorrect(q))) return false;

    if (query) {
      const hay = [q.question, q.section, q.year, ...q.options].join(" ").toLowerCase();
      if (!hay.includes(query)) return false;
    }

    return true;
  }).map(q => q.id);

  render();
}

function render() {
  updateScore();

  if (!visibleIds.length) {
    quizEl.innerHTML = `<div class="empty-state">Aucune question ne correspond aux filtres.</div>`;
    return;
  }

  quizEl.innerHTML = visibleIds.map(id => renderCard(byId(id))).join("");
}

function renderCard(q) {
  const answered = isAnswered(q);
  const partial = hasPartialAnswer(q);
  const revealed = isRevealed(q);
  const checked = answered ? isCorrect(q) : null;
  const feedbackClass = !revealed ? "warn" : (!answered ? "warn" : (checked ? "good" : "bad"));
  const feedback = revealed ? correctionHtml(q) : "Choisis tes réponses, puis clique sur Corriger pour afficher uniquement le corrigé de cette question.";

  return `<article class="question-card" data-id="${q.id}">
    <div class="question-head">
      <div class="badges">
        <span class="badge">#${q.id}</span>
        <span class="badge">${escapeHtml(q.section)}</span>
        <span class="badge">${escapeHtml(q.year)}</span>
        <span class="badge">${modeLabel(q.mode)}</span>
      </div>
      ${statusBadge(q, answered, partial, revealed, checked)}
    </div>
    <p class="question-title">${escapeHtml(q.question)}</p>
    ${renderOptions(q)}
    <div class="card-actions">
      <button type="button" onclick="correctQuestion(${q.id})">Corriger</button>
      <button type="button" class="secondary" onclick="clearQuestion(${q.id})">Effacer</button>
    </div>
    <div id="feedback-${q.id}" class="feedback ${feedbackClass} ${revealed ? "show" : ""}">${feedback}</div>
  </article>`;
}

function statusBadge(q, answered, partial, revealed, checked) {
  if (!revealed && partial) return `<span class="badge">Réponse en cours</span>`;
  if (!revealed) return "";
  if (!answered) return `<span class="badge">Corrigé affiché</span>`;
  return `<span class="badge">${checked ? "Juste" : "À revoir"}</span>`;
}

function renderOptions(q) {
  if (q.mode === "truefalse") {
    const ans = userAnswer(q) || [];

    return `<ul class="option-list">${q.options.map((opt, i) => {
      const selectedTrue = ans[i] === true;
      const selectedFalse = ans[i] === false;
      const cls = answerClass(q, i);

      return `<li class="option ${cls}">
        <div>${escapeHtml(opt)}</div>
        <div class="tf-buttons">
          <button type="button" class="${selectedTrue ? "selected" : ""}" onclick="setTF(${q.id}, ${i}, true)">Vrai</button>
          <button type="button" class="${selectedFalse ? "selected" : ""}" onclick="setTF(${q.id}, ${i}, false)">Faux</button>
        </div>
      </li>`;
    }).join("")}</ul>`;
  }

  if (q.mode === "single") {
    const ans = userAnswer(q);

    return `<ul class="option-list">${q.options.map((opt, i) => {
      const cls = answerClass(q, i);

      return `<li class="option ${cls}"><label class="option-row">
        <input type="radio" name="q-${q.id}" ${ans === i ? "checked" : ""} onchange="setSingle(${q.id}, ${i})" />
        <span>${escapeHtml(opt)}</span>
      </label></li>`;
    }).join("")}</ul>`;
  }

  const ans = userAnswer(q) || [];

  return `<ul class="option-list">${q.options.map((opt, i) => {
    const cls = answerClass(q, i);

    return `<li class="option ${cls}"><label class="option-row">
      <input type="checkbox" ${ans[i] ? "checked" : ""} onchange="setMultiple(${q.id}, ${i}, this.checked)" />
      <span>${escapeHtml(opt)}</span>
    </label></li>`;
  }).join("")}</ul>`;
}

function answerClass(q, i) {
  if (!isRevealed(q)) return "";

  const ans = userAnswer(q);

  if (q.mode === "single") {
    const good = i === q.answers[0];
    const selected = ans === i;
    if (good) return "correct";
    if (selected && !good) return "incorrect";
    return "";
  }

  if (q.mode === "multiple") {
    const user = Boolean(ans?.[i]);
    const good = Boolean(q.answers[i]);
    if (good) return user ? "correct" : "missed";
    if (user && !good) return "incorrect";
    return "";
  }

  if (q.mode === "truefalse") {
    const user = ans?.[i];
    const good = Boolean(q.answers[i]);
    if (user === true || user === false) return user === good ? "correct" : "incorrect";
    return "missed";
  }

  return "";
}

function correctionHtml(q) {
  const answered = isAnswered(q);
  let html = "";

  if (answered) {
    html += isCorrect(q) ? `<strong>Correct.</strong>` : `<strong>Incorrect.</strong>`;
  } else {
    html += `<strong>Corrigé affiché.</strong> <span>La question n’était pas complètement répondue.</span>`;
  }

  html += `<div class="correction-list">`;

  q.options.forEach((opt, i) => {
    html += correctionOptionHtml(q, i, opt);
  });

  html += `</div>`;

  if (q.correctionNote) {
    html += `<p class="correction-note"><em>${escapeHtml(q.correctionNote)}</em></p>`;
  }

  return html;
}

function correctionOptionHtml(q, i, opt) {
  const correctValue = correctLabel(q, i);
  const userValue = userLabel(q, i);
  const detailOpen = isDetailOpen(q, i);
  const detail = detailText(q, i);

  return `<div class="correction-option">
    <div class="correction-main">
      <div class="correction-option-text">${escapeHtml(opt)}</div>
      <div class="answer-meta">
        <span class="pill ${isCorrectOptionValue(q, i) ? "pill-good" : "pill-bad"}">Corrigé : ${correctValue}</span>
        <span class="pill ${userValue === correctValue ? "pill-good" : "pill-neutral"}">Ta réponse : ${userValue}</span>
      </div>
    </div>
    <button type="button" class="detail-btn" onclick="toggleDetail(${q.id}, ${i})">${detailOpen ? "Masquer les détails" : "Plus de détails"}</button>
    <div class="detail-panel ${detailOpen ? "show" : ""}">${detail}</div>
  </div>`;
}

function isCorrectOptionValue(q, i) {
  if (q.mode === "single") return q.answers[0] === i;
  return Boolean(q.answers[i]);
}

function correctLabel(q, i) {
  if (q.mode === "single") return q.answers[0] === i ? "Bonne réponse" : "Mauvaise réponse";
  return Boolean(q.answers[i]) ? "Vrai" : "Faux";
}

function userLabel(q, i) {
  const ans = userAnswer(q);

  if (q.mode === "single") {
    if (!Number.isInteger(ans)) return "—";
    return ans === i ? "Choisie" : "Non choisie";
  }

  if (q.mode === "multiple") {
    if (!Array.isArray(ans)) return "—";
    return ans[i] ? "Cochée" : "Non cochée";
  }

  if (q.mode === "truefalse") {
    if (!Array.isArray(ans) || ans[i] === null || ans[i] === undefined) return "—";
    return ans[i] ? "Vrai" : "Faux";
  }

  return "—";
}

function detailText(q, i) {
  const custom = q.details?.[i];
  if (custom && custom.trim()) return `<p>${escapeHtml(custom).replace(/\n\n/g, "</p><p>")}</p>`;

  const opt = q.options[i];
  const truth = isCorrectOptionValue(q, i);
  const verdict = truth ? "vraie" : "fausse";

  return `<p>Cette proposition est considérée comme <strong>${verdict}</strong> dans le corrigé. Elle doit être interprétée dans le contexte précis de la question : ${escapeHtml(q.question)}</p>
  <p>Pour rendre cette explication plus pédagogique, complète le champ <code>details</code> de cette question dans <code>data.js</code>. Le site est déjà prêt : dès qu’un détail spécifique existe, il remplace automatiquement ce texte générique.</p>`;
}

function setSingle(id, optionIndex) {
  state[id] = { ...(state[id] || {}), answer: optionIndex };
  save();
  render();
}

function setMultiple(id, optionIndex, value) {
  const q = byId(id);
  const ans = Array.isArray(state[id]?.answer) ? [...state[id].answer] : Array(q.options.length).fill(false);
  ans[optionIndex] = value;
  state[id] = { ...(state[id] || {}), answer: ans };
  save();
  render();
}

function setTF(id, optionIndex, value) {
  const q = byId(id);
  const ans = Array.isArray(state[id]?.answer) ? [...state[id].answer] : Array(q.options.length).fill(null);
  ans[optionIndex] = value;
  state[id] = { ...(state[id] || {}), answer: ans };
  save();
  render();
}

function correctQuestion(id) {
  state[id] = { ...(state[id] || {}), revealed: true };
  save();
  render();
}

function clearQuestion(id) {
  delete state[id];
  save();
  render();
}

function toggleDetail(id, optionIndex) {
  const q = byId(id);
  const detailsOpen = { ...(state[id]?.detailsOpen || {}) };
  detailsOpen[optionIndex] = !detailsOpen[optionIndex];

  state[id] = {
    ...(state[id] || {}),
    revealed: true,
    detailsOpen
  };

  save();
  render();
}

function updateScore() {
  const answered = QUESTIONS.filter(isAnswered);
  const correct = answered.filter(isCorrect);

  progressText.textContent = `${answered.length} / ${QUESTIONS.length} répondues`;
  scoreText.textContent = answered.length ? `Score : ${correct.length}/${answered.length}` : "Score : —";
}

function modeLabel(mode) {
  if (mode === "single") return "Réponse unique";
  if (mode === "multiple") return "Choix multiples";
  return "Vrai / Faux";
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>'"]/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    "\"": "&quot;"
  }[ch]));
}

sectionFilter.addEventListener("change", applyFilters);
yearFilter.addEventListener("change", applyFilters);
searchInput.addEventListener("input", applyFilters);

document.getElementById("shuffleBtn").addEventListener("click", () => {
  visibleIds.sort(() => Math.random() - 0.5);
  render();
});

document.getElementById("resetBtn").addEventListener("click", () => {
  if (confirm("Effacer toutes les réponses sauvegardées ?")) {
    state = {};
    save();
    wrongOnly = false;
    applyFilters();
  }
});

document.getElementById("showAllBtn").addEventListener("click", () => {
  visibleIds.forEach(id => {
    state[id] = { ...(state[id] || {}), revealed: true };
  });

  save();
  render();
});

document.getElementById("hideAllBtn").addEventListener("click", () => {
  visibleIds.forEach(id => {
    if (state[id]) {
      state[id].revealed = false;
      state[id].detailsOpen = {};
    }
  });

  save();
  render();
});

document.getElementById("wrongOnlyBtn").addEventListener("click", () => {
  wrongOnly = true;
  applyFilters();
});

document.getElementById("allQuestionsBtn").addEventListener("click", () => {
  wrongOnly = false;
  applyFilters();
});

fillFilters();
applyFilters();
