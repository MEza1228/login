let csrfToken = '';

async function fetchCsrfToken() {
    try {
        const response = await fetch('/api/auth/csrf-token');
        const data = await response.json();
        csrfToken = data.csrfToken;
    } catch (error) {
        console.error('Failed to fetch CSRF token', error);
    }
}

function showMessage(msg, type) {
    const messageDiv = document.getElementById('message');
    if (messageDiv) {
        messageDiv.textContent = msg;
        messageDiv.className = `message ${type}`;
        messageDiv.classList.remove('hidden');
    }
}

// Global callback for Turnstile (index.html)
window.onTurnstileSuccess = function(token) {
    // Store token in sessionStorage
    sessionStorage.setItem('turnstileToken', token);
    // Redirect to login page
    window.location.href = 'login.html';
};

document.addEventListener('DOMContentLoaded', () => {
    fetchCsrfToken();

    // === Page: Index (Verification) ===
    // No specific JS needed here besides the Turnstile callback above

    // === Page: Login ===
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        // Check for Turnstile token
        const turnstileToken = sessionStorage.getItem('turnstileToken');
        if (!turnstileToken) {
            alert('请先完成安全验证');
            window.location.href = 'index.html';
            return;
        }

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('login-username').value;
            const password = document.getElementById('login-password').value;
            
            // Get redirect URL from query param if exists (e.g. ?redirect=...)
            const urlParams = new URLSearchParams(window.location.search);
            const queryRedirect = urlParams.get('redirect') || urlParams.get('next') || urlParams.get('returnUrl');

            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'CSRF-Token': csrfToken
                    },
                    body: JSON.stringify({
                        username,
                        password,
                        'cf-turnstile-response': turnstileToken,
                        redirectUrl: queryRedirect // Send to server
                    })
                });

                const data = await response.json();
                
                if (data.success) {
                    showMessage('登录成功！', 'success');
                    // Clear used token
                    sessionStorage.removeItem('turnstileToken');

                    // --- Redirection Logic ---
                    // 1. Check response redirectUrl
                    // 2. Check sessionStorage redirectUrl
                    // 3. Default to profile.html
                    
                    let targetUrl = data.redirectUrl;
                    
                    if (!targetUrl) {
                        targetUrl = sessionStorage.getItem('redirectUrl');
                    }

                    if (!targetUrl) {
                        targetUrl = 'profile.html';
                    }

                    // Security: Whitelist Validation
                    // Only allow relative paths or same-origin URLs
                    const isValidUrl = (url) => {
                        try {
                            // Decode URL in case it's encoded
                            const decodedUrl = decodeURIComponent(url);

                            // If it starts with /, it's a relative path (safe for same domain)
                            if (decodedUrl.startsWith('/') && !decodedUrl.startsWith('//')) return true;
                            
                            // If it's a full URL, check origin
                            const parsedUrl = new URL(decodedUrl, window.location.origin);
                            return parsedUrl.origin === window.location.origin;
                        } catch (e) {
                            return false;
                        }
                    };

                    if (!isValidUrl(targetUrl)) {
                        console.warn('Blocked invalid redirect URL:', targetUrl);
                        targetUrl = 'profile.html';
                    }

                    // Clear temporary storage
                    sessionStorage.removeItem('redirectUrl');

                    // Perform Redirect
                    setTimeout(() => {
                        window.location.href = targetUrl;
                    }, 1000);

                } else {
                    showMessage(data.message || '登录失败', 'error');
                    // If login failed, clear the token and force re-verification
                    sessionStorage.removeItem('turnstileToken');
                    setTimeout(() => {
                        alert('登录失败，请重新进行安全验证');
                        window.location.href = 'index.html';
                    }, 1500);
                }
            } catch (error) {
                console.error('Login error:', error);
                showMessage('发生错误', 'error');
            }
        });
    }

    // === Page: Register ===
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('register-username').value;
            const email = document.getElementById('register-email').value;
            const password = document.getElementById('register-password').value;
            const confirmPassword = document.getElementById('register-confirm-password').value;

            if (password !== confirmPassword) {
                showMessage('两次输入的密码不一致', 'error');
                return;
            }

            try {
                const response = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'CSRF-Token': csrfToken
                    },
                    body: JSON.stringify({ username, email, password })
                });

                const data = await response.json();
                
                if (data.success) {
                    showMessage('注册成功！请登录。', 'success');
                    setTimeout(() => {
                        window.location.href = 'login.html';
                    }, 1500);
                } else {
                    let msg = data.message;
                    if (data.feedback && data.feedback.suggestions) {
                        msg += ' ' + data.feedback.suggestions.join(' ');
                    }
                    showMessage(msg, 'error');
                }
            } catch (error) {
                showMessage('发生错误', 'error');
            }
        });
    }

    // === Page: Profile ===
    const profileContainer = document.getElementById('profile-container');
    if (profileContainer) {
        // If we are on profile.html, load user info
        if (document.getElementById('profile-username')) {
            checkLoginStatus();
        }

        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                try {
                    await fetch('/api/auth/logout', { 
                        method: 'POST',
                        headers: { 'CSRF-Token': csrfToken }
                    });
                    window.location.href = 'index.html';
                } catch (error) {
                    console.error('Logout failed', error);
                    window.location.href = 'index.html';
                }
            });
        }
    }

    // Helper: Profile Logic
    function generateCustomId(uuid) {
        let hash = 0;
        for (let i = 0; i < uuid.length; i++) {
            hash = ((hash << 5) - hash) + uuid.charCodeAt(i);
            hash |= 0;
        }
        const positiveHash = Math.abs(hash).toString().padEnd(15, '0').slice(0, 15);
        return 'un' + positiveHash;
    }

    async function checkLoginStatus() {
        try {
            const response = await fetch('/api/auth/me');
            const data = await response.json();
            if (data.success) {
                showProfile(data.user);
            } else {
                // Not logged in
                // Save current URL to redirect back after login
                if (!window.location.pathname.includes('login.html') && !window.location.pathname.includes('index.html')) {
                    sessionStorage.setItem('redirectUrl', window.location.href);
                }
                window.location.href = 'login.html';
            }
        } catch (error) {
            // Error (e.g. network), redirect to login
            if (!window.location.pathname.includes('login.html') && !window.location.pathname.includes('index.html')) {
                 sessionStorage.setItem('redirectUrl', window.location.href);
            }
            window.location.href = 'login.html';
        }
    }

    function showProfile(user) {
        document.getElementById('profile-username').textContent = user.username;
        document.getElementById('profile-email').textContent = user.email || '未设置邮箱';
        
        const formatDate = (dateString) => {
            if (!dateString) return '首次登录';
            return new Date(dateString).toLocaleString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            });
        };

        document.getElementById('profile-created-at').textContent = formatDate(user.createdAt);
        document.getElementById('profile-last-login').textContent = formatDate(user.lastLogin);

        const customId = generateCustomId(user.id);
        document.getElementById('profile-uuid').textContent = customId;
        
        document.getElementById('profile-avatar').textContent = user.username.charAt(0);
    }

    // Modal Logic
    const modals = {
        email: document.getElementById('email-modal'),
        password: document.getElementById('password-modal'),
        delete: document.getElementById('delete-modal'),
        createApp: document.getElementById('create-app-modal'),
        secret: document.getElementById('secret-modal')
    };

    function openModal(name) {
        if (modals[name]) modals[name].classList.add('active');
    }

    function closeModal(name) {
        if (modals[name]) {
            modals[name].classList.remove('active');
            // Reset forms
            const form = modals[name].querySelector('form');
            if (form) form.reset();
            const feedback = modals[name].querySelector('.feedback');
            if (feedback) feedback.textContent = '';
        }
    }

    // Close buttons
    document.querySelectorAll('.close-modal, .close-modal-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal-overlay');
            modal.classList.remove('active');
        });
    });

    // Close on click outside
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) {
            e.target.classList.remove('active');
        }
    });

    // Settings Buttons (Profile Page)
    const changeEmailBtn = document.getElementById('change-email-btn');
    if (changeEmailBtn) changeEmailBtn.addEventListener('click', () => openModal('email'));

    const changePasswordBtn = document.getElementById('change-password-btn');
    if (changePasswordBtn) changePasswordBtn.addEventListener('click', () => openModal('password'));

    const deleteAccountBtn = document.getElementById('delete-account-btn');
    if (deleteAccountBtn) deleteAccountBtn.addEventListener('click', () => openModal('delete'));

    const createAppBtn = document.getElementById('create-app-btn');
    if (createAppBtn) createAppBtn.addEventListener('click', () => openModal('createApp'));

    // === Developer Center Logic (Profile Page) ===
    let currentClients = []; 

    async function fetchClients() {
        const listEl = document.getElementById('apps-list');
        if (!listEl) return;
        
        try {
            const response = await fetch('/api/developer/clients');
            const data = await response.json();
            
            if (data.success) {
                currentClients = data.clients; 
                renderClients(data.clients);
            }
        } catch (error) {
            console.error('Failed to fetch clients', error);
            listEl.innerHTML = '<p class="empty-state">加载失败</p>';
        }
    }

    function renderClients(clients) {
        const listEl = document.getElementById('apps-list');
        if (!listEl) return;

        if (clients.length === 0) {
            listEl.innerHTML = '<p class="empty-state">暂无应用</p>';
            return;
        }

        listEl.innerHTML = '';
        clients.forEach(client => {
            const item = document.createElement('div');
            item.className = 'app-item';
            item.dataset.id = client.clientId;
            // Add click event to redirect
            item.addEventListener('click', () => {
                window.location.href = `app-details.html?clientId=${client.clientId}`;
            });
            
            item.innerHTML = `
                <div class="app-info">
                    <div class="app-name">${client.name}</div>
                    <div class="app-meta" style="margin-top: 5px;">Client ID: ${client.clientId}</div>
                </div>
                <div class="app-actions">
                    <span style="font-size: 1.2rem; color: var(--label-color);">&rsaquo;</span>
                </div>
            `;
            listEl.appendChild(item);
        });
    }

    // Initialize fetching if on profile page
    if (document.getElementById('apps-list')) {
        fetchClients();
    }

    // === App Details Page Logic ===
    const appDetailsContent = document.getElementById('app-details-content');
    if (appDetailsContent) {
        const urlParams = new URLSearchParams(window.location.search);
        const clientId = urlParams.get('clientId');

        if (!clientId) {
            alert('无效的应用 ID');
            window.location.href = 'profile.html';
        } else {
            loadAppDetails(clientId);
        }

        // Bind Reset Secret Button
        const resetBtn = document.getElementById('reset-secret-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', async () => {
                if (!confirm('确定要重置密钥吗？旧密钥将立即失效。')) return;
                try {
                    const response = await fetch('/api/developer/clients/secret', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'CSRF-Token': csrfToken },
                        body: JSON.stringify({ clientId })
                    });
                    const data = await response.json();
                    if (data.success) {
                        document.getElementById('new-client-secret').value = data.clientSecret;
                        openModal('secret');
                    } else {
                        showMessage(data.message, 'error');
                    }
                } catch (e) {
                    showMessage('请求失败', 'error');
                }
            });
        }

        // Bind Delete Button
        const deleteBtn = document.getElementById('delete-app-btn');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', async () => {
                if (!confirm('确定要删除该应用吗？此操作不可逆。')) return;
                try {
                    const response = await fetch('/api/developer/clients', {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json', 'CSRF-Token': csrfToken },
                        body: JSON.stringify({ clientId })
                    });
                    const data = await response.json();
                    if (data.success) {
                        alert('应用已删除');
                        window.location.href = 'profile.html';
                    } else {
                        showMessage(data.message, 'error');
                    }
                } catch (e) {
                    showMessage('请求失败', 'error');
                }
            });
        }
    }

    async function loadAppDetails(targetClientId) {
        try {
            // Re-use the list endpoint, finding the specific client
            const response = await fetch('/api/developer/clients');
            const data = await response.json();
            
            if (data.success) {
                const client = data.clients.find(c => c.clientId === targetClientId);
                if (client) {
                    document.getElementById('loading-state').classList.add('hidden');
                    document.getElementById('app-details-content').classList.remove('hidden');
                    
                    document.getElementById('detail-app-name').textContent = client.name;
                    document.getElementById('detail-client-id').textContent = client.clientId;
                    document.getElementById('detail-redirect-uris').textContent = client.redirectUris.join(', ');
                    document.getElementById('detail-created-at').textContent = new Date(client.createdAt).toLocaleString();
                } else {
                    document.getElementById('loading-state').textContent = '未找到应用';
                }
            } else {
                 document.getElementById('loading-state').textContent = '加载失败';
            }
        } catch (error) {
            console.error('Failed to load app details', error);
            document.getElementById('loading-state').textContent = '网络错误';
        }
    }

    // Create App Form
    const createAppForm = document.getElementById('create-app-form');
    if (createAppForm) {
        createAppForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('app-name').value;
            const redirectUris = document.getElementById('app-redirect-uris').value.split(',').map(u => u.trim());
            const activationCode = document.getElementById('app-activation-code').value;

            try {
                const response = await fetch('/api/developer/clients', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'CSRF-Token': csrfToken },
                    body: JSON.stringify({ name, redirectUris, activationCode })
                });
                const data = await response.json();
                if (data.success) {
                    closeModal('createApp');
                    fetchClients(); // Refresh list if on profile page
                    // Show secret
                    document.getElementById('new-client-secret').value = data.client.clientSecret;
                    openModal('secret');
                } else {
                    showMessage(data.message, 'error');
                }
            } catch (error) {
                showMessage('请求失败', 'error');
            }
        });
    }

    // Forms
    const emailForm = document.getElementById('email-form');
    if (emailForm) {
        emailForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const newEmail = document.getElementById('new-email').value;
            const password = document.getElementById('email-password').value;

            try {
                const response = await fetch('/api/auth/email', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', 'CSRF-Token': csrfToken },
                    body: JSON.stringify({ newEmail, password })
                });
                const data = await response.json();
                if (data.success) {
                    showMessage('邮箱修改成功', 'success');
                    closeModal('email');
                    checkLoginStatus(); // Refresh profile
                } else {
                    showMessage(data.message, 'error');
                }
            } catch (error) {
                showMessage('请求失败', 'error');
            }
        });
    }

    const passwordForm = document.getElementById('password-form');
    if (passwordForm) {
        passwordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const currentPassword = document.getElementById('current-password').value;
            const newPassword = document.getElementById('new-password').value;
            const confirmNewPassword = document.getElementById('confirm-new-password').value;

            if (newPassword !== confirmNewPassword) {
                showMessage('两次输入的新密码不一致', 'error');
                return;
            }

            try {
                const response = await fetch('/api/auth/password', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', 'CSRF-Token': csrfToken },
                    body: JSON.stringify({ currentPassword, newPassword })
                });
                const data = await response.json();
                if (data.success) {
                    showMessage('密码修改成功，请重新登录', 'success');
                    closeModal('password');
                    setTimeout(() => window.location.href = 'index.html', 1500);
                } else {
                    let msg = data.message;
                    if (data.feedback) msg += ' ' + data.feedback.suggestions.join(' ');
                    showMessage(msg, 'error');
                }
            } catch (error) {
                showMessage('请求失败', 'error');
            }
        });
    }

    const deleteForm = document.getElementById('delete-form');
    if (deleteForm) {
        deleteForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const password = document.getElementById('delete-password').value;

            if (!confirm('此操作不可逆，确定要注销账户吗？')) return;

            try {
                const response = await fetch('/api/auth/account', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json', 'CSRF-Token': csrfToken },
                    body: JSON.stringify({ password })
                });
                const data = await response.json();
                if (data.success) {
                    alert('账户已注销');
                    window.location.href = 'index.html';
                } else {
                    showMessage(data.message, 'error');
                }
            } catch (error) {
                showMessage('请求失败', 'error');
            }
        });
    }
});
