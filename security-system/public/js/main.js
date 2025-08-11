/* global bootstrap */
async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function handleRegister(event) {
  event.preventDefault();
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value;
  try {
    await api('/register', { method: 'POST', body: JSON.stringify({ username, password }) });
    window.location.href = '/dashboard';
  } catch (e) {
    showToast(e.message);
  }
}

async function handleLogin(event) {
  event.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  try {
    const res = await api('/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    if (res.isAdmin) {
      window.location.href = '/admin';
    } else {
      window.location.href = '/dashboard';
    }
  } catch (e) {
    showToast(e.message);
  }
}

async function handleLogout() {
  try {
    await api('/logout', { method: 'POST' });
    window.location.href = '/';
  } catch (e) {
    showToast(e.message);
  }
}

async function handleRecord() {
  try {
    const res = await api('/record', { method: 'POST' });
    showToast(`Recording started. Saved as ${res.filename}`);
  } catch (e) {
    showToast(e.message);
  }
}

async function handleAlarmToggle() {
  try {
    const res = await api('/alarm', { method: 'POST' });
    const badge = document.getElementById('alarm-state');
    badge.textContent = res.alarmOn ? 'ON' : 'OFF';
    badge.className = res.alarmOn ? 'badge bg-danger' : 'badge bg-secondary';
    showToast(`Alarm ${res.alarmOn ? 'enabled' : 'disabled'}`);
  } catch (e) {
    showToast(e.message);
  }
}

async function handleSimulateAlert() {
  try {
    await api('/alerts/simulate', { method: 'POST' });
    await loadAlerts();
  } catch (e) {
    showToast(e.message);
  }
}

async function loadMe() {
  try {
    const me = await api('/api/me');
    const userSpan = document.getElementById('current-user');
    if (userSpan && me.authenticated) {
      userSpan.textContent = me.username + (me.isAdmin ? ' (admin)' : '');
    }
    const badge = document.getElementById('alarm-state');
    if (badge && me.authenticated) {
      badge.textContent = me.alarmOn ? 'ON' : 'OFF';
      badge.className = me.alarmOn ? 'badge bg-danger' : 'badge bg-secondary';
    }
  } catch (e) {
    // ignore
  }
}

async function loadAlerts() {
  const list = document.getElementById('alerts-list');
  if (!list) return;
  try {
    const res = await api('/alerts');
    list.innerHTML = '';
    res.alerts.forEach((a) => {
      const li = document.createElement('li');
      li.className = 'list-group-item d-flex justify-content-between align-items-center';
      li.innerHTML = `<span>${a.message}</span><span class="text-muted small">${new Date(a.date).toLocaleString()}</span>`;
      list.appendChild(li);
    });
  } catch (e) {
    list.innerHTML = '<li class="list-group-item text-danger">Failed to load alerts</li>';
  }
}

async function loadAdminOverview() {
  const tableUsers = document.getElementById('admin-users');
  const tableVideos = document.getElementById('admin-videos');
  const tableAlerts = document.getElementById('admin-alerts');
  if (!tableUsers || !tableVideos || !tableAlerts) return;
  try {
    const { users, videos, alerts } = await api('/admin/api/overview');

    tableUsers.querySelector('tbody').innerHTML = users.map(u => `
      <tr>
        <td>${u.id}</td>
        <td>${u.username}</td>
        <td>${u.is_admin ? 'Yes' : 'No'}</td>
        <td>${u.alarm_on ? 'ON' : 'OFF'}</td>
      </tr>
    `).join('');

    tableVideos.querySelector('tbody').innerHTML = videos.map(v => `
      <tr>
        <td>${v.id}</td>
        <td>${v.username}</td>
        <td>${v.filename}</td>
        <td>${new Date(v.date).toLocaleString()}</td>
      </tr>
    `).join('');

    tableAlerts.querySelector('tbody').innerHTML = alerts.map(a => `
      <tr>
        <td>${a.id}</td>
        <td>${a.username}</td>
        <td>${a.message}</td>
        <td>${new Date(a.date).toLocaleString()}</td>
      </tr>
    `).join('');
  } catch (e) {
    showToast(e.message);
  }
}

function showToast(message) {
  const toastEl = document.getElementById('toast');
  if (!toastEl) return alert(message);
  toastEl.querySelector('.toast-body').textContent = message;
  const toast = new bootstrap.Toast(toastEl);
  toast.show();
}

window.app = {
  handleRegister,
  handleLogin,
  handleLogout,
  handleRecord,
  handleAlarmToggle,
  handleSimulateAlert,
  loadAlerts,
  loadMe,
  loadAdminOverview,
};