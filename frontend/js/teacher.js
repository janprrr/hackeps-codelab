import { apiFetch } from "./api.js";

const t = window.t;

if (localStorage.getItem("role") !== "teacher") location.href = "index.html";

const CONCEPT_ORDER = ["condicionals", "bucles", "variables", "llistes", "algoritmes"];
const STATUS_KEY = { done: "teacher.fet", in_progress: "teacher.enCurs", stuck: "teacher.encallat", pending: "teacher.pendent" };
const STATUS_ICON = { done: "✓", in_progress: "↗", stuck: "!", pending: "·" };
const MATERIAL_MAX_BYTES = 2 * 1024 * 1024;
const MATERIAL_EXTENSIONS = new Set([".txt", ".md", ".py", ".pdf"]);
const GENERATION_STORAGE_KEY = "teacher-active-generations";
const GENERATION_POLL_INTERVAL_MS = 2000;
const GENERATION_TIMEOUT_MS = 3 * 60 * 1000;
const GENERATION_CONCEPTS = ["condicionals", "bucles", "variables", "llistes", "algoritmes"];
const $ = (id) => document.getElementById(id);

let overviewData = null;
let studentsData = null;
let errorsData = null;
let alertsData = null;
let overviewAvailable = false;
let studentsAvailable = false;
let errorsAvailable = false;
let alertsAvailable = false;
let refreshing = false;
let materialsLoading = false;
const materialsGenerating = new Set();
const materialsGenerationFeedback = new Map();
const generationPolls = new Map();
let draftsRequest = 0;
let draftsData = [];
let pageIsHiding = false;
let aiLoading = false;
let diagnosisRequest = 0;
let focusBeforeDrawer = null;
let segmentData = [];
let segmentsAvailable = true;
let insightData = null;
let insightError = false;
let activeDiagnosis = null;
let dashboardLoaded = false;

function element(tag, className = "", text = "") {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== "") item.textContent = String(text);
  return item;
}

function showState(target, message, kind = "empty") {
  target.replaceChildren();
  const state = element(target.tagName === "UL" ? "li" : "p", `state-message state-${kind}`, message);
  target.append(state);
}

function showSkeleton(target) {
  target.replaceChildren();
  const stack = element("div", "skeleton-stack");
  stack.setAttribute("role", "status");
  for (let i = 0; i < 3; i += 1) stack.append(element("span", "skeleton-line"));
  stack.append(element("span", "sr-only", t("teacher.loading")));
  if (target.tagName === "UL") {
    const item = element("li");
    item.append(stack);
    target.append(item);
  } else {
    target.append(stack);
  }
}

function skeletonKpis() {
  const target = $("kpi-content");
  target.replaceChildren();
  for (let i = 0; i < 4; i += 1) {
    const card = element("article", "kpi-card");
    card.append(element("span", "sr-only", t("teacher.loading")));
    card.append(element("span", "skeleton-line"));
    card.append(element("span", "skeleton-line"));
    target.append(card);
  }
}

function initializeLoading() {
  skeletonKpis();
  showSkeleton($("concept-progress"));
  ["segment-support", "segment-progress", "segment-challenge", "heatmap-status", "errors-chart", "alerts-list", "ai-content"].forEach((id) => showSkeleton($(id)));
}

function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatNumber(value) {
  const locale = { ca: "ca-ES", es: "es-ES", en: "en-US" }[window.i18n.lang] || "ca-ES";
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
}

function conceptLabel(concept) {
  const label = String(concept || "altres");
  const clau = `concept.${label.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`;
  const traduït = t(clau);
  if (traduït !== clau) return traduït;
  return label.charAt(0).toLocaleUpperCase(window.i18n.lang) + label.slice(1);
}

function statusLabel(status) {
  const clau = STATUS_KEY[status] || "teacher.pendent";
  return t(clau);
}

function requestResult(result, isValid, invalidMessage) {
  if (result.status === "rejected") return { ok: false, error: result.reason };
  if (!isValid(result.value)) return { ok: false, error: new Error(invalidMessage) };
  return { ok: true, value: result.value };
}

function httpStatus(error) {
  if (Number.isFinite(error?.status)) return error.status;
  const match = String(error?.message || "").match(/Error\s+(\d{3})/);
  return match ? Number(match[1]) : null;
}

function currentExercise(exerciseId) {
  return overviewData?.exercises?.find((exercise) => String(exercise.exercise_id) === String(exerciseId));
}

function renderKpis() {
  const cards = $("kpi-content");
  cards.replaceChildren();
  const exercises = overviewData?.exercises || [];
  const successValue = overviewAvailable && exercises.length
    ? `${Math.round(exercises.reduce((total, exercise) => total + numberValue(exercise.success_rate), 0) / exercises.length * 100)}%`
    : overviewAvailable ? "—" : t("teacher.unavailable");
  const hardestId = overviewData?.hardest_exercise_id;
  const hardest = exercises.find((exercise) => String(exercise.exercise_id) === String(hardestId));
  const students = studentsData || [];
  const stuckStudents = new Set(students.filter((row) => row.status === "stuck").map((row) => String(row.student_id))).size;
  const attempts = students.reduce((total, row) => total + numberValue(row.attempts), 0);
  const stuckValue = studentsAvailable ? formatNumber(stuckStudents) : t("teacher.unavailable");
  const attemptsValue = studentsAvailable ? formatNumber(attempts) : t("teacher.unavailable");
  const metrics = [
    { label: t("teacher.kpiSuccess"), value: successValue, note: t("teacher.kpiSuccessNote"), style: "kpi-good" },
    { label: t("teacher.kpiStuck"), value: stuckValue, note: t("teacher.kpiStuckNote"), style: stuckStudents ? "kpi-warn" : "" },
    { label: t("teacher.kpiHardest"), value: hardest ? String(hardest.title) : overviewAvailable ? t("teacher.kpiNoAttempts") : t("teacher.unavailable"), note: hardest ? t("teacher.exerciseNumber", { n: hardest.exercise_id }) : t("teacher.kpiHardestNote"), style: "kpi-warn" },
    { label: t("teacher.kpiAttempts"), value: attemptsValue, note: t("teacher.kpiAttemptsNote"), style: "" },
  ];
  metrics.forEach((metric) => {
    const card = element("article", `kpi-card ${metric.style}`.trim());
    card.append(element("p", "kpi-label", metric.label));
    card.append(element("p", "kpi-value", metric.value));
    card.append(element("p", "kpi-note", metric.note));
    cards.append(card);
  });
  if (!overviewAvailable && !studentsAvailable) {
    const note = element("p", "state-message state-error", t("teacher.errorKpis"));
    cards.append(note);
  }
}

function renderConceptProgress() {
  const target = $("concept-progress");
  target.replaceChildren();
  if (!overviewAvailable) {
    showState(target, t("teacher.errorConcepts"), "error");
    return;
  }
  const concepts = overviewData?.by_concept || [];
  if (!concepts.length) {
    showState(target, t("teacher.noConcepts"));
    return;
  }
  const ordered = [
    ...CONCEPT_ORDER.map((concept) => concepts.find((item) => item.concept === concept)).filter(Boolean),
    ...concepts.filter((item) => !CONCEPT_ORDER.includes(item.concept)),
  ];
  ordered.forEach((concept) => {
    const item = element("div", "concept-item");
    const value = Math.max(0, Math.min(100, numberValue(concept.success_rate) * 100));
    const label = element("div", "concept-label");
    label.append(element("strong", "", conceptLabel(concept.concept)));
    label.append(element("span", "", `${Math.round(value)}%`));
    const track = element("div", "concept-track");
    track.setAttribute("role", "meter");
    track.setAttribute("aria-label", t("teacher.percentComplete", { name: conceptLabel(concept.concept), n: Math.round(value) }));
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(Math.round(value)));
    const fill = element("div", "concept-fill");
    fill.style.width = `${value}%`;
    track.append(fill);
    item.append(label, track);
    target.append(item);
  });
}

