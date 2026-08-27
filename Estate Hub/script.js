/**
 * EstateHub — script.js
 * Handles: Page/Tab navigation, Authentication & Session State,
 *          Google Sign-In, Dynamic User Profiles,
 *          Chart.js initialization, Upload preview,
 *          Sidebar toggle, Property filters, Pagination, Toast
 */

'use strict';

/* ═══════════════════════════════════════════════════════════
   1. AUTHENTICATION & SESSION STATE
   ═══════════════════════════════════════════════════════════ */

const AUTH_STORAGE_KEY = 'estatehub_auth_user';

/**
 * Escapes HTML characters to prevent XSS.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Derives a clean display name from an email address or username string.
 * Examples:
 *   'moumita.paul@example.com' -> 'Moumita Paul'
 *   'moumita@gmail.com'        -> 'Moumita'
 *   'alex_turner@domain.com'   -> 'Alex Turner'
 *   'john.doe.99@test.com'     -> 'John Doe'
 *   'Moumita Paul'             -> 'Moumita Paul'
 * @param {string} input
 * @returns {string}
 */
function formatNameFromEmail(input) {
  if (!input) return 'Agent';
  const cleanInput = input.trim();
  const usernamePart = cleanInput.includes('@') ? cleanInput.split('@')[0] : cleanInput;
  const words = usernamePart
    .replace(/[0-9]+$/g, '')
    .split(/[\._\-\s]+/)
    .filter(Boolean);

  if (!words.length) return usernamePart || 'Agent';

  return words
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Computes up to 2 uppercase initials for avatar display.
 * Examples:
 *   'Moumita Paul' -> 'MP'
 *   'Moumita'      -> 'MO'
 *   'Alex Turner'  -> 'AT'
 * @param {string} name
 * @returns {string}
 */
function getInitials(name) {
  if (!name) return 'AG';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Global authentication state controller.
 */
const AuthState = {
  currentUser: null,

  /**
   * Initializes auth state from persistent storage.
   * @returns {boolean} true if user was restored
   */
  init() {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY) || sessionStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        this.currentUser = JSON.parse(stored);
        this.updateUI(this.currentUser);
        return true;
      }
    } catch (e) {
      console.error('AuthState.init error:', e);
    }
    return false;
  },

  /**
   * Logs in a user, persists state, and updates the entire UI.
   * @param {{ name: string, email?: string, avatar?: string }} user
   * @param {boolean} [remember=true]
   */
  login(user, remember = true) {
    if (!user || !user.name) {
      user = { ...user, name: 'Agent' };
    }
    this.currentUser = user;
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      if (!remember) {
        sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      }
    } catch (e) {
      console.error('AuthState.login error:', e);
    }
    this.updateUI(user);
  },

  /**
   * Logs out the current user and clears persistent state.
   */
  logout() {
    this.currentUser = null;
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (e) {
      console.error('AuthState.logout error:', e);
    }
    this.resetUI();
  },

  /**
   * @returns {object|null}
   */
  getUser() {
    return this.currentUser;
  },

  /**
   * @returns {boolean}
   */
  isAuthenticated() {
    return !!this.currentUser;
  },

  /**
   * Updates all UI elements with the current user's profile info.
   * @param {object} user
   */
  updateUI(user) {
    if (!user) return;
    const name = user.name || 'Agent';
    const initials = user.avatar || getInitials(name);

    // Sidebar Profile
    const sidebarName = document.getElementById('sidebar-user-name');
    if (sidebarName) sidebarName.textContent = name;
    const sidebarAvatar = document.getElementById('sidebar-avatar');
    if (sidebarAvatar) sidebarAvatar.textContent = initials;

    // Topbar Profile
    const topbarName = document.getElementById('topbar-user-name');
    if (topbarName) topbarName.textContent = name;
    const topbarAvatar = document.getElementById('topbar-avatar');
    if (topbarAvatar) topbarAvatar.textContent = initials;

    // Dashboard Greeting & Subtitle
    const dashSubtitle = document.getElementById('dashboard-subtitle');
    if (dashSubtitle) {
      dashSubtitle.innerHTML = `Welcome back, <strong>${escapeHtml(name)}!</strong> Here's what's happening today.`;
    }

    // Dynamic breadcrumb for dashboard page
    if (PAGE_CONFIG['dashboard-page']) {
      PAGE_CONFIG['dashboard-page'].breadcrumb = `Welcome back, ${name}!`;
    }

    const breadcrumbEl = document.getElementById('breadcrumb-current');
    if (breadcrumbEl && (currentPage === 'dashboard-page' || currentPage === 'login-page')) {
      breadcrumbEl.textContent = `Welcome back, ${name}!`;
    }
  },

  /**
   * Resets all UI elements and form fields on logout.
   */
  resetUI() {
    const sidebarName = document.getElementById('sidebar-user-name');
    if (sidebarName) sidebarName.textContent = 'Agent';
    const sidebarAvatar = document.getElementById('sidebar-avatar');
    if (sidebarAvatar) sidebarAvatar.textContent = '--';

    const topbarName = document.getElementById('topbar-user-name');
    if (topbarName) topbarName.textContent = 'Agent';
    const topbarAvatar = document.getElementById('topbar-avatar');
    if (topbarAvatar) topbarAvatar.textContent = '--';

    const dashSubtitle = document.getElementById('dashboard-subtitle');
    if (dashSubtitle) {
      dashSubtitle.innerHTML = `Welcome back! Here's what's happening today.`;
    }

    if (PAGE_CONFIG['dashboard-page']) {
      PAGE_CONFIG['dashboard-page'].breadcrumb = 'Dashboard';
    }

    const breadcrumbEl = document.getElementById('breadcrumb-current');
    if (breadcrumbEl) {
      breadcrumbEl.textContent = 'Dashboard';
    }

    const emailInput = document.getElementById('login-email');
    const pwdInput = document.getElementById('login-password');
    const rememberMe = document.getElementById('remember-me');
    if (emailInput) emailInput.value = '';
    if (pwdInput) pwdInput.value = '';
    if (rememberMe) rememberMe.checked = false;
  }
};


