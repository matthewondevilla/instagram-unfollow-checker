let followersData = null;
let followingData = null;
let notFollowingBack = [];

const fileFollowers = document.getElementById('file-followers');
const fileFollowing  = document.getElementById('file-following');
const btnCompare     = document.getElementById('btn-compare');
const resultsSection = document.getElementById('results-section');
const resultsBody    = document.getElementById('results-body');
const searchInput    = document.getElementById('search-input');
const emptyState     = document.getElementById('empty-state');
const btnReset       = document.getElementById('btn-reset');

// ── File upload setup ────────────────────────────────────────────────────────

function setupUploadZone(zoneId, fileInput, labelId, onLoad) {
  const zone  = document.getElementById(zoneId);
  const label = document.getElementById(labelId);

  zone.addEventListener('dragover', e => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });

  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));

  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) readFile(file, zone, label, onLoad);
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (file) readFile(file, zone, label, onLoad);
  });
}

function readFile(file, zone, label, onLoad) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const json = JSON.parse(e.target.result);
      onLoad(json);
      zone.classList.add('loaded');
      label.textContent  = '✓ ' + file.name;
      label.style.color  = '#4caf50';
      checkReady();
    } catch {
      alert('Invalid JSON file. Please use the correct Instagram export file.');
    }
  };
  reader.readAsText(file);
}

function checkReady() {
  const ready = followersData !== null && followingData !== null;
  btnCompare.disabled = !ready;
}

setupUploadZone('zone-followers', fileFollowers, 'label-followers', data => { followersData = data; });
setupUploadZone('zone-following',  fileFollowing,  'label-following',  data => { followingData  = data; });

// ── JSON parsing (recursive — works with any Instagram export version) ───────

function collectEntries(node, results) {
  if (!node || typeof node !== 'object') return;

  if (Array.isArray(node)) {
    node.forEach(item => collectEntries(item, results));
    return;
  }

  if (Array.isArray(node.string_list_data)) {
    node.string_list_data.forEach(item => {
      const username = [
        item.value,
        node.title,
        item.href?.split('/').filter(Boolean).pop()
      ].find(v => typeof v === 'string' && v.trim())
        ?.trim().toLowerCase();

      if (username && /^[a-z0-9_.]+$/.test(username)) {
        results.push({
          username,
          href: `https://www.instagram.com/${username}/`
        });
      }
    });
    return;
  }

  Object.values(node).forEach(value => {
    collectEntries(value, results);
  });
}

function extractUsernames(data) {
  const entries = [];
  collectEntries(data, entries);
  return new Set(entries.map(e => e.username));
}

function extractFollowingWithHrefs(data) {
  const entries = [];
  collectEntries(data, entries);
  return [...new Map(
    entries.map(e => [e.username, e])
  ).values()];
}

// ── Compare ──────────────────────────────────────────────────────────────────

btnCompare.addEventListener('click', () => {
  const followerSet   = extractUsernames(followersData);
  const followingList = extractFollowingWithHrefs(followingData);
  // console.log("Parsed following list:", followingList);
  // console.log("Following data:", followingData);

  notFollowingBack = followingList.filter(u => !followerSet.has(u.username.toLowerCase()));

  document.getElementById('stat-followers').textContent = followerSet.size;
  document.getElementById('stat-following').textContent = followingList.length;
  document.getElementById('stat-notback').textContent   = notFollowingBack.length;

  renderTable(notFollowingBack);
  resultsSection.style.display = 'block';
  resultsSection.scrollIntoView({ behavior: 'smooth' });
});

// ── Render table ─────────────────────────────────────────────────────────────

function renderTable(list) {
  if (list.length === 0) {
    resultsBody.innerHTML = '';
    emptyState.classList.remove('d-none');
    return;
  }
  emptyState.classList.add('d-none');

  resultsBody.innerHTML = list.map((u, i) => {
    const initial    = u.username.charAt(0).toUpperCase();
    const profileUrl = u.href || `https://www.instagram.com/${encodeURIComponent(u.username)}/`;
    const appUrl     = `instagram://user?username=${encodeURIComponent(u.username)}`;

    return `
      <tr>
        <td class="text-secondary">${i + 1}</td>
        <td>
          <div class="d-flex align-items-center gap-3">
            <div class="avatar">${initial}</div>
            <a href="${profileUrl}" target="_blank" rel="noopener" class="profile-link">
              @${u.username}
            </a>
          </div>
        </td>
        <td class="text-end">
          <div class="d-flex justify-content-end gap-2">
            <a href="${profileUrl}" target="_blank" rel="noopener" class="btn-unfollow">
              <i class="bi bi-box-arrow-up-right"></i> Open Profile
            </a>
            <a href="${appUrl}" class="btn btn-outline-secondary btn-sm rounded-3" title="Open in Instagram app" style="font-size:.8rem;">
              <i class="bi bi-phone"></i>
            </a>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ── Search ───────────────────────────────────────────────────────────────────

searchInput.addEventListener('input', () => {
  const q = searchInput.value.toLowerCase().trim();
  const filtered = q
    ? notFollowingBack.filter(u => u.username.toLowerCase().includes(q))
    : notFollowingBack;
  renderTable(filtered);
});

// ── Reset ────────────────────────────────────────────────────────────────────

btnReset.addEventListener('click', () => {
  followersData    = null;
  followingData    = null;
  notFollowingBack = [];

  fileFollowers.value = '';
  fileFollowing.value  = '';

  ['zone-followers', 'zone-following'].forEach(id => {
    document.getElementById(id).classList.remove('loaded');
  });

  const lf = document.getElementById('label-followers');
  const lg = document.getElementById('label-following');
  lf.textContent = 'Drop followers_1.json here';
  lf.style.color = '';
  lg.textContent = 'Drop following.json here';
  lg.style.color = '';

  resultsSection.style.display = 'none';
  searchInput.value = '';
  btnCompare.disabled = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