function groupStudents(rows) {
  const grouped = new Map();
  rows.forEach((row) => {
    const key = String(row.student_id);
    if (!grouped.has(key)) {
      grouped.set(key, { student_id: row.student_id, full_name: row.full_name || t("teacher.student"), exercises: [] });
    }
    grouped.get(key).exercises.push(row);
  });
  return [...grouped.values()].sort((a, b) => numberValue(a.student_id) - numberValue(b.student_id));
}

function calculateSegments(rows) {
  return groupStudents(rows).map((student) => {
    const exercises = student.exercises;
    const done = exercises.filter((exercise) => exercise.status === "done");
    const stuck = exercises.filter((exercise) => exercise.status === "stuck");
    const averageAttempts = done.length
      ? done.reduce((total, exercise) => total + numberValue(exercise.attempts), 0) / done.length
      : Infinity;
    const averageHints = done.length
      ? done.reduce((total, exercise) => total + numberValue(exercise.hints_used), 0) / done.length
      : Infinity;
    let segment = "progress";
    let reasons = [{ key: "teacher.doneCount", params: { n: done.length } }];
    if (stuck.length) {
      segment = "support";
      reasons = [{ key: "teacher.stuckCount", params: { n: stuck.length } }];
    } else if (done.length >= 3 && averageAttempts <= 1.5 && averageHints <= 1) {
      segment = "challenge";
      reasons = [
        { key: "teacher.doneCount", params: { n: done.length } },
        { key: "teacher.averageAttempts", params: { n: formatNumber(averageAttempts) } },
        { key: "teacher.averageHints", params: { n: formatNumber(averageHints) } },
      ];
    } else {
      const inProgress = exercises.filter((exercise) => exercise.status === "in_progress").length;
      if (inProgress) reasons.push({ key: "teacher.inProgressCount", params: { n: inProgress } });
    }
    return {
      student_id: student.student_id,
      full_name: student.full_name,
      segment,
      reasons,
      exercises_done: done.length,
      exercises_stuck: stuck.length,
    };
  });
}

function findRelevantExercise(studentId) {
  const rows = (studentsData || []).filter((row) => String(row.student_id) === String(studentId));
  const candidate = rows.find((row) => row.status === "stuck")
    || rows.find((row) => row.status === "in_progress")
    || rows.find((row) => numberValue(row.attempts) > 0)
    || rows[0];
  return candidate?.exercise_id ?? overviewData?.exercises?.[0]?.exercise_id ?? null;
}

function renderSegments(segments, available = true) {
  const targets = { support: $("segment-support"), progress: $("segment-progress"), challenge: $("segment-challenge") };
  Object.values(targets).forEach((target) => target.replaceChildren());
  if (!available) {
    Object.values(targets).forEach((target) => showState(target, t("teacher.errorBlock"), "error"));
    return;
  }
  const buckets = { support: [], progress: [], challenge: [] };
  segments.forEach((student) => {
    const bucket = buckets[student.segment] ? student.segment : "progress";
    buckets[bucket].push(student);
  });
  Object.entries(buckets).forEach(([segment, students]) => {
    const target = targets[segment];
    if (!students.length) {
      const emptyText = t(segment === "support" ? "teacher.noStuckStudents" : segment === "challenge" ? "teacher.noSegmentStudents" : "teacher.everyoneProgress");
      showState(target, emptyText);
      return;
    }
    students.forEach((student) => {
      const button = element("button", "student-card");
      button.type = "button";
      const name = element("strong", "", student.full_name || t("teacher.studentNumber", { n: student.student_id }));
      const progress = element("span", "student-progress", t("teacher.studentProgress", { done: numberValue(student.exercises_done), stuck: numberValue(student.exercises_stuck) }));
      const reasons = element("span", "student-reasons");
      const reasonList = Array.isArray(student.reasons) ? student.reasons : [];
      reasonList.forEach((reason) => reasons.append(element("span", "reason-chip", reason && typeof reason === "object" && reason.key ? t(reason.key, reason.params) : reason)));
      button.append(name, progress, reasons);
      button.addEventListener("click", () => openDiagnosis(student.student_id, student.full_name || t("teacher.student"), findRelevantExercise(student.student_id)));
      target.append(button);
    });
  });
}

function getMapExercises() {
  const fromOverview = overviewData?.exercises || [];
  if (fromOverview.length) return fromOverview;
  const found = new Map();
  (studentsData || []).forEach((row) => {
    if (!found.has(String(row.exercise_id))) {
      found.set(String(row.exercise_id), { exercise_id: row.exercise_id, title: t("teacher.exerciseNumber", { n: row.exercise_id }), concept: "altres" });
    }
  });
  return [...found.values()].sort((a, b) => numberValue(a.exercise_id) - numberValue(b.exercise_id));
}

function orderedExerciseGroups(exercises) {
  const groups = new Map();
  exercises.forEach((exercise) => {
    const concept = String(exercise.concept || "altres");
    if (!groups.has(concept)) groups.set(concept, []);
    groups.get(concept).push(exercise);
  });
  const concepts = [
    ...CONCEPT_ORDER.filter((concept) => groups.has(concept)),
    ...[...groups.keys()].filter((concept) => !CONCEPT_ORDER.includes(concept)),
  ];
  return concepts.map((concept) => [concept, groups.get(concept)]);
}

function renderHeatmap() {
  const status = $("heatmap-status");
  const table = $("heatmap-table");
  table.replaceChildren();
  if (!studentsAvailable) {
    showState(status, t("teacher.errorHeatmap"), "error");
    return;
  }
  if (!studentsData.length) {
    showState(status, t("teacher.noStudents"));
    return;
  }
  const groups = orderedExerciseGroups(getMapExercises());
  if (!groups.length) {
    showState(status, t("teacher.noExercises"));
    return;
  }
  status.replaceChildren();
  if (!overviewAvailable) showState(status, t("teacher.noConceptsFallback"), "error");
  const caption = element("caption", "sr-only", t("teacher.mapCaption"));
  const head = element("thead");
  const conceptRow = element("tr");
  const studentHead = element("th", "student-head", t("teacher.student"));
  studentHead.rowSpan = 2;
  studentHead.scope = "col";
  conceptRow.append(studentHead);
  groups.forEach(([concept, exercises]) => {
    const heading = element("th", "concept-head", conceptLabel(concept));
    heading.colSpan = exercises.length;
    heading.scope = "colgroup";
    conceptRow.append(heading);
  });
  const exerciseRow = element("tr");
  const exercises = groups.flatMap(([, items]) => items);
  exercises.forEach((exercise) => {
    const heading = element("th", "exercise-head", `${exercise.exercise_id}. ${exercise.title || t("teacher.exercise")}`);
    heading.scope = "col";
    heading.dataset.exerciseId = String(exercise.exercise_id);
    exerciseRow.append(heading);
  });
  head.append(conceptRow, exerciseRow);
  const body = element("tbody");
  groupStudents(studentsData).forEach((student) => {
    const row = element("tr");
    const studentName = element("th", "student-cell", student.full_name);
    studentName.scope = "row";
    row.append(studentName);
    const byExercise = new Map(student.exercises.map((exercise) => [String(exercise.exercise_id), exercise]));
    exercises.forEach((exercise) => {
      const record = byExercise.get(String(exercise.exercise_id)) || {
        status: "pending", attempts: 0, hints_used: 0, last_error_type: null,
      };
      const currentStatus = STATUS_KEY[record.status] ? record.status : "pending";
      const hints = numberValue(record.hints_used);
      const attempts = numberValue(record.attempts);
      const lastError = record.last_error_type ? ` · ${t("teacher.lastError", { error: record.last_error_type })}` : "";
      const label = t("teacher.cellLabel", {
        student: student.full_name || t("teacher.student"),
        exercise: exercise.title || t("teacher.exerciseNumber", { n: exercise.exercise_id }),
        status: statusLabel(currentStatus), attempts, hints, error: lastError,
      });
      const cell = element("td");
      const button = element("button", "heat-cell", STATUS_ICON[currentStatus]);
      button.type = "button";
      button.dataset.status = currentStatus;
      button.dataset.exerciseId = String(exercise.exercise_id);
      button.setAttribute("aria-label", label);
      button.title = label;
      button.addEventListener("click", () => openDiagnosis(student.student_id, student.full_name, exercise.exercise_id));
      cell.append(button);
      row.append(cell);
    });
    body.append(row);
  });
  table.append(caption, head, body);
}

