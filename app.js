// ============================================
// ПРИЛОЖЕНИЕ ВОДИТЕЛЯ МАРШРУТКА TJ
// ПОЛНЫЙ КОД
// ============================================

let currentDriver = null;
let isOnline = false;
let statusCheckInterval = null;

// ========== ИНИЦИАЛИЗАЦИЯ ==========
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚗 Приложение водителя запущено');
    checkAuth();
});

// ========== ПРОВЕРКА АВТОРИЗАЦИИ ==========
function checkAuth() {
    const saved = localStorage.getItem('currentUser');
    
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            
            if (parsed.type === 'driver') {
                // Проверяем актуальные данные
                const updatedDriver = API.storage.drivers.find(d => d.id === parsed.id);
                
                if (updatedDriver) {
                    currentDriver = updatedDriver;
                    localStorage.setItem('currentUser', JSON.stringify({ type: 'driver', ...updatedDriver }));
                    
                    if (!updatedDriver.verified) {
                        // Не верифицирован - показываем ожидание
                        showScreen('pending');
                        loadPendingData();
                        startStatusCheck();
                    } else if (updatedDriver.status === 'blocked') {
                        showToast('🚫 Ваш аккаунт заблокирован. Свяжитесь с администратором.', 'error');
                        logoutDriver();
                    } else {
                        // Верифицирован - рабочий экран
                        showScreen('work');
                        loadDriverData();
                        document.getElementById('bottomNav').style.display = 'flex';
                    }
                    return;
                }
            }
        } catch (e) {
            console.error('Ошибка загрузки:', e);
        }
    }
    
    // Не авторизован
    showScreen('login');
    document.getElementById('bottomNav').style.display = 'none';
}

// ========== НАВИГАЦИЯ ==========
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId + '-screen').classList.add('active');
    
    // Навигация
    const navItems = document.querySelectorAll('.bottom-nav .nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    
    const navMap = { 'work': 0, 'orders': 1, 'stats': 2, 'profile': 3 };
    if (navMap[screenId] !== undefined && navItems[navMap[screenId]]) {
        navItems[navMap[screenId]].classList.add('active');
    }
}

// ========== АВТОРИЗАЦИЯ ==========
function switchAuthTab(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    
    if (tab === 'login') {
        document.querySelector('.auth-tab:first-child').classList.add('active');
        document.getElementById('loginForm').classList.add('active');
    } else {
        document.querySelector('.auth-tab:last-child').classList.add('active');
        document.getElementById('registerForm').classList.add('active');
    }
}

function loginDriver(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    
    if (!email || !password) {
        showToast('❌ Заполните все поля!', 'error');
        return;
    }
    
    const result = API.login('driver', email, password);
    
    if (result.success) {
        currentDriver = result.user;
        localStorage.setItem('currentUser', JSON.stringify({ type: 'driver', ...result.user }));
        
        if (!currentDriver.verified) {
            showScreen('pending');
            loadPendingData();
            startStatusCheck();
            showToast('⏳ Ваш аккаунт ещё не верифицирован', 'warning');
        } else if (currentDriver.status === 'blocked') {
            showToast('🚫 Ваш аккаунт заблокирован', 'error');
            logoutDriver();
        } else {
            showScreen('work');
            loadDriverData();
            document.getElementById('bottomNav').style.display = 'flex';
            showToast('✅ Добро пожаловать, ' + currentDriver.name + '!', 'success');
        }
    } else {
        showToast('❌ ' + result.message, 'error');
    }
}

function registerDriver(event) {
    event.preventDefault();
    
    const data = {
        name: document.getElementById('regName').value.trim(),
        phone: document.getElementById('regPhone').value.trim(),
        email: document.getElementById('regEmail').value.trim(),
        password: document.getElementById('regPassword').value.trim(),
        passport: document.getElementById('regPassport').value.trim(),
        license: document.getElementById('regLicense').value.trim(),
        vehicleModel: document.getElementById('regVehicleModel').value.trim(),
        vehicleNumber: document.getElementById('regVehicleNumber').value.trim(),
        vehicleColor: document.getElementById('regVehicleColor').value.trim() || 'Белый',
        vehicleYear: parseInt(document.getElementById('regVehicleYear').value) || 2024,
        message: document.getElementById('regMessage').value.trim() || 'Прошу верифицировать мой аккаунт'
    };
    
    // Валидация
    if (!data.name || !data.phone || !data.email || !data.password) {
        showToast('❌ Заполните все обязательные поля!', 'error');
        return;
    }
    
    if (data.password.length < 6) {
        showToast('❌ Пароль должен быть минимум 6 символов!', 'error');
        return;
    }
    
    if (!data.passport || !data.license) {
        showToast('❌ Укажите данные паспорта и прав!', 'error');
        return;
    }
    
    if (!data.vehicleModel || !data.vehicleNumber) {
        showToast('❌ Укажите модель и номер транспорта!', 'error');
        return;
    }
    
    const result = API.registerDriver(data);
    
    if (result.success) {
        currentDriver = result.driver;
        localStorage.setItem('currentUser', JSON.stringify({ type: 'driver', ...result.driver }));
        
        showScreen('pending');
        loadPendingData();
        startStatusCheck();
        showToast('✅ ' + result.message, 'success');
    } else {
        showToast('❌ ' + result.message, 'error');
    }
}

// ========== ЭКРАН ОЖИДАНИЯ ==========
function loadPendingData() {
    if (!currentDriver) return;
    
    document.getElementById('pendingDriverName').textContent = currentDriver.name;
    document.getElementById('pendingVehicle').textContent = 
        `${currentDriver.vehicle?.model || '—'} ${currentDriver.vehicle?.number || '—'}`;
}

