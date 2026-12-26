/* ============================================================================
   SkillPulse Assess — Spring Boot 3 REST API Client & DTO Normalizers
   Connects the frontend directly to http://localhost:8080/api/* with Bearer JWT.
   ============================================================================ */

window.AppAPI = (function () {
  const URL_KEY = 'skillpulse_api_base_url';
  const TOKEN_KEY = 'skillpulse_jwt_token';
  const USER_KEY = 'skillpulse_auth_user';
  const MODE_KEY = 'skillpulse_data_mode'; // 'api' | 'demo'

  const AVATAR_COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#ea580c', '#db2777', '#0284c7', '#059669', '#4f46e5', '#b45309', '#dc2626'];

  function getBaseUrl() {
    const saved = localStorage.getItem(URL_KEY);
    if (saved) return saved.replace(/\/+$/, '');
    // When served by Spring Boot (localhost:8080 OR any deployed HTTPS/HTTP domain), use same origin
    const devPorts = ['5500', '3000', '5173', '5174', '8081'];
    if (window.location.protocol.startsWith('http') && !devPorts.includes(window.location.port)) {
      return window.location.origin;
    }
    return 'http://localhost:8080';
  }

  function setBaseUrl(url) {
    localStorage.setItem(URL_KEY, String(url || 'http://localhost:8080').trim().replace(/\/+$/, ''));
  }

  function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function getUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
  }
  function getMode() { return localStorage.getItem(MODE_KEY) || ''; }
  function setMode(mode) { localStorage.setItem(MODE_KEY, mode); }

  function saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setMode('api');
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(MODE_KEY);
  }

  async function request(path, options = {}) {
    const url = `${getBaseUrl()}${path}`;
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(url, Object.assign({}, options, { headers }));
    if (res.status === 204) return null;

    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }

    if (!res.ok) {
      const msg = (data && (data.message || data.error)) || `Request failed (${res.status})`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // ---------- Safe JSON parse helper ----------
  function safeJson(str, fallback) {
    if (str == null || str === '') return fallback;
    if (typeof str !== 'string') return str;
    try { return JSON.parse(str); } catch { return fallback; }
  }

  // ---------- Status Label Mapping (Backend ENUM <-> UI Title Case) ----------
  function mapSessionStatus(s) {
    const m = { LIVE: 'Live', PAUSED: 'Paused', SCHEDULED: 'Scheduled', ENDED: 'Ended' };
    return m[String(s || '').toUpperCase()] || s || 'Live';
  }
  function toBackendSessionStatus(s) {
    return String(s || 'LIVE').toUpperCase();
  }
  function mapPartStatus(s) {
    const m = {
      NOT_STARTED: 'Not Started',
      IN_PROGRESS: 'In Progress',
      FLAGGED: 'Flagged',
      PAUSED: 'Paused',
      SUBMITTED: 'Submitted',
      FORCE_ENDED: 'Force-Ended',
    };
    return m[String(s || '').toUpperCase()] || s || 'Not Started';
  }

  // ---------- Normalizers: Spring Boot DTO -> Frontend Store Shape ----------
  function normalizeDept(d) {
    return {
      id: d.slug,
      dbId: d.id,
      name: d.name,
      short: d.shortCode,
      color: d.color || '#2563eb',
      bg: d.bgColor || '#eff6ff',
      trainer: d.leadTrainer || '',
      batches: Array.isArray(d.batches) ? d.batches : [],
      studentCount: d.studentCount,
      assessmentCount: d.assessmentCount,
      questionCount: d.questionCount,
      avgScore: d.avgScore || 0,
    };
  }

  function normalizeUser(u, idx = 0) {
    const deptSlug = u.department && typeof u.department === 'object' ? u.department.slug : (u.department || null);
    return {
      id: String(u.id),
      dbId: u.id,
      name: u.fullName || u.name || 'User',
      email: u.email,
      role: u.role,
      departmentId: deptSlug || 'java-fullstack',
      batch: u.batch || 'Batch-A',
      avgScore: Number(u.avgScore || 0),
      avatarColor: AVATAR_COLORS[Number(u.id || idx) % AVATAR_COLORS.length],
      joinedAt: u.createdAt ? String(u.createdAt).slice(0, 10) : '',
    };
  }

  function normalizeQuestion(q) {
    const type = String(q.type || 'MCQ').toLowerCase();
    const options = safeJson(q.optionsJson, null);
    const correctIndices = safeJson(q.correctIndicesJson, []);
    return {
      id: String(q.id),
      dbId: q.id,
      departmentId: q.department ? q.department.slug : 'java-fullstack',
      type,
      difficulty: q.difficulty || 'Intermediate',
      marks: Number(q.marks || 10),
      prompt: q.prompt || '',
      options: Array.isArray(options) ? options : undefined,
      correctIndex: type === 'mcq' && Array.isArray(correctIndices) && correctIndices.length ? Number(correctIndices[0]) : undefined,
      correctIndices: type === 'multi' && Array.isArray(correctIndices) ? correctIndices.map(Number) : undefined,
      language: q.language || 'code',
      starterCode: q.starterCode || '',
      rubric: q.rubric || '',
      explanation: q.explanation || '',
    };
  }

  function normalizeAssessment(a) {
    const qList = Array.isArray(a.questions) ? a.questions : [];
    return {
      id: String(a.id),
      dbId: a.id,
      title: a.title,
      departmentId: a.department ? a.department.slug : 'java-fullstack',
      difficulty: a.difficulty || 'Intermediate',
      durationMin: Number(a.durationMin || 30),
      passingScore: Number(a.passingScore || 65),
      status: a.status || 'Published',
      createdBy: a.createdBy || 'Trainer',
      createdAt: a.createdAt ? String(a.createdAt).slice(0, 10) : '',
      description: a.description || '',
      proctoring: {
        fullscreen: Boolean(a.requireFullscreen),
        blockCopyPaste: Boolean(a.blockCopyPaste),
        autoSubmit: Boolean(a.autoSubmitOnViolation),
        maxTabSwitches: Number(a.maxTabSwitches || 3),
        shuffleQuestions: Boolean(a.shuffleQuestions),
      },
      questionIds: qList.map((q) => String(q.id)),
      _embeddedQuestions: qList.map(normalizeQuestion),
    };
  }

  function normalizeParticipant(p) {
    return {
      id: String(p.id),
      studentId: p.student ? String(p.student.id) : '',
      _student: p.student ? normalizeUser(p.student) : null,
      status: mapPartStatus(p.status),
      currentQ: Number(p.currentQ || 1),
      totalQ: Number(p.totalQ || 1),
      answeredCount: Number(p.answeredCount || 0),
      tabSwitches: Number(p.tabSwitches || 0),
      fullscreen: Boolean(p.fullscreen),
      remainingSec: Number(p.remainingSec || 0),
      integrity: Number(p.integrityScore != null ? p.integrityScore : 100),
      warning: p.warningMessage || '',
      extraMin: Number(p.extraMinutes || 0),
      lastHeartbeat: p.lastHeartbeat ? new Date(p.lastHeartbeat).getTime() : 0,
    };
  }

  function normalizeSession(s, participants = []) {
    const normParts = participants.map(normalizeParticipant);
    return {
      id: String(s.id),
      dbId: s.id,
      assessmentId: s.assessment ? String(s.assessment.id) : '',
      title: s.title,
      departmentId: s.department ? s.department.slug : 'java-fullstack',
      batch: s.batch || 'All Batches',
      joinCode: s.joinCode,
      mode: s.mode || 'Live Proctored',
      status: mapSessionStatus(s.status),
      hostName: s.hostName || 'Trainer',
      startedAt: s.startedAt ? new Date(s.startedAt).getTime() : Date.now(),
      durationMin: Number(s.durationMin || 30),
      extraMinutes: Number(s.extraMinutes || 0),
      broadcastMessage: s.broadcastMessage || '',
      assignedStudentIds: normParts.map((p) => p.studentId).filter(Boolean),
      participants: normParts,
    };
  }

  function normalizeSubmission(sub) {
    return {
      id: String(sub.id),
      dbId: sub.id,
      sessionId: sub.session ? String(sub.session.id) : '',
      assessmentId: sub.assessment ? String(sub.assessment.id) : '',
      studentId: sub.student ? String(sub.student.id) : '',
      departmentId: sub.assessment && sub.assessment.department ? sub.assessment.department.slug : 'java-fullstack',
      submittedAt: sub.submittedAt ? new Date(sub.submittedAt).getTime() : Date.now(),
      status: sub.status || 'Pending Review',
      autoScore: Number(sub.autoScore || 0),
      manualScore: Number(sub.manualScore || 0),
      totalMarks: Number(sub.totalMarks || 0),
      tabSwitches: Number(sub.tabSwitches || 0),
      integrity: Number(sub.integrityScore != null ? sub.integrityScore : 100),
      trainerRemarks: sub.trainerRemarks || '',
      answers: safeJson(sub.answersJson, {}),
      manualGrades: safeJson(sub.manualGradesJson, {}),
      _student: sub.student ? normalizeUser(sub.student) : null,
    };
  }

  function normalizeEvent(ev, sessionId = null) {
    return {
      id: String(ev.id),
      type: ev.severity || 'info',
      text: ev.message || '',
      time: ev.createdAt ? new Date(ev.createdAt).getTime() : Date.now(),
      sessionId: ev.sessionId != null ? String(ev.sessionId) : (sessionId != null ? String(sessionId) : null),
    };
  }

  // ---------- High-level API Methods ----------
  return {
    getBaseUrl,
    setBaseUrl,
    getToken,
    getUser,
    getMode,
    setMode,
    saveSession,
    clearSession,
    normalizeQuestion,
    normalizeAssessment,
    normalizeSession,
    normalizeParticipant,
    normalizeSubmission,
    normalizeEvent,
    normalizeUser,
    toBackendSessionStatus,

    async ping() {
      return request('/api/departments', { method: 'GET' });
    },

    async login(email, password) {
      const data = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveSession(data.token, data.user);
      return data;
    },

    async register(payload) {
      const data = await request('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      saveSession(data.token, data.user);
      return data;
    },

    async me() {
      return request('/api/auth/me', { method: 'GET' });
    },

    async fetchFullState() {
      const user = getUser();
      const isStaff = user && (user.role === 'TRAINER' || user.role === 'ADMIN');

      const [rawDepts, rawAssessments, rawSessions] = await Promise.all([
        request('/api/departments'),
        request('/api/assessments'),
        request('/api/sessions'),
      ]);

      const departments = rawDepts.map(normalizeDept);
      let trainers = [];
      let students = [];
      let questions = [];
      let submissions = [];
      let activity = [];
      const sessions = [];

      // Collect embedded questions from assessments (safe for both trainer and student)
      const qMap = new Map();
      const assessments = rawAssessments.map((a) => {
        const norm = normalizeAssessment(a);
        (norm._embeddedQuestions || []).forEach((q) => qMap.set(q.id, q));
        delete norm._embeddedQuestions;
        return norm;
      });

      if (isStaff) {
        const [rawTrainers, rawStudents, rawQuestions, rawSubs] = await Promise.all([
          request('/api/trainers'),
          request('/api/students'),
          request('/api/questions'),
          request('/api/submissions'),
        ]);
        trainers = rawTrainers.map(normalizeUser);
        students = rawStudents.map(normalizeUser);
        rawQuestions.map(normalizeQuestion).forEach((q) => qMap.set(q.id, q));
        submissions = rawSubs.map(normalizeSubmission);

        // Fetch live monitor snapshots for all sessions
        const snapshots = await Promise.all(
          rawSessions.map((s) => request(`/api/sessions/${s.id}/monitor`).catch(() => ({ session: s, participants: [], events: [] })))
        );
        const evSeen = new Set();
        snapshots.forEach((snap) => {
          sessions.push(normalizeSession(snap.session || {}, snap.participants || []));
          (snap.events || []).forEach((ev) => {
            const ne = normalizeEvent(ev, snap.session?.id);
            if (!evSeen.has(ne.id)) {
              evSeen.add(ne.id);
              activity.push(ne);
            }
          });
        });
        activity.sort((a, b) => b.time - a.time);
      } else if (user) {
        // Student view: own submissions + own profile + session metadata
        const mySubs = await request('/api/submissions/my');
        submissions = mySubs.map(normalizeSubmission);
        students = [normalizeUser({
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: 'STUDENT',
          department: { slug: user.department },
          batch: user.batch,
          avgScore: user.avgScore || 0,
        })];
        trainers = departments.map((d, i) => ({
          id: `tr-${i + 1}`,
          name: d.trainer,
          departmentId: d.id,
          role: 'TRAINER',
        }));
        rawSessions.forEach((s) => sessions.push(normalizeSession(s, [])));
      }

      questions = Array.from(qMap.values());
      return { departments, trainers, students, questions, assessments, sessions, submissions, activity };
    },

    async fetchMonitorSnapshot(sessionId) {
      return request(`/api/sessions/${sessionId}/monitor`);
    },

    async createQuestion(q) {
      const payload = {
        departmentSlug: q.departmentId,
        type: String(q.type || 'MCQ').toUpperCase(),
        difficulty: q.difficulty || 'Intermediate',
        marks: Number(q.marks || 10),
        prompt: q.prompt,
        language: q.language,
        starterCode: q.starterCode,
        rubric: q.rubric,
        explanation: q.explanation,
      };
      if (q.type === 'mcq') {
        payload.optionsJson = JSON.stringify(q.options || []);
        payload.correctIndicesJson = JSON.stringify([Number(q.correctIndex || 0)]);
      } else if (q.type === 'multi') {
        payload.optionsJson = JSON.stringify(q.options || []);
        payload.correctIndicesJson = JSON.stringify((q.correctIndices || []).map(Number));
      }
      return request('/api/questions', { method: 'POST', body: JSON.stringify(payload) });
    },

    async deleteQuestion(id) {
      return request(`/api/questions/${id}`, { method: 'DELETE' });
    },

    async saveAssessment(a, questionIds) {
      const payload = {
        title: a.title,
        departmentSlug: a.departmentId,
        difficulty: a.difficulty || 'Intermediate',
        durationMin: Number(a.durationMin || 30),
        passingScore: Number(a.passingScore || 65),
        status: a.status || 'Published',
        description: a.description || '',
        requireFullscreen: Boolean(a.proctoring?.fullscreen),
        blockCopyPaste: Boolean(a.proctoring?.blockCopyPaste),
        autoSubmitOnViolation: Boolean(a.proctoring?.autoSubmit),
        maxTabSwitches: Number(a.proctoring?.maxTabSwitches || 3),
        questionIds: questionIds.map((id) => Number(id)),
      };
      if (a.id && !String(a.id).startsWith('as-')) {
        return request(`/api/assessments/${a.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      }
      return request('/api/assessments', { method: 'POST', body: JSON.stringify(payload) });
    },

    async deleteAssessment(id) {
      return request(`/api/assessments/${id}`, { method: 'DELETE' });
    },

    async hostSession(payload) {
      return request('/api/sessions/host', {
        method: 'POST',
        body: JSON.stringify({
          assessmentId: Number(payload.assessmentId),
          title: payload.title,
          batch: payload.batch,
          mode: payload.mode,
          durationMin: Number(payload.durationMin || 30),
          broadcastMessage: payload.broadcastMessage || '',
          startNow: payload.startNow !== false,
          studentIds: (payload.assignedStudentIds || []).map((id) => Number(id)).filter((n) => !Number.isNaN(n)),
        }),
      });
    },

    async updateSessionStatus(sessionId, status) {
      return request(`/api/sessions/${sessionId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: toBackendSessionStatus(status) }),
      });
    },

    async broadcast(sessionId, message) {
      return request(`/api/sessions/${sessionId}/broadcast`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      });
    },

    async extendAll(sessionId, minutes) {
      return request(`/api/sessions/${sessionId}/extend`, {
        method: 'POST',
        body: JSON.stringify({ minutes: Number(minutes || 5) }),
      });
    },

    async monitorAction(sessionId, studentId, action, message, minutes) {
      return request(`/api/sessions/${sessionId}/participants/${studentId}/action`, {
        method: 'POST',
        body: JSON.stringify({ action, message: message || null, minutes: minutes || 5 }),
      });
    },

    async joinByCode(joinCode) {
      return request(`/api/sessions/join/${encodeURIComponent(String(joinCode || '').trim())}`, {
        method: 'POST',
      });
    },

    async heartbeat(sessionId, telemetry) {
      return request(`/api/sessions/${sessionId}/heartbeat`, {
        method: 'POST',
        body: JSON.stringify(telemetry),
      });
    },

    async violation(sessionId, reason) {
      return request(`/api/sessions/${sessionId}/violation`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    },

    async submitExam(sessionId, answers) {
      return request('/api/submissions/submit', {
        method: 'POST',
        body: JSON.stringify({ sessionId: Number(sessionId), answers }),
      });
    },

    async evaluateSubmission(submissionId, manualGrades, remarks, status) {
      return request(`/api/submissions/${submissionId}/evaluate`, {
        method: 'POST',
        body: JSON.stringify({ manualGrades, trainerRemarks: remarks, status }),
      });
    },

    async enrollStudent(payload) {
      return request('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          fullName: payload.name,
          email: payload.email,
          departmentSlug: payload.departmentId,
          batch: payload.batch,
          password: payload.password || 'password123',
        }),
      });
    },

    async downloadCsvReport() {
      const res = await fetch(`${getBaseUrl()}/api/submissions/export.csv`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `skillpulse-assessment-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
  };
})();
