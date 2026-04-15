// ===== TVMaze API Integration =====
const API_BASE_URL = 'https://api.tvmaze.com';

// ===== Backend API Configuration =====
const BACKEND_API_URL = 'http://localhost:3000/api';

// ===== State Management =====
const state = {
    currentPage: 0,
    searchQuery: '',
    genreFilter: '',
    sortOption: 'popularity',
    shows: [],
    isLoading: false,
    hasMore: true,
    currentShowId: null,
    currentUser: null,
    authToken: null,
};

// ===== DOM Elements =====
let elements = {};

function initElements() {
    elements = {
        contentGrid: document.getElementById('contentGrid'),
        searchInput: document.getElementById('searchInput'),
        searchBtn: document.getElementById('searchBtn'),
        genreFilter: document.getElementById('genreFilter'),
        sortOption: document.getElementById('sortOption'),
        loadingSpinner: document.getElementById('loadingSpinner'),
        loadMoreBtn: document.getElementById('loadMoreBtn'),
        loadMoreContainer: document.getElementById('loadMoreContainer'),
        noResults: document.getElementById('noResults'),
        sectionTitle: document.getElementById('sectionTitle'),
        showModal: document.getElementById('showModal'),
        modalBody: document.getElementById('modalBody'),
        modalClose: document.getElementById('modalClose'),
        themeToggle: document.getElementById('themeToggle'),
        navLinks: document.querySelectorAll('.nav-link'),
        trendingTags: document.querySelectorAll('.trending-tag'),
        youTab: document.getElementById('youTab'),
        userProfileModal: document.getElementById('userProfileModal'),
        userProfileModalClose: document.getElementById('userProfileModalClose'),
        userProfileModalBody: document.getElementById('userProfileModalBody'),
    };
}

// ===== User Authentication Functions =====
async function apiRequest(endpoint, options = {}) {
    const url = `${BACKEND_API_URL}${endpoint}`;
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers,
    };

    if (state.authToken) {
        headers['Authorization'] = `Bearer ${state.authToken}`;
    }

    try {
        const response = await fetch(url, {
            ...options,
            headers,
            body: options.body ? JSON.stringify(options.body) : undefined,
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Request failed');
        }

        return data;
    } catch (error) {
        console.error('API request error:', error);
        throw error;
    }
}

function saveAuthToken(token) {
    state.authToken = token;
    localStorage.setItem('authToken', token);
}

function getAuthToken() {
    return state.authToken || localStorage.getItem('authToken');
}

function clearAuthToken() {
    state.authToken = null;
    state.currentUser = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
}

function saveCurrentUser(user) {
    state.currentUser = user;
    localStorage.setItem('currentUser', JSON.stringify(user));
}

function loadSavedUser() {
    const token = getAuthToken();
    const user = localStorage.getItem('currentUser');
    if (token && user) {
        state.authToken = token;
        state.currentUser = JSON.parse(user);
        return true;
    }
    return false;
}

async function registerUser(username, password, email, displayName) {
    try {
        const data = await apiRequest('/auth/register', {
            method: 'POST',
            body: { username, password, email, display_name: displayName },
        });
        saveAuthToken(data.token);
        saveCurrentUser(data.user);
        return data;
    } catch (error) {
        throw error;
    }
}

async function loginUser(username, password) {
    try {
        const data = await apiRequest('/auth/login', {
            method: 'POST',
            body: { username, password },
        });
        saveAuthToken(data.token);
        saveCurrentUser(data.user);
        return data;
    } catch (error) {
        throw error;
    }
}

async function fetchCurrentUser() {
    try {
        const data = await apiRequest('/auth/me');
        saveCurrentUser(data.user);
        return data.user;
    } catch (error) {
        clearAuthToken();
        return null;
    }
}

async function updateUserProfile(displayName, email, bio) {
    try {
        const data = await apiRequest('/auth/profile', {
            method: 'PUT',
            body: { display_name: displayName, email, bio },
        });
        saveCurrentUser(data.user);
        return data.user;
    } catch (error) {
        throw error;
    }
}

