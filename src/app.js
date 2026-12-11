import {
  AEC_VARIABLES, addNode, addObservation, demoState, emptyState,
  nodeSummary, shareRows, signedExport,
} from './tracker.js';

const STORAGE_KEY = 'aec-compliance-tracker-state';
const $ = (selector) => document.querySelector(selector);
let state = loadState();

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return emptyState();
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.observations)) throw new Error('Invalid saved data shape.');
    return { ...emptyState(), ...parsed };
  } catch {
    $('#app-message').textContent = 'Saved browser data could not be read. Existing storage was left untouched; export or recover it before clearing browser data.';
    return emptyState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    $('#app-message').textContent = 'Could not save to this device. Browser storage may be full or unavailable. Export data and free storage before continuing.';
    return false;
  }
}

function setDefaultDate() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  $('#observed-at').value = now.toISOString().slice(0, 16);
}

function showMessage(selector, message) {
  $(selector).textContent = message;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function renderVariables() {
  $('#variable-inputs').innerHTML = AEC_VARIABLES.map((variable) => `
    <label class="variable-card">
      <span>${escapeHtml(variable.label)}</span>
      <small>${escapeHtml(variable.guidance)}</small>
      <input name="${escapeHtml(variable.id)}" required placeholder="Enter measured value / score" />
    </label>
  `).join('');
}

function renderNodeOptions() {
  const options = state.nodes.map((node) => `<option value="${escapeHtml(node.id)}">${escapeHtml(node.id)} — ${escapeHtml(node.farmerName)}</option>`).join('');
  const placeholder = '<option value="" disabled selected>Register a node first</option>';
  $('#log-node').innerHTML = options || placeholder;
  $('#export-node').innerHTML = options || placeholder;
}

function renderDashboard() {
  const rows = shareRows(state);
  $('#node-cards').innerHTML = rows.length ? rows.map((row) => `
    <article class="card">
      <p class="eyebrow">${escapeHtml(row.node.id)}</p>
      <h3>${escapeHtml(row.node.farmerName)}</h3>
      <p>${escapeHtml(row.node.location)}</p>
      <dl>
        <div><dt>Verified observations</dt><dd>${row.verifiedObservations}</dd></div>
        <div><dt>Compliance rate</dt><dd>${row.complianceRate}%</dd></div>
        <div><dt>90% bonus</dt><dd>${row.bonusEligible ? 'Eligible' : 'Not yet'}</dd></div>
        <div><dt>Schedule A share</dt><dd>${row.sharePercent}%</dd></div>
      </dl>
    </article>
  `).join('') : '<p class="empty">No nodes registered yet. Open the Nodes tab to create the first AEC node.</p>';
}

function renderRecords() {
  $('#record-rows').innerHTML = state.observations.length ? state.observations.map((record) => `
    <tr>
      <td>${new Date(record.observedAt).toLocaleString()}</td>
      <td>${escapeHtml(record.nodeId)}</td>
      <td>${record.spatial.latitude.toFixed(6)}, ${record.spatial.longitude.toFixed(6)}<br><small>${escapeHtml(record.spatial.note)}</small></td>
      <td>${record.compliance.completed}/${record.compliance.required}</td>
      <td>${record.compliance.rate}%</td>
    </tr>
  `).join('') : '<tr><td colspan="5">No observations logged yet.</td></tr>';
}

function renderShares() {
  $('#farmer-pool').value = state.farmerPoolPercent;
  const rows = shareRows(state);
  $('#share-rows').innerHTML = rows.length ? rows.map((row) => `
    <article class="share-row">
      <strong>${escapeHtml(row.node.id)}</strong>
      <span>${row.verifiedObservations} ÷ ${row.totalVerified || 0} × ${row.farmerPoolPercent}% = ${row.sharePercent}%</span>
    </article>
  `).join('') : '<p class="empty">Register nodes to calculate Schedule A shares.</p>';
}

function renderNodes() {
  $('#node-list').innerHTML = state.nodes.length ? state.nodes.map((node) => {
    const summary = nodeSummary(state, node.id);
    return `<article class="share-row"><strong>${escapeHtml(node.id)}</strong><span>${escapeHtml(node.farmerName)} — ${escapeHtml(node.location)} — ${summary.verifiedObservations} verified</span></article>`;
  }).join('') : '<p class="empty">No nodes registered.</p>';
}

function renderAll() {
  renderNodeOptions();
  renderDashboard();
  renderRecords();
  renderShares();
  renderNodes();
}

function collectVariables(form) {
  const data = new FormData(form);
  return Object.fromEntries(AEC_VARIABLES.map((variable) => [variable.id, String(data.get(variable.id) ?? '').trim()]));
}

document.addEventListener('click', (event) => {
  const tab = event.target.closest('.tab');
  if (!tab) return;
  document.querySelectorAll('.tab, .panel').forEach((element) => element.classList.remove('active'));
  tab.classList.add('active');
  const panel = document.getElementById(tab.dataset.tab);
  if (panel) panel.classList.add('active');
});

$('#node-form').addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    const next = addNode(state, {
      id: $('#node-id').value,
      farmerName: $('#farmer-name').value,
      location: $('#node-location').value,
    });
    state = next;
    saveState();
    event.target.reset();
    renderAll();
    showMessage('#node-message', 'Node registered on this device.');
  } catch (error) {
    showMessage('#node-message', error.message);
  }
});

