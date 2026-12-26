/* ============================================================================
   SkillPulse Assess — Application Controller, Router, Modals & Live Loop
   ============================================================================ */

window.App = (function () {
  const S = () => window.AppStore;
  const UI = () => window.AppUI;
  const esc = (v) => window.AppStore.escapeHtml(v);

  let searchQuery = '';
  let lastSeenActivityCount = 0;

  const TRAINER_NAV = [
    { section: 'Overview' },
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', title: 'Dashboard', sub: 'Institute-wide overview across all 12 technical departments' },
    { section: 'Assessments & Hosting' },
    { id: 'assessments', label: 'Assessments', icon: 'fileText', title: 'Assessments', sub: 'Create, configure, duplicate, and manage technical tests' },
    { id: 'host', label: 'Host & Assign', icon: 'radio', title: 'Host & Assign Tests', sub: 'Generate join codes, assign batches, and manage live sessions' },
    { id: 'monitor', label: 'Live Monitor', icon: 'monitor', title: 'Live Proctoring Monitor', sub: 'Real-time student progress, tab-switch alerts, and trainer controls', badgeType: 'live' },
    { section: 'Evaluation & Catalog' },
    { id: 'evaluate', label: 'Evaluate', icon: 'checkSquare', title: 'Evaluate & Grade', sub: 'Auto-graded MCQs + side-by-side coding and scenario rubric grading', badgeType: 'warn' },
    { id: 'questions', label: 'Question Bank', icon: 'database', title: 'Question Bank', sub: 'Reusable technical questions across all 12 departments' },
    { id: 'departments', label: 'Departments', icon: 'users', title: 'Departments & Students', sub: '12 specialized tracks and enrolled student roster' },
    { id: 'reports', label: 'Reports', icon: 'barChart', title: 'Reports & Analytics', sub: 'Department rankings, pass rates, integrity logs, and CSV export' },
  ];

  const STUDENT_NAV = [
    { section: 'Student Portal' },
    { id: 'student-dashboard', label: 'My Tests', icon: 'radio', title: 'My Assessments', sub: 'Join live proctored tests or launch assigned department assessments' },
    { id: 'student-results', label: 'Results & Feedback', icon: 'award', title: 'Results & Feedback', sub: 'Review scores, auto-graded breakdowns, and trainer comments' },
  ];

  // ==========================================================================
  // TOASTS
  // ==========================================================================
  function toast(message, type = 'info') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  // ==========================================================================
  // MODAL HELPERS
  // ==========================================================================
  function openModal({ title, bodyHtml, footerHtml = '', size = '', onMount }) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.hidden = false;
    root.innerHTML = `
      <div class="modal-dialog ${size}" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 class="modal-title">${esc(title)}</h3>
          <button class="modal-close" id="modal-close-x" aria-label="Close">&times;</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>`;
    document.getElementById('modal-close-x')?.addEventListener('click', closeModal);
    root.onclick = (e) => {
      if (e.target === root) closeModal();
    };
    if (onMount) onMount(root);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.hidden = true;
    root.innerHTML = '';
  }

  // ==========================================================================
  // INTERACTIVE MODALS (CREATE ASSESSMENT, HOST, QUESTION, STUDENT, BROADCAST)
  // ==========================================================================
  function openAssessmentModal(editId = null) {
    const st = S().getState();
    const existing = editId ? S().getAssessment(editId) : null;
    const activeTrainer = S().getTrainer(st.ui.activeTrainerId);
    const initialDept = existing ? existing.departmentId : (activeTrainer?.departmentId || 'java-fullstack');
    const selectedQIds = new Set(existing ? existing.questionIds : []);
    let inlineQuestions = [];

    function buildQuestionPicker(deptId) {
      const qs = st.questions.filter((q) => q.departmentId === deptId);
      if (!qs.length) return `<div style="font-size:12.5px;color:var(--text-muted);padding:8px 0;">No bank questions for this department yet — add inline questions below!</div>`;
      return qs.map((q) => `
        <label class="check-row" style="align-items:flex-start;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;background:#fff;">
          <input type="checkbox" class="as-bank-q" value="${q.id}" ${selectedQIds.has(q.id) ? 'checked' : ''} style="margin-top:2px;" />
          <div style="font-size:12.5px;">
            <strong>[${q.type.toUpperCase()} · ${q.marks}m]</strong> ${esc(q.prompt)}
          </div>
        </label>`).join('');
    }

    function renderInlineList(container) {
      container.innerHTML = inlineQuestions.map((iq, idx) => `
        <div class="question-builder-card">
          <div class="question-builder-head">
            <strong>New Question ${idx + 1} (${iq.type.toUpperCase()})</strong>
            <button type="button" class="btn btn-xs btn-soft-danger" data-rm-iq="${idx}">Remove</button>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Type</label>
              <select class="form-control iq-type" data-idx="${idx}">
                <option value="mcq"${iq.type === 'mcq' ? ' selected' : ''}>MCQ (Auto-graded)</option>
                <option value="coding"${iq.type === 'coding' ? ' selected' : ''}>Coding / SQL (Manual)</option>
                <option value="short"${iq.type === 'short' ? ' selected' : ''}>Scenario / Short (Manual)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Marks</label>
              <input type="number" class="form-control iq-marks" data-idx="${idx}" min="1" max="100" value="${iq.marks}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Prompt</label>
              <input type="text" class="form-control iq-prompt" data-idx="${idx}" value="${esc(iq.prompt)}" placeholder="Enter technical question prompt..." />
            </div>
            ${iq.type === 'mcq' ? `
              <div class="form-group full">
                <label class="form-label">Options (comma-separated, min 2)</label>
                <input type="text" class="form-control iq-options" data-idx="${idx}" value="${esc((iq.options || []).join(', '))}" placeholder="Option A, Option B, Option C, Option D" />
              </div>
              <div class="form-group">
                <label class="form-label">Correct Option Index (0-based)</label>
                <input type="number" class="form-control iq-correct" data-idx="${idx}" min="0" value="${iq.correctIndex || 0}" />
              </div>` : `
              <div class="form-group full">
                <label class="form-label">${iq.type === 'coding' ? 'Starter Code' : 'Evaluation Rubric'}</label>
                <textarea class="form-control iq-extra" data-idx="${idx}" style="min-height:60px;">${esc(iq.type === 'coding' ? (iq.starterCode || '') : (iq.rubric || ''))}</textarea>
              </div>`}
          </div>
        </div>`).join('');

      container.querySelectorAll('[data-rm-iq]').forEach((b) => {
        b.onclick = () => {
          inlineQuestions.splice(Number(b.getAttribute('data-rm-iq')), 1);
          renderInlineList(container);
        };
      });
      container.querySelectorAll('.iq-type').forEach((el) => el.onchange = () => {
        inlineQuestions[Number(el.dataset.idx)].type = el.value;
        renderInlineList(container);
      });
      container.querySelectorAll('.iq-marks').forEach((el) => el.oninput = () => inlineQuestions[Number(el.dataset.idx)].marks = Number(el.value || 10));
      container.querySelectorAll('.iq-prompt').forEach((el) => el.oninput = () => inlineQuestions[Number(el.dataset.idx)].prompt = el.value);
      container.querySelectorAll('.iq-options').forEach((el) => el.oninput = () => inlineQuestions[Number(el.dataset.idx)].options = el.value.split(',').map((x) => x.trim()));
      container.querySelectorAll('.iq-correct').forEach((el) => el.oninput = () => inlineQuestions[Number(el.dataset.idx)].correctIndex = Number(el.value || 0));
      container.querySelectorAll('.iq-extra').forEach((el) => el.oninput = () => {
        const iq = inlineQuestions[Number(el.dataset.idx)];
        if (iq.type === 'coding') iq.starterCode = el.value;
        else iq.rubric = el.value;
      });
    }

    openModal({
      title: existing ? 'Edit Assessment' : 'Create New Assessment',
      size: 'lg',
      bodyHtml: `
        <form id="assessment-form">
          <div class="form-grid">
            <div class="form-group full">
              <label class="form-label">Assessment Title *</label>
              <input type="text" class="form-control" id="as-title" required value="${esc(existing?.title || '')}" placeholder="e.g., Spring Boot REST & Security Assessment" />
            </div>
            <div class="form-group">
              <label class="form-label">Department *</label>
              <select class="form-control" id="as-dept">${UI().deptOptions(initialDept)}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Difficulty</label>
              <select class="form-control" id="as-diff">
                ${['Beginner', 'Intermediate', 'Advanced'].map((d) => `<option value="${d}"${(existing?.difficulty || 'Intermediate') === d ? ' selected' : ''}>${d}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Duration (minutes)</label>
              <input type="number" class="form-control" id="as-dur" min="5" max="240" value="${existing?.durationMin || 30}" />
            </div>
            <div class="form-group">
              <label class="form-label">Passing Score (%)</label>
              <input type="number" class="form-control" id="as-pass" min="10" max="100" value="${existing?.passingScore || 65}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Description / Instructions</label>
              <textarea class="form-control" id="as-desc" placeholder="Brief instructions visible to students before starting...">${esc(existing?.description || '')}</textarea>
            </div>
          </div>

          <div style="margin:14px 0;padding:12px 14px;background:#f8fafc;border:1px solid var(--border);border-radius:10px;">
            <div style="font-weight:700;font-size:13px;margin-bottom:8px;">Proctoring &amp; Anti-Cheat Rules</div>
            <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;">
              <label class="check-row"><input type="checkbox" id="as-fs" ${existing?.proctoring?.fullscreen ?? true ? 'checked' : ''} /> Require Fullscreen</label>
              <label class="check-row"><input type="checkbox" id="as-nocopy" ${existing?.proctoring?.blockCopyPaste ?? true ? 'checked' : ''} /> Block Copy/Paste</label>
              <label class="check-row"><input type="checkbox" id="as-autosub" ${existing?.proctoring?.autoSubmit ? 'checked' : ''} /> Auto-Submit on Violation Limit</label>
              <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;">Max Tab Switches: <input type="number" id="as-maxtabs" class="form-control" style="width:66px;padding:4px 8px;" min="1" max="15" value="${existing?.proctoring?.maxTabSwitches || 3}" /></label>
            </div>
          </div>

          <div style="margin-top:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:13.5px;">Pick from Department Question Bank</strong>
            </div>
            <div id="as-bank-picker">${buildQuestionPicker(initialDept)}</div>
          </div>

          <div style="margin-top:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:13.5px;">Add Custom Inline Questions</strong>
              <button type="button" class="btn btn-xs btn-soft" id="as-add-iq">+ Add Question</button>
            </div>
            <div id="as-inline-list"></div>
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-secondary" id="as-cancel">Cancel</button>
        <button class="btn btn-secondary" id="as-save-draft">Save as Draft</button>
        <button class="btn btn-primary" id="as-save-pub">${existing ? 'Update Assessment' : 'Publish Assessment'}</button>
      `,
      onMount(root) {
        const deptSel = root.querySelector('#as-dept');
        const picker = root.querySelector('#as-bank-picker');
        const inlineWrap = root.querySelector('#as-inline-list');

        function wirePickerChecks() {
          picker.querySelectorAll('.as-bank-q').forEach((cb) => {
            cb.onchange = () => {
              if (cb.checked) selectedQIds.add(cb.value);
              else selectedQIds.delete(cb.value);
            };
          });
        }
        wirePickerChecks();

        deptSel.onchange = () => {
          picker.innerHTML = buildQuestionPicker(deptSel.value);
          wirePickerChecks();
        };

        root.querySelector('#as-add-iq').onclick = () => {
          inlineQuestions.push({ type: 'mcq', difficulty: 'Intermediate', marks: 10, prompt: '', options: ['', '', '', ''], correctIndex: 0 });
          renderInlineList(inlineWrap);
        };

        root.querySelector('#as-cancel').onclick = closeModal;

        async function submitAs(status) {
          const title = root.querySelector('#as-title').value.trim();
          if (!title) {
            toast('Please enter an assessment title.', 'warning');
            return;
          }
          const validInline = inlineQuestions.filter((iq) => iq.prompt && iq.prompt.trim());
          if (!selectedQIds.size && !validInline.length) {
            toast('Select at least one question from the bank or add an inline question.', 'warning');
            return;
          }
          const saved = await S().saveAssessment({
            id: existing?.id,
            title,
            departmentId: deptSel.value,
            difficulty: root.querySelector('#as-diff').value,
            durationMin: Number(root.querySelector('#as-dur').value || 30),
            passingScore: Number(root.querySelector('#as-pass').value || 65),
            description: root.querySelector('#as-desc').value.trim(),
            status,
            questionIds: [...selectedQIds],
            proctoring: {
              fullscreen: root.querySelector('#as-fs').checked,
              blockCopyPaste: root.querySelector('#as-nocopy').checked,
              autoSubmit: root.querySelector('#as-autosub').checked,
              maxTabSwitches: Number(root.querySelector('#as-maxtabs').value || 3),
            },
          }, validInline);
          if (saved) {
            closeModal();
            toast(`Assessment "${title}" saved as ${status}.`, 'success');
          }
        }

        root.querySelector('#as-save-draft').onclick = () => submitAs('Draft');
        root.querySelector('#as-save-pub').onclick = () => submitAs('Published');
      },
    });
  }

  function openHostModal(preselectAssessmentId = null) {
    const st = S().getState();
    const published = st.assessments.filter((a) => a.status === 'Published');
    const pool = published.length ? published : st.assessments;
    if (!pool.length) {
      toast('Create an assessment first before hosting.', 'warning');
      return;
    }
    const initialAs = pool.find((a) => a.id === preselectAssessmentId) || pool[0];
    const initialCode = S().generateJoinCode(initialAs.departmentId);

    function buildStudentCheckboxes(deptId, batch) {
      const students = st.students.filter((s) => s.departmentId === deptId && (batch === 'All Batches' || s.batch === batch));
      if (!students.length) return `<div style="font-size:12px;color:var(--text-muted);">No students enrolled in this filter.</div>`;
      return students.map((s) => `
        <label class="check-row" style="padding:5px 8px;border:1px solid var(--border);border-radius:7px;background:#fff;">
          <input type="checkbox" class="host-stu-cb" value="${s.id}" checked />
          <span style="font-size:12.5px;"><strong>${esc(s.name)}</strong> (${esc(s.batch)})</span>
        </label>`).join('');
    }

    function buildBatchOptions(deptId) {
      const d = S().getDept(deptId);
      const opts = ['All Batches', ...(d?.batches || [])];
      return opts.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
    }

    openModal({
      title: 'Host Live Test / Assign to Students',
      size: 'lg',
      bodyHtml: `
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label">Select Assessment *</label>
            <select class="form-control" id="host-as">
              ${pool.map((a) => `<option value="${a.id}"${a.id === initialAs.id ? ' selected' : ''}>[${esc(S().getDept(a.departmentId)?.short || '')}] ${esc(a.title)} (${a.durationMin}m · ${a.questionIds.length} Qs)</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Session Title</label>
            <input type="text" class="form-control" id="host-title" value="${esc(initialAs.title)} — Live" />
          </div>
          <div class="form-group">
            <label class="form-label">Join Code (6-char)</label>
            <input type="text" class="form-control mono" id="host-code" value="${esc(initialCode)}" maxlength="8" style="text-transform:uppercase;font-weight:700;" />
          </div>
          <div class="form-group">
            <label class="form-label">Delivery Mode</label>
            <select class="form-control" id="host-mode">
              <option value="Live Proctored">Live Proctored (Real-time Monitor)</option>
              <option value="Self-Paced">Self-Paced / Homework Assignment</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Batch Filter</label>
            <select class="form-control" id="host-batch">${buildBatchOptions(initialAs.departmentId)}</select>
          </div>
          <div class="form-group">
            <label class="form-label">Duration Override (min)</label>
            <input type="number" class="form-control" id="host-dur" min="5" max="240" value="${initialAs.durationMin}" />
          </div>
          <div class="form-group">
            <label class="form-label">Launch Timing</label>
            <select class="form-control" id="host-start">
              <option value="now">Launch Live Immediately</option>
              <option value="scheduled">Save as Scheduled</option>
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Optional Broadcast Instructions</label>
            <input type="text" class="form-control" id="host-msg" placeholder="e.g., Stay in fullscreen and submit before 4:30 PM." />
          </div>
          <div class="form-group full">
            <label class="form-label">Assigned Students</label>
            <div id="host-stu-list" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:7px;">
              ${buildStudentCheckboxes(initialAs.departmentId, 'All Batches')}
            </div>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" id="host-cancel">Cancel</button>
        <button class="btn btn-success" id="host-launch">${UI().icon('radio')} Launch Hosted Session</button>
      `,
      onMount(root) {
        const asSel = root.querySelector('#host-as');
        const batchSel = root.querySelector('#host-batch');
        const stuList = root.querySelector('#host-stu-list');

        asSel.onchange = () => {
          const as = S().getAssessment(asSel.value);
          if (!as) return;
          root.querySelector('#host-title').value = `${as.title} — Live`;
          root.querySelector('#host-code').value = S().generateJoinCode(as.departmentId);
          root.querySelector('#host-dur').value = as.durationMin;
          batchSel.innerHTML = buildBatchOptions(as.departmentId);
          stuList.innerHTML = buildStudentCheckboxes(as.departmentId, 'All Batches');
        };

        batchSel.onchange = () => {
          const as = S().getAssessment(asSel.value);
          if (!as) return;
          stuList.innerHTML = buildStudentCheckboxes(as.departmentId, batchSel.value);
        };

        root.querySelector('#host-cancel').onclick = closeModal;
        root.querySelector('#host-launch').onclick = async () => {
          const ids = Array.from(root.querySelectorAll('.host-stu-cb:checked')).map((el) => el.value);
          const session = await S().hostSession({
            assessmentId: asSel.value,
            title: root.querySelector('#host-title').value.trim(),
            joinCode: root.querySelector('#host-code').value.trim(),
            mode: root.querySelector('#host-mode').value,
            batch: batchSel.value,
            durationMin: Number(root.querySelector('#host-dur').value || 30),
            startNow: root.querySelector('#host-start').value === 'now',
            broadcastMessage: root.querySelector('#host-msg').value.trim(),
            assignedStudentIds: ids,
          });
          if (session) {
            closeModal();
            toast(`Hosted! Join Code: ${session.joinCode}`, 'success');
            navigate(session.status === 'Live' ? 'monitor' : 'host');
          }
        };
      },
    });
  }

  function openBroadcastModal(sessionId) {
    const s = S().getSession(sessionId);
    if (!s) return;
    openModal({
      title: `Broadcast to ${s.joinCode}`,
      size: 'sm',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Announcement shown immediately on every student’s exam screen</label>
          <textarea class="form-control" id="bc-msg" placeholder="e.g., 10 minutes remaining — please review Question 3.">${esc(s.broadcastMessage || '')}</textarea>
        </div>`,
      footerHtml: `
        <button class="btn btn-secondary" id="bc-cancel">Cancel</button>
        <button class="btn btn-primary" id="bc-send">${UI().icon('send')} Send Broadcast</button>`,
      onMount(root) {
        root.querySelector('#bc-cancel').onclick = closeModal;
        root.querySelector('#bc-send').onclick = () => {
          S().broadcastToSession(sessionId, root.querySelector('#bc-msg').value);
          closeModal();
          toast('Broadcast pushed to all active students.', 'success');
        };
      },
    });
  }

  function openWarnModal(sessionId, studentId) {
    const stu = S().getStudent(studentId);
    openModal({
      title: `Send Warning to ${stu?.name || 'Student'}`,
      size: 'sm',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Warning Message</label>
          <textarea class="form-control" id="warn-msg">Multiple tab switches detected. Please stay on the exam window to avoid auto-submission.</textarea>
        </div>`,
      footerHtml: `
        <button class="btn btn-secondary" id="warn-cancel">Cancel</button>
        <button class="btn btn-warning" id="warn-send">Send Warning</button>`,
      onMount(root) {
        root.querySelector('#warn-cancel').onclick = closeModal;
        root.querySelector('#warn-send').onclick = () => {
          S().monitorAction(sessionId, studentId, 'warn', root.querySelector('#warn-msg').value.trim());
          closeModal();
          toast(`Warning sent to ${stu?.name}.`, 'warning');
        };
      },
    });
  }

  function openQuestionModal() {
    const trainer = S().getTrainer(S().getState().ui.activeTrainerId);
    openModal({
      title: 'Add Question to Question Bank',
      bodyHtml: `
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Department</label>
            <select class="form-control" id="q-dept">${UI().deptOptions(trainer?.departmentId || 'java-fullstack')}</select>
          </div>
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-control" id="q-type">
              <option value="mcq">MCQ (Single Choice)</option>
              <option value="multi">Multi-Select</option>
              <option value="coding">Coding / SQL</option>
              <option value="short">Short Answer / Scenario</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Difficulty</label>
            <select class="form-control" id="q-diff">
              <option>Beginner</option><option selected>Intermediate</option><option>Advanced</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Marks</label>
            <input type="number" class="form-control" id="q-marks" value="10" min="1" max="100" />
          </div>
          <div class="form-group full">
            <label class="form-label">Question Prompt *</label>
            <textarea class="form-control" id="q-prompt" placeholder="Write the technical question clearly..."></textarea>
          </div>
          <div class="form-group full" id="q-opts-wrap">
            <label class="form-label">Options (one per line)</label>
            <textarea class="form-control" id="q-opts" placeholder="Option 0\nOption 1\nOption 2\nOption 3"></textarea>
          </div>
          <div class="form-group full" id="q-ans-wrap">
            <label class="form-label">Correct Index (0-based; comma-separated for Multi-Select)</label>
            <input type="text" class="form-control" id="q-ans" value="0" />
          </div>
          <div class="form-group full" id="q-code-wrap" hidden>
            <label class="form-label">Starter Code Template</label>
            <textarea class="form-control code-input" id="q-code" style="min-height:110px;"></textarea>
          </div>
          <div class="form-group full">
            <label class="form-label">Grading Rubric / Explanation</label>
            <input type="text" class="form-control" id="q-rubric" placeholder="Optional explanation or rubric breakdown" />
          </div>
        </div>
      `,
      footerHtml: `<button class="btn btn-secondary" id="q-cancel">Cancel</button><button class="btn btn-primary" id="q-save">Save Question</button>`,
      onMount(root) {
        const typeSel = root.querySelector('#q-type');
        function syncFields() {
          const t = typeSel.value;
          root.querySelector('#q-opts-wrap').hidden = !(t === 'mcq' || t === 'multi');
          root.querySelector('#q-ans-wrap').hidden = !(t === 'mcq' || t === 'multi');
          root.querySelector('#q-code-wrap').hidden = t !== 'coding';
        }
        typeSel.onchange = syncFields;
        root.querySelector('#q-cancel').onclick = closeModal;
        root.querySelector('#q-save').onclick = async () => {
          const prompt = root.querySelector('#q-prompt').value.trim();
          if (!prompt) { toast('Enter a question prompt.', 'warning'); return; }
          const t = typeSel.value;
          const payload = {
            departmentId: root.querySelector('#q-dept').value,
            type: t,
            difficulty: root.querySelector('#q-diff').value,
            marks: Number(root.querySelector('#q-marks').value || 10),
            prompt,
            rubric: root.querySelector('#q-rubric').value.trim(),
          };
          if (t === 'mcq' || t === 'multi') {
            payload.options = root.querySelector('#q-opts').value.split('\n').map((s) => s.trim()).filter(Boolean);
            if (payload.options.length < 2) { toast('Add at least 2 options (one per line).', 'warning'); return; }
            if (t === 'mcq') payload.correctIndex = Number(root.querySelector('#q-ans').value || 0);
            else payload.correctIndices = root.querySelector('#q-ans').value.split(',').map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n));
          } else if (t === 'coding') {
            payload.starterCode = root.querySelector('#q-code').value;
            payload.language = 'code';
          }
          try {
            await S().saveQuestion(payload);
            closeModal();
            toast('Question added to bank!', 'success');
          } catch (_) { /* error toast already shown */ }
        };
      },
    });
  }

  function openStudentModal() {
    openModal({
      title: 'Enroll New Student',
      size: 'sm',
      bodyHtml: `
        <div class="form-grid">
          <div class="form-group full"><label class="form-label">Full Name *</label><input type="text" class="form-control" id="st-name" placeholder="e.g., Arjun Nair" /></div>
          <div class="form-group full"><label class="form-label">Email *</label><input type="email" class="form-control" id="st-email" placeholder="student@student.edu" /></div>
          <div class="form-group"><label class="form-label">Department</label><select class="form-control" id="st-dept">${UI().deptOptions('java-fullstack')}</select></div>
          <div class="form-group"><label class="form-label">Batch</label><input type="text" class="form-control" id="st-batch" value="JFS-2026-A" /></div>
        </div>`,
      footerHtml: `<button class="btn btn-secondary" id="st-cancel">Cancel</button><button class="btn btn-primary" id="st-save">Enroll Student</button>`,
      onMount(root) {
        const deptSel = root.querySelector('#st-dept');
        deptSel.onchange = () => {
          const d = S().getDept(deptSel.value);
          root.querySelector('#st-batch').value = d?.batches?.[0] || 'Batch-A';
        };
        root.querySelector('#st-cancel').onclick = closeModal;
        root.querySelector('#st-save').onclick = async () => {
          const name = root.querySelector('#st-name').value.trim();
          const email = root.querySelector('#st-email').value.trim();
          if (!name || !email) { toast('Name and email are required.', 'warning'); return; }
          const created = await S().addStudent({ name, email, departmentId: deptSel.value, batch: root.querySelector('#st-batch').value.trim() });
          if (created) {
            closeModal();
            toast(`${name} enrolled!`, 'success');
          }
        };
      },
    });
  }

  // ==========================================================================
  // AUTH / LOGIN SCREEN (+ Direct Staff / Student URL Parameter Support)
  // ==========================================================================
  const URL_PARAMS = new URLSearchParams(window.location.search);
  const PORTAL_HINT = (URL_PARAMS.get('portal') || '').toLowerCase(); // 'staff' | 'trainer' | 'student'
  const JOIN_CODE_HINT = (URL_PARAMS.get('code') || '').trim().toUpperCase();
  let authTab = 'login';
  const ALL_DEPT_LIST = [
    ['data-science', 'Data Science'], ['java-fullstack', 'Java Full Stack'],
    ['python-fullstack', 'Python Full Stack'], ['java-backend', 'Java Backend Only'],
    ['python-backend', 'Python Backend Only'], ['frontend', 'Frontend'],
    ['data-analyst', 'Data Analyst'], ['aws', 'AWS'],
    ['devops', 'DevOps'], ['data-engineering', 'Data Engineering'],
    ['cybersecurity', 'Cybersecurity'], ['networking', 'Networking'],
  ];

  function showAuthScreen(errorMsg = '') {
    const el = document.getElementById('auth-screen');
    if (!el) return;
    el.hidden = false;
    const baseUrl = window.AppAPI.getBaseUrl();

    el.innerHTML = `
      <div class="auth-brand-panel">
        <div>
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:36px;">
            <div class="brand-mark">${UI().icon('pulse')}</div>
            <div>
              <div style="font-size:18px;font-weight:800;color:#fff;">SkillPulse Assess</div>
              <div style="font-size:12px;color:#94a3b8;">Student Assessment &amp; Trainer Monitoring</div>
            </div>
          </div>
          <h1 class="auth-hero-title">Host, Monitor &amp; Evaluate Technical Assessments Live</h1>
          <p class="auth-hero-sub">Connected directly to your Spring Boot 3 backend with JWT role security, auto-graded MCQs, coding rubrics, live tab-switch proctoring, and instant trainer broadcasts.</p>
          <div class="auth-dept-tags">
            ${ALL_DEPT_LIST.map(([, label]) => `<span class="auth-dept-tag">${esc(label)}</span>`).join('')}
          </div>
        </div>
        <div style="font-size:12px;color:#94a3b8;">
          Spring Boot API · H2 / PostgreSQL · STOMP WebSocket
        </div>
      </div>

      <div class="auth-form-panel">
        <div class="auth-card">
          <div style="margin-bottom:16px;">
            <h2 style="margin:0;font-size:20px;font-weight:800;letter-spacing:-0.02em;">${authTab === 'login' ? 'Sign in to SkillPulse' : 'Register Student Account'}</h2>
            <p style="margin:3px 0 0;font-size:12.5px;color:var(--text-muted);">${authTab === 'login' ? 'Use your institute credentials to connect to Spring Boot.' : 'Create a student account and join your department track.'}</p>
          </div>

          <div class="auth-tabs">
            <button type="button" class="auth-tab ${authTab === 'login' ? 'active' : ''}" data-auth-tab="login">Sign In</button>
            <button type="button" class="auth-tab ${authTab === 'register' ? 'active' : ''}" data-auth-tab="register">Register Student</button>
          </div>

          ${errorMsg ? `<div class="auth-error">${esc(errorMsg)}</div>` : ''}

          ${authTab === 'login' ? `
            <form id="login-form">
              <div class="form-group mb-16">
                <label class="form-label">Email Address</label>
                <input type="email" id="login-email" class="form-control" required placeholder="java.fullstack.trainer@skillpulse.edu" value="${PORTAL_HINT === 'student' ? 'sneha@student.edu' : 'java.fullstack.trainer@skillpulse.edu'}" />
              </div>
              <div class="form-group mb-16">
                <label class="form-label">Password</label>
                <input type="password" id="login-password" class="form-control" required placeholder="Enter password" value="password123" />
              </div>
              <button type="submit" class="btn btn-primary btn-lg" style="width:100%;" id="login-submit-btn">Sign In &amp; Connect</button>
            </form>

            <div style="margin-top:16px;">
              <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);">Quick Demo Fill (pw: password123)</div>
              <div class="auth-demo-grid">
                <button type="button" class="auth-demo-btn" data-fill-email="java.fullstack.trainer@skillpulse.edu"><strong>JFS Trainer</strong><span>Karthik Subramanian</span></button>
                <button type="button" class="auth-demo-btn" data-fill-email="cybersecurity.trainer@skillpulse.edu"><strong>Cyber Trainer</strong><span>Deepak Sharma</span></button>
                <button type="button" class="auth-demo-btn" data-fill-email="sneha@student.edu"><strong>Student (JFS)</strong><span>sneha@student.edu</span></button>
                <button type="button" class="auth-demo-btn" data-fill-email="admin@skillpulse.edu"><strong>Admin</strong><span>All 12 Departments</span></button>
              </div>
            </div>
          ` : `
            <form id="register-form">
              <div class="form-group mb-16">
                <label class="form-label">Full Name *</label>
                <input type="text" id="reg-name" class="form-control" required placeholder="e.g., Arjun Nair" />
              </div>
              <div class="form-group mb-16">
                <label class="form-label">Email Address *</label>
                <input type="email" id="reg-email" class="form-control" required placeholder="student@student.edu" />
              </div>
              <div class="form-grid mb-16">
                <div class="form-group">
                  <label class="form-label">Department</label>
                  <select id="reg-dept" class="form-control">
                    ${ALL_DEPT_LIST.map(([slug, label]) => `<option value="${slug}">${esc(label)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Batch</label>
                  <input type="text" id="reg-batch" class="form-control" placeholder="e.g., JFS-2026-A" />
                </div>
              </div>
              <div class="form-group mb-16">
                <label class="form-label">Password (min 6 chars) *</label>
                <input type="password" id="reg-password" class="form-control" required minlength="6" placeholder="Create password" />
              </div>
              <button type="submit" class="btn btn-success btn-lg" style="width:100%;" id="reg-submit-btn">Create Account &amp; Sign In</button>
            </form>
          `}

          <div class="auth-server-row">
            <input type="url" id="auth-api-url" class="form-control" style="flex:1;padding:6px 9px;font-size:12px;" value="${esc(baseUrl)}" title="Spring Boot Backend URL" />
            <button type="button" class="btn btn-xs btn-secondary" id="auth-save-url">Set URL</button>
          </div>

          <button type="button" class="btn btn-sm btn-ghost" id="auth-offline-btn" style="width:100%;margin-top:10px;">
            Backend not running? Continue in Offline Demo Mode →
          </button>
        </div>
      </div>`;

    el.querySelectorAll('[data-auth-tab]').forEach((b) => {
      b.onclick = () => { authTab = b.dataset.authTab; showAuthScreen(); };
    });

    el.querySelectorAll('[data-fill-email]').forEach((b) => {
      b.onclick = () => {
        el.querySelector('#login-email').value = b.dataset.fillEmail;
        el.querySelector('#login-password').value = 'password123';
      };
    });

    el.querySelector('#auth-save-url').onclick = () => {
      window.AppAPI.setBaseUrl(el.querySelector('#auth-api-url').value);
      toast(`Backend URL set to ${window.AppAPI.getBaseUrl()}`, 'info');
    };

    el.querySelector('#auth-offline-btn').onclick = () => {
      S().enterDemoMode();
      if (PORTAL_HINT === 'student') {
        S().setUi({ role: 'student', route: 'student-dashboard' });
      } else if (PORTAL_HINT === 'staff' || PORTAL_HINT === 'trainer') {
        S().setUi({ role: 'trainer', route: 'dashboard' });
      }
      hideAuthScreen();
      if (JOIN_CODE_HINT) {
        const jInput = document.getElementById('student-join-input');
        if (jInput) jInput.value = JOIN_CODE_HINT;
      }
      toast('Opened in Offline Demo Mode (localStorage).', 'info');
    };

    el.querySelector('#login-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      window.AppAPI.setBaseUrl(el.querySelector('#auth-api-url').value);
      const email = el.querySelector('#login-email').value.trim();
      const password = el.querySelector('#login-password').value;
      const btn = el.querySelector('#login-submit-btn');
      btn.disabled = true; btn.textContent = 'Connecting...';
      try {
        await window.AppAPI.login(email, password);
        await S().loadFromBackend(false);
        hideAuthScreen();
        toast(`Signed in as ${window.AppAPI.getUser().fullName}`, 'success');
      } catch (err) {
        showAuthScreen(`Login failed: ${err.message}. Check that Spring Boot is running at ${window.AppAPI.getBaseUrl()}.`);
      }
    });

    el.querySelector('#register-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      window.AppAPI.setBaseUrl(el.querySelector('#auth-api-url').value);
      const btn = el.querySelector('#reg-submit-btn');
      btn.disabled = true; btn.textContent = 'Creating Account...';
      try {
        await window.AppAPI.register({
          fullName: el.querySelector('#reg-name').value.trim(),
          email: el.querySelector('#reg-email').value.trim(),
          departmentSlug: el.querySelector('#reg-dept').value,
          batch: el.querySelector('#reg-batch').value.trim(),
          password: el.querySelector('#reg-password').value,
        });
        await S().loadFromBackend(false);
        hideAuthScreen();
        toast('Account created! Welcome to SkillPulse.', 'success');
      } catch (err) {
        showAuthScreen(`Registration failed: ${err.message}`);
      }
    });
  }

  function hideAuthScreen() {
    const el = document.getElementById('auth-screen');
    if (el) { el.hidden = true; el.innerHTML = ''; }
    renderAll();
  }

  // ==========================================================================
  // RENDER SHELL & VIEWS
  // ==========================================================================
  function navigate(route) {
    S().setUi({ route });
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-backdrop')?.classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function renderAll() {
    const st = S().getState();
    const role = st.ui.role;
    const navDef = role === 'student' ? STUDENT_NAV : TRAINER_NAV;

    // Ensure route matches role
    const validIds = navDef.filter((n) => n.id).map((n) => n.id);
    if (!validIds.includes(st.ui.route)) {
      st.ui.route = validIds[0];
    }

    // Sidebar role card
    const roleCard = document.getElementById('sidebar-role-card');
    if (role === 'student') {
      const stu = S().getStudent(st.ui.activeStudentId);
      const dept = S().getDept(stu.departmentId);
      roleCard.innerHTML = `${UI().avatar(stu.name, stu.avatarColor)}<div class="role-card-info"><div class="role-card-name">${esc(stu.name)}</div><div class="role-card-meta">Student · ${esc(dept?.short || '')} (${esc(stu.batch)})</div></div>`;
    } else {
      const tr = S().getTrainer(st.ui.activeTrainerId);
      const dept = S().getDept(tr.departmentId);
      roleCard.innerHTML = `${UI().avatar(tr.name, dept?.color || '#2563eb')}<div class="role-card-info"><div class="role-card-name">${esc(tr.name)}</div><div class="role-card-meta">Trainer · ${esc(dept?.name || '')}</div></div>`;
    }

    // Nav links with live badges
    const liveCount = st.sessions.filter((s) => s.status === 'Live').length;
    const pendingEval = st.submissions.filter((x) => x.status === 'Pending Review').length;
    document.getElementById('sidebar-nav').innerHTML = navDef.map((item) => {
      if (item.section) return `<div class="nav-section-label">${esc(item.section)}</div>`;
      const badge = item.badgeType === 'live' && liveCount ? `<span class="nav-badge live">${liveCount}</span>` :
                    item.badgeType === 'warn' && pendingEval ? `<span class="nav-badge warn">${pendingEval}</span>` : '';
      return `<button class="nav-item ${st.ui.route === item.id ? 'active' : ''}" data-nav="${item.id}">
        ${UI().icon(item.icon)}<span>${esc(item.label)}</span>${badge}
      </button>`;
    }).join('');

    // Topbar title
    const activeMeta = navDef.find((n) => n.id === st.ui.route) || navDef[1];
    document.getElementById('topbar-title').textContent = activeMeta.title;
    document.getElementById('topbar-subtitle').textContent = activeMeta.sub;

    // Role switcher pills (only shown in Offline Demo Mode; locked to real JWT role in API mode)
    const apiMode = S().isApiMode();
    const roleSwitcher = document.querySelector('.role-switcher');
    if (roleSwitcher) roleSwitcher.style.display = apiMode ? 'none' : 'inline-flex';
    document.querySelectorAll('.role-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.role === role);
    });

    // Context switcher dropdown (only in Offline Demo Mode; real user badge in API mode)
    const ctxWrap = document.getElementById('user-context-wrap');
    if (apiMode) {
      const authUser = window.AppAPI.getUser();
      ctxWrap.innerHTML = `<span class="badge badge-info" style="height:30px;padding:0 10px;">${esc(authUser?.role || role)}</span><button class="btn btn-xs btn-secondary" id="logout-btn" style="margin-left:6px;">Sign Out</button>`;
      document.getElementById('logout-btn')?.addEventListener('click', () => {
        window.AppAPI.clearSession();
        showAuthScreen();
      });
    } else {
      if (role === 'student') {
        ctxWrap.innerHTML = `<select id="active-user-select" title="Switch demo student">${st.students.map((s) => `<option value="${s.id}"${s.id === st.ui.activeStudentId ? ' selected' : ''}>${esc(s.name)} (${esc(S().getDept(s.departmentId)?.short || '')})</option>`).join('')}</select>`;
      } else {
        ctxWrap.innerHTML = `<select id="active-user-select" title="Switch active department trainer">${st.trainers.map((t) => `<option value="${t.id}"${t.id === st.ui.activeTrainerId ? ' selected' : ''}>${esc(t.name)} (${esc(S().getDept(t.departmentId)?.short || '')})</option>`).join('')}</select>`;
      }
      document.getElementById('active-user-select')?.addEventListener('change', (e) => {
        if (role === 'student') S().setUi({ activeStudentId: e.target.value });
        else S().setUi({ activeTrainerId: e.target.value });
      });
    }

    // Sidebar sync indicator reflects live Spring Boot connection vs Offline Demo
    const syncEl = document.getElementById('sync-indicator');
    if (syncEl) {
      syncEl.innerHTML = apiMode
        ? `<span class="pulse-dot green"></span><span>Spring Boot API Connected</span>`
        : `<span class="pulse-dot amber"></span><span>Offline Demo Mode</span>`;
    }
    const resetBtn = document.getElementById('reset-demo-btn');
    if (resetBtn) resetBtn.textContent = apiMode ? 'Sign Out / Switch Account' : 'Reset Demo Data';

    // Notification badge
    const unread = Math.max(0, st.activity.length - lastSeenActivityCount);
    const notifBadge = document.getElementById('notif-badge');
    notifBadge.hidden = unread === 0;
    notifBadge.textContent = unread > 9 ? '9+' : String(unread);

    // Search visibility
    document.getElementById('global-search-wrap').style.display = role === 'student' ? 'none' : '';

    // View content
    const viewRoot = document.getElementById('view-root');
    if (role === 'student') {
      viewRoot.innerHTML = window.AppStudentViews.render(st.ui.route);
    } else {
      viewRoot.innerHTML = window.AppTrainerViews.render(st.ui.route, searchQuery);
    }

    // Bind dynamic view-specific controls that aren't pure click delegation
    bindViewHandlers();

    // Refresh open notification panel if visible
    const np = document.getElementById('notif-panel');
    if (np && !np.hidden) renderNotifPanel();

    // Refresh exam overlay if student has one open (e.g. trainer broadcast/extension/pause)
    window.AppStudentViews.refreshExamIfActive();
  }

  function renderNotifPanel() {
    const np = document.getElementById('notif-panel');
    const st = S().getState();
    np.innerHTML = `
      <div class="card-header" style="padding:12px 16px;">
        <h3 class="card-title" style="font-size:14px;">Live Alerts &amp; Activity</h3>
        <button class="btn btn-xs btn-ghost" id="close-notif-btn">Close</button>
      </div>
      <div style="overflow-y:auto;padding:4px 16px 12px;">
        ${st.activity.slice(0, 15).map((a) => `
          <div class="activity-item">
            <span class="activity-dot ${a.type || 'info'}"></span>
            <div>
              <div class="activity-text" style="font-size:12.5px;">${esc(a.text)}</div>
              <div class="activity-time">${S().timeAgo(a.time)}</div>
            </div>
          </div>`).join('')}
      </div>`;
    np.querySelector('#close-notif-btn')?.addEventListener('click', () => { np.hidden = true; });
  }

  function bindViewHandlers() {
    // Filter selects
    document.querySelectorAll('[data-filter]').forEach((sel) => {
      sel.onchange = () => {
        window.AppTrainerViews.setFilter(sel.dataset.filter, sel.value);
        renderAll();
      };
    });

    // Live monitor session dropdown & sim checkbox
    document.getElementById('monitor-session-select')?.addEventListener('change', (e) => {
      S().setUi({ selectedSessionId: e.target.value });
    });
    document.getElementById('toggle-live-sim')?.addEventListener('change', (e) => {
      S().setUi({ liveSimEnabled: e.target.checked });
    });

    // Student Join by Code form (supports both Spring Boot API & Demo mode)
    document.getElementById('student-join-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = document.getElementById('student-join-input').value.trim();
      const res = await window.AppStudentViews.startExamByCode(code);
      if (res?.error) toast(res.error, 'warning');
    });
  }

  // ==========================================================================
  // GLOBAL EVENT DELEGATION
  // ==========================================================================
  function bindGlobalEvents() {
    // Sidebar static buttons
    document.getElementById('brand-logo').innerHTML = UI().icon('pulse');
    document.getElementById('search-icon-slot').innerHTML = UI().icon('search');
    document.getElementById('bell-icon-slot').innerHTML = UI().icon('bell');
    document.getElementById('mobile-menu-btn').innerHTML = UI().icon('menu');

    document.getElementById('mobile-menu-btn').onclick = () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-backdrop').classList.add('open');
    };
    document.getElementById('sidebar-close-btn').onclick = () => {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebar-backdrop').classList.remove('open');
    };
    document.getElementById('sidebar-backdrop').onclick = () => {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebar-backdrop').classList.remove('open');
    };

    document.getElementById('reset-demo-btn').onclick = () => {
      if (S().isApiMode()) {
        window.AppAPI.clearSession();
        showAuthScreen();
        return;
      }
      if (confirm('Reset all assessments, sessions, grades, and students back to default demo data?')) {
        S().resetDemo();
        toast('Demo data restored.', 'info');
      }
    };

    document.getElementById('global-search').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderAll();
    });

    document.getElementById('notif-btn').onclick = () => {
      const np = document.getElementById('notif-panel');
      np.hidden = !np.hidden;
      if (!np.hidden) {
        lastSeenActivityCount = S().getState().activity.length;
        renderNotifPanel();
        document.getElementById('notif-badge').hidden = true;
      }
    };

    document.querySelectorAll('.role-pill').forEach((btn) => {
      btn.onclick = () => {
        const nextRole = btn.dataset.role;
        S().setUi({ role: nextRole, route: nextRole === 'student' ? 'student-dashboard' : 'dashboard' });
      };
    });

    // Delegated clicks across app
    document.body.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) { navigate(navBtn.dataset.nav); return; }

      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        const act = actionBtn.dataset.action;
        if (act === 'open-assessment-modal') openAssessmentModal();
        else if (act === 'open-host-modal') openHostModal();
        else if (act === 'open-question-modal') openQuestionModal();
        else if (act === 'open-student-modal') openStudentModal();
        else if (act === 'export-csv') { S().exportSubmissionsCsv(); toast('CSV report downloaded.', 'success'); }
        return;
      }

      const monSess = e.target.closest('[data-monitor-session]');
      if (monSess) { S().setUi({ selectedSessionId: monSess.dataset.monitorSession, route: 'monitor' }); return; }

      const monMode = e.target.closest('[data-monitor-mode]');
      if (monMode) { window.AppTrainerViews.setFilter('monitorMode', monMode.dataset.monitorMode); renderAll(); return; }

      const copyCode = e.target.closest('[data-copy-code]');
      if (copyCode) {
        const code = copyCode.dataset.copyCode;
        if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
        toast(`Join Code "${code}" copied!`, 'success');
        return;
      }

      const hostAs = e.target.closest('[data-host-assessment]');
      if (hostAs) { openHostModal(hostAs.dataset.hostAssessment); return; }

      const editAs = e.target.closest('[data-edit-assessment]');
      if (editAs) { openAssessmentModal(editAs.dataset.editAssessment); return; }

      const dupAs = e.target.closest('[data-dup-assessment]');
      if (dupAs) { S().duplicateAssessment(dupAs.dataset.dupAssessment); toast('Assessment duplicated as Draft.', 'info'); return; }

      const togAs = e.target.closest('[data-toggle-assessment]');
      if (togAs) { S().toggleAssessmentStatus(togAs.dataset.toggleAssessment); return; }

      const delAs = e.target.closest('[data-del-assessment]');
      if (delAs) {
        if (confirm('Delete this assessment?')) { S().deleteAssessment(delAs.dataset.delAssessment); toast('Assessment deleted.', 'info'); }
        return;
      }

      const delQ = e.target.closest('[data-del-question]');
      if (delQ) {
        if (confirm('Delete this question from the Question Bank?')) { S().deleteQuestion(delQ.dataset.delQuestion); toast('Question deleted.', 'info'); }
        return;
      }

      const sessExt = e.target.closest('[data-session-extend]');
      if (sessExt) { S().extendSessionTime(sessExt.dataset.sessionExtend, Number(sessExt.dataset.mins || 5)); toast('Added +5 min to active students.', 'success'); return; }

      const sessBc = e.target.closest('[data-session-broadcast]');
      if (sessBc) { openBroadcastModal(sessBc.dataset.sessionBroadcast); return; }

      const clearBc = e.target.closest('[data-clear-broadcast]');
      if (clearBc) { S().broadcastToSession(clearBc.dataset.clearBroadcast, ''); return; }

      const sessStat = e.target.closest('[data-session-status]');
      if (sessStat) {
        const next = sessStat.dataset.next;
        if (next === 'Ended' && !confirm('End & lock this session for all students?')) return;
        S().updateSessionStatus(sessStat.dataset.sessionStatus, next);
        toast(`Session status updated to ${next}.`, 'info');
        return;
      }

      const monAct = e.target.closest('[data-mon-action]');
      if (monAct) {
        const { monAction, session, student } = monAct.dataset;
        if (monAction === 'warn') { openWarnModal(session, student); return; }
        if (monAction === 'force-submit' && !confirm('Force-submit and end this student’s test now?')) return;
        S().monitorAction(session, student, monAction, monAction === 'extend' ? 5 : undefined);
        toast(`Action "${monAction}" applied.`, monAction === 'force-submit' ? 'danger' : 'info');
        return;
      }

      const chipAs = e.target.closest('[data-chip-assess-dept]');
      if (chipAs) { window.AppTrainerViews.setFilter('assessmentDept', chipAs.dataset.chipAssessDept); renderAll(); return; }

      const chipQ = e.target.closest('[data-chip-q-dept]');
      if (chipQ) { window.AppTrainerViews.setFilter('questionDept', chipQ.dataset.chipQDept); renderAll(); return; }

      const pickDept = e.target.closest('[data-pick-dept]');
      if (pickDept) {
        const cur = window.AppTrainerViews.filters.studentDept;
        window.AppTrainerViews.setFilter('studentDept', cur === pickDept.dataset.pickDept ? 'all' : pickDept.dataset.pickDept);
        renderAll();
        return;
      }

      const selSub = e.target.closest('[data-select-sub]');
      if (selSub) { window.AppTrainerViews.setFilter('selectedSubId', selSub.dataset.selectSub); renderAll(); return; }

      const saveEval = e.target.closest('[data-save-eval]');
      if (saveEval) {
        const subId = saveEval.dataset.saveEval;
        const status = saveEval.dataset.evalStatus;
        const manualGrades = {};
        document.querySelectorAll('.eval-mark-input').forEach((inp) => {
          const qid = inp.dataset.qid;
          const commentEl = document.querySelector(`.eval-comment-input[data-qid="${qid}"]`);
          manualGrades[qid] = { marks: Number(inp.value || 0), comment: commentEl ? commentEl.value.trim() : '' };
        });
        const remarks = document.getElementById('eval-overall-remarks')?.value.trim() || '';
        S().saveEvaluation(subId, manualGrades, remarks, status);
        toast(status === 'Graded' ? 'Grade published to student!' : 'Draft grade saved.', 'success');
        return;
      }

      const impStu = e.target.closest('[data-impersonate-student]');
      if (impStu) {
        S().setUi({ role: 'student', activeStudentId: impStu.dataset.impersonateStudent, route: 'student-dashboard' });
        toast('Switched to Student Portal.', 'info');
        return;
      }

      const startExamBtn = e.target.closest('[data-start-exam]');
      if (startExamBtn) {
        Promise.resolve(window.AppStudentViews.startExam(startExamBtn.dataset.startExam)).then((res) => {
          if (res?.error) toast(res.error, 'warning');
        });
        return;
      }
    });
  }

  // ==========================================================================
  // BOOT
  // ==========================================================================
  async function init() {
    lastSeenActivityCount = S().getState().activity.length;
    bindGlobalEvents();
    S().subscribe((_st, reason) => {
      if (reason === 'student-heartbeat' && window.AppExamActive) return;
      renderAll();
    });

    // Determine initial auth mode: restore JWT session, honor demo mode, or show Login Screen
    const mode = window.AppAPI.getMode();
    if (mode === 'api' && window.AppAPI.getToken()) {
      try {
        await S().loadFromBackend(false);
        hideAuthScreen();
      } catch (err) {
        window.AppAPI.clearSession();
        showAuthScreen('Session expired or backend unreachable. Please sign in again.');
      }
    } else if (mode === 'demo') {
      if (PORTAL_HINT === 'student') S().setUi({ role: 'student', route: 'student-dashboard' }, true);
      else if (PORTAL_HINT === 'staff' || PORTAL_HINT === 'trainer') S().setUi({ role: 'trainer', route: 'dashboard' }, true);
      renderAll();
    } else {
      renderAll();
      showAuthScreen();
    }

    if (JOIN_CODE_HINT) {
      const jInput = document.getElementById('student-join-input');
      if (jInput) jInput.value = JOIN_CODE_HINT;
    }

    // Live polling loop (4s for real Spring Boot monitoring, 5s for Offline Demo simulation)
    setInterval(() => {
      const modalOpen = !document.getElementById('modal-root')?.hidden;
      const authOpen = !document.getElementById('auth-screen')?.hidden;
      if (authOpen) return;

      if (S().isApiMode()) {
        const st = S().getState();
        if (st.ui.role === 'trainer' && st.ui.route === 'monitor' && st.ui.selectedSessionId && !modalOpen) {
          S().refreshSessionSnapshot(st.ui.selectedSessionId);
        }
        return;
      }

      const changed = S().runSimulationTick();
      if (changed && !modalOpen && !window.AppExamActive) {
        const route = S().getState().ui.route;
        if (route === 'monitor' || route === 'dashboard' || route === 'host') {
          renderAll();
        }
      }
    }, 4000);
  }

  document.addEventListener('DOMContentLoaded', init);

  return { toast, navigate, openModal, closeModal, renderAll, showAuthScreen };
})();
