import { apiFetch } from "./api.js";

const t = window.t;

if (localStorage.getItem("role") !== "teacher") location.href = "index.html";

const CONCEPT_ORDER = ["condicionals", "bucles", "variables", "llistes", "algoritmes"];
const STATUS_KEY = { done: "teacher.fet", in_progress: "teacher.enCurs", stuck: "teacher.encallat", pending: "teacher.pendent" };
const STATUS_ICON = { done: "✓", in_progress: "↗", stuck: "!", pending: "·" };
const MATERIAL_MAX_BYTES = 2 * 1024 * 1024;
const MATERIAL_EXTENSIONS = new Set([".txt", ".md", ".py", ".pdf"]);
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

function setMaterialFeedback(target, message, kind = "empty") {
  target.textContent = message;
  target.className = `materials-feedback state-message state-${kind}`;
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
    showState(target, "Encara no has pujat cap material docent.");
    return;
  }
  materials.forEach((material) => {
    const card = element("article", "material-card");
    card.dataset.materialId = String(material.id);
    const heading = element("div", "material-card-heading");
    heading.append(element("strong", "", material.filename || "Fitxer sense nom"));
    heading.append(element("small", "", `${formatBytes(material.size_bytes)} · ${formatNumber(material.characters)} caràcters · ${formatDate(material.created_at)}`));

    const actions = element("div", "material-card-actions");
    [
      ["detail", "Veure contingut"],
      ["generate", "Genera exercicis"],
      ["delete", "Esborra"],
    ].forEach(([action, label]) => {
      const button = element("button", "btn-petit", label);
      button.type = "button";
      button.dataset.action = action;
      button.dataset.materialId = String(material.id);
      if (action === "detail") button.setAttribute("aria-expanded", "false");
      actions.append(button);
    });

    const message = element("p", "material-card-message");
    message.setAttribute("role", "status");
    message.setAttribute("aria-live", "polite");
    const details = element("div", "material-detail");
    details.hidden = true;
    card.append(heading, actions, message, details);
    target.append(card);
  });
}

async function loadMaterials() {
  if (materialsLoading) return;
  materialsLoading = true;
  const refreshButton = $("btn-refresh-materials");
  refreshButton.disabled = true;
  showSkeleton($("materials-list"));
  try {
    const materials = await apiFetch("/api/materials");
    if (!Array.isArray(materials)) throw new Error("Resposta de materials invàlida");
    renderMaterials(materials);
  } catch (error) {
    showState($("materials-list"), "No s'han pogut carregar els materials. Torna-ho a provar.", "error");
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
    setMaterialFeedback($("materials-status"), "Selecciona un fitxer abans de pujar-lo.", "error");
    return;
  }
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!MATERIAL_EXTENSIONS.has(extension)) {
    setMaterialFeedback($("materials-status"), "Format no admès. Tria un fitxer .txt, .md, .py o .pdf.", "error");
    return;
  }
  if (file.size > MATERIAL_MAX_BYTES) {
    setMaterialFeedback($("materials-status"), "El fitxer supera el màxim de 2 MB.", "error");
    return;
  }

  const submitButton = $("btn-upload-material");
  submitButton.disabled = true;
  setMaterialFeedback($("materials-status"), "Pujant el material…");
  const formData = new FormData();
  formData.append("file", file);
  try {
    // No s'hi posa Content-Type: el navegador hi afegeix el boundary de FormData.
    const uploaded = await materialRequest("/api/materials", { method: "POST", body: formData });
    input.value = "";
    setMaterialFeedback($("materials-status"), `Material «${uploaded.filename}» pujat correctament.`, "success");
    await loadMaterials();
  } catch (error) {
    setMaterialFeedback($("materials-status"), error.message || "No s'ha pogut pujar el fitxer.", "error");
  } finally {
    submitButton.disabled = false;
  }
}

async function showMaterialDetail(card, button) {
  const details = card.querySelector(".material-detail");
  if (!details.hidden) {
    details.hidden = true;
    button.textContent = "Veure contingut";
    button.setAttribute("aria-expanded", "false");
    return;
  }
  button.disabled = true;
  button.textContent = "Carregant…";
  try {
    const material = await apiFetch(`/api/materials/${encodeURIComponent(card.dataset.materialId)}`);
    const content = element("pre", "", material.text || "");
    details.replaceChildren(content);
    details.hidden = false;
    button.textContent = "Amaga contingut";
    button.setAttribute("aria-expanded", "true");
  } catch (error) {
    setMaterialFeedback(card.querySelector(".material-card-message"), "No s'ha pogut carregar el contingut del material.", "error");
    button.textContent = "Veure contingut";
  } finally {
    button.disabled = false;
  }
}

async function generateFromMaterial(card, button) {
  button.disabled = true;
  setMaterialFeedback(card.querySelector(".material-card-message"), "Iniciant la generació…");
  try {
    const result = await apiFetch(`/api/materials/${encodeURIComponent(card.dataset.materialId)}/generate`, {
      method: "POST",
      body: JSON.stringify({ num_exercises: 1 }),
    });
    setMaterialFeedback(card.querySelector(".material-card-message"), `Generació iniciada (${result?.status || "running"}).`, "success");
  } catch (error) {
    const status = httpStatus(error);
    const messages = {
      404: "La generació d'exercicis encara no està disponible.",
      409: "Ja hi ha una generació en curs per a aquest material.",
      503: "La generació no està disponible perquè falta configurar el servei d'IA.",
    };
    setMaterialFeedback(card.querySelector(".material-card-message"), messages[status] || "No s'ha pogut iniciar la generació.", "error");
  } finally {
    button.disabled = false;
  }
}

async function deleteMaterial(card, button) {
  const filename = card.querySelector(".material-card-heading strong").textContent;
  if (!window.confirm(`Vols esborrar «${filename}»?`)) return;
  button.disabled = true;
  try {
    await materialRequest(`/api/materials/${encodeURIComponent(card.dataset.materialId)}`, { method: "DELETE" });
    setMaterialFeedback($("materials-status"), `Material «${filename}» esborrat.`, "success");
    await loadMaterials();
  } catch (error) {
    setMaterialFeedback(card.querySelector(".material-card-message"), error.message || "No s'ha pogut esborrar el material.", "error");
    button.disabled = false;
  }
}

function handleMaterialAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const card = button.closest(".material-card");
  if (!card) return;
  if (button.dataset.action === "detail") showMaterialDetail(card, button);
  if (button.dataset.action === "generate") generateFromMaterial(card, button);
  if (button.dataset.action === "delete") deleteMaterial(card, button);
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

$("btn-regenerar").addEventListener("click", () => loadInsight(true));
$("material-upload-form").addEventListener("submit", uploadMaterial);
$("btn-refresh-materials").addEventListener("click", loadMaterials);
$("materials-list").addEventListener("click", handleMaterialAction);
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
  renderActiveDiagnosis();
});

initializeLoading();
loadDashboard();
loadInsight();
loadMaterials();
window.setInterval(loadDashboard, 10000);