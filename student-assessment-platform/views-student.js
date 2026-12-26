/* ============================================================================
   SkillPulse Assess — Student Portal & Live Proctored Exam Runner
   Real tab-switch detection, copy/paste guard, live timer, trainer broadcasts,
   time extensions, pause/force-submit sync across tabs.
   ============================================================================ */

window.AppExamActive = null;

window.AppStudentViews = (function () {
  const S = () => window.AppStore;
  const UI = () => window.AppUI;
  const esc = (v) => window.AppStore.escapeHtml(v);

  let examTimerHandle = null;
  let examDraft = null;
  let lastOverlaySig = '';

  // ==========================================================================
  // 1. STUDENT DASHBOARD & JOIN TEST
  // ==========================================================================
  function renderDashboard() {
    const st = S().getState();
    const stu = S().getStudent(st.ui.activeStudentId);
    const dept = S().getDept(stu.departmentId);

    const assignedSessions = st.sessions.filter(
      (s) => s.assignedStudentIds.includes(stu.id) || s.departmentId === stu.departmentId
    );
    const liveAssigned = assignedSessions.filter((s) => s.status === 'Live' || s.status === 'Paused');
    const mySubs = st.submissions.filter((sub) => sub.studentId === stu.id);
    const gradedSubs = mySubs.filter((sub) => sub.status === 'Graded');

    return `
      <div class="join-card">
        <div>
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#93c5fd;font-weight:700;">Live Assessment Portal</div>
          <h2 style="margin:4px 0 6px;font-size:21px;">Welcome, ${esc(stu.name)}</h2>
          <div style="font-size:13px;color:#cbd5e1;">${esc(dept?.name || '')} · Batch <strong>${esc(stu.batch)}</strong> · Enter a trainer’s 6-character Join Code to begin immediately.</div>
        </div>
        <form id="student-join-form" class="join-form">
          <input type="text" id="student-join-input" class="join-input" placeholder="e.g. JFS482" maxlength="8" autocomplete="off" />
          <button type="submit" class="btn btn-success btn-lg">${UI().icon('play')} Join Live Test</button>
        </form>
      </div>

      <div class="grid grid-kpi" style="grid-template-columns:repeat(3,minmax(0,1fr));">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Live Tests Available</span><span class="kpi-icon teal">${UI().icon('radio')}</span></div>
          <div class="kpi-value">${liveAssigned.length}</div>
          <div class="kpi-meta">Ready to start or resume</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Completed Submissions</span><span class="kpi-icon blue">${UI().icon('checkSquare')}</span></div>
          <div class="kpi-value">${mySubs.length}</div>
          <div class="kpi-meta">${gradedSubs.length} graded by trainer</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Your Average Score</span><span class="kpi-icon amber">${UI().icon('award')}</span></div>
          <div class="kpi-value">${stu.avgScore}%</div>
          <div class="kpi-meta">${esc(dept?.name || '')}</div>
        </div>
      </div>

      <div class="card mb-20">
        <div class="card-header">
          <div>
            <h3 class="card-title">Assigned &amp; Live Assessments</h3>
            <p class="card-subtitle">Tests assigned to ${esc(stu.name)} or ${esc(dept?.name || 'your department')}</p>
          </div>
        </div>
        <div class="card-body">
          ${assignedSessions.length ? `<div class="grid grid-2">
            ${assignedSessions.map((s) => {
              const as = S().getAssessment(s.assessmentId);
              const part = s.participants.find((p) => p.studentId === stu.id);
              const isSubmitted = part && ['Submitted', 'Force-Ended'].includes(part.status);
              const marks = S().getAssessmentMarks(as);
              return `
                <div class="monitor-card ${isSubmitted ? 'submitted' : ''}">
                  <div class="monitor-card-head">
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                      ${UI().statusBadge(isSubmitted ? part.status : s.status)}
                      <span class="badge badge-neutral">${esc(s.mode)}</span>
                    </div>
                    <span class="join-code">${esc(s.joinCode)}</span>
                  </div>
                  <div>
                    <div style="font-weight:700;font-size:15px;">${esc(s.title)}</div>
                    <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${esc(as?.title || '')} · ${as?.questionIds?.length || 0} Qs · ${marks} marks · ${s.durationMin} min</div>
                  </div>
                  ${s.broadcastMessage ? `<div style="font-size:12px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;padding:6px 9px;border-radius:6px;"><strong>Trainer Note:</strong> ${esc(s.broadcastMessage)}</div>` : ''}
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2px;">
                    <span style="font-size:12px;color:var(--text-muted);">Host: ${esc(s.hostName)}</span>
                    ${isSubmitted
                      ? `<button class="btn btn-sm btn-secondary" data-nav="student-results">View Result</button>`
                      : s.status === 'Live'
                        ? `<button class="btn btn-sm btn-primary" data-start-exam="${s.id}">${UI().icon('play')} ${part && part.status === 'In Progress' ? 'Resume Test' : 'Start Test'}</button>`
                        : `<span class="badge badge-warning">${esc(s.status)}</span>`}
                  </div>
                </div>`;
            }).join('')}
          </div>` : `<div class="empty-state"><h3>No assessments assigned yet</h3><p>Use a Join Code from your trainer or switch to another student in the top-right dropdown.</p></div>`}
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 2. STUDENT RESULTS & FEEDBACK
  // ==========================================================================
  function renderResults() {
    const st = S().getState();
    const stu = S().getStudent(st.ui.activeStudentId);
    const mySubs = st.submissions.filter((x) => x.studentId === stu.id);

    if (!mySubs.length) {
      return `<div class="card"><div class="empty-state"><h3>No completed assessments yet</h3><p>Complete an assigned or live test to see your grades and trainer feedback here.</p><button class="btn btn-primary" data-nav="student-dashboard">Go to My Tests</button></div></div>`;
    }

    return `
      <div style="display:flex;flex-direction:column;gap:16px;">
        ${mySubs.map((sub) => {
          const as = S().getAssessment(sub.assessmentId);
          const total = Number(sub.autoScore || 0) + Number(sub.manualScore || 0);
          const pct = sub.totalMarks ? Math.round((total / sub.totalMarks) * 100) : 0;
          return `
            <div class="card">
              <div class="card-header">
                <div>
                  <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px;">
                    ${UI().statusBadge(sub.status)}
                    ${UI().deptPill(sub.departmentId)}
                  </div>
                  <h3 class="card-title">${esc(as?.title || 'Assessment')}</h3>
                  <p class="card-subtitle">Submitted ${S().timeAgo(sub.submittedAt)} · Integrity: ${sub.integrity}% (${sub.tabSwitches} tab switches)</p>
                </div>
                <div style="text-align:right;">
                  <div style="font-family:var(--mono);font-size:24px;font-weight:800;color:${sub.status === 'Graded' ? (pct >= 60 ? 'var(--success)' : 'var(--danger)') : 'var(--warning)'};">
                    ${sub.status === 'Graded' ? `${total}/${sub.totalMarks}` : `${sub.autoScore}/${sub.totalMarks}*`}
                  </div>
                  <div style="font-size:12px;color:var(--text-muted);">${sub.status === 'Graded' ? `${pct}% final score` : 'Auto-graded portion; trainer reviewing'}</div>
                </div>
              </div>
              <div class="card-body">
                ${sub.trainerRemarks ? `<div style="padding:10px 14px;border-radius:8px;background:#f0fdfa;border:1px solid #99f6e4;color:#115e59;font-size:13px;margin-bottom:14px;"><strong>Trainer Remarks:</strong> ${esc(sub.trainerRemarks)}</div>` : ''}
                ${(as?.questionIds || []).map((qid, i) => {
                  const q = S().getQuestion(qid);
                  if (!q) return '';
                  const mg = sub.manualGrades?.[qid];
                  const ans = sub.answers?.[qid];
                  const isManual = q.type === 'coding' || q.type === 'short';
                  return `<div style="padding:10px 0;border-bottom:1px solid #f1f5f9;">
                    <div style="display:flex;justify-content:space-between;gap:10px;font-size:13px;font-weight:600;">
                      <span>Q${i + 1}. ${esc(q.prompt)}</span>
                      <span class="mono" style="flex-shrink:0;">${isManual ? (sub.status === 'Graded' ? `${mg?.marks || 0}/${q.marks}` : 'Pending') : `${q.marks}m`}</span>
                    </div>
                    ${mg?.comment ? `<div style="font-size:12px;color:var(--primary);margin-top:4px;">Feedback: ${esc(mg.comment)}</div>` : ''}
                    ${!isManual && q.explanation ? `<div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Answer Note: ${esc(q.explanation)}</div>` : ''}
                    ${isManual && ans ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;font-family:${q.type === 'coding' ? 'var(--mono)' : 'inherit'};white-space:pre-wrap;">${esc(String(ans).slice(0, 260))}${String(ans).length > 260 ? '…' : ''}</div>` : ''}
                  </div>`;
                }).join('')}
              </div>
            </div>`;
        }).join('')}
      </div>
    `;
  }

  // ==========================================================================
  // 3. LIVE PROCTORED EXAM RUNNER (Supports BOTH Spring Boot API & Demo Mode)
  // ==========================================================================
  async function startExamByCode(joinCode) {
    if (S().isApiMode()) {
      try {
        const res = await window.AppAPI.joinByCode(joinCode);
        const normPart = window.AppAPI.normalizeParticipant(res.participant);
        const sanitizedQs = (res.questions || []).map(window.AppAPI.normalizeQuestion);
        const qMap = {};
        sanitizedQs.forEach((q) => { qMap[q.id] = q; });

        const answers = {};
        sanitizedQs.forEach((q) => {
          if (q.type === 'coding' && q.starterCode) answers[q.id] = q.starterCode;
        });

        examDraft = {
          sessionId: String(res.sessionId),
          studentId: String(S().getState().ui.activeStudentId),
          assessmentId: String(res.assessmentId),
          title: res.title,
          joinCode: res.joinCode,
          qIds: sanitizedQs.map((q) => q.id),
          qMap,
          broadcastMessage: res.broadcastMessage || '',
          warning: normPart.warning || '',
          tabSwitches: normPart.tabSwitches || 0,
          maxTabSwitches: 3,
          paused: false,
          currentIndex: 0,
          answers,
          marked: {},
          remainingSec: normPart.remainingSec || (res.durationMin * 60),
          lastKnownExtraMin: Number(normPart.extraMin || 0),
        };
        window.AppExamActive = examDraft;
        document.addEventListener('visibilitychange', handleVisibilityChange);
        document.addEventListener('copy', handleCopyGuard);
        document.addEventListener('paste', handleCopyGuard);
        renderExamOverlay();
        startExamTimer();
        return { ok: true };
      } catch (err) {
        return { error: err.message || 'Could not join live session.' };
      }
    }
    const session = S().getSessionByCode(joinCode);
    if (!session) return { error: `No session found with code "${String(joinCode).toUpperCase()}".` };
    return startExam(session.id);
  }

  function startExam(sessionId) {
    const st = S().getState();
    const session = S().getSession(sessionId);
    if (!session) return { error: 'Session not found.' };
    if (S().isApiMode()) {
      // Delegate to server joinByCode so we receive sanitized questions & create DB row
      return startExamByCode(session.joinCode);
    }
    if (session.status !== 'Live') return { error: `This session is currently ${session.status}.` };
    const assessment = S().getAssessment(session.assessmentId);
    if (!assessment) return { error: 'Assessment definition not found.' };

    const studentId = st.ui.activeStudentId;
    const part = S().studentJoinSession(session.id, studentId);
    if (part && ['Submitted', 'Force-Ended'].includes(part.status)) {
      return { error: 'You have already submitted this assessment.' };
    }

    const qIds = [...assessment.questionIds];
    const answers = {};
    qIds.forEach((qid) => {
      const q = S().getQuestion(qid);
      if (q && q.type === 'coding' && q.starterCode) {
        answers[qid] = q.starterCode;
      }
    });

    examDraft = {
      sessionId: session.id,
      studentId,
      assessmentId: assessment.id,
      qIds,
      qMap: null,
      currentIndex: 0,
      answers,
      marked: {},
      remainingSec: part ? part.remainingSec : session.durationMin * 60,
      lastKnownExtraMin: Number(part?.extraMin || 0),
    };
    window.AppExamActive = examDraft;

    // Bind real anti-cheat listeners
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('copy', handleCopyGuard);
    document.addEventListener('paste', handleCopyGuard);

    renderExamOverlay();
    startExamTimer();
    return { ok: true };
  }

  function getExamQuestion(qid) {
    if (examDraft && examDraft.qMap && examDraft.qMap[qid]) return examDraft.qMap[qid];
    return S().getQuestion(qid);
  }

  function handleVisibilityChange() {
    if (!examDraft || !document.hidden) return;
    triggerViolation('Tab Switch');
  }

  function handleCopyGuard(e) {
    if (!examDraft) return;
    const as = S().getAssessment(examDraft.assessmentId);
    if (as?.proctoring?.blockCopyPaste) {
      e.preventDefault();
      window.App.toast('Copy/Paste is disabled during this proctored exam.', 'warning');
    }
  }

  async function triggerViolation(reason) {
    if (!examDraft) return;
    const res = await S().studentViolation(examDraft.sessionId, examDraft.studentId, reason);
    if (!res) return;
    examDraft.tabSwitches = res.tabSwitches;
    window.App.toast(`Integrity Alert: ${reason} recorded (${res.tabSwitches}/${res.limit}).`, 'danger');
    if (res.autoSubmit) {
      window.App.toast('Maximum tab-switch limit reached. Auto-submitting exam.', 'danger');
      await finishExam();
    } else {
      renderExamOverlay();
    }
  }

  function startExamTimer() {
    if (examTimerHandle) clearInterval(examTimerHandle);
    examTimerHandle = setInterval(() => {
      if (!examDraft) {
        clearInterval(examTimerHandle);
        return;
      }
      const session = S().getSession(examDraft.sessionId);
      const part = session?.participants.find((p) => p.studentId === examDraft.studentId);

      // Sync trainer-side actions in real time (extensions, pause, force-submit, session end)
      if (!session || session.status === 'Ended' || part?.status === 'Force-Ended') {
        window.App.toast('Session was ended by the trainer. Submitting your responses.', 'warning');
        finishExam();
        return;
      }

      if (part) {
        const extraDiff = Number(part.extraMin || 0) - Number(examDraft.lastKnownExtraMin || 0);
        if (extraDiff > 0) {
          examDraft.remainingSec += extraDiff * 60;
          examDraft.lastKnownExtraMin = Number(part.extraMin || 0);
          window.App.toast(`Trainer granted you +${extraDiff} minute extension!`, 'success');
        }
      }

      if (part?.status !== 'Paused' && session.status !== 'Paused') {
        examDraft.remainingSec = Math.max(0, examDraft.remainingSec - 1);
      }

      // Send heartbeat every 5 seconds
      if (examDraft.remainingSec % 5 === 0) {
        const answeredCount = countAnswered();
        S().studentHeartbeat(examDraft.sessionId, examDraft.studentId, {
          currentQ: examDraft.currentIndex + 1,
          totalQ: examDraft.qIds.length,
          answeredCount,
          remainingSec: examDraft.remainingSec,
        });
      }

      const timerEl = document.getElementById('exam-timer-val');
      if (timerEl) {
        timerEl.textContent = S().formatDuration(examDraft.remainingSec);
        timerEl.classList.toggle('urgent', examDraft.remainingSec <= 120);
      }

      if (examDraft.remainingSec <= 0) {
        window.App.toast('Time is up! Submitting automatically.', 'warning');
        finishExam();
      }
    }, 1000);
  }

  function countAnswered() {
    if (!examDraft) return 0;
    return examDraft.qIds.filter((qid) => {
      const v = examDraft.answers[qid];
      return v !== undefined && v !== null && String(v).trim() !== '' && (!Array.isArray(v) || v.length > 0);
    }).length;
  }

  function closeExamCleanup() {
    if (examTimerHandle) clearInterval(examTimerHandle);
    examTimerHandle = null;
    examDraft = null;
    window.AppExamActive = null;
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    document.removeEventListener('copy', handleCopyGuard);
    document.removeEventListener('paste', handleCopyGuard);
    const overlay = document.getElementById('exam-overlay');
    if (overlay) {
      overlay.hidden = true;
      overlay.innerHTML = '';
    }
  }

  async function finishExam() {
    if (!examDraft) return;
    const { sessionId, studentId, answers } = examDraft;
    await S().submitExam(sessionId, studentId, answers);
    closeExamCleanup();
    window.App.toast('Assessment submitted successfully!', 'success');
    window.App.navigate('student-results');
  }

  function renderExamOverlay() {
    const overlay = document.getElementById('exam-overlay');
    if (!overlay || !examDraft) return;
    const session = S().getSession(examDraft.sessionId);
    const assessment = S().getAssessment(examDraft.assessmentId);
    const part = session?.participants.find((p) => String(p.studentId) === String(examDraft.studentId));
    const qId = examDraft.qIds[examDraft.currentIndex];
    const q = getExamQuestion(qId);
    const ans = examDraft.answers[qId];
    const isPaused = session?.status === 'Paused' || part?.status === 'Paused';
    const tabCount = part ? part.tabSwitches : (examDraft.tabSwitches || 0);
    const warnText = part?.warning || examDraft.warning || '';
    const bcText = session?.broadcastMessage || examDraft.broadcastMessage || '';
    lastOverlaySig = `${session?.status}|${bcText}|${part?.status}|${warnText}|${tabCount}`;

    overlay.hidden = false;
    overlay.innerHTML = `
      <div class="exam-topbar">
        <div style="min-width:0;">
          <div style="font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(assessment?.title || examDraft.title || session?.title)}</div>
          <div style="font-size:11.5px;color:#94a3b8;">Code: ${esc(examDraft.joinCode || session?.joinCode)} · ${esc(S().getDept(assessment?.departmentId)?.name || '')} · Tab Switches: <strong style="color:${tabCount >= 2 ? '#fca5a5' : '#cbd5e1'};">${tabCount}/${assessment?.proctoring?.maxTabSwitches || examDraft.maxTabSwitches || 3}</strong></div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <button class="btn btn-xs btn-secondary" id="exam-sim-tab-btn" title="Test how trainer receives a live tab-switch alert">Simulate Tab Alert</button>
          <div class="exam-timer ${examDraft.remainingSec <= 120 ? 'urgent' : ''}" id="exam-timer-val">${S().formatDuration(examDraft.remainingSec)}</div>
          <button class="btn btn-sm btn-danger" id="exam-submit-btn">Submit Test</button>
        </div>
      </div>

      ${bcText ? `<div class="exam-banner"><span><strong>Trainer Broadcast:</strong> ${esc(bcText)}</span></div>` : ''}
      ${warnText ? `<div class="exam-banner danger"><span><strong>Trainer Warning:</strong> ${esc(warnText)}</span></div>` : ''}
      ${isPaused ? `<div class="exam-banner danger"><span>This assessment is currently <strong>PAUSED</strong> by your trainer. Please wait for resume.</span></div>` : ''}

      <div class="exam-body">
        <div class="exam-main">
          <div class="exam-question-card" style="${isPaused ? 'opacity:0.45;pointer-events:none;' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="badge badge-primary">Question ${examDraft.currentIndex + 1} of ${examDraft.qIds.length}</span>
                <span class="badge badge-neutral">${q ? q.type.toUpperCase() : ''}</span>
                <span class="badge badge-info">${q?.marks || 0} marks</span>
              </div>
              <label class="check-row" style="font-size:12.5px;">
                <input type="checkbox" id="exam-mark-review" ${examDraft.marked[qId] ? 'checked' : ''} />
                Mark for Review
              </label>
            </div>

            <div style="font-size:16px;font-weight:600;line-height:1.55;margin-bottom:20px;">${esc(q?.prompt || '')}</div>

            ${q?.type === 'mcq' ? q.options.map((opt, idx) => `
              <label class="exam-option ${Number(ans) === idx ? 'selected' : ''}">
                <input type="radio" name="exam-mcq" value="${idx}" ${Number(ans) === idx ? 'checked' : ''} />
                <span>${esc(opt)}</span>
              </label>`).join('') : ''}

            ${q?.type === 'multi' ? q.options.map((opt, idx) => {
              const checked = Array.isArray(ans) && ans.map(Number).includes(idx);
              return `<label class="exam-option ${checked ? 'selected' : ''}">
                <input type="checkbox" class="exam-multi" value="${idx}" ${checked ? 'checked' : ''} />
                <span>${esc(opt)}</span>
              </label>`;
            }).join('') : ''}

            ${q?.type === 'coding' ? `
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">Language: <strong>${esc((q.language || 'code').toUpperCase())}</strong></div>
              <textarea id="exam-text-answer" class="form-control code-input" style="min-height:240px;width:100%;" spellcheck="false">${esc(ans ?? '')}</textarea>` : ''}

            ${q?.type === 'short' ? `
              <textarea id="exam-text-answer" class="form-control" style="min-height:160px;width:100%;" placeholder="Write your clear, structured technical explanation here...">${esc(ans ?? '')}</textarea>` : ''}

            <div class="exam-footer">
              <button class="btn btn-secondary" id="exam-prev-btn" ${examDraft.currentIndex === 0 ? 'disabled' : ''}>← Previous</button>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-ghost" id="exam-clear-btn">Clear Answer</button>
                ${examDraft.currentIndex < examDraft.qIds.length - 1
                  ? `<button class="btn btn-primary" id="exam-next-btn">Save &amp; Next →</button>`
                  : `<button class="btn btn-success" id="exam-finish-btn">Review &amp; Submit</button>`}
              </div>
            </div>
          </div>
        </div>

        <aside class="exam-sidebar">
          <div>
            <div style="font-weight:700;font-size:13.5px;margin-bottom:10px;">Question Palette</div>
            <div class="palette-grid">
              ${examDraft.qIds.map((id, i) => {
                const v = examDraft.answers[id];
                const answered = v !== undefined && v !== null && String(v).trim() !== '' && (!Array.isArray(v) || v.length > 0);
                const cls = examDraft.marked[id] ? 'marked' : answered ? 'answered' : '';
                return `<button class="palette-btn ${cls} ${i === examDraft.currentIndex ? 'current' : ''}" data-exam-jump="${i}">${i + 1}</button>`;
              }).join('')}
            </div>
          </div>

          <div style="font-size:12px;color:var(--text-secondary);display:flex;flex-direction:column;gap:6px;border-top:1px solid var(--border);padding-top:12px;">
            <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#0d9488;margin-right:6px;"></span>Answered (${countAnswered()})</div>
            <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#f59e0b;margin-right:6px;"></span>Marked for Review (${Object.values(examDraft.marked).filter(Boolean).length})</div>
            <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;border:1.5px solid #cbd5e1;margin-right:6px;"></span>Unanswered</div>
          </div>

          <div style="margin-top:auto;padding:12px;border-radius:9px;background:#f8fafc;border:1px solid var(--border);font-size:12px;color:var(--text-secondary);">
            <strong style="display:block;margin-bottom:4px;color:var(--text);">${UI().icon('shield')} Proctoring Active</strong>
            Switching tabs logs an instant alert to your trainer’s live monitoring dashboard.
          </div>
          <button class="btn btn-sm btn-ghost" id="exam-exit-btn">Exit without submitting</button>
        </aside>
      </div>
    `;

    // Wire overlay controls
    overlay.querySelectorAll('input[name="exam-mcq"]').forEach((el) => {
      el.addEventListener('change', () => {
        examDraft.answers[qId] = Number(el.value);
        renderExamOverlay();
      });
    });

    overlay.querySelectorAll('.exam-multi').forEach((el) => {
      el.addEventListener('change', () => {
        const selected = Array.from(overlay.querySelectorAll('.exam-multi:checked')).map((c) => Number(c.value));
        examDraft.answers[qId] = selected;
        el.closest('.exam-option')?.classList.toggle('selected', el.checked);
      });
    });

    const textEl = document.getElementById('exam-text-answer');
    if (textEl) {
      textEl.addEventListener('input', () => {
        examDraft.answers[qId] = textEl.value;
      });
    }

    document.getElementById('exam-mark-review')?.addEventListener('change', (e) => {
      examDraft.marked[qId] = e.target.checked;
      renderExamOverlay();
    });

    document.getElementById('exam-clear-btn')?.addEventListener('click', () => {
      delete examDraft.answers[qId];
      renderExamOverlay();
    });

    document.getElementById('exam-prev-btn')?.addEventListener('click', () => {
      if (examDraft.currentIndex > 0) {
        examDraft.currentIndex -= 1;
        renderExamOverlay();
      }
    });

    document.getElementById('exam-next-btn')?.addEventListener('click', () => {
      if (examDraft.currentIndex < examDraft.qIds.length - 1) {
        examDraft.currentIndex += 1;
        renderExamOverlay();
      }
    });

    overlay.querySelectorAll('[data-exam-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        examDraft.currentIndex = Number(btn.getAttribute('data-exam-jump'));
        renderExamOverlay();
      });
    });

    document.getElementById('exam-sim-tab-btn')?.addEventListener('click', () => triggerViolation('Tab Switch (Demo)'));
    document.getElementById('exam-submit-btn')?.addEventListener('click', () => {
      if (confirm(`Submit assessment now? You have answered ${countAnswered()} of ${examDraft.qIds.length} questions.`)) finishExam();
    });
    document.getElementById('exam-finish-btn')?.addEventListener('click', () => {
      if (confirm(`Submit assessment now? You have answered ${countAnswered()} of ${examDraft.qIds.length} questions.`)) finishExam();
    });
    document.getElementById('exam-exit-btn')?.addEventListener('click', () => {
      if (confirm('Exit exam window? Your progress remains in the session until submitted.')) closeExamCleanup();
    });
  }

  return {
    startExam,
    startExamByCode,
    refreshExamIfActive() {
      if (!examDraft) return;
      const session = S().getSession(examDraft.sessionId);
      const part = session?.participants.find((p) => String(p.studentId) === String(examDraft.studentId));
      const sig = `${session?.status}|${session?.broadcastMessage || ''}|${part?.status}|${part?.warning || ''}|${part?.tabSwitches || 0}`;
      // Only re-render the exam overlay when trainer state or alerts actually change
      // so typing inside coding/short-answer boxes is never interrupted.
      if (sig !== lastOverlaySig) {
        renderExamOverlay();
      }
    },
    render(route) {
      if (route === 'student-results') return renderResults();
      return renderDashboard();
    },
  };
})();