/* ═══════════════════════════════════════════════════════════
   2. PAGE NAVIGATION
   ═══════════════════════════════════════════════════════════ */

/**
 * All navigable page IDs and their display metadata.
 * Maps page ID → { label, breadcrumb, navId }
 */
const PAGE_CONFIG = {
  'login-page': {
    label: 'Sign In',
    isLogin: true,
  },
  'dashboard-page': {
    label: 'Dashboard',
    breadcrumb: 'Dashboard',
    navId: 'nav-dashboard',
  },
  'my-properties-page': {
    label: 'My Properties',
    breadcrumb: 'Manage your listings',
    navId: 'nav-properties',
  },
  'add-property-page': {
    label: 'Add Property',
    breadcrumb: 'Create a new listing',
    navId: 'nav-add-property',
  },
};

/** Currently active page ID */
let currentPage = 'login-page';

/**
 * Navigate to a given page by ID.
 * Handles login/app-shell visibility, sidebar active state,
 * breadcrumb text, and smooth scroll to top.
 * @param {string} pageId - The target page element ID
 */
function navigateTo(pageId) {
  if (!PAGE_CONFIG[pageId]) {
    console.warn(`navigateTo: unknown page "${pageId}"`);
    return;
  }

  const config = PAGE_CONFIG[pageId];
  const isLoginPage = config.isLogin === true;

  // ── Toggle Login vs App Shell ──
  const loginEl = document.getElementById('login-page');
  const appShell = document.getElementById('app-shell');

  if (isLoginPage) {
    if (loginEl) loginEl.classList.add('active');
    if (appShell) appShell.classList.add('hidden');
    currentPage = pageId;
    return;
  }

  if (loginEl) loginEl.classList.remove('active');
  if (appShell) appShell.classList.remove('hidden');

  // ── Deactivate all page-contents ──
  document.querySelectorAll('.page-content').forEach(el => el.classList.remove('active'));

  // ── Activate target page ──
  const target = document.getElementById(pageId);
  if (target) {
    target.classList.add('active');
    target.scrollTop = 0;
  }

  // ── Update breadcrumb dynamically ──
  const breadcrumbEl = document.getElementById('breadcrumb-current');
  if (breadcrumbEl) {
    if (pageId === 'dashboard-page') {
      const user = AuthState.getUser();
      breadcrumbEl.textContent = user ? `Welcome back, ${user.name}!` : 'Dashboard';
    } else if (config.breadcrumb) {
      breadcrumbEl.textContent = config.breadcrumb;
    }
  }

  // ── Update sidebar active link ──
  document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
  if (config.navId) {
    const activeNav = document.getElementById(config.navId);
    if (activeNav) activeNav.classList.add('active');
  }

  // ── Close sidebar on mobile if open ──
  const sidebar = document.getElementById('sidebar');
  if (sidebar && window.innerWidth <= 768) {
    sidebar.classList.remove('open');
    const overlay = document.getElementById('sidebar-overlay');
    if (overlay) overlay.style.display = 'none';
  }

  currentPage = pageId;

  // ── Re-initialize Chart if navigating to dashboard ──
  if (pageId === 'dashboard-page') {
    initChart();
  }
}


/* ═══════════════════════════════════════════════════════════
   3. PASSWORD VISIBILITY TOGGLE
   ═══════════════════════════════════════════════════════════ */