$('#observation-form').addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    const next = addObservation(state, {
      nodeId: $('#log-node').value,
      observer: $('#observer').value,
      observedAt: $('#observed-at').value,
      latitude: $('#latitude').value,
      longitude: $('#longitude').value,
      accuracyMeters: $('#accuracy').value,
      spatialNote: $('#spatial-note').value,
      photoRef: $('#photo-ref').value,
      variables: collectVariables(event.target),
      timestampConfirmed: $('#timestamp-confirmed').checked,
    });
    state = next;
    if (!saveState()) return;
    event.target.reset();
    setDefaultDate();
    renderAll();
    showMessage('#app-message', 'Observation saved as verified on this device. Export a backup to preserve it.');
  } catch (error) {
    showMessage('#app-message', error.message);
  }
});

$('#use-location').addEventListener('click', () => {
  if (!navigator.geolocation) {
    showMessage('#app-message', 'Device GPS is not available in this browser.');
    return;
  }
  navigator.geolocation.getCurrentPosition((position) => {
    $('#latitude').value = position.coords.latitude.toFixed(6);
    $('#longitude').value = position.coords.longitude.toFixed(6);
    $('#accuracy').value = position.coords.accuracy.toFixed(1);
    showMessage('#app-message', 'GPS captured. Confirm the point matches the fixed observation location.');
  }, () => {
    showMessage('#app-message', 'GPS permission was denied or the location is unavailable.');
  }, { enableHighAccuracy: true, timeout: 10000 });
});

$('#farmer-pool').addEventListener('change', (event) => {
  const value = Number(event.target.value);
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    showMessage('#app-message', 'Farmer Pool must be between 0 and 100%.');
    renderShares();
    return;
  }
  state = { ...state, farmerPoolPercent: value };
  saveState();
  renderAll();
});

$('#seed-demo').addEventListener('click', () => {
  state = demoState();
  saveState();
  renderAll();
  showMessage('#app-message', 'Demonstration nodes loaded. These are sample registrations, not field observations.');
});

$('#export-json').addEventListener('click', async () => {
  try {
    const exported = await signedExport(state, $('#export-node').value);
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exported.node.id}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    $('#hash-output').textContent = `SHA-256: ${exported.sha256}\nIntegrity checksum only; not a digital signature.`;
  } catch (error) {
    $('#hash-output').textContent = error.message;
  }
});

renderVariables();
setDefaultDate();
renderAll();