async function uploadProfilePicture(file) {
    try {
        const formData = new FormData();
        formData.append('profilePicture', file);

        const url = `${BACKEND_API_URL}/auth/profile-picture`;
        const headers = {};
        
        if (state.authToken) {
            headers['Authorization'] = `Bearer ${state.authToken}`;
        }

        const response = await fetch(url, {
            method: 'POST',
            headers,
            body: formData,
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Upload failed');
        }

        saveCurrentUser(data.user);
        return data;
    } catch (error) {
        console.error('Upload error:', error);
        throw error;
    }
}

function logoutUser() {
    clearAuthToken();
    updateYouTabUI();
    showNotification('Logged out successfully', 'success');
}

function updateYouTabUI() {
    if (!elements.youTab) return;

    if (state.currentUser) {
        const user = state.currentUser;
        const displayName = user.display_name || user.username;
        elements.youTab.innerHTML = `
            ${user.profile_picture ? 
                `<img src="${BACKEND_API_URL.replace('/api', '')}${user.profile_picture}" alt="${displayName}" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;">` :
                `<i class="fas fa-user-circle"></i>`
            }
            <span>${displayName}</span>
        `;

        // Update comment form
        const loginPrompt = document.getElementById('commentLoginPrompt');
        if (loginPrompt) {
            loginPrompt.innerHTML = `Posting as <strong>${displayName}</strong>`;
            loginPrompt.style.color = 'var(--text-secondary)';
        }
    } else {
        elements.youTab.innerHTML = `
            <i class="fas fa-user-circle"></i>
            <span>You</span>
        `;

        // Update comment form
        const loginPrompt = document.getElementById('commentLoginPrompt');
        if (loginPrompt) {
            loginPrompt.innerHTML = `<a href="#" id="loginLink">Login</a> to join the discussion`;
            loginPrompt.style.color = '';
            
            // Re-attach event listener to the new login link
            const newLoginLink = document.getElementById('loginLink');
            if (newLoginLink) {
                newLoginLink.addEventListener('click', (e) => {
                    e.preventDefault();
                    showUserProfileModal();
                });
            }
        }
    }
}

function showUserProfileModal() {
    if (!elements.userProfileModal || !elements.userProfileModalBody) return;

    elements.userProfileModal.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (state.currentUser) {
        renderUserProfile();
    } else {
        renderAuthForms();
    }
}

function closeUserProfileModal() {
    if (elements.userProfileModal) {
        elements.userProfileModal.classList.remove('active');
    }
    document.body.style.overflow = '';
    if (elements.userProfileModalBody) {
        elements.userProfileModalBody.innerHTML = '';
    }
}

function renderUserProfile() {
    if (!elements.userProfileModalBody || !state.currentUser) return;

    const user = state.currentUser;
    const displayName = user.display_name || user.username;
    const profilePicUrl = user.profile_picture ? 
        `${BACKEND_API_URL.replace('/api', '')}${user.profile_picture}` : 
        null;

    elements.userProfileModalBody.innerHTML = `
        <div class="user-profile-content">
            <div class="profile-header">
                <div class="profile-picture-container">
                    ${profilePicUrl ? 
                        `<img src="${profilePicUrl}" alt="${displayName}" class="profile-picture" id="profilePicturePreview">` :
                        `<div class="profile-picture-placeholder" id="profilePicturePreview">
                            <i class="fas fa-user"></i>
                        </div>`
                    }
                    <label for="profilePictureUpload" class="upload-picture-btn">
                        <i class="fas fa-camera"></i>
                    </label>
                    <input type="file" id="profilePictureUpload" accept="image/*" style="display: none;">
                </div>
                <h2 class="profile-name">${displayName}</h2>
                <p class="profile-username">@${user.username}</p>
            </div>

            <div class="profile-details">
                <h3>Profile Settings</h3>
                <form id="profileForm" class="profile-form">
                    <div class="form-group">
                        <label for="profileDisplayName">Display Name</label>
                        <input type="text" id="profileDisplayName" value="${user.display_name || user.username}" placeholder="Your display name">
                    </div>
                    <div class="form-group">
                        <label for="profileEmail">Email (optional)</label>
                        <input type="email" id="profileEmail" value="${user.email || ''}" placeholder="your@email.com">
                    </div>
                    <div class="form-group">
                        <label for="profileBio">Bio (optional)</label>
                        <textarea id="profileBio" rows="4" placeholder="Tell us about yourself...">${user.bio || ''}</textarea>
                    </div>
                    <button type="submit" class="save-profile-btn">
                        <i class="fas fa-save"></i> Save Changes
                    </button>
                </form>
            </div>

            <div class="profile-stats">
                <h3>Account Information</h3>
                <div class="stats-grid">
                    <div class="stat-item">
                        <label>Member Since</label>
                        <span>${user.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    <div class="stat-item">
                        <label>Username</label>
                        <span>@${user.username}</span>
                    </div>
                </div>
            </div>

            <div class="profile-actions">
                <button class="logout-btn" id="logoutBtn">
                    <i class="fas fa-sign-out-alt"></i> Logout
                </button>
            </div>
        </div>
    `;

    // Setup event listeners
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        profileForm.addEventListener('submit', handleProfileUpdate);
    }

    const profilePictureUpload = document.getElementById('profilePictureUpload');
    if (profilePictureUpload) {
        profilePictureUpload.addEventListener('change', handlePictureUpload);
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logoutUser);
    }
}

async function handleProfileUpdate(e) {
    e.preventDefault();

    const displayName = document.getElementById('profileDisplayName').value.trim();
    const email = document.getElementById('profileEmail').value.trim();
    const bio = document.getElementById('profileBio').value.trim();

    if (!displayName) {
        showNotification('Display name is required', 'error');
        return;
    }

    try {
        showLoading();
        await updateUserProfile(displayName, email, bio);
        updateYouTabUI();
        renderUserProfile();
        showNotification('Profile updated successfully!', 'success');
    } catch (error) {
        showNotification(error.message || 'Failed to update profile', 'error');
    } finally {
        hideLoading();
    }
}

async function handlePictureUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showNotification('Please select an image file', 'error');
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showNotification('Image must be less than 5MB', 'error');
        return;
    }

    try {
        showLoading();
        await uploadProfilePicture(file);
        updateYouTabUI();
        renderUserProfile();
        showNotification('Profile picture updated!', 'success');
    } catch (error) {
        showNotification(error.message || 'Failed to upload picture', 'error');
    } finally {
        hideLoading();
    }
}

function renderAuthForms() {
    if (!elements.userProfileModalBody) return;

    elements.userProfileModalBody.innerHTML = `
        <div class="auth-container">
            <div class="auth-tabs">
                <button class="auth-tab active" data-tab="login">
                    <i class="fas fa-sign-in-alt"></i> Login
                </button>
                <button class="auth-tab" data-tab="register">
                    <i class="fas fa-user-plus"></i> Register
                </button>
            </div>

            <div class="auth-content">
                <div class="auth-form active" id="loginForm">
                    <h2>Welcome Back</h2>
                    <p>Login to your account</p>
                    <form id="loginFormElement">
                        <div class="form-group">
                            <label for="loginUsername">Username</label>
                            <input type="text" id="loginUsername" required placeholder="Your username">
                        </div>
                        <div class="form-group">
                            <label for="loginPassword">Password</label>
                            <input type="password" id="loginPassword" required placeholder="Your password">
                        </div>
                        <button type="submit" class="auth-submit-btn">
                            <i class="fas fa-sign-in-alt"></i> Login
                        </button>
                    </form>
                </div>

                <div class="auth-form" id="registerForm">
                    <h2>Create Account</h2>
                    <p>Join our community today</p>
                    <form id="registerFormElement">
                        <div class="form-group">
                            <label for="registerUsername">Username</label>
                            <input type="text" id="registerUsername" required placeholder="Choose a username">
                        </div>
                        <div class="form-group">
                            <label for="registerEmail">Email (optional)</label>
                            <input type="email" id="registerEmail" placeholder="your@email.com">
                        </div>
                        <div class="form-group">
                            <label for="registerDisplayName">Display Name</label>
                            <input type="text" id="registerDisplayName" placeholder="How you want to be known">
                        </div>
                        <div class="form-group">
                            <label for="registerPassword">Password</label>
                            <input type="password" id="registerPassword" required placeholder="Create a password">
                        </div>
                        <button type="submit" class="auth-submit-btn">
                            <i class="fas fa-user-plus"></i> Register
                        </button>
                    </form>
                </div>
            </div>
        </div>
    `;

    // Setup tab switching
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
            
            tab.classList.add('active');
            const formId = tab.dataset.tab === 'login' ? 'loginForm' : 'registerForm';
            document.getElementById(formId).classList.add('active');
        });
    });

    // Setup login form
    const loginFormElement = document.getElementById('loginFormElement');
    if (loginFormElement) {
        loginFormElement.addEventListener('submit', handleLogin);
    }

    // Setup register form
    const registerFormElement = document.getElementById('registerFormElement');
    if (registerFormElement) {
        registerFormElement.addEventListener('submit', handleRegister);
    }
}

async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!username || !password) {
        showNotification('Username and password are required', 'error');
        return;
    }

    try {
        showLoading();
        await loginUser(username, password);
        updateYouTabUI();
        renderUserProfile();
        showNotification('Login successful!', 'success');
    } catch (error) {
        showNotification(error.message || 'Login failed', 'error');
    } finally {
        hideLoading();
    }
}

async function handleRegister(e) {
    e.preventDefault();

    const username = document.getElementById('registerUsername').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const displayName = document.getElementById('registerDisplayName').value.trim();
    const password = document.getElementById('registerPassword').value;

    if (!username || !password) {
        showNotification('Username and password are required', 'error');
        return;
    }

    if (password.length < 6) {
        showNotification('Password must be at least 6 characters', 'error');
        return;
    }

    try {
        showLoading();
        await registerUser(username, password, email, displayName || username);
        updateYouTabUI();
        renderUserProfile();
        showNotification('Account created successfully!', 'success');
    } catch (error) {
        showNotification(error.message || 'Registration failed', 'error');
    } finally {
        hideLoading();
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: ${type === 'success' ? 'linear-gradient(135deg, #00b894, #55efc4)' : 
                      type === 'error' ? 'linear-gradient(135deg, #e74c3c, #c0392b)' : 
                      'linear-gradient(135deg, #3498db, #2980b9)'};
        color: white;
        padding: 14px 20px;
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
        z-index: 3000;
        animation: fadeInUp 0.3s ease;
        display: flex;
        align-items: center;
        gap: 10px;
    `;
    notification.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : 
                           type === 'error' ? 'exclamation-circle' : 
                           'info-circle'}"></i>
        ${message}
    `;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transition = 'opacity 0.3s';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// ===== Utility Functions =====
function showLoading() {
    if (elements.loadingSpinner) {
        elements.loadingSpinner.classList.add('active');
    }
}

function hideLoading() {
    if (elements.loadingSpinner) {
        elements.loadingSpinner.classList.remove('active');
    }
}

function showNoResults() {
    if (elements.noResults) {
        elements.noResults.classList.remove('hidden');
    }
    if (elements.contentGrid) {
        elements.contentGrid.innerHTML = '';
    }
}

function hideNoResults() {
    if (elements.noResults) {
        elements.noResults.classList.add('hidden');
    }
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// ===== API Functions =====
async function fetchShows(page = 0, query = '') {
    try {
        let url;
        if (query) {
            url = `${API_BASE_URL}/search/shows?q=${encodeURIComponent(query)}&page=${page}`;
        } else {
            url = `${API_BASE_URL}/shows?page=${page}`;
        }
        
        console.log('Fetching:', url);
        const response = await fetch(url);
        if (!response.ok) throw new Error('Network response was not ok');
        return await response.json();
    } catch (error) {
        console.error('Error fetching shows:', error);
        return [];
    }
}

async function fetchShowDetails(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/shows/${id}?embed[]=cast&embed[]=nextepisode`);
        if (!response.ok) throw new Error('Network response was not ok');
        return await response.json();
    } catch (error) {
        console.error('Error fetching show details:', error);
        return null;
    }
}