function initPasswordToggle() {
  const toggleBtn = document.getElementById('toggle-pwd-btn');
  const pwdInput  = document.getElementById('login-password');
  const eyeIcon   = document.getElementById('pwd-eye-icon');

  if (!toggleBtn || !pwdInput || !eyeIcon) return;

  toggleBtn.addEventListener('click', () => {
    const isPassword = pwdInput.type === 'password';
    pwdInput.type    = isPassword ? 'text' : 'password';
    eyeIcon.className = isPassword
      ? 'fa-regular fa-eye-slash'
      : 'fa-regular fa-eye';
    toggleBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
  });
}


/* ═══════════════════════════════════════════════════════════
   4. CHART.JS — PROPERTY VIEWS LINE CHART
   ═══════════════════════════════════════════════════════════ */

let viewsChartInstance = null;

const CHART_DATA = {
  month: {
    labels: ['May 1', 'May 4', 'May 7', 'May 10', 'May 14', 'May 17', 'May 21', 'May 24', 'May 28'],
    data:   [80,  140, 110, 195, 160, 230, 205, 280, 390],
  },
  week: {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    data:   [45, 72, 58, 95, 110, 85, 130],
  },
  year: {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    data:   [320, 410, 390, 520, 610, 740, 690, 820, 780, 950, 880, 1100],
  },
};

function initChart(period = 'month') {
  const canvas = document.getElementById('views-chart');
  if (!canvas || typeof Chart === 'undefined') return;

  if (viewsChartInstance) {
    viewsChartInstance.destroy();
    viewsChartInstance = null;
  }

  const { labels, data } = CHART_DATA[period] || CHART_DATA.month;

  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 200);
  gradient.addColorStop(0, 'rgba(37, 99, 235, 0.18)');
  gradient.addColorStop(1, 'rgba(37, 99, 235, 0.0)');

  viewsChartInstance = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Views',
        data,
        borderColor: '#2563EB',
        backgroundColor: gradient,
        borderWidth: 2.5,
        fill: true,
        tension: 0.42,
        pointBackgroundColor: '#fff',
        pointBorderColor: '#2563EB',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: '#2563EB',
        pointHoverBorderColor: '#fff',
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A',
          titleColor: '#94A3B8',
          bodyColor: '#F8FAFC',
          padding: 12,
          cornerRadius: 10,
          displayColors: false,
          callbacks: {
            title: (items) => items[0].label,
            label: (item) => ` ${item.raw} views`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 },
            color: '#94A3B8',
          },
          border: { display: false },
        },
        y: {
          beginAtZero: true,
          grid: { color: '#F1F5F9', lineWidth: 1 },
          ticks: {
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 },
            color: '#94A3B8',
            stepSize: 100,
          },
          border: { display: false, dash: [4, 4] },
        },
      },
    },
  });
}

function initChartPeriodSelector() {
  const select = document.getElementById('chart-period');
  if (!select) return;
  select.addEventListener('change', () => initChart(select.value));
}


/* ═══════════════════════════════════════════════════════════
   5. SIDEBAR TOGGLE (Mobile)
   ═══════════════════════════════════════════════════════════ */

