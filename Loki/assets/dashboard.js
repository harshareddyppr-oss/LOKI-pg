(function () {
  'use strict';

  const {
    AMENITY_ICONS,
    clone,
    escapeHtml,
    formatCurrency,
    placeholderSvg,
    detectMode,
    getSession,
    login,
    logout,
    changePassword,
    loadDashboardData,
    saveData,
    uploadImage,
    resetDefaults,
  } = window.PGStore;

  const SECTION_TITLES = {
    overview: 'Overview',
    rooms: 'Rooms & Beds Inventory',
    residents: 'Residents & Rent Tracking',
    inquiries: 'Room Visit Inquiries',
    general: 'PG Info & Hero Section',
    pricing: 'Rooms & Pricing Plans',
    amenities: 'Amenities & Facilities',
    rules: 'House Rules & Timings',
    gallery: 'Photo Gallery',
    contact: 'Contact & Location',
    settings: 'Settings & Backup',
  };

  const state = {
    mode: 'local',
    section: 'overview',
    data: null,
    dirty: false,
    syncBeforeSave: null,
    filters: {
      roomWing: 'all',
      roomStatus: 'all',
      roomSearch: '',
      resWing: 'all',
      resRent: 'all',
      resSearch: '',
      inqStatus: 'all',
    },
  };

  const el = {
    authScreen: document.getElementById('auth-screen'),
    appShell: document.getElementById('app-shell'),
    authError: document.getElementById('auth-error'),
    authModeNote: document.getElementById('auth-mode-note'),
    loginForm: document.getElementById('login-form'),
    loginUsername: document.getElementById('login-username'),
    loginPassword: document.getElementById('login-password'),
    sidebar: document.getElementById('sidebar'),
    sidebarOverlay: document.getElementById('sidebar-overlay'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    sidebarPgName: document.getElementById('sidebar-pg-name'),
    authPgName: document.getElementById('auth-pg-name'),
    sectionHeading: document.getElementById('section-heading'),
    contentBody: document.getElementById('content-body'),
    modePill: document.getElementById('mode-pill'),
    unsavedPill: document.getElementById('unsaved-pill'),
    saveAllBtn: document.getElementById('save-all-btn'),
    logoutBtn: document.getElementById('logout-btn'),
    badgeRooms: document.getElementById('badge-rooms'),
    badgeResidents: document.getElementById('badge-residents'),
    badgeInquiries: document.getElementById('badge-inquiries'),
    modalBackdrop: document.getElementById('modal-backdrop'),
    modalTitle: document.getElementById('modal-title'),
    modalBody: document.getElementById('modal-body'),
    modalClose: document.getElementById('modal-close'),
    toastContainer: document.getElementById('toast-container'),
  };

  function toast(message, type = 'success') {
    const node = document.createElement('div');
    node.className = `toast ${type}`;
    node.textContent = message;
    el.toastContainer.appendChild(node);
    setTimeout(() => node.remove(), 3200);
  }

  function setDirty(flag) {
    state.dirty = flag;
    el.unsavedPill.classList.toggle('hidden', !flag);
  }

  async function persistData(successMsg = 'Changes saved') {
    try {
      el.saveAllBtn.disabled = true;
      state.data = await saveData(state.data);
      setDirty(false);
      updateSidebarBadges();
      toast(successMsg, 'success');
    } catch (err) {
      toast(err.message || 'Failed to save changes', 'error');
    } finally {
      el.saveAllBtn.disabled = false;
    }
  }

  function openModal(title, html, onMount) {
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = html;
    el.modalBackdrop.classList.remove('hidden');
    if (typeof onMount === 'function') onMount(el.modalBody);
  }

  function closeModal() {
    el.modalBackdrop.classList.add('hidden');
    el.modalBody.innerHTML = '';
  }

  function updateModeIndicators() {
    const isServer = state.mode === 'server';
    el.modePill.className = `mode-pill ${isServer ? 'server' : 'local'}`;
    el.modePill.textContent = isServer ? 'Server API Synced' : 'Local Browser Storage';
    el.authModeNote.textContent = isServer
      ? 'Connected to Node.js backend (data persisted in data/pg-data.json).'
      : 'Running in local browser storage mode. Start `node server.js` for multi-device persistence.';
  }

  function updateSidebarBadges() {
    if (!state.data) return;
    const pgName = state.data.general?.pgName || 'Lokesh PG';
    el.sidebarPgName.textContent = pgName;
    el.authPgName.textContent = pgName;
    el.badgeRooms.textContent = String((state.data.rooms || []).length);
    el.badgeResidents.textContent = String((state.data.residents || []).length);
    const newInq = (state.data.inquiries || []).filter((i) => i.status === 'New').length;
    el.badgeInquiries.textContent = String(newInq || (state.data.inquiries || []).length);
  }

  function setSection(section) {
    state.section = section;
    state.syncBeforeSave = null;
    el.sectionHeading.textContent = SECTION_TITLES[section] || 'Dashboard';
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.section === section);
    });
    el.sidebar.classList.remove('open');
    el.sidebarOverlay.classList.remove('open');
    renderSection();
  }

  function computeMetrics() {
    const rooms = state.data.rooms || [];
    const residents = state.data.residents || [];
    const inquiries = state.data.inquiries || [];

    let totalBeds = 0;
    let occupiedBeds = 0;
    const wingMap = {};

    for (const room of rooms) {
      const t = Math.max(0, Number(room.totalBeds) || 0);
      const o = Math.min(t, Math.max(0, Number(room.occupiedBeds) || 0));
      if (room.status !== 'Maintenance') {
        totalBeds += t;
        occupiedBeds += o;
      }
      const w = room.wing || 'Other';
      if (!wingMap[w]) wingMap[w] = { rooms: 0, totalBeds: 0, occupiedBeds: 0 };
      wingMap[w].rooms += 1;
      if (room.status !== 'Maintenance') {
        wingMap[w].totalBeds += t;
        wingMap[w].occupiedBeds += o;
      }
    }

    const availableBeds = Math.max(0, totalBeds - occupiedBeds);
    const occupancyPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
    const expectedMonthly = residents.reduce((sum, r) => sum + (Number(r.monthlyRent) || 0), 0);
    const pendingResidents = residents.filter((r) => r.rentStatus === 'Pending');
    const pendingAmount = pendingResidents.reduce((sum, r) => sum + (Number(r.monthlyRent) || 0), 0);
    const newInquiries = inquiries.filter((i) => i.status === 'New').length;

    return {
      totalRooms: rooms.length,
      totalBeds,
      occupiedBeds,
      availableBeds,
      occupancyPct,
      expectedMonthly,
      pendingCount: pendingResidents.length,
      pendingAmount,
      newInquiries,
      wingMap,
    };
  }

  function renderOverview() {
    const m = computeMetrics();
    const recentInq = (state.data.inquiries || []).slice(0, 5);
    const pendingRes = (state.data.residents || []).filter((r) => r.rentStatus === 'Pending');

    const wingRows = Object.entries(m.wingMap)
      .map(([wing, info]) => {
        const vacant = Math.max(0, info.totalBeds - info.occupiedBeds);
        return `
          <tr>
            <td><strong>${escapeHtml(wing)} Wing</strong></td>
            <td>${info.rooms}</td>
            <td>${info.totalBeds}</td>
            <td>${info.occupiedBeds}</td>
            <td><span class="badge ${vacant > 0 ? 'badge-success' : 'badge-neutral'}">${vacant} vacant</span></td>
          </tr>
        `;
      })
      .join('');

    const inqRows = recentInq.length
      ? recentInq
          .map(
            (inq) => `
          <tr>
            <td><strong>${escapeHtml(inq.name)}</strong><br><span class="card-subtitle">${escapeHtml(inq.phone)}</span></td>
            <td>${escapeHtml(inq.gender)} / ${escapeHtml(inq.sharing)}</td>
            <td><span class="badge ${inq.status === 'New' ? 'badge-info' : 'badge-neutral'}">${escapeHtml(inq.status)}</span></td>
          </tr>
        `
          )
          .join('')
      : '<tr><td colspan="3" class="card-subtitle">No inquiries yet.</td></tr>';

    const pendingRows = pendingRes.length
      ? pendingRes
          .map(
            (r) => `
          <tr>
            <td><strong>${escapeHtml(r.name)}</strong><br><span class="card-subtitle">Room ${escapeHtml(r.roomNumber)} (${escapeHtml(r.wing)})</span></td>
            <td>${formatCurrency(r.monthlyRent)}</td>
            <td><button class="btn btn-sm btn-primary" data-mark-paid="${escapeHtml(r.id)}">Mark Paid</button></td>
          </tr>
        `
          )
          .join('')
      : '<tr><td colspan="3" class="card-subtitle">All residents have paid rent!</td></tr>';

    el.contentBody.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Occupancy Rate</div>
          <div class="kpi-value">${m.occupancyPct}%</div>
          <div class="kpi-meta">${m.occupiedBeds} / ${m.totalBeds} beds occupied</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Vacant Beds</div>
          <div class="kpi-value">${m.availableBeds}</div>
          <div class="kpi-meta">Across ${m.totalRooms} rooms</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Monthly Rent Roll</div>
          <div class="kpi-value">${formatCurrency(m.expectedMonthly)}</div>
          <div class="kpi-meta">${(state.data.residents || []).length} active residents</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Pending Rent</div>
          <div class="kpi-value">${formatCurrency(m.pendingAmount)}</div>
          <div class="kpi-meta">${m.pendingCount} resident(s) due</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">New Inquiries</div>
          <div class="kpi-value">${m.newInquiries}</div>
          <div class="kpi-meta">${(state.data.inquiries || []).length} total leads</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Quick Edit PG Details</h3>
            <p class="card-subtitle">Jump directly to any section of your PG website or operations</p>
          </div>
        </div>
        <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
          <button class="btn btn-navy" data-goto="general">Edit PG Info &amp; Hero</button>
          <button class="btn btn-secondary" data-goto="pricing">Edit Room Prices</button>
          <button class="btn btn-secondary" data-goto="rooms">Manage Rooms &amp; Beds</button>
          <button class="btn btn-secondary" data-goto="residents">Manage Residents</button>
          <button class="btn btn-secondary" data-goto="gallery">Update Photos</button>
          <button class="btn btn-secondary" data-goto="contact">Edit Contact &amp; Map</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Occupancy by Wing</h3>
            <button class="btn btn-sm btn-secondary" data-goto="rooms">Manage Rooms</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Wing</th><th>Rooms</th><th>Beds</th><th>Occupied</th><th>Status</th></tr></thead>
              <tbody>${wingRows || '<tr><td colspan="5">No rooms added yet.</td></tr>'}</tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Pending Rent Alerts</h3>
            <button class="btn btn-sm btn-secondary" data-goto="residents">All Residents</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Resident</th><th>Amount</th><th>Action</th></tr></thead>
              <tbody>${pendingRows}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Recent Visit Inquiries</h3>
          <button class="btn btn-sm btn-secondary" data-goto="inquiries">View All</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Visitor</th><th>Preference</th><th>Status</th></tr></thead>
            <tbody>${inqRows}</tbody>
          </table>
        </div>
      </div>
    `;

    el.contentBody.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => setSection(btn.dataset.goto));
    });

    el.contentBody.querySelectorAll('[data-mark-paid]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = state.data.residents.find((r) => r.id === btn.dataset.markPaid);
        if (res) {
          res.rentStatus = 'Paid';
          await persistData(`Marked ${res.name}'s rent as Paid`);
          renderSection();
        }
      });
    });
  }

  function openRoomModal(roomId = null) {
    const existing = roomId ? state.data.rooms.find((r) => r.id === roomId) : null;
    const r = existing || {
      id: `rm-${Date.now()}`,
      roomNumber: '',
      wing: 'Ladies',
      floor: '1st Floor',
      sharingType: '2-Sharing',
      totalBeds: 2,
      occupiedBeds: 0,
      rentPerBed: 6500,
      status: 'Available',
      notes: '',
    };

    const html = `
      <form id="room-modal-form">
        <div class="form-grid">
          <div class="form-group">
            <label>Room Number *</label>
            <input name="roomNumber" class="form-control" value="${escapeHtml(r.roomNumber)}" required placeholder="e.g. 103">
          </div>
          <div class="form-group">
            <label>Wing *</label>
            <select name="wing" class="form-control">
              <option value="Ladies" ${r.wing === 'Ladies' ? 'selected' : ''}>Ladies</option>
              <option value="Gents" ${r.wing === 'Gents' ? 'selected' : ''}>Gents</option>
            </select>
          </div>
          <div class="form-group">
            <label>Floor</label>
            <input name="floor" class="form-control" value="${escapeHtml(r.floor)}" placeholder="1st Floor">
          </div>
          <div class="form-group">
            <label>Sharing Type</label>
            <select name="sharingType" class="form-control">
              <option value="1-Sharing" ${r.sharingType === '1-Sharing' ? 'selected' : ''}>1-Sharing</option>
              <option value="2-Sharing" ${r.sharingType === '2-Sharing' ? 'selected' : ''}>2-Sharing</option>
              <option value="3-Sharing" ${r.sharingType === '3-Sharing' ? 'selected' : ''}>3-Sharing</option>
            </select>
          </div>
          <div class="form-group">
            <label>Total Beds *</label>
            <input name="totalBeds" type="number" min="1" max="10" class="form-control" value="${Number(r.totalBeds)}" required>
          </div>
          <div class="form-group">
            <label>Occupied Beds *</label>
            <input name="occupiedBeds" type="number" min="0" max="10" class="form-control" value="${Number(r.occupiedBeds)}" required>
          </div>
          <div class="form-group">
            <label>Rent per Bed (₹) *</label>
            <input name="rentPerBed" type="number" min="0" class="form-control" value="${Number(r.rentPerBed)}" required>
          </div>
          <div class="form-group">
            <label>Status</label>
            <select name="status" class="form-control">
              <option value="Available" ${r.status === 'Available' ? 'selected' : ''}>Available</option>
              <option value="Full" ${r.status === 'Full' ? 'selected' : ''}>Full</option>
              <option value="Maintenance" ${r.status === 'Maintenance' ? 'selected' : ''}>Maintenance</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Notes</label>
          <input name="notes" class="form-control" value="${escapeHtml(r.notes)}" placeholder="Balcony, attached washroom, etc.">
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="modal-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Update Room' : 'Add Room'}</button>
        </div>
      </form>
    `;

    openModal(existing ? `Edit Room ${r.roomNumber}` : 'Add New Room', html, (body) => {
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      body.querySelector('#room-modal-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const totalBeds = Math.max(1, Number(fd.get('totalBeds')) || 1);
        const occupiedBeds = Math.min(totalBeds, Math.max(0, Number(fd.get('occupiedBeds')) || 0));
        let status = String(fd.get('status'));
        if (status !== 'Maintenance') {
          status = occupiedBeds >= totalBeds ? 'Full' : 'Available';
        }
        const record = {
          id: r.id,
          roomNumber: String(fd.get('roomNumber')).trim(),
          wing: String(fd.get('wing')),
          floor: String(fd.get('floor')).trim(),
          sharingType: String(fd.get('sharingType')),
          totalBeds,
          occupiedBeds,
          rentPerBed: Math.max(0, Number(fd.get('rentPerBed')) || 0),
          status,
          notes: String(fd.get('notes')).trim(),
        };
        if (existing) {
          const idx = state.data.rooms.findIndex((item) => item.id === r.id);
          state.data.rooms[idx] = record;
        } else {
          state.data.rooms.push(record);
        }
        closeModal();
        await persistData(existing ? `Room ${record.roomNumber} updated` : `Room ${record.roomNumber} added`);
        renderSection();
      });
    });
  }

  function renderRooms() {
    el.contentBody.innerHTML = `
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-filters">
            <input type="text" id="room-search" class="form-control" placeholder="Search room # or notes..." value="${escapeHtml(state.filters.roomSearch)}">
            <select id="room-wing-filter" class="form-control">
              <option value="all" ${state.filters.roomWing === 'all' ? 'selected' : ''}>All Wings</option>
              <option value="Ladies" ${state.filters.roomWing === 'Ladies' ? 'selected' : ''}>Ladies Wing</option>
              <option value="Gents" ${state.filters.roomWing === 'Gents' ? 'selected' : ''}>Gents Wing</option>
            </select>
            <select id="room-status-filter" class="form-control">
              <option value="all" ${state.filters.roomStatus === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="Available" ${state.filters.roomStatus === 'Available' ? 'selected' : ''}>Available</option>
              <option value="Full" ${state.filters.roomStatus === 'Full' ? 'selected' : ''}>Full</option>
              <option value="Maintenance" ${state.filters.roomStatus === 'Maintenance' ? 'selected' : ''}>Maintenance</option>
            </select>
          </div>
          <button id="add-room-btn" class="btn btn-primary">+ Add Room</button>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Room</th>
                <th>Wing</th>
                <th>Type</th>
                <th>Occupied / Beds</th>
                <th>Rent / Bed</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="rooms-tbody"></tbody>
          </table>
        </div>
      </div>
    `;

    const renderRoomsRows = () => {
      const rooms = (state.data.rooms || []).filter((r) => {
        if (state.filters.roomWing !== 'all' && r.wing !== state.filters.roomWing) return false;
        if (state.filters.roomStatus !== 'all' && r.status !== state.filters.roomStatus) return false;
        if (state.filters.roomSearch) {
          const q = state.filters.roomSearch.toLowerCase();
          if (!`${r.roomNumber} ${r.floor} ${r.notes}`.toLowerCase().includes(q)) return false;
        }
        return true;
      });

      const tbody = document.getElementById('rooms-tbody');
      tbody.innerHTML = rooms.length
        ? rooms
            .map((r) => {
              const statusCls =
                r.status === 'Available' ? 'badge-success' : r.status === 'Full' ? 'badge-info' : 'badge-warning';
              return `
                <tr>
                  <td><strong>${escapeHtml(r.roomNumber)}</strong><br><span class="card-subtitle">${escapeHtml(r.floor)}</span></td>
                  <td>${escapeHtml(r.wing)}</td>
                  <td>${escapeHtml(r.sharingType)}</td>
                  <td>
                    <div style="display:flex;align-items:center;gap:0.4rem;">
                      <button class="btn btn-sm btn-secondary" data-bed-delta="-1" data-id="${escapeHtml(r.id)}" title="Decrease occupied beds">-</button>
                      <span><strong>${r.occupiedBeds}</strong> / ${r.totalBeds}</span>
                      <button class="btn btn-sm btn-secondary" data-bed-delta="1" data-id="${escapeHtml(r.id)}" title="Increase occupied beds">+</button>
                    </div>
                  </td>
                  <td>${formatCurrency(r.rentPerBed)}</td>
                  <td><span class="badge ${statusCls}">${escapeHtml(r.status)}</span></td>
                  <td class="card-subtitle">${escapeHtml(r.notes || '—')}</td>
                  <td>
                    <div style="display:flex;gap:0.4rem;">
                      <button class="btn btn-sm btn-secondary" data-edit-room="${escapeHtml(r.id)}">Edit</button>
                      <button class="btn btn-sm btn-danger" data-del-room="${escapeHtml(r.id)}">Delete</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('')
        : '<tr><td colspan="8">No rooms match the current filter.</td></tr>';

      tbody.querySelectorAll('[data-edit-room]').forEach((btn) => {
        btn.addEventListener('click', () => openRoomModal(btn.dataset.editRoom));
      });
      tbody.querySelectorAll('[data-del-room]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this room from inventory?')) return;
          state.data.rooms = state.data.rooms.filter((r) => r.id !== btn.dataset.delRoom);
          await persistData('Room deleted');
          renderRoomsRows();
        });
      });
      tbody.querySelectorAll('[data-bed-delta]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const room = state.data.rooms.find((r) => r.id === btn.dataset.id);
          if (!room) return;
          const delta = Number(btn.dataset.bedDelta);
          room.occupiedBeds = Math.min(room.totalBeds, Math.max(0, room.occupiedBeds + delta));
          if (room.status !== 'Maintenance') {
            room.status = room.occupiedBeds >= room.totalBeds ? 'Full' : 'Available';
          }
          await persistData(`Updated occupancy for Room ${room.roomNumber}`);
          renderRoomsRows();
        });
      });
    };

    renderRoomsRows();

    document.getElementById('room-search').addEventListener('input', (e) => {
      state.filters.roomSearch = e.target.value;
      renderRoomsRows();
    });
    document.getElementById('room-wing-filter').addEventListener('change', (e) => {
      state.filters.roomWing = e.target.value;
      renderRoomsRows();
    });
    document.getElementById('room-status-filter').addEventListener('change', (e) => {
      state.filters.roomStatus = e.target.value;
      renderRoomsRows();
    });
    document.getElementById('add-room-btn').addEventListener('click', () => openRoomModal());
  }

  function openResidentModal(resId = null) {
    const existing = resId ? state.data.residents.find((r) => r.id === resId) : null;
    const r = existing || {
      id: `res-${Date.now()}`,
      name: '',
      phone: '',
      wing: 'Ladies',
      roomNumber: '',
      bedLabel: '',
      moveInDate: new Date().toISOString().slice(0, 10),
      monthlyRent: 6500,
      depositPaid: 2000,
      rentStatus: 'Paid',
      foodIncluded: true,
      notes: '',
    };

    const html = `
      <form id="res-modal-form">
        <div class="form-grid">
          <div class="form-group">
            <label>Full Name *</label>
            <input name="name" class="form-control" value="${escapeHtml(r.name)}" required>
          </div>
          <div class="form-group">
            <label>Phone Number *</label>
            <input name="phone" class="form-control" value="${escapeHtml(r.phone)}" required>
          </div>
          <div class="form-group">
            <label>Wing</label>
            <select name="wing" class="form-control">
              <option value="Ladies" ${r.wing === 'Ladies' ? 'selected' : ''}>Ladies</option>
              <option value="Gents" ${r.wing === 'Gents' ? 'selected' : ''}>Gents</option>
            </select>
          </div>
          <div class="form-group">
            <label>Room Number *</label>
            <input name="roomNumber" class="form-control" value="${escapeHtml(r.roomNumber)}" required placeholder="e.g. 101">
          </div>
          <div class="form-group">
            <label>Bed Label</label>
            <input name="bedLabel" class="form-control" value="${escapeHtml(r.bedLabel)}" placeholder="Bed A / Single">
          </div>
          <div class="form-group">
            <label>Move-in Date</label>
            <input name="moveInDate" type="date" class="form-control" value="${escapeHtml(r.moveInDate)}">
          </div>
          <div class="form-group">
            <label>Monthly Rent (₹) *</label>
            <input name="monthlyRent" type="number" min="0" class="form-control" value="${Number(r.monthlyRent)}" required>
          </div>
          <div class="form-group">
            <label>Deposit Paid (₹)</label>
            <input name="depositPaid" type="number" min="0" class="form-control" value="${Number(r.depositPaid)}">
          </div>
          <div class="form-group">
            <label>Rent Status</label>
            <select name="rentStatus" class="form-control">
              <option value="Paid" ${r.rentStatus === 'Paid' ? 'selected' : ''}>Paid</option>
              <option value="Pending" ${r.rentStatus === 'Pending' ? 'selected' : ''}>Pending</option>
            </select>
          </div>
          <div class="form-group">
            <label>Food / Mess Plan</label>
            <select name="foodIncluded" class="form-control">
              <option value="true" ${r.foodIncluded ? 'selected' : ''}>With Mess / Food</option>
              <option value="false" ${!r.foodIncluded ? 'selected' : ''}>Without Mess</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Notes / ID Reference</label>
          <input name="notes" class="form-control" value="${escapeHtml(r.notes)}">
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="modal-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Update Resident' : 'Add Resident'}</button>
        </div>
      </form>
    `;

    openModal(existing ? `Edit Resident: ${r.name}` : 'Add Resident', html, (body) => {
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      body.querySelector('#res-modal-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const record = {
          id: r.id,
          name: String(fd.get('name')).trim(),
          phone: String(fd.get('phone')).trim(),
          wing: String(fd.get('wing')),
          roomNumber: String(fd.get('roomNumber')).trim(),
          bedLabel: String(fd.get('bedLabel')).trim(),
          moveInDate: String(fd.get('moveInDate')),
          monthlyRent: Math.max(0, Number(fd.get('monthlyRent')) || 0),
          depositPaid: Math.max(0, Number(fd.get('depositPaid')) || 0),
          rentStatus: String(fd.get('rentStatus')),
          foodIncluded: fd.get('foodIncluded') === 'true',
          notes: String(fd.get('notes')).trim(),
        };
        if (existing) {
          const idx = state.data.residents.findIndex((item) => item.id === r.id);
          state.data.residents[idx] = record;
        } else {
          state.data.residents.unshift(record);
        }
        closeModal();
        await persistData(existing ? `${record.name} updated` : `${record.name} added`);
        renderSection();
      });
    });
  }

  function renderResidents() {
    el.contentBody.innerHTML = `
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-filters">
            <input type="text" id="res-search" class="form-control" placeholder="Search name, phone, room..." value="${escapeHtml(state.filters.resSearch)}">
            <select id="res-wing-filter" class="form-control">
              <option value="all" ${state.filters.resWing === 'all' ? 'selected' : ''}>All Wings</option>
              <option value="Ladies" ${state.filters.resWing === 'Ladies' ? 'selected' : ''}>Ladies</option>
              <option value="Gents" ${state.filters.resWing === 'Gents' ? 'selected' : ''}>Gents</option>
            </select>
            <select id="res-rent-filter" class="form-control">
              <option value="all" ${state.filters.resRent === 'all' ? 'selected' : ''}>All Rent Status</option>
              <option value="Paid" ${state.filters.resRent === 'Paid' ? 'selected' : ''}>Paid</option>
              <option value="Pending" ${state.filters.resRent === 'Pending' ? 'selected' : ''}>Pending</option>
            </select>
          </div>
          <button id="add-res-btn" class="btn btn-primary">+ Add Resident</button>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Resident</th>
                <th>Room &amp; Bed</th>
                <th>Monthly Rent</th>
                <th>Deposit</th>
                <th>Rent Status</th>
                <th>Move-in</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="residents-tbody"></tbody>
          </table>
        </div>
      </div>
    `;

    const renderResidentRows = () => {
      const list = (state.data.residents || []).filter((r) => {
        if (state.filters.resWing !== 'all' && r.wing !== state.filters.resWing) return false;
        if (state.filters.resRent !== 'all' && r.rentStatus !== state.filters.resRent) return false;
        if (state.filters.resSearch) {
          const q = state.filters.resSearch.toLowerCase();
          if (!`${r.name} ${r.phone} ${r.roomNumber}`.toLowerCase().includes(q)) return false;
        }
        return true;
      });

      const tbody = document.getElementById('residents-tbody');
      tbody.innerHTML = list.length
        ? list
            .map(
              (r) => `
            <tr>
              <td><strong>${escapeHtml(r.name)}</strong><br><span class="card-subtitle">${escapeHtml(r.phone)}</span></td>
              <td>Room ${escapeHtml(r.roomNumber)} (${escapeHtml(r.wing)})<br><span class="card-subtitle">${escapeHtml(r.bedLabel || '—')}</span></td>
              <td>${formatCurrency(r.monthlyRent)}<br><span class="card-subtitle">${r.foodIncluded ? 'With Mess' : 'No Mess'}</span></td>
              <td>${formatCurrency(r.depositPaid)}</td>
              <td>
                <button class="badge ${r.rentStatus === 'Paid' ? 'badge-success' : 'badge-danger'}" style="cursor:pointer;" data-toggle-rent="${escapeHtml(r.id)}" title="Click to toggle Paid/Pending">
                  ${escapeHtml(r.rentStatus)}
                </button>
              </td>
              <td class="card-subtitle">${escapeHtml(r.moveInDate || '—')}</td>
              <td>
                <div style="display:flex;gap:0.4rem;">
                  <button class="btn btn-sm btn-secondary" data-edit-res="${escapeHtml(r.id)}">Edit</button>
                  <button class="btn btn-sm btn-danger" data-del-res="${escapeHtml(r.id)}">Delete</button>
                </div>
              </td>
            </tr>
          `
            )
            .join('')
        : '<tr><td colspan="7">No residents found.</td></tr>';

      tbody.querySelectorAll('[data-edit-res]').forEach((btn) => {
        btn.addEventListener('click', () => openResidentModal(btn.dataset.editRes));
      });
      tbody.querySelectorAll('[data-del-res]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Remove this resident record?')) return;
          state.data.residents = state.data.residents.filter((r) => r.id !== btn.dataset.delRes);
          await persistData('Resident removed');
          renderResidentRows();
        });
      });
      tbody.querySelectorAll('[data-toggle-rent]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const res = state.data.residents.find((r) => r.id === btn.dataset.toggleRent);
          if (!res) return;
          res.rentStatus = res.rentStatus === 'Paid' ? 'Pending' : 'Paid';
          await persistData(`${res.name} marked ${res.rentStatus}`);
          renderResidentRows();
        });
      });
    };

    renderResidentRows();

    document.getElementById('res-search').addEventListener('input', (e) => {
      state.filters.resSearch = e.target.value;
      renderResidentRows();
    });
    document.getElementById('res-wing-filter').addEventListener('change', (e) => {
      state.filters.resWing = e.target.value;
      renderResidentRows();
    });
    document.getElementById('res-rent-filter').addEventListener('change', (e) => {
      state.filters.resRent = e.target.value;
      renderResidentRows();
    });
    document.getElementById('add-res-btn').addEventListener('click', () => openResidentModal());
  }

  function renderInquiries() {
    const statuses = ['New', 'Contacted', 'Visit Scheduled', 'Converted', 'Closed'];
    const list = (state.data.inquiries || []).filter((i) => {
      if (state.filters.inqStatus !== 'all' && i.status !== state.filters.inqStatus) return false;
      return true;
    });

    const rows = list
      .map((inq) => {
        const opts = statuses
          .map((s) => `<option value="${s}" ${inq.status === s ? 'selected' : ''}>${s}</option>`)
          .join('');
        const digits = String(inq.phone || '').replace(/\D/g, '');
        const waPhone = digits.length === 10 ? `91${digits}` : digits;
        return `
          <tr>
            <td><strong>${escapeHtml(inq.name)}</strong><br><a href="tel:${escapeHtml(inq.phone)}" style="color:var(--info);font-weight:500;">${escapeHtml(inq.phone)}</a></td>
            <td>${escapeHtml(inq.gender)}<br><span class="card-subtitle">${escapeHtml(inq.sharing)}</span></td>
            <td>${escapeHtml(inq.moveInDate || 'Flexible')}</td>
            <td>
              <select class="form-control" style="min-width:145px;" data-inq-status="${escapeHtml(inq.id)}">${opts}</select>
            </td>
            <td>
              <input type="text" class="form-control" value="${escapeHtml(inq.notes || '')}" placeholder="Add follow-up note..." data-inq-notes="${escapeHtml(inq.id)}">
            </td>
            <td>
              <div style="display:flex;gap:0.4rem;">
                <a class="btn btn-sm btn-secondary" target="_blank" rel="noopener" href="https://wa.me/${encodeURIComponent(waPhone)}?text=${encodeURIComponent(`Hi ${inq.name}, thank you for contacting ${state.data.general?.pgName || 'Lokesh PG'} regarding a ${inq.sharing} room.`)}">WhatsApp</a>
                <button class="btn btn-sm btn-danger" data-del-inq="${escapeHtml(inq.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    el.contentBody.innerHTML = `
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-filters">
            <select id="inq-status-filter" class="form-control">
              <option value="all" ${state.filters.inqStatus === 'all' ? 'selected' : ''}>All Inquiry Statuses</option>
              ${statuses.map((s) => `<option value="${s}" ${state.filters.inqStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <span class="card-subtitle">Leads submitted from the public booking form appear here automatically.</span>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Visitor</th>
                <th>Preference</th>
                <th>Move-in</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>${rows || '<tr><td colspan="6">No inquiries found.</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('inq-status-filter').addEventListener('change', (e) => {
      state.filters.inqStatus = e.target.value;
      renderInquiries();
    });

    el.contentBody.querySelectorAll('[data-inq-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const inq = state.data.inquiries.find((i) => i.id === sel.dataset.inqStatus);
        if (inq) {
          inq.status = sel.value;
          await persistData(`Inquiry marked ${inq.status}`);
        }
      });
    });

    el.contentBody.querySelectorAll('[data-inq-notes]').forEach((inp) => {
      inp.addEventListener('change', async () => {
        const inq = state.data.inquiries.find((i) => i.id === inp.dataset.inqNotes);
        if (inq) {
          inq.notes = inp.value;
          await persistData('Inquiry note saved');
        }
      });
    });

    el.contentBody.querySelectorAll('[data-del-inq]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this inquiry?')) return;
        state.data.inquiries = state.data.inquiries.filter((i) => i.id !== btn.dataset.delInq);
        await persistData('Inquiry deleted');
        renderInquiries();
      });
    });
  }

  function renderGeneral() {
    const g = state.data.general;
    el.contentBody.innerHTML = `
      <form id="general-form" class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">PG Identity, Hero &amp; Policies</h3>
            <p class="card-subtitle">These details appear across the homepage hero, pricing note, and footer.</p>
          </div>
          <button type="submit" class="btn btn-primary">Save PG Info</button>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>PG Name *</label>
            <input name="pgName" class="form-control" value="${escapeHtml(g.pgName)}" required>
          </div>
          <div class="form-group">
            <label>Hero Badge</label>
            <input name="badge" class="form-control" value="${escapeHtml(g.badge)}">
          </div>
          <div class="form-group">
            <label>Browser Page Title</label>
            <input name="pageTitle" class="form-control" value="${escapeHtml(g.pageTitle)}">
          </div>
          <div class="form-group">
            <label>WhatsApp Number (digits with country code)</label>
            <input name="whatsappNumber" class="form-control" value="${escapeHtml(g.whatsappNumber)}">
          </div>
          <div class="form-group">
            <label>Primary Call Number</label>
            <input name="primaryCallNumber" class="form-control" value="${escapeHtml(g.primaryCallNumber)}">
          </div>
          <div class="form-group">
            <label>Security Deposit Note</label>
            <input name="securityDeposit" class="form-control" value="${escapeHtml(g.securityDeposit)}">
          </div>
        </div>

        <div class="form-group">
          <label>Food / Mess Policy Note</label>
          <input name="foodPolicy" class="form-control" value="${escapeHtml(g.foodPolicy)}">
        </div>

        <div class="form-group">
          <label>Hero Subtitle</label>
          <textarea name="heroSubtitle" class="form-control">${escapeHtml(g.heroSubtitle)}</textarea>
        </div>

        <div class="form-group">
          <label>Hero Highlights (one per line)</label>
          <textarea name="highlights" class="form-control">${escapeHtml((g.highlights || []).join('\n'))}</textarea>
        </div>

        <div class="form-group">
          <label>SEO Meta Description</label>
          <textarea name="metaDescription" class="form-control">${escapeHtml(g.metaDescription)}</textarea>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>Footer Copyright Text</label>
            <input name="footerCopy" class="form-control" value="${escapeHtml(g.footerCopy)}">
          </div>
          <div class="form-group">
            <label>Footer Location Text</label>
            <input name="footerLocation" class="form-control" value="${escapeHtml(g.footerLocation)}">
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end;">
          <button type="submit" class="btn btn-primary">Save PG Info</button>
        </div>
      </form>
    `;

    const form = document.getElementById('general-form');
    form.addEventListener('input', () => setDirty(true));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      state.data.general = {
        pgName: String(fd.get('pgName')).trim(),
        badge: String(fd.get('badge')).trim(),
        pageTitle: String(fd.get('pageTitle')).trim(),
        whatsappNumber: String(fd.get('whatsappNumber')).trim(),
        primaryCallNumber: String(fd.get('primaryCallNumber')).trim(),
        securityDeposit: String(fd.get('securityDeposit')).trim(),
        foodPolicy: String(fd.get('foodPolicy')).trim(),
        heroSubtitle: String(fd.get('heroSubtitle')).trim(),
        highlights: String(fd.get('highlights'))
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        metaDescription: String(fd.get('metaDescription')).trim(),
        footerCopy: String(fd.get('footerCopy')).trim(),
        footerLocation: String(fd.get('footerLocation')).trim(),
      };
      await persistData('PG info updated');
    });
  }

  function openPricingModal(planId = null) {
    const existing = planId ? state.data.pricing.find((p) => p.id === planId) : null;
    const p = existing || {
      id: `plan-${Date.now()}`,
      name: '',
      price: 6000,
      period: 'per month',
      featured: false,
      badgeText: 'Most Popular',
      bedsCount: 2,
      features: ['Comfortable bed', 'Personal locker', 'Food service available'],
    };

    const html = `
      <form id="pricing-modal-form">
        <div class="form-grid">
          <div class="form-group">
            <label>Plan Title *</label>
            <input name="name" class="form-control" value="${escapeHtml(p.name)}" required placeholder="e.g. 2-Sharing Room">
          </div>
          <div class="form-group">
            <label>Monthly Rent (₹) *</label>
            <input name="price" type="number" min="0" class="form-control" value="${Number(p.price)}" required>
          </div>
          <div class="form-group">
            <label>Billing Period</label>
            <input name="period" class="form-control" value="${escapeHtml(p.period)}">
          </div>
          <div class="form-group">
            <label>Beds per Room</label>
            <input name="bedsCount" type="number" min="1" max="6" class="form-control" value="${Number(p.bedsCount || 1)}">
          </div>
          <div class="form-group">
            <label>Highlight as Featured?</label>
            <select name="featured" class="form-control">
              <option value="false" ${!p.featured ? 'selected' : ''}>No</option>
              <option value="true" ${p.featured ? 'selected' : ''}>Yes (Featured)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Ribbon Text (if featured)</label>
            <input name="badgeText" class="form-control" value="${escapeHtml(p.badgeText || 'Most Popular')}">
          </div>
        </div>
        <div class="form-group">
          <label>Included Features (one per line)</label>
          <textarea name="features" class="form-control" style="min-height:130px;">${escapeHtml((p.features || []).join('\n'))}</textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="modal-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Update Plan' : 'Add Plan'}</button>
        </div>
      </form>
    `;

    openModal(existing ? `Edit ${p.name}` : 'Add Pricing Plan', html, (body) => {
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      body.querySelector('#pricing-modal-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const record = {
          id: p.id,
          name: String(fd.get('name')).trim(),
          price: Math.max(0, Number(fd.get('price')) || 0),
          period: String(fd.get('period')).trim() || 'per month',
          featured: fd.get('featured') === 'true',
          badgeText: String(fd.get('badgeText')).trim(),
          bedsCount: Math.max(1, Number(fd.get('bedsCount')) || 1),
          features: String(fd.get('features'))
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
        };
        if (existing) {
          const idx = state.data.pricing.findIndex((item) => item.id === p.id);
          state.data.pricing[idx] = record;
        } else {
          state.data.pricing.push(record);
        }
        closeModal();
        await persistData('Room pricing updated');
        renderPricing();
      });
    });
  }

  function renderPricing() {
    const cards = (state.data.pricing || [])
      .map(
        (p) => `
      <div class="card" style="${p.featured ? 'border:2px solid var(--gold);' : ''}">
        <div class="card-header">
          <div>
            <h3 class="card-title">${escapeHtml(p.name)}</h3>
            <span class="card-subtitle">${p.featured ? `Featured (${escapeHtml(p.badgeText || 'Most Popular')})` : 'Standard Plan'}</span>
          </div>
          <strong style="font-size:1.3rem; color:var(--gold-dark);">${formatCurrency(p.price)}</strong>
        </div>
        <ul style="padding-left:1.1rem; margin-bottom:1rem; font-size:0.875rem;">
          ${(p.features || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
        </ul>
        <div style="display:flex; gap:0.5rem;">
          <button class="btn btn-sm btn-primary" data-edit-plan="${escapeHtml(p.id)}">Edit Plan</button>
          <button class="btn btn-sm btn-danger" data-del-plan="${escapeHtml(p.id)}">Delete</button>
        </div>
      </div>
    `
      )
      .join('');

    el.contentBody.innerHTML = `
      <div class="toolbar">
        <div>
          <h3 class="card-title">Room Sharing Plans</h3>
          <p class="card-subtitle">Edit rents, featured badges, and feature bullets displayed on the public site.</p>
        </div>
        <button id="add-plan-btn" class="btn btn-primary">+ Add Room Plan</button>
      </div>
      <div class="grid-3">${cards}</div>
    `;

    document.getElementById('add-plan-btn').addEventListener('click', () => openPricingModal());
    el.contentBody.querySelectorAll('[data-edit-plan]').forEach((btn) => {
      btn.addEventListener('click', () => openPricingModal(btn.dataset.editPlan));
    });
    el.contentBody.querySelectorAll('[data-del-plan]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this pricing plan?')) return;
        state.data.pricing = state.data.pricing.filter((p) => p.id !== btn.dataset.delPlan);
        await persistData('Pricing plan deleted');
        renderPricing();
      });
    });
  }

  function renderAmenities() {
    const iconKeys = Object.keys(AMENITY_ICONS);
    const itemsHtml = (state.data.amenities || [])
      .map(
        (am, idx) => `
      <div class="editor-item" data-am-idx="${idx}">
        <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap;">
          <label style="display:flex; align-items:center; gap:0.35rem; font-size:0.85rem; font-weight:600;">
            <input type="checkbox" data-am-field="enabled" ${am.enabled !== false ? 'checked' : ''}>
            Visible
          </label>
          <input type="text" class="form-control" style="flex:1; min-width:210px;" data-am-field="name" value="${escapeHtml(am.name)}" placeholder="Amenity name">
          <select class="form-control" style="width:150px;" data-am-field="icon">
            ${iconKeys.map((k) => `<option value="${k}" ${am.icon === k ? 'selected' : ''}>Icon: ${k}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-sm btn-danger" data-del-am="${idx}">Remove</button>
        </div>
      </div>
    `
      )
      .join('');

    el.contentBody.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Amenities &amp; Facilities</h3>
            <p class="card-subtitle">Toggle visibility, rename, or add amenities shown on the homepage.</p>
          </div>
          <div style="display:flex; gap:0.5rem;">
            <button id="add-am-btn" class="btn btn-secondary">+ Add Amenity</button>
            <button id="save-am-btn" class="btn btn-primary">Save Amenities</button>
          </div>
        </div>
        <div id="amenities-list">${itemsHtml || '<p class="card-subtitle">No amenities added.</p>'}</div>
      </div>
    `;

    const syncFromDom = () => {
      const next = [];
      el.contentBody.querySelectorAll('[data-am-idx]').forEach((row, idx) => {
        const prev = state.data.amenities[idx] || { id: `am-${Date.now()}-${idx}` };
        next.push({
          id: prev.id,
          enabled: row.querySelector('[data-am-field="enabled"]').checked,
          name: row.querySelector('[data-am-field="name"]').value.trim(),
          icon: row.querySelector('[data-am-field="icon"]').value,
        });
      });
      state.data.amenities = next.filter((item) => item.name);
    };
    state.syncBeforeSave = syncFromDom;

    el.contentBody.querySelector('#amenities-list').addEventListener('input', () => setDirty(true));

    document.getElementById('add-am-btn').addEventListener('click', () => {
      syncFromDom();
      state.data.amenities.push({
        id: `am-${Date.now()}`,
        name: 'New Facility',
        icon: 'sparkles',
        enabled: true,
      });
      setDirty(true);
      renderAmenities();
    });

    el.contentBody.querySelectorAll('[data-del-am]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncFromDom();
        state.data.amenities.splice(Number(btn.dataset.delAm), 1);
        setDirty(true);
        renderAmenities();
      });
    });

    document.getElementById('save-am-btn').addEventListener('click', async () => {
      syncFromDom();
      await persistData('Amenities saved');
      renderAmenities();
    });
  }

  function renderRules() {
    const blocks = (state.data.rules || [])
      .map(
        (rule, idx) => `
      <div class="editor-item" data-rule-idx="${idx}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; margin-bottom:0.75rem;">
          <input type="text" class="form-control" data-rule-title value="${escapeHtml(rule.title)}" placeholder="Section title (e.g. Entry & Exit Timings)">
          <button type="button" class="btn btn-sm btn-danger" data-del-rule="${idx}">Delete</button>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>Rules (one per line)</label>
          <textarea class="form-control" data-rule-items>${escapeHtml((rule.items || []).join('\n'))}</textarea>
        </div>
      </div>
    `
      )
      .join('');

    el.contentBody.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">House Rules &amp; Timings</h3>
            <p class="card-subtitle">Manage accordion sections displayed on the public PG page.</p>
          </div>
          <div style="display:flex; gap:0.5rem;">
            <button id="add-rule-btn" class="btn btn-secondary">+ Add Category</button>
            <button id="save-rules-btn" class="btn btn-primary">Save House Rules</button>
          </div>
        </div>
        <div id="rules-list">${blocks || '<p class="card-subtitle">No rule categories yet.</p>'}</div>
      </div>
    `;

    const syncRules = () => {
      const next = [];
      el.contentBody.querySelectorAll('[data-rule-idx]').forEach((block, idx) => {
        const prev = state.data.rules[idx] || { id: `rule-${Date.now()}-${idx}` };
        const title = block.querySelector('[data-rule-title]').value.trim();
        const items = block
          .querySelector('[data-rule-items]')
          .value.split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        if (title) next.push({ id: prev.id, title, items });
      });
      state.data.rules = next;
    };
    state.syncBeforeSave = syncRules;

    el.contentBody.querySelector('#rules-list').addEventListener('input', () => setDirty(true));

    document.getElementById('add-rule-btn').addEventListener('click', () => {
      syncRules();
      state.data.rules.push({
        id: `rule-${Date.now()}`,
        title: 'New Rule Category',
        items: ['Add rule details here'],
      });
      setDirty(true);
      renderRules();
    });

    el.contentBody.querySelectorAll('[data-del-rule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncRules();
        state.data.rules.splice(Number(btn.dataset.delRule), 1);
        setDirty(true);
        renderRules();
      });
    });

    document.getElementById('save-rules-btn').addEventListener('click', async () => {
      syncRules();
      await persistData('House rules saved');
      renderRules();
    });
  }

  function openGalleryModal() {
    const html = `
      <form id="gallery-modal-form">
        <div class="form-group">
          <label>Category</label>
          <select name="category" class="form-control">
            <option value="exterior">Exterior</option>
            <option value="rooms">Rooms</option>
            <option value="facilities">Facilities</option>
          </select>
        </div>
        <div class="form-group">
          <label>Caption *</label>
          <input name="caption" class="form-control" required placeholder="e.g. Spacious 2-Sharing Room">
        </div>
        <div class="form-group">
          <label>Upload Image File (PNG/JPG/WEBP, max 5MB)</label>
          <input type="file" id="gallery-file-input" accept="image/*" class="form-control">
        </div>
        <div class="form-group">
          <label>Or Paste Image URL / Relative Path</label>
          <input name="src" id="gallery-src-input" class="form-control" placeholder="images/room1.jpg or https://...">
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="modal-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary" id="gallery-submit-btn">Add Photo</button>
        </div>
      </form>
    `;

    openModal('Add Gallery Photo', html, (body) => {
      let uploadedSrc = '';
      const fileInput = body.querySelector('#gallery-file-input');
      const srcInput = body.querySelector('#gallery-src-input');
      const submitBtn = body.querySelector('#gallery-submit-btn');

      body.querySelector('#modal-cancel').addEventListener('click', closeModal);

      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Uploading...';
          uploadedSrc = await uploadImage(file);
          srcInput.value = uploadedSrc;
          toast('Image ready', 'success');
        } catch (err) {
          toast(err.message || 'Image upload failed', 'error');
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Add Photo';
        }
      });

      body.querySelector('#gallery-modal-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const src = (uploadedSrc || String(fd.get('src'))).trim();
        if (!src) {
          toast('Please upload an image or enter an image URL', 'error');
          return;
        }
        state.data.gallery.push({
          id: `gal-${Date.now()}`,
          category: String(fd.get('category')),
          caption: String(fd.get('caption')).trim(),
          src,
        });
        closeModal();
        await persistData('Photo added to gallery');
        renderGallery();
      });
    });
  }

  function renderGallery() {
    const cards = (state.data.gallery || [])
      .map((item, idx) => {
        const fallback = placeholderSvg(item.caption, item.category);
        return `
          <div class="gallery-admin-card" data-gal-idx="${idx}">
            <div class="gallery-admin-thumb">
              <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.caption)}" data-fallback="${fallback}" onerror="this.onerror=null;if(this.dataset.fallback)this.src=this.dataset.fallback;">
            </div>
            <div class="gallery-admin-body">
              <input type="text" class="form-control" data-gal-field="caption" value="${escapeHtml(item.caption)}" placeholder="Caption">
              <select class="form-control" data-gal-field="category">
                <option value="exterior" ${item.category === 'exterior' ? 'selected' : ''}>Exterior</option>
                <option value="rooms" ${item.category === 'rooms' ? 'selected' : ''}>Rooms</option>
                <option value="facilities" ${item.category === 'facilities' ? 'selected' : ''}>Facilities</option>
              </select>
              <input type="text" class="form-control" data-gal-field="src" value="${escapeHtml(item.src)}" placeholder="Image URL or path">
              <button type="button" class="btn btn-sm btn-danger" data-del-gal="${idx}">Remove Photo</button>
            </div>
          </div>
        `;
      })
      .join('');

    el.contentBody.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Photo Gallery</h3>
            <p class="card-subtitle">Upload new PG photos or update captions and categories.</p>
          </div>
          <div style="display:flex; gap:0.5rem;">
            <button id="add-gal-btn" class="btn btn-secondary">+ Add / Upload Photo</button>
            <button id="save-gal-btn" class="btn btn-primary">Save Gallery</button>
          </div>
        </div>
        <div class="gallery-admin-grid">${cards || '<p class="card-subtitle">No photos yet.</p>'}</div>
      </div>
    `;

    const syncGallery = () => {
      const next = [];
      el.contentBody.querySelectorAll('[data-gal-idx]').forEach((card, idx) => {
        const prev = state.data.gallery[idx] || { id: `gal-${Date.now()}-${idx}` };
        next.push({
          id: prev.id,
          caption: card.querySelector('[data-gal-field="caption"]').value.trim(),
          category: card.querySelector('[data-gal-field="category"]').value,
          src: card.querySelector('[data-gal-field="src"]').value.trim(),
        });
      });
      state.data.gallery = next.filter((g) => g.src);
    };
    state.syncBeforeSave = syncGallery;

    el.contentBody.addEventListener('input', (e) => {
      if (e.target.closest('[data-gal-idx]')) setDirty(true);
    });

    document.getElementById('add-gal-btn').addEventListener('click', openGalleryModal);
    el.contentBody.querySelectorAll('[data-del-gal]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        syncGallery();
        state.data.gallery.splice(Number(btn.dataset.delGal), 1);
        await persistData('Photo removed');
        renderGallery();
      });
    });

    document.getElementById('save-gal-btn').addEventListener('click', async () => {
      syncGallery();
      await persistData('Gallery saved');
      renderGallery();
    });
  }

  function renderContact() {
    const c = state.data.contact;
    const phonesHtml = (c.phones || [])
      .map(
        (ph, idx) => `
      <div class="editor-item" data-ph-idx="${idx}">
        <div class="form-grid">
          <div class="form-group" style="margin-bottom:0;">
            <label>Label</label>
            <input class="form-control" data-ph-field="label" value="${escapeHtml(ph.label || '')}" placeholder="Primary">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label>Display Number</label>
            <input class="form-control" data-ph-field="number" value="${escapeHtml(ph.number || '')}" placeholder="+91 96377 60123">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label>Dial Link (tel:)</label>
            <input class="form-control" data-ph-field="tel" value="${escapeHtml(ph.tel || '')}" placeholder="+919637760123">
          </div>
        </div>
        <div style="margin-top:0.65rem; text-align:right;">
          <button type="button" class="btn btn-sm btn-danger" data-del-ph="${idx}">Remove Phone</button>
        </div>
      </div>
    `
      )
      .join('');

    el.contentBody.innerHTML = `
      <form id="contact-form" class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Contact Details &amp; Google Map</h3>
            <p class="card-subtitle">Update address, phone numbers, visiting hours, and map links.</p>
          </div>
          <button type="submit" class="btn btn-primary">Save Contact Details</button>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>Address Lines (one per line)</label>
            <textarea name="addressLines" class="form-control">${escapeHtml((c.addressLines || []).join('\n'))}</textarea>
          </div>
          <div class="form-group">
            <label>Office Hours (one per line)</label>
            <textarea name="officeHours" class="form-control">${escapeHtml((c.officeHours || []).join('\n'))}</textarea>
          </div>
        </div>

        <div class="form-group">
          <label>Google Maps Link URL</label>
          <input name="mapQueryUrl" class="form-control" value="${escapeHtml(c.mapQueryUrl || '')}">
        </div>

        <div class="form-group">
          <label>Google Maps Embed Iframe URL</label>
          <input name="mapEmbedUrl" class="form-control" value="${escapeHtml(c.mapEmbedUrl || '')}">
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; margin:1.25rem 0 0.75rem;">
          <h4>Phone Numbers</h4>
          <button type="button" id="add-phone-btn" class="btn btn-sm btn-secondary">+ Add Phone</button>
        </div>
        <div id="phones-list">${phonesHtml}</div>

        <div style="display:flex; justify-content:flex-end; margin-top:1rem;">
          <button type="submit" class="btn btn-primary">Save Contact Details</button>
        </div>
      </form>
    `;

    const syncContactFromDom = () => {
      const form = document.getElementById('contact-form');
      const fd = new FormData(form);
      const phones = [];
      form.querySelectorAll('[data-ph-idx]').forEach((row) => {
        const number = row.querySelector('[data-ph-field="number"]').value.trim();
        const tel = row.querySelector('[data-ph-field="tel"]').value.trim() || number.replace(/\s+/g, '');
        const label = row.querySelector('[data-ph-field="label"]').value.trim();
        if (number) phones.push({ label, number, tel });
      });
      state.data.contact = {
        addressLines: String(fd.get('addressLines'))
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        officeHours: String(fd.get('officeHours'))
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        mapQueryUrl: String(fd.get('mapQueryUrl')).trim(),
        mapEmbedUrl: String(fd.get('mapEmbedUrl')).trim(),
        phones,
      };
    };

    const form = document.getElementById('contact-form');
    form.addEventListener('input', () => setDirty(true));

    document.getElementById('add-phone-btn').addEventListener('click', () => {
      syncContactFromDom();
      state.data.contact.phones.push({ label: 'Office', number: '', tel: '' });
      setDirty(true);
      renderContact();
    });

    form.querySelectorAll('[data-del-ph]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncContactFromDom();
        state.data.contact.phones.splice(Number(btn.dataset.delPh), 1);
        setDirty(true);
        renderContact();
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncContactFromDom();
      await persistData('Contact details updated');
      renderContact();
    });
  }

  function buildPublicOnlyPayload(data) {
    const rooms = Array.isArray(data.rooms) ? data.rooms : [];
    let totalBeds = 0;
    let occupiedBeds = 0;
    for (const room of rooms) {
      if (room.status === 'Maintenance') continue;
      const t = Math.max(0, Number(room.totalBeds) || 0);
      const o = Math.min(t, Math.max(0, Number(room.occupiedBeds) || 0));
      totalBeds += t;
      occupiedBeds += o;
    }
    return {
      general: data.general,
      pricing: data.pricing,
      amenities: data.amenities,
      rules: data.rules,
      gallery: data.gallery,
      contact: data.contact,
      availability: {
        totalBeds,
        occupiedBeds,
        availableBeds: Math.max(0, totalBeds - occupiedBeds),
      },
    };
  }

  function renderSettings() {
    const syncNote =
      state.mode === 'server'
        ? 'Your <code>public/</code> folder is automatically updated every time you save changes.'
        : 'Download a standalone <code>index.html</code> containing your latest PG edits (without any dashboard or private resident data).';

    el.contentBody.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.35rem;">Publish Public Website Only</h3>
          <p class="card-subtitle" style="margin-bottom:1rem;">${syncNote}</p>
          <div style="display:flex; flex-direction:column; gap:0.75rem;">
            <button id="export-public-html-btn" class="btn btn-primary">Download Public index.html (No Dashboard)</button>
            <button id="export-public-json-btn" class="btn btn-secondary">Download Public pg-data.json</button>
          </div>
          <p class="card-subtitle" style="margin-top:0.85rem;">Upload the <code>public/</code> folder (or downloaded <code>index.html</code>) to <strong>Cloudflare Pages</strong> to make only the PG website public.</p>
        </div>

        <form id="pw-form" class="card">
          <h3 class="card-title" style="margin-bottom:0.35rem;">Change Admin Password</h3>
          <p class="card-subtitle" style="margin-bottom:1rem;">Update your dashboard password from the default credentials.</p>
          <div class="form-group">
            <label>Current Password</label>
            <input type="password" name="currentPassword" class="form-control" required>
          </div>
          <div class="form-group">
            <label>New Password (min 6 chars)</label>
            <input type="password" name="newPassword" class="form-control" minlength="6" required>
          </div>
          <button type="submit" class="btn btn-primary">Update Password</button>
        </form>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.35rem;">Backup, Restore &amp; Reset</h3>
          <p class="card-subtitle" style="margin-bottom:1rem;">Export full dashboard data as JSON, import a backup, or restore defaults.</p>
          <div style="display:flex; flex-direction:column; gap:0.75rem;">
            <button id="export-json-btn" class="btn btn-navy">Download Full Backup (JSON)</button>
            <label class="btn btn-secondary" style="cursor:pointer;">
              Import Backup JSON
              <input type="file" id="import-json-input" accept="application/json,.json" class="hidden">
            </label>
            <button id="reset-defaults-btn" class="btn btn-danger">Reset PG Data to Defaults</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('export-public-html-btn').addEventListener('click', async () => {
      try {
        const res = await fetch('public/index.html', { cache: 'no-store' });
        if (!res.ok) throw new Error('Could not load public/index.html template (start server.js or upload public/ folder)');
        const html = await res.text();
        const payload = buildPublicOnlyPayload(state.data);
        const safeJson = JSON.stringify(payload).replace(/<\//g, '<\\/');
        const updated = html.replace(
          /<script id="pg-public-data" type="application\/json">[\s\S]*?<\/script>/,
          `<script id="pg-public-data" type="application/json">${safeJson}</script>`
        );
        const blob = new Blob([updated], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'index.html';
        a.click();
        URL.revokeObjectURL(url);
        toast('Downloaded standalone public index.html', 'success');
      } catch (err) {
        toast(err.message || 'Failed to export public site', 'error');
      }
    });

    document.getElementById('export-public-json-btn').addEventListener('click', () => {
      const payload = buildPublicOnlyPayload(state.data);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pg-data.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await changePassword(String(fd.get('currentPassword')), String(fd.get('newPassword')));
        e.target.reset();
        toast('Admin password updated', 'success');
      } catch (err) {
        toast(err.message || 'Password update failed', 'error');
      }
    });

    document.getElementById('export-json-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lokesh-pg-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('import-json-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed || !parsed.general || !Array.isArray(parsed.pricing)) {
          throw new Error('Invalid PG backup JSON structure');
        }
        state.data = parsed;
        await persistData('Backup imported and saved');
        renderSettings();
      } catch (err) {
        toast(err.message || 'Failed to import JSON', 'error');
      }
    });

    document.getElementById('reset-defaults-btn').addEventListener('click', async () => {
      if (!confirm('Reset all PG content, rooms, and inquiries back to default values?')) return;
      try {
        state.data = await resetDefaults();
        setDirty(false);
        updateSidebarBadges();
        toast('Restored default PG data', 'success');
        renderSettings();
      } catch (err) {
        toast(err.message || 'Reset failed', 'error');
      }
    });
  }

  function renderSection() {
    switch (state.section) {
      case 'overview':
        return renderOverview();
      case 'rooms':
        return renderRooms();
      case 'residents':
        return renderResidents();
      case 'inquiries':
        return renderInquiries();
      case 'general':
        return renderGeneral();
      case 'pricing':
        return renderPricing();
      case 'amenities':
        return renderAmenities();
      case 'rules':
        return renderRules();
      case 'gallery':
        return renderGallery();
      case 'contact':
        return renderContact();
      case 'settings':
        return renderSettings();
      default:
        return renderOverview();
    }
  }

  async function enterDashboard() {
    state.data = await loadDashboardData();
    el.authScreen.classList.add('hidden');
    el.appShell.classList.remove('hidden');
    updateSidebarBadges();
    setSection(state.section);
  }

  function showAuthScreen() {
    el.appShell.classList.add('hidden');
    el.authScreen.classList.remove('hidden');
  }

  async function init() {
    state.mode = await detectMode();
    updateModeIndicators();

    el.modalClose.addEventListener('click', closeModal);
    el.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });

    el.mobileMenuBtn.addEventListener('click', () => {
      el.sidebar.classList.toggle('open');
      el.sidebarOverlay.classList.toggle('open');
    });
    el.sidebarOverlay.addEventListener('click', () => {
      el.sidebar.classList.remove('open');
      el.sidebarOverlay.classList.remove('open');
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => setSection(btn.dataset.section));
    });

    el.saveAllBtn.addEventListener('click', async () => {
      if (typeof state.syncBeforeSave === 'function') {
        state.syncBeforeSave();
      }
      const currentForm = el.contentBody.querySelector('form');
      if (currentForm && typeof currentForm.requestSubmit === 'function') {
        currentForm.requestSubmit();
      } else {
        await persistData('All changes saved');
      }
    });

    el.logoutBtn.addEventListener('click', async () => {
      await logout();
      showAuthScreen();
    });

    el.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.authError.classList.add('hidden');
      try {
        await login(el.loginUsername.value, el.loginPassword.value);
        el.loginPassword.value = '';
        await enterDashboard();
      } catch (err) {
        el.authError.textContent = err.message || 'Sign in failed';
        el.authError.classList.remove('hidden');
      }
    });

    window.addEventListener('beforeunload', (e) => {
      if (state.dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    try {
      const session = await getSession();
      if (session && session.authenticated) {
        await enterDashboard();
      } else {
        showAuthScreen();
      }
    } catch {
      showAuthScreen();
    }
  }

  init();
})();