// ===== Filter & Sort Functions =====
function filterByGenre(shows, genre) {
    if (!genre) return shows;
    return shows.filter(showData => {
        const show = showData.show || showData;
        if (!show || !show.genres) return false;
        return show.genres.some(g => g.toLowerCase().includes(genre.toLowerCase()));
    });
}

function sortShows(shows, option) {
    return [...shows].sort((a, b) => {
        const showA = a.show || a;
        const showB = b.show || b;
        
        switch (option) {
            case 'rating':
                const ratingA = showA.rating?.average || 0;
                const ratingB = showB.rating?.average || 0;
                return ratingB - ratingA;
            case 'name':
                return (showA.name || '').localeCompare(showB.name || '');
            case 'year':
                const yearA = showA.premiered ? new Date(showA.premiered).getFullYear() : 0;
                const yearB = showB.premiered ? new Date(showB.premiered).getFullYear() : 0;
                return yearB - yearA;
            case 'popularity':
            default:
                return 0;
        }
    });
}

// ===== Render Functions =====
function createShowCard(showData) {
    const show = showData.show || showData;
    
    if (!show) return null;
    
    const imageUrl = show.image?.medium || show.image?.original || 'https://via.placeholder.com/300x450?text=No+Image';
    const rating = show.rating?.average || 'N/A';
    const year = show.premiered ? new Date(show.premiered).getFullYear() : 'N/A';
    const genres = show.genres || [];
    const summary = show.summary || 'No summary available.';
    const status = show.status || 'Unknown';
    
    const card = document.createElement('div');
    card.className = 'show-card';
    card.dataset.showId = show.id;
    
    card.innerHTML = `
        <div class="show-card-image">
            <img src="${imageUrl}" alt="${show.name}" loading="lazy" onerror="this.src='https://via.placeholder.com/300x450?text=No+Image'">
            <div class="show-card-overlay">
                <p>${summary.replace(/<[^>]*>/g, '').substring(0, 150)}...</p>
            </div>
            ${show.webChannel ? `<div class="show-card-badge">${show.webChannel.name}</div>` : ''}
            ${rating !== 'N/A' ? `
                <div class="show-card-rating">
                    <i class="fas fa-star"></i>
                    <span>${rating}</span>
                </div>
            ` : ''}
        </div>
        <div class="show-card-content">
            <h3 class="show-card-title">${show.name}</h3>
            <div class="show-card-meta">
                <span><i class="fas fa-calendar"></i> ${year}</span>
                <span><i class="fas fa-tv"></i> ${status}</span>
            </div>
            <div class="show-card-genres">
                ${genres.slice(0, 3).map(genre => `<span class="genre-tag">${genre}</span>`).join('')}
            </div>
        </div>
    `;
    
    card.addEventListener('click', () => openShowModal(show.id));
    
    return card;
}

