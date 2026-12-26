/* ============================================================================
   SkillPulse Assess — Dual-Mode Store (Spring Boot Live API + Offline Demo)
   When authenticated against Spring Boot (AppAPI.getMode() === 'api'),
   all CRUD, hosting, live monitoring, violations, and grading sync directly
   with the Spring Boot backend at AppAPI.getBaseUrl().
   ============================================================================ */

window.AppStore = (function () {
  const STORAGE_KEY = 'skillpulse_assess_state_v1';
  const listeners = new Set();

  let state = loadLocalState();

  function isApiMode() {
    return Boolean(window.AppAPI && window.AppAPI.getMode() === 'api' && window.AppAPI.getToken());
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && Array.isArray(parsed.departments)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read localStorage, using seed data:', e);
    }
    const seed = window.AppData.createSeedState();
    saveRaw(seed);
    return seed;
  }

  function saveRaw(next) {
    if (isApiMode()) return; // Do not pollute offline demo storage with backend IDs
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn('Could not persist state:', e);
    }
  }

  function emit(reason) {
    if (!isApiMode()) saveRaw(state);
    listeners.forEach((fn) => fn(state, reason));
  }

  function notifyError(err) {
    const msg = (err && err.message) || 'Backend request failed';
    if (window.App && window.App.toast) window.App.toast(msg, 'danger');
    else console.error(msg);
  }

  // Multi-tab sync for Offline Demo mode
  window.addEventListener('storage', (ev) => {
    if (isApiMode()) return;
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        const incoming = JSON.parse(ev.newValue);
        if (incoming && incoming.version === 1) {
          const localUi = state.ui;
          state = incoming;
          state.ui = Object.assign({}, incoming.ui, {
            role: localUi.role,
            route: localUi.route,
            activeTrainerId: localUi.activeTrainerId,
            activeStudentId: localUi.activeStudentId,
            selectedSessionId: localUi.selectedSessionId,
          });
          listeners.forEach((fn) => fn(state, 'storage-sync'));
        }
      } catch (e) { /* ignore */ }
    }
  });

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function generateJoinCode(deptId) {
    const dept = getDept(deptId);
    const prefix = (dept ? dept.short : 'TST').replace(/[^A-Z]/g, '').slice(0, 3).padEnd(3, 'X');
    return `${prefix}${Math.floor(100 + Math.random() * 900)}`;
  }

  function getDept(id) { return state.departments.find((d) => d.id === id) || null; }
  function getTrainer(id) { return state.trainers.find((t) => String(t.id) === String(id)) || state.trainers[0] || { id: 'tr-0', name: 'Trainer', departmentId: 'java-fullstack' }; }
  function getStudent(id) {
    const direct = state.students.find((s) => String(s.id) === String(id));
    if (direct) return direct;
    // Fallback: look inside session participants / submissions embedded user
    for (const s of state.sessions) {
      const p = s.participants.find((x) => String(x.studentId) === String(id) && x._student);
      if (p) return p._student;
    }
    const sub = state.submissions.find((x) => String(x.studentId) === String(id) && x._student);
    if (sub) return sub._student;
    return state.students[0] || { id: String(id), name: 'Student', departmentId: 'java-fullstack', batch: '', avgScore: 0, avatarColor: '#2563eb' };
  }
  function getQuestion(id) { return state.questions.find((q) => String(q.id) === String(id)) || null; }
  function getAssessment(id) { return state.assessments.find((a) => String(a.id) === String(id)) || null; }
  function getSession(id) { return state.sessions.find((s) => String(s.id) === String(id)) || null; }
  function getSessionByCode(code) {
    const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return state.sessions.find((s) => String(s.joinCode || '').toUpperCase() === clean) || null;
  }

  function getAssessmentMarks(assessment) {
    if (!assessment) return 0;
    return (assessment.questionIds || []).reduce((sum, qid) => {
      const q = getQuestion(qid);
      return sum + (q ? Number(q.marks || 0) : 0);
    }, 0);
  }

  function computeAutoScore(assessment, answers) {
    let score = 0;
    if (!assessment) return 0;
    (assessment.questionIds || []).forEach((qid) => {
      const q = getQuestion(qid);
      if (!q) return;
      const ans = answers ? answers[qid] : undefined;
      if (q.type === 'mcq' && Number(ans) === Number(q.correctIndex)) {
        score += Number(q.marks || 0);
      } else if (q.type === 'multi' && Array.isArray(ans) && Array.isArray(q.correctIndices)) {
        const aSorted = [...ans].map(Number).sort((x, y) => x - y);
        const cSorted = [...q.correctIndices].map(Number).sort((x, y) => x - y);
        if (aSorted.length === cSorted.length && aSorted.every((v, i) => v === cSorted[i])) {
          score += Number(q.marks || 0);
        }
      }
    });
    return score;
  }

  function pushActivity(type, text, sessionId = null) {
    state.activity.unshift({ id: uid('act'), type, text, time: Date.now(), sessionId });
    if (state.activity.length > 60) state.activity.length = 60;
  }

  function ensureParticipant(session, studentId) {
    let p = session.participants.find((x) => String(x.studentId) === String(studentId));
    if (!p) {
      const assessment = getAssessment(session.assessmentId);
      const totalQ = assessment ? assessment.questionIds.length : 1;
      p = {
        studentId: String(studentId),
        status: 'In Progress',
        currentQ: 1,
        totalQ,
        answeredCount: 0,
        tabSwitches: 0,
        fullscreen: false,
        remainingSec: (Number(session.durationMin || 30) + Number(session.extraMinutes || 0)) * 60,
        integrity: 100,
        warning: '',
        extraMin: 0,
        lastHeartbeat: Date.now(),
      };
      session.participants.push(p);
      if (!session.assignedStudentIds.includes(String(studentId))) {
        session.assignedStudentIds.push(String(studentId));
      }
    }
    return p;
  }

  // ---------- Spring Boot Hydrate & Sync ----------
  async function loadFromBackend(silent = false) {
    const user = window.AppAPI.getUser();
    if (!user) return false;
    const data = await window.AppAPI.fetchFullState();
    const isStaff = user.role === 'TRAINER' || user.role === 'ADMIN';
    const prevUi = state.ui || {};
    const validSelected = data.sessions.some((s) => String(s.id) === String(prevUi.selectedSessionId));
    const defaultSessionId = validSelected
      ? prevUi.selectedSessionId
      : (data.sessions.find((s) => s.status === 'Live')?.id || data.sessions[0]?.id || null);

    state = {
      version: 1,
      departments: data.departments,
      trainers: data.trainers,
      students: data.students,
      questions: data.questions,
      assessments: data.assessments,
      sessions: data.sessions,
      submissions: data.submissions,
      activity: data.activity,
      ui: {
        role: isStaff ? 'trainer' : 'student',
        activeTrainerId: isStaff ? String(user.id) : (data.trainers[0]?.id || 'tr-0'),
        activeStudentId: !isStaff ? String(user.id) : (data.students[0]?.id || 'st-0'),
        route: prevUi.route && (isStaff ? !String(prevUi.route).startsWith('student-') : String(prevUi.route).startsWith('student-'))
          ? prevUi.route
          : (isStaff ? 'dashboard' : 'student-dashboard'),
        selectedSessionId: defaultSessionId,
        liveSimEnabled: false, // Real backend data!
      },
    };
    listeners.forEach((fn) => fn(state, silent ? 'api-poll' : 'api-loaded'));
    return true;
  }

  async function refreshSessionSnapshot(sessionId) {
    if (!isApiMode() || !sessionId) return;
    try {
      const snap = await window.AppAPI.fetchMonitorSnapshot(sessionId);
      const norm = window.AppAPI.normalizeSession(snap.session || {}, snap.participants || []);
      const idx = state.sessions.findIndex((s) => String(s.id) === String(sessionId));
      if (idx >= 0) state.sessions[idx] = norm;
      else state.sessions.unshift(norm);

      const evSeen = new Set(state.activity.map((a) => String(a.id)));
      (snap.events || []).forEach((ev) => {
        const ne = window.AppAPI.normalizeEvent(ev, sessionId);
        if (!evSeen.has(ne.id)) {
          state.activity.unshift(ne);
          evSeen.add(ne.id);
        }
      });
      state.activity.sort((a, b) => b.time - a.time);
      listeners.forEach((fn) => fn(state, 'api-poll'));
    } catch (e) { /* keep polling quietly */ }
  }

  function enterDemoMode() {
    window.AppAPI.clearSession();
    window.AppAPI.setMode('demo');
    state = loadLocalState();
    emit('demo-mode');
  }

  return {
    isApiMode,
    loadFromBackend,
    refreshSessionSnapshot,
    enterDemoMode,
    getState: () => state,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getDept, getTrainer, getStudent, getQuestion, getAssessment, getSession, getSessionByCode,
    getAssessmentMarks, computeAutoScore, generateJoinCode,

    setUi(patch, silent = false) {
      state.ui = Object.assign({}, state.ui, patch);
      if (silent) saveRaw(state);
      else emit('ui');
    },

    resetDemo() {
      if (isApiMode()) {
        loadFromBackend(false).catch(notifyError);
        return;
      }
      state = window.AppData.createSeedState();
      emit('reset');
    },

    // ---------- Questions ----------
    async saveQuestion(qData) {
      if (isApiMode()) {
        try {
          const created = await window.AppAPI.createQuestion(qData);
          const norm = window.AppAPI.normalizeQuestion(created);
          state.questions.unshift(norm);
          emit('question-created');
          return norm;
        } catch (err) {
          notifyError(err);
          throw err;
        }
      }
      if (qData.id) {
        const idx = state.questions.findIndex((q) => q.id === qData.id);
        if (idx >= 0) {
          state.questions[idx] = Object.assign({}, state.questions[idx], qData);
          emit('question-updated');
          return state.questions[idx];
        }
      }
      const created = Object.assign({ id: uid('q') }, qData);
      state.questions.unshift(created);
      pushActivity('info', `New question added to ${getDept(created.departmentId)?.name || created.departmentId} bank.`);
      emit('question-created');
      return created;
    },

    async deleteQuestion(id) {
      if (isApiMode()) {
        try {
          await window.AppAPI.deleteQuestion(id);
          await loadFromBackend(true);
          return;
        } catch (err) { notifyError(err); return; }
      }
      state.questions = state.questions.filter((q) => q.id !== id);
      state.assessments.forEach((a) => { a.questionIds = a.questionIds.filter((qid) => qid !== id); });
      emit('question-deleted');
    },

    // ---------- Assessments ----------
    async saveAssessment(assessmentData, newQuestions = []) {
      if (isApiMode()) {
        try {
          const qIds = [...(assessmentData.questionIds || [])];
          for (const nq of newQuestions) {
            const createdQ = await window.AppAPI.createQuestion(Object.assign({ departmentId: assessmentData.departmentId }, nq));
            const normQ = window.AppAPI.normalizeQuestion(createdQ);
            state.questions.push(normQ);
            qIds.push(normQ.id);
          }
          const saved = await window.AppAPI.saveAssessment(assessmentData, qIds);
          await loadFromBackend(false);
          return window.AppAPI.normalizeAssessment(saved);
        } catch (err) {
          notifyError(err);
          return null;
        }
      }

      const qIds = [...(assessmentData.questionIds || [])];
      newQuestions.forEach((nq) => {
        const saved = nq.id ? state.questions.find((x) => x.id === nq.id) : null;
        if (saved) {
          Object.assign(saved, nq);
          if (!qIds.includes(saved.id)) qIds.push(saved.id);
        } else {
          const created = Object.assign({ id: uid('q'), departmentId: assessmentData.departmentId }, nq);
          state.questions.push(created);
          qIds.push(created.id);
        }
      });

      const trainer = getTrainer(state.ui.activeTrainerId);
      if (assessmentData.id) {
        const idx = state.assessments.findIndex((a) => a.id === assessmentData.id);
        if (idx >= 0) {
          state.assessments[idx] = Object.assign({}, state.assessments[idx], assessmentData, { questionIds: qIds });
          pushActivity('info', `${trainer.name} updated assessment "${state.assessments[idx].title}".`);
          emit('assessment-updated');
          return state.assessments[idx];
        }
      }

      const created = Object.assign({
        id: uid('as'), createdBy: trainer.name, createdAt: new Date().toISOString().slice(0, 10), status: 'Published',
      }, assessmentData, { questionIds: qIds });
      state.assessments.unshift(created);
      pushActivity('success', `${trainer.name} created "${created.title}" (${getDept(created.departmentId)?.name}).`);
      emit('assessment-created');
      return created;
    },

    async duplicateAssessment(id) {
      const orig = getAssessment(id);
      if (!orig) return null;
      if (isApiMode()) {
        return this.saveAssessment(Object.assign({}, orig, { id: null, title: `${orig.title} (Copy)`, status: 'Draft' }), []);
      }
      const copy = JSON.parse(JSON.stringify(orig));
      copy.id = uid('as');
      copy.title = `${orig.title} (Copy)`;
      copy.status = 'Draft';
      copy.createdAt = new Date().toISOString().slice(0, 10);
      state.assessments.unshift(copy);
      emit('assessment-created');
      return copy;
    },

    async toggleAssessmentStatus(id) {
      const a = getAssessment(id);
      if (!a) return;
      const next = a.status === 'Published' ? 'Draft' : 'Published';
      if (isApiMode()) {
        try {
          await window.AppAPI.saveAssessment(Object.assign({}, a, { status: next }), a.questionIds);
          await loadFromBackend(true);
        } catch (err) { notifyError(err); }
        return;
      }
      a.status = next;
      emit('assessment-updated');
    },

    async deleteAssessment(id) {
      if (isApiMode()) {
        try {
          await window.AppAPI.deleteAssessment(id);
          await loadFromBackend(true);
        } catch (err) { notifyError(err); }
        return;
      }
      state.assessments = state.assessments.filter((a) => a.id !== id);
      emit('assessment-deleted');
    },

    // ---------- Sessions (Host & Assign) ----------
    async hostSession(payload) {
      if (isApiMode()) {
        try {
          const created = await window.AppAPI.hostSession(payload);
          await loadFromBackend(false);
          const norm = getSession(String(created.id)) || window.AppAPI.normalizeSession(created, []);
          state.ui.selectedSessionId = norm.id;
          emit('session-hosted');
          return norm;
        } catch (err) {
          notifyError(err);
          return null;
        }
      }

      const assessment = getAssessment(payload.assessmentId);
      if (!assessment) return null;
      const trainer = getTrainer(state.ui.activeTrainerId);
      const code = (payload.joinCode || generateJoinCode(assessment.departmentId)).toUpperCase();
      const assignedIds = Array.isArray(payload.assignedStudentIds) && payload.assignedStudentIds.length
        ? [...payload.assignedStudentIds]
        : state.students
            .filter((s) => s.departmentId === assessment.departmentId && (!payload.batch || payload.batch === 'All Batches' || s.batch === payload.batch))
            .map((s) => s.id);

      const durationMin = Number(payload.durationMin || assessment.durationMin || 30);
      const totalQ = assessment.questionIds.length;
      const session = {
        id: uid('sess'), assessmentId: assessment.id, title: payload.title || `${assessment.title} — Live`,
        departmentId: assessment.departmentId, batch: payload.batch || 'All Batches', joinCode: code,
        mode: payload.mode || 'Live Proctored', status: payload.startNow === false ? 'Scheduled' : 'Live',
        hostName: trainer.name, startedAt: Date.now(), durationMin, extraMinutes: 0,
        broadcastMessage: payload.broadcastMessage || '', assignedStudentIds: assignedIds,
        participants: assignedIds.map((sid) => ({
          studentId: sid, status: 'Not Started', currentQ: 1, totalQ, answeredCount: 0,
          tabSwitches: 0, fullscreen: false, remainingSec: durationMin * 60, integrity: 100,
          warning: '', extraMin: 0, lastHeartbeat: 0,
        })),
      };
      state.sessions.unshift(session);
      state.ui.selectedSessionId = session.id;
      pushActivity('success', `${trainer.name} hosted "${session.title}" (Code: ${session.joinCode}) for ${assignedIds.length} students.`, session.id);
      emit('session-hosted');
      return session;
    },

    async updateSessionStatus(sessionId, status) {
      if (isApiMode()) {
        try {
          await window.AppAPI.updateSessionStatus(sessionId, status);
          await refreshSessionSnapshot(sessionId);
        } catch (err) { notifyError(err); }
        return;
      }
      const s = getSession(sessionId);
      if (!s) return;
      s.status = status;
      if (status === 'Live' && !s.startedAt) s.startedAt = Date.now();
      if (status === 'Ended') {
        s.participants.forEach((p) => {
          if (['In Progress', 'Flagged', 'Paused'].includes(p.status)) {
            p.status = 'Force-Ended';
            p.remainingSec = 0;
          }
        });
      }
      pushActivity(status === 'Ended' ? 'warning' : 'info', `Session ${s.joinCode} changed to ${status}.`, s.id);
      emit('session-updated');
    },

    async broadcastToSession(sessionId, message) {
      if (isApiMode()) {
        try {
          await window.AppAPI.broadcast(sessionId, message);
          await refreshSessionSnapshot(sessionId);
        } catch (err) { notifyError(err); }
        return;
      }
      const s = getSession(sessionId);
      if (!s) return;
      s.broadcastMessage = String(message || '').trim();
      if (s.broadcastMessage) pushActivity('info', `Broadcast sent to ${s.joinCode}: "${s.broadcastMessage}"`, s.id);
      emit('session-broadcast');
    },

    async extendSessionTime(sessionId, minutes) {
      if (isApiMode()) {
        try {
          await window.AppAPI.extendAll(sessionId, minutes);
          await refreshSessionSnapshot(sessionId);
        } catch (err) { notifyError(err); }
        return;
      }
      const s = getSession(sessionId);
      if (!s) return;
      const mins = Number(minutes || 5);
      s.extraMinutes = Number(s.extraMinutes || 0) + mins;
      s.participants.forEach((p) => {
        if (['In Progress', 'Flagged', 'Paused', 'Not Started'].includes(p.status)) {
          p.remainingSec += mins * 60;
          p.extraMin = Number(p.extraMin || 0) + mins;
        }
      });
      pushActivity('info', `Trainer added +${mins} min to all students in ${s.joinCode}.`, s.id);
      emit('session-extended');
    },

    // ---------- Per-Student Live Monitor Actions ----------
    async monitorAction(sessionId, studentId, action, extraValue) {
      if (isApiMode()) {
        try {
          await window.AppAPI.monitorAction(
            sessionId, studentId, action,
            typeof extraValue === 'string' ? extraValue : null,
            typeof extraValue === 'number' ? extraValue : 5
          );
          await refreshSessionSnapshot(sessionId);
        } catch (err) { notifyError(err); }
        return;
      }
      const s = getSession(sessionId);
      if (!s) return;
      const p = ensureParticipant(s, studentId);
      const st = getStudent(studentId);
      const stName = st ? st.name : studentId;

      if (action === 'warn') {
        p.warning = extraValue || 'Trainer warning: Please focus on the assessment window.';
        pushActivity('warning', `Warning sent to ${stName} (${s.joinCode}): "${p.warning}"`, s.id);
      } else if (action === 'extend') {
        const mins = Number(extraValue || 5);
        p.extraMin = Number(p.extraMin || 0) + mins;
        p.remainingSec += mins * 60;
        pushActivity('info', `${stName} granted +${mins} min extension in ${s.joinCode}.`, s.id);
      } else if (action === 'pause') {
        p.status = 'Paused';
        p.warning = extraValue || 'Your test has been paused by the trainer.';
        pushActivity('warning', `${stName} paused by trainer in ${s.joinCode}.`, s.id);
      } else if (action === 'resume') {
        p.status = p.tabSwitches >= 2 ? 'Flagged' : 'In Progress';
        p.warning = '';
        pushActivity('info', `${stName} resumed by trainer in ${s.joinCode}.`, s.id);
      } else if (action === 'flag') {
        p.status = 'Flagged';
        p.integrity = Math.max(0, p.integrity - 10);
        pushActivity('danger', `${stName} manually flagged for integrity review (${s.joinCode}).`, s.id);
      } else if (action === 'clear-flag') {
        p.status = 'In Progress';
        p.warning = '';
        pushActivity('success', `Flag cleared for ${stName} (${s.joinCode}).`, s.id);
      } else if (action === 'force-submit') {
        p.status = 'Force-Ended';
        p.remainingSec = 0;
        const exists = state.submissions.find((sub) => sub.sessionId === s.id && sub.studentId === studentId);
        if (!exists) {
          const assessment = getAssessment(s.assessmentId);
          state.submissions.unshift({
            id: uid('sub'), sessionId: s.id, assessmentId: s.assessmentId, studentId, departmentId: s.departmentId,
            submittedAt: Date.now(), status: 'Pending Review', autoScore: 0, manualScore: 0,
            totalMarks: getAssessmentMarks(assessment), tabSwitches: p.tabSwitches, integrity: p.integrity,
            trainerRemarks: 'Force-submitted by trainer during live monitoring.', answers: {}, manualGrades: {},
          });
        }
        pushActivity('danger', `Trainer force-submitted ${stName}'s exam in ${s.joinCode}.`, s.id);
      }
      emit('monitor-action');
    },

    // ---------- Student Live Telemetry (Offline Demo helpers) ----------
    studentJoinSession(sessionId, studentId) {
      const s = getSession(sessionId);
      if (!s) return null;
      const p = ensureParticipant(s, studentId);
      if (p.status === 'Not Started') {
        p.status = 'In Progress';
        pushActivity('info', `${getStudent(studentId)?.name || 'Student'} joined live session ${s.joinCode}.`, s.id);
      }
      p.lastHeartbeat = Date.now();
      p.fullscreen = true;
      emit('student-joined');
      return p;
    },

    studentHeartbeat(sessionId, studentId, telemetry) {
      if (isApiMode()) {
        window.AppAPI.heartbeat(sessionId, {
          currentQ: telemetry.currentQ,
          answeredCount: telemetry.answeredCount,
          remainingSec: telemetry.remainingSec,
          fullscreen: true,
        }).then((updatedPart) => {
          if (!updatedPart || !window.AppExamActive) return;
          const norm = window.AppAPI.normalizeParticipant(updatedPart);
          const s = getSession(sessionId);
          if (s) {
            const idx = s.participants.findIndex((x) => String(x.studentId) === String(studentId));
            if (idx >= 0) s.participants[idx] = norm;
            else s.participants.push(norm);
          }
          if (window.AppStudentViews && window.AppStudentViews.refreshExamIfActive) {
            window.AppStudentViews.refreshExamIfActive();
          }
        }).catch(() => {});
        return;
      }
      const s = getSession(sessionId);
      if (!s) return;
      const p = ensureParticipant(s, studentId);
      if (['Submitted', 'Force-Ended'].includes(p.status)) return;
      Object.assign(p, telemetry, { lastHeartbeat: Date.now() });
      emit('student-heartbeat');
    },

    async studentViolation(sessionId, studentId, reason) {
      if (isApiMode()) {
        try {
          return await window.AppAPI.violation(sessionId, reason);
        } catch (err) {
          notifyError(err);
          return null;
        }
      }
      const s = getSession(sessionId);
      if (!s) return null;
      const p = ensureParticipant(s, studentId);
      p.tabSwitches = Number(p.tabSwitches || 0) + 1;
      p.integrity = Math.max(0, 100 - p.tabSwitches * 16);
      p.fullscreen = false;
      p.lastHeartbeat = Date.now();
      const assessment = getAssessment(s.assessmentId);
      const limit = assessment?.proctoring?.maxTabSwitches || 3;
      if (p.tabSwitches >= 2) p.status = 'Flagged';
      pushActivity('danger', `${getStudent(studentId)?.name || 'Student'} triggered ${reason} (#${p.tabSwitches}) in ${s.joinCode}.`, s.id);
      emit('student-violation');
      return { tabSwitches: p.tabSwitches, limit, autoSubmit: Boolean(assessment?.proctoring?.autoSubmit && p.tabSwitches >= limit) };
    },

    async submitExam(sessionId, studentId, answers) {
      if (isApiMode()) {
        try {
          const created = await window.AppAPI.submitExam(sessionId, answers);
          await loadFromBackend(false);
          return window.AppAPI.normalizeSubmission(created);
        } catch (err) {
          notifyError(err);
          return null;
        }
      }
      const s = getSession(sessionId);
      if (!s) return null;
      const assessment = getAssessment(s.assessmentId);
      if (!assessment) return null;
      const p = ensureParticipant(s, studentId);
      p.status = 'Submitted';
      p.answeredCount = Object.keys(answers).filter((k) => {
        const v = answers[k];
        return v !== undefined && v !== null && v !== '' && (!Array.isArray(v) || v.length > 0);
      }).length;
      p.remainingSec = 0;
      p.lastHeartbeat = Date.now();

      const autoScore = computeAutoScore(assessment, answers);
      const totalMarks = getAssessmentMarks(assessment);
      const hasManual = assessment.questionIds.some((qid) => {
        const q = getQuestion(qid);
        return q && (q.type === 'coding' || q.type === 'short');
      });
      const manualGrades = {};
      assessment.questionIds.forEach((qid) => {
        const q = getQuestion(qid);
        if (q && (q.type === 'coding' || q.type === 'short')) manualGrades[qid] = { marks: 0, comment: '' };
      });

      const existing = state.submissions.find((sub) => sub.sessionId === s.id && sub.studentId === studentId);
      let submission;
      if (existing) {
        Object.assign(existing, {
          submittedAt: Date.now(), answers, autoScore, totalMarks,
          tabSwitches: p.tabSwitches, integrity: p.integrity,
          status: hasManual ? 'Pending Review' : 'Graded', manualGrades,
        });
        submission = existing;
      } else {
        submission = {
          id: uid('sub'), sessionId: s.id, assessmentId: assessment.id, studentId,
          departmentId: assessment.departmentId, submittedAt: Date.now(),
          status: hasManual ? 'Pending Review' : 'Graded', autoScore, manualScore: 0,
          totalMarks, tabSwitches: p.tabSwitches, integrity: p.integrity,
          trainerRemarks: hasManual ? '' : 'Auto-graded immediately upon submission.',
          answers, manualGrades,
        };
        state.submissions.unshift(submission);
      }
      pushActivity('success', `${getStudent(studentId)?.name || 'Student'} submitted "${assessment.title}" (${hasManual ? 'Pending Review' : `${autoScore}/${totalMarks}`}).`, s.id);
      emit('exam-submitted');
      return submission;
    },

    // ---------- Evaluation / Grading ----------
    async saveEvaluation(submissionId, manualGrades, remarks, publishStatus) {
      if (isApiMode()) {
        try {
          await window.AppAPI.evaluateSubmission(submissionId, manualGrades, remarks, publishStatus);
          await loadFromBackend(false);
          return true;
        } catch (err) {
          notifyError(err);
          return false;
        }
      }
      const sub = state.submissions.find((x) => x.id === submissionId);
      if (!sub) return null;
      sub.manualGrades = manualGrades;
      sub.manualScore = Object.values(manualGrades).reduce((sum, g) => sum + Number(g.marks || 0), 0);
      sub.trainerRemarks = remarks;
      sub.status = publishStatus || 'Graded';
      const st = getStudent(sub.studentId);
      if (st) {
        const studentSubs = state.submissions.filter((x) => x.studentId === st.id && x.status === 'Graded' && x.totalMarks > 0);
        if (studentSubs.length) {
          st.avgScore = Math.round(studentSubs.reduce((acc, x) => acc + ((x.autoScore + x.manualScore) / x.totalMarks) * 100, 0) / studentSubs.length);
        }
      }
      pushActivity('success', `Grade published for ${st?.name || 'Student'}: ${sub.autoScore + sub.manualScore}/${sub.totalMarks}.`, sub.sessionId);
      emit('evaluation-saved');
      return sub;
    },

    // ---------- Students ----------
    async addStudent(studentData) {
      if (isApiMode()) {
        try {
          const created = await window.AppAPI.enrollStudent(studentData);
          await loadFromBackend(false);
          return window.AppAPI.normalizeUser(created);
        } catch (err) {
          notifyError(err);
          return null;
        }
      }
      const dept = getDept(studentData.departmentId);
      const created = {
        id: uid('st'), name: studentData.name.trim(), departmentId: studentData.departmentId,
        batch: studentData.batch || (dept ? dept.batches[0] : 'Batch-A'), email: studentData.email.trim(),
        avatarColor: dept ? dept.color : '#2563eb', joinedAt: new Date().toISOString().slice(0, 10), avgScore: 0,
      };
      state.students.unshift(created);
      pushActivity('info', `Enrolled ${created.name} into ${dept?.name || created.departmentId} (${created.batch}).`);
      emit('student-added');
      return created;
    },

    runSimulationTick() {
      if (isApiMode() || !state.ui.liveSimEnabled) return false;
      let changed = false;
      state.sessions.forEach((s) => {
        if (s.status !== 'Live') return;
        s.participants.forEach((p) => {
          if (window.AppExamActive && window.AppExamActive.sessionId === s.id && window.AppExamActive.studentId === p.studentId) return;
          if (p.status === 'In Progress' || p.status === 'Flagged') {
            p.remainingSec = Math.max(0, p.remainingSec - 5);
            p.lastHeartbeat = Date.now();
            changed = true;
            if (Math.random() < 0.08 && p.answeredCount < p.totalQ) {
              p.answeredCount += 1;
              p.currentQ = Math.min(p.totalQ, p.answeredCount + (p.answeredCount < p.totalQ ? 1 : 0));
            }
            if (s.mode === 'Live Proctored' && p.tabSwitches < 2 && Math.random() < 0.015) {
              p.tabSwitches += 1;
              p.integrity = Math.max(0, 100 - p.tabSwitches * 16);
              if (p.tabSwitches >= 2) p.status = 'Flagged';
              pushActivity('danger', `${getStudent(p.studentId)?.name || 'Student'} switched tabs (#${p.tabSwitches}) in ${s.joinCode}.`, s.id);
            }
          }
        });
      });
      if (changed) saveRaw(state);
      return changed;
    },

    exportSubmissionsCsv() {
      if (isApiMode()) {
        window.AppAPI.downloadCsvReport().catch(notifyError);
        return;
      }
      const headers = ['Submission ID', 'Student', 'Email', 'Department', 'Batch', 'Assessment', 'Status', 'Auto Score', 'Manual Score', 'Total Score', 'Max Marks', 'Percentage', 'Tab Switches', 'Integrity %'];
      const rows = state.submissions.map((sub) => {
        const st = getStudent(sub.studentId);
        const dept = getDept(sub.departmentId);
        const as = getAssessment(sub.assessmentId);
        const total = Number(sub.autoScore || 0) + Number(sub.manualScore || 0);
        const pct = sub.totalMarks ? Math.round((total / sub.totalMarks) * 100) : 0;
        return [sub.id, st?.name || sub.studentId, st?.email || '', dept?.name || sub.departmentId, st?.batch || '', as?.title || sub.assessmentId, sub.status, sub.autoScore, sub.manualScore, total, sub.totalMarks, `${pct}%`, sub.tabSwitches, sub.integrity]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',');
      });
      const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `skillpulse-assessment-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },

    formatDuration(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    },
    timeAgo(ts) {
      if (!ts) return 'Never';
      const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
      if (diff < 10) return 'Just now';
      if (diff < 60) return `${diff}s ago`;
      const m = Math.floor(diff / 60);
      if (m < 60) return `${m}m ago`;
      const h = Math.floor(m / 60);
      return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
    },
    initials(name) {
      return String(name || '?').split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase();
    },
    escapeHtml(str) {
      return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
  };
})();
