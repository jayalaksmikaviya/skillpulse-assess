/* ============================================================================
   SkillPulse Assess — Trainer Portal Views
   Dashboard · Assessments · Host & Assign · Live Monitor · Evaluate
   Question Bank · Departments & Students · Reports & Analytics
   ============================================================================ */

window.AppTrainerViews = (function () {
  const S = () => window.AppStore;
  const UI = () => window.AppUI;
  const esc = (v) => window.AppStore.escapeHtml(v);

  // Local view filters
  const filters = {
    assessmentDept: 'all',
    assessmentStatus: 'all',
    questionDept: 'all',
    questionType: 'all',
    evalStatus: 'all',
    evalDept: 'all',
    studentDept: 'all',
    monitorMode: 'grid',
    selectedSubId: null,
  };

  function getDeptStats(deptId) {
    const st = S().getState();
    const students = st.students.filter((x) => x.departmentId === deptId);
    const assessments = st.assessments.filter((x) => x.departmentId === deptId);
    const sessions = st.sessions.filter((x) => x.departmentId === deptId);
    const questions = st.questions.filter((x) => x.departmentId === deptId);
    const avgScore = students.length
      ? Math.round(students.reduce((sum, x) => sum + Number(x.avgScore || 0), 0) / students.length)
      : 0;
    const liveCount = sessions.filter((x) => x.status === 'Live').length;
    return { students, assessments, sessions, questions, avgScore, liveCount };
  }

  function renderDeptChipBar(activeDept, actionAttr) {
    const depts = S().getState().departments;
    const chips = [
      `<button class="chip ${activeDept === 'all' ? 'active' : ''}" ${actionAttr}="all">All 12</button>`,
      ...depts.map((d) => `
        <button class="chip ${activeDept === d.id ? 'active' : ''}" ${actionAttr}="${d.id}">
          <span class="dept-dot" style="background:${d.color};"></span>${esc(d.name)}
        </button>`),
    ];
    return `<div class="dept-chip-bar">${chips.join('')}</div>`;
  }

  // ==========================================================================
  // 1. DASHBOARD
  // ==========================================================================
  function renderDashboard(searchQuery = '') {
    const st = S().getState();
    const liveSessions = st.sessions.filter((s) => s.status === 'Live');
    const onlineStudents = liveSessions.reduce(
      (sum, s) => sum + s.participants.filter((p) => ['In Progress', 'Flagged'].includes(p.status)).length,
      0
    );
    const flaggedCount = liveSessions.reduce(
      (sum, s) => sum + s.participants.filter((p) => p.status === 'Flagged').length,
      0
    );
    const pendingEval = st.submissions.filter((x) => x.status === 'Pending Review').length;
    const gradedSubs = st.submissions.filter((x) => x.status === 'Graded');
    const passCount = gradedSubs.filter((x) => x.totalMarks > 0 && ((x.autoScore + x.manualScore) / x.totalMarks) >= 0.6).length;
    const passRate = gradedSubs.length ? Math.round((passCount / gradedSubs.length) * 100) : 0;

    const deptBars = st.departments
      .map((d) => {
        const stats = getDeptStats(d.id);
        return { label: d.name, value: stats.avgScore, color: d.color, display: `${stats.avgScore}%` };
      })
      .sort((a, b) => b.value - a.value);

    const q = searchQuery.trim().toLowerCase();
    const filteredLive = liveSessions.filter((s) =>
      !q || s.title.toLowerCase().includes(q) || s.joinCode.toLowerCase().includes(q) || (S().getDept(s.departmentId)?.name || '').toLowerCase().includes(q)
    );

    const alertStrip = flaggedCount > 0
      ? `<div class="alert-strip">
          <div class="alert-strip-left">
            <span class="pulse-dot red"></span>
            <div><strong>${flaggedCount} student${flaggedCount > 1 ? 's' : ''} flagged</strong> for tab-switching or focus loss during live assessments.</div>
          </div>
          <button class="btn btn-sm btn-danger" data-nav="monitor">${UI().icon('monitor')} Open Live Monitor</button>
        </div>`
      : `<div class="alert-strip live-teal">
          <div class="alert-strip-left">
            <span class="pulse-dot green"></span>
            <div>All <strong>${onlineStudents} active students</strong> across <strong>${liveSessions.length} live sessions</strong> are within normal integrity thresholds.</div>
          </div>
          <button class="btn btn-sm btn-success" data-nav="monitor">${UI().icon('monitor')} View Live Monitor</button>
        </div>`;

    return `
      ${alertStrip}

      <div class="grid grid-kpi">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Live Hosted Sessions</span>
            <span class="kpi-icon teal">${UI().icon('radio')}</span>
          </div>
          <div class="kpi-value">${liveSessions.length}</div>
          <div class="kpi-meta"><span class="pulse-dot green"></span> ${onlineStudents} students testing right now</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Pending Evaluations</span>
            <span class="kpi-icon amber">${UI().icon('checkSquare')}</span>
          </div>
          <div class="kpi-value">${pendingEval}</div>
          <div class="kpi-meta">Coding &amp; scenario answers awaiting marks</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Institute Pass Rate</span>
            <span class="kpi-icon blue">${UI().icon('award')}</span>
          </div>
          <div class="kpi-value">${passRate}%</div>
          <div class="kpi-meta">Across ${gradedSubs.length} evaluated submissions</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Departments Covered</span>
            <span class="kpi-icon slate">${UI().icon('layers')}</span>
          </div>
          <div class="kpi-value">${st.departments.length}</div>
          <div class="kpi-meta">${st.students.length} enrolled students · ${st.questions.length} questions</div>
        </div>
      </div>

      <div class="page-toolbar">
        <div style="font-weight:700;font-size:15px;">Quick Actions</div>
        <div class="toolbar-group">
          <button class="btn btn-primary" data-action="open-assessment-modal">${UI().icon('plus')} Create Assessment</button>
          <button class="btn btn-success" data-action="open-host-modal">${UI().icon('radio')} Host Live Test</button>
          <button class="btn btn-secondary" data-nav="evaluate">${UI().icon('checkSquare')} Grade Queue (${pendingEval})</button>
          <button class="btn btn-secondary" data-action="export-csv">${UI().icon('download')} Export CSV</button>
        </div>
      </div>

      <div class="grid grid-2-1 mb-20">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Live &amp; Active Hosted Tests</h3>
              <p class="card-subtitle">Monitor progress, broadcast instructions, or jump straight into proctoring</p>
            </div>
            <button class="btn btn-sm btn-secondary" data-nav="host">Manage All</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Session / Assessment</th>
                  <th>Department</th>
                  <th>Join Code</th>
                  <th>Progress</th>
                  <th>Alerts</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${filteredLive.length ? filteredLive.map((s) => {
                  const total = s.participants.length || 1;
                  const done = s.participants.filter((p) => ['Submitted', 'Force-Ended'].includes(p.status)).length;
                  const flags = s.participants.filter((p) => p.status === 'Flagged').length;
                  const avgPct = Math.round(s.participants.reduce((acc, p) => acc + (p.answeredCount / (p.totalQ || 1)) * 100, 0) / total);
                  return `<tr>
                    <td>
                      <div class="table-user-name">${esc(s.title)}</div>
                      <div class="table-user-sub">${esc(s.batch)} · ${esc(s.mode)} · Host: ${esc(s.hostName)}</div>
                    </td>
                    <td>${UI().deptPill(s.departmentId)}</td>
                    <td><span class="join-code">${esc(s.joinCode)}</span></td>
                    <td style="min-width:130px;">
                      <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px;">
                        <span>${done}/${total} submitted</span><strong>${avgPct}%</strong>
                      </div>
                      <div class="progress"><div class="progress-fill ${flags ? 'warning' : 'success'}" style="width:${avgPct}%"></div></div>
                    </td>
                    <td>${flags ? `<span class="badge badge-danger">${flags} flagged</span>` : `<span class="badge badge-success">Clean</span>`}</td>
                    <td style="text-align:right;">
                      <button class="btn btn-sm btn-primary" data-monitor-session="${s.id}">Monitor</button>
                    </td>
                  </tr>`;
                }).join('') : `<tr><td colspan="6" class="empty-state">No live sessions match your search.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Live Activity Feed</h3>
              <p class="card-subtitle">Real-time student &amp; trainer events</p>
            </div>
            <button class="btn btn-xs btn-ghost" data-nav="monitor">View all</button>
          </div>
          <div class="card-body" style="padding-top:8px;padding-bottom:8px;">
            <div class="activity-list">
              ${st.activity.slice(0, 7).map((a) => `
                <div class="activity-item">
                  <span class="activity-dot ${a.type || 'info'}"></span>
                  <div>
                    <div class="activity-text">${esc(a.text)}</div>
                    <div class="activity-time">${S().timeAgo(a.time)}</div>
                  </div>
                </div>`).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Average Score Across All 12 Departments</h3>
            <p class="card-subtitle">Click Reports &amp; Analytics for pass/fail breakdown and CSV export</p>
          </div>
          <button class="btn btn-sm btn-secondary" data-nav="reports">${UI().icon('barChart')} Full Reports</button>
        </div>
        <div class="card-body">
          <div class="grid grid-2" style="gap:0 36px;">
            <div>${UI().horizontalBars(deptBars.slice(0, 6))}</div>
            <div>${UI().horizontalBars(deptBars.slice(6, 12))}</div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 2. ASSESSMENTS (LIST + CREATE / EDIT)
  // ==========================================================================
  function renderAssessments(searchQuery = '') {
    const st = S().getState();
    const q = searchQuery.trim().toLowerCase();
    const list = st.assessments.filter((a) => {
      if (filters.assessmentDept !== 'all' && a.departmentId !== filters.assessmentDept) return false;
      if (filters.assessmentStatus !== 'all' && a.status !== filters.assessmentStatus) return false;
      if (q && !a.title.toLowerCase().includes(q) && !(S().getDept(a.departmentId)?.name || '').toLowerCase().includes(q)) return false;
      return true;
    });

    return `
      <div class="page-toolbar">
        <div class="toolbar-group">
          <select class="filter-select" data-filter="assessmentDept">${UI().deptOptions(filters.assessmentDept, true)}</select>
          <select class="filter-select" data-filter="assessmentStatus">
            <option value="all"${filters.assessmentStatus === 'all' ? ' selected' : ''}>All Statuses</option>
            <option value="Published"${filters.assessmentStatus === 'Published' ? ' selected' : ''}>Published</option>
            <option value="Draft"${filters.assessmentStatus === 'Draft' ? ' selected' : ''}>Draft</option>
          </select>
        </div>
        <button class="btn btn-primary" data-action="open-assessment-modal">${UI().icon('plus')} Create Assessment</button>
      </div>

      ${renderDeptChipBar(filters.assessmentDept, 'data-chip-assess-dept')}

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Assessment</th>
                <th>Department</th>
                <th>Questions / Marks</th>
                <th>Duration &amp; Pass</th>
                <th>Proctoring</th>
                <th>Status</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${list.length ? list.map((a) => {
                const marks = S().getAssessmentMarks(a);
                const proc = a.proctoring || {};
                return `<tr>
                  <td>
                    <div class="table-user-name">${esc(a.title)}</div>
                    <div class="table-user-sub">${esc(a.difficulty)} · By ${esc(a.createdBy)} · ${esc(a.createdAt)}</div>
                  </td>
                  <td>${UI().deptPill(a.departmentId)}</td>
                  <td><strong>${a.questionIds.length}</strong> Qs · <span class="mono">${marks}</span> marks</td>
                  <td>${a.durationMin} min · Pass ${a.passingScore}%</td>
                  <td>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;">
                      ${proc.fullscreen ? '<span class="badge badge-info">Fullscreen</span>' : ''}
                      <span class="badge badge-neutral">Max ${proc.maxTabSwitches || 3} tabs</span>
                      ${proc.blockCopyPaste ? '<span class="badge badge-warning">No Copy</span>' : ''}
                    </div>
                  </td>
                  <td>${UI().statusBadge(a.status)}</td>
                  <td style="text-align:right;white-space:nowrap;">
                    <button class="btn btn-xs btn-success" data-host-assessment="${a.id}" title="Host live or assign">${UI().icon('radio')} Host</button>
                    <button class="btn btn-xs btn-secondary" data-edit-assessment="${a.id}" title="Edit">${UI().icon('edit')}</button>
                    <button class="btn btn-xs btn-secondary" data-dup-assessment="${a.id}" title="Duplicate">${UI().icon('copy')}</button>
                    <button class="btn btn-xs btn-ghost" data-toggle-assessment="${a.id}">${a.status === 'Published' ? 'Unpublish' : 'Publish'}</button>
                    <button class="btn btn-xs btn-soft-danger" data-del-assessment="${a.id}" title="Delete">${UI().icon('trash')}</button>
                  </td>
                </tr>`;
              }).join('') : `<tr><td colspan="7" class="empty-state"><h3>No assessments found</h3><p>Try clearing filters or create a new technical assessment.</p></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 3. HOST & ASSIGN
  // ==========================================================================
  function renderHost(searchQuery = '') {
    const st = S().getState();
    const q = searchQuery.trim().toLowerCase();
    const sessions = st.sessions.filter((s) =>
      !q || s.title.toLowerCase().includes(q) || s.joinCode.toLowerCase().includes(q) || (S().getDept(s.departmentId)?.name || '').toLowerCase().includes(q)
    );

    return `
      <div class="page-toolbar">
        <div>
          <h2 style="margin:0;font-size:16px;">Hosted Live Sessions &amp; Assignments</h2>
          <p style="margin:2px 0 0;font-size:12.5px;color:var(--text-muted);">Launch live proctored tests with shareable Join Codes, assign batches, broadcast hints, and control timing.</p>
        </div>
        <button class="btn btn-success" data-action="open-host-modal">${UI().icon('radio')} Host / Assign Assessment</button>
      </div>

      <div class="grid grid-2 mb-20">
        ${sessions.map((s) => {
          const as = S().getAssessment(s.assessmentId);
          const done = s.participants.filter((p) => ['Submitted', 'Force-Ended'].includes(p.status)).length;
          const active = s.participants.filter((p) => ['In Progress', 'Flagged'].includes(p.status)).length;
          const flagged = s.participants.filter((p) => p.status === 'Flagged').length;
          return `
            <div class="card">
              <div class="card-header">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                    ${UI().statusBadge(s.status)}
                    ${UI().deptPill(s.departmentId)}
                    <span class="badge badge-neutral">${esc(s.mode)}</span>
                  </div>
                  <h3 class="card-title">${esc(s.title)}</h3>
                  <p class="card-subtitle">${esc(as?.title || '')} · Batch: ${esc(s.batch)} · Host: ${esc(s.hostName)}</p>
                </div>
                <div style="text-align:right;">
                  <div class="join-code">${esc(s.joinCode)}</div>
                  <div style="margin-top:4px;">
                    <button class="btn btn-xs btn-ghost" data-copy-code="${esc(s.joinCode)}">${UI().icon('copy')} Copy Code</button>
                  </div>
                </div>
              </div>
              <div class="card-body">
                <div class="monitor-metrics mb-16" style="grid-template-columns:repeat(4,1fr);">
                  <div><div class="monitor-metric-label">Assigned</div><div class="monitor-metric-val">${s.participants.length}</div></div>
                  <div><div class="monitor-metric-label">Active Now</div><div class="monitor-metric-val" style="color:var(--primary);">${active}</div></div>
                  <div><div class="monitor-metric-label">Submitted</div><div class="monitor-metric-val" style="color:var(--success);">${done}</div></div>
                  <div><div class="monitor-metric-label">Flagged</div><div class="monitor-metric-val" style="color:${flagged ? 'var(--danger)' : 'var(--text-muted)'};">${flagged}</div></div>
                </div>
                ${s.broadcastMessage ? `<div style="font-size:12.5px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af;padding:8px 10px;border-radius:8px;margin-bottom:12px;"><strong>Broadcast:</strong> ${esc(s.broadcastMessage)}</div>` : ''}
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button class="btn btn-sm btn-primary" data-monitor-session="${s.id}">${UI().icon('monitor')} Live Monitor</button>
                  ${s.status === 'Live' ? `
                    <button class="btn btn-sm btn-secondary" data-session-extend="${s.id}" data-mins="5">+5m All</button>
                    <button class="btn btn-sm btn-secondary" data-session-broadcast="${s.id}">${UI().icon('send')} Broadcast</button>
                    <button class="btn btn-sm btn-soft-warning" data-session-status="${s.id}" data-next="Paused">${UI().icon('pause')} Pause</button>
                    <button class="btn btn-sm btn-soft-danger" data-session-status="${s.id}" data-next="Ended">End &amp; Lock</button>
                  ` : s.status === 'Paused' || s.status === 'Scheduled' ? `
                    <button class="btn btn-sm btn-success" data-session-status="${s.id}" data-next="Live">${UI().icon('play')} Start / Resume</button>
                    <button class="btn btn-sm btn-soft-danger" data-session-status="${s.id}" data-next="Ended">End</button>
                  ` : `
                    <button class="btn btn-sm btn-secondary" data-nav="evaluate">${UI().icon('checkSquare')} Evaluate Submissions</button>
                  `}
                </div>
              </div>
            </div>`;
        }).join('')}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">How Student Hosting Works (Live Demo)</h3>
            <p class="card-subtitle">You can test both Trainer and Student sides right now inside this app — or open a second browser tab!</p>
          </div>
        </div>
        <div class="card-body">
          <ol style="margin:0;padding-left:18px;font-size:13px;color:var(--text-secondary);line-height:1.8;">
            <li>Click <strong>Host / Assign Assessment</strong> above to generate a live session Join Code (e.g., <code>JFS482</code>).</li>
            <li>Click <strong>Student</strong> in the top-right role switcher (or open this <code>index.html</code> in another browser tab).</li>
            <li>Enter the Join Code and launch the proctored test. Switch browser tabs while testing to trigger a real-time <strong>Tab-Switch Alert</strong> back on the Trainer’s <strong>Live Monitor</strong>.</li>
          </ol>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 4. LIVE MONITOR CONSOLE
  // ==========================================================================
  function renderMonitor() {
    const st = S().getState();
    const sessions = st.sessions;
    let session = sessions.find((s) => s.id === st.ui.selectedSessionId) || sessions.find((s) => s.status === 'Live') || sessions[0];
    if (!session) {
      return `<div class="empty-state"><h3>No hosted sessions yet</h3><button class="btn btn-primary" data-action="open-host-modal">Host Your First Test</button></div>`;
    }

    const activeCount = session.participants.filter((p) => ['In Progress', 'Flagged'].includes(p.status)).length;
    const flaggedCount = session.participants.filter((p) => p.status === 'Flagged').length;
    const doneCount = session.participants.filter((p) => ['Submitted', 'Force-Ended'].includes(p.status)).length;
    const sessionLogs = st.activity.filter((a) => !a.sessionId || a.sessionId === session.id).slice(0, 10);

    const participantCards = session.participants.map((p) => {
      const stu = S().getStudent(p.studentId);
      const pct = Math.round((p.answeredCount / (p.totalQ || 1)) * 100);
      const cardCls = p.status === 'Flagged' ? 'flagged' : p.status === 'Paused' ? 'paused' : p.status === 'Submitted' ? 'submitted' : '';
      const intCls = p.integrity >= 85 ? 'integrity-high' : p.integrity >= 65 ? 'integrity-mid' : 'integrity-low';
      return `
        <div class="monitor-card ${cardCls}">
          <div class="monitor-card-head">
            <div class="table-user">
              ${UI().avatar(stu?.name, stu?.avatarColor)}
              <div>
                <div class="table-user-name">${esc(stu?.name || p.studentId)}</div>
                <div class="table-user-sub">${esc(stu?.batch || '')} · Seen ${S().timeAgo(p.lastHeartbeat)}</div>
              </div>
            </div>
            ${UI().statusBadge(p.status)}
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
              <span>Question <strong>${p.currentQ}/${p.totalQ}</strong> (${p.answeredCount} answered)</span>
              <strong>${pct}%</strong>
            </div>
            <div class="progress"><div class="progress-fill ${p.status === 'Flagged' ? 'danger' : p.status === 'Submitted' ? 'success' : ''}" style="width:${pct}%"></div></div>
          </div>

          <div class="monitor-metrics">
            <div>
              <div class="monitor-metric-label">Time Left</div>
              <div class="monitor-metric-val mono">${S().formatDuration(p.remainingSec)}</div>
            </div>
            <div>
              <div class="monitor-metric-label">Tab Switches</div>
              <div class="monitor-metric-val" style="color:${p.tabSwitches >= 2 ? 'var(--danger)' : p.tabSwitches === 1 ? 'var(--warning)' : 'var(--success)'};">${p.tabSwitches}</div>
            </div>
            <div>
              <div class="monitor-metric-label">Integrity</div>
              <div class="monitor-metric-val integrity-pill ${intCls}">${p.integrity}%</div>
            </div>
          </div>

          ${p.warning ? `<div style="font-size:11.5px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:6px 8px;">${esc(p.warning)}</div>` : ''}

          <div class="monitor-actions">
            ${!['Submitted', 'Force-Ended'].includes(p.status) ? `
              <button class="btn btn-xs btn-secondary" data-mon-action="warn" data-session="${session.id}" data-student="${p.studentId}">Warn</button>
              <button class="btn btn-xs btn-secondary" data-mon-action="extend" data-session="${session.id}" data-student="${p.studentId}">+5m</button>
              ${p.status === 'Paused'
                ? `<button class="btn btn-xs btn-soft-success" data-mon-action="resume" data-session="${session.id}" data-student="${p.studentId}">Resume</button>`
                : `<button class="btn btn-xs btn-soft-warning" data-mon-action="pause" data-session="${session.id}" data-student="${p.studentId}">Pause</button>`}
              ${p.status === 'Flagged'
                ? `<button class="btn btn-xs btn-soft-success" data-mon-action="clear-flag" data-session="${session.id}" data-student="${p.studentId}">Clear Flag</button>`
                : `<button class="btn btn-xs btn-ghost" data-mon-action="flag" data-session="${session.id}" data-student="${p.studentId}">Flag</button>`}
              <button class="btn btn-xs btn-soft-danger" data-mon-action="force-submit" data-session="${session.id}" data-student="${p.studentId}">Force End</button>
            ` : `<span style="font-size:12px;color:var(--text-muted);">Completed · <button class="btn btn-xs btn-ghost" data-nav="evaluate">Review Grade</button></span>`}
          </div>
        </div>`;
    }).join('');

    const participantRows = session.participants.map((p) => {
      const stu = S().getStudent(p.studentId);
      const pct = Math.round((p.answeredCount / (p.totalQ || 1)) * 100);
      const intCls = p.integrity >= 85 ? 'integrity-high' : p.integrity >= 65 ? 'integrity-mid' : 'integrity-low';
      return `<tr>
        <td>
          <div class="table-user">
            ${UI().avatar(stu?.name, stu?.avatarColor)}
            <div><div class="table-user-name">${esc(stu?.name)}</div><div class="table-user-sub">${esc(stu?.email)}</div></div>
          </div>
        </td>
        <td>${UI().statusBadge(p.status)}</td>
        <td>Q${p.currentQ}/${p.totalQ} (${pct}%)</td>
        <td class="mono"><strong>${S().formatDuration(p.remainingSec)}</strong></td>
        <td>${p.tabSwitches} ${p.fullscreen ? '· FS On' : '· FS Off'}</td>
        <td><span class="integrity-pill ${intCls}">${p.integrity}%</span></td>
        <td style="text-align:right;white-space:nowrap;">
          ${!['Submitted', 'Force-Ended'].includes(p.status) ? `
            <button class="btn btn-xs btn-secondary" data-mon-action="warn" data-session="${session.id}" data-student="${p.studentId}">Warn</button>
            <button class="btn btn-xs btn-secondary" data-mon-action="extend" data-session="${session.id}" data-student="${p.studentId}">+5m</button>
            <button class="btn btn-xs btn-soft-danger" data-mon-action="force-submit" data-session="${session.id}" data-student="${p.studentId}">End</button>
          ` : '<span class="badge badge-neutral">Done</span>'}
        </td>
      </tr>`;
    }).join('');

    return `
      <div class="page-toolbar">
        <div class="toolbar-group">
          <select class="filter-select" id="monitor-session-select" style="min-width:260px;font-weight:600;">
            ${sessions.map((s) => `<option value="${s.id}"${s.id === session.id ? ' selected' : ''}>[${s.status}] ${esc(s.joinCode)} — ${esc(s.title)}</option>`).join('')}
          </select>
          <label class="check-row" style="font-size:12.5px;background:#fff;border:1px solid var(--border);padding:6px 10px;border-radius:8px;">
            <input type="checkbox" id="toggle-live-sim" ${st.ui.liveSimEnabled ? 'checked' : ''} />
            Live Simulation Tick
          </label>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-sm ${filters.monitorMode === 'grid' ? 'btn-primary' : 'btn-secondary'}" data-monitor-mode="grid">Cards</button>
          <button class="btn btn-sm ${filters.monitorMode === 'table' ? 'btn-primary' : 'btn-secondary'}" data-monitor-mode="table">Table</button>
          <button class="btn btn-sm btn-secondary" data-session-broadcast="${session.id}">${UI().icon('send')} Broadcast</button>
          <button class="btn btn-sm btn-secondary" data-session-extend="${session.id}" data-mins="5">+5m All</button>
          ${session.status === 'Live'
            ? `<button class="btn btn-sm btn-danger" data-session-status="${session.id}" data-next="Ended">End Session</button>`
            : `<button class="btn btn-sm btn-success" data-session-status="${session.id}" data-next="Live">Reopen</button>`}
        </div>
      </div>

      <div class="session-hero">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${UI().statusBadge(session.status)}
            <span style="font-size:12px;color:#cbd5e1;">${esc(session.mode)} · Host: ${esc(session.hostName)}</span>
          </div>
          <h2>${esc(session.title)}</h2>
          <div class="session-hero-meta">
            <span>${esc(S().getDept(session.departmentId)?.name || '')}</span>
            <span>·</span>
            <span><strong>${activeCount}</strong> active</span>
            <span>·</span>
            <span><strong>${doneCount}/${session.participants.length}</strong> submitted</span>
            <span>·</span>
            <span style="color:${flaggedCount ? '#fca5a5' : '#6ee7b7'};"><strong>${flaggedCount}</strong> flagged</span>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="session-hero-code">
            <div class="lbl">Join Code</div>
            <div class="code">${esc(session.joinCode)}</div>
          </div>
          <button class="btn btn-secondary btn-sm" data-copy-code="${esc(session.joinCode)}">${UI().icon('copy')} Copy</button>
        </div>
      </div>

      ${session.broadcastMessage ? `
        <div class="alert-strip live-teal" style="margin-bottom:16px;">
          <div class="alert-strip-left">${UI().icon('send')} <div><strong>Active Broadcast:</strong> ${esc(session.broadcastMessage)}</div></div>
          <button class="btn btn-xs btn-secondary" data-clear-broadcast="${session.id}">Clear</button>
        </div>` : ''}

      <div class="grid grid-2-1">
        <div>
          ${filters.monitorMode === 'grid'
            ? `<div class="grid grid-monitor">${participantCards}</div>`
            : `<div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Status</th><th>Progress</th><th>Remaining</th><th>Proctoring</th><th>Integrity</th><th style="text-align:right;">Actions</th></tr></thead><tbody>${participantRows}</tbody></table></div></div>`}
        </div>

        <div class="card" style="align-self:start;">
          <div class="card-header">
            <div>
              <h3 class="card-title">Session Event Stream</h3>
              <p class="card-subtitle">Heartbeats, warnings &amp; integrity flags</p>
            </div>
          </div>
          <div class="card-body" style="padding-top:8px;padding-bottom:8px;">
            <div class="activity-list">
              ${sessionLogs.map((a) => `
                <div class="activity-item">
                  <span class="activity-dot ${a.type || 'info'}"></span>
                  <div>
                    <div class="activity-text" style="font-size:12.5px;">${esc(a.text)}</div>
                    <div class="activity-time">${S().timeAgo(a.time)}</div>
                  </div>
                </div>`).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 5. EVALUATE & GRADING WORKBENCH
  // ==========================================================================
  function renderEvaluate(searchQuery = '') {
    const st = S().getState();
    const q = searchQuery.trim().toLowerCase();
    const subs = st.submissions.filter((sub) => {
      if (filters.evalStatus !== 'all' && sub.status !== filters.evalStatus) return false;
      if (filters.evalDept !== 'all' && sub.departmentId !== filters.evalDept) return false;
      const stu = S().getStudent(sub.studentId);
      const as = S().getAssessment(sub.assessmentId);
      if (q && !(stu?.name || '').toLowerCase().includes(q) && !(as?.title || '').toLowerCase().includes(q)) return false;
      return true;
    });

    let activeSub = subs.find((x) => x.id === filters.selectedSubId) || subs[0] || null;
    if (activeSub) filters.selectedSubId = activeSub.id;

    let detailHtml = `<div class="card"><div class="empty-state"><h3>No submissions match filter</h3><p>Adjust filters or wait for students to submit tests.</p></div></div>`;
    if (activeSub) {
      const stu = S().getStudent(activeSub.studentId);
      const as = S().getAssessment(activeSub.assessmentId);
      const totalObtained = Number(activeSub.autoScore || 0) + Number(activeSub.manualScore || 0);
      const pct = activeSub.totalMarks ? Math.round((totalObtained / activeSub.totalMarks) * 100) : 0;

      const qBlocks = (as?.questionIds || []).map((qid, i) => {
        const question = S().getQuestion(qid);
        if (!question) return '';
        const ans = activeSub.answers?.[qid];
        const isManual = question.type === 'coding' || question.type === 'short';
        const isCorrect =
          question.type === 'mcq' ? Number(ans) === Number(question.correctIndex) :
          question.type === 'multi' ? Array.isArray(ans) && [...ans].sort().join(',') === [...(question.correctIndices || [])].sort().join(',') :
          false;
        const mg = activeSub.manualGrades?.[qid] || { marks: 0, comment: '' };

        return `
          <div class="question-builder-card">
            <div class="question-builder-head">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>Q${i + 1}.</strong>
                <span class="badge badge-neutral">${question.type.toUpperCase()}</span>
                <span class="badge badge-primary">${question.marks} marks</span>
              </div>
              ${!isManual ? (isCorrect ? `<span class="badge badge-success">Auto: ${question.marks}/${question.marks}</span>` : `<span class="badge badge-danger">Auto: 0/${question.marks}</span>`) : `<span class="badge badge-warning">Manual Grading</span>`}
            </div>
            <div style="font-size:13.5px;font-weight:500;margin-bottom:8px;">${esc(question.prompt)}</div>

            ${question.type === 'mcq' ? `
              <div style="font-size:12.5px;color:var(--text-secondary);">
                Student chose: <strong>${ans !== undefined ? esc(question.options?.[ans] || ans) : 'No answer'}</strong><br/>
                Correct answer: <strong style="color:var(--success);">${esc(question.options?.[question.correctIndex] || '')}</strong>
              </div>` : ''}

            ${question.type === 'multi' ? `
              <div style="font-size:12.5px;color:var(--text-secondary);">
                Selected: <strong>${Array.isArray(ans) && ans.length ? ans.map((idx) => esc(question.options?.[idx] || idx)).join(' | ') : 'None'}</strong><br/>
                Expected: <strong style="color:var(--success);">${(question.correctIndices || []).map((idx) => esc(question.options?.[idx] || idx)).join(' | ')}</strong>
              </div>` : ''}

            ${isManual ? `
              ${question.rubric ? `<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;"><strong>Rubric:</strong> ${esc(question.rubric)}</div>` : ''}
              <div class="${question.type === 'coding' ? 'code-block' : ''}" style="${question.type === 'short' ? 'background:#f8fafc;border:1px solid var(--border);padding:10px 12px;border-radius:8px;font-size:13px;margin:6px 0;' : ''}">${esc(ans || '(No response submitted)')}</div>
              <div class="form-grid mt-12">
                <div class="form-group">
                  <label class="form-label">Marks Awarded (0–${question.marks})</label>
                  <input type="number" class="form-control eval-mark-input" data-qid="${qid}" min="0" max="${question.marks}" value="${mg.marks || 0}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Trainer Feedback</label>
                  <input type="text" class="form-control eval-comment-input" data-qid="${qid}" value="${esc(mg.comment || '')}" placeholder="Specific feedback on code/explanation..." />
                </div>
              </div>` : ''}
          </div>`;
      }).join('');

      detailHtml = `
        <div class="card">
          <div class="card-header">
            <div class="table-user">
              ${UI().avatar(stu?.name, stu?.avatarColor)}
              <div>
                <h3 class="card-title">${esc(stu?.name)} — ${esc(as?.title || '')}</h3>
                <p class="card-subtitle">${UI().deptPill(activeSub.departmentId)} · Submitted ${S().timeAgo(activeSub.submittedAt)} · Tab switches: <strong>${activeSub.tabSwitches}</strong> · Integrity: <strong>${activeSub.integrity}%</strong></p>
              </div>
            </div>
            <div style="text-align:right;">
              ${UI().statusBadge(activeSub.status)}
              <div style="font-family:var(--mono);font-size:16px;font-weight:800;margin-top:4px;">${totalObtained}/${activeSub.totalMarks} (${pct}%)</div>
            </div>
          </div>
          <div class="card-body">
            ${qBlocks}
            <div class="form-group mt-16">
              <label class="form-label">Overall Trainer Remarks</label>
              <textarea class="form-control" id="eval-overall-remarks" placeholder="Summarize strengths and next steps for the student...">${esc(activeSub.trainerRemarks || '')}</textarea>
            </div>
          </div>
          <div class="card-footer">
            <div style="font-size:12.5px;color:var(--text-muted);">Auto-graded marks: <strong>${activeSub.autoScore}</strong> · Max possible: <strong>${activeSub.totalMarks}</strong></div>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-secondary" data-save-eval="${activeSub.id}" data-eval-status="Pending Review">Save Draft</button>
              <button class="btn btn-success" data-save-eval="${activeSub.id}" data-eval-status="Graded">${UI().icon('checkSquare')} Publish Grade</button>
            </div>
          </div>
        </div>`;
    }

    return `
      <div class="page-toolbar">
        <div class="toolbar-group">
          <select class="filter-select" data-filter="evalStatus">
            <option value="all"${filters.evalStatus === 'all' ? ' selected' : ''}>All Submissions</option>
            <option value="Pending Review"${filters.evalStatus === 'Pending Review' ? ' selected' : ''}>Pending Review</option>
            <option value="Graded"${filters.evalStatus === 'Graded' ? ' selected' : ''}>Graded</option>
          </select>
          <select class="filter-select" data-filter="evalDept">${UI().deptOptions(filters.evalDept, true)}</select>
        </div>
        <button class="btn btn-secondary" data-action="export-csv">${UI().icon('download')} Export Grades CSV</button>
      </div>

      <div class="grid grid-1-2" style="align-items:start;">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Submissions (${subs.length})</h3></div>
          <div style="max-height:70vh;overflow-y:auto;">
            ${subs.map((sub) => {
              const stu = S().getStudent(sub.studentId);
              const as = S().getAssessment(sub.assessmentId);
              const isSelected = activeSub && activeSub.id === sub.id;
              const tot = Number(sub.autoScore || 0) + Number(sub.manualScore || 0);
              return `<div data-select-sub="${sub.id}" style="padding:12px 16px;border-bottom:1px solid #f1f5f9;cursor:pointer;background:${isSelected ? 'var(--primary-soft)' : '#fff'};border-left:3px solid ${isSelected ? 'var(--primary)' : 'transparent'};">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:3px;">
                  <strong style="font-size:13.5px;">${esc(stu?.name)}</strong>
                  ${UI().statusBadge(sub.status)}
                </div>
                <div style="font-size:12px;color:var(--text-secondary);margin-bottom:4px;">${esc(as?.title || '')}</div>
                <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-muted);">
                  <span>${esc(S().getDept(sub.departmentId)?.short || '')} · ${S().timeAgo(sub.submittedAt)}</span>
                  <span class="mono"><strong>${tot}/${sub.totalMarks}</strong></span>
                </div>
              </div>`;
            }).join('') || '<div class="empty-state">No submissions</div>'}
          </div>
        </div>
        ${detailHtml}
      </div>
    `;
  }

  // ==========================================================================
  // 6. QUESTION BANK
  // ==========================================================================
  function renderQuestions(searchQuery = '') {
    const st = S().getState();
    const q = searchQuery.trim().toLowerCase();
    const list = st.questions.filter((item) => {
      if (filters.questionDept !== 'all' && item.departmentId !== filters.questionDept) return false;
      if (filters.questionType !== 'all' && item.type !== filters.questionType) return false;
      if (q && !item.prompt.toLowerCase().includes(q) && !(S().getDept(item.departmentId)?.name || '').toLowerCase().includes(q)) return false;
      return true;
    });

    return `
      <div class="page-toolbar">
        <div class="toolbar-group">
          <select class="filter-select" data-filter="questionDept">${UI().deptOptions(filters.questionDept, true)}</select>
          <select class="filter-select" data-filter="questionType">
            <option value="all"${filters.questionType === 'all' ? ' selected' : ''}>All Types</option>
            <option value="mcq"${filters.questionType === 'mcq' ? ' selected' : ''}>MCQ (Single)</option>
            <option value="multi"${filters.questionType === 'multi' ? ' selected' : ''}>Multi-Select</option>
            <option value="coding"${filters.questionType === 'coding' ? ' selected' : ''}>Coding / SQL</option>
            <option value="short"${filters.questionType === 'short' ? ' selected' : ''}>Scenario / Short</option>
          </select>
        </div>
        <button class="btn btn-primary" data-action="open-question-modal">${UI().icon('plus')} Add Question</button>
      </div>

      ${renderDeptChipBar(filters.questionDept, 'data-chip-q-dept')}

      <div class="grid grid-2">
        ${list.map((item) => `
          <div class="card">
            <div class="card-body">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                  ${UI().deptPill(item.departmentId)}
                  <span class="badge badge-neutral">${item.type.toUpperCase()}</span>
                  <span class="badge badge-primary">${item.difficulty}</span>
                  <span class="badge badge-info">${item.marks} marks</span>
                </div>
                <button class="btn btn-xs btn-soft-danger" data-del-question="${item.id}" title="Delete">${UI().icon('trash')}</button>
              </div>
              <div style="font-size:13.5px;font-weight:600;color:var(--text);margin-bottom:8px;">${esc(item.prompt)}</div>
              ${item.options ? `<div style="font-size:12.5px;color:var(--text-secondary);">${item.options.map((opt, idx) => {
                const ok = item.type === 'mcq' ? idx === item.correctIndex : (item.correctIndices || []).includes(idx);
                return `<div style="padding:3px 0;${ok ? 'color:var(--success);font-weight:600;' : ''}">${ok ? '✓ ' : '• '}${esc(opt)}</div>`;
              }).join('')}</div>` : ''}
              ${item.starterCode ? `<div class="code-block" style="font-size:11.5px;">${esc(item.starterCode)}</div>` : ''}
              ${item.rubric ? `<div style="font-size:12px;color:var(--text-muted);margin-top:6px;"><strong>Rubric:</strong> ${esc(item.rubric)}</div>` : ''}
            </div>
          </div>`).join('') || '<div class="empty-state">No questions found.</div>'}
      </div>
    `;
  }

  // ==========================================================================
  // 7. DEPARTMENTS & STUDENTS (ALL 12)
  // ==========================================================================
  function renderDepartments(searchQuery = '') {
    const st = S().getState();
    const q = searchQuery.trim().toLowerCase();
    const filteredStudents = st.students.filter((stu) => {
      if (filters.studentDept !== 'all' && stu.departmentId !== filters.studentDept) return false;
      if (q && !stu.name.toLowerCase().includes(q) && !stu.email.toLowerCase().includes(q) && !stu.batch.toLowerCase().includes(q)) return false;
      return true;
    });

    return `
      <div class="page-toolbar">
        <div>
          <h2 style="margin:0;font-size:16px;">All 12 Technical Departments</h2>
          <p style="margin:2px 0 0;font-size:12.5px;color:var(--text-muted);">Click any department card to filter students below.</p>
        </div>
        <button class="btn btn-primary" data-action="open-student-modal">${UI().icon('plus')} Enroll Student</button>
      </div>

      <div class="grid grid-depts mb-20">
        ${st.departments.map((d) => {
          const stats = getDeptStats(d.id);
          const selected = filters.studentDept === d.id;
          return `
            <div class="dept-card" data-pick-dept="${d.id}" style="cursor:pointer;${selected ? `border-color:${d.color};box-shadow:0 0 0 2px ${d.color}33;` : ''}">
              <div style="display:flex;align-items:center;gap:11px;">
                <div class="dept-card-icon" style="background:${d.color};">${esc(d.short)}</div>
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:700;font-size:14px;color:var(--text);">${esc(d.name)}</div>
                  <div style="font-size:11.5px;color:var(--text-muted);">Lead: ${esc(d.trainer)}</div>
                </div>
                ${stats.liveCount ? `<span class="badge badge-success">${stats.liveCount} Live</span>` : ''}
              </div>
              <div class="dept-card-stats">
                <div><div class="dept-stat-val">${stats.students.length}</div><div class="dept-stat-lbl">Students</div></div>
                <div><div class="dept-stat-val">${stats.assessments.length}</div><div class="dept-stat-lbl">Tests</div></div>
                <div><div class="dept-stat-val" style="color:${d.color};">${stats.avgScore}%</div><div class="dept-stat-lbl">Avg Score</div></div>
              </div>
            </div>`;
        }).join('')}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Student Directory (${filteredStudents.length})</h3>
            <p class="card-subtitle">${filters.studentDept === 'all' ? 'Showing all departments' : `Filtered by ${S().getDept(filters.studentDept)?.name}`}</p>
          </div>
          <div class="toolbar-group">
            <select class="filter-select" data-filter="studentDept">${UI().deptOptions(filters.studentDept, true)}</select>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Student</th><th>Department</th><th>Batch</th><th>Avg Score</th><th>Enrolled</th><th style="text-align:right;">Quick Demo</th></tr>
            </thead>
            <tbody>
              ${filteredStudents.map((stu) => `
                <tr>
                  <td>
                    <div class="table-user">
                      ${UI().avatar(stu.name, stu.avatarColor)}
                      <div><div class="table-user-name">${esc(stu.name)}</div><div class="table-user-sub">${esc(stu.email)}</div></div>
                    </div>
                  </td>
                  <td>${UI().deptPill(stu.departmentId)}</td>
                  <td><span class="badge badge-neutral">${esc(stu.batch)}</span></td>
                  <td style="min-width:120px;">
                    <div style="display:flex;align-items:center;gap:8px;">
                      <div class="progress" style="width:70px;"><div class="progress-fill ${stu.avgScore >= 75 ? 'success' : stu.avgScore >= 55 ? 'warning' : 'danger'}" style="width:${stu.avgScore}%;"></div></div>
                      <strong class="mono">${stu.avgScore}%</strong>
                    </div>
                  </td>
                  <td>${esc(stu.joinedAt)}</td>
                  <td style="text-align:right;">
                    <button class="btn btn-xs btn-soft" data-impersonate-student="${stu.id}">Open as Student</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 8. REPORTS & ANALYTICS
  // ==========================================================================
  function renderReports() {
    const st = S().getState();
    const graded = st.submissions.filter((x) => x.status === 'Graded');
    const pending = st.submissions.filter((x) => x.status === 'Pending Review');
    const distinction = graded.filter((x) => x.totalMarks > 0 && ((x.autoScore + x.manualScore) / x.totalMarks) >= 0.8).length;
    const passed = graded.filter((x) => x.totalMarks > 0 && ((x.autoScore + x.manualScore) / x.totalMarks) >= 0.6 && ((x.autoScore + x.manualScore) / x.totalMarks) < 0.8).length;
    const failed = Math.max(0, graded.length - distinction - passed);

    const deptBars = st.departments.map((d) => {
      const stats = getDeptStats(d.id);
      return { label: d.name, value: stats.avgScore, color: d.color, display: `${stats.avgScore}%` };
    }).sort((a, b) => b.value - a.value);

    const topStudents = [...st.students].sort((a, b) => b.avgScore - a.avgScore).slice(0, 6);
    const totalFlags = st.sessions.reduce((acc, s) => acc + s.participants.reduce((a, p) => a + (p.tabSwitches || 0), 0), 0);

    return `
      <div class="page-toolbar">
        <div>
          <h2 style="margin:0;font-size:16px;">Institute Assessment Reports &amp; Analytics</h2>
          <p style="margin:2px 0 0;font-size:12.5px;color:var(--text-muted);">Live snapshot of performance and exam integrity across all 12 departments.</p>
        </div>
        <button class="btn btn-primary" data-action="export-csv">${UI().icon('download')} Download Full CSV Report</button>
      </div>

      <div class="grid grid-kpi">
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Total Submissions</span><span class="kpi-icon blue">${UI().icon('fileText')}</span></div><div class="kpi-value">${st.submissions.length}</div><div class="kpi-meta">${graded.length} graded · ${pending.length} pending</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Distinction (≥80%)</span><span class="kpi-icon teal">${UI().icon('award')}</span></div><div class="kpi-value">${distinction}</div><div class="kpi-meta">Top-performing evaluations</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Tab-Switch Events</span><span class="kpi-icon red">${UI().icon('shield')}</span></div><div class="kpi-value">${totalFlags}</div><div class="kpi-meta">Logged across all hosted sessions</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Avg Institute Score</span><span class="kpi-icon slate">${UI().icon('barChart')}</span></div><div class="kpi-value">${Math.round(st.students.reduce((a, b) => a + b.avgScore, 0) / (st.students.length || 1))}%</div><div class="kpi-meta">Across ${st.students.length} students</div></div>
      </div>

      <div class="grid grid-2 mb-20">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Department Performance Ranking</h3></div>
          <div class="card-body">${UI().horizontalBars(deptBars)}</div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Submission Outcome Breakdown</h3></div>
          <div class="card-body" style="display:flex;align-items:center;min-height:240px;">
            ${UI().donutChart([
              { label: 'Distinction (≥80%)', value: distinction, color: '#0d9488' },
              { label: 'Pass (60–79%)', value: passed, color: '#2563eb' },
              { label: 'Below Pass (<60%)', value: failed, color: '#dc2626' },
              { label: 'Pending Review', value: pending.length, color: '#d97706' },
            ], 175, 22, String(st.submissions.length), 'submissions')}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Top Performing Students</h3></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Rank</th><th>Student</th><th>Department</th><th>Batch</th><th>Average Score</th></tr></thead>
            <tbody>
              ${topStudents.map((stu, i) => `
                <tr>
                  <td><strong>#${i + 1}</strong></td>
                  <td><div class="table-user">${UI().avatar(stu.name, stu.avatarColor)}<div><div class="table-user-name">${esc(stu.name)}</div><div class="table-user-sub">${esc(stu.email)}</div></div></div></td>
                  <td>${UI().deptPill(stu.departmentId)}</td>
                  <td><span class="badge badge-neutral">${esc(stu.batch)}</span></td>
                  <td><strong class="mono" style="color:var(--success);">${stu.avgScore}%</strong></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  return {
    filters,
    setFilter(key, val) { filters[key] = val; },
    render(route, searchQuery) {
      if (route === 'assessments') return renderAssessments(searchQuery);
      if (route === 'host') return renderHost(searchQuery);
      if (route === 'monitor') return renderMonitor();
      if (route === 'evaluate') return renderEvaluate(searchQuery);
      if (route === 'questions') return renderQuestions(searchQuery);
      if (route === 'departments') return renderDepartments(searchQuery);
      if (route === 'reports') return renderReports();
      return renderDashboard(searchQuery);
    },
  };
})();