function renderShows(shows) {
    if (!elements.contentGrid) return;
    
    elements.contentGrid.innerHTML = '';
    
    if (shows.length === 0) {
        showNoResults();
        return;
    }
    
    hideNoResults();
    
    shows.forEach(showData => {
        const card = createShowCard(showData);
        if (card) {
            elements.contentGrid.appendChild(card);
        }
    });
}

// ===== Modal Functions =====
async function openShowModal(showId) {
    state.currentShowId = showId;
    showLoading();
    if (elements.showModal) {
        elements.showModal.classList.add('active');
    }
    document.body.style.overflow = 'hidden';
    
    const show = await fetchShowDetails(showId);
    hideLoading();
    
    if (!show) {
        if (elements.modalBody) {
            elements.modalBody.innerHTML = '<p style="padding: 40px; text-align: center;">Failed to load show details.</p>';
        }
        return;
    }
    
    const imageUrl = show.image?.original || 'https://via.placeholder.com/1000x400?text=No+Image';
    const rating = show.rating?.average || 'N/A';
    const year = show.premiered ? new Date(show.premiered).getFullYear() : 'N/A';
    const runtime = show.averageRuntime ? `${show.averageRuntime} min` : 'N/A';
    const network = show.network?.name || show.webChannel?.name || 'N/A';
    const genres = show.genres || [];
    const summary = show.summary || 'No summary available.';
    const status = show.status || 'Unknown';
    const cast = show._embedded?.cast?.slice(0, 6) || [];
    
    if (elements.modalBody) {
        elements.modalBody.innerHTML = `
            <div class="modal-header">
                <img src="${imageUrl}" alt="${show.name}" onerror="this.src='https://via.placeholder.com/1000x400?text=No+Image'">
                <div class="modal-header-overlay">
                    <h2 class="modal-title">${show.name}</h2>
                    <div class="modal-meta">
                        <span><i class="fas fa-star"></i> ${rating}/10</span>
                        <span><i class="fas fa-calendar"></i> ${year}</span>
                        <span><i class="fas fa-clock"></i> ${runtime}</span>
                        <span><i class="fas fa-tv"></i> ${network}</span>
                        <span><i class="fas fa-info-circle"></i> ${status}</span>
                    </div>
                </div>
            </div>
            <div class="modal-details">
                <div class="modal-info-grid">
                    <div class="info-item">
                        <label>Rating</label>
                        <span>${rating}/10</span>
                    </div>
                    <div class="info-item">
                        <label>Premiered</label>
                        <span>${show.premiered || 'N/A'}</span>
                    </div>
                    <div class="info-item">
                        <label>Runtime</label>
                        <span>${runtime}</span>
                    </div>
                    <div class="info-item">
                        <label>Network</label>
                        <span>${network}</span>
                    </div>
                </div>
                
                ${genres.length > 0 ? `
                    <div class="modal-genres">
                        ${genres.map(genre => `<span class="genre-tag">${genre}</span>`).join('')}
                    </div>
                ` : ''}
                
                <div class="modal-summary">
                    <h3>Summary</h3>
                    <p>${summary}</p>
                </div>
                
                ${cast.length > 0 ? `
                    <div class="modal-cast">
                        <h3 style="margin-bottom: 16px;">Cast</h3>
                        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px;">
                            ${cast.map(person => `
                                <div style="background: var(--bg-card); padding: 12px; border-radius: var(--radius-md); border: 1px solid var(--border-color); text-align: center;">
                                    <img src="${person.image?.medium || 'https://via.placeholder.com/150x200?text=No+Image'}" 
                                         alt="${person.name}" 
                                         style="width: 100%; height: 150px; object-fit: cover; border-radius: var(--radius-sm); margin-bottom: 8px;"
                                         onerror="this.src='https://via.placeholder.com/150x200?text=No+Image'">
                                    <p style="font-weight: 600; font-size: 0.9rem;">${person.name}</p>
                                    <p style="color: var(--text-muted); font-size: 0.8rem;">${person.character || 'Unknown'}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}
                
                <div class="modal-actions" style="margin-top: 30px;">
                    ${show.officialSite ? `
                        <a href="${show.officialSite}" target="_blank" class="modal-action-btn primary">
                            <i class="fas fa-external-link-alt"></i> Official Site
                        </a>
                    ` : ''}
                    <button class="modal-action-btn secondary" onclick="window.closeShowModal()">
                        <i class="fas fa-times"></i> Close
                    </button>
                </div>
                
                <div class="modal-comments" style="margin-top: 40px; border-top: 2px solid var(--border-color); padding-top: 30px;">
                    <h3 style="margin-bottom: 20px; display: flex; align-items: center; gap: 10px;">
                        <i class="fas fa-comments" style="color: var(--primary-color);"></i> Discussion (${show._comments?.length || 0})
                    </h3>
                    
                    <form id="modalCommentForm" class="modal-comment-form" style="margin-bottom: 24px;">
                        <div style="display: flex; gap: 12px; margin-bottom: 12px;">
                            <input type="text" id="modalCommentName" placeholder="Your Name" required style="flex: 1; padding: 12px; background: var(--bg-primary); border: 2px solid var(--border-color); border-radius: var(--radius-md); color: var(--text-primary); font-size: 0.95rem;">
                        </div>
                        <div style="display: flex; gap: 12px; margin-bottom: 12px;">
                            <textarea id="modalCommentText" placeholder="Share your thoughts about this show..." rows="3" required style="flex: 1; padding: 12px; background: var(--bg-primary); border: 2px solid var(--border-color); border-radius: var(--radius-md); color: var(--text-primary); font-size: 0.95rem; font-family: inherit; resize: vertical;"></textarea>
                        </div>
                        <button type="submit" style="width: 100%; padding: 12px; background: var(--gradient-primary); color: white; border: none; border-radius: var(--radius-md); font-size: 0.95rem; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;">
                            <i class="fas fa-paper-plane"></i> Post Comment
                        </button>
                    </form>
                    
                    <div class="modal-comments-list" id="modalCommentsList">
                    </div>
                </div>
            </div>
        `;
    }
    
    // Setup modal comment form
    const modalCommentForm = document.getElementById('modalCommentForm');
    if (modalCommentForm) {
        modalCommentForm.addEventListener('submit', window.handleModalCommentSubmit);
    }
    
    renderModalComments(showId);
}

window.closeShowModal = function() {
    if (elements.showModal) {
        elements.showModal.classList.remove('active');
    }
    document.body.style.overflow = '';
    if (elements.modalBody) {
        elements.modalBody.innerHTML = '';
    }
};

// ===== Comment Database System =====
class CommentDatabase {
    constructor() {
        this.DB_NAME = 'movieCommentsDB';
        this.STORE_NAME = 'comments';
        this.VERSION = 1;
        this.db = null;
        this.initialized = false;
        this.localStorageFallback = true;
    }

    async init() {
        if (this.initialized) return;

        try {
            // Try IndexedDB first
            if (window.indexedDB) {
                await this.initIndexedDB();
            }
        } catch (error) {
            console.warn('IndexedDB not available, using localStorage fallback');
            this.localStorageFallback = true;
        }

        // Initialize with sample comments if empty
        await this.initializeSampleComments();
        this.initialized = true;
    }

    async initIndexedDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.DB_NAME, this.VERSION);

            request.onerror = () => {
                console.warn('IndexedDB error, falling back to localStorage');
                this.localStorageFallback = true;
                resolve();
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                this.localStorageFallback = false;
                console.log('IndexedDB initialized successfully');
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(this.STORE_NAME)) {
                    const store = db.createObjectStore(this.STORE_NAME, { keyPath: 'id' });
                    store.createIndex('showId', 'showId', { unique: false });
                    store.createIndex('date', 'date', { unique: false });
                    store.createIndex('likes', 'likes', { unique: false });
                    console.log('Object store created');
                }
            };
        });
    }

    async getAllComments() {
        if (!this.localStorageFallback && this.db) {
            return this.getAllFromIndexedDB();
        }
        return this.getAllFromLocalStorage();
    }

    async getAllFromIndexedDB() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.STORE_NAME], 'readonly');
            const store = transaction.objectStore(this.STORE_NAME);
            const request = store.getAll();

            request.onsuccess = () => {
                resolve(request.result || []);
            };

            request.onerror = () => {
                console.warn('Error reading from IndexedDB');
                resolve([]);
            };
        });
    }

    async getAllFromLocalStorage() {
        try {
            const data = localStorage.getItem('movieComments');
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Error reading from localStorage:', error);
            return [];
        }
    }

    async getCommentsByShowId(showId) {
        const allComments = await this.getAllComments();
        return allComments.filter(comment => comment.showId === showId);
    }

    async addComment(comment) {
        if (!this.localStorageFallback && this.db) {
            return this.addToIndexedDB(comment);
        }
        return this.addToLocalStorage(comment);
    }

    async addToIndexedDB(comment) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.STORE_NAME], 'readwrite');
            const store = transaction.objectStore(this.STORE_NAME);
            const request = store.add(comment);

            request.onsuccess = () => {
                console.log('Comment added to IndexedDB');
                resolve(comment);
            };

            request.onerror = () => {
                console.error('Error adding comment to IndexedDB');
                reject(request.error);
            };
        });
    }

    async addToLocalStorage(comment) {
        try {
            const comments = await this.getAllFromLocalStorage();
            comments.push(comment);
            localStorage.setItem('movieComments', JSON.stringify(comments));
            console.log('Comment added to localStorage');
            return comment;
        } catch (error) {
            console.error('Error adding to localStorage:', error);
            return null;
        }
    }

    async updateComment(id, updates) {
        if (!this.localStorageFallback && this.db) {
            return this.updateInIndexedDB(id, updates);
        }
        return this.updateInLocalStorage(id, updates);
    }

    async updateInIndexedDB(id, updates) {
        return new Promise(async (resolve, reject) => {
            const transaction = this.db.transaction([this.STORE_NAME], 'readwrite');
            const store = transaction.objectStore(this.STORE_NAME);
            const getRequest = store.get(id);

            getRequest.onsuccess = () => {
                const comment = getRequest.result;
                if (comment) {
                    Object.assign(comment, updates);
                    store.put(comment);
                    resolve(comment);
                } else {
                    reject(new Error('Comment not found'));
                }
            };

            getRequest.onerror = () => {
                reject(getRequest.error);
            };
        });
    }

    async updateInLocalStorage(id, updates) {
        try {
            const comments = await this.getAllFromLocalStorage();
            const index = comments.findIndex(c => c.id === id);
            if (index !== -1) {
                Object.assign(comments[index], updates);
                localStorage.setItem('movieComments', JSON.stringify(comments));
                return comments[index];
            }
            return null;
        } catch (error) {
            console.error('Error updating in localStorage:', error);
            return null;
        }
    }

    async incrementLikes(commentId) {
        const comments = await this.getAllComments();
        const comment = comments.find(c => c.id === commentId);
        if (comment) {
            comment.likes = (comment.likes || 0) + 1;
            await this.updateComment(commentId, { likes: comment.likes });
            return comment.likes;
        }
        return 0;
    }

    async initializeSampleComments() {
        const existingComments = await this.getAllComments();
        if (existingComments.length > 0) return;

        const sampleComments = [
            {
                id: Date.now() - 100000,
                showId: 'general',
                name: 'MovieFan123',
                text: 'Great platform for discovering new shows! The search functionality works perfectly.',
                date: new Date(Date.now() - 7200000).toISOString(),
                likes: 12
            },
            {
                id: Date.now() - 90000,
                showId: 'general',
                name: 'AnimeWatcher',
                text: 'Love the TVMaze API integration! Found some amazing anime series through this site.',
                date: new Date(Date.now() - 18000000).toISOString(),
                likes: 8
            },
            {
                id: Date.now() - 80000,
                showId: 'general',
                name: 'TVShowCritic',
                text: 'The detailed show information and cast listings are really helpful. Keep up the good work!',
                date: new Date(Date.now() - 86400000).toISOString(),
                likes: 15
            },
            {
                id: Date.now() - 70000,
                showId: 'general',
                name: 'SeriesBinger',
                text: 'This website has become my go-to for finding new series to watch. Excellent UI and fast search!',
                date: new Date(Date.now() - 43200000).toISOString(),
                likes: 9
            },
            {
                id: Date.now() - 60000,
                showId: 'general',
                name: 'CartoonLover99',
                text: 'Finally a place where I can easily browse cartoons and anime together. Bookmarked!',
                date: new Date(Date.now() - 259200000).toISOString(),
                likes: 21
            }
        ];

        for (const comment of sampleComments) {
            await this.addComment(comment);
        }
        console.log('Sample comments initialized');
    }
}