function initSidebarToggle() {
  const menuBtn = document.getElementById('menu-toggle');
  const sidebar = document.getElementById('sidebar');
  if (!menuBtn || !sidebar) return;

  let overlay = document.getElementById('sidebar-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'sidebar-overlay';
    overlay.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15,23,42,0.45);
      z-index: 150;
      backdrop-filter: blur(2px);
      transition: opacity 200ms ease;
    `;
    document.body.appendChild(overlay);
  }

  menuBtn.addEventListener('click', () => {
    const isOpen = sidebar.classList.toggle('open');
    overlay.style.display = isOpen ? 'block' : 'none';
  });

  overlay.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.style.display = 'none';
  });
}


/* ═══════════════════════════════════════════════════════════
   6. PROPERTIES DATA & PAGINATION MANAGER
   ═══════════════════════════════════════════════════════════ */

/** Master dataset of properties organized by Sale (Page 1), Rent (Page 2), and Commercial/Other (Page 3) */
let propertiesList = [
  // ── Page 1: For Sale Listings ──
  {
    id: 1,
    title: 'Modern Luxury Villa',
    location: 'Bangalore, Karnataka',
    price: '₹ 2,45,00,000',
    status: 'sale',
    type: 'villa',
    beds: '4 BHK',
    baths: '3 Bath',
    area: '3,200 sq.ft',
    image: 'images/property_villa1.png',
    page: 1
  },
  {
    id: 2,
    title: '2BHK Luxury Apartment',
    location: 'Mumbai, Maharashtra',
    price: '₹ 85,00,000',
    status: 'sale',
    type: 'apartment',
    beds: '2 BHK',
    baths: '2 Bath',
    area: '1,050 sq.ft',
    image: 'images/property_apartment1.png',
    page: 1
  },
  {
    id: 3,
    title: '3BHK Premium Apartment',
    location: 'Pune, Maharashtra',
    price: '₹ 1,20,00,000',
    status: 'sale',
    type: 'apartment',
    beds: '3 BHK',
    baths: '2 Bath',
    area: '1,800 sq.ft',
    image: 'images/property_apartment2.png',
    page: 1
  },
  {
    id: 4,
    title: 'Skyline Luxury Penthouse',
    location: 'Delhi, Delhi',
    price: '₹ 4,75,00,000',
    status: 'sale',
    type: 'penthouse',
    beds: '6 BHK',
    baths: '5 Bath',
    area: '6,800 sq.ft',
    image: 'images/property_penthouse.png',
    page: 1
  },

  // ── Page 2: For Rent Listings ──
  {
    id: 5,
    title: 'Beachside Villa with Pool',
    location: 'Goa, Goa',
    price: '₹ 1,80,000/mo',
    status: 'rent',
    type: 'villa',
    beds: '5 BHK',
    baths: '4 Bath',
    area: '4,500 sq.ft',
    image: 'images/property_beachvilla.png',
    page: 2
  },
  {
    id: 6,
    title: 'Studio Furnished Apartment',
    location: 'Hyderabad, TS',
    price: '₹ 28,000/mo',
    status: 'rent',
    type: 'apartment',
    beds: '1 BHK',
    baths: '1 Bath',
    area: '620 sq.ft',
    image: 'images/property_apartment1.png',
    page: 2
  },
  {
    id: 7,
    title: 'Seafront 3BHK Apartment',
    location: 'Marine Drive, Mumbai',
    price: '₹ 1,10,000/mo',
    status: 'rent',
    type: 'apartment',
    beds: '3 BHK',
    baths: '3 Bath',
    area: '2,100 sq.ft',
    image: 'images/property_penthouse.png',
    page: 2
  },
  {
    id: 8,
    title: 'Garden View Family Duplex',
    location: 'Whitefield, Bangalore',
    price: '₹ 65,000/mo',
    status: 'rent',
    type: 'villa',
    beds: '4 BHK',
    baths: '3 Bath',
    area: '2,800 sq.ft',
    image: 'images/property_villa1.png',
    page: 2
  },

  // ── Page 3: Commercial & Plots Listings ──
  {
    id: 9,
    title: 'Premium Corporate Office',
    location: 'Indiranagar, Bangalore',
    price: '₹ 3,50,000/mo',
    status: 'rent',
    type: 'commercial',
    beds: 'Office',
    baths: '4 Restrooms',
    area: '4,200 sq.ft',
    image: 'images/property_apartment2.png',
    page: 3
  },
  {
    id: 10,
    title: 'Commercial Business Hub',
    location: 'BKC, Mumbai',
    price: '₹ 8,50,00,000',
    status: 'sale',
    type: 'commercial',
    beds: 'Commercial',
    baths: '6 Restrooms',
    area: '5,500 sq.ft',
    image: 'images/property_penthouse.png',
    page: 3
  },
  {
    id: 11,
    title: 'Prime Gated Villa Plot',
    location: 'ECR, Chennai',
    price: '₹ 95,00,000',
    status: 'sale',
    type: 'plot',
    beds: 'Plot',
    baths: 'Ready to Build',
    area: '2,400 sq.ft',
    image: 'images/property_villa1.png',
    page: 3
  },
  {
    id: 12,
    title: 'High Street Retail Showroom',
    location: 'Connaught Place, Delhi',
    price: '₹ 2,25,00,000',
    status: 'sale',
    type: 'commercial',
    beds: 'Retail',
    baths: '2 Restrooms',
    area: '1,200 sq.ft',
    image: 'images/property_apartment1.png',
    page: 3
  }
];

let currentPropertiesPage = 1;

/**
 * Gets properties filtered by search, dropdown filters, and active pagination page.
 * When status filter is "All":
 *   - Page 1 shows "For Sale" properties
 *   - Page 2 shows "For Rent" properties
 *   - Page 3 shows "Commercial & Other" properties
 * @returns {{ items: Array, totalPages: number }}
 */
function getPropertiesForPage() {
  const searchInput  = document.getElementById('prop-search');
  const statusFilter = document.getElementById('filter-status');
  const typeFilter   = document.getElementById('filter-type');

  const searchVal = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const statusVal = statusFilter ? statusFilter.value : '';
  const typeVal   = typeFilter ? typeFilter.value : '';

  // Base match filter
  const matchesFilter = (p) => {
    const matchSearch = !searchVal ||
      p.title.toLowerCase().includes(searchVal) ||
      p.location.toLowerCase().includes(searchVal);
    const matchType = !typeVal || p.type === typeVal;
    return matchSearch && matchType;
  };

  if (statusVal === 'sale') {
    const saleList = propertiesList.filter(p => p.status === 'sale' && matchesFilter(p));
    return { items: saleList, totalPages: 1 };
  }

  if (statusVal === 'rent') {
    const rentList = propertiesList.filter(p => p.status === 'rent' && matchesFilter(p));
    return { items: rentList, totalPages: 1 };
  }

  // When status is "All":
  // Page 1 -> For Sale
  // Page 2 -> For Rent
  // Page 3 -> Commercial & Plots
  let targetItems = [];
  if (currentPropertiesPage === 1) {
    targetItems = propertiesList.filter(p => p.status === 'sale' && p.type !== 'commercial' && p.type !== 'plot' && matchesFilter(p));
  } else if (currentPropertiesPage === 2) {
    targetItems = propertiesList.filter(p => p.status === 'rent' && p.type !== 'commercial' && matchesFilter(p));
  } else if (currentPropertiesPage === 3) {
    targetItems = propertiesList.filter(p => (p.type === 'commercial' || p.type === 'plot' || p.page === 3) && matchesFilter(p));
  } else {
    targetItems = propertiesList.filter(p => matchesFilter(p));
  }

  return { items: targetItems, totalPages: 3 };
}

/**
 * Renders the property cards for the currently active page and updates pagination controls.
 */
function renderProperties() {
  const grid = document.getElementById('properties-grid');
  const paginationNumbers = document.getElementById('pagination-numbers');
  const prevBtn = document.getElementById('prev-page');
  const nextBtn = document.getElementById('next-page');

  if (!grid) return;

  const { items, totalPages } = getPropertiesForPage();

  // Constrain current page
  if (currentPropertiesPage > totalPages) {
    currentPropertiesPage = totalPages;
  }
  if (currentPropertiesPage < 1) {
    currentPropertiesPage = 1;
  }

  // ── Render Cards ──
  if (items.length === 0) {
    grid.innerHTML = `
      <div class="no-results-msg" style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; color: var(--text-muted);">
        <i class="fa-regular fa-folder-open" style="font-size: 2.5rem; margin-bottom: 12px; color: var(--text-faint); display: block;"></i>
        <p style="font-size: 1rem; font-weight: 600; color: var(--text-heading); margin-bottom: 4px;">No properties found</p>
        <p style="font-size: 0.85rem;">No properties match your current filters or page selection.</p>
      </div>
    `;
  } else {
    grid.innerHTML = items.map(p => `
      <article class="prop-card" data-status="${p.status}" data-type="${p.type}" data-id="${p.id}">
        <div class="prop-card-img-wrap">
          <img src="${p.image}" alt="${escapeHtml(p.title)}" loading="lazy" />
          <span class="prop-card-badge badge-${p.status}">${p.status === 'rent' ? 'For Rent' : 'For Sale'}</span>
          <div class="prop-card-overlay">
            <button class="overlay-btn edit-btn" title="Edit"><i class="fa-regular fa-pen-to-square"></i></button>
            <button class="overlay-btn view-btn" title="View"><i class="fa-regular fa-eye"></i></button>
            <button class="overlay-btn overlay-btn-red delete-btn" title="Delete" data-id="${p.id}"><i class="fa-regular fa-trash-can"></i></button>
          </div>
        </div>
        <div class="prop-card-body">
          <h3 class="prop-card-title">${escapeHtml(p.title)}</h3>
          <p class="prop-card-location"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(p.location)}</p>
          <div class="prop-card-specs">
            <span><i class="fa-solid fa-bed"></i> ${escapeHtml(p.beds)}</span>
            <span><i class="fa-solid fa-bath"></i> ${escapeHtml(p.baths)}</span>
            <span><i class="fa-solid fa-vector-square"></i> ${escapeHtml(p.area)}</span>
          </div>
          <div class="prop-card-footer">
            <strong class="prop-price">${escapeHtml(p.price)}</strong>
            <div class="prop-card-actions">
              <button class="action-btn edit-btn" title="Edit"><i class="fa-regular fa-pen-to-square"></i></button>
              <button class="action-btn view-btn" title="View"><i class="fa-regular fa-eye"></i></button>
              <button class="action-btn delete-btn" title="Delete" data-id="${p.id}"><i class="fa-regular fa-trash-can"></i></button>
            </div>
          </div>
        </div>
      </article>
    `).join('');
  }

  // ── Render Pagination Number Buttons ──
  if (paginationNumbers) {
    let buttonsHtml = '';
    for (let i = 1; i <= totalPages; i++) {
      const isActive = i === currentPropertiesPage;
      buttonsHtml += `
        <button type="button" class="page-btn page-num ${isActive ? 'active' : ''}" data-page="${i}" ${isActive ? 'aria-current="page"' : ''}>${i}</button>
      `;
    }
    paginationNumbers.innerHTML = buttonsHtml;

    // Attach click listeners to number buttons
    paginationNumbers.querySelectorAll('.page-num').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetPage = parseInt(btn.dataset.page, 10);
        if (targetPage && targetPage !== currentPropertiesPage) {
          currentPropertiesPage = targetPage;
          renderProperties();
        }
      });
    });
  }

  // ── Update Prev / Next Buttons ──
  if (prevBtn) {
    prevBtn.disabled = currentPropertiesPage <= 1;
  }
  if (nextBtn) {
    nextBtn.disabled = currentPropertiesPage >= totalPages || totalPages === 0;
  }
}

/**
 * Initializes pagination, search filters, and previous/next event listeners.
 */
function initPropertiesManager() {
  const searchInput  = document.getElementById('prop-search');
  const statusFilter = document.getElementById('filter-status');
  const typeFilter   = document.getElementById('filter-type');
  const prevBtn      = document.getElementById('prev-page');
  const nextBtn      = document.getElementById('next-page');

  // Search & Filter event listeners
  const onFilterChange = () => {
    if (statusFilter && statusFilter.value === 'rent') {
      currentPropertiesPage = 1;
    } else if (statusFilter && statusFilter.value === 'sale') {
      currentPropertiesPage = 1;
    }
    renderProperties();
  };

  if (searchInput)  searchInput.addEventListener('input', onFilterChange);
  if (statusFilter) statusFilter.addEventListener('change', onFilterChange);
  if (typeFilter)   typeFilter.addEventListener('change', onFilterChange);

  // Prev / Next button listeners
  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (currentPropertiesPage > 1) {
        currentPropertiesPage--;
        renderProperties();
      }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const { totalPages } = getPropertiesForPage();
      if (currentPropertiesPage < totalPages) {
        currentPropertiesPage++;
        renderProperties();
      }
    });
  }

  // Initial render
  renderProperties();
}


/* ═══════════════════════════════════════════════════════════
   7. PHOTO UPLOAD PREVIEW (Add Property Page)
   ═══════════════════════════════════════════════════════════ */

function initPhotoUpload() {
  const zone        = document.getElementById('upload-zone');
  const input       = document.getElementById('photo-upload');
  const placeholder = document.getElementById('upload-placeholder');
  const preview     = document.getElementById('upload-preview');

  if (!zone || !input || !preview) return;

  function renderPreviews(files) {
    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        const item = document.createElement('div');
        item.className = 'preview-item';

        const img = document.createElement('img');
        img.src = e.target.result;
        img.alt = file.name;

        const removeBtn = document.createElement('button');
        removeBtn.className = 'preview-remove';
        removeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        removeBtn.title = 'Remove photo';
        removeBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          item.remove();
          updatePlaceholder();
        });

        item.appendChild(img);
        item.appendChild(removeBtn);
        preview.appendChild(item);
      };
      reader.readAsDataURL(file);
    });
    updatePlaceholder();
  }

  function updatePlaceholder() {
    const hasItems = preview.children.length > 0;
    if (placeholder) placeholder.style.display = hasItems ? 'none' : '';
  }

  input.addEventListener('change', () => {
    if (input.files && input.files.length) renderPreviews(input.files);
  });

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    if (e.dataTransfer.files.length) renderPreviews(e.dataTransfer.files);
  });

  zone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });
}


/* ═══════════════════════════════════════════════════════════
   8. TOAST NOTIFICATIONS
   ═══════════════════════════════════════════════════════════ */

let toastTimeout = null;

/**
 * Shows a temporary toast notification.
 * @param {string} message - Message text
 * @param {'success'|'error'|'info'} [type='success'] - Toast variant
 * @param {number} [duration=3000] - Duration in ms
 */
function showToast(message, type = 'success', duration = 3000) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  if (toastTimeout) clearTimeout(toastTimeout);
  toast.className = 'toast';

  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  toast.innerHTML = `<span>${icons[type] || '✓'}</span> ${message}`;
  toast.classList.add(`toast-${type}`, 'show');

  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}


/* ═══════════════════════════════════════════════════════════
   9. FORM ACTIONS (Add Property)
   ═══════════════════════════════════════════════════════════ */

function initAddPropertyForm() {
  const publishBtn   = document.getElementById('publish-btn');
  const saveDraftBtn = document.getElementById('save-draft-btn');

  if (publishBtn) {
    publishBtn.addEventListener('click', () => {
      const title    = document.getElementById('prop-title')?.value?.trim();
      const priceVal = document.getElementById('prop-price')?.value?.trim();
      const city     = document.getElementById('prop-city')?.value?.trim();
      const state    = document.getElementById('prop-state')?.value?.trim();
      const type     = document.getElementById('prop-type')?.value?.trim() || 'villa';
      const purpose  = document.querySelector('input[name="purpose"]:checked')?.value || 'sale';
      const beds     = document.getElementById('prop-beds')?.value?.trim() || '3';
      const baths    = document.getElementById('prop-baths')?.value?.trim() || '2';
      const area     = document.getElementById('prop-area')?.value?.trim() || '1500';

      if (!title || !priceVal || !city) {
        showToast('Please fill in all required fields.', 'error');
        return;
      }

      // Format price string
      const numPrice = Number(priceVal);
      const formattedPrice = isNaN(numPrice)
        ? `₹ ${priceVal}`
        : purpose === 'rent'
          ? `₹ ${numPrice.toLocaleString('en-IN')}/mo`
          : `₹ ${numPrice.toLocaleString('en-IN')}`;

      const newProperty = {
        id: Date.now(),
        title,
        location: `${city}${state ? ', ' + state : ''}`,
        price: formattedPrice,
        status: purpose,
        type: type.toLowerCase(),
        beds: `${beds} BHK`,
        baths: `${baths} Bath`,
        area: `${area} sq.ft`,
        image: 'images/property_villa1.png',
        page: purpose === 'rent' ? 2 : 1
      };

      propertiesList.unshift(newProperty);
      currentPropertiesPage = purpose === 'rent' ? 2 : 1;
      renderProperties();

      showToast('Property published successfully! 🎉', 'success');
      setTimeout(() => navigateTo('my-properties-page'), 1000);
    });
  }

  if (saveDraftBtn) {
    saveDraftBtn.addEventListener('click', () => {
      showToast('Draft saved successfully.', 'info');
    });
  }
}


/* ═══════════════════════════════════════════════════════════
   10. TABLE & CARD ACTIONS (Delete confirm)
   ═══════════════════════════════════════════════════════════ */

function initTableActions() {
  document.addEventListener('click', (e) => {
    // Delete button in card or table
    if (e.target.closest('.delete-btn')) {
      const btn  = e.target.closest('.delete-btn');
      const row  = btn.closest('tr');
      const card = btn.closest('.prop-card');

      if (card) {
        const propId = Number(btn.dataset.id || card.dataset.id);
        card.style.transition = 'opacity 250ms, transform 250ms';
        card.style.opacity    = '0';
        card.style.transform  = 'scale(0.92)';
        setTimeout(() => {
          if (propId) {
            propertiesList = propertiesList.filter(p => p.id !== propId);
          }
          renderProperties();
          showToast('Property deleted.', 'error', 2500);
        }, 250);
      } else if (row) {
        row.style.transition = 'opacity 250ms, transform 250ms';
        row.style.opacity    = '0';
        row.style.transform  = 'translateX(20px)';
        setTimeout(() => {
          row.remove();
          showToast('Property deleted.', 'error', 2500);
        }, 250);
      }
    }

    // Edit button
    if (e.target.closest('.edit-btn')) {
      showToast('Edit mode coming soon!', 'info', 2000);
    }
  });
}


/* ═══════════════════════════════════════════════════════════
   11. AUTHENTICATION FLOWS (Login, Google Sign-In, Logout)
   ═══════════════════════════════════════════════════════════ */

/**
 * Standard Email & Password login flow.
 */
function initLoginForm() {
  const signInBtn = document.getElementById('sign-in-btn');
  const loginForm = document.getElementById('login-form');

  function handleLogin() {
    const emailInput = document.getElementById('login-email');
    const pwdInput   = document.getElementById('login-password');
    const rememberMe = document.getElementById('remember-me');

    const email = emailInput ? emailInput.value.trim() : '';
    const pwd   = pwdInput   ? pwdInput.value.trim()   : '';

    if (!email || !pwd) {
      const card = document.querySelector('.auth-card');
      if (card) {
        card.style.animation = 'shake 0.4s ease';
        setTimeout(() => { card.style.animation = ''; }, 400);
      }
      showToast('Please enter your email and password.', 'error');
      return;
    }

    // Derive name dynamically from email or input
    const userName = formatNameFromEmail(email);
    const user = {
      name: userName,
      email: email,
      avatar: getInitials(userName)
    };

    AuthState.login(user, rememberMe ? rememberMe.checked : true);
    navigateTo('dashboard-page');
    showToast(`Welcome back, ${userName}! 👋`, 'success');
  }

  if (signInBtn) {
    signInBtn.addEventListener('click', handleLogin);
  }

  if (loginForm) {
    loginForm.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleLogin();
      }
    });
  }
}

/**
 * Helper to toggle loading state on the Google button.
 * @param {boolean} isLoading
 */
function setGoogleLoadingState(isLoading) {
  const googleBtn = document.getElementById('google-sign-in-btn');
  if (!googleBtn) return;

  googleBtn.disabled = isLoading;
  if (isLoading) {
    googleBtn.innerHTML = `
      <i class="fa-solid fa-circle-notch fa-spin" style="margin-right: 8px; color: var(--primary);"></i>
      <span>Signing in with Google...</span>
    `;
  } else {
    googleBtn.innerHTML = `
      <svg class="google-icon" viewBox="0 0 24 24" width="20" height="20">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
      </svg>
      <span>Sign in with Google</span>
    `;
  }
}

/**
 * Google Sign-In flow using Google Identity Services or graceful configuration error reporting.
 */
function initGoogleSignIn() {
  const googleBtn = document.getElementById('google-sign-in-btn');
  if (!googleBtn) return;

  googleBtn.addEventListener('click', () => {
    setGoogleLoadingState(true);

    // Check for Google OAuth Client ID
    const googleClientId = window.GOOGLE_CLIENT_ID ||
      document.querySelector('meta[name="google-signin-client_id"]')?.getAttribute('content');

    if (googleClientId && window.google?.accounts?.id) {
      try {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: (response) => {
            setGoogleLoadingState(false);
            if (response && response.credential) {
              // Decode JWT payload
              try {
                const base64Url = response.credential.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const payload = JSON.parse(decodeURIComponent(escape(window.atob(base64))));
                const userName = payload.name || formatNameFromEmail(payload.email);
                AuthState.login({
                  name: userName,
                  email: payload.email,
                  avatar: getInitials(userName)
                });
                navigateTo('dashboard-page');
                showToast(`Welcome back, ${userName}! 👋`, 'success');
              } catch (err) {
                console.error('Error parsing Google user token:', err);
                showToast('Failed to process Google login response.', 'error');
              }
            } else {
              showToast('Google Sign-In failed or was cancelled.', 'error');
            }
          }
        });
        window.google.accounts.id.prompt((notification) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            setGoogleLoadingState(false);
            showToast('Google Sign-In prompt closed or unavailable.', 'info');
          }
        });
      } catch (err) {
        setGoogleLoadingState(false);
        console.error('Google Sign-In initialization error:', err);
        showToast(`Google Sign-In error: ${err.message || 'Authentication failed'}`, 'error');
      }
    } else {
      // Graceful timeout to demonstrate loading state and provide clear configuration error
      setTimeout(() => {
        setGoogleLoadingState(false);
        showToast('Google Sign-In configuration error: Google OAuth Client ID is missing. Please configure your Google Client ID.', 'error', 4500);
      }, 700);
    }
  });
}

/**
 * Logout action handler.
 */
function initLogout() {
  const logoutBtn = document.getElementById('logout-btn');
  if (!logoutBtn) return;

  logoutBtn.addEventListener('click', (e) => {
    e.preventDefault();
    AuthState.logout();
    navigateTo('login-page');
    showToast('Logged out successfully.', 'info');
  });
}

// Inject shake animation keyframes dynamically
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20% { transform: translateX(-8px); }
    40% { transform: translateX(8px); }
    60% { transform: translateX(-5px); }
    80% { transform: translateX(5px); }
  }
`;
document.head.appendChild(shakeStyle);


/* ═══════════════════════════════════════════════════════════
   12. INITIALIZE ALL MODULES ON DOM READY
   ═══════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Auth State
  const hasUser = AuthState.init();

  // 2. Core navigation & UI
  initPasswordToggle();
  initSidebarToggle();
  initLoginForm();
  initGoogleSignIn();
  initLogout();

  // 3. Dashboard Chart
  initChart('month');
  initChartPeriodSelector();

  // 4. Properties & Pagination
  initPropertiesManager();

  // 5. Add Property Form & Photo Preview
  initPhotoUpload();
  initAddPropertyForm();

  // 6. Global Table & Card Actions
  initTableActions();

  // 7. Expose globally
  window.navigateTo = navigateTo;
  window.showToast  = showToast;
  window.AuthState  = AuthState;
  window.renderProperties = renderProperties;

  // 8. Restore active session or show login
  if (hasUser) {
    navigateTo('dashboard-page');
  } else {
    navigateTo('login-page');
  }

  console.log('%c EstateHub initialized ✓', 'color:#2563EB; font-weight:bold; font-size:14px;');
});
