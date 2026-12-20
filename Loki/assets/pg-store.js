(function (global) {
  'use strict';

  const STORAGE_KEY = 'lokesh_pg_data_v1';
  const LOCAL_AUTH_KEY = 'lokesh_pg_local_auth_v1';
  const LOCAL_SESSION_KEY = 'lokesh_pg_local_session_v1';

  const DEFAULT_DATA = {
    general: {
      pgName: 'Lokesh PG',
      pageTitle: 'Lokesh PG - Comfortable & Secure Accommodation in Hinjawadi',
      metaDescription:
        'Comfortable 1, 2 & 3 sharing rooms for students and working professionals in Hinjawadi Phase 1. Ladies & Gents accommodation with homely food and all amenities.',
      badge: 'Ladies & Gents Accommodation',
      heroSubtitle:
        'Comfortable, secure 1, 2 & 3 sharing rooms for students and working professionals in the heart of Hinjawadi',
      highlights: ['Separate Wings', '4.8 Rating', 'Flexible Plans'],
      securityDeposit: '₹2,000 (refundable)',
      foodPolicy: 'Available with or without mess service',
      whatsappNumber: '919637760123',
      primaryCallNumber: '+919637760123',
      footerCopy: '© 2026 Lokesh PG. All rights reserved.',
      footerLocation: 'Hinjawadi Phase 1, Hinjawadi, Maharashtra 411057',
    },
    pricing: [
      {
        id: 'plan-3-sharing',
        name: '3-Sharing Room',
        price: 5500,
        period: 'per month',
        featured: false,
        badgeText: '',
        bedsCount: 3,
        features: [
          'Three single beds',
          'Individual lockers',
          'Shared washroom access',
          'Tiled flooring',
          'Good ventilation',
          'Food service available',
        ],
      },
      {
        id: 'plan-2-sharing',
        name: '2-Sharing Room',
        price: 6500,
        period: 'per month',
        featured: true,
        badgeText: 'Most Popular',
        bedsCount: 2,
        features: [
          'Twin sharing room',
          'Two single beds',
          'Personal lockers',
          'Spacious layout',
          'Better privacy',
          'Food service available',
        ],
      },
      {
        id: 'plan-1-sharing',
        name: '1-Sharing Room',
        price: 7000,
        period: 'per month',
        featured: false,
        badgeText: '',
        bedsCount: 1,
        features: [
          'Private single room',
          'Single comfortable bed',
          'Personal locker',
          'Attached/dedicated washroom',
          'Maximum privacy',
          'Food service available',
        ],
      },
    ],
    amenities: [
      { id: 'am-1', name: 'Separate Ladies & Gents Wings', icon: 'users', enabled: true },
      { id: 'am-2', name: 'Furnished Beds & Lockers', icon: 'bed', enabled: true },
      { id: 'am-3', name: 'Homely Mess / Food Service', icon: 'food', enabled: true },
      { id: 'am-4', name: 'High-Speed Wi-Fi', icon: 'wifi', enabled: true },
      { id: 'am-5', name: '24/7 Power & Water Backup', icon: 'bolt', enabled: true },
      { id: 'am-6', name: 'CCTV Security Surveillance', icon: 'shield', enabled: true },
      { id: 'am-7', name: 'Regular Housekeeping', icon: 'calendar', enabled: true },
      { id: 'am-8', name: 'Laundry Facilities', icon: 'sparkles', enabled: true },
    ],
    rules: [
      {
        id: 'rule-timings',
        title: 'Entry & Exit Timings',
        items: [
          'Ladies Wing: 9:00 PM (Sunday-Thursday), 10:00 PM (Friday-Saturday)',
          'Gents Wing: 11:00 PM (All days)',
          'Late entry requires prior intimation to warden',
        ],
      },
      {
        id: 'rule-visitors',
        title: 'Visitor Policy',
        items: [
          'Visitors allowed in common area only (not in rooms)',
          'Visitor timings: 10:00 AM to 8:00 PM',
          'Overnight stays not permitted',
        ],
      },
      {
        id: 'rule-notice',
        title: 'Notice Period & Vacating',
        items: [
          '15 days notice period required for vacating',
          'Security deposit refunded within 7 days of vacating',
          'Room must be left in clean condition',
        ],
      },
      {
        id: 'rule-general',
        title: 'General Rules',
        items: [
          'Maintain cleanliness in rooms and common areas',
          'No cooking allowed in rooms',
          "Respect fellow residents' peace and privacy",
        ],
      },
    ],
    gallery: [
      { id: 'gal-1', category: 'exterior', caption: 'Building Exterior', src: 'images/exterior.jpg' },
      { id: 'gal-2', category: 'rooms', caption: 'Room Interiors', src: 'images/room1.jpg' },
      { id: 'gal-3', category: 'rooms', caption: 'Twin Sharing Setup', src: 'images/room2.jpg' },
      { id: 'gal-4', category: 'facilities', caption: 'Common & Dining Area', src: 'images/PG5.jpeg' },
    ],
    contact: {
      addressLines: ['Lokesh PG (Ladies & Gents)', 'Hinjawadi Phase 1, Hinjawadi', 'Maharashtra 411057'],
      mapQueryUrl:
        'https://www.google.com/maps/search/?api=1&query=Lokesh+PG,+Hinjawadi+Phase+1+Hinjawadi+Maharashtra+411057',
      mapEmbedUrl:
        'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3796.660808215851!2d73.739!3d18.594!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bc2b9a8c3e3e3e3%3A0x1234567890abcdef!2sHinjawadi%20Phase%201%2C%20Pune%2C%20Maharashtra!5e0!3m2!1sen!2sin!4v1234567890',
      phones: [
        { label: 'Primary', number: '+91 96377 60123', tel: '+919637760123' },
        { label: 'Secondary', number: '+91 83318 33046', tel: '+918331833046' },
      ],
      officeHours: ['Monday - Saturday: 10:00 AM - 7:00 PM', 'Sunday: 10:00 AM - 2:00 PM'],
    },
    rooms: [
      {
        id: 'rm-101',
        roomNumber: '101',
        wing: 'Ladies',
        floor: '1st Floor',
        sharingType: '2-Sharing',
        totalBeds: 2,
        occupiedBeds: 2,
        rentPerBed: 6500,
        status: 'Full',
        notes: 'Attached washroom, balcony',
      },
      {
        id: 'rm-102',
        roomNumber: '102',
        wing: 'Ladies',
        floor: '1st Floor',
        sharingType: '3-Sharing',
        totalBeds: 3,
        occupiedBeds: 2,
        rentPerBed: 5500,
        status: 'Available',
        notes: '1 bed vacant near window',
      },
      {
        id: 'rm-201',
        roomNumber: '201',
        wing: 'Gents',
        floor: '2nd Floor',
        sharingType: '2-Sharing',
        totalBeds: 2,
        occupiedBeds: 1,
        rentPerBed: 6500,
        status: 'Available',
        notes: '1 bed available immediately',
      },
      {
        id: 'rm-202',
        roomNumber: '202',
        wing: 'Gents',
        floor: '2nd Floor',
        sharingType: '1-Sharing',
        totalBeds: 1,
        occupiedBeds: 1,
        rentPerBed: 7000,
        status: 'Full',
        notes: 'Dedicated washroom',
      },
      {
        id: 'rm-301',
        roomNumber: '301',
        wing: 'Gents',
        floor: '3rd Floor',
        sharingType: '3-Sharing',
        totalBeds: 3,
        occupiedBeds: 2,
        rentPerBed: 5500,
        status: 'Available',
        notes: 'Corner ventilated room',
      },
    ],
    residents: [
      {
        id: 'res-1',
        name: 'Priya Deshmukh',
        phone: '9823011223',
        wing: 'Ladies',
        roomNumber: '101',
        bedLabel: 'Bed A',
        moveInDate: '2026-06-01',
        monthlyRent: 6500,
        depositPaid: 2000,
        rentStatus: 'Paid',
        foodIncluded: true,
        notes: 'IT Park Phase 1 employee',
      },
      {
        id: 'res-2',
        name: 'Sneha Kulkarni',
        phone: '9765432109',
        wing: 'Ladies',
        roomNumber: '101',
        bedLabel: 'Bed B',
        moveInDate: '2026-07-15',
        monthlyRent: 6500,
        depositPaid: 2000,
        rentStatus: 'Pending',
        foodIncluded: true,
        notes: 'Rent due on 5th',
      },
      {
        id: 'res-3',
        name: 'Rahul Sharma',
        phone: '9890123456',
        wing: 'Gents',
        roomNumber: '201',
        bedLabel: 'Bed A',
        moveInDate: '2026-05-10',
        monthlyRent: 6500,
        depositPaid: 2000,
        rentStatus: 'Paid',
        foodIncluded: true,
        notes: '',
      },
      {
        id: 'res-4',
        name: 'Amit Patel',
        phone: '9922334455',
        wing: 'Gents',
        roomNumber: '202',
        bedLabel: 'Single',
        moveInDate: '2026-04-01',
        monthlyRent: 7000,
        depositPaid: 2000,
        rentStatus: 'Paid',
        foodIncluded: false,
        notes: 'Without mess plan',
      },
    ],
    inquiries: [
      {
        id: 'inq-1',
        name: 'Ananya Verma',
        phone: '9876543210',
        gender: 'ladies',
        sharing: '2-sharing',
        moveInDate: '2027-01-01',
        status: 'New',
        notes: 'Requested weekend visit',
        createdAt: '2026-12-16T10:30:00.000Z',
      },
    ],
  };

  const AMENITY_ICONS = {
    users:
      '<svg fill="currentColor" viewBox="0 0 20 20"><path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"/></svg>',
    bed:
      '<svg fill="currentColor" viewBox="0 0 24 24"><path d="M3 7v10h2v-2h14v2h2V11a3 3 0 00-3-3h-7v5H5V7H3zm4 4a2 2 0 100-4 2 2 0 000 4z"/></svg>',
    food:
      '<svg fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clip-rule="evenodd"/></svg>',
    wifi:
      '<svg fill="currentColor" viewBox="0 0 20 20"><path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z"/></svg>',
    bolt:
      '<svg fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clip-rule="evenodd"/></svg>',
    shield:
      '<svg fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z"/></svg>',
    calendar:
      '<svg fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clip-rule="evenodd"/></svg>',
    sparkles:
      '<svg fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M5 2a2 2 0 00-2 2v14l3.5-2 3.5 2 3.5-2 3.5 2V4a2 2 0 00-2-2H5zm2.5 3a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm4 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" clip-rule="evenodd"/></svg>',
  };

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(value) {
    const num = Number(value) || 0;
    return '₹' + num.toLocaleString('en-IN');
  }

  function placeholderSvg(caption, category) {
    const label = escapeHtml(caption || 'Lokesh PG');
    const cat = escapeHtml((category || 'photo').toUpperCase());
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1a2a3a"/><stop offset="100%" stop-color="#2d4a5c"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><rect x="36" y="36" width="728" height="528" rx="18" fill="none" stroke="#d4a843" stroke-opacity="0.45" stroke-width="2"/><text x="400" y="275" text-anchor="middle" fill="#e8c56d" font-family="Arial,sans-serif" font-size="18" letter-spacing="3">${cat}</text><text x="400" y="325" text-anchor="middle" fill="#ffffff" font-family="Georgia,serif" font-size="34" font-weight="bold">${label}</text><text x="400" y="370" text-anchor="middle" fill="#d4d4d4" font-family="Arial,sans-serif" font-size="16">Upload or link an image in Dashboard</text></svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function readLocalData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = clone(DEFAULT_DATA);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      return JSON.parse(raw);
    } catch {
      return clone(DEFAULT_DATA);
    }
  }

  function writeLocalData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function getLocalAuth() {
    try {
      const raw = localStorage.getItem(LOCAL_AUTH_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    const init = { username: 'admin', password: 'lokeshpg2025' };
    localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(init));
    return init;
  }

  let cachedMode = null;

  async function detectMode() {
    if (cachedMode) return cachedMode;
    if (global.location.protocol === 'file:') {
      cachedMode = 'local';
      return cachedMode;
    }
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok) {
          cachedMode = 'server';
          return cachedMode;
        }
      }
    } catch {
      // fallback to local
    }
    cachedMode = 'local';
    return cachedMode;
  }

  async function apiJson(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(payload.error || `Request failed (${res.status})`);
    }
    return payload;
  }

  async function getSession() {
    const mode = await detectMode();
    if (mode === 'server') {
      return apiJson('/api/auth/session');
    }
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return { authenticated: false, username: null };
    try {
      const parsed = JSON.parse(raw);
      return { authenticated: Boolean(parsed.authenticated), username: parsed.username || null };
    } catch {
      return { authenticated: false, username: null };
    }
  }

  async function login(username, password) {
    const mode = await detectMode();
    if (mode === 'server') {
      return apiJson('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
    }
    const auth = getLocalAuth();
    if (username.trim() !== auth.username || password !== auth.password) {
      throw new Error('Invalid username or password');
    }
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify({ authenticated: true, username: auth.username }));
    return { ok: true, username: auth.username };
  }

  async function logout() {
    const mode = await detectMode();
    if (mode === 'server') {
      return apiJson('/api/auth/logout', { method: 'POST' });
    }
    localStorage.removeItem(LOCAL_SESSION_KEY);
    return { ok: true };
  }

  async function changePassword(currentPassword, newPassword) {
    const mode = await detectMode();
    if (mode === 'server') {
      return apiJson('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    }
    const auth = getLocalAuth();
    if (currentPassword !== auth.password) {
      throw new Error('Current password is incorrect');
    }
    if (!newPassword || newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters');
    }
    auth.password = newPassword;
    localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(auth));
    return { ok: true };
  }

  async function loadPublicData() {
    const mode = await detectMode();
    if (mode === 'server') {
      return apiJson('/api/pg');
    }
    return readLocalData();
  }

  async function loadDashboardData() {
    const mode = await detectMode();
    if (mode === 'server') {
      return apiJson('/api/dashboard');
    }
    return readLocalData();
  }

  async function saveData(data) {
    const mode = await detectMode();
    if (mode === 'server') {
      const res = await apiJson('/api/pg', {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      return res.data;
    }
    writeLocalData(data);
    return data;
  }

  async function submitInquiry(inquiry) {
    const mode = await detectMode();
    if (mode === 'server') {
      return apiJson('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify(inquiry),
      });
    }
    const data = readLocalData();
    const record = {
      id: `inq-${Date.now()}`,
      name: inquiry.name,
      phone: inquiry.phone,
      gender: inquiry.gender,
      sharing: inquiry.sharing,
      moveInDate: inquiry.moveInDate || '',
      status: 'New',
      notes: '',
      createdAt: new Date().toISOString(),
    };
    data.inquiries = [record, ...(data.inquiries || [])];
    writeLocalData(data);
    return { ok: true, inquiry: record };
  }

  async function uploadImage(file) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
    const mode = await detectMode();
    if (mode === 'server') {
      const res = await apiJson('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      return res.url;
    }
    return dataUrl;
  }

  async function resetDefaults() {
    const mode = await detectMode();
    if (mode === 'server') {
      const res = await apiJson('/api/reset', { method: 'POST' });
      return res.data;
    }
    const fresh = clone(DEFAULT_DATA);
    writeLocalData(fresh);
    return fresh;
  }

  global.PGStore = {
    DEFAULT_DATA,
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
    loadPublicData,
    loadDashboardData,
    saveData,
    submitInquiry,
    uploadImage,
    resetDefaults,
  };
})(window);
