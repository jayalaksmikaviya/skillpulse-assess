/* ============================================================================
   SkillPulse Assess — Crisp Zero-Dependency Inline SVG Icons & Charts
   ============================================================================ */

window.AppUI = (function () {
  const ICONS = {
    pulse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
    dashboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`,
    fileText: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    radio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>`,
    monitor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
    checkSquare: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
    database: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
    users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    barChart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>`,
    award: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
    pause: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
    alertTriangle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    key: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>`,
    code: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  function deptPill(deptId) {
    const d = window.AppStore.getDept(deptId);
    if (!d) return `<span class="badge badge-neutral">${window.AppStore.escapeHtml(deptId)}</span>`;
    return `<span class="dept-pill" style="background:${d.bg};color:${d.color};border:1px solid ${d.color}28;">
      <span class="dept-dot" style="background:${d.color};"></span>
      ${window.AppStore.escapeHtml(d.name)}
    </span>`;
  }

  function statusBadge(status) {
    const map = {
      'Live': 'badge-success',
      'In Progress': 'badge-info',
      'Published': 'badge-success',
      'Graded': 'badge-success',
      'Submitted': 'badge-success',
      'Pending Review': 'badge-warning',
      'Scheduled': 'badge-primary',
      'Paused': 'badge-warning',
      'Flagged': 'badge-danger',
      'Force-Ended': 'badge-danger',
      'Ended': 'badge-neutral',
      'Draft': 'badge-neutral',
      'Not Started': 'badge-neutral',
    };
    const cls = map[status] || 'badge-neutral';
    const dot = status === 'Live' ? '<span class="pulse-dot green" style="width:6px;height:6px;"></span>' :
                status === 'Flagged' ? '<span class="pulse-dot red" style="width:6px;height:6px;"></span>' : '';
    return `<span class="badge ${cls}">${dot}${window.AppStore.escapeHtml(status)}</span>`;
  }

  function avatar(name, color) {
    const init = window.AppStore.initials(name);
    return `<span class="avatar" style="background:${color || '#2563eb'};">${window.AppStore.escapeHtml(init)}</span>`;
  }

  function horizontalBars(items, maxVal = 100) {
    if (!items.length) return '<div class="empty-state">No data available</div>';
    return items.map((it) => {
      const pct = Math.max(0, Math.min(100, Math.round((it.value / maxVal) * 100)));
      return `<div class="bar-row" title="${window.AppStore.escapeHtml(it.label)}: ${it.display || it.value}">
        <span class="bar-label">${window.AppStore.escapeHtml(it.label)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${it.color || '#2563eb'};"></div></div>
        <span class="bar-val">${window.AppStore.escapeHtml(it.display ?? `${pct}%`)}</span>
      </div>`;
    }).join('');
  }

  function donutChart(segments, size = 160, stroke = 20, centerLabel = '', centerSub = '') {
    const total = segments.reduce((sum, s) => sum + Number(s.value || 0), 0) || 1;
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    let offset = 0;
    const arcs = segments.map((s) => {
      const val = Number(s.value || 0);
      const frac = val / total;
      const dash = frac * c;
      const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${stroke}" stroke-dasharray="${dash} ${c - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${size / 2} ${size / 2})" />`;
      offset += dash;
      return el;
    }).join('');

    const legend = segments.map((s) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;margin-bottom:6px;">
        <span style="display:inline-flex;align-items:center;gap:7px;color:#475569;font-weight:500;">
          <span style="width:9px;height:9px;border-radius:3px;background:${s.color};"></span>
          ${window.AppStore.escapeHtml(s.label)}
        </span>
        <strong style="font-family:var(--mono);font-size:12px;">${s.value}</strong>
      </div>`).join('');

    return `<div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap;justify-content:center;">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="${stroke}" />
        ${arcs}
        <text x="50%" y="48%" text-anchor="middle" dominant-baseline="middle" font-size="22" font-weight="800" fill="#0f172a">${window.AppStore.escapeHtml(centerLabel)}</text>
        <text x="50%" y="62%" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="600" fill="#64748b">${window.AppStore.escapeHtml(centerSub)}</text>
      </svg>
      <div style="min-width:150px;flex:1;">${legend}</div>
    </div>`;
  }

  function deptOptions(selectedId, includeAll = false) {
    const depts = window.AppStore.getState().departments;
    const allOpt = includeAll ? `<option value="all"${selectedId === 'all' ? ' selected' : ''}>All 12 Departments</option>` : '';
    return allOpt + depts.map((d) => `<option value="${d.id}"${d.id === selectedId ? ' selected' : ''}>${window.AppStore.escapeHtml(d.name)}</option>`).join('');
  }

  return { icon, deptPill, statusBadge, avatar, horizontalBars, donutChart, deptOptions };
})();
