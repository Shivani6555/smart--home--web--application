/**
 * Smart Home Web Application - JavaScript
 * Handles login, device control, localStorage, timers, and theme switching
 */

// Hardcoded credentials
const VALID_CREDENTIALS = {
    username: 'Shivani',
    password: 'shivani123'
};

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', initializeApp);

// Global variables
let deviceStates = {};
let timers = {};
let currentTheme = 'dark';

/**
 * Initialize the application based on current page
 */
function initializeApp() {
    // Check if we're on login page
    if (document.getElementById('loginForm')) {
        initLogin();
    } else {
        initDashboard();
    }
}

/**
 * Initialize Login Page
 */
function initLogin() {
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');

    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        if (username === VALID_CREDENTIALS.username && password === VALID_CREDENTIALS.password) {
            // Successful login - redirect to dashboard
            window.location.href = 'dashboard.html';
        } else {
            loginError.style.display = 'block';
            loginError.textContent = 'Invalid credentials! Use: Shivani / shivani123';
        }
    });
}

/**
 * Initialize Dashboard
 */
function initDashboard() {
    // Load saved states from localStorage
    loadDeviceStates();
    
    // Initialize event listeners
    initEventListeners();
    
    // Load theme preference
    loadTheme();
    
    // Start timer checks
    startTimerChecks();
}

/**
 * Initialize all event listeners for dashboard
 */
function initEventListeners() {
    // Theme toggle
    const themeToggle = document.getElementById('themeToggle');
    themeToggle.addEventListener('click', toggleTheme);

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    logoutBtn.addEventListener('click', logout);

    // Device toggles
    document.querySelectorAll('.device-toggle').forEach(toggle => {
        toggle.addEventListener('click', handleDeviceToggle);
    });

    // Timer buttons
    document.querySelectorAll('.timer-btn').forEach(btn => {
        btn.addEventListener('click', handleTimerSet);
    });

    // Enter key for timers
    document.querySelectorAll('.timer-control input').forEach(input => {
        input.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                const deviceId = this.id.replace('timer-', '');
                handleTimerSet.call(this.closest('.timer-btn'), { target: { dataset: { device: deviceId } } });
            }
        });
    });
}

/**
 * Load device states from localStorage
 */
function loadDeviceStates() {
    const saved = localStorage.getItem('smartHomeDevices');
    deviceStates = saved ? JSON.parse(saved) : {};
    
    // Initialize any missing devices as OFF/LOCKED
    const allDevices = [
        'light-living', 'fan-living', 'light-bedroom', 'ac-bedroom', 
        'light-kitchen', 'door-kitchen'
    ];
    
    allDevices.forEach(device => {
        if (deviceStates[device] === undefined) {
            deviceStates[device] = device.includes('door') ? 'locked' : 'off';
        }
    });
    
    updateAllDeviceDisplays();
}

/**
 * Save device states to localStorage
 */
function saveDeviceStates() {
    localStorage.setItem('smartHomeDevices', JSON.stringify(deviceStates));
}

/**
 * Update display for all devices
 */
function updateAllDeviceDisplays() {
    Object.keys(deviceStates).forEach(deviceId => {
        updateDeviceDisplay(deviceId);
    });
}

/**
 * Update display for a single device
 */
function updateDeviceDisplay(deviceId) {
    const statusEl = document.getElementById(deviceId + '-status');
    const toggleBtn = document.querySelector(`[data-device="${deviceId}"]`);
    
    if (!statusEl || !toggleBtn) return;
    
    const state = deviceStates[deviceId];
    
    // Update status text and class
    statusEl.textContent = state.toUpperCase();
    statusEl.className = `status ${state}`;
    
    // Update toggle button icon
    const icon = toggleBtn.querySelector('i');
    if (state === 'on' || state === 'unlocked') {
        icon.className = 'fas fa-power-off';
        toggleBtn.style.background = 'linear-gradient(45deg, #28a745, #20c997)';
    } else {
        icon.className = state === 'locked' ? 'fas fa-lock-open' : 'fas fa-power-off';
        toggleBtn.style.background = 'linear-gradient(45deg, #4facfe, #00f2fe)';
    }
}

/**
 * Handle device toggle
 */
function handleDeviceToggle(e) {
    const deviceId = e.currentTarget.dataset.device;
    const currentState = deviceStates[deviceId];
    
    // Toggle state
    if (deviceId.includes('door')) {
        deviceStates[deviceId] = currentState === 'locked' ? 'unlocked' : 'locked';
    } else {
        deviceStates[deviceId] = currentState === 'on' ? 'off' : 'on';
    }
    
    // Clear any existing timer
    clearTimer(deviceId);
    
    // Update display and save
    updateDeviceDisplay(deviceId);
    saveDeviceStates();
    
    // Visual feedback
    e.currentTarget.style.transform = 'scale(0.95)';
    setTimeout(() => {
        e.currentTarget.style.transform = '';
    }, 150);
    
    
    fetch("/toggle-device", {

    method: "POST",

    headers: {
        "Content-Type": "application/json"
    },

    body: JSON.stringify({
        deviceId: deviceId
    })

})
.then(response => response.json())
.then(data => {

    console.log("Backend Response:", data);

});
}

