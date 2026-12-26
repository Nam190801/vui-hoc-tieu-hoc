// Zero-dependency Firebase Realtime Database REST Sync Module
// Uses per-record PUT/PATCH/DELETE so multiple students submitting simultaneously
// never overwrite each other's scores or teacher assignments.

const FirebaseSync = (() => {
  const CONFIG_STORAGE_KEY = "vui_hoc_firebase_config_v1";
  const DEFAULT_CONFIG = {
    databaseURL: "https://vui-hoc-tieu-hoc-7599a-default-rtdb.asia-southeast1.firebasedatabase.app",
    roomCode: "lop-mac-dinh",
  };

  let config = { ...DEFAULT_CONFIG };
  let status = "disconnected"; // 'disconnected' | 'connecting' | 'connected' | 'error'
  let lastError = "";
  let lastSyncedAt = null;
  let pollTimer = null;

  function normalizeDbUrl(url) {
    return String(url || "")
      .trim()
      .replace(/\/+$/, "");
  }

  function sanitizeRoomCode(code) {
    const cleaned = String(code || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return cleaned || "lop-mac-dinh";
  }

  function loadLocalConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (!raw) {
        config = { ...DEFAULT_CONFIG };
        return config;
      }
      const parsed = JSON.parse(raw);
      if (parsed && parsed.disabled === true) {
        config = { databaseURL: "", roomCode: sanitizeRoomCode(parsed.roomCode) };
        return config;
      }
      config = {
        databaseURL: normalizeDbUrl(parsed.databaseURL || DEFAULT_CONFIG.databaseURL),
        roomCode: sanitizeRoomCode(parsed.roomCode || DEFAULT_CONFIG.roomCode),
      };
    } catch {
      config = { ...DEFAULT_CONFIG };
    }
    return config;
  }

  function saveLocalConfig(nextCfg) {
    const cleanedUrl = normalizeDbUrl(nextCfg.databaseURL);
    const cleanedRoom = sanitizeRoomCode(nextCfg.roomCode);
    config = {
      databaseURL: cleanedUrl,
      roomCode: cleanedRoom,
    };
    try {
      if (cleanedUrl) {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
      } else {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify({ disabled: true, roomCode: cleanedRoom }));
      }
    } catch {
      // ignore quota error
    }
    return config;
  }

  function isConfigured() {
    return Boolean(config.databaseURL && /^https:\/\/.+\.firebaseio\.com$|^https:\/\/.+\.firebasedatabase\.app$/i.test(config.databaseURL));
  }

  function basePath(subPath = "") {
    const cleanSub = String(subPath || "").replace(/^\/+/, "");
    const root = `${config.databaseURL}/vuihoc/${encodeURIComponent(config.roomCode)}`;
    return cleanSub ? `${root}/${cleanSub}.json` : `${root}.json`;
  }

  async function request(method, subPath, body = undefined) {
    if (!isConfigured()) {
      throw new Error("Chưa cấu hình URL Firebase Realtime Database hợp lệ.");
    }
    const opts = {
      method,
      headers: { "Content-Type": "application/json" },
    };
    if (body !== undefined) {
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(basePath(subPath), opts);
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      if (res.status === 401 || res.status === 403) {
        throw new Error("Firebase từ chối quyền truy cập (401/403). Hãy kiểm tra Security Rules trên Firebase Console.");
      }
      throw new Error(`Lỗi Firebase (${res.status}): ${text.slice(0, 140)}`);
    }
    return res.status === 204 ? null : res.json();
  }

  function arrayToMap(arr, idKey = "id") {
    const out = {};
    (arr || []).forEach((item) => {
      if (item && item[idKey]) out[item[idKey]] = item;
    });
    return out;
  }

  function mapToArray(mapObj) {
    if (!mapObj || typeof mapObj !== "object") return [];
    return Object.values(mapObj).filter((item) => item && typeof item === "object");
  }

  function safeKey(raw) {
    return String(raw || "").replace(/[.#$\[\]\/]/g, "_");
  }

  async function testConnection() {
    status = "connecting";
    lastError = "";
    try {
      await request("GET", "meta");
      status = "connected";
      return { ok: true };
    } catch (err) {
      status = "error";
      lastError = err.message || "Không kết nối được Firebase.";
      return { ok: false, error: lastError };
    }
  }

  async function pushFullSnapshot(sharedPayload) {
    status = "connecting";
    lastError = "";
    try {
      const payload = {
        meta: { updatedAt: new Date().toISOString(), roomCode: config.roomCode },
        students: arrayToMap(sharedPayload.students),
        submissions: arrayToMap(sharedPayload.submissions),
        assignments: arrayToMap(sharedPayload.assignments),
        customLessons: arrayToMap(sharedPayload.customLessons),
        customSubjects: arrayToMap(sharedPayload.customSubjects),
        teacherNotes: sharedPayload.teacherNotes || {},
        addedQuestions: sharedPayload.addedQuestions || {},
        deletedQuestionIds: sharedPayload.deletedQuestionIds || [],
      };
      await request("PUT", "", payload);
      status = "connected";
      lastSyncedAt = new Date().toISOString();
      return { ok: true };
    } catch (err) {
      status = "error";
      lastError = err.message || "Không đẩy được dữ liệu lên Firebase.";
      return { ok: false, error: lastError };
    }
  }

  async function pullFullSnapshot() {
    status = "connecting";
    lastError = "";
    try {
      const data = await request("GET", "");
      status = "connected";
      lastSyncedAt = new Date().toISOString();
      if (!data) return { ok: true, empty: true, payload: null };
      return {
        ok: true,
        empty: false,
        payload: {
          students: mapToArray(data.students),
          submissions: mapToArray(data.submissions),
          assignments: mapToArray(data.assignments),
          customLessons: mapToArray(data.customLessons),
          customSubjects: mapToArray(data.customSubjects),
          teacherNotes: data.teacherNotes && typeof data.teacherNotes === "object" ? data.teacherNotes : {},
          addedQuestions: data.addedQuestions && typeof data.addedQuestions === "object" ? data.addedQuestions : {},
          deletedQuestionIds: Array.isArray(data.deletedQuestionIds) ? data.deletedQuestionIds : [],
        },
      };
    } catch (err) {
      status = "error";
      lastError = err.message || "Không tải được dữ liệu từ Firebase.";
      return { ok: false, error: lastError };
    }
  }

  // Record-level cloud writes (safe for concurrent students!)
  async function putStudent(student) {
    if (!isConfigured() || !student?.id) return;
    await request("PUT", `students/${safeKey(student.id)}`, student);
    lastSyncedAt = new Date().toISOString();
  }

  async function deleteStudent(studentId) {
    if (!isConfigured() || !studentId) return;
    await request("DELETE", `students/${safeKey(studentId)}`);
    await request("DELETE", `teacherNotes/${safeKey(studentId)}`);
    lastSyncedAt = new Date().toISOString();
  }

  async function putSubmission(sub) {
    if (!isConfigured() || !sub?.id) return;
    await request("PUT", `submissions/${safeKey(sub.id)}`, sub);
    lastSyncedAt = new Date().toISOString();
  }

  async function deleteSubmission(subId) {
    if (!isConfigured() || !subId) return;
    await request("DELETE", `submissions/${safeKey(subId)}`);
    lastSyncedAt = new Date().toISOString();
  }

  async function putCustomSubject(subject) {
    if (!isConfigured() || !subject?.id) return;
    await request("PUT", `customSubjects/${safeKey(subject.id)}`, subject);
    lastSyncedAt = new Date().toISOString();
  }

  async function deleteCustomSubject(subjectId) {
    if (!isConfigured() || !subjectId) return;
    await request("DELETE", `customSubjects/${safeKey(subjectId)}`);
    lastSyncedAt = new Date().toISOString();
  }

  async function deleteCustomLesson(lessonId) {
    if (!isConfigured() || !lessonId) return;
    await request("DELETE", `customLessons/${safeKey(lessonId)}`);
    lastSyncedAt = new Date().toISOString();
  }

  async function putAssignment(asg) {
    if (!isConfigured() || !asg?.id) return;
    await request("PUT", `assignments/${safeKey(asg.id)}`, asg);
    lastSyncedAt = new Date().toISOString();
  }

  async function deleteAssignment(asgId) {
    if (!isConfigured() || !asgId) return;
    await request("DELETE", `assignments/${safeKey(asgId)}`);
    lastSyncedAt = new Date().toISOString();
  }

  async function putCustomLesson(lesson) {
    if (!isConfigured() || !lesson?.id) return;
    await request("PUT", `customLessons/${safeKey(lesson.id)}`, lesson);
    lastSyncedAt = new Date().toISOString();
  }

  async function putTeacherNote(studentId, text) {
    if (!isConfigured() || !studentId) return;
    if (text) {
      await request("PUT", `teacherNotes/${safeKey(studentId)}`, text);
    } else {
      await request("DELETE", `teacherNotes/${safeKey(studentId)}`);
    }
    lastSyncedAt = new Date().toISOString();
  }

  async function putAddedQuestions(lessonId, list) {
    if (!isConfigured() || !lessonId) return;
    await request("PUT", `addedQuestions/${safeKey(lessonId)}`, list || []);
    lastSyncedAt = new Date().toISOString();
  }

  async function putDeletedQuestionIds(ids) {
    if (!isConfigured()) return;
    await request("PUT", "deletedQuestionIds", ids || []);
    lastSyncedAt = new Date().toISOString();
  }

  function startPolling(callback, intervalMs = 15000) {
    stopPolling();
    if (!isConfigured()) return;
    pollTimer = setInterval(() => {
      if (isConfigured() && !document.hidden) callback();
    }, intervalMs);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  loadLocalConfig();

  return {
    getConfig: () => ({ ...config }),
    setConfig: saveLocalConfig,
    isConfigured,
    getStatus: () => ({ status, lastError, lastSyncedAt }),
    testConnection,
    pushFullSnapshot,
    pullFullSnapshot,
    putStudent,
    deleteStudent,
    putSubmission,
    deleteSubmission,
    putAssignment,
    deleteAssignment,
    putCustomLesson,
    deleteCustomLesson,
    putCustomSubject,
    deleteCustomSubject,
    putTeacherNote,
    putAddedQuestions,
    putDeletedQuestionIds,
    startPolling,
    stopPolling,
    normalizeDbUrl,
    sanitizeRoomCode,
  };
})();