// Create global comment database instance
const commentDB = new CommentDatabase();

// ===== Comment Functions =====
let comments = JSON.parse(localStorage.getItem('comments') || '{}');

function getShowComments(showId) {
    return comments[showId] || [];
}

function saveShowComments(showId, showComments) {
    comments[showId] = showComments;
    localStorage.setItem('comments', JSON.stringify(comments));
}

function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    const intervals = [
        { label: 'year', seconds: 31536000 },
        { label: 'month', seconds: 2592000 },
        { label: 'week', seconds: 604800 },
        { label: 'day', seconds: 86400 },
        { label: 'hour', seconds: 3600 },
        { label: 'minute', seconds: 60 }
    ];

    for (const interval of intervals) {
        const count = Math.floor(seconds / interval.seconds);
        if (count >= 1) {
            return `${count} ${interval.label}${count > 1 ? 's' : ''} ago`;
        }
    }
    return 'Just now';
}

function createModalCommentElement(comment, index) {
    const commentEl = document.createElement('div');
    commentEl.className = 'modal-comment-item';
    commentEl.style.cssText = 'background: var(--bg-card); border-radius: var(--radius-md); padding: 16px; margin-bottom: 12px; border: 1px solid var(--border-color); animation: fadeInUp 0.4s ease;';
    
    const initials = comment.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    const colors = [
        'linear-gradient(135deg, #6c5ce7, #a29bfe)',
        'linear-gradient(135deg, #fd79a8, #e84393)',
        'linear-gradient(135deg, #00cec9, #0984e3)',
        'linear-gradient(135deg, #fdcb6e, #e17055)',
        'linear-gradient(135deg, #55efc4, #00b894)'
    ];
    const colorIndex = index % colors.length;
    
    commentEl.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
            <div style="width: 40px; height: 40px; border-radius: 50%; background: ${colors[colorIndex]}; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 0.95rem; flex-shrink: 0;">
                <span>${initials}</span>
            </div>
            <div style="flex: 1;">
                <h4 style="font-size: 0.95rem; font-weight: 600; margin-bottom: 2px;">${comment.name}</h4>
                <span style="color: var(--text-muted); font-size: 0.8rem;">${getTimeAgo(comment.date)}</span>
            </div>
        </div>
        <p style="color: var(--text-secondary); line-height: 1.6; margin-bottom: 12px;">${comment.text}</p>
        <div style="display: flex; gap: 12px;">
            <button class="modal-like-btn" data-index="${index}" style="background: transparent; border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 6px 12px; color: var(--text-secondary); font-size: 0.85rem; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all 0.2s;">
                <i class="fas fa-heart"></i> <span>${comment.likes || 0}</span>
            </button>
        </div>
    `;
    
    return commentEl;
}

function renderModalComments(showId) {
    const commentsList = document.getElementById('modalCommentsList');
    if (!commentsList) return;
    
    const showComments = getShowComments(showId);
    commentsList.innerHTML = '';
    
    if (showComments.length === 0) {
        commentsList.innerHTML = `
            <div style="text-align: center; padding: 30px 20px; color: var(--text-muted);">
                <i class="fas fa-comment-slash" style="font-size: 2.5rem; margin-bottom: 12px; opacity: 0.4;"></i>
                <p style="font-size: 0.95rem;">No comments yet. Be the first to share your thoughts!</p>
            </div>
        `;
        return;
    }
    
    showComments.forEach((comment, index) => {
        const commentEl = createModalCommentElement(comment, index);
        commentsList.appendChild(commentEl);
    });
    
    // Add like button handlers
    document.querySelectorAll('.modal-like-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const idx = parseInt(this.dataset.index);
            const showComments = getShowComments(showId);
            showComments[idx].likes = (showComments[idx].likes || 0) + 1;
            saveShowComments(showId, showComments);
            this.querySelector('span').textContent = showComments[idx].likes;
            this.style.background = 'rgba(253, 121, 168, 0.1)';
            this.style.borderColor = 'var(--secondary-color)';
            this.style.color = 'var(--secondary-color)';
        });
    });
}

window.handleModalCommentSubmit = function(e) {
    e.preventDefault();

    const nameInput = document.getElementById('modalCommentName');
    const textInput = document.getElementById('modalCommentText');

    if (!nameInput || !textInput) return;

    const name = nameInput.value.trim();
    const text = textInput.value.trim();

    if (!name || !text) return;

    const showId = state.currentShowId;

    const newComment = {
        id: Date.now(),
        showId: showId,
        name: name,
        text: text,
        date: new Date().toISOString(),
        likes: 0
    };

    commentDB.addComment(newComment).then(() => {
        renderModalComments(showId);
        renderComments();

        nameInput.value = '';
        textInput.value = '';

        // Show success message
        const successMsg = document.createElement('div');
        successMsg.style.cssText = `
            position: fixed;
            top: 100px;
            right: 20px;
            background: linear-gradient(135deg, #00b894, #55efc4);
            color: white;
            padding: 14px 20px;
            border-radius: 12px;
            box-shadow: 0 8px 24px rgba(0, 184, 148, 0.3);
            z-index: 3000;
            animation: fadeInUp 0.3s ease;
        `;
        successMsg.innerHTML = '<i class="fas fa-check-circle"></i> Comment posted!';
        document.body.appendChild(successMsg);

        setTimeout(() => {
            successMsg.style.opacity = '0';
            successMsg.style.transition = 'opacity 0.3s';
            setTimeout(() => successMsg.remove(), 300);
        }, 3000);
    });
};

// ===== General Comment Section Functions =====
window.handleCommentSubmit = async function(e) {
    e.preventDefault();

    // Check if user is logged in
    if (!state.currentUser) {
        showNotification('Please login to post a comment', 'error');
        showUserProfileModal();
        return;
    }

    const textInput = document.getElementById('commentText');

    if (!textInput) return;

    const text = textInput.value.trim();

    if (!text) return;

    try {
        showLoading();
        
        // Post comment to backend
        const data = await apiRequest('/comments', {
            method: 'POST',
            body: { 
                show_id: null, // General comment
                content: text 
            },
        });

        renderComments();

        textInput.value = '';

        // Show success message
        const successMsg = document.createElement('div');
        successMsg.style.cssText = `
            position: fixed;
            top: 100px;
            right: 20px;
            background: linear-gradient(135deg, #00b894, #55efc4);
            color: white;
            padding: 14px 20px;
            border-radius: 12px;
            box-shadow: 0 8px 24px rgba(0, 184, 148, 0.3);
            z-index: 3000;
            animation: fadeInUp 0.3s ease;
        `;
        successMsg.innerHTML = '<i class="fas fa-check-circle"></i> Comment posted successfully!';
        document.body.appendChild(successMsg);

        setTimeout(() => {
            successMsg.style.opacity = '0';
            successMsg.style.transition = 'opacity 0.3s';
            setTimeout(() => successMsg.remove(), 300);
        }, 3000);
    } catch (error) {
        showNotification(error.message || 'Failed to post comment', 'error');
    } finally {
        hideLoading();
    }
};

function getTimeAgoGeneral(date) {
    if (!date) return 'Unknown';
    
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    const intervals = [
        { label: 'year', seconds: 31536000 },
        { label: 'month', seconds: 2592000 },
        { label: 'week', seconds: 604800 },
        { label: 'day', seconds: 86400 },
        { label: 'hour', seconds: 3600 },
        { label: 'minute', seconds: 60 }
    ];

    for (const interval of intervals) {
        const count = Math.floor(seconds / interval.seconds);
        if (count >= 1) {
            return `${count} ${interval.label}${count > 1 ? 's' : ''} ago`;
        }
    }
    return 'Just now';
}

async function renderComments() {
    const commentsList = document.getElementById('commentsList');
    if (!commentsList) return;

    try {
        // Fetch comments from backend
        const data = await apiRequest('/comments');
        const generalComments = data.comments;

        commentsList.innerHTML = '';

        if (generalComments.length === 0) {
            commentsList.innerHTML = `
                <div style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
                    <i class="fas fa-comment-slash" style="font-size: 3rem; margin-bottom: 16px; opacity: 0.4;"></i>
                    <h3 style="margin-bottom: 8px;">No comments yet</h3>
                    <p>Be the first to share your thoughts!</p>
                </div>
            `;
            return;
        }

        generalComments.forEach((comment, index) => {
            const commentEl = createGeneralCommentElement(comment, index);
            commentsList.appendChild(commentEl);
        });

        // Add like button handlers
        commentsList.querySelectorAll('.comment-action-btn.like-btn').forEach(btn => {
            btn.addEventListener('click', async function() {
                const commentId = parseInt(this.dataset.commentId);
                try {
                    const data = await apiRequest(`/comments/${commentId}/like`, {
                        method: 'POST',
                    });
                    this.querySelector('span').textContent = data.likes;
                    this.style.color = 'var(--secondary-color)';
                } catch (error) {
                    showNotification('Please login to like comments', 'error');
                }
            });
        });
    } catch (error) {
        console.error('Error rendering comments:', error);
        commentsList.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
                <i class="fas fa-exclamation-triangle" style="font-size: 3rem; margin-bottom: 16px; opacity: 0.4;"></i>
                <h3 style="margin-bottom: 8px;">Failed to load comments</h3>
                <p>Please try again later</p>
            </div>
        `;
    }
}

function createGeneralCommentElement(comment, index) {
    const commentEl = document.createElement('div');
    commentEl.className = 'comment-item';
    commentEl.style.animation = `fadeInUp 0.4s ease ${index * 0.05}s both`;

    const displayName = comment.display_name || comment.username;
    const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    const colors = [
        'linear-gradient(135deg, #6c5ce7, #a29bfe)',
        'linear-gradient(135deg, #fd79a8, #e84393)',
        'linear-gradient(135deg, #00cec9, #0984e3)',
        'linear-gradient(135deg, #fdcb6e, #e17055)',
        'linear-gradient(135deg, #55efc4, #00b894)'
    ];
    const colorIndex = index % colors.length;

    const profilePicHtml = comment.profile_picture ? 
        `<img src="${BACKEND_API_URL.replace('/api', '')}${comment.profile_picture}" alt="${displayName}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">` :
        `<span>${initials}</span>`;

    const timeAgo = getTimeAgoGeneral(comment.created_at);

    commentEl.innerHTML = `
        <div class="comment-header">
            <div class="comment-avatar" style="background: ${comment.profile_picture ? 'transparent' : colors[colorIndex]};">
                ${profilePicHtml}
            </div>
            <div class="comment-info">
                <h4 class="comment-author">${displayName}</h4>
                <span class="comment-date">${timeAgo}</span>
            </div>
        </div>
        <div class="comment-content">
            <p>${comment.content}</p>
        </div>
        <div class="comment-actions">
            <button class="comment-action-btn like-btn" data-comment-id="${comment.id}">
                <i class="fas fa-heart"></i> <span>${comment.likes || 0}</span>
            </button>
            <button class="comment-action-btn reply-btn">
                <i class="fas fa-reply"></i> Reply
            </button>
        </div>
    `;

    return commentEl;
}

// ===== Load Shows Functions =====
async function loadShows(reset = false) {
    if (state.isLoading || (!state.hasMore && !reset)) return;
    
    state.isLoading = true;
    showLoading();
    
    if (reset) {
        state.currentPage = 0;
        state.shows = [];
        state.hasMore = true;
    }
    
    const data = await fetchShows(state.currentPage, state.searchQuery);
    
    if (data.length === 0) {
        state.hasMore = false;
        if (state.shows.length === 0) {
            renderShows([]);
        }
    } else {
        let filteredShows = filterByGenre(data, state.genreFilter);
        let sortedShows = sortShows(filteredShows, state.sortOption);
        
        if (reset) {
            state.shows = sortedShows;
        } else {
            state.shows = [...state.shows, ...sortedShows];
        }
        
        renderShows(state.shows);
        state.currentPage++;
    }
    
    hideLoading();
    state.isLoading = false;
    
    if (elements.loadMoreContainer) {
        elements.loadMoreContainer.style.display = state.hasMore && state.shows.length > 0 ? 'block' : 'none';
    }
}

// ===== Event Handlers =====
async function handleSearch(query) {
    console.log('handleSearch called with:', query);
    state.searchQuery = query.trim();
    if (elements.sectionTitle) {
        elements.sectionTitle.textContent = query ? `Search Results for "${query}"` : 'Popular Shows';
    }
    await loadShows(true);
}

function handleCategoryChange(category) {
    elements.navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.dataset.category === category) {
            link.classList.add('active');
        }
    });
    
    if (category === 'all') {
        state.searchQuery = '';
        if (elements.searchInput) {
            elements.searchInput.value = '';
        }
        if (elements.sectionTitle) {
            elements.sectionTitle.textContent = 'Popular Shows';
        }
    } else {
        state.searchQuery = category;
        if (elements.sectionTitle) {
            elements.sectionTitle.textContent = `${category.charAt(0).toUpperCase() + category.slice(1)} Shows`;
        }
    }
    
    loadShows(true);
}