/**
 * Handle timer setting
 */
function handleTimerSet(e) {
    const deviceId = e.currentTarget.dataset.device;
    const timerInput = document.getElementById(`timer-${deviceId}`);
    const minutes = parseInt(timerInput.value);
    
    if (isNaN(minutes) || minutes < 1 || minutes > 60) {
        alert('Please enter a valid timer value (1-60 minutes)');
        return;
    }
    
    // Clear existing timer
    clearTimer(deviceId);
    
    // Set new timer
    const ms = minutes * 60 * 1000;
    timers[deviceId] = setTimeout(() => {
        // Auto turn OFF
        if (!deviceId.includes('door') && deviceStates[deviceId] === 'on') {
            deviceStates[deviceId] = 'off';
            updateDeviceDisplay(deviceId);
            saveDeviceStates();
            showNotification(`${deviceId.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())} turned OFF by timer`);
        }
        delete timers[deviceId];
    }, ms);
    
    // Visual feedback
    timerInput.value = '';
    e.currentTarget.textContent = 'Set!';
    e.currentTarget.style.background = '#28a745';
    
    setTimeout(() => {
        e.currentTarget.textContent = 'Set';
        e.currentTarget.style.background = '';
    }, 1000);
    
    showNotification(`Timer set for ${minutes} minutes on ${deviceId.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}`);
}

/**
 * Clear timer for specific device
 */
function clearTimer(deviceId) {
    if (timers[deviceId]) {
        clearTimeout(timers[deviceId]);
        delete timers[deviceId];
    }
}

/**
 * Start periodic timer checks (cleanup expired timers)
 */
function startTimerChecks() {
    setInterval(() => {
        // Cleanup any orphaned timers
        Object.keys(timers).forEach(deviceId => {
            if (!document.querySelector(`[data-device="${deviceId}"]`)) {
                clearTimer(deviceId);
            }
        });
    }, 5000);
}

/**
 * Toggle between dark and light theme
 */
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    document.body.classList.toggle('light-mode');
    
    currentTheme = document.body.classList.contains('dark-mode') ? 'dark' : 'light';
    localStorage.setItem('smartHomeTheme', currentTheme);
    
    // Update theme button icon
    const themeIcon = document.querySelector('#themeToggle i');
    themeIcon.className = currentTheme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
}

/**
 * Load saved theme preference
 */
function loadTheme() {
    const savedTheme = localStorage.getItem('smartHomeTheme') || 'dark';
    currentTheme = savedTheme;
    
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-mode');
        document.body.classList.add('light-mode');
        document.querySelector('#themeToggle i').className = 'fas fa-sun';
    }
}

/**
 * Logout and redirect to login
 */
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        // Clear timers
        Object.values(timers).forEach(timer => clearTimeout(timer));
        timers = {};
        
        window.location.href = 'index.html';
    }
}

/**
 * Show notification (bonus feature)
 */
function showNotification(message) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: rgba(40, 167, 69, 0.9);
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 10000;
        transform: translateX(400px);
        transition: transform 0.3s ease;
        font-weight: 500;
    `;
    
    document.body.appendChild(notification);
    
    // Animate in
    requestAnimationFrame(() => {
        notification.style.transform = 'translateX(0)';
    });
    
    // Auto remove
    setTimeout(() => {
        notification.style.transform = 'translateX(400px)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 4000);
}

// Page visibility change handler (pause timers when tab is hidden)
document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
        // Page hidden - store timer remaining time
        Object.keys(timers).forEach(deviceId => {
            // Implementation for pausing timers when tab is hidden
            console.log(`Tab hidden - timer for ${deviceId} paused`);
        });
    }
});

// Prevent accidental page close with unsaved changes
window.addEventListener('beforeunload', function(e) {
    const hasActiveTimers = Object.keys(timers).length > 0;
    if (hasActiveTimers) {
        e.preventDefault();
        e.returnValue = 'You have active timers. Are you sure you want to leave?';
        return e.returnValue;
    }
});

console.log('Smart Home App initialized successfully!');


fetch("/api")
.then(response => response.json())
.then(data => {
    console.log(data.message);
});

let lightStatus = "OFF";

app.get('/light/on', (req, res) => {
    lightStatus = "ON";
    res.send("Light Turned ON");
});

app.get('/light/off', (req, res) => {
    lightStatus = "OFF";
    res.send("Light Turned OFF");
});

app.get('/light/status', (req, res) => {
    res.send(lightStatus);
});


fetch('http://localhost:3000/light/on')
.then(res => res.text())
.then(data => alert(data));