function highlightExercise(exerciseId) {
  document.querySelectorAll("[data-exercise-id]").forEach((item) => item.classList.remove("exercise-highlight"));
  const matches = [...document.querySelectorAll("[data-exercise-id]")]
    .filter((item) => String(item.dataset.exerciseId) === String(exerciseId));
  matches.forEach((item) => item.classList.add("exercise-highlight"));
  matches.find((item) => item.matches("th"))?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  window.setTimeout(() => matches.forEach((item) => item.classList.remove("exercise-highlight")), 2600);
}

function renderErrors() {
  const target = $("errors-chart");
  target.replaceChildren();
  if (!errorsAvailable) {
    showState(target, t("teacher.errorDistribution"), "error");
    return;
  }
  if (!errorsData.length) {
    showState(target, t("teacher.noErrors"));
    return;
  }
  errorsData.forEach((exerciseErrors) => {
    const entries = Object.entries(exerciseErrors.counts || {})
      .map(([type, count]) => [type, numberValue(count)])
      .sort((a, b) => b[1] - a[1]);
    if (!entries.length) return;
    const max = Math.max(...entries.map(([, count]) => count), 1);
    const exercise = currentExercise(exerciseErrors.exercise_id);
    const row = element("article", "error-exercise");
    const title = element("div", "error-exercise-title");
    title.append(element("span", "", exercise?.title || t("teacher.exerciseNumber", { n: exerciseErrors.exercise_id })));
    title.append(element("small", "", t("teacher.exerciseNumber", { n: exerciseErrors.exercise_id })));
    const types = element("div", "error-types");
    entries.forEach(([type, count], index) => {
      const line = element("div", `error-type-row${index === 0 ? " is-common" : ""}`);
      const name = element("span", "", index === 0 ? t("teacher.mostFrequent", { error: type }) : type);
      const track = element("span", "error-bar-track");
      const bar = element("span", "error-bar-fill");
      bar.style.width = `${Math.max(0, count / max * 100)}%`;
      track.append(bar);
      line.append(name, track, element("span", "error-count", formatNumber(count)));
      types.append(line);
    });
    row.append(title, types);
    target.append(row);
  });
  if (!target.childElementCount) showState(target, t("teacher.noErrors"));
}

function renderAlerts() {
  const target = $("alerts-list");
  target.replaceChildren();
  if (!alertsAvailable) {
    showState(target, t("teacher.errorAlerts"), "error");
    return;
  }
  if (!alertsData.length) {
    showState(target, t("teacher.noAlerts"));
    return;
  }
  alertsData.forEach((alert) => {
    const exercise = currentExercise(alert.exercise_id);
    const exerciseName = exercise?.title || t("teacher.exerciseNumber", { n: alert.exercise_id });
    const message = t("teacher.alertMessage", {
      affected: numberValue(alert.students_affected),
      total: numberValue(alert.students_total),
      error: alert.error_type || t("teacher.error"),
      exercise: exerciseName,
    });
    const item = element("li", "alert-item");
    item.append(element("span", "alert-symbol", "!"), element("span", "", message));
    target.append(item);
  });
}