// ===== Event Listeners =====
function setupEventListeners() {
    console.log('Setting up event listeners...');
    console.log('Search button:', elements.searchBtn);
    console.log('Search input:', elements.searchInput);
    
    if (elements.searchBtn) {
        elements.searchBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const query = elements.searchInput.value;
            console.log('Search button clicked! Query:', query);
            
            // Add loading state to button
            elements.searchBtn.classList.add('searching');
            elements.searchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Searching...';
            elements.searchBtn.disabled = true;
            
            handleSearch(query).then(() => {
                // Remove loading state
                setTimeout(() => {
                    elements.searchBtn.classList.remove('searching');
                    elements.searchBtn.innerHTML = '<i class="fas fa-search"></i> Search';
                    elements.searchBtn.disabled = false;
                }, 500);
            });
        });
    } else {
        console.error('Search button not found!');
    }

    if (elements.searchInput) {
        elements.searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const query = elements.searchInput.value;
                console.log('Search Enter pressed! Query:', query);
                handleSearch(query);
            }
        });

        const debouncedSearch = debounce((query) => {
            if (query.length >= 3) {
                console.log('Debounced search:', query);
                handleSearch(query);
            } else if (query.length === 0) {
                loadShows(true);
            }
        }, 800);

        elements.searchInput.addEventListener('input', (e) => {
            debouncedSearch(e.target.value);
        });
    }

    elements.navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            handleCategoryChange(link.dataset.category);
        });
    });

    elements.trendingTags.forEach(tag => {
        tag.addEventListener('click', () => {
            const query = tag.dataset.query;
            if (elements.searchInput) {
                elements.searchInput.value = query;
            }
            handleSearch(query);
        });
    });

    if (elements.genreFilter) {
        elements.genreFilter.addEventListener('change', (e) => {
            state.genreFilter = e.target.value;
            loadShows(true);
        });
    }

    if (elements.sortOption) {
        elements.sortOption.addEventListener('change', (e) => {
            state.sortOption = e.target.value;
            loadShows(true);
        });
    }

    if (elements.loadMoreBtn) {
        elements.loadMoreBtn.addEventListener('click', () => {
            loadShows(false);
        });
    }

    if (elements.modalClose) {
        elements.modalClose.addEventListener('click', window.closeShowModal);
    }

    if (elements.showModal) {
        elements.showModal.addEventListener('click', (e) => {
            if (e.target === elements.showModal) {
                window.closeShowModal();
            }
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && elements.showModal && elements.showModal.classList.contains('active')) {
            window.closeShowModal();
        }
    });

    // Comment form submission
    const commentForm = document.getElementById('commentForm');
    if (commentForm) {
        commentForm.addEventListener('submit', window.handleCommentSubmit);
    }

    // Login link in comment form
    const loginLink = document.getElementById('loginLink');
    if (loginLink) {
        loginLink.addEventListener('click', (e) => {
            e.preventDefault();
            showUserProfileModal();
        });
    }

    // Theme Toggle
    if (elements.themeToggle) {
        elements.themeToggle.addEventListener('click', () => {
            document.body.classList.toggle('light-theme');
            const isLight = document.body.classList.contains('light-theme');
            localStorage.setItem('theme', isLight ? 'light' : 'dark');
            elements.themeToggle.innerHTML = isLight ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
        });
    }

    // You Tab
    if (elements.youTab) {
        elements.youTab.addEventListener('click', (e) => {
            e.preventDefault();
            showUserProfileModal();
        });
    }

    // User Profile Modal Close
    if (elements.userProfileModalClose) {
        elements.userProfileModalClose.addEventListener('click', closeUserProfileModal);
    }

    if (elements.userProfileModal) {
        elements.userProfileModal.addEventListener('click', (e) => {
            if (e.target === elements.userProfileModal) {
                closeUserProfileModal();
            }
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (elements.userProfileModal && elements.userProfileModal.classList.contains('active')) {
                closeUserProfileModal();
            } else if (elements.showModal && elements.showModal.classList.contains('active')) {
                window.closeShowModal();
            }
        }
    });
}

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM Content Loaded!');
    initElements();
    setupEventListeners();

    // Load saved theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        if (elements.themeToggle) {
            elements.themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
        }
    }

    // Load saved user session
    loadSavedUser();
    updateYouTabUI();

    loadShows(true);
    renderComments();
});