function startStatusCheck() {
    if (statusCheckInterval) clearInterval(statusCheckInterval);
    
    statusCheckInterval = setInterval(() => {
        const updated = API.storage.drivers.find(d => d.id === currentDriver?.id);
        
        if (updated && updated.verified && updated.status === 'active') {
            clearInterval(statusCheckInterval);
            currentDriver = updated;
            localStorage.setItem('currentUser', JSON.stringify({ type: 'driver', ...updated }));
            
            showToast('🎉 Ваш аккаунт верифицирован! Добро пожаловать!', 'success');
            
            setTimeout(() => {
                showScreen('work');
                loadDriverData();
                document.getElementById('bottomNav').style.display = 'flex';
            }, 2000);
        } else if (updated && updated.status === 'blocked') {
            clearInterval(statusCheckInterval);
            showToast('🚫 Ваш аккаунт заблокирован', 'error');
            logoutDriver();
        }
    }, 5000);
}

// ========== ЗАГРУЗКА ДАННЫХ ВОДИТЕЛЯ ==========
function loadDriverData() {
    if (!currentDriver) return;
    
    document.getElementById('driverName').textContent = currentDriver.name;
    document.getElementById('driverStatus').textContent = currentDriver.verified ? '✅ Проверенный водитель' : '⚠️ Ожидание';
    document.getElementById('driverRating').textContent = currentDriver.rating || '—';
    document.getElementById('driverTrips').textContent = currentDriver.trips || 0;
    
    if (currentDriver.vehicle) {
        document.getElementById('vehicleInfo').innerHTML = `
            <div>🚛 <strong>${currentDriver.vehicle.model}</strong></div>
            <div>🔢 ${currentDriver.vehicle.number}</div>
            <div>🎨 ${currentDriver.vehicle.color || '—'}</div>
            <div>📅 ${currentDriver.vehicle.year || '—'} г.</div>
        `;
    }
    
    if (currentDriver.route && currentDriver.route !== 'Не назначен') {
        const route = API.storage.routes.find(r => `Маршрут ${r.number}` === currentDriver.route);
        if (route) {
            document.getElementById('currentRouteInfo').innerHTML = `
                <p><strong>Маршрут ${route.number}:</strong> ${route.from} → ${route.to}</p>
                <p style="font-size:0.85em;color:var(--gray);">💰 ${route.price} TJS • 🕐 ${route.interval} • ⏱️ ${route.duration}</p>
                <p style="font-size:0.8em;color:var(--gray);">📍 Остановки: ${route.stops?.join(' → ') || '—'}</p>
            `;
        }
    }
    
    // Профиль
    document.getElementById('profileName').textContent = currentDriver.name;
    document.getElementById('profilePhone').textContent = '📞 ' + currentDriver.phone;
    document.getElementById('profileEmail').textContent = '📧 ' + currentDriver.email;
    document.getElementById('profileVerified').textContent = currentDriver.verified ? '✅ Проверенный водитель' : '⚠️ Не проверен';
    
    if (currentDriver.verifiedBy) {
        document.getElementById('profileVerifiedBy').textContent = 'Верифицировал: ' + currentDriver.verifiedBy;
    }
}

// ========== РАБОЧИЙ РЕЖИМ ==========
function toggleWorkStatus() {
    if (!currentDriver) return;
    
    if (!currentDriver.verified) {
        showToast('❌ Вы не верифицированы! Ожидайте.', 'error');
        return;
    }
    
    if (currentDriver.status === 'blocked') {
        showToast('🚫 Вы заблокированы!', 'error');
        return;
    }
    
    isOnline = !isOnline;
    
    const btn = document.getElementById('workToggle');
    const dot = document.getElementById('onlineDot');
    const status = document.getElementById('onlineStatus');
    const hint = document.getElementById('workHint');
    
    if (isOnline) {
        btn.innerHTML = '<i class="fas fa-power-off"></i> ЗАВЕРШИТЬ РАБОТУ';
        btn.className = 'toggle-btn-work';
        btn.style.background = 'var(--danger)';
        dot.classList.add('active');
        status.textContent = 'Онлайн';
        hint.textContent = '🟢 Вы онлайн! Принимаете заказы.';
        showToast('🟢 Вы в режиме онлайн! Готовы принимать заказы.', 'success');
    } else {
        btn.innerHTML = '<i class="fas fa-power-off"></i> НАЧАТЬ РАБОТУ';
        btn.className = 'toggle-btn-work offline';
        btn.style.background = 'var(--gray)';
        dot.classList.remove('active');
        status.textContent = 'Офлайн';
        hint.textContent = 'Нажмите чтобы начать принимать заказы';
        showToast('🔴 Вы офлайн. Заказы не поступают.', 'warning');
    }
}

// ========== ВСПОМОГАТЕЛЬНЫЕ ==========
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}

function logoutDriver() {
    if (statusCheckInterval) clearInterval(statusCheckInterval);
    localStorage.removeItem('currentUser');
    currentDriver = null;
    isOnline = false;
    document.getElementById('bottomNav').style.display = 'none';
    showScreen('login');
}

console.log('✅ Приложение водителя готово к работе!');
// Добавить в toggleWorkStatus после isOnline = true:
if (isOnline) {
    // Запускаем GPS при выходе онлайн
    if (!driverTracker) {
        initGPSTracker(currentDriver.id);
    }
    if (driverTracker) {
        driverTracker.startTracking();
        document.getElementById('gpsStatus').innerHTML = '🟢 GPS активен — ваша локация передаётся';
    }
} else {
    // Останавливаем GPS при выходе офлайн
    if (driverTracker) {
        driverTracker.stopTracking();
        document.getElementById('gpsStatus').innerHTML = '🔴 GPS остановлен — вы офлайн';
    }
}