(() => {
  const STORAGE_KEY = "vui_hoc_tieu_hoc_v5";
  const AI_KEY_STORAGE = "vui_hoc_gemini_api_key";
  const FORCED_APP_MODE = window.APP_MODE === "student" || window.APP_MODE === "teacher" ? window.APP_MODE : null;

  const AVATAR_POOL = ["🐰", "🐱", "🐶", "🐻", "🐼", "🦊", "🦁", "🐥", "🐧", "🦋", "🚀", "🌟"];
  // Deterministic shuffle so curated extra-subject answers spread evenly across A/B/C/D
  function shuffleQuestionOptions(q) {
    let h = 2166136261;
    const key = String(q.id || q.prompt || "");
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const rng = () => {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const tagged = q.options.map((text, idx) => ({ text, isRight: idx === q.answer }));
    for (let i = tagged.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
    }
    return { ...q, options: tagged.map((t) => t.text), answer: tagged.findIndex((t) => t.isRight) };
  }

  // 60 Math + 60 English lessons/grade (600) + curated Tiếng Việt, Khoa học & Tin học (60 lessons, 480 strictly on-topic questions)
  const EXTRA_BUILT_IN = (typeof EXTRA_LESSONS !== "undefined" ? EXTRA_LESSONS : []).map((l) => ({
    id: l.id,
    grade: l.grade,
    subject: l.subject,
    title: l.title,
    shortDesc: l.shortDesc,
    icon: l.icon,
    baseQuestions: l.questions.map(shuffleQuestionOptions),
    questionCount: l.questions.length,
    isBuiltIn: true,
    isCuratedOnly: true,
  }));
  const BUILT_IN_LESSONS = [...QuizBankExt.buildFullLessonCatalog(INITIAL_LESSONS, 60), ...EXTRA_BUILT_IN];

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultState() {
    return {
      role: FORCED_APP_MODE || "student", // 'student' | 'teacher'
      view: "home", // 'home' | 'quiz' | 'result'
      isStudentLoggedIn: false,
      loginName: "",
      loginGrade: 1,
      selectedGrade: 1,
      selectedSubject: "math",
      lessonPage: 1, // 1..5 (12 lessons/page) or 'all'
      activeStudentId: "",
      soundEnabled: true,
      teacherTab: "tracking", // 'tracking' | 'analytics' | 'assignments' | 'bank'
      teacherFilterGrade: "all",
      teacherFilterStatus: "all", // 'all' | 'done' | 'low' | 'todo'
      teacherFilterAssignment: "all",
      teacherSearch: "",
      asgFormGrade: 1,
      bankFilterGrade: 1,
      bankFilterSubject: "math",
      bankSelectedLessonId: "g1-math-1",
      genCount: 10,
      genMode: "offline", // 'offline' | 'ai'
      genAiTopic: "",
      genAiBusy: false,
      customLessons: [],
      customSubjects: [], // { id, name, emoji, desc }
      newSubjectEmoji: "📖",
      addedQuestions: {}, // { [lessonId]: Question[] }
      deletedQuestionIds: [], // string[]
      students: deepClone(INITIAL_STUDENTS),
      submissions: deepClone(INITIAL_SUBMISSIONS),
      assignments: deepClone(INITIAL_ASSIGNMENTS),
      teacherNotes: deepClone(INITIAL_TEACHER_NOTES),
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const merged = { ...createDefaultState(), ...parsed, view: "home" };
      if (FORCED_APP_MODE) merged.role = FORCED_APP_MODE;
      if (typeof parsed.isStudentLoggedIn !== "boolean") merged.isStudentLoggedIn = false;
      if (!Array.isArray(merged.customLessons)) merged.customLessons = [];
      if (!Array.isArray(merged.customSubjects)) merged.customSubjects = [];
      if (!merged.addedQuestions || typeof merged.addedQuestions !== "object") merged.addedQuestions = {};
      if (!Array.isArray(merged.deletedQuestionIds)) merged.deletedQuestionIds = [];
      return merged;
    } catch {
      return createDefaultState();
    }
  }

  let state = loadState();
  SoundFX.setEnabled(state.soundEnabled);

  // Ephemeral quiz runtime state (not saved mid-question)
  let quizRuntime = null;
  let quizTimerHandle = null;
  let lastResult = null;

  function getSharedPayload() {
    return {
      customLessons: state.customLessons,
      customSubjects: state.customSubjects,
      addedQuestions: state.addedQuestions,
      deletedQuestionIds: state.deletedQuestionIds,
      students: state.students,
      submissions: state.submissions,
      assignments: state.assignments,
      teacherNotes: state.teacherNotes,
    };
  }

  function applySharedPayload(parsed) {
    if (!parsed || typeof parsed !== "object") return false;
    if (Array.isArray(parsed.customLessons)) state.customLessons = parsed.customLessons;
    if (Array.isArray(parsed.customSubjects)) state.customSubjects = parsed.customSubjects;
    if (parsed.addedQuestions && typeof parsed.addedQuestions === "object") state.addedQuestions = parsed.addedQuestions;
    if (Array.isArray(parsed.deletedQuestionIds)) state.deletedQuestionIds = parsed.deletedQuestionIds;
    if (Array.isArray(parsed.students)) state.students = parsed.students;
    if (Array.isArray(parsed.submissions)) state.submissions = parsed.submissions;
    if (Array.isArray(parsed.assignments)) state.assignments = parsed.assignments;
    if (parsed.teacherNotes && typeof parsed.teacherNotes === "object") state.teacherNotes = parsed.teacherNotes;
    // If active student was deleted remotely by Teacher, log out gracefully
    if (state.role === "student" && state.isStudentLoggedIn && !state.students.some((s) => s.id === state.activeStudentId)) {
      state.isStudentLoggedIn = false;
      state.activeStudentId = "";
      state.view = "home";
    }
    return true;
  }

  function getAllSubjects() {
    return [...SUBJECTS, ...(state.customSubjects || [])];
  }

  function getSubjectMeta(subjectId) {
    return getAllSubjects().find((s) => s.id === subjectId) || { id: subjectId, name: subjectId, emoji: "📘", desc: "" };
  }

  function getSubjectChipClass(subjectId) {
    const map = {
      math: "chip-sun",
      english: "chip-blue",
      vietnamese: "chip-coral",
      science: "chip-mint",
      informatics: "chip-purple",
      mixed: "chip-purple",
    };
    return map[subjectId] || "chip-slate";
  }

  function slugifySubjectId(name) {
    const cleaned = String(name || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return `subj-${cleaned || Date.now()}`;
  }

  function hasDesktopBridge() {
    return Boolean(window.pywebview && window.pywebview.api && typeof window.pywebview.api.load_shared_data === "function");
  }

  function updateFirebaseBadge() {
    const dot = document.getElementById("fb-status-dot");
    if (!dot || typeof FirebaseSync === "undefined") return;
    if (!FirebaseSync.isConfigured()) {
      dot.textContent = "⚪";
      dot.title = "Chưa kết nối Firebase";
      return;
    }
    const { status, lastError } = FirebaseSync.getStatus();
    if (status === "connected") {
      dot.textContent = "🟢";
      dot.title = "Đã kết nối Firebase";
    } else if (status === "connecting") {
      dot.textContent = "🟡";
      dot.title = "Đang đồng bộ Firebase...";
    } else if (status === "error") {
      dot.textContent = "🔴";
      dot.title = lastError || "Lỗi kết nối Firebase";
    } else {
      dot.textContent = "🟢";
      dot.title = "Đã lưu cấu hình Firebase";
    }
  }

  function fbSafeRun(promiseFn) {
    if (typeof FirebaseSync === "undefined" || !FirebaseSync.isConfigured()) return;
    try {
      Promise.resolve(promiseFn())
        .then(() => updateFirebaseBadge())
        .catch(() => updateFirebaseBadge());
    } catch {
      // keep UI non-blocking
    }
  }

  async function syncFromFirebase(showMsg = false) {
    if (typeof FirebaseSync === "undefined" || !FirebaseSync.isConfigured()) return false;
    updateFirebaseBadge();
    const res = await FirebaseSync.pullFullSnapshot();
    updateFirebaseBadge();
    if (!res.ok) {
      if (showMsg) showToast(res.error || "Không kết nối được Firebase.", "warn");
      return false;
    }
    if (res.empty) {
      if (state.role === "teacher") {
        await FirebaseSync.pushFullSnapshot(getSharedPayload());
        updateFirebaseBadge();
        if (showMsg) showToast("Phòng trống — đã tự đẩy dữ liệu hiện tại lên Firebase!", "success");
      } else if (showMsg) {
        showToast("Đã kết nối Firebase (chưa có dữ liệu từ giáo viên).", "warn");
      }
      return true;
    }
    applySharedPayload(res.payload);
    // Cache merged state locally
    saveState(true);
    if (state.view === "home") render();
    if (showMsg) showToast("Đã đồng bộ dữ liệu mới nhất từ Firebase! 🔥", "success");
    return true;
  }

  function openFirebaseModal() {
    if (typeof FirebaseSync === "undefined") return;
    const cfg = FirebaseSync.getConfig();
    const st = FirebaseSync.getStatus();
    const isTeacher = FORCED_APP_MODE === "teacher" || state.role === "teacher";
    const statusText = !FirebaseSync.isConfigured()
      ? "Chưa kết nối (đang lưu cục bộ)"
      : st.status === "connected"
      ? `Đã kết nối Firebase · Phòng: ${cfg.roomCode}`
      : st.status === "error"
      ? `Lỗi kết nối: ${st.lastError}`
      : `Đã cấu hình · Phòng: ${cfg.roomCode}`;

    openModal(
      "🔥 Đồng bộ qua Firebase (Đa máy / Online)",
      `
      <div style="margin-bottom:14px;padding:12px 14px;border-radius:16px;background:${FirebaseSync.isConfigured() && st.status !== "error" ? "#e7f9f0" : "#f8fafc"};border:2px solid ${FirebaseSync.isConfigured() && st.status !== "error" ? "#abefc6" : "#e2e8f0"};font-size:0.88rem;font-weight:700;">
        Trạng thái: ${esc(statusText)}
      </div>

      <form id="modal-fb-form" class="form-grid">
        <div class="form-field full">
          <label for="fb-url">Firebase Realtime Database URL</label>
          <input class="input" id="fb-url" placeholder="https://ten-du-an-default-rtdb.asia-southeast1.firebasedatabase.app" value="${esc(cfg.databaseURL)}" />
        </div>
        <div class="form-field full">
          <label for="fb-room">Mã phòng / Mã trường (cả Giáo viên &amp; Học sinh phải nhập giống nhau)</label>
          <input class="input" id="fb-room" placeholder="VD: truong-kim-dong" value="${esc(cfg.roomCode)}" />
        </div>
        <div class="form-field full" style="display:flex;gap:8px;flex-wrap:wrap;flex-direction:row;">
          <button type="submit" class="btn btn-primary btn-sm">🔥 Lưu &amp; Kết nối</button>
          <button type="button" class="btn btn-soft btn-sm" id="fb-btn-pull">⬇️ Tải từ Firebase</button>
          ${isTeacher ? `<button type="button" class="btn btn-success btn-sm" id="fb-btn-push">⬆️ Đẩy toàn bộ lên Firebase</button>` : ""}
          ${isTeacher ? `<button type="button" class="btn btn-sun btn-sm" id="fb-btn-export-cfg">💾 Xuất file cấu hình cho Học sinh</button>` : ""}
          ${FirebaseSync.isConfigured() ? `<button type="button" class="btn btn-danger btn-sm" id="fb-btn-disconnect">Ngắt kết nối</button>` : ""}
        </div>
      </form>

      <details style="margin-top:16px;background:#f8fbff;border:2px solid #dfeaf7;border-radius:16px;padding:12px 14px;font-size:0.84rem;color:#334155;">
        <summary style="cursor:pointer;font-weight:800;color:#1570ef;">📖 Hướng dẫn lấy URL Firebase miễn phí (4 bước)</summary>
        <ol style="margin:10px 0 8px;padding-left:18px;line-height:1.6;">
          <li>Vào <strong>console.firebase.google.com</strong> → tạo dự án mới (hoặc chọn dự án có sẵn).</li>
          <li>Vào <strong>Build → Realtime Database → Create Database</strong> → chọn vùng <em>Singapore (asia-southeast1)</em> → chọn <strong>Start in test mode</strong>.</li>
          <li>Copy đường dẫn dạng <code>https://...-default-rtdb.asia-southeast1.firebasedatabase.app</code> dán vào ô phía trên rồi bấm <strong>Lưu &amp; Kết nối</strong>.</li>
          <li>Bấm <strong>Xuất file cấu hình cho Học sinh</strong> để tải file <code>firebase_config.json</code> — chép vào thư mục <code>data/</code> cạnh file <code>VuiHoc_HocSinh.exe</code> là máy học sinh tự kết nối!</li>
        </ol>
        <div style="font-weight:700;margin-top:6px;">Security Rules mẫu (khi chạy thử nghiệm):</div>
        <pre style="margin:6px 0 0;background:#1e293b;color:#e2e8f0;padding:10px 12px;border-radius:10px;overflow-x:auto;font-size:0.78rem;">{
  "rules": {
    "vuihoc": {
      ".read": true,
      ".write": true
    }
  }
}</pre>
      </details>
    `
    );

    const form = document.getElementById("modal-fb-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const url = document.getElementById("fb-url").value.trim();
      const room = document.getElementById("fb-room").value.trim();
      const saved = FirebaseSync.setConfig({ databaseURL: url, roomCode: room });
      if (!FirebaseSync.isConfigured()) {
        updateFirebaseBadge();
        showToast("URL Firebase chưa đúng định dạng (cần https://...firebasedatabase.app).", "warn");
        return;
      }
      if (hasDesktopBridge() && typeof window.pywebview.api.save_firebase_config === "function") {
        window.pywebview.api.save_firebase_config(JSON.stringify(saved)).catch(() => {});
      }
      showToast("Đang kiểm tra kết nối Firebase...");
      const ok = await syncFromFirebase(true);
      if (ok) {
        FirebaseSync.startPolling(() => syncFromFirebase(false), 15000);
        closeModal();
      }
    });

    const btnPull = document.getElementById("fb-btn-pull");
    if (btnPull) btnPull.addEventListener("click", () => syncFromFirebase(true));

    const btnPush = document.getElementById("fb-btn-push");
    if (btnPush) {
      btnPush.addEventListener("click", async () => {
        if (!FirebaseSync.isConfigured()) {
          showToast("Hãy nhập URL & bấm Lưu trước nhé!", "warn");
          return;
        }
        const res = await FirebaseSync.pushFullSnapshot(getSharedPayload());
        updateFirebaseBadge();
        if (res.ok) showToast("Đã đẩy toàn bộ dữ liệu hiện tại lên Firebase! 🎉", "success");
        else showToast(res.error || "Không đẩy được dữ liệu.", "warn");
      });
    }

    const btnExportCfg = document.getElementById("fb-btn-export-cfg");
    if (btnExportCfg) {
      btnExportCfg.addEventListener("click", () => {
        const current = FirebaseSync.getConfig();
        if (!current.databaseURL) {
          showToast("Hãy nhập URL Firebase trước khi xuất file cấu hình.", "warn");
          return;
        }
        const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "firebase_config.json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast("Đã tải firebase_config.json! Chép vào thư mục data/ cạnh VuiHoc_HocSinh.exe.", "success");
      });
    }

    const btnDisc = document.getElementById("fb-btn-disconnect");
    if (btnDisc) {
      btnDisc.addEventListener("click", () => {
        FirebaseSync.stopPolling();
        FirebaseSync.setConfig({ databaseURL: "", roomCode: cfg.roomCode });
        if (hasDesktopBridge() && typeof window.pywebview.api.save_firebase_config === "function") {
          window.pywebview.api.save_firebase_config(JSON.stringify({ databaseURL: "" })).catch(() => {});
        }
        updateFirebaseBadge();
        closeModal();
        showToast("Đã ngắt kết nối Firebase (quay về lưu cục bộ).");
      });
    }
  }

  function getSessionPayload() {
    return {
      isStudentLoggedIn: Boolean(state.isStudentLoggedIn),
      activeStudentId: state.activeStudentId || "",
      selectedGrade: Number(state.selectedGrade) || 1,
      selectedSubject: state.selectedSubject || "math",
      soundEnabled: Boolean(state.soundEnabled),
    };
  }

  function applySessionPayload(parsed) {
    if (!parsed || typeof parsed !== "object") return false;
    if (typeof parsed.isStudentLoggedIn === "boolean") state.isStudentLoggedIn = parsed.isStudentLoggedIn;
    if (typeof parsed.activeStudentId === "string" && parsed.activeStudentId) {
      state.activeStudentId = parsed.activeStudentId;
    }
    if (parsed.selectedGrade) state.selectedGrade = Number(parsed.selectedGrade);
    if (parsed.selectedSubject === "math" || parsed.selectedSubject === "english") {
      state.selectedSubject = parsed.selectedSubject;
    }
    if (typeof parsed.soundEnabled === "boolean") {
      state.soundEnabled = parsed.soundEnabled;
      SoundFX.setEnabled(state.soundEnabled);
    }
    // If saved session points to a student that no longer exists, ask to login cleanly
    if (state.isStudentLoggedIn && state.students.length && !state.students.some((s) => s.id === state.activeStudentId)) {
      state.isStudentLoggedIn = false;
      state.activeStudentId = "";
    }
    return true;
  }

  async function syncFromDesktop(showMsg = false) {
    let loadedSession = false;
    if (hasDesktopBridge() && typeof window.pywebview.api.load_session === "function") {
      try {
        const sRaw = await window.pywebview.api.load_session();
        if (sRaw) loadedSession = applySessionPayload(JSON.parse(sRaw));
      } catch {
        // ignore
      }
    }
    if (hasDesktopBridge() && typeof window.pywebview.api.load_firebase_config === "function") {
      try {
        const fbRaw = await window.pywebview.api.load_firebase_config();
        if (fbRaw) {
          const parsedCfg = JSON.parse(fbRaw);
          if (parsedCfg?.databaseURL) {
            FirebaseSync.setConfig(parsedCfg);
            updateFirebaseBadge();
          }
        }
      } catch {
        // ignore
      }
    }
    if (typeof FirebaseSync !== "undefined" && FirebaseSync.isConfigured()) {
      const ok = await syncFromFirebase(showMsg);
      if (ok) {
        if (loadedSession && state.view === "home") render();
        FirebaseSync.startPolling(() => syncFromFirebase(false), 15000);
        return;
      }
    }
    if (loadedSession && state.view === "home") render();
    if (!hasDesktopBridge()) {
      if (showMsg) showToast("Đang chạy ở chế độ web (dữ liệu lưu cục bộ trên trình duyệt).", "warn");
      return;
    }
    try {
      const raw = await window.pywebview.api.load_shared_data();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (applySharedPayload(parsed)) {
          // Ensure local cache stays aligned with shared file
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              role: state.role,
              isStudentLoggedIn: state.isStudentLoggedIn,
              selectedGrade: state.selectedGrade,
              selectedSubject: state.selectedSubject,
              activeStudentId: state.activeStudentId,
              soundEnabled: state.soundEnabled,
              ...getSharedPayload(),
            })
          );
          if (state.view === "home") render();
          if (showMsg) showToast("Đã đồng bộ dữ liệu mới nhất!", "success");
        }
      } else {
        // Seed shared JSON file on very first desktop launch
        await window.pywebview.api.save_shared_data(JSON.stringify(getSharedPayload()));
        if (showMsg) showToast("Đã khởi tạo kho dữ liệu dùng chung!", "success");
      }
      if (typeof window.pywebview.api.load_api_key === "function") {
        const savedKey = await window.pywebview.api.load_api_key();
        if (savedKey) localStorage.setItem(AI_KEY_STORAGE, savedKey);
      }
    } catch {
      if (showMsg) showToast("Không thể đồng bộ dữ liệu dùng chung.", "warn");
    }
  }

  function saveState(skipDesktopPush = false) {
    const shared = getSharedPayload();
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          role: state.role,
          isStudentLoggedIn: state.isStudentLoggedIn,
          selectedGrade: state.selectedGrade,
          selectedSubject: state.selectedSubject,
          activeStudentId: state.activeStudentId,
          soundEnabled: state.soundEnabled,
          ...shared,
        })
      );
    } catch {
      // Ignore quota errors in restricted browsers
    }
    if (!skipDesktopPush && hasDesktopBridge()) {
      window.pywebview.api.save_shared_data(JSON.stringify(shared)).catch(() => {});
      if (typeof window.pywebview.api.save_session === "function") {
        window.pywebview.api.save_session(JSON.stringify(getSessionPayload())).catch(() => {});
      }
    }
  }

  // ---- Utilities ----
  const appEl = document.getElementById("app");
  const modalRoot = document.getElementById("modal-root");
  const toastRoot = document.getElementById("toast-root");

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return m > 0 ? `${m}p ${String(rem).padStart(2, "0")}s` : `${rem}s`;
  }

  function formatDateShort(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm} ${hh}:${min}`;
  }

  function showToast(message, type = "") {
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    toastRoot.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3000);
  }

  function getActiveStudent() {
    return state.students.find((s) => s.id === state.activeStudentId) || state.students[0];
  }

  function getAllLessons() {
    // Show teacher-created / AI lessons FIRST so students & teachers spot them immediately
    return [...(state.customLessons || []).slice().reverse(), ...BUILT_IN_LESSONS];
  }

  function getLessonById(lessonId) {
    return (
      BUILT_IN_LESSONS.find((l) => l.id === lessonId) ||
      (state.customLessons || []).find((l) => l.id === lessonId) ||
      null
    );
  }

  function resolveLessonQuestions(lesson) {
    if (!lesson) return [];
    const deleted = new Set(state.deletedQuestionIds || []);
    const base = lesson.isCuratedOnly
      ? lesson.baseQuestions || []
      : lesson.isBuiltIn
      ? QuizBankExt.getLessonQuestions(lesson)
      : lesson.questions || [];
    const added = (state.addedQuestions && state.addedQuestions[lesson.id]) || [];
    return [...base, ...added].filter((q) => !deleted.has(q.id));
  }

  function getLessonQuestionCount(lesson) {
    if (!lesson) return 0;
    if (!lesson.isBuiltIn) {
      const deleted = new Set(state.deletedQuestionIds || []);
      const added = (state.addedQuestions && state.addedQuestions[lesson.id]) || [];
      return [...(lesson.questions || []), ...added].filter((q) => !deleted.has(q.id)).length;
    }
    const baseCount = lesson.questionCount || (lesson.subject === "math" ? 60 : 30);
    const added = (state.addedQuestions && state.addedQuestions[lesson.id]) || [];
    const prefix = `${lesson.id}-gen-`;
    const deletedBase = (state.deletedQuestionIds || []).filter(
      (id) => id.startsWith(prefix) || (lesson.baseQuestions || []).some((bq) => bq.id === id)
    ).length;
    return Math.max(0, baseCount + added.length - deletedBase);
  }

  function getTotalQuestionCount() {
    return getAllLessons().reduce((sum, l) => sum + getLessonQuestionCount(l), 0);
  }

  function getQuestionById(qId) {
    if (!qId) return null;
    // Fast O(1) lookup for generated IDs like "g3-math-17-gen-5"
    const m = String(qId).match(/^(g[1-5]-(?:math|eng)-\d+)-gen-\d+$/);
    if (m) {
      const lesson = getLessonById(m[1]);
      if (lesson) {
        const q = resolveLessonQuestions(lesson).find((item) => item.id === qId);
        if (q) return { question: q, lesson };
      }
    }
    // Check added custom questions map
    if (state.addedQuestions) {
      for (const [lessonId, list] of Object.entries(state.addedQuestions)) {
        const q = (list || []).find((item) => item.id === qId);
        if (q) return { question: q, lesson: getLessonById(lessonId) };
      }
    }
    // Check custom lessons
    for (const lesson of state.customLessons || []) {
      const q = (lesson.questions || []).find((item) => item.id === qId);
      if (q) return { question: q, lesson };
    }
    // Check curated core questions inside lessons 1..4
    for (const lesson of BUILT_IN_LESSONS) {
      if (lesson.baseQuestions && lesson.baseQuestions.length) {
        const q = lesson.baseQuestions.find((item) => item.id === qId);
        if (q) return { question: q, lesson };
      }
    }
    return null;
  }

  function getStarsForPercent(pct) {
    if (pct >= 90) return 3;
    if (pct >= 70) return 2;
    if (pct >= 40) return 1;
    return 0;
  }

  function renderStars(count, max = 3) {
    let html = "";
    for (let i = 0; i < max; i++) {
      html += `<span class="${i < count ? "" : "star-off"}">⭐</span>`;
    }
    return `<span class="stars-row" aria-label="${count}/${max} sao">${html}</span>`;
  }

  function getStudentSubmissions(studentId) {
    return state.submissions.filter((sub) => sub.studentId === studentId);
  }

  function getBestSubmission(studentId, lessonId) {
    const list = state.submissions.filter((s) => s.studentId === studentId && s.lessonId === lessonId);
    if (!list.length) return null;
    return list.reduce((best, cur) => (cur.percent > best.percent ? cur : best));
  }

  function getStudentMistakeIds(student) {
    const ids = new Set(student.mistakes || []);
    // Also surface any missed question from latest attempt if not yet resolved
    if (!ids.size) {
      const subs = getStudentSubmissions(student.id);
      const latestWrong = new Set();
      subs.forEach((s) => (s.wrongIds || []).forEach((w) => latestWrong.add(w)));
      return Array.from(latestWrong).filter((id) => Boolean(getQuestionById(id)));
    }
    return Array.from(ids).filter((id) => Boolean(getQuestionById(id)));
  }

  // ---- Cute Inline SVGs ----
  function mascotSVG(mood = "happy", size = 66) {
    const smile =
      mood === "cheer"
        ? `<path d="M22 44 Q32 54 42 44" stroke="#1E293B" stroke-width="3" stroke-linecap="round" fill="#FDA4AF" />`
        : mood === "encourage"
        ? `<path d="M24 46 Q32 42 40 46" stroke="#1E293B" stroke-width="2.8" stroke-linecap="round" fill="none" />`
        : `<path d="M24 44 Q32 50 40 44" stroke="#1E293B" stroke-width="2.8" stroke-linecap="round" fill="none" />`;

    return `
      <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" aria-hidden="true">
        <circle cx="32" cy="34" r="24" fill="#38BDF8" />
        <ellipse cx="32" cy="41" rx="16" ry="14" fill="#E0F2FE" />
        <path d="M12 18 L20 26 L24 14 Z" fill="#0284C7" />
        <path d="M52 18 L44 26 L40 14 Z" fill="#0284C7" />
        <circle cx="23" cy="29" r="8.5" fill="#fff" />
        <circle cx="41" cy="29" r="8.5" fill="#fff" />
        <circle cx="24" cy="29" r="4" fill="#1E293B" />
        <circle cx="40" cy="29" r="4" fill="#1E293B" />
        <circle cx="25.5" cy="27" r="1.5" fill="#fff" />
        <circle cx="41.5" cy="27" r="1.5" fill="#fff" />
        <circle cx="15" cy="37" r="3" fill="#FDA4AF" opacity="0.65" />
        <circle cx="49" cy="37" r="3" fill="#FDA4AF" opacity="0.65" />
        <path d="M32 33 L27.5 39 L36.5 39 Z" fill="#FFB703" stroke="#D97706" stroke-width="1.5" stroke-linejoin="round" />
        ${smile}
      </svg>
    `;
  }

  function clockSVG(hour, min) {
    const minAngle = (min / 60) * 360;
    const hourAngle = ((hour % 12) / 12) * 360 + (min / 60) * 30;
    let ticks = "";
    for (let i = 1; i <= 12; i++) {
      const ang = (i * 30 - 90) * (Math.PI / 180);
      const x = 60 + Math.cos(ang) * 40;
      const y = 60 + Math.sin(ang) * 40;
      ticks += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="#1E293B">${i}</text>`;
    }
    return `
      <svg viewBox="0 0 120 120" width="126" height="126" aria-label="Đồng hồ chỉ ${hour} giờ ${min} phút">
        <circle cx="60" cy="60" r="52" fill="#fff" stroke="#2563EB" stroke-width="5" />
        <circle cx="60" cy="60" r="46" fill="#F8FBFF" />
        ${ticks}
        <line x1="60" y1="60" x2="60" y2="34" stroke="#1E293B" stroke-width="5" stroke-linecap="round" transform="rotate(${hourAngle} 60 60)" />
        <line x1="60" y1="60" x2="60" y2="21" stroke="#F04438" stroke-width="3" stroke-linecap="round" transform="rotate(${minAngle} 60 60)" />
        <circle cx="60" cy="60" r="4.5" fill="#1E293B" />
      </svg>
    `;
  }

  function fractionPieSVG(num, den) {
    const cx = 60;
    const cy = 60;
    const r = 48;
    let slices = "";
    for (let i = 0; i < den; i++) {
      const start = ((i / den) * 360 - 90) * (Math.PI / 180);
      const end = (((i + 1) / den) * 360 - 90) * (Math.PI / 180);
      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cy + r * Math.sin(end);
      const large = 1 / den > 0.5 ? 1 : 0;
      const fill = i < num ? "#FFB703" : "#EFF6FF";
      slices += `<path d="M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${fill}" stroke="#1E293B" stroke-width="2.5" />`;
    }
    return `<svg viewBox="0 0 120 120" width="124" height="124" aria-label="Biểu diễn phân số ${num}/${den}">${slices}</svg>`;
  }

  function donutSVG(doneCount, todoCount) {
    const total = Math.max(1, doneCount + todoCount);
    const pct = Math.round((doneCount / total) * 100);
    const radius = 44;
    const circ = 2 * Math.PI * radius;
    const doneLen = (doneCount / total) * circ;
    return `
      <svg viewBox="0 0 120 120" width="130" height="130">
        <circle cx="60" cy="60" r="${radius}" fill="none" stroke="#FEE4E2" stroke-width="14" />
        <circle cx="60" cy="60" r="${radius}" fill="none" stroke="#12B76A" stroke-width="14"
          stroke-dasharray="${doneLen.toFixed(1)} ${circ.toFixed(1)}"
          stroke-linecap="round"
          transform="rotate(-90 60 60)" />
        <text x="60" y="57" text-anchor="middle" font-family="Nunito, sans-serif" font-size="22" font-weight="900" fill="#1B2A41">${pct}%</text>
        <text x="60" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="#5A6D85">Đã làm bài</text>
      </svg>
    `;
  }

  // ---- Confetti Burst ----
  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#FFB703", "#2E90FA", "#12B76A", "#F04438", "#7A5AF8", "#FB8500", "#EE46BC"];
    const pieces = Array.from({ length: 90 }, () => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.25,
      vx: (Math.random() - 0.5) * 12,
      vy: -6 - Math.random() * 9,
      size: 6 + Math.random() * 7,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1,
    }));
    let frame = 0;
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.34;
        p.rot += p.vr;
        p.life -= 0.012;
        if (p.life > 0) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
          ctx.restore();
        }
      });
      frame++;
      if (frame < 100) {
        requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(step);
  }

  // ---- Modal Helper ----
  function openModal(title, bodyHtml, options = {}) {
    const wideClass = options && options.wide ? " modal-box-wide" : "";
    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-box${wideClass}" role="dialog" aria-modal="true">
          <div class="modal-head">
            <h3>${title}</h3>
            <button type="button" class="modal-close" id="modal-close-btn" aria-label="Đóng">✕</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
    const close = () => (modalRoot.innerHTML = "");
    document.getElementById("modal-close-btn").addEventListener("click", close);
    document.getElementById("modal-backdrop").addEventListener("click", (e) => {
      if (e.target.id === "modal-backdrop") close();
    });
  }

  function closeModal() {
    modalRoot.innerHTML = "";
  }

  // ---- Quiz Logic ----
  function stopQuizTimer() {
    if (quizTimerHandle) {
      clearInterval(quizTimerHandle);
      quizTimerHandle = null;
    }
  }

  function startLessonQuiz(lesson, mode = "lesson", limitCount = null) {
    SoundFX.click();
    stopQuizTimer();
    const rawQuestions =
      mode === "lesson" ? resolveLessonQuestions(lesson) : lesson && lesson.questions ? lesson.questions : [];
    if (!lesson || !rawQuestions.length) {
      showToast("Bài học này chưa có câu hỏi nào.", "warn");
      return;
    }
    let chosenQuestions = deepClone(rawQuestions);
    let titleSuffix = "";
    if (limitCount && limitCount < chosenQuestions.length) {
      chosenQuestions = chosenQuestions
        .sort(() => Math.random() - 0.5)
        .slice(0, limitCount);
      titleSuffix = ` (${limitCount} câu)`;
    }
    quizRuntime = {
      mode, // 'lesson' | 'random' | 'mistakes'
      lessonId: lesson.id,
      lessonTitle: lesson.title + titleSuffix,
      grade: lesson.grade,
      subject: lesson.subject,
      questions: chosenQuestions,
      currentIndex: 0,
      selectedOption: null,
      answered: false,
      showHint: false,
      correctCount: 0,
      wrongIds: [],
      fixedIds: [],
      details: [],
      elapsedSec: 0,
      startedAt: Date.now(),
    };
    state.view = "quiz";
    render();
    quizTimerHandle = setInterval(() => {
      if (!quizRuntime) return stopQuizTimer();
      quizRuntime.elapsedSec = Math.floor((Date.now() - quizRuntime.startedAt) / 1000);
      const tEl = document.getElementById("quiz-timer-val");
      if (tEl) tEl.textContent = formatDuration(quizRuntime.elapsedSec);
    }, 1000);

    const firstQ = quizRuntime.questions[0];
    if (firstQ.listenOnly && firstQ.speakText) {
      setTimeout(() => SoundFX.speak(firstQ.speakText, "en-US", 0.88), 320);
    }
  }

  function promptLessonStart(lesson) {
    if (!lesson) return;
    const total = getLessonQuestionCount(lesson);
    if (total <= 12) {
      startLessonQuiz(lesson, "lesson");
      return;
    }
    const mid = Math.min(20, total);
    openModal(
      `${lesson.icon} ${esc(lesson.title)}`,
      `
      <p style="margin:0 0 8px;color:#5a6d85;font-size:0.94rem;">
        Bài này có sẵn <strong>${total} câu hỏi</strong>. Em muốn làm bao nhiêu câu trong lượt này?
      </p>
      <div class="mode-picker-grid">
        <button type="button" class="mode-choice-btn" id="pick-q-10">
          <span style="font-size:1.5rem;">⚡</span>
          <strong>10 câu</strong>
          <small>Luyện nhanh (~3 phút)</small>
        </button>
        <button type="button" class="mode-choice-btn" id="pick-q-mid">
          <span style="font-size:1.5rem;">📘</span>
          <strong>${mid} câu</strong>
          <small>Ôn vừa sức</small>
        </button>
        <button type="button" class="mode-choice-btn" id="pick-q-all">
          <span style="font-size:1.5rem;">🏆</span>
          <strong>Tất cả ${total} câu</strong>
          <small>Thử thách trọn bộ</small>
        </button>
      </div>
    `
    );
    document.getElementById("pick-q-10").addEventListener("click", () => {
      closeModal();
      startLessonQuiz(lesson, "lesson", 10);
    });
    document.getElementById("pick-q-mid").addEventListener("click", () => {
      closeModal();
      startLessonQuiz(lesson, "lesson", mid);
    });
    document.getElementById("pick-q-all").addEventListener("click", () => {
      closeModal();
      startLessonQuiz(lesson, "lesson", null);
    });
  }

  function startMistakeReview() {
    const student = getActiveStudent();
    const studentMistakes = getStudentMistakeIds(student).filter((id) => {
      const found = getQuestionById(id);
      return found && found.lesson.grade === student.grade;
    });
    const items = studentMistakes
      .map((id) => getQuestionById(id))
      .filter(Boolean)
      .slice(0, 8)
      .map(({ question }) => deepClone(question));
    if (!items.length) {
      showToast("Tuyệt vời! Em chưa có câu sai nào cần ôn lại.", "success");
      return;
    }
    startLessonQuiz(
      {
        id: "mistake-review",
        grade: student.grade,
        subject: "mixed",
        title: "Góc sửa lỗi sai",
        questions: items,
      },
      "mistakes"
    );
  }

  function selectAnswer(optIndex) {
    if (!quizRuntime || quizRuntime.answered) return;
    const q = quizRuntime.questions[quizRuntime.currentIndex];
    quizRuntime.selectedOption = optIndex;
    quizRuntime.answered = true;

    const isCorrect = optIndex === q.answer;
    if (isCorrect) {
      quizRuntime.correctCount += 1;
      if (quizRuntime.mode === "mistakes") quizRuntime.fixedIds.push(q.id);
      SoundFX.correct();
    } else {
      quizRuntime.wrongIds.push(q.id);
      SoundFX.wrong();
    }
    quizRuntime.details.push({
      id: q.id,
      prompt: q.listenOnly ? `[Câu nghe] ${q.prompt}` : String(q.prompt || ""),
      chosen: optIndex,
      correct: q.answer,
      chosenText: String(q.options?.[optIndex] ?? ""),
      correctText: String(q.options?.[q.answer] ?? ""),
      ok: isCorrect,
    });
    render();
  }

  function nextQuestion() {
    if (!quizRuntime) return;
    SoundFX.click();
    if (quizRuntime.currentIndex < quizRuntime.questions.length - 1) {
      quizRuntime.currentIndex += 1;
      quizRuntime.selectedOption = null;
      quizRuntime.answered = false;
      quizRuntime.showHint = false;
      render();
      const nextQ = quizRuntime.questions[quizRuntime.currentIndex];
      if (nextQ.listenOnly && nextQ.speakText) {
        setTimeout(() => SoundFX.speak(nextQ.speakText, "en-US", 0.88), 260);
      }
    } else {
      finishQuiz();
    }
  }

  function finishQuiz() {
    stopQuizTimer();
    const rt = quizRuntime;
    const total = rt.questions.length;
    const score = rt.correctCount;
    const percent = Math.round((score / total) * 100);
    const starsEarned = getStarsForPercent(percent);
    const durationSec = Math.max(1, Math.floor((Date.now() - rt.startedAt) / 1000));

    const student = getActiveStudent();
    const prevBadges = new Set(student.badges || []);

    // Award stars (+2 bonus for mistake fixing or perfect score)
    const gainedStarPoints = score * 2 + (percent === 100 ? 4 : 0);
    student.stars = (student.stars || 0) + gainedStarPoints;
    student.streak = Math.max(1, student.streak || 1);

    // Maintain mistake queue
    const currentMistakes = new Set(getStudentMistakeIds(student));
    if (rt.mode === "mistakes") {
      rt.fixedIds.forEach((id) => currentMistakes.delete(id));
    } else {
      rt.wrongIds.forEach((id) => {
        if (getQuestionById(id)) currentMistakes.add(id);
      });
      // Remove questions answered correctly in this lesson
      rt.questions.forEach((q) => {
        if (!rt.wrongIds.includes(q.id)) currentMistakes.delete(q.id);
      });
    }
    student.mistakes = Array.from(currentMistakes);

    // Record submission for lesson & random quizzes
    let createdSub = null;
    if (rt.mode === "lesson" || rt.mode === "random") {
      createdSub = {
        id: `sub-${Date.now()}`,
        studentId: student.id,
        lessonId: rt.lessonId,
        grade: rt.grade,
        subject: rt.subject,
        score,
        total,
        percent,
        durationSec,
        wrongIds: rt.wrongIds,
        details: rt.details,
        submittedAt: new Date().toISOString(),
      };
      state.submissions.push(createdSub);
    }

    // Unlock badges
    const stuSubs = getStudentSubmissions(student.id);
    const bSet = new Set(student.badges || []);
    if (stuSubs.length >= 1) bSet.add("first_quiz");
    if (percent === 100) bSet.add("perfect_score");
    if (stuSubs.filter((s) => s.subject === "math").length >= 2) bSet.add("math_fan");
    if (stuSubs.filter((s) => s.subject === "english").length >= 2) bSet.add("english_star");
    if (student.stars >= 30) bSet.add("star_collector");
    if (rt.mode === "mistakes" && rt.fixedIds.length > 0) bSet.add("mistake_fixer");
    student.badges = Array.from(bSet);

    const newBadges = Array.from(bSet).filter((id) => !prevBadges.has(id));

    lastResult = {
      mode: rt.mode,
      lessonId: rt.lessonId,
      lessonTitle: rt.lessonTitle,
      grade: rt.grade,
      subject: rt.subject,
      score,
      total,
      percent,
      starsEarned,
      gainedStarPoints,
      durationSec,
      wrongQuestions: rt.questions.filter((q) => rt.wrongIds.includes(q.id)),
      newBadges,
    };

    quizRuntime = null;
    state.view = "result";
    saveState();
    fbSafeRun(() => FirebaseSync.putStudent(student));
    if (createdSub) fbSafeRun(() => FirebaseSync.putSubmission(createdSub));
    render();

    if (percent >= 70) {
      SoundFX.fanfare();
      launchConfetti();
    } else {
      SoundFX.correct();
    }
  }

  // ---- Student Login Screen ----
  function renderStudentLogin() {
    const selectedLoginGrade = Number(state.loginGrade) || 1;
    const gObj = GRADES.find((g) => g.id === selectedLoginGrade) || GRADES[0];

    return `
      <section class="login-shell">
        <div class="login-hero">
          <div class="mascot-bubble">${mascotSVG("happy", 76)}</div>
          <h1>Chào mừng đến Vui Học!</h1>
          <p>Nhập tên của em và chọn lớp để bắt đầu làm bài tập nhé 🌟</p>
        </div>

        <form id="form-student-login">
          <div style="margin-bottom:22px;">
            <label class="login-field-label" for="login-name-input">1. Họ và tên của em</label>
            <input
              type="text"
              class="login-name-input"
              id="login-name-input"
              placeholder="Ví dụ: Nguyễn Minh An"
              value="${esc(state.loginName)}"
              autocomplete="name"
              required
            />
          </div>

          <div>
            <span class="login-field-label">2. Chọn lớp của em</span>
            <div class="login-grade-grid">
              ${GRADES.map(
                (g) => `
                <button
                  type="button"
                  class="grade-btn ${selectedLoginGrade === g.id ? "active" : ""}"
                  data-login-grade="${g.id}"
                >
                  <span class="grade-num">${g.id}</span>
                  <strong>${g.name}</strong>
                  <small>${g.classCode}</small>
                </button>
              `
              ).join("")}
            </div>
          </div>

          <div class="login-submit-row">
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">
              🚀 Vào học ${gObj.name} (${gObj.classCode}) ngay!
            </button>
            ${
              FORCED_APP_MODE === "student"
                ? ""
                : `<p class="login-teacher-hint">
                    Giáo viên? Nhấn nút <strong>👩‍🏫 Giáo viên</strong> ở góc trên bên phải để quản lý lớp học.
                  </p>`
            }
          </div>
        </form>
      </section>
    `;
  }

  function bindStudentLoginEvents() {
    const nameInput = document.getElementById("login-name-input");
    if (nameInput) {
      nameInput.addEventListener("input", (e) => {
        state.loginName = e.target.value;
      });
    }

    document.querySelectorAll("[data-login-grade]").forEach((btn) => {
      btn.addEventListener("click", () => {
        SoundFX.click();
        state.loginGrade = Number(btn.dataset.loginGrade);
        render();
      });
    });

    const form = document.getElementById("form-student-login");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const rawName = (document.getElementById("login-name-input")?.value || "").trim();
        const grade = Number(state.loginGrade) || 1;
        if (!rawName) {
          showToast("Em hãy nhập tên của mình trước nhé!", "warn");
          return;
        }
        const gObj = GRADES.find((g) => g.id === grade) || GRADES[0];
        let existing = state.students.find(
          (s) => s.grade === grade && s.name.trim().toLowerCase() === rawName.toLowerCase()
        );
        if (!existing) {
          existing = {
            id: `stu-${Date.now()}`,
            name: rawName,
            grade,
            classCode: gObj.classCode,
            avatar: AVATAR_POOL[Math.floor(Math.random() * AVATAR_POOL.length)],
            stars: 0,
            streak: 1,
            badges: [],
            mistakes: [],
          };
          state.students.push(existing);
          fbSafeRun(() => FirebaseSync.putStudent(existing));
        }
        state.activeStudentId = existing.id;
        state.selectedGrade = existing.grade;
        state.isStudentLoggedIn = true;
        state.role = "student";
        state.view = "home";
        state.loginName = "";
        SoundFX.correct();
        saveState();
        render();
        showToast(`Chào mừng ${existing.name} vào ${gObj.name} (${gObj.classCode})!`, "success");
      });
    }
  }

  // ---- Student View Rendering ----
  function renderStudentHome() {
    const student = getActiveStudent();
    // Always lock student dashboard strictly to the logged-in student's own grade/class
    state.selectedGrade = student.grade;
    const currentGrade = GRADES.find((g) => g.id === student.grade) || GRADES[0];
    const allSubjects = getAllSubjects();
    if (!allSubjects.some((s) => s.id === state.selectedSubject)) state.selectedSubject = "math";
    const currentSubject = getSubjectMeta(state.selectedSubject);
    const lessons = getAllLessons().filter((l) => l.grade === student.grade && l.subject === state.selectedSubject);
    const totalPages = Math.max(1, Math.ceil(lessons.length / 12));
    const currentPage = state.lessonPage === "all" ? "all" : Math.min(totalPages, Math.max(1, Number(state.lessonPage) || 1));
    const visibleLessons =
      currentPage === "all"
        ? lessons.map((lesson, idx) => ({ lesson, idx }))
        : lessons
            .slice((currentPage - 1) * 12, currentPage * 12)
            .map((lesson, i) => ({ lesson, idx: (currentPage - 1) * 12 + i }));
    const studentAssignments = state.assignments.filter((a) => Number(a.grade) === Number(student.grade));
    const mistakeIds = getStudentMistakeIds(student).filter((id) => {
      const found = getQuestionById(id);
      return found && found.lesson.grade === student.grade;
    });
    const teacherNote = state.teacherNotes[student.id];

    return `
      <section class="student-hero">
        <div class="hero-left">
          <div class="mascot-bubble">${mascotSVG("happy", 64)}</div>
          <div class="hero-greeting">
            <h1>Xin chào, ${esc(student.name.split(" ").slice(-2).join(" "))}!</h1>
            <p>Em đang học tại <strong>${currentGrade.name} (${currentGrade.classCode})</strong> — chỉ hiển thị bài tập của lớp mình.</p>
            <div class="hero-profile-bar">
              <span class="chip chip-blue" style="padding:7px 14px;font-size:0.86rem;">
                ${esc(student.avatar)} ${esc(student.name)} · ${currentGrade.classCode}
              </span>
              <button type="button" class="btn btn-soft btn-sm" id="btn-student-logout">
                ↩ Đổi tên / Đăng xuất
              </button>
            </div>
          </div>
        </div>
        <div class="hero-stats">
          <div class="stat-pill">
            <span class="stat-emoji">⭐</span>
            <strong>${student.stars || 0}</strong>
            <span>Sao tích lũy</span>
          </div>
          <div class="stat-pill">
            <span class="stat-emoji">🔥</span>
            <strong>${student.streak || 0}</strong>
            <span>Ngày học liền</span>
          </div>
          <div class="stat-pill clickable" id="btn-open-badges" title="Xem bộ sưu tập huy hiệu">
            <span class="stat-emoji">🏅</span>
            <strong>${(student.badges || []).length}/${BADGES.length}</strong>
            <span>Huy hiệu</span>
          </div>
        </div>
      </section>

      ${
        teacherNote
          ? `
        <div class="teacher-note-banner">
          <div class="note-text">
            <span style="font-size:1.3rem;">💌</span>
            <div><strong>Lời nhắn từ Giáo viên:</strong> ${esc(teacherNote)}</div>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btn-dismiss-note">Đã đọc</button>
        </div>
      `
          : ""
      }

      ${
        studentAssignments.length
          ? `
        <div class="section-head">
          <h2>📌 Bài tập cô giao cho lớp ${esc(currentGrade.classCode)}</h2>
          <span class="chip chip-blue">${studentAssignments.length} bài được giao</span>
        </div>
        <div class="assignment-strip">
          ${studentAssignments
            .map((a) => {
              const lesson = getLessonById(a.lessonId);
              const best = getBestSubmission(student.id, a.lessonId);
              return `
                <article class="assign-mini-card ${best ? "done" : ""}">
                  <div class="assign-mini-top">
                    <h4>${esc(a.title)}</h4>
                    <span class="chip ${best ? "chip-mint" : "chip-orange"}">
                      ${best ? `✅ ${best.percent}%` : "⏳ Chưa làm"}
                    </span>
                  </div>
                  <div class="assign-mini-meta">
                    <span>${lesson ? `${lesson.icon} ${esc(getSubjectMeta(lesson.subject).name)}` : ""}</span>
                    <span>📅 Hạn: ${formatDateShort(a.dueDate)}</span>
                  </div>
                  <div>
                    <button type="button" class="btn ${best ? "btn-soft" : "btn-sun"} btn-sm" data-start-lesson="${a.lessonId}">
                      ${best ? "Làm lại để điểm cao hơn" : "Bắt đầu làm ngay →"}
                    </button>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      `
          : `
        <div class="section-head">
          <h2>📌 Bài tập cô giao cho lớp ${esc(currentGrade.classCode)}</h2>
          <span class="chip chip-slate">Chưa có bài cô giao</span>
        </div>
      `
      }

      <div class="section-head">
        <h2>📚 1. Chọn bộ môn (${currentGrade.name})</h2>
        <span class="chip chip-purple">${currentGrade.emoji} Trình độ ${currentGrade.name} (${currentGrade.classCode})</span>
      </div>
      <div class="subject-grid">
        ${getAllSubjects().map((sub) => {
          const subLessons = getAllLessons().filter((l) => l.grade === student.grade && l.subject === sub.id);
          const doneCount = subLessons.filter((l) => getBestSubmission(student.id, l.id)).length;
          const themeMap = {
            math: ["math", "chip-sun"],
            english: ["english", "chip-blue"],
            vietnamese: ["vietnamese", "chip-coral"],
            science: ["science", "chip-mint"],
            informatics: ["informatics", "chip-purple"],
          };
          const [themeCls, chipCls] = themeMap[sub.id] || ["custom-theme", "chip-purple"];
          return `
            <button type="button" class="subject-card ${themeCls} ${state.selectedSubject === sub.id ? "active" : ""}" data-subject="${sub.id}">
              <div class="subject-icon">${esc(sub.emoji)}</div>
              <div class="subject-info">
                <h3>${esc(sub.name)}</h3>
                <p>${esc(sub.desc || `Các bài tập môn ${sub.name}`)}</p>
                <span class="chip ${chipCls}">
                  Hoàn thành ${doneCount}/${subLessons.length} bài
                </span>
              </div>
            </button>
          `;
        }).join("")}
      </div>

      <div class="section-head">
        <h2>🗺️ 2. Hành trình bài học — ${currentSubject.name} ${currentGrade.name}</h2>
        <span class="chip chip-blue">Tổng cộng ${lessons.length} bài học</span>
      </div>
      <div class="lesson-pager" role="navigation" aria-label="Chọn nhóm bài học">
        ${Array.from({ length: totalPages }, (_, p) => {
          const start = p * 12 + 1;
          const end = Math.min(lessons.length, (p + 1) * 12);
          return `<button type="button" class="filter-pill ${currentPage === p + 1 ? "active" : ""}" data-lesson-page="${p + 1}">Bài ${start}–${end}</button>`;
        }).join("")}
        <button type="button" class="filter-pill ${currentPage === "all" ? "active" : ""}" data-lesson-page="all">
          Tất cả (${lessons.length})
        </button>
      </div>
      <div class="lesson-grid">
        ${visibleLessons
          .map(({ lesson, idx }) => {
            const best = getBestSubmission(student.id, lesson.id);
            const stars = best ? getStarsForPercent(best.percent) : 0;
            const qCount = getLessonQuestionCount(lesson);
            return `
              <article class="lesson-card ${lesson.subject}-theme">
                <div class="lesson-head">
                  <div class="lesson-badge-icon">${esc(lesson.icon)}</div>
                  <div class="lesson-title-wrap">
                    <span>Bài ${idx + 1} · ${qCount} câu trắc nghiệm</span>
                    <h3>${esc(lesson.title)}</h3>
                  </div>
                </div>
                <p class="lesson-desc">${esc(lesson.shortDesc)}</p>
                <div class="progress-track">
                  <div class="progress-fill ${best ? "" : "blue"}" style="width: ${best ? best.percent : 0}%"></div>
                </div>
                <div class="lesson-meta-row">
                  <div>
                    ${best ? renderStars(stars) : `<span class="chip chip-slate">Chưa làm</span>`}
                    ${best ? `<div style="font-size:0.75rem;color:#5a6d85;font-weight:700;">Cao nhất: ${best.score}/${best.total} (${best.percent}%)</div>` : ""}
                  </div>
                  <button type="button" class="btn ${best ? "btn-soft" : "btn-primary"} btn-sm" data-start-lesson="${lesson.id}">
                    ${best ? "Làm lại" : "Bắt đầu"}
                  </button>
                </div>
              </article>
            `;
          })
          .join("")}

        ${
          state.selectedSubject === "math"
            ? `
          <article class="lesson-card random-mode">
            <div class="lesson-head">
              <div class="lesson-badge-icon">🎲</div>
              <div class="lesson-title-wrap">
                <span>Chế độ vô tận · 60 câu mới</span>
                <h3>Luyện tập nhanh (Ngẫu nhiên)</h3>
              </div>
            </div>
            <p class="lesson-desc">Mỗi lần bấm sẽ tự tạo bộ phép tính ${currentGrade.name} mới để em luyện phản xạ, không sợ học vẹt!</p>
            <div class="lesson-meta-row">
              <span class="chip chip-purple">✨ +2 sao / câu đúng</span>
              <button type="button" class="btn btn-purple btn-sm" id="btn-start-random-math">Thử ngay</button>
            </div>
          </article>
        `
            : ""
        }
      </div>

        ${
          mistakeIds.length
            ? `
        <div class="mistake-banner">
          <div class="mistake-banner-left">
            <span class="icon-big">🛠️</span>
            <div>
              <strong>Góc sửa lỗi sai: Em còn ${mistakeIds.length} câu cần chinh phục lại!</strong>
              <small>Ôn lại ngay để nhớ bài lâu hơn và nhận huy hiệu Vượt khó nhé.</small>
            </div>
          </div>
          <button type="button" class="btn btn-sun btn-sm" id="btn-start-mistakes">Ôn lại câu sai →</button>
        </div>
      `
            : ""
        }
    `;
  }

  function renderQuizPlayer() {
    const rt = quizRuntime;
    if (!rt) return "";
    const q = rt.questions[rt.currentIndex];
    const total = rt.questions.length;
    const progressPct = Math.round(((rt.currentIndex + (rt.answered ? 1 : 0)) / total) * 100);
    const isCorrect = rt.answered && rt.selectedOption === q.answer;
    const letters = ["A", "B", "C", "D"];

    let visualHtml = "";
    if (q.clockHour !== undefined) {
      visualHtml = `<div class="quiz-visual">${clockSVG(q.clockHour, q.clockMin || 0)}</div>`;
    } else if (q.fraction) {
      visualHtml = `<div class="quiz-visual">${fractionPieSVG(q.fraction.num, q.fraction.den)}</div>`;
    } else if (q.listenOnly && q.speakText) {
      visualHtml = `
        <div class="quiz-visual listen-box">
          <button type="button" class="btn btn-primary" id="btn-speak-question">🔊 Nghe phát âm</button>
          <small style="font-size:0.86rem;font-weight:700;color:#475569;">Bấm nút để nghe lại chậm rãi nhé!</small>
        </div>
      `;
    } else if (q.visual) {
      visualHtml = `<div class="quiz-visual">${esc(q.visual)}</div>`;
    }

    return `
      <div class="quiz-wrapper">
        <div class="quiz-topbar">
          <button type="button" class="btn btn-soft btn-sm" id="btn-exit-quiz">← Quay lại</button>
          <div class="quiz-progress-box">
            <div class="quiz-progress-label">
              <span>${esc(rt.lessonTitle)}</span>
              <span>Câu ${rt.currentIndex + 1} / ${total}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill blue" style="width:${progressPct}%"></div>
            </div>
          </div>
          <span class="chip chip-blue">⏱️ <span id="quiz-timer-val">${formatDuration(rt.elapsedSec)}</span></span>
        </div>

        <section class="quiz-card">
          <div class="quiz-question-meta">
            <span class="chip ${rt.subject === "english" ? "chip-blue" : rt.subject === "mixed" ? "chip-purple" : rt.subject === "science" ? "chip-mint" : rt.subject === "vietnamese" ? "chip-coral" : rt.subject === "informatics" ? "chip-purple" : "chip-sun"}">
              ${rt.subject === "mixed" ? "🛠️ Sửa lỗi sai" : `${esc(getSubjectMeta(rt.subject).emoji)} ${esc(getSubjectMeta(rt.subject).name)}`} · Lớp ${rt.grade}
            </span>
            <div class="quiz-tools">
              ${
                q.speakText
                  ? `<button type="button" class="btn btn-soft btn-sm" id="btn-speak-word">🔊 Nghe đọc</button>`
                  : `<button type="button" class="btn btn-soft btn-sm" id="btn-speak-vi">🎙️ Đọc đề</button>`
              }
              ${
                q.hint
                  ? `<button type="button" class="btn btn-soft btn-sm" id="btn-toggle-hint">💡 Gợi ý</button>`
                  : ""
              }
            </div>
          </div>

          <h2 class="quiz-prompt">${esc(q.prompt)}</h2>
          ${visualHtml}

          ${
            rt.showHint && q.hint
              ? `<div class="quiz-hint-box"><span>💡</span><div><strong>Gợi ý nhỏ:</strong> ${esc(q.hint)}</div></div>`
              : ""
          }

          <div class="options-grid">
            ${q.options
              .map((opt, idx) => {
                let cls = "option-btn";
                if (rt.answered) {
                  if (idx === q.answer) cls += " correct";
                  else if (idx === rt.selectedOption) cls += " wrong";
                  else cls += " dimmed";
                }
                return `
                  <button type="button" class="${cls}" data-opt-index="${idx}" ${rt.answered ? "disabled" : ""}>
                    <span class="option-letter">${letters[idx]}</span>
                    <span>${esc(opt)}</span>
                  </button>
                `;
              })
              .join("")}
          </div>

          ${
            rt.answered
              ? `
            <div class="quiz-feedback ${isCorrect ? "good" : "bad"}">
              <div style="display:flex;align-items:center;gap:12px;flex:1;">
                ${mascotSVG(isCorrect ? "cheer" : "encourage", 52)}
                <div class="feedback-content">
                  <strong>${isCorrect ? "Xuất sắc! Đúng rồi 🎉" : "Gần đúng rồi! Cố lên nhé 💪"}</strong>
                  <p>${esc(q.explain || `Đáp án đúng là: ${q.options[q.answer]}`)}</p>
                </div>
              </div>
              <button type="button" class="btn ${isCorrect ? "btn-success" : "btn-primary"}" id="btn-next-question">
                ${rt.currentIndex < total - 1 ? "Câu tiếp theo →" : "Xem kết quả 🏆"}
              </button>
            </div>
          `
              : ""
          }
        </section>

        <p style="text-align:center;color:#64748b;font-size:0.8rem;margin-top:12px;">
          Mẹo: Em có thể nhấn phím <strong>1–4</strong> để chọn đáp án và phím <strong>Enter</strong> để sang câu tiếp.
        </p>
      </div>
    `;
  }

  function renderResultScreen() {
    const r = lastResult;
    if (!r) return renderStudentHome();
    const title =
      r.percent === 100
        ? "Tuyệt đỉnh! Điểm tuyệt đối 🎉"
        : r.percent >= 80
        ? "Giỏi quá đi mất! 🌟"
        : r.percent >= 50
        ? "Làm tốt lắm, cố thêm chút nữa nhé! 💪"
        : "Không sao đâu, mình cùng ôn lại nhé! 🌈";

    return `
      <section class="result-card">
        <div style="display:inline-block;">${mascotSVG(r.percent >= 70 ? "cheer" : "encourage", 92)}</div>
        <div class="result-stars">${renderStars(r.starsEarned)}</div>
        <h2>${title}</h2>
        <p class="result-sub">${esc(r.lessonTitle)} · Lớp ${r.grade}</p>

        <div class="result-stats">
          <div class="result-stat">
            <strong>${r.score}/${r.total}</strong>
            <span>Câu trả lời đúng</span>
          </div>
          <div class="result-stat">
            <strong>${r.percent}%</strong>
            <span>Độ chính xác</span>
          </div>
          <div class="result-stat">
            <strong>+${r.gainedStarPoints} ⭐</strong>
            <span>Sao thưởng (${formatDuration(r.durationSec)})</span>
          </div>
        </div>

        ${
          r.newBadges.length
            ? `
          <div class="new-badges-box">
            <div style="font-weight:900;margin-bottom:6px;">🏅 Em vừa mở khóa huy hiệu mới!</div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              ${r.newBadges
                .map((bid) => {
                  const b = BADGES.find((item) => item.id === bid);
                  return b ? `<span class="chip chip-sun">${b.icon} ${esc(b.name)}</span>` : "";
                })
                .join("")}
            </div>
          </div>
        `
            : ""
        }

        ${
          r.wrongQuestions.length
            ? `
          <div style="text-align:left;background:#fff8f6;border:2px solid #fecdca;border-radius:18px;padding:14px 16px;margin-bottom:22px;">
            <strong style="color:#b42318;font-size:0.92rem;">Xem nhanh ${r.wrongQuestions.length} câu chưa đúng:</strong>
            <ul style="margin:8px 0 0;padding-left:18px;font-size:0.88rem;color:#334155;">
              ${r.wrongQuestions
                .map(
                  (wq) =>
                    `<li style="margin-bottom:6px;"><strong>${esc(wq.prompt)}</strong> → Đáp án đúng: <span style="color:#067647;font-weight:800;">${esc(wq.options[wq.answer])}</span></li>`
                )
                .join("")}
            </ul>
          </div>
        `
            : ""
        }

        <div class="result-actions">
          <button type="button" class="btn btn-soft" id="btn-back-home">← Về trang chủ</button>
          ${
            r.mode === "lesson"
              ? `<button type="button" class="btn btn-primary" data-start-lesson="${r.lessonId}">Làm lại bài này</button>`
              : r.mode === "random"
              ? `<button type="button" class="btn btn-purple" id="btn-retry-random">Đề ngẫu nhiên mới</button>`
              : ""
          }
          ${
            r.wrongQuestions.length && r.mode !== "mistakes"
              ? `<button type="button" class="btn btn-sun" id="btn-go-mistakes">Ôn lại câu sai →</button>`
              : ""
          }
        </div>
      </section>
    `;
  }

  // ---- Teacher Dashboard Rendering ----
  function getFilteredStudentsForTeacher() {
    const fg = state.teacherFilterGrade;
    return fg === "all" ? state.students : state.students.filter((s) => s.grade === Number(fg));
  }

  function getTeacherStudentRow(student) {
    const asgId = state.teacherFilterAssignment;
    let subs = getStudentSubmissions(student.id);
    if (asgId !== "all") {
      const asg = state.assignments.find((a) => a.id === asgId);
      subs = asg ? subs.filter((s) => s.lessonId === asg.lessonId) : [];
    }
    const attempts = subs.length;
    const avgPct = attempts ? Math.round(subs.reduce((a, b) => a + b.percent, 0) / attempts) : 0;
    const bestPct = attempts ? Math.max(...subs.map((s) => s.percent)) : 0;
    const latest = attempts ? subs.reduce((a, b) => (a.submittedAt > b.submittedAt ? a : b)) : null;
    const status = attempts === 0 ? "todo" : bestPct < 70 ? "low" : "done";
    return { student, attempts, avgPct, bestPct, latest, status };
  }

  function renderTeacherDashboard() {
    const scopedStudents = getFilteredStudentsForTeacher();
    const rows = scopedStudents.map(getTeacherStudentRow);
    const doneRows = rows.filter((r) => r.attempts > 0);
    const todoRows = rows.filter((r) => r.attempts === 0);
    const avgClass = doneRows.length
      ? Math.round(doneRows.reduce((sum, r) => sum + r.bestPct, 0) / doneRows.length)
      : 0;

    // Filter assignments for dropdown
    const availAssignments =
      state.teacherFilterGrade === "all"
        ? state.assignments
        : state.assignments.filter((a) => a.grade === Number(state.teacherFilterGrade));

    let bodyHtml = "";
    if (state.teacherTab === "tracking") {
      bodyHtml = renderTeacherTrackingTab(rows, doneRows.length, todoRows.length);
    } else if (state.teacherTab === "analytics") {
      bodyHtml = renderTeacherAnalyticsTab();
    } else if (state.teacherTab === "assignments") {
      bodyHtml = renderTeacherAssignmentsTab();
    } else {
      bodyHtml = renderTeacherBankTab();
    }

    return `
      <section class="teacher-header">
        <div>
          <h1>👩‍🏫 Bảng quản lý Giáo viên</h1>
          <p>Theo dõi học sinh đã làm / chưa làm bài, phân tích lỗi sai và giao bài tập nhanh cho lớp 1–5.</p>
        </div>
        <div class="teacher-controls">
          <select class="select" id="teacher-filter-grade" aria-label="Lọc theo lớp">
            <option value="all" ${state.teacherFilterGrade === "all" ? "selected" : ""}>Tất cả các lớp (1–5)</option>
            ${GRADES.map(
              (g) => `<option value="${g.id}" ${String(state.teacherFilterGrade) === String(g.id) ? "selected" : ""}>Lớp ${g.classCode}</option>`
            ).join("")}
          </select>
          <select class="select" id="teacher-filter-assignment" aria-label="Lọc theo bài giao">
            <option value="all" ${state.teacherFilterAssignment === "all" ? "selected" : ""}>Tất cả bài học</option>
            ${availAssignments
              .map(
                (a) =>
                  `<option value="${a.id}" ${state.teacherFilterAssignment === a.id ? "selected" : ""}>${esc(a.title)} (${a.classCode})</option>`
              )
              .join("")}
          </select>
          <button type="button" class="btn btn-success btn-sm" id="btn-export-csv">📥 Xuất Excel (CSV)</button>
        </div>
      </section>

      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon" style="background:var(--blue-soft);">👥</div>
          <div>
            <strong>${rows.length}</strong>
            <span>Tổng học sinh</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon" style="background:var(--mint-soft);">✅</div>
          <div>
            <strong>${doneRows.length}</strong>
            <span>Đã làm bài</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon" style="background:var(--coral-soft);">⏳</div>
          <div>
            <strong>${todoRows.length}</strong>
            <span>Chưa làm bài</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon" style="background:var(--sun-soft);">⭐</div>
          <div>
            <strong>${avgClass}%</strong>
            <span>Điểm TB (cao nhất)</span>
          </div>
        </div>
      </section>

      <nav class="tabs-bar" aria-label="Mục quản lý giáo viên">
        <button type="button" class="tab-btn ${state.teacherTab === "tracking" ? "active" : ""}" data-teacher-tab="tracking">
          📋 Theo dõi làm bài
        </button>
        <button type="button" class="tab-btn ${state.teacherTab === "analytics" ? "active" : ""}" data-teacher-tab="analytics">
          📊 Phân tích câu hay sai
        </button>
        <button type="button" class="tab-btn ${state.teacherTab === "assignments" ? "active" : ""}" data-teacher-tab="assignments">
          📌 Giao bài tập (${state.assignments.length})
        </button>
        <button type="button" class="tab-btn ${state.teacherTab === "bank" ? "active" : ""}" data-teacher-tab="bank">
          🗂️ Ngân hàng câu hỏi &amp; Lớp
        </button>
      </nav>

      ${bodyHtml}
    `;
  }

  function renderTeacherTrackingTab(rows, doneCount, todoCount) {
    const query = state.teacherSearch.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (state.teacherFilterStatus !== "all" && r.status !== state.teacherFilterStatus) return false;
      if (query && !r.student.name.toLowerCase().includes(query) && !r.student.classCode.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });

    // Per-class completion bars
    const classBars = GRADES.map((g) => {
      const clsStudents = state.students.filter((s) => s.grade === g.id);
      const clsDone = clsStudents.filter((s) => getStudentSubmissions(s.id).length > 0).length;
      const pct = clsStudents.length ? Math.round((clsDone / clsStudents.length) * 100) : 0;
      return `
        <div class="class-bar-item">
          <span>${g.classCode}</span>
          <div class="progress-track"><div class="progress-fill ${pct >= 70 ? "" : pct >= 40 ? "sun" : "coral"}" style="width:${pct}%"></div></div>
          <span style="text-align:right;color:#5a6d85;">${clsDone}/${clsStudents.length}</span>
        </div>
      `;
    }).join("");

    return `
      <div class="overview-split">
        <div class="panel">
          <h3 style="margin-bottom:14px;">Tiến độ hoàn thành theo từng lớp</h3>
          <div class="mini-progress-list">${classBars}</div>
        </div>
        <div class="donut-wrap">
          ${donutSVG(doneCount, todoCount)}
          <div class="donut-legend">
            <span><i class="legend-dot" style="background:#12B76A;"></i>Đã làm (${doneCount})</span>
            <span><i class="legend-dot" style="background:#F04438;"></i>Chưa làm (${todoCount})</span>
          </div>
        </div>
      </div>

      <section class="panel">
        <div class="toolbar">
          <div class="filter-pills">
            <button type="button" class="filter-pill ${state.teacherFilterStatus === "all" ? "active" : ""}" data-status-filter="all">
              Tất cả (${rows.length})
            </button>
            <button type="button" class="filter-pill ${state.teacherFilterStatus === "done" ? "active" : ""}" data-status-filter="done">
              ✅ Đạt tốt (${rows.filter((r) => r.status === "done").length})
            </button>
            <button type="button" class="filter-pill ${state.teacherFilterStatus === "low" ? "active" : ""}" data-status-filter="low">
              ⚠️ Cần ôn thêm (${rows.filter((r) => r.status === "low").length})
            </button>
            <button type="button" class="filter-pill ${state.teacherFilterStatus === "todo" ? "active" : ""}" data-status-filter="todo">
              ⏳ Chưa làm (${todoCount})
            </button>
          </div>
          <input type="search" class="input" id="teacher-search" placeholder="🔍 Tìm tên học sinh..." value="${esc(state.teacherSearch)}" />
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Học sinh</th>
                <th>Lớp</th>
                <th>Trạng thái</th>
                <th>Số lần làm</th>
                <th>Điểm cao nhất</th>
                <th>Lần nộp gần nhất</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .map((r) => {
                        const badge =
                          r.status === "done"
                            ? `<span class="chip chip-mint">✅ Đã hoàn thành</span>`
                            : r.status === "low"
                            ? `<span class="chip chip-sun">⚠️ Cần ôn thêm</span>`
                            : `<span class="chip chip-coral">⏳ Chưa làm</span>`;
                        const hasNote = Boolean(state.teacherNotes[r.student.id]);
                        return `
                          <tr>
                            <td>
                              <div class="student-cell">
                                <span class="avatar-circle">${esc(r.student.avatar)}</span>
                                <div>
                                  <strong>${esc(r.student.name)}</strong>
                                  <div style="font-size:0.76rem;color:#64748b;">⭐ ${r.student.stars || 0} sao</div>
                                </div>
                              </div>
                            </td>
                            <td><span class="chip chip-slate">${r.student.classCode}</span></td>
                            <td>${badge}</td>
                            <td><strong>${r.attempts}</strong> lần</td>
                            <td>
                              ${
                                r.attempts
                                  ? `<strong style="color:${r.bestPct >= 70 ? "#067647" : "#b54708"};">${r.bestPct}%</strong>`
                                  : `<span style="color:#94a3b8;">—</span>`
                              }
                            </td>
                            <td>${r.latest ? formatDateTime(r.latest.submittedAt) : `<span style="color:#94a3b8;">Chưa nộp</span>`}</td>
                            <td>
                              <div style="display:flex;gap:6px;flex-wrap:nowrap;">
                                <button type="button" class="btn btn-soft btn-sm" data-view-student="${r.student.id}">Chi tiết</button>
                                <button type="button" class="btn btn-soft btn-sm" data-note-student="${r.student.id}" title="Gửi lời nhắc/khen ngợi">
                                  ${hasNote ? "💌 Đã nhắn" : "Nhắn nhắc"}
                                </button>
                                <button type="button" class="btn btn-danger btn-sm" data-del-student="${r.student.id}" title="Xóa tài khoản học sinh">
                                  Xóa
                                </button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
                  : `<tr><td colspan="7"><div class="empty-state"><span class="empty-emoji">🎒</span>${state.students.length ? "Không tìm thấy học sinh phù hợp bộ lọc." : "Chưa có học sinh nào — hãy thêm học sinh ở tab Ngân hàng câu hỏi &amp; Lớp hoặc chờ học sinh đăng nhập vào ứng dụng."}</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  function renderTeacherAnalyticsTab() {
    const fg = state.teacherFilterGrade;
    const subs = state.submissions.filter((s) => fg === "all" || s.grade === Number(fg));
    const statsMap = new Map();

    subs.forEach((sub) => {
      const sMeta = getSubjectMeta(sub.subject);
      if (Array.isArray(sub.details) && sub.details.length > 0) {
        sub.details.forEach((d) => {
          const found = getQuestionById(d.id);
          const qPrompt = d.prompt || found?.question?.prompt || d.id;
          const correctText = d.correctText || (found ? String(found.question.options[found.question.answer] ?? "") : "");
          const key = `${sub.grade}:${sub.subject}:${d.id}`;
          const cur = statsMap.get(key) || {
            grade: sub.grade,
            subject: sub.subject,
            subjectName: sMeta.name,
            prompt: qPrompt,
            correctText,
            attempts: 0,
            wrong: 0,
          };
          cur.attempts += 1;
          if (!d.ok) cur.wrong += 1;
          statsMap.set(key, cur);
        });
        return;
      }

      // Legacy submissions (before per-question details were saved)
      const lesson = getLessonById(sub.lessonId);
      if (!lesson) return;
      const lessonQs = resolveLessonQuestions(lesson);
      const wrongSet = new Set(sub.wrongIds || []);
      const isFullAttempt = Number(sub.total) === lessonQs.length;

      if (isFullAttempt) {
        lessonQs.forEach((q) => {
          const key = `${lesson.grade}:${lesson.subject}:${q.id}`;
          const cur = statsMap.get(key) || {
            grade: lesson.grade,
            subject: lesson.subject,
            subjectName: getSubjectMeta(lesson.subject).name,
            prompt: q.prompt,
            correctText: String(q.options?.[q.answer] ?? ""),
            attempts: 0,
            wrong: 0,
          };
          cur.attempts += 1;
          if (wrongSet.has(q.id)) cur.wrong += 1;
          statsMap.set(key, cur);
        });
      } else {
        wrongSet.forEach((qid) => {
          const found = getQuestionById(qid);
          const q = found?.question;
          const key = `${lesson.grade}:${lesson.subject}:${qid}`;
          const cur = statsMap.get(key) || {
            grade: lesson.grade,
            subject: lesson.subject,
            subjectName: getSubjectMeta(lesson.subject).name,
            prompt: q?.prompt || `Câu hỏi (${qid})`,
            correctText: q ? String(q.options?.[q.answer] ?? "") : "",
            attempts: 0,
            wrong: 0,
          };
          cur.attempts += 1;
          cur.wrong += 1;
          statsMap.set(key, cur);
        });
      }
    });

    const list = Array.from(statsMap.values())
      .filter((item) => item.wrong > 0)
      .sort((a, b) => b.wrong / b.attempts - a.wrong / a.attempts || b.wrong - a.wrong)
      .slice(0, 12);

    return `
      <section class="panel">
        <div style="margin-bottom:16px;">
          <h3>📊 Top câu hỏi học sinh hay sai nhất</h3>
          <p style="margin:4px 0 0;color:#5a6d85;font-size:0.9rem;">Giúp giáo viên nhanh chóng biết nội dung nào cả lớp đang yếu để ôn tập lại trên lớp.</p>
        </div>
        ${
          list.length
            ? list
                .map((item) => {
                  const wrongPct = Math.round((item.wrong / item.attempts) * 100);
                  const barClass = wrongPct >= 60 ? "coral" : wrongPct >= 35 ? "sun" : "";
                  return `
                    <div class="analytics-item">
                      <div class="analytics-item-head">
                        <div>
                          <span class="chip ${getSubjectChipClass(item.subject)}">
                            Lớp ${item.grade} · ${esc(item.subjectName)}
                          </span>
                          <h4 style="margin:6px 0 2px;">${esc(item.prompt)}</h4>
                          <small style="color:#5a6d85;">Đáp án đúng: <strong style="color:#067647;">${esc(item.correctText)}</strong></small>
                        </div>
                        <span class="chip ${wrongPct >= 50 ? "chip-coral" : "chip-orange"}">Sai ${item.wrong}/${item.attempts} lượt (${wrongPct}%)</span>
                      </div>
                      <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:700;color:#64748b;margin-bottom:4px;">
                        <span>Tỉ lệ trả lời sai</span>
                        <span>${wrongPct}% (đúng ${100 - wrongPct}%)</span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill ${barClass}" style="width:${wrongPct}%"></div>
                      </div>
                    </div>
                  `;
                })
                .join("")
            : `<div class="empty-state"><span class="empty-emoji">🎉</span>Chưa có dữ liệu câu sai nào trong phạm vi lọc này!</div>`
        }
      </section>
    `;
  }

  function renderTeacherAssignmentsTab() {
    const gradeLessons = getAllLessons().filter((l) => l.grade === Number(state.asgFormGrade || 1));
    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;">
        <section class="panel">
          <h3 style="margin-bottom:14px;">➕ Giao bài tập mới</h3>
          <form id="form-new-assignment" class="form-grid">
            <div class="form-field full">
              <label for="asg-title">Tiêu đề bài giao</label>
              <input class="input" id="asg-title" required placeholder="VD: Ôn tập phân số cuối tuần" />
            </div>
            <div class="form-field">
              <label for="asg-grade">Chọn lớp</label>
              <select class="select" id="asg-grade">
                ${GRADES.map((g) => `<option value="${g.id}" ${Number(state.asgFormGrade) === g.id ? "selected" : ""}>${g.classCode} (${g.name})</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label for="asg-due">Hạn nộp</label>
              <input class="input" type="date" id="asg-due" value="2026-12-31" required />
            </div>
            <div class="form-field full">
              <label for="asg-lesson">Chọn bài học giao (${gradeLessons.length} bài của Lớp ${state.asgFormGrade})</label>
              <select class="select" id="asg-lesson">
                ${gradeLessons
                  .map(
                    (l, i) =>
                      `<option value="${l.id}">${l.subject === "math" ? "Toán" : "Tiếng Anh"} · ${esc(l.title)} (${getLessonQuestionCount(l)} câu)</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="form-field full">
              <button type="submit" class="btn btn-primary">📌 Giao bài cho cả lớp</button>
            </div>
          </form>
        </section>

        <section class="panel">
          <h3 style="margin-bottom:14px;">📋 Bài đã giao (${state.assignments.length})</h3>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${
              state.assignments.length
                ? state.assignments
                    .map((a) => {
                      const clsStudents = state.students.filter((s) => s.grade === a.grade);
                      const doneCount = clsStudents.filter((s) => getBestSubmission(s.id, a.lessonId)).length;
                      const pct = clsStudents.length ? Math.round((doneCount / clsStudents.length) * 100) : 0;
                      const lesson = getLessonById(a.lessonId);
                      return `
                        <div class="card" style="padding:14px;">
                          <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                            <div>
                              <span class="chip chip-blue">Lớp ${a.classCode}</span>
                              <span class="chip chip-slate">Hạn: ${formatDateShort(a.dueDate)}</span>
                              <h4 style="margin:6px 0 3px;">${esc(a.title)}</h4>
                              <small style="color:#5a6d85;">${lesson ? `${lesson.icon} ${esc(lesson.title)}` : ""}</small>
                            </div>
                            <button type="button" class="btn btn-danger btn-sm" data-del-asg="${a.id}" title="Xóa bài giao">Xóa</button>
                          </div>
                          <div style="margin-top:10px;">
                            <div style="display:flex;justify-content:space-between;font-size:0.8rem;font-weight:700;margin-bottom:4px;">
                              <span>Tiến độ nộp bài</span>
                              <span>${doneCount}/${clsStudents.length} em (${pct}%)</span>
                            </div>
                            <div class="progress-track"><div class="progress-fill ${pct >= 70 ? "" : "sun"}" style="width:${pct}%"></div></div>
                          </div>
                        </div>
                      `;
                    })
                    .join("")
                : `<div class="empty-state"><span class="empty-emoji">📭</span>Chưa có bài giao nào.</div>`
            }
          </div>
        </section>
      </div>
    `;
  }

  function renderTeacherBankTab() {
    const allSubjects = getAllSubjects();
    if (!allSubjects.some((s) => s.id === state.bankFilterSubject)) state.bankFilterSubject = "math";
    const activeSubjectMeta = getSubjectMeta(state.bankFilterSubject);
    const allLessons = getAllLessons();
    const lessons = allLessons.filter(
      (l) => l.grade === Number(state.bankFilterGrade) && l.subject === state.bankFilterSubject
    );
    const activeLesson =
      lessons.find((l) => l.id === state.bankSelectedLessonId) || lessons[0] || null;
    if (activeLesson) state.bankSelectedLessonId = activeLesson.id;
    const activeQuestions = activeLesson ? resolveLessonQuestions(activeLesson) : [];
    const totalQuestions = getTotalQuestionCount();
    const isBuiltInSubj = state.bankFilterSubject === "math" || state.bankFilterSubject === "english";
    const emojiChoices = ["📖", "🔬", "💻", "🎨", "🎵", "🌍", "🏃", "🌱", "⭐"];

    return `
      <section class="generator-card" id="teacher-generator-section" style="margin-top:0;margin-bottom:16px;">
        <div class="generator-head">
          <div>
            <h2>🎲 Tạo bài tập ngẫu nhiên (Toán &amp; Tiếng Anh)</h2>
            <p>Tạo đề mới theo lớp, môn, số lượng câu hỏi — lưu thẳng vào <strong>Hành trình bài học</strong> hoặc <strong>giao ngay cho lớp</strong>. Hỗ trợ cả <strong>AI Gemini</strong>!</p>
          </div>
          <div class="role-switch" role="tablist" aria-label="Chế độ tạo đề">
            <button type="button" class="role-btn ${state.genMode === "offline" ? "active" : ""}" id="gen-mode-offline">
              ⚡ Tự động (Offline)
            </button>
            <button type="button" class="role-btn ${state.genMode === "ai" ? "active" : ""}" id="gen-mode-ai">
              🤖 Tạo bằng AI
            </button>
          </div>
        </div>

        <div class="gen-controls-grid">
          <div class="form-field">
            <label for="gen-grade">Chọn lớp</label>
            <select class="select" id="gen-grade">
              ${GRADES.map((g) => `<option value="${g.id}" ${Number(state.bankFilterGrade) === g.id ? "selected" : ""}>${g.name} (${g.classCode})</option>`).join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="gen-subject">Chọn môn học</label>
            <select class="select" id="gen-subject">
              ${allSubjects
                .map(
                  (s) =>
                    `<option value="${s.id}" ${state.bankFilterSubject === s.id ? "selected" : ""}>${esc(s.emoji)} ${esc(s.name)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="gen-count">Số lượng câu hỏi</label>
            <select class="select" id="gen-count">
              ${(state.genMode === "ai" ? [5, 10, 15, 20] : [10, 20, 30, 60])
                .map((n) => `<option value="${n}" ${Number(state.genCount) === n ? "selected" : ""}>${n} câu hỏi</option>`)
                .join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="gen-title">Tên bài tập (tùy chọn)</label>
            <input class="input" id="gen-title" placeholder="VD: Đề ôn tập tuần 17" />
          </div>
        </div>

        ${
          state.genMode === "ai"
            ? `
          <div class="ai-panel">
            <p class="ai-note">
              <strong>💡 Mẹo hay:</strong> Với môn <strong>Tiếng Anh</strong>, AI tự trộn thêm khoảng 1/3 câu <strong>🎧 nghe phát âm ẩn chữ</strong>! API Key chỉ lưu tạm trên máy này (khi triển khai rộng nên đặt key ở server).
            </p>
            <div class="form-grid">
              <div class="form-field">
                <label for="gen-ai-topic">Chủ đề muốn tạo</label>
                <input class="input" id="gen-ai-topic" placeholder="VD: Toán lời văn đi siêu thị / Động vật ở sở thú" value="${esc(state.genAiTopic)}" />
              </div>
              <div class="form-field">
                <label for="gen-ai-key">Gemini API Key (tùy chọn)</label>
                <input class="input" id="gen-ai-key" type="password" placeholder="AIza..." value="${esc(localStorage.getItem(AI_KEY_STORAGE) || "")}" />
              </div>
            </div>
          </div>
        `
            : ""
        }

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
          <button type="button" class="btn btn-purple" id="btn-gen-save-lesson" ${state.genAiBusy ? "disabled" : ""}>
            ${state.genAiBusy ? "⏳ Đang tạo đề..." : state.genMode === "ai" ? "✨ Tạo bằng AI & Lưu bài học" : "💾 Tạo & Lưu vào ngân hàng"}
          </button>
          <button type="button" class="btn btn-sun" id="btn-gen-save-assign" ${state.genAiBusy ? "disabled" : ""}>
            📌 Tạo &amp; Giao ngay cho lớp
          </button>
        </div>
      </section>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:16px;">
        <section class="panel">
          <h3 style="margin-bottom:12px;">➕ Thêm câu hỏi trắc nghiệm mới</h3>
          <form id="form-new-question" class="form-grid">
            <div class="form-field full">
              <label for="nq-lesson">Thuộc bài học (Lớp ${state.bankFilterGrade} · ${esc(activeSubjectMeta.name)})</label>
              <select class="select" id="nq-lesson">
                ${
                  lessons.length
                    ? lessons
                        .map(
                          (l, i) =>
                            `<option value="${l.id}" ${activeLesson && l.id === activeLesson.id ? "selected" : ""}>Bài ${i + 1}: ${esc(l.title)}</option>`
                        )
                        .join("")
                    : `<option value="__new__">✨ Tự tạo "Bài 1: ${esc(activeSubjectMeta.name)} Lớp ${state.bankFilterGrade}"</option>`
                }
              </select>
            </div>
            <div class="form-field full">
              <label for="nq-prompt">Nội dung câu hỏi</label>
              <input class="input" id="nq-prompt" required placeholder="VD: 12 + 8 bằng bao nhiêu?" />
            </div>
            <div class="form-field">
              <label for="nq-opt0">Đáp án A</label>
              <input class="input" id="nq-opt0" required placeholder="VD: 18" />
            </div>
            <div class="form-field">
              <label for="nq-opt1">Đáp án B</label>
              <input class="input" id="nq-opt1" required placeholder="VD: 20" />
            </div>
            <div class="form-field">
              <label for="nq-opt2">Đáp án C</label>
              <input class="input" id="nq-opt2" required placeholder="VD: 22" />
            </div>
            <div class="form-field">
              <label for="nq-opt3">Đáp án D</label>
              <input class="input" id="nq-opt3" required placeholder="VD: 19" />
            </div>
            <div class="form-field">
              <label for="nq-answer">Đáp án đúng</label>
              <select class="select" id="nq-answer">
                <option value="0">Đáp án A</option>
                <option value="1">Đáp án B</option>
                <option value="2">Đáp án C</option>
                <option value="3">Đáp án D</option>
              </select>
            </div>
            <div class="form-field">
              <label for="nq-visual">Hình / Biểu tượng (tùy chọn)</label>
              <input class="input" id="nq-visual" placeholder="VD: 🍎🍎🍎 hoặc 12 + 8" />
            </div>
            <div class="form-field full">
              <label for="nq-explain">Giải thích ngắn khi trả lời</label>
              <input class="input" id="nq-explain" placeholder="VD: 12 cộng 8 tròn 20." />
            </div>
            <div class="form-field full">
              <button type="submit" class="btn btn-primary">Lưu vào ngân hàng câu hỏi</button>
            </div>
          </form>
        </section>

        <div style="display:flex;flex-direction:column;gap:16px;">
          <section class="panel">
            <h3 style="margin-bottom:12px;">📚 Quản lý bộ môn</h3>
            <form id="form-new-subject" class="form-grid">
              <div class="form-field full">
                <label for="nsub-name">Tên bộ môn mới</label>
                <input class="input" id="nsub-name" required placeholder="VD: Tiếng Việt, Khoa học, Tin học..." />
              </div>
              <div class="form-field full">
                <label>Biểu tượng</label>
                <div class="subject-emoji-picks">
                  ${emojiChoices
                    .map(
                      (em) =>
                        `<button type="button" class="subject-emoji-btn ${state.newSubjectEmoji === em ? "active" : ""}" data-pick-subj-emoji="${em}">${em}</button>`
                    )
                    .join("")}
                </div>
              </div>
              <div class="form-field full">
                <label for="nsub-desc">Mô tả ngắn (tùy chọn)</label>
                <input class="input" id="nsub-desc" placeholder="VD: Luyện đọc hiểu, từ ngữ & chính tả" />
              </div>
              <div class="form-field full">
                <button type="submit" class="btn btn-purple">+ Thêm bộ môn mới</button>
              </div>
            </form>
            ${
              (state.customSubjects || []).length
                ? `
              <div style="margin-top:12px;display:flex;flex-direction:column;gap:8px;">
                ${state.customSubjects
                  .map(
                    (sub) => `
                  <div class="card" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <div><strong>${esc(sub.emoji)} ${esc(sub.name)}</strong></div>
                    <button type="button" class="btn btn-danger btn-sm" data-del-subject="${sub.id}">Xóa</button>
                  </div>
                `
                  )
                  .join("")}
              </div>
            `
                : `<p style="margin:10px 0 0;font-size:0.8rem;color:#64748b;">Có sẵn Toán học &amp; Tiếng Anh. Thêm môn mới để hiện ngay bên ứng dụng Học sinh!</p>`
            }
          </section>

          <section class="panel">
            <h3 style="margin-bottom:12px;">🧒 Thêm học sinh vào lớp</h3>
            <form id="form-new-student" class="form-grid">
              <div class="form-field full">
                <label for="ns-name">Họ và tên học sinh</label>
                <input class="input" id="ns-name" required placeholder="VD: Trần Minh Châu" />
              </div>
              <div class="form-field full">
                <label for="ns-grade">Chọn lớp</label>
                <select class="select" id="ns-grade">
                  ${GRADES.map((g) => `<option value="${g.id}">${g.classCode} (${g.name})</option>`).join("")}
                </select>
              </div>
              <div class="form-field full">
                <button type="submit" class="btn btn-success">+ Thêm vào danh sách lớp</button>
              </div>
            </form>
            <hr style="border:none;border-top:2px solid #edf2f8;margin:18px 0;" />
            <p style="font-size:0.86rem;color:#5a6d85;margin:0;">
              Hiện tại hệ thống có <strong>${state.students.length} học sinh</strong>,
              <strong>${allSubjects.length} bộ môn</strong> và
              <strong>${totalQuestions.toLocaleString("vi-VN")} câu hỏi</strong>
              trên <strong>${allLessons.length} bài học</strong>.
            </p>
          </section>
        </div>
      </div>

      <section class="panel" id="qbank-preview-panel">
        <div class="toolbar">
          <h3>📖 Xem ngân hàng câu hỏi (${lessons.length} bài)</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <select class="select" id="bank-filter-grade">
              ${GRADES.map((g) => `<option value="${g.id}" ${Number(state.bankFilterGrade) === g.id ? "selected" : ""}>${g.name}</option>`).join("")}
            </select>
            <select class="select" id="bank-filter-subject">
              ${allSubjects
                .map(
                  (s) =>
                    `<option value="${s.id}" ${state.bankFilterSubject === s.id ? "selected" : ""}>${esc(s.emoji)} ${esc(s.name)}</option>`
                )
                .join("")}
            </select>
            <select class="select" id="bank-filter-lesson" style="max-width:300px;">
              ${lessons
                .map(
                  (l, i) =>
                    `<option value="${l.id}" ${activeLesson && l.id === activeLesson.id ? "selected" : ""}>Bài ${i + 1}: ${esc(l.title)}</option>`
                )
                .join("")}
            </select>
          </div>
        </div>
        ${
          activeLesson
            ? `
          <div style="margin-bottom:18px;">
            <h4 style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
              <span>${activeLesson.icon}</span> ${esc(activeLesson.title)}
              <span class="chip chip-slate">${activeQuestions.length} câu</span>
            </h4>
            <div class="qbank-list">
              ${activeQuestions
                .map(
                  (q, idx) => `
                <div class="qbank-item">
                  <div>
                    <span style="font-size:0.76rem;color:#64748b;font-weight:700;">Câu ${idx + 1}</span>
                    <h4>${esc(q.prompt)}</h4>
                    <div class="qbank-opts">
                      ${q.options
                        .map(
                          (opt, oIdx) =>
                            `<span class="qbank-opt ${oIdx === q.answer ? "is-answer" : ""}">${["A", "B", "C", "D"][oIdx]}. ${esc(opt)}</span>`
                        )
                        .join("")}
                    </div>
                  </div>
                  ${
                    activeQuestions.length > 1
                      ? `<button type="button" class="btn btn-danger btn-sm" data-del-q="${activeLesson.id}::${q.id}">Xóa</button>`
                      : ""
                  }
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        `
            : `<div class="empty-state">Chưa có bài học nào.</div>`
        }
      </section>
    `;
  }

  // ---- Export CSV (UTF-8 BOM for Vietnamese in Excel) ----
  function exportTeacherCSV() {
    const rows = getFilteredStudentsForTeacher().map(getTeacherStudentRow);
    const header = ["Họ và tên", "Lớp", "Trạng thái", "Số lần làm", "Điểm cao nhất (%)", "Số sao", "Lần nộp gần nhất"];
    const csvLines = [
      header.join(","),
      ...rows.map((r) => {
        const statusText = r.status === "done" ? "Đã hoàn thành" : r.status === "low" ? "Cần ôn thêm" : "Chưa làm";
        const cols = [
          `"${r.student.name.replace(/"/g, '""')}"`,
          r.student.classCode,
          `"${statusText}"`,
          r.attempts,
          r.attempts ? r.bestPct : "",
          r.student.stars || 0,
          r.latest ? `"${formatDateTime(r.latest.submittedAt)}"` : '""',
        ];
        return cols.join(",");
      }),
    ];
    const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao-cao-hoc-tap-${state.teacherFilterGrade === "all" ? "tat-ca" : "lop-" + state.teacherFilterGrade}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Đã xuất file báo cáo CSV thành công!", "success");
  }

  // ---- Main Render & Event Wiring ----
  function updateHeaderUI() {
    const stuBtn = document.getElementById("role-student");
    const teaBtn = document.getElementById("role-teacher");
    if (stuBtn && teaBtn) {
      stuBtn.classList.toggle("active", state.role === "student");
      teaBtn.classList.toggle("active", state.role === "teacher");
      stuBtn.setAttribute("aria-selected", String(state.role === "student"));
      teaBtn.setAttribute("aria-selected", String(state.role === "teacher"));
    }
    const soundIcon = document.getElementById("sound-icon");
    if (soundIcon) soundIcon.textContent = state.soundEnabled ? "🔊" : "🔇";
    updateFirebaseBadge();
  }

  function render() {
    updateHeaderUI();
    if (state.role === "teacher") {
      appEl.innerHTML = renderTeacherDashboard();
      bindTeacherEvents();
    } else if (!state.isStudentLoggedIn) {
      appEl.innerHTML = renderStudentLogin();
      bindStudentLoginEvents();
    } else if (state.view === "quiz") {
      appEl.innerHTML = renderQuizPlayer();
      bindQuizEvents();
    } else if (state.view === "result") {
      appEl.innerHTML = renderResultScreen();
      bindResultEvents();
    } else {
      appEl.innerHTML = renderStudentHome();
      bindStudentHomeEvents();
    }
  }

  function bindStudentHomeEvents() {
    const logoutBtn = document.getElementById("btn-student-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        SoundFX.click();
        stopQuizTimer();
        quizRuntime = null;
        state.isStudentLoggedIn = false;
        state.view = "home";
        state.loginGrade = getActiveStudent()?.grade || 1;
        state.loginName = "";
        saveState();
        render();
      });
    }

    const badgesBtn = document.getElementById("btn-open-badges");
    if (badgesBtn) {
      badgesBtn.addEventListener("click", () => {
        const stu = getActiveStudent();
        const owned = new Set(stu.badges || []);
        openModal(
          `🏅 Bộ sưu tập huy hiệu của ${esc(stu.name)}`,
          `
          <div class="badges-grid">
            ${BADGES.map(
              (b) => `
              <div class="badge-tile ${owned.has(b.id) ? "" : "locked"}">
                <span class="b-icon">${b.icon}</span>
                <strong>${esc(b.name)}</strong>
                <small>${esc(b.desc)}</small>
              </div>
            `
            ).join("")}
          </div>
        `
        );
      });
    }

    const dismissBtn = document.getElementById("btn-dismiss-note");
    if (dismissBtn) {
      dismissBtn.addEventListener("click", () => {
        const stu = getActiveStudent();
        delete state.teacherNotes[stu.id];
        saveState();
        render();
      });
    }

    document.querySelectorAll("[data-grade]").forEach((btn) => {
      btn.addEventListener("click", () => {
        SoundFX.click();
        state.selectedGrade = Number(btn.dataset.grade);
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        SoundFX.click();
        state.selectedSubject = btn.dataset.subject;
        state.lessonPage = 1;
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-lesson-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        SoundFX.click();
        state.lessonPage = btn.dataset.lessonPage === "all" ? "all" : Number(btn.dataset.lessonPage);
        render();
      });
    });

    document.querySelectorAll("[data-start-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lesson = getLessonById(btn.dataset.startLesson);
        promptLessonStart(lesson);
      });
    });

    const randomBtn = document.getElementById("btn-start-random-math");
    if (randomBtn) {
      randomBtn.addEventListener("click", () => {
        startLessonQuiz(QuizBankExt.generateCustomRandomQuiz(state.selectedGrade, "math", 60), "random");
      });
    }

    const mistakeBtn = document.getElementById("btn-start-mistakes");
    if (mistakeBtn) {
      mistakeBtn.addEventListener("click", startMistakeReview);
    }
  }

  function bindQuizEvents() {
    document.getElementById("btn-exit-quiz").addEventListener("click", () => {
      stopQuizTimer();
      quizRuntime = null;
      state.view = "home";
      render();
    });

    const q = quizRuntime.questions[quizRuntime.currentIndex];
    ["btn-speak-question", "btn-speak-word"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn && q.speakText) {
        btn.addEventListener("click", () => {
          SoundFX.speak(q.speakText, "en-US", 0.9);
        });
      }
    });

    const speakViBtn = document.getElementById("btn-speak-vi");
    if (speakViBtn) {
      speakViBtn.addEventListener("click", () => {
        SoundFX.speak(q.prompt, "vi-VN", 0.95);
      });
    }

    const hintBtn = document.getElementById("btn-toggle-hint");
    if (hintBtn) {
      hintBtn.addEventListener("click", () => {
        SoundFX.click();
        quizRuntime.showHint = !quizRuntime.showHint;
        render();
      });
    }

    document.querySelectorAll("[data-opt-index]").forEach((btn) => {
      btn.addEventListener("click", () => selectAnswer(Number(btn.dataset.optIndex)));
    });

    const nextBtn = document.getElementById("btn-next-question");
    if (nextBtn) nextBtn.addEventListener("click", nextQuestion);
  }

  function bindResultEvents() {
    document.getElementById("btn-back-home").addEventListener("click", () => {
      state.view = "home";
      render();
    });
    document.querySelectorAll("[data-start-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => {
        promptLessonStart(getLessonById(btn.dataset.startLesson));
      });
    });
    const retryRandom = document.getElementById("btn-retry-random");
    if (retryRandom) {
      retryRandom.addEventListener("click", () => {
        const subj = lastResult.subject === "english" ? "english" : "math";
        startLessonQuiz(QuizBankExt.generateCustomRandomQuiz(lastResult.grade, subj, lastResult.total || 60), "random");
      });
    }
    const goMistakes = document.getElementById("btn-go-mistakes");
    if (goMistakes) {
      goMistakes.addEventListener("click", startMistakeReview);
    }
  }

  function bindTeacherEvents() {
    document.getElementById("teacher-filter-grade").addEventListener("change", (e) => {
      state.teacherFilterGrade = e.target.value;
      state.teacherFilterAssignment = "all";
      render();
    });
    document.getElementById("teacher-filter-assignment").addEventListener("change", (e) => {
      state.teacherFilterAssignment = e.target.value;
      render();
    });
    document.getElementById("btn-export-csv").addEventListener("click", exportTeacherCSV);

    document.querySelectorAll("[data-teacher-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        SoundFX.click();
        state.teacherTab = btn.dataset.teacherTab;
        render();
      });
    });

    document.querySelectorAll("[data-status-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.teacherFilterStatus = btn.dataset.statusFilter;
        render();
      });
    });

    const searchInput = document.getElementById("teacher-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.teacherSearch = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const el = document.getElementById("teacher-search");
        if (el) {
          el.focus();
          el.setSelectionRange(pos, pos);
        }
      });
    }

    document.querySelectorAll("[data-view-student]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stu = state.students.find((s) => s.id === btn.dataset.viewStudent);
        if (!stu) return;
        const subs = getStudentSubmissions(stu.id).sort((a, b) => (b.submittedAt > a.submittedAt ? 1 : -1));
        const uniqueLessons = new Set(subs.map((s) => s.lessonId)).size;
        const totalWrongAcross = subs.reduce((acc, s) => acc + Math.max(0, Number(s.total || 0) - Number(s.score || 0)), 0);

        const renderSubDetailBody = (sub, idx) => {
          if (Array.isArray(sub.details) && sub.details.length > 0) {
            const wrongCount = sub.details.filter((d) => !d.ok).length;
            const rightCount = sub.details.length - wrongCount;
            const rowsHtml = sub.details
              .map((d, qi) => {
                const found = getQuestionById(d.id);
                const explain = found?.question?.explain || "";
                const qPrompt = d.prompt || found?.question?.prompt || `Câu ${qi + 1}`;
                const chosenText = d.chosenText || (found && Number.isInteger(d.chosen) ? String(found.question.options?.[d.chosen] ?? "") : "");
                const correctText = d.correctText || (found ? String(found.question.options?.[found.question.answer] ?? "") : "");
                return `
                  <div class="sub-q-item ${d.ok ? "is-right" : "is-wrong"}" data-q-ok="${d.ok ? "1" : "0"}">
                    <div class="sub-q-head">
                      <span class="sub-q-num">Câu ${qi + 1}</span>
                      <span class="chip ${d.ok ? "chip-mint" : "chip-coral"}">${d.ok ? "✅ Đúng" : "❌ Sai"}</span>
                    </div>
                    <div class="sub-q-prompt">${esc(qPrompt)}</div>
                    <div class="sub-q-ans-row">
                      ${
                        d.ok
                          ? `<span class="sub-ans-pill is-right">Em chọn: <strong>${esc(chosenText || "—")}</strong></span>`
                          : `<span class="sub-ans-pill is-wrong">Em chọn: <strong>${esc(chosenText || "—")}</strong></span>
                             <span class="sub-ans-pill is-right">Đáp án đúng: <strong>${esc(correctText || "—")}</strong></span>`
                      }
                    </div>
                    ${!d.ok && explain ? `<div class="sub-q-explain">💡 ${esc(explain)}</div>` : ""}
                  </div>
                `;
              })
              .join("");

            return `
              <div class="sub-detail-filters" data-filter-group="${idx}">
                <button type="button" class="pill-btn active" data-sub-filter="all" data-sub-idx="${idx}">Tất cả (${sub.details.length})</button>
                <button type="button" class="pill-btn" data-sub-filter="wrong" data-sub-idx="${idx}">❌ Sai (${wrongCount})</button>
                <button type="button" class="pill-btn" data-sub-filter="right" data-sub-idx="${idx}">✅ Đúng (${rightCount})</button>
              </div>
              <div class="sub-q-list" data-sub-list="${idx}">${rowsHtml}</div>
            `;
          }

          // Legacy submission (saved before `details` was added)
          const wrongIds = Array.isArray(sub.wrongIds) ? sub.wrongIds : [];
          if (!wrongIds.length) {
            return `<div class="sub-legacy-note is-ok">🎉 Học sinh đã trả lời đúng toàn bộ ${sub.total} câu trong bài này!</div>`;
          }
          const wrongRows = wrongIds
            .map((wid, wi) => {
              const found = getQuestionById(wid);
              const q = found?.question;
              const prompt = q?.prompt ? (q.listenOnly ? `[Câu nghe] ${q.prompt}` : q.prompt) : `Mã câu hỏi: ${wid} (đã xóa hoặc thuộc đề ngẫu nhiên cũ)`;
              const correctText = q ? String(q.options?.[q.answer] ?? "") : "";
              const explain = q?.explain || "";
              return `
                <div class="sub-q-item is-wrong">
                  <div class="sub-q-head">
                    <span class="sub-q-num">Câu sai #${wi + 1}</span>
                    <span class="chip chip-coral">❌ Sai</span>
                  </div>
                  <div class="sub-q-prompt">${esc(prompt)}</div>
                  ${
                    correctText
                      ? `<div class="sub-q-ans-row"><span class="sub-ans-pill is-right">Đáp án đúng: <strong>${esc(correctText)}</strong></span></div>`
                      : ""
                  }
                  ${explain ? `<div class="sub-q-explain">💡 ${esc(explain)}</div>` : ""}
                </div>
              `;
            })
            .join("");

          return `
            <div class="sub-legacy-note">
              ℹ️ Bài này được nộp trước bản cập nhật nên chỉ lưu danh sách <strong>${wrongIds.length} câu làm sai</strong> (chưa lưu phương án em đã chọn). Các bài nộp mới sẽ hiển thị đầy đủ từng câu Đúng/Sai và đáp án em chọn.
            </div>
            <div class="sub-q-list">${wrongRows}</div>
          `;
        };

        openModal(
          `${stu.avatar} Hồ sơ học tập: ${esc(stu.name)} (${stu.classCode})`,
          `
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
            <span class="chip chip-sun">⭐ ${stu.stars || 0} sao</span>
            <span class="chip chip-blue">📘 ${uniqueLessons} bài đã làm (${subs.length} lượt)</span>
            <span class="chip ${totalWrongAcross > 0 ? "chip-coral" : "chip-mint"}">${totalWrongAcross > 0 ? `❌ ${totalWrongAcross} câu sai` : "🎉 Không sai câu nào"}</span>
            <span class="chip chip-purple">🏅 ${(stu.badges || []).length} huy hiệu</span>
          </div>
          ${
            subs.length
              ? `
            <p style="margin:0 0 10px;font-size:0.84rem;color:#64748b;">Bấm vào từng bài bên dưới để xem chi tiết câu đúng / câu sai:</p>
            <div class="sub-accordion-list">
              ${subs
                .map((s, idx) => {
                  const lesson = getLessonById(s.lessonId);
                  const sMeta = getSubjectMeta(s.subject);
                  const wrongN = Math.max(0, Number(s.total || 0) - Number(s.score || 0));
                  return `
                    <details class="sub-detail-card" ${idx === 0 ? "open" : ""}>
                      <summary class="sub-detail-summary">
                        <div class="sub-detail-meta">
                          <strong>${lesson ? esc(lesson.title) : `Luyện tập nhanh Lớp ${s.grade}`}</strong>
                          <div class="sub-detail-sub">
                            <span class="chip ${getSubjectChipClass(s.subject)}" style="padding:2px 8px;font-size:0.72rem;">${esc(sMeta.emoji)} ${esc(sMeta.name)}</span>
                            <span>${formatDateTime(s.submittedAt)}</span>
                            <span>· ${formatDuration(s.durationSec)}</span>
                          </div>
                        </div>
                        <div class="sub-detail-right">
                          <span class="chip ${s.percent >= 70 ? "chip-mint" : "chip-sun"}">${s.score}/${s.total} (${s.percent}%)</span>
                          ${wrongN > 0 ? `<span class="chip chip-coral">${wrongN} sai</span>` : `<span class="chip chip-mint">Đủ điểm</span>`}
                          <span class="sub-chevron" aria-hidden="true">▾</span>
                        </div>
                      </summary>
                      <div class="sub-detail-body">
                        ${renderSubDetailBody(s, idx)}
                      </div>
                    </details>
                  `;
                })
                .join("")}
            </div>
          `
              : `<div class="empty-state"><span class="empty-emoji">📭</span>Học sinh này chưa nộp bài nào.</div>`
          }
        `,
          { wide: true }
        );

        modalRoot.querySelectorAll("[data-sub-filter]").forEach((fBtn) => {
          fBtn.addEventListener("click", () => {
            const idx = fBtn.dataset.subIdx;
            const filter = fBtn.dataset.subFilter;
            const grp = modalRoot.querySelector(`[data-filter-group="${idx}"]`);
            const listEl = modalRoot.querySelector(`[data-sub-list="${idx}"]`);
            if (grp) {
              grp.querySelectorAll("[data-sub-filter]").forEach((b) => b.classList.toggle("active", b === fBtn));
            }
            if (listEl) {
              listEl.querySelectorAll(".sub-q-item").forEach((row) => {
                const ok = row.dataset.qOk === "1";
                const show = filter === "all" || (filter === "right" && ok) || (filter === "wrong" && !ok);
                row.style.display = show ? "" : "none";
              });
            }
          });
        });
      });
    });

    document.querySelectorAll("[data-note-student]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stu = state.students.find((s) => s.id === btn.dataset.noteStudent);
        if (!stu) return;
        openModal(
          `💌 Gửi lời nhắn cho ${esc(stu.name)}`,
          `
          <form id="modal-note-form" class="form-grid">
            <div class="form-field full">
              <label for="m-note-text">Lời nhắc hoặc khen ngợi (sẽ hiện trên trang của học sinh)</label>
              <textarea class="textarea" id="m-note-text" placeholder="VD: Cô khen con chăm chỉ! Nhớ hoàn thành bài tập tuần này nhé!">${esc(state.teacherNotes[stu.id] || "")}</textarea>
            </div>
            <div class="form-field full" style="display:flex;gap:8px;flex-direction:row;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Gửi lời nhắn</button>
            </div>
          </form>
        `
        );
        document.getElementById("modal-note-form").addEventListener("submit", (ev) => {
          ev.preventDefault();
          const val = document.getElementById("m-note-text").value.trim();
          if (val) {
            state.teacherNotes[stu.id] = val;
            fbSafeRun(() => FirebaseSync.putTeacherNote(stu.id, val));
            showToast(`Đã gửi lời nhắn cho ${stu.name}!`, "success");
          } else {
            delete state.teacherNotes[stu.id];
            fbSafeRun(() => FirebaseSync.putTeacherNote(stu.id, ""));
            showToast("Đã xóa lời nhắn.");
          }
          saveState();
          closeModal();
          render();
        });
      });
    });

    // Assignments tab
    const asgGradeSel = document.getElementById("asg-grade");
    if (asgGradeSel) {
      asgGradeSel.addEventListener("change", () => {
        state.asgFormGrade = Number(asgGradeSel.value);
        render();
      });
    }

    const asgForm = document.getElementById("form-new-assignment");
    if (asgForm) {
      asgForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = document.getElementById("asg-title").value.trim();
        const grade = Number(document.getElementById("asg-grade").value);
        const dueDate = document.getElementById("asg-due").value;
        const lessonId = document.getElementById("asg-lesson").value;
        const g = GRADES.find((item) => item.id === grade);
        if (!title) return;
        const newAsg = {
          id: `asg-${Date.now()}`,
          title,
          classCode: g.classCode,
          grade,
          lessonId,
          dueDate,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        state.assignments.unshift(newAsg);
        fbSafeRun(() => FirebaseSync.putAssignment(newAsg));
        saveState();
        render();
        showToast(`Đã giao bài "${title}" cho lớp ${g.classCode}!`, "success");
      });
    }

    document.querySelectorAll("[data-del-asg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delId = btn.dataset.delAsg;
        state.assignments = state.assignments.filter((a) => a.id !== delId);
        fbSafeRun(() => FirebaseSync.deleteAssignment(delId));
        saveState();
        render();
        showToast("Đã xóa bài giao.");
      });
    });

    // Bank tab
    const bankG = document.getElementById("bank-filter-grade");
    const bankS = document.getElementById("bank-filter-subject");
    const bankL = document.getElementById("bank-filter-lesson");
    if (bankG)
      bankG.addEventListener("change", (e) => {
        state.bankFilterGrade = Number(e.target.value);
        state.bankSelectedLessonId = null;
        render();
      });
    if (bankS)
      bankS.addEventListener("change", (e) => {
        state.bankFilterSubject = e.target.value;
        state.bankSelectedLessonId = null;
        render();
      });
    if (bankL)
      bankL.addEventListener("change", (e) => {
        state.bankSelectedLessonId = e.target.value;
        render();
      });

    document.querySelectorAll("[data-del-student]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stu = state.students.find((s) => s.id === btn.dataset.delStudent);
        if (!stu) return;
        openModal(
          "🗑️ Xóa tài khoản học sinh",
          `
          <p style="margin:0 0 18px;color:#334155;font-size:0.95rem;">
            Bạn có chắc chắn muốn xóa tài khoản <strong>${esc(stu.name)} (${stu.classCode})</strong>?<br />
            Toàn bộ lịch sử làm bài và lời nhắn của học sinh này cũng sẽ bị xóa.
          </p>
          <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button type="button" class="btn btn-soft" id="btn-cancel-del-stu">Hủy</button>
            <button type="button" class="btn btn-danger" id="btn-confirm-del-stu">Xóa vĩnh viễn</button>
          </div>
        `
        );
        document.getElementById("btn-cancel-del-stu").addEventListener("click", closeModal);
        document.getElementById("btn-confirm-del-stu").addEventListener("click", () => {
          const removedSubs = state.submissions.filter((s) => s.studentId === stu.id);
          state.students = state.students.filter((s) => s.id !== stu.id);
          state.submissions = state.submissions.filter((s) => s.studentId !== stu.id);
          delete state.teacherNotes[stu.id];
          if (state.activeStudentId === stu.id) {
            state.activeStudentId = "";
            if (state.role === "student") state.isStudentLoggedIn = false;
          }
          fbSafeRun(() => FirebaseSync.deleteStudent(stu.id));
          removedSubs.forEach((sub) => fbSafeRun(() => FirebaseSync.deleteSubmission(sub.id)));
          saveState();
          closeModal();
          render();
          showToast(`Đã xóa tài khoản ${stu.name}!`, "success");
        });
      });
    });

    document.querySelectorAll("[data-pick-subj-emoji]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.newSubjectEmoji = btn.dataset.pickSubjEmoji;
        render();
      });
    });

    const nsubForm = document.getElementById("form-new-subject");
    if (nsubForm) {
      nsubForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("nsub-name").value.trim();
        const desc = document.getElementById("nsub-desc").value.trim();
        if (!name) return;
        const id = slugifySubjectId(name);
        if (getAllSubjects().some((s) => s.id === id || s.name.toLowerCase() === name.toLowerCase())) {
          showToast("Bộ môn này đã tồn tại rồi!", "warn");
          return;
        }
        const newSub = {
          id,
          name,
          emoji: state.newSubjectEmoji || "📖",
          desc: desc || `Bài tập trắc nghiệm môn ${name}`,
        };
        if (!Array.isArray(state.customSubjects)) state.customSubjects = [];
        state.customSubjects.push(newSub);
        state.bankFilterSubject = newSub.id;
        state.bankSelectedLessonId = null;
        fbSafeRun(() => FirebaseSync.putCustomSubject(newSub));
        saveState();
        render();
        showToast(`Đã thêm bộ môn "${newSub.name}"! (Hiện ngay bên Học sinh)`, "success");
      });
    }

    document.querySelectorAll("[data-del-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.dataset.delSubject;
        const sub = getSubjectMeta(sid);
        const removedLessons = state.customLessons.filter((l) => l.subject === sid);
        const removedLessonIds = new Set(removedLessons.map((l) => l.id));
        const removedAsgs = state.assignments.filter((a) => removedLessonIds.has(a.lessonId));
        state.customSubjects = (state.customSubjects || []).filter((s) => s.id !== sid);
        state.customLessons = state.customLessons.filter((l) => l.subject !== sid);
        state.assignments = state.assignments.filter((a) => !removedLessonIds.has(a.lessonId));
        if (state.bankFilterSubject === sid) state.bankFilterSubject = "math";
        if (state.selectedSubject === sid) state.selectedSubject = "math";
        fbSafeRun(() => FirebaseSync.deleteCustomSubject(sid));
        removedLessons.forEach((l) => fbSafeRun(() => FirebaseSync.deleteCustomLesson(l.id)));
        removedAsgs.forEach((a) => fbSafeRun(() => FirebaseSync.deleteAssignment(a.id)));
        saveState();
        render();
        showToast(`Đã xóa bộ môn "${sub.name}"!`);
      });
    });

    const nqForm = document.getElementById("form-new-question");
    if (nqForm) {
      nqForm.addEventListener("submit", (e) => {
        e.preventDefault();
        let lessonId = document.getElementById("nq-lesson").value;
        const newQ = {
          id: `q-${Date.now()}`,
          prompt: document.getElementById("nq-prompt").value.trim(),
          visual: document.getElementById("nq-visual").value.trim() || undefined,
          options: [
            document.getElementById("nq-opt0").value.trim(),
            document.getElementById("nq-opt1").value.trim(),
            document.getElementById("nq-opt2").value.trim(),
            document.getElementById("nq-opt3").value.trim(),
          ],
          answer: Number(document.getElementById("nq-answer").value),
          explain: document.getElementById("nq-explain").value.trim() || "Hãy ghi nhớ kiến thức này nhé!",
        };

        let lesson;
        if (lessonId === "__new__") {
          const gId = Number(state.bankFilterGrade);
          const sMeta = getSubjectMeta(state.bankFilterSubject);
          lesson = {
            id: `g${gId}-${sMeta.id}-1-${Date.now()}`,
            grade: gId,
            subject: sMeta.id,
            title: `${sMeta.name} Lớp ${gId} — Bài 1`,
            shortDesc: `Bài tập trắc nghiệm môn ${sMeta.name} do Giáo viên biên soạn.`,
            icon: sMeta.emoji || "📘",
            isBuiltIn: false,
            questions: [newQ],
          };
          state.customLessons.push(lesson);
          fbSafeRun(() => FirebaseSync.putCustomLesson(lesson));
          lessonId = lesson.id;
        } else {
          lesson = getLessonById(lessonId);
          if (!lesson) return;
          if (!state.addedQuestions[lessonId]) state.addedQuestions[lessonId] = [];
          state.addedQuestions[lessonId].push(newQ);
          fbSafeRun(() => FirebaseSync.putAddedQuestions(lessonId, state.addedQuestions[lessonId]));
        }
        state.bankFilterGrade = lesson.grade;
        state.bankFilterSubject = lesson.subject;
        state.bankSelectedLessonId = lesson.id;
        saveState();
        render();
        showToast("Đã thêm câu hỏi mới vào ngân hàng!", "success");
      });
    }

    const genOffline = document.getElementById("gen-mode-offline");
    const genAi = document.getElementById("gen-mode-ai");
    if (genOffline) {
      genOffline.addEventListener("click", () => {
        state.genMode = "offline";
        if (![10, 20, 30, 60].includes(Number(state.genCount))) state.genCount = 10;
        render();
      });
    }
    if (genAi) {
      genAi.addEventListener("click", () => {
        state.genMode = "ai";
        if (![5, 10, 15, 20].includes(Number(state.genCount))) state.genCount = 10;
        render();
      });
    }

    const genGradeEl = document.getElementById("gen-grade");
    const genSubjEl = document.getElementById("gen-subject");
    const genCountEl = document.getElementById("gen-count");
    const genTopicEl = document.getElementById("gen-ai-topic");
    const genKeyEl = document.getElementById("gen-ai-key");
    if (genGradeEl) genGradeEl.addEventListener("change", (e) => { state.bankFilterGrade = Number(e.target.value); });
    if (genSubjEl) genSubjEl.addEventListener("change", (e) => { state.bankFilterSubject = e.target.value; });
    if (genCountEl) genCountEl.addEventListener("change", (e) => { state.genCount = Number(e.target.value); });
    if (genTopicEl) genTopicEl.addEventListener("input", (e) => { state.genAiTopic = e.target.value; });
    if (genKeyEl)
      genKeyEl.addEventListener("input", (e) => {
        localStorage.setItem(AI_KEY_STORAGE, e.target.value);
        if (hasDesktopBridge() && typeof window.pywebview.api.save_api_key === "function") {
          window.pywebview.api.save_api_key(e.target.value).catch(() => {});
        }
      });

    async function runTeacherGenerator(alsoAssign) {
      const grade = Number(document.getElementById("gen-grade").value);
      const subject = document.getElementById("gen-subject").value;
      const count = Number(document.getElementById("gen-count").value);
      const customTitle = (document.getElementById("gen-title")?.value || "").trim();
      const g = GRADES.find((item) => item.id === grade);

      let quiz;
      if (state.genMode === "offline") {
        if (subject !== "math" && subject !== "english") {
          showToast("Môn tự thêm chưa có bộ sinh Offline — hãy chuyển sang chế độ 🤖 Tạo bằng AI hoặc thêm câu hỏi thủ công nhé!", "warn");
          return;
        }
        quiz = QuizBankExt.generateCustomRandomQuiz(grade, subject, count);
      } else {
        const apiKey = (document.getElementById("gen-ai-key")?.value || "").trim();
        const topic = (document.getElementById("gen-ai-topic")?.value || "").trim();
        state.genAiTopic = topic;
        if (!apiKey) {
          showToast("Hãy nhập Gemini API Key hoặc chuyển sang chế độ Tự động (Offline) nhé!", "warn");
          return;
        }
        localStorage.setItem(AI_KEY_STORAGE, apiKey);
        state.genAiBusy = true;
        render();
        try {
          const sMeta = getSubjectMeta(subject);
          quiz = await QuizBankExt.generateWithGeminiAI({
            apiKey,
            grade,
            subject,
            subjectName: sMeta.name,
            topic,
            count,
          });
        } catch (err) {
          state.genAiBusy = false;
          render();
          showToast(err.message || "Không tạo được đề bằng AI.", "warn");
          return;
        }
        state.genAiBusy = false;
      }

      const newLesson = {
        id: `g${grade}-${subject}-gen-${Date.now()}`,
        grade,
        subject,
        title: customTitle || quiz.title,
        shortDesc: quiz.shortDesc,
        icon: state.genMode === "ai" ? "🤖" : getSubjectMeta(subject).emoji || "🎲",
        isBuiltIn: false,
        questions: quiz.questions,
      };
      state.customLessons.push(newLesson);
      fbSafeRun(() => FirebaseSync.putCustomLesson(newLesson));
      state.bankFilterGrade = grade;
      state.bankFilterSubject = subject;
      state.bankSelectedLessonId = newLesson.id;

      if (alsoAssign) {
        const due = new Date();
        due.setDate(due.getDate() + 5);
        const newAsg = {
          id: `asg-${Date.now()}`,
          title: newLesson.title,
          classCode: g.classCode,
          grade,
          lessonId: newLesson.id,
          dueDate: due.toISOString().slice(0, 10),
          createdAt: new Date().toISOString().slice(0, 10),
        };
        state.assignments.unshift(newAsg);
        fbSafeRun(() => FirebaseSync.putAssignment(newAsg));
      }

      saveState();
      render();
      const previewEl = document.getElementById("qbank-preview-panel");
      if (previewEl) previewEl.scrollIntoView({ behavior: "smooth", block: "start" });
      showToast(
        alsoAssign
          ? `Đã tạo "${newLesson.title}" (${newLesson.questions.length} câu) & giao cho lớp ${g.classCode}! (Xem ngay ở khung dưới và trang Học sinh → Lớp ${grade})`
          : `Đã lưu "${newLesson.title}" (${newLesson.questions.length} câu)! (Xem ngay ở khung "Xem ngân hàng câu hỏi" bên dưới & đầu trang Học sinh → Lớp ${grade})`,
        "success"
      );
    }

    const btnSaveLesson = document.getElementById("btn-gen-save-lesson");
    const btnSaveAssign = document.getElementById("btn-gen-save-assign");
    if (btnSaveLesson) btnSaveLesson.addEventListener("click", () => runTeacherGenerator(false));
    if (btnSaveAssign) btnSaveAssign.addEventListener("click", () => runTeacherGenerator(true));

    const nsForm = document.getElementById("form-new-student");
    if (nsForm) {
      nsForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("ns-name").value.trim();
        const grade = Number(document.getElementById("ns-grade").value);
        const g = GRADES.find((item) => item.id === grade);
        if (!name) return;
        const newStu = {
          id: `stu-${Date.now()}`,
          name,
          grade,
          classCode: g.classCode,
          avatar: AVATAR_POOL[Math.floor(Math.random() * AVATAR_POOL.length)],
          stars: 0,
          streak: 0,
          badges: [],
          mistakes: [],
        };
        state.students.push(newStu);
        fbSafeRun(() => FirebaseSync.putStudent(newStu));
        saveState();
        render();
        showToast(`Đã thêm ${name} vào lớp ${g.classCode}!`, "success");
      });
    }

    document.querySelectorAll("[data-del-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [lessonId, qId] = btn.dataset.delQ.split("::");
        const lesson = getLessonById(lessonId);
        if (!lesson || getLessonQuestionCount(lesson) <= 1) return;
        if (state.addedQuestions[lessonId]?.some((q) => q.id === qId)) {
          state.addedQuestions[lessonId] = state.addedQuestions[lessonId].filter((q) => q.id !== qId);
          fbSafeRun(() => FirebaseSync.putAddedQuestions(lessonId, state.addedQuestions[lessonId]));
        } else if (!lesson.isBuiltIn) {
          lesson.questions = lesson.questions.filter((q) => q.id !== qId);
          fbSafeRun(() => FirebaseSync.putCustomLesson(lesson));
        } else {
          if (!state.deletedQuestionIds.includes(qId)) state.deletedQuestionIds.push(qId);
          fbSafeRun(() => FirebaseSync.putDeletedQuestionIds(state.deletedQuestionIds));
        }
        saveState();
        render();
        showToast("Đã xóa câu hỏi.");
      });
    });
  }

  // ---- Global Controls ----
  const btnHome = document.getElementById("btn-home");
  if (btnHome) {
    btnHome.addEventListener("click", () => {
      stopQuizTimer();
      quizRuntime = null;
      if (FORCED_APP_MODE === "teacher") {
        state.role = "teacher";
      } else {
        state.role = "student";
        state.view = "home";
      }
      saveState();
      render();
    });
  }

  const roleStudentBtn = document.getElementById("role-student");
  if (roleStudentBtn) {
    roleStudentBtn.addEventListener("click", () => {
      SoundFX.click();
      stopQuizTimer();
      quizRuntime = null;
      state.role = "student";
      state.view = "home";
      saveState();
      render();
    });
  }

  const roleTeacherBtn = document.getElementById("role-teacher");
  if (roleTeacherBtn) {
    roleTeacherBtn.addEventListener("click", () => {
      SoundFX.click();
      stopQuizTimer();
      quizRuntime = null;
      state.role = "teacher";
      saveState();
      render();
    });
  }

  const fbBtn = document.getElementById("btn-firebase-config");
  if (fbBtn) {
    fbBtn.addEventListener("click", () => {
      SoundFX.click();
      openFirebaseModal();
    });
  }

  const syncBtn = document.getElementById("btn-sync-data");
  if (syncBtn) {
    syncBtn.addEventListener("click", () => {
      SoundFX.click();
      syncFromDesktop(true);
    });
  }

  const soundBtn = document.getElementById("btn-sound-toggle");
  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      SoundFX.setEnabled(state.soundEnabled);
      saveState();
      updateHeaderUI();
      showToast(state.soundEnabled ? "Đã bật âm thanh" : "Đã tắt âm thanh");
    });
  }

  const resetBtn = document.getElementById("btn-reset-demo");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      stopQuizTimer();
      quizRuntime = null;
      localStorage.removeItem(STORAGE_KEY);
      if (hasDesktopBridge() && typeof window.pywebview.api.reset_shared_data === "function") {
        window.pywebview.api.reset_shared_data().catch(() => {});
      }
      state = createDefaultState();
      SoundFX.setEnabled(state.soundEnabled);
      render();
      showToast("Đã khôi phục dữ liệu mẫu ban đầu!", "success");
    });
  }

  // ---- GitHub Auto-Update (Desktop Apps) ----
  let availableUpdateInfo = null;
  let updatePollHandle = null;

  function ensureUpdateBannerRoot() {
    let root = document.getElementById("update-banner-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "update-banner-root";
      const topbar = document.querySelector(".topbar");
      if (topbar && topbar.parentNode) {
        topbar.parentNode.insertBefore(root, topbar.nextSibling);
      } else {
        document.body.insertBefore(root, document.body.firstChild);
      }
    }
    return root;
  }

  function renderUpdateBanner() {
    const root = ensureUpdateBannerRoot();
    if (!availableUpdateInfo || !availableUpdateInfo.hasUpdate) {
      root.innerHTML = "";
      return;
    }
    const info = availableUpdateInfo;
    root.innerHTML = `
      <div class="update-banner">
        <div class="update-banner-inner">
          <div class="update-banner-text">
            <strong>🚀 Có phiên bản mới v${esc(info.latestVersion)}!</strong>
            <span>Đang dùng v${esc(info.currentVersion)}${info.notes ? ` · ${esc(info.notes.replace(/\s+/g, " ").slice(0, 90))}` : ""}</span>
          </div>
          <div class="update-banner-actions">
            <button type="button" class="btn btn-primary btn-sm" id="btn-do-update">Cập nhật ngay</button>
            <button type="button" class="update-banner-close" id="btn-hide-update" title="Ẩn tạm">✕</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById("btn-do-update")?.addEventListener("click", () => startAutoUpdate(info));
    document.getElementById("btn-hide-update")?.addEventListener("click", () => {
      root.innerHTML = "";
    });
  }

  function startAutoUpdate(info) {
    if (!hasDesktopBridge() || typeof window.pywebview.api.download_and_install_update !== "function") {
      if (info?.releaseUrl) window.open(info.releaseUrl, "_blank", "noopener");
      return;
    }
    openModal(
      `🚀 Cập nhật lên v${esc(info.latestVersion)}`,
      `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <p id="upd-msg" style="margin:0;color:#475569;font-size:0.94rem;">Đang chuẩn bị tải bản cài đặt từ GitHub...</p>
        <div class="progress-track" style="height:14px;">
          <div class="progress-fill" id="upd-bar" style="width:2%;"></div>
        </div>
        <div id="upd-fallback" style="display:none;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn btn-soft btn-sm" id="upd-manual-btn">Mở trang tải thủ công</button>
        </div>
      </div>
    `
    );
    document.getElementById("upd-manual-btn")?.addEventListener("click", () => {
      window.pywebview.api.open_external_url?.(info.releaseUrl);
    });

    window.pywebview.api
      .download_and_install_update(info.downloadUrl, info.assetName)
      .then((raw) => {
        const res = JSON.parse(raw || "{}");
        if (!res.ok) {
          const msg = document.getElementById("upd-msg");
          const fb = document.getElementById("upd-fallback");
          if (msg) msg.textContent = res.error || "Không bắt đầu được cập nhật.";
          if (fb) fb.style.display = "flex";
          return;
        }
        if (updatePollHandle) clearInterval(updatePollHandle);
        updatePollHandle = setInterval(async () => {
          try {
            const stRaw = await window.pywebview.api.get_update_status();
            const st = JSON.parse(stRaw || "{}");
            const msg = document.getElementById("upd-msg");
            const bar = document.getElementById("upd-bar");
            const fb = document.getElementById("upd-fallback");
            if (msg && st.message) msg.textContent = st.message;
            if (bar && typeof st.progress === "number") bar.style.width = `${st.progress}%`;
            if (st.state === "error") {
              clearInterval(updatePollHandle);
              updatePollHandle = null;
              if (fb) fb.style.display = "flex";
            }
          } catch (_) {
            clearInterval(updatePollHandle);
            updatePollHandle = null;
          }
        }, 400);
      })
      .catch(() => {
        const msg = document.getElementById("upd-msg");
        const fb = document.getElementById("upd-fallback");
        if (msg) msg.textContent = "Không kết nối được bộ cập nhật. Bạn có thể mở trang tải thủ công.";
        if (fb) fb.style.display = "flex";
      });
  }

  async function initDesktopUpdaterUI(manual = false) {
    if (!hasDesktopBridge() || typeof window.pywebview.api.check_for_update !== "function") {
      if (manual) showToast("Tính năng tự cập nhật chỉ áp dụng cho ứng dụng Desktop (.exe).");
      return;
    }
    try {
      const ver = (await window.pywebview.api.get_app_version?.()) || "";
      const footerEl = document.querySelector(".app-footer p");
      if (footerEl && !document.getElementById("btn-check-update")) {
        const span = document.createElement("span");
        span.innerHTML = ` · <span id="app-ver-label">v${esc(ver || "1.0.0")}</span> · <button type="button" class="link-btn" id="btn-check-update">Kiểm tra cập nhật</button>`;
        footerEl.appendChild(span);
        document.getElementById("btn-check-update")?.addEventListener("click", () => {
          SoundFX.click();
          initDesktopUpdaterUI(true);
        });
      }
      if (manual) showToast("Đang kiểm tra bản cập nhật trên GitHub...");
      const raw = await window.pywebview.api.check_for_update();
      const info = JSON.parse(raw || "{}");
      if (info.ok && info.hasUpdate) {
        availableUpdateInfo = info;
        renderUpdateBanner();
        if (manual) startAutoUpdate(info);
      } else if (manual) {
        if (info.ok) showToast(`Bạn đang dùng phiên bản mới nhất (v${info.currentVersion || ver})!`, "success");
        else showToast("Chưa kiểm tra được bản cập nhật (hãy kiểm tra mạng Internet).", "error");
      }
    } catch (_) {
      if (manual) showToast("Không thể kiểm tra cập nhật lúc này.", "error");
    }
  }

  // Sync shared file / Firebase automatically once ready
  window.addEventListener("pywebviewready", () => {
    syncFromDesktop(false);
    setTimeout(() => initDesktopUpdaterUI(false), 2500);
  });
  if (hasDesktopBridge()) {
    syncFromDesktop(false);
    setTimeout(() => initDesktopUpdaterUI(false), 2500);
  } else if (typeof FirebaseSync !== "undefined" && FirebaseSync.isConfigured()) {
    syncFromFirebase(false);
    FirebaseSync.startPolling(() => syncFromFirebase(false), 15000);
  }

  // Keyboard shortcuts during quiz
  document.addEventListener("keydown", (e) => {
    if (state.role !== "student" || state.view !== "quiz" || !quizRuntime) return;
    if (modalRoot.innerHTML) return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (!quizRuntime.answered) {
      const idxMap = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 };
      const key = e.key.toLowerCase();
      if (key in idxMap) {
        e.preventDefault();
        selectAnswer(idxMap[key]);
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      nextQuestion();
    }
  });

  // Initial render
  render();
})();