function updateTimestamp() {
  const locale = { ca: "ca-ES", es: "es-ES", en: "en-US" }[window.i18n.lang] || "ca-ES";
  $("last-updated").textContent = new Intl.DateTimeFormat(locale, {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).format(new Date());
}

async function loadDashboard() {
  if (refreshing) return;
  refreshing = true;
  try {
    const results = await Promise.allSettled([
      apiFetch("/api/dashboard/overview"),
      apiFetch("/api/dashboard/students"),
      apiFetch("/api/dashboard/errors"),
      apiFetch("/api/dashboard/alerts"),
      apiFetch("/api/dashboard/segments"),
    ]);
    const overviewResult = requestResult(results[0], (value) => value && Array.isArray(value.exercises), t("teacher.invalidOverview"));
    const studentsResult = requestResult(results[1], Array.isArray, t("teacher.invalidStudents"));
    const errorsResult = requestResult(results[2], Array.isArray, t("teacher.invalidErrors"));
    const alertsResult = requestResult(results[3], Array.isArray, t("teacher.invalidAlerts"));
    const segmentsResult = requestResult(results[4], Array.isArray, t("teacher.invalidSegments"));

    overviewAvailable = overviewResult.ok;
    if (overviewResult.ok) overviewData = overviewResult.value;
    studentsAvailable = studentsResult.ok;
    if (studentsResult.ok) studentsData = studentsResult.value;
    errorsAvailable = errorsResult.ok;
    if (errorsResult.ok) errorsData = errorsResult.value;
    alertsAvailable = alertsResult.ok;
    if (alertsResult.ok) alertsData = alertsResult.value;
    dashboardLoaded = true;
    segmentsAvailable = segmentsResult.ok || (httpStatus(segmentsResult.error) === 404 && studentsResult.ok);

    renderKpis();
    renderConceptProgress();
    renderHeatmap();
    renderErrors();
    renderAlerts();

    if (segmentsResult.ok) {
      segmentData = segmentsResult.value;
      renderSegments(segmentData);
    } else if (httpStatus(segmentsResult.error) === 404 && studentsResult.ok) {
      segmentData = calculateSegments(studentsResult.value);
      renderSegments(segmentData);
    } else {
      segmentData = [];
      renderSegments(segmentData, false);
    }
    updateTimestamp();
  } catch (error) {
    console.error(error);
  } finally {
    refreshing = false;
  }
}

function addEvidenceTag(target, text, exerciseId = null) {
  if (exerciseId === null || exerciseId === undefined) {
    target.append(element("span", "evidence-tag", text));
    return;
  }
  const button = element("button", "evidence-tag", text);
  button.type = "button";
  button.dataset.exerciseId = String(exerciseId);
  button.addEventListener("click", () => highlightExercise(exerciseId));
  target.append(button);
}

function renderEvidence(evidence) {
  const target = $("ai-evidence");
  target.replaceChildren();
  const items = Array.isArray(evidence) ? evidence : evidence ? [evidence] : [];
  items.forEach((item) => {
    if (typeof item === "string" || typeof item === "number") {
      addEvidenceTag(target, item);
      return;
    }
    if (!item || typeof item !== "object") return;
    const exerciseId = item.exercise_id ?? item.exerciseId ?? null;
    if (exerciseId !== null) {
      const exercise = currentExercise(exerciseId);
      addEvidenceTag(target, t("teacher.exerciseNumber", { n: exercise ? exercise.title : exerciseId }), exerciseId);
    }
    if (item.error_type) addEvidenceTag(target, t("teacher.errorPrefix", { error: item.error_type }));
    if (item.students_affected !== undefined && item.students_total !== undefined) {
      addEvidenceTag(target, t("teacher.studentsCount", { affected: item.students_affected, total: item.students_total }));
    }
    const summary = item.label ?? item.text ?? item.description;
    if (summary) addEvidenceTag(target, summary);
  });
  if (!target.childElementCount) showState(target, t("teacher.noEvidence"));
}

function renderInsight(data) {
  const badge = document.querySelector(".ai-topline .ai-badge");
  if (badge) badge.textContent = data.source === "rules"
    ? "✦ Suggeriment (regles) · tu decideixes"
    : "✦ Suggeriment IA · tu decideixes";
  const target = $("ai-content");
  target.replaceChildren();
  target.append(element("p", "", data.insight || t("teacher.noInsight")));
  if (data.suggestion) target.append(element("p", "ai-suggestion", data.suggestion));
  if (data.suggested_activity) {
    const activityText = typeof data.suggested_activity === "string"
      ? data.suggested_activity
      : data.suggested_activity.title || data.suggested_activity.description || t("teacher.suggestedActivity");
    const activity = element("div", "ai-activity");
    activity.append(element("span", "", "→"), element("span", "", activityText));
    target.append(activity);
  }
  renderEvidence(data.evidence);
  const meta = $("ai-meta");
  meta.replaceChildren();
  const parts = [];
  if (data.based_on_attempts !== undefined) parts.push(t("teacher.basedOnAttempts", { n: numberValue(data.based_on_attempts) }));
  if (data.source === "rules") parts.push("IA no connectada");
  const generated = data.generated_at || data.created_at || data.updated_at || new Date().toISOString();
  parts.push(t("teacher.generated", { date: formatDate(generated) }));
  meta.textContent = parts.join(" · ");
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const locale = { ca: "ca-ES", es: "es-ES", en: "en-US" }[window.i18n.lang] || "ca-ES";
  return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(date);
}

function materialApiBase() {
  return location.port === "8000" ? "" : "http://127.0.0.1:8000";
}

async function materialRequest(path, options = {}) {
  const token = localStorage.getItem("token");
  const response = await fetch(materialApiBase() + path, {
    ...options,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (response.status === 401) {
    localStorage.removeItem("token");
    location.href = "index.html";
    throw new Error("La sessió ha caducat.");
  }
  if (!response.ok) {
    let message = "";
    try {
      const payload = await response.json();
      if (typeof payload.detail === "string") message = payload.detail;
    } catch (error) {
      // La resposta pot no contenir JSON.
    }
    throw Object.assign(new Error(message || `Error ${response.status}`), { status: response.status });
  }
  if (response.status === 204) return null;
  return response.json();
}

function setMaterialFeedback(target, message, kind = "empty", caller = "desconeguda", materialId = null) {
  if (!target) {
    const card = materialId === null ? null : findMaterialCard(materialId);
    let cardMessage = card?.querySelector(".material-card-message");
    const diagnostic = `setMaterialFeedback: target null a ${caller}; materialId=${materialId ?? "desconegut"}; cardExists=${Boolean(card)}; messageExists=${Boolean(cardMessage)}`;
    if (card) {
      if (!cardMessage) {
        cardMessage = element("p", "material-card-message");
        cardMessage.setAttribute("role", "status");
        cardMessage.setAttribute("aria-live", "polite");
        card.insertBefore(cardMessage, card.querySelector(".material-detail"));
        console.info(`${diagnostic}; missatge recreat a la targeta`);
      }
      target = cardMessage;
    }
    if (!target) target = $("materials-status");
    if (!target) {
      console.warn(diagnostic);
      return;
    }
    if (!card) console.info(`${diagnostic}; feedback escrit a #materials-status`);
  }
  target.textContent = message;
  target.classList.remove("state-empty", "state-error", "state-success");
  target.classList.add("materials-feedback", "state-message", `state-${kind}`);
}

function findMaterialCard(materialId) {
  const materialsList = $("materials-list");
  return Array.from(materialsList?.children || []).find((card) =>
    card.matches(".material-card[data-material-id]") && card.dataset.materialId === String(materialId)
  ) || null;
}

function formatBytes(bytes) {
  const size = numberValue(bytes);
  if (size >= 1024 * 1024) return `${formatNumber(size / (1024 * 1024))} MiB`;
  if (size >= 1024) return `${formatNumber(size / 1024)} KiB`;
  return `${formatNumber(size)} bytes`;
}

function renderMaterials(materials) {
  const target = $("materials-list");
  target.replaceChildren();
  if (!materials.length) {
    showState(target, t("teacher.material.empty"));
    return;
  }
  materials.forEach((material) => {
    const materialId = String(material.id);
    const isGenerating = materialsGenerating.has(materialId);
    const card = element("article", "material-card");
    card.dataset.materialId = materialId;
    const heading = element("div", "material-card-heading");
    heading.append(element("strong", "", material.filename || t("teacher.material.unnamed")));
    heading.append(element("small", "", `${formatBytes(material.size_bytes)} · ${formatNumber(material.characters)} caràcters · ${formatDate(material.created_at)}`));

    const generationOptions = element("div", "material-generation-options");
    const countSelect = element("select", "material-generation-count");
    countSelect.setAttribute("aria-label", t("teacher.material.count"));
    for (let count = 1; count <= 5; count += 1) {
      const option = element("option", "", String(count));
      option.value = String(count);
      if (count === 3) option.selected = true;
      countSelect.append(option);
    }
    const countLabel = element("label", "material-generation-field", t("teacher.material.count"));
    countLabel.append(countSelect);

    const difficultySelect = element("select", "material-generation-difficulty");
    difficultySelect.setAttribute("aria-label", t("teacher.material.difficulty"));
    ["easy", "medium", "hard"].forEach((difficulty) => {
      const option = element("option", "", t(`teacher.material.difficulty.${difficulty}`));
      option.value = difficulty;
      if (difficulty === "medium") option.selected = true;
      difficultySelect.append(option);
    });
    const difficultyLabel = element("label", "material-generation-field", t("teacher.material.difficulty"));
    difficultyLabel.append(difficultySelect);

    const conceptSelect = element("select", "material-generation-concept");
    conceptSelect.setAttribute("aria-label", t("teacher.material.topic"));
    const aiOption = element("option", "", t("teacher.material.aiChoice"));
    aiOption.value = "";
    aiOption.selected = true;
    conceptSelect.append(aiOption);
    GENERATION_CONCEPTS.forEach((concept) => {
      const option = element("option", "", conceptLabel(concept));
      option.value = concept;
      conceptSelect.append(option);
    });
    const conceptLabelElement = element("label", "material-generation-field", t("teacher.material.topic"));
    conceptLabelElement.append(conceptSelect);
    [countSelect, difficultySelect, conceptSelect].forEach((control) => { control.disabled = isGenerating; });
    generationOptions.append(countLabel, difficultyLabel, conceptLabelElement);

    const actions = element("div", "material-card-actions");
    [
      ["detail", t("teacher.material.detail")],
      ["generate", t("teacher.material.generate")],
      ["delete", t("teacher.material.delete")],
    ].forEach(([action, label]) => {
      const button = element("button", "btn-petit", label);
      button.type = "button";
      button.dataset.action = action;
      button.dataset.materialId = materialId;
      if (action === "generate" && isGenerating) button.disabled = true;
      if (action === "delete" && isGenerating) button.disabled = true;
      if (action === "detail") button.setAttribute("aria-expanded", "false");
      actions.append(button);
    });

    const message = element("p", "material-card-message");
    message.setAttribute("role", "status");
    message.setAttribute("aria-live", "polite");
    const generationFeedback = materialsGenerationFeedback.get(materialId);
    if (generationFeedback) {
      setMaterialFeedback(message, generationFeedback.message, generationFeedback.kind, "renderMaterials");
    }
    const details = element("div", "material-detail");
    details.hidden = true;
    card.append(heading, generationOptions, actions, message, details);
    target.append(card);
  });
}

async function loadMaterials() {
  if (materialsLoading) return;
  materialsLoading = true;
  const preserveMaterialsList = materialsGenerating.size > 0;
  const refreshButton = $("btn-refresh-materials");
  refreshButton.disabled = true;
  if (!preserveMaterialsList) showSkeleton($("materials-list"));
  try {
    const materials = await apiFetch("/api/materials");
    if (!Array.isArray(materials)) throw new Error("Resposta de materials invàlida");
    renderMaterials(materials);
  } catch (error) {
    if (!preserveMaterialsList) showState($("materials-list"), "No s'han pogut carregar els materials. Torna-ho a provar.", "error");
  } finally {
    materialsLoading = false;
    refreshButton.disabled = false;
  }
}

async function uploadMaterial(event) {
  event.preventDefault();
  const input = $("material-file");
  const file = input.files?.[0];
  if (!file) {
    setMaterialFeedback($("materials-status"), "Selecciona un fitxer abans de pujar-lo.", "error", "uploadMaterial");
    return;
  }
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!MATERIAL_EXTENSIONS.has(extension)) {
    setMaterialFeedback($("materials-status"), "Format no admès. Tria un fitxer .txt, .md, .py o .pdf.", "error", "uploadMaterial");
    return;
  }
  if (file.size > MATERIAL_MAX_BYTES) {
    setMaterialFeedback($("materials-status"), "El fitxer supera el màxim de 2 MB.", "error", "uploadMaterial");
    return;
  }

  const submitButton = $("btn-upload-material");
  submitButton.disabled = true;
  setMaterialFeedback($("materials-status"), "Pujant el material…", "empty", "uploadMaterial");
  const formData = new FormData();
  formData.append("file", file);
  try {
    // No s'hi posa Content-Type: el navegador hi afegeix el boundary de FormData.
    const uploaded = await materialRequest("/api/materials", { method: "POST", body: formData });
    input.value = "";
    setMaterialFeedback($("materials-status"), `Material «${uploaded.filename}» pujat correctament.`, "success", "uploadMaterial");
    await loadMaterials();
  } catch (error) {
    setMaterialFeedback($("materials-status"), error.message || "No s'ha pogut pujar el fitxer.", "error", "uploadMaterial");
  } finally {
    submitButton.disabled = false;
  }
}

async function showMaterialDetail(card, button) {
  const materialId = card.dataset.materialId;
  const details = card.querySelector(".material-detail");
  if (!details.hidden) {
    details.hidden = true;
    button.textContent = t("teacher.material.detail");
    button.setAttribute("aria-expanded", "false");
    return;
  }
  button.disabled = true;
  button.textContent = t("teacher.material.loadingDetail");
  try {
    const material = await apiFetch(`/api/materials/${encodeURIComponent(materialId)}`);
    const currentCard = findMaterialCard(materialId);
    const currentDetails = currentCard?.querySelector(".material-detail");
    const currentButton = currentCard?.querySelector('button[data-action="detail"]');
    if (!currentDetails || !currentButton) return;
    const content = element("pre", "", material.text || "");
    currentDetails.replaceChildren(content);
    currentDetails.hidden = false;
    currentButton.textContent = t("teacher.material.hideDetail");
    currentButton.setAttribute("aria-expanded", "true");
  } catch (error) {
    setMaterialFeedback(findMaterialCard(materialId)?.querySelector(".material-card-message"), "No s'ha pogut carregar el contingut del material.", "error", "showMaterialDetail");
    button.textContent = t("teacher.material.detail");
  } finally {
    button.disabled = false;
  }
}

function readStoredGenerations() {
  try {
    const stored = JSON.parse(localStorage.getItem(GENERATION_STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch (error) {
    return [];
  }
}

function writeStoredGenerations(generations) {
  try {
    if (generations.length) localStorage.setItem(GENERATION_STORAGE_KEY, JSON.stringify(generations));
    else localStorage.removeItem(GENERATION_STORAGE_KEY);
  } catch (error) {
    // El seguiment continua a la pàgina encara que l'emmagatzematge no estigui disponible.
  }
}

function persistGeneration(state) {
  if (!state.generationId) return;
  const generations = readStoredGenerations().filter((item) => String(item.materialId) !== state.materialId);
  generations.push({
    materialId: state.materialId,
    generationId: state.generationId,
    requested: state.requested,
    startedAt: state.startedAt,
  });
  writeStoredGenerations(generations);
}

function clearStoredGeneration(materialId) {
  writeStoredGenerations(readStoredGenerations().filter((item) => String(item.materialId) !== String(materialId)));
}

function updateGenerationFeedback(state, message, kind, caller) {
  materialsGenerationFeedback.set(state.materialId, { message, kind });
  const card = findMaterialCard(state.materialId);
  setMaterialFeedback(card?.querySelector(".material-card-message"), message, kind, caller, state.materialId);
}

function setGenerationControlsDisabled(materialId, disabled) {
  const card = findMaterialCard(materialId);
  if (!card) return;
  card.querySelectorAll(".material-generation-options select").forEach((control) => { control.disabled = disabled; });
  const button = card.querySelector('button[data-action="generate"]');
  if (button) button.disabled = disabled;
  const deleteButton = card.querySelector('button[data-action="delete"]');
  if (deleteButton) deleteButton.disabled = disabled;
}

function finishGeneration(state, message, kind, refreshDrafts = false) {
  if (state.finished) return;
  state.finished = true;
  state.stopped = true;
  if (state.timerId) window.clearTimeout(state.timerId);
  if (state.resolveDelay) state.resolveDelay(false);
  if (generationPolls.get(state.materialId) === state) generationPolls.delete(state.materialId);
  materialsGenerating.delete(state.materialId);
  if (state.generationId) clearStoredGeneration(state.materialId);
  setGenerationControlsDisabled(state.materialId, false);
  updateGenerationFeedback(state, message, kind, "generationComplete");
  if (refreshDrafts) loadDrafts();
}

function waitForGenerationPoll(state, delay) {
  return new Promise((resolve) => {
    state.resolveDelay = resolve;
    state.timerId = window.setTimeout(() => {
      state.timerId = null;
      state.resolveDelay = null;
      resolve(!state.stopped && !pageIsHiding);
    }, delay);
  });
}

async function pollGeneration(state) {
  while (!state.stopped && !pageIsHiding) {
    const remaining = state.startedAt + GENERATION_TIMEOUT_MS - Date.now();
    if (remaining <= 0) {
      finishGeneration(state, t("teacher.material.generation.timeout"), "error");
      return;
    }
    if (!await waitForGenerationPoll(state, Math.min(GENERATION_POLL_INTERVAL_MS, remaining))) return;

    const requestRemaining = state.startedAt + GENERATION_TIMEOUT_MS - Date.now();
    if (requestRemaining <= 0) {
      finishGeneration(state, t("teacher.material.generation.timeout"), "error");
      return;
    }
    const controller = new AbortController();
    state.controller = controller;
    const requestTimeout = window.setTimeout(() => controller.abort(), requestRemaining);
    try {
      const generation = await materialRequest(`/api/generations/${encodeURIComponent(state.generationId)}`, { signal: controller.signal });
      if (state.stopped || pageIsHiding) return;
      if (!generation || !["running", "done", "failed"].includes(generation.status)) {
        throw new Error("Invalid generation status");
      }
      const requested = Number(generation.requested) || state.requested;
      state.requested = requested;
      if (generation.status === "running") {
        updateGenerationFeedback(state, t("teacher.material.generation.running"), "empty", "pollGeneration");
        continue;
      }
      if (generation.status === "done") {
        const validCount = Math.max(0, numberValue(generation.valid_count));
        let message = t("teacher.material.generation.complete", { valid: validCount, requested });
        if (validCount < requested) {
          const report = typeof generation.report === "string" && generation.report.trim()
            ? generation.report.trim()
            : t("teacher.material.generation.noReport");
          message = `${t("teacher.material.generation.partial", { valid: validCount, requested })} ${t("teacher.material.generation.report", { report })}`;
        }
        finishGeneration(state, message, "success", true);
        return;
      }
      const report = typeof generation.report === "string" ? generation.report.trim() : "";
      const safeReport = /OPENAI_API_KEY/i.test(report) ? "" : report;
      const message = safeReport
        ? t("teacher.material.generation.failedReport", { report: safeReport })
        : t("teacher.material.generation.failed");
      finishGeneration(state, message, "error");
      return;
    } catch (error) {
      if (state.stopped || pageIsHiding) return;
      if (controller.signal.aborted) {
        finishGeneration(state, t("teacher.material.generation.timeout"), "error");
        return;
      }
      if (httpStatus(error) === 404) {
        finishGeneration(state, t("teacher.material.generation.notFound"), "error");
        return;
      }
      if (httpStatus(error) === 401) {
        finishGeneration(state, t("teacher.material.generation.sessionEnded"), "error");
        return;
      }
      updateGenerationFeedback(state, t("teacher.material.generation.retrying"), "empty", "pollGeneration");
    } finally {
      window.clearTimeout(requestTimeout);
      if (state.controller === controller) state.controller = null;
    }
  }
}

function resumeStoredGenerations() {
  if (localStorage.getItem("role") !== "teacher" || !localStorage.getItem("token")) {
    writeStoredGenerations([]);
    return;
  }
  const now = Date.now();
  const valid = [];
  readStoredGenerations().forEach((item) => {
    const materialId = String(item?.materialId ?? "");
    const generationId = Number(item?.generationId);
    const startedAt = Number(item?.startedAt);
    const requested = Number(item?.requested);
    if (!materialId || !Number.isInteger(generationId) || generationId < 1 || !Number.isFinite(startedAt)) return;
    if (now - startedAt >= GENERATION_TIMEOUT_MS) {
      const state = { materialId };
      updateGenerationFeedback(state, t("teacher.material.generation.timeout"), "error", "resumeStoredGenerations");
      return;
    }
    valid.push({ materialId, generationId, startedAt, requested: requested || 3 });
  });
  writeStoredGenerations(valid);
  valid.forEach((item) => {
    if (generationPolls.has(item.materialId)) return;
    const state = {
      ...item,
      stopped: false,
      finished: false,
      pausedForPagehide: false,
      timerId: null,
      resolveDelay: null,
      controller: null,
    };
    generationPolls.set(state.materialId, state);
    materialsGenerating.add(state.materialId);
    updateGenerationFeedback(state, t("teacher.material.generation.running"), "empty", "resumeStoredGenerations");
    setGenerationControlsDisabled(state.materialId, true);
    pollGeneration(state);
  });
}

function stopGenerationPolling() {
  pageIsHiding = true;
  const sessionActive = localStorage.getItem("role") === "teacher" && Boolean(localStorage.getItem("token"));
  generationPolls.forEach((state) => {
    state.pausedForPagehide = sessionActive;
    state.stopped = true;
    if (state.timerId) window.clearTimeout(state.timerId);
    if (state.resolveDelay) state.resolveDelay(false);
    if (state.controller) state.controller.abort();
  });
  generationPolls.clear();
  if (!sessionActive) {
    materialsGenerating.clear();
    writeStoredGenerations([]);
  }
}

window.addEventListener("pagehide", stopGenerationPolling);
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  pageIsHiding = false;
  resumeStoredGenerations();
});

async function generateFromMaterial(card) {
  const materialId = card.dataset.materialId;
  if (materialsGenerating.has(materialId)) return;
  const currentCard = findMaterialCard(materialId);
  if (!currentCard) return;
  const requested = Number(currentCard.querySelector(".material-generation-count")?.value) || 3;
  const difficulty = currentCard.querySelector(".material-generation-difficulty")?.value || "medium";
  const concept = currentCard.querySelector(".material-generation-concept")?.value || "";
  const state = {
    materialId,
    requested,
    startedAt: Date.now(),
    generationId: null,
    stopped: false,
    finished: false,
    pausedForPagehide: false,
    timerId: null,
    resolveDelay: null,
    controller: null,
  };
  materialsGenerating.add(materialId);
  generationPolls.set(materialId, state);
  updateGenerationFeedback(state, t("teacher.material.generation.starting"), "empty", "generateFromMaterial");
  setGenerationControlsDisabled(materialId, true);
  try {
    const body = { num_exercises: requested, difficulty };
    if (concept) body.concept = concept;
    const result = await materialRequest(`/api/materials/${encodeURIComponent(materialId)}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!Number.isInteger(Number(result?.id)) || Number(result.id) < 1) throw new Error("Invalid generation response");
    state.generationId = Number(result.id);
    state.requested = Number(result.requested) || requested;
    if (localStorage.getItem("role") !== "teacher" || !localStorage.getItem("token")) {
      state.finished = true;
      state.stopped = true;
      generationPolls.delete(materialId);
      materialsGenerating.delete(materialId);
      writeStoredGenerations([]);
      return;
    }
    persistGeneration(state);
    if (pageIsHiding) return;
    if (state.pausedForPagehide) {
      state.pausedForPagehide = false;
      state.stopped = false;
      generationPolls.set(materialId, state);
      materialsGenerating.add(materialId);
    }
    updateGenerationFeedback(state, t("teacher.material.generation.running"), "empty", "generateFromMaterial");
    await pollGeneration(state);
  } catch (error) {
    if (state.pausedForPagehide || pageIsHiding) return;
    const status = httpStatus(error);
    let message = t("teacher.material.generation.startError");
    if (status === 404) message = t("teacher.material.generation.notAvailable");
    if (status === 409) message = t("teacher.material.generation.alreadyRunning");
    if (status === 503) message = t("teacher.material.generation.aiUnavailable");
    finishGeneration(state, message, "error");
  } finally {
    if (!state.pausedForPagehide && !state.finished && !pageIsHiding) {
      finishGeneration(state, t("teacher.material.generation.startError"), "error");
    }
  }
}

async function deleteMaterial(card, button) {
  const materialId = card.dataset.materialId;
  const filename = card.querySelector(".material-card-heading strong").textContent;
  if (!window.confirm(`Vols esborrar «${filename}»?`)) return;
  button.disabled = true;
  try {
    await materialRequest(`/api/materials/${encodeURIComponent(materialId)}`, { method: "DELETE" });
    setMaterialFeedback($("materials-status"), `Material «${filename}» esborrat.`, "success", "deleteMaterial");
    await loadMaterials();
  } catch (error) {
    setMaterialFeedback(findMaterialCard(materialId)?.querySelector(".material-card-message"), error.message || "No s'ha pogut esborrar el material.", "error", "deleteMaterial");
    button.disabled = false;
    const currentButton = findMaterialCard(materialId)?.querySelector('button[data-action="delete"]');
    if (currentButton) currentButton.disabled = false;
  }
}

function handleMaterialAction(event) {
  const button = event.target?.closest?.("button[data-action]");
  if (!button) return;
  const card = button.closest(".material-card");
  if (!card) return;
  if (button.dataset.action === "detail") showMaterialDetail(card, button);
  if (button.dataset.action === "generate") generateFromMaterial(card);
  if (button.dataset.action === "delete") deleteMaterial(card, button);
}

function setDraftFeedback(message, kind = "empty") {
  const target = $("drafts-status");
  target.textContent = message;
  target.className = `materials-feedback state-message state-${kind}`;
}

function renderDraftEditor(draft) {
  const form = element("form", "draft-edit-form");
  const title = element("input", "draft-edit-title");
  title.type = "text";
  title.maxLength = 120;
  title.required = true;
  title.value = draft.title;
  const titleLabel = element("label", "draft-edit-field", t("teacher.drafts.titleLabel"));
  titleLabel.append(title);

  const description = element("textarea", "draft-edit-description");
  description.maxLength = 800;
  description.required = true;
  description.value = draft.description;
  const descriptionLabel = element("label", "draft-edit-field", t("teacher.drafts.descriptionLabel"));
  descriptionLabel.append(description);

  const hints = element("div", "draft-edit-hints");
  ["1", "2", "3"].forEach((level) => {
    const hint = element("textarea", `draft-edit-hint draft-edit-hint-${level}`);
    hint.maxLength = 300;
    hint.required = true;
    hint.value = draft.hints[level];
    const label = element("label", "draft-edit-field", t(`teacher.drafts.hint${level}`));
    label.append(hint);
    hints.append(label);
  });
  const actions = element("div", "draft-actions");
  const save = element("button", "btn-petit", t("teacher.drafts.save"));
  save.type = "submit";
  const cancel = element("button", "btn-petit draft-cancel", t("teacher.drafts.cancel"));
  cancel.type = "button";
  cancel.dataset.action = "cancel-edit";
  actions.append(save, cancel);
  form.append(titleLabel, descriptionLabel, hints, actions);
  return form;
}

function renderDraftCard(draft) {
  const card = element("article", "draft-card");
  card.dataset.draftId = String(draft.id);
  const heading = element("div", "draft-card-heading");
  heading.append(element("h3", "", draft.title));
  heading.append(element("small", "draft-concept", conceptLabel(draft.concept)));

  const content = element("div", "draft-content");
  content.append(element("p", "draft-description", draft.description));
  content.append(element("h4", "draft-subheading", t("teacher.drafts.buggyCode")));
  content.append(element("pre", "draft-buggy-code", draft.buggy_code));
  content.append(element("h4", "draft-subheading", t("teacher.drafts.hints")));
  const hints = element("ol", "draft-hints");
  ["1", "2", "3"].forEach((level) => {
    const item = element("li");
    item.append(element("strong", "", t(`teacher.drafts.hint${level}`)));
    item.append(element("span", "", draft.hints[level]));
    hints.append(item);
  });
  content.append(hints);

  const actions = element("div", "draft-actions");
  [
    ["edit", "teacher.drafts.edit"],
    ["publish", "teacher.drafts.publish"],
    ["discard", "teacher.drafts.discard"],
  ].forEach(([action, key]) => {
    const button = element("button", "btn-petit", t(key));
    button.type = "button";
    button.dataset.action = action;
    actions.append(button);
  });
  card.append(heading, content, actions);
  return card;
}

function renderDraftList() {
  const target = $("drafts-list");
  target.replaceChildren();
  if (!draftsData.length) {
    showState(target, t("teacher.drafts.empty"));
    return;
  }
  draftsData.forEach((draft) => target.append(renderDraftCard(draft)));
}

function renderDrafts(response) {
  draftsData = response
    .filter((draft) => draft && draft.status === "draft")
    .map((draft) => ({
      id: draft.id,
      title: String(draft.title || ""),
      concept: String(draft.concept || ""),
      description: String(draft.description || ""),
      buggy_code: String(draft.buggy_code || ""),
      hints: {
        "1": String(draft.hints?.["1"] || ""),
        "2": String(draft.hints?.["2"] || ""),
        "3": String(draft.hints?.["3"] || ""),
      },
    }));
  renderDraftList();
}

async function loadDrafts() {
  const requestId = ++draftsRequest;
  const refreshButton = $("btn-refresh-drafts");
  refreshButton.disabled = true;
  showSkeleton($("drafts-list"));
  try {
    const drafts = await apiFetch("/api/drafts");
    if (requestId !== draftsRequest) return;
    if (!Array.isArray(drafts)) throw new Error("Invalid drafts response");
    renderDrafts(drafts);
  } catch (error) {
    if (requestId === draftsRequest) showState($("drafts-list"), t("teacher.drafts.error"), "error");
  } finally {
    if (requestId === draftsRequest) refreshButton.disabled = false;
  }
}

async function handleDraftAction(event) {
  const button = event.target?.closest?.("button[data-action]");
  if (!button) return;
  const card = button.closest(".draft-card");
  const draft = draftsData.find((item) => String(item.id) === String(card?.dataset.draftId));
  if (!card || !draft) return;

  if (button.dataset.action === "edit") {
    card.replaceChildren(renderDraftEditor(draft));
    card.querySelector(".draft-edit-title")?.focus();
    return;
  }
  if (button.dataset.action === "cancel-edit") {
    renderDraftList();
    return;
  }
  if (button.dataset.action === "publish") {
    button.disabled = true;
    try {
      await materialRequest(`/api/drafts/${encodeURIComponent(draft.id)}/publish`, { method: "POST" });
      setDraftFeedback(t("teacher.drafts.publishSuccess"), "success");
      await loadDrafts();
    } catch (error) {
      setDraftFeedback(t("teacher.drafts.actionError"), "error");
      if (button.isConnected) button.disabled = false;
    }
    return;
  }
  if (button.dataset.action === "discard") {
    if (!window.confirm(t("teacher.drafts.confirmDiscard", { title: draft.title }))) return;
    button.disabled = true;
    try {
      await materialRequest(`/api/drafts/${encodeURIComponent(draft.id)}`, { method: "DELETE" });
      setDraftFeedback(t("teacher.drafts.discardSuccess"), "success");
      await loadDrafts();
    } catch (error) {
      setDraftFeedback(t("teacher.drafts.actionError"), "error");
      if (button.isConnected) button.disabled = false;
    }
  }
}

async function handleDraftSubmit(event) {
  const form = event.target?.closest?.(".draft-edit-form");
  if (!form) return;
  event.preventDefault();
  const card = form.closest(".draft-card");
  const draft = draftsData.find((item) => String(item.id) === String(card?.dataset.draftId));
  if (!card || !draft) return;
  const saveButton = form.querySelector('button[type="submit"]');
  saveButton.disabled = true;
  const payload = {
    title: form.querySelector(".draft-edit-title").value,
    description: form.querySelector(".draft-edit-description").value,
    hints: {
      "1": form.querySelector(".draft-edit-hint-1").value,
      "2": form.querySelector(".draft-edit-hint-2").value,
      "3": form.querySelector(".draft-edit-hint-3").value,
    },
  };
  try {
    await materialRequest(`/api/drafts/${encodeURIComponent(draft.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setDraftFeedback(t("teacher.drafts.saveSuccess"), "success");
    await loadDrafts();
  } catch (error) {
    setDraftFeedback(httpStatus(error) === 422 ? t("teacher.drafts.validationError") : t("teacher.drafts.actionError"), "error");
    if (saveButton.isConnected) saveButton.disabled = false;
  }
}

async function loadInsight(refresh = false) {
  if (aiLoading) return;
  aiLoading = true;
  $("btn-regenerar").disabled = true;
  showSkeleton($("ai-content"));
  showSkeleton($("ai-evidence"));
  $("ai-meta").textContent = "";
  let timeoutId;
  try {
    const path = `/api/dashboard/class-insight${refresh ? "?refresh=1" : ""}`;
    const response = await Promise.race([
      apiFetch(path),
      new Promise((resolve, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error("timeout")), 15000);
      }),
    ]);
    if (!response || typeof response !== "object") throw new Error("Resposta d'IA invàlida");
    insightData = response;
    insightError = false;
    renderInsight(response);
  } catch (error) {
    insightData = null;
    insightError = true;
    renderInsightError();
  } finally {
    window.clearTimeout(timeoutId);
    aiLoading = false;
    $("btn-regenerar").disabled = false;
  }
}

function renderInsightError() {
  showState($("ai-content"), t("teacher.errorAi"), "error");
  showState($("ai-evidence"), t("teacher.noEvidenceAvailable"), "empty");
  $("ai-meta").textContent = t("teacher.dashboardContinues");
}

function renderFallbackTimeline(studentId, exerciseId) {
  const target = $("diagnosis-timeline");
  target.replaceChildren();
  const row = (studentsData || []).find((item) => String(item.student_id) === String(studentId)
    && String(item.exercise_id) === String(exerciseId));
  if (!row || !numberValue(row.attempts)) {
    showState(target, t("teacher.noAttempts"));
    return;
  }
  const passed = row.status === "done";
  const item = element("div", `timeline-item${passed ? " passed" : ""}`);
  item.append(element("span", "timeline-marker", passed ? "✓" : "!"));
  const details = element("div");
  details.append(element("p", "", t("teacher.attemptCount", { n: numberValue(row.attempts), complete: passed ? t("teacher.exerciseComplete") : "" })));
  const extra = [t("teacher.hintsUsed", { n: numberValue(row.hints_used) })];
  if (row.last_error_type) extra.push(t("teacher.lastError", { error: row.last_error_type }));
  details.append(element("small", "", extra.join(" · ")));
  item.append(details);
  target.append(item);
}

function renderTimeline(attempts) {
  const target = $("diagnosis-timeline");
  target.replaceChildren();
  if (!Array.isArray(attempts) || !attempts.length) {
    showState(target, t("teacher.noAttempts"));
    return;
  }
  [...attempts].sort((a, b) => numberValue(a.n) - numberValue(b.n)).forEach((attempt) => {
    const passed = Boolean(attempt.passed);
    const item = element("div", `timeline-item${passed ? " passed" : ""}`);
    item.append(element("span", "timeline-marker", passed ? "✓" : "!"));
    const details = element("div");
    details.append(element("p", "", t("teacher.attempt", { n: numberValue(attempt.n), status: t(passed ? "teacher.passed" : "teacher.failed") })));
    const meta = [];
    if (attempt.error_type) meta.push(t("teacher.errorPrefix", { error: attempt.error_type }));
    meta.push(t("teacher.hintsUsed", { n: numberValue(attempt.hints_used_at_time) }));
    if (attempt.created_at) meta.push(formatDate(attempt.created_at));
    details.append(element("small", "", meta.join(" · ")));
    item.append(details);
    target.append(item);
  });
}

function renderDiagnosisUnavailable() {
  showState($("diagnosis-result"), t("teacher.diagnosisUnavailable"));
}

function renderDiagnosis(diagnosis) {
  const target = $("diagnosis-result");
  target.replaceChildren();
  const suggestion = element("section", "diagnosis-suggestion");
  suggestion.append(element("span", "ai-badge", t("teacher.aiSuggestion")));
  const patterns = {
    repeteix_error: ["↻", "teacher.pattern.repeat"],
    canvia_error: ["⇄", "teacher.pattern.changes"],
    progressa: ["↗", "teacher.pattern.progress"],
  };
  const pattern = patterns[diagnosis.pattern] || ["✦", null];
  const patternLabel = pattern[1] ? t(pattern[1]) : diagnosis.pattern || t("teacher.patternObserved");
  suggestion.append(element("h3", "", `${pattern[0]} ${patternLabel}`));
  if (diagnosis.likely_cause) suggestion.append(element("p", "", diagnosis.likely_cause));
  if (diagnosis.suggested_focus) suggestion.append(element("p", "", t("teacher.suggestedFocus", { text: diagnosis.suggested_focus })));
  if (diagnosis.teacher_question) suggestion.append(element("p", "teacher-question", t("teacher.question", { text: diagnosis.teacher_question })));
  target.append(suggestion);
}

function renderActiveDiagnosis() {
  if (!activeDiagnosis || $("diagnosis-panel").hidden) return;
  const { studentId, fullName, exerciseId, attempts, diagnosis, unavailable } = activeDiagnosis;
  $("diagnosis-title").textContent = fullName || t("teacher.student");
  const exercise = currentExercise(exerciseId);
  $("diagnosis-subtitle").textContent = exercise
    ? `${t("teacher.exerciseNumber", { n: exercise.exercise_id })} · ${exercise.title}`
    : t("teacher.studentSummary");
  renderFallbackTimeline(studentId, exerciseId);
  if (Array.isArray(attempts)) renderTimeline(attempts);
  if (diagnosis) renderDiagnosis(diagnosis);
  else if (unavailable) renderDiagnosisUnavailable();
  else showSkeleton($("diagnosis-result"));
}

async function openDiagnosis(studentId, fullName, exerciseId) {
  const requestId = ++diagnosisRequest;
  focusBeforeDrawer = document.activeElement;
  const panel = $("diagnosis-panel");
  panel.hidden = false;
  $("drawer-backdrop").hidden = false;
  document.body.classList.add("drawer-open");
  activeDiagnosis = { studentId, fullName, exerciseId, attempts: null, diagnosis: null, unavailable: false };
  renderActiveDiagnosis();
  panel.focus();
  if (exerciseId === null || exerciseId === undefined) {
    activeDiagnosis.unavailable = true;
    renderDiagnosisUnavailable();
    return;
  }
  try {
    const response = await apiFetch(`/api/dashboard/students/${encodeURIComponent(studentId)}/diagnosis?exercise_id=${encodeURIComponent(exerciseId)}`);
    if (requestId !== diagnosisRequest || panel.hidden) return;
    if (!response || typeof response !== "object") throw new Error(t("teacher.invalidDiagnosis"));
    if (response.diagnosis) {
      activeDiagnosis.attempts = Array.isArray(response.attempts) ? response.attempts : [];
      activeDiagnosis.diagnosis = response.diagnosis;
      renderTimeline(activeDiagnosis.attempts);
      renderDiagnosis(response.diagnosis);
    } else {
      activeDiagnosis.unavailable = true;
      renderFallbackTimeline(studentId, exerciseId);
      renderDiagnosisUnavailable();
    }
  } catch (error) {
    if (requestId !== diagnosisRequest || panel.hidden) return;
    activeDiagnosis.unavailable = true;
    renderFallbackTimeline(studentId, exerciseId);
    renderDiagnosisUnavailable();
  }
}

function closeDiagnosis() {
  diagnosisRequest += 1;
  $("diagnosis-panel").hidden = true;
  $("drawer-backdrop").hidden = true;
  document.body.classList.remove("drawer-open");
  activeDiagnosis = null;
  if (focusBeforeDrawer instanceof HTMLElement) focusBeforeDrawer.focus();
}

function refreshMaterialLabels() {
  document.querySelectorAll(".material-card").forEach((card) => {
    card.querySelector(".material-generation-count")?.setAttribute("aria-label", t("teacher.material.count"));
    card.querySelector(".material-generation-difficulty")?.setAttribute("aria-label", t("teacher.material.difficulty"));
    card.querySelector(".material-generation-concept")?.setAttribute("aria-label", t("teacher.material.topic"));
    const labels = card.querySelectorAll(".material-generation-field");
    const labelKeys = ["teacher.material.count", "teacher.material.difficulty", "teacher.material.topic"];
    labels.forEach((label, index) => {
      if (label.firstChild) label.firstChild.textContent = t(labelKeys[index]);
    });
    card.querySelectorAll(".material-generation-difficulty option").forEach((option) => {
      option.textContent = t(`teacher.material.difficulty.${option.value}`);
    });
    card.querySelectorAll(".material-generation-concept option").forEach((option) => {
      option.textContent = option.value ? conceptLabel(option.value) : t("teacher.material.aiChoice");
    });
    const detailButton = card.querySelector('button[data-action="detail"]');
    if (detailButton) {
      detailButton.textContent = detailButton.getAttribute("aria-expanded") === "true"
        ? t("teacher.material.hideDetail")
        : t("teacher.material.detail");
    }
    const generateButton = card.querySelector('button[data-action="generate"]');
    if (generateButton) generateButton.textContent = t("teacher.material.generate");
    const deleteButton = card.querySelector('button[data-action="delete"]');
    if (deleteButton) deleteButton.textContent = t("teacher.material.delete");
  });
}

$("btn-regenerar").addEventListener("click", () => loadInsight(true));
$("material-upload-form").addEventListener("submit", uploadMaterial);
$("btn-refresh-materials").addEventListener("click", loadMaterials);
$("materials-list").addEventListener("click", handleMaterialAction);
$("btn-refresh-drafts").addEventListener("click", loadDrafts);
$("drafts-list").addEventListener("click", handleDraftAction);
$("drafts-list").addEventListener("submit", handleDraftSubmit);
$("close-diagnosis").addEventListener("click", closeDiagnosis);
$("drawer-backdrop").addEventListener("click", closeDiagnosis);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("diagnosis-panel").hidden && !document.body.classList.contains("settings-open")) closeDiagnosis();
});

document.addEventListener("idioma-canviat", () => {
  if (!dashboardLoaded) {
    initializeLoading();
  } else {
    renderKpis();
    renderConceptProgress();
    renderHeatmap();
    renderErrors();
    renderAlerts();
    renderSegments(segmentData, segmentsAvailable);
    updateTimestamp();
  }
  if (aiLoading) {
    showSkeleton($("ai-content"));
    showSkeleton($("ai-evidence"));
  } else if (insightData) {
    renderInsight(insightData);
  } else if (insightError) {
    renderInsightError();
  }
  refreshMaterialLabels();
  if (!$("drafts-list").querySelector(".draft-edit-form")) renderDraftList();
  renderActiveDiagnosis();
});

initializeLoading();
resumeStoredGenerations();
loadDashboard();
loadInsight();
loadMaterials();
loadDrafts();
window.setInterval(loadDashboard, 10000);