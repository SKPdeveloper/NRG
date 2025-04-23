// Глобальні змінні
let token = localStorage.getItem('token');
let currentUser = null;
let regions = [];
let enterprises = [];
let energyData = [];

// API URL
const API_URL = 'http://localhost:3000/api';

// Зони замість областей
const ZONES = [
    { id: 1, name: 'Північ' },
    { id: 2, name: 'Південь' },
    { id: 3, name: 'Захід' },
    { id: 4, name: 'Схід' },
    { id: 5, name: 'Центр' }
];

// Кольори для графіків
const CHART_COLORS = {
    production: 'rgba(75, 192, 192, 0.6)',
    productionBorder: 'rgba(75, 192, 192, 1)',
    consumption: 'rgba(255, 99, 132, 0.6)',
    consumptionBorder: 'rgba(255, 99, 132, 1)',
    pieColors: [
        'rgba(75, 192, 192, 0.6)',
        'rgba(255, 99, 132, 0.6)',
        'rgba(255, 206, 86, 0.6)',
        'rgba(54, 162, 235, 0.6)',
        'rgba(153, 102, 255, 0.6)'
    ],
    pieBorders: [
        'rgba(75, 192, 192, 1)',
        'rgba(255, 99, 132, 1)',
        'rgba(255, 206, 86, 1)',
        'rgba(54, 162, 235, 1)',
        'rgba(153, 102, 255, 1)'
    ]
};

// Ініціалізація додатка
document.addEventListener('DOMContentLoaded', () => {
    // Початкове заповнення зон
    regions = [...ZONES];

    // Перевірка авторизації
    checkAuth();

    // Встановлення обробників подій
    setupEventListeners();
});

// Перевірка авторизації користувача
function checkAuth() {
    if (token) {
        try {
            // Спроба завантажити дані користувача
            currentUser = JSON.parse(localStorage.getItem('user'));
            if (currentUser) {
                updateAuthUI();
                loadContent();
            } else {
                logout();
            }
        } catch (error) {
            console.error('Помилка перевірки авторизації:', error);
            logout();
        }
    } else {
        updateAuthUI();
    }
}

// Встановлення обробників подій
function setupEventListeners() {
    // Обробка форми входу
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    // Обробка форми реєстрації
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }

    // Відстеження зміни ролі при реєстрації
    const registerRole = document.getElementById('registerRole');
    if (registerRole) {
        registerRole.addEventListener('change', function () {
            const regionSelectGroup = document.getElementById('regionSelectGroup');
            if (this.value === 'energy_specialist') {
                regionSelectGroup.style.display = 'block';
                populateZoneSelect('registerRegion');
            } else {
                regionSelectGroup.style.display = 'none';
            }
        });
    }

    // Закриття модальних вікон
    document.querySelectorAll('.close-button').forEach(button => {
        button.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(modal => {
                modal.style.display = 'none';
            });
        });
    });

    // Закриття модальних вікон при кліку поза ними
    window.addEventListener('click', (event) => {
        document.querySelectorAll('.modal').forEach(modal => {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
}

// Оновлення інтерфейсу авторизації
function updateAuthUI() {
    const authSection = document.getElementById('authSection');

    if (!authSection) return;

    if (token && currentUser) {
        // Користувач авторизований
        authSection.innerHTML = `
            <span>Вітаємо, ${currentUser.username} (${getUserRoleUkr(currentUser.role)})</span>
            <button id="logoutBtn" class="btn secondary-btn">Вийти</button>
        `;

        // Додаємо обробник для кнопки виходу
        document.getElementById('logoutBtn').addEventListener('click', logout);
    } else {
        // Користувач не авторизований
        authSection.innerHTML = `
            <button id="showLoginBtn" class="btn primary-btn">Увійти</button>
            <button id="showRegisterBtn" class="btn secondary-btn">Зареєструватися</button>
        `;

        // Додаємо обробники для кнопок
        document.getElementById('showLoginBtn').addEventListener('click', () => {
            document.getElementById('loginModal').style.display = 'block';
        });

        document.getElementById('showRegisterBtn').addEventListener('click', () => {
            document.getElementById('registerModal').style.display = 'block';
        });
    }
}

// Завантаження контенту сторінки залежно від ролі користувача
function loadContent() {
    const mainContent = document.getElementById('mainContent');

    if (!mainContent) return;

    if (!token || !currentUser) {
        // Вітальна сторінка для неавторизованих користувачів
        mainContent.innerHTML = `
            <div class="welcome-screen">
                <h1>Система моніторингу енергетичної інфраструктури</h1>
                <p>Будь ласка, увійдіть в систему або зареєструйтесь для початку роботи</p>
                <img src="energy-logo.png" alt="Енергетична система" class="welcome-image">
            </div>
        `;
        return;
    }

    // Залежно від ролі користувача показуємо різний контент
    switch (currentUser.role) {
        case 'admin':
            loadAdminDashboard();
            break;
        case 'energy_specialist':
            loadEnergySpecialistDashboard();
            break;
        case 'user':
            loadUserDashboard();
            break;
        default:
            console.error('Невідома роль користувача');
            mainContent.innerHTML = '<p>Помилка: невідома роль користувача</p>';
    }
}

// Завантаження панелі адміністратора
function loadAdminDashboard() {
    const mainContent = document.getElementById('mainContent');

    mainContent.innerHTML = `
        <h1>Панель адміністратора</h1>
        
        <div class="tab-container">
            <div class="tab-buttons">
                <button class="tab-button active" data-tab="dashboard">Дашборд</button>
                <button class="tab-button" data-tab="regions">Зони</button>
                <button class="tab-button" data-tab="enterprises">Підприємства</button>
                <button class="tab-button" data-tab="users">Користувачі</button>
                <button class="tab-button" data-tab="data">Енергетичні дані</button>
            </div>
            
            <div class="tab-content">
                <div id="dashboardTab" class="tab-pane active">
                    <div class="dashboard">
                        <div class="dashboard-card">
                            <h3>Статистика системи</h3>
                            <div id="systemStats">
                                <div class="stats-grid">
                                    <div class="stat-card">
                                        <div class="stat-value">5</div>
                                        <div class="stat-label">Зон</div>
                                    </div>
                                    
                                    <div class="stat-card">
                                        <div class="stat-value" id="enterprisesCount">0</div>
                                        <div class="stat-label">Підприємств</div>
                                    </div>
                                    
                                    <div class="stat-card">
                                        <div class="stat-value" id="usersCount">0</div>
                                        <div class="stat-label">Користувачів</div>
                                    </div>
                                    
                                    <div class="stat-card">
                                        <div class="stat-value" id="datasetCount">0</div>
                                        <div class="stat-label">Наборів даних</div>
                                    </div>
                                </div>
                                
                                <div class="stat-details">
                                    <p><strong>Виробництво енергії:</strong> <span id="totalProduction">0</span> МВт</p>
                                    <p><strong>Споживання енергії:</strong> <span id="totalConsumption">0</span> МВт</p>
                                    <p><strong>Баланс:</strong> <span id="energyBalance" class="positive-balance">0</span> МВт</p>
                                    <p><strong>Останнє оновлення:</strong> <span id="lastUpdate">${new Date().toLocaleString()}</span></p>
                                </div>
                            </div>
                        </div>
                        
                        <div class="dashboard-card">
                            <h3>Виробництво та споживання енергії по зонам</h3>
                            <div class="chart-container">
                                <canvas id="energyTotalChart"></canvas>
                            </div>
                        </div>
                        
                        <div class="dashboard-card">
                            <h3>Кількість підприємств за зонами</h3>
                            <div class="chart-container">
                                <canvas id="enterprisesChart"></canvas>
                            </div>
                        </div>
                        
                        <div class="dashboard-card">
                            <h3>Розподіл енергетичного балансу за зонами</h3>
                            <div class="chart-container">
                                <canvas id="balanceChart"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div id="regionsTab" class="tab-pane">
                    <h2>Управління зонами</h2>
                    <div id="regionsList">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Назва зони</th>
                                    <th>Кількість підприємств</th>
                                    <th>Виробництво (МВт)</th>
                                    <th>Споживання (МВт)</th>
                                    <th>Баланс (МВт)</th>
                                </tr>
                            </thead>
                            <tbody id="regionsTableBody">
                                <!-- Дані будуть заповнені динамічно -->
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <div id="enterprisesTab" class="tab-pane">
                    <h2>Управління підприємствами</h2>
                    <div class="filter-container">
                        <h3>Додати нове підприємство</h3>
                        <div class="form-group">
                            <label for="newEnterpriseName">Назва:</label>
                            <input type="text" id="newEnterpriseName" required>
                        </div>
                        <div class="form-group">
                            <label for="newEnterpriseType">Тип:</label>
                            <select id="newEnterpriseType" required>
                                <option value="producer">Виробник</option>
                                <option value="consumer">Споживач</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="newEnterpriseRegion">Зона:</label>
                            <select id="newEnterpriseRegion" required>
                                <!-- Зони будуть додані динамічно -->
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="newEnterpriseConsumption">Споживання енергії (МВт):</label>
                            <input type="number" id="newEnterpriseConsumption" step="0.01" min="0">
                        </div>
                        <div class="form-group">
                            <label for="newEnterpriseProduction">Виробництво енергії (МВт):</label>
                            <input type="number" id="newEnterpriseProduction" step="0.01" min="0">
                        </div>
                        <button id="addEnterpriseBtn" class="btn primary-btn">Додати підприємство</button>
                    </div>
                    
                    <div class="filter-container">
                        <h3>Фільтр підприємств</h3>
                        <div class="filter-row">
                            <div class="filter-item">
                                <label for="filterEnterpriseRegion">Зона:</label>
                                <select id="filterEnterpriseRegion">
                                    <option value="">Всі зони</option>
                                    <!-- Зони будуть додані динамічно -->
                                </select>
                            </div>
                            <div class="filter-item">
                                <label for="filterEnterpriseType">Тип:</label>
                                <select id="filterEnterpriseType">
                                    <option value="">Всі типи</option>
                                    <option value="producer">Виробники</option>
                                    <option value="consumer">Споживачі</option>
                                </select>
                            </div>
                        </div>
                        <button id="applyEnterpriseFilterBtn" class="btn secondary-btn">Застосувати фільтр</button>
                    </div>
                    
                    <div id="enterprisesList">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Назва</th>
                                    <th>Тип</th>
                                    <th>Зона</th>
                                    <th>Споживання (МВт)</th>
                                    <th>Виробництво (МВт)</th>
                                    <th>Дії</th>
                                </tr>
                            </thead>
                            <tbody id="enterprisesTableBody">
                                <!-- Дані будуть заповнені динамічно -->
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <div id="usersTab" class="tab-pane">
                    <h2>Управління користувачами</h2>
                    <div id="usersList">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Логін</th>
                                    <th>Роль</th>
                                    <th>Зона</th>
                                    <th>Статус</th>
                                    <th>Дії</th>
                                </tr>
                            </thead>
                            <tbody id="usersTableBody">
                                <!-- Дані будуть заповнені динамічно -->
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <div id="dataTab" class="tab-pane">
                    <h2>Енергетичні дані</h2>
                    <div id="energyDataList">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Назва</th>
                                    <th>Тип</th>
                                    <th>Дата імпорту</th>
                                    <th>Дії</th>
                                </tr>
                            </thead>
                            <tbody id="energyDataTableBody">
                                <!-- Дані будуть заповнені динамічно -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    `;

    // Встановлення обробників для вкладок
    setupTabs();

    // Заповнення селектів зон
    populateZoneSelects();

    // Завантаження даних
    loadEnterprises();
    loadUsers();
    loadEnergyData();

    // Ініціалізація графіків
    initializeAdminCharts();

    // Додавання обробників подій
    document.getElementById('addEnterpriseBtn').addEventListener('click', addEnterprise);
    document.getElementById('applyEnterpriseFilterBtn').addEventListener('click', () => {
        loadEnterprises();
    });
}

// Завантаження панелі енергетика
function loadEnergySpecialistDashboard() {
    const mainContent = document.getElementById('mainContent');
    const zoneName = getZoneName(currentUser.region_id);

    mainContent.innerHTML = `
        <h1>Панель енергетика</h1>
        
        <div class="region-info">
            <h2>Ваша зона: <span id="specialistRegionName">${zoneName}</span></h2>
        </div>
        
        <div class="tab-container">
            <div class="tab-buttons">
                <button class="tab-button active" data-tab="dashboard">Дашборд</button>
                <button class="tab-button" data-tab="enterprises">Підприємства</button>
                <button class="tab-button" data-tab="energy-data">Енергетичні дані</button>
            </div>
            
            <div class="tab-content">
                <div id="dashboardTab" class="tab-pane active">
                    <div class="dashboard">
                        <div class="dashboard-card">
                            <h3>Статистика зони</h3>
                            <div id="regionStats">
                                <div class="stats-grid">
                                    <div class="stat-card">
                                        <div class="stat-value" id="zoneEnterpriseCount">0</div>
                                        <div class="stat-label">Підприємств</div>
                                    </div>
                                    
                                    <div class="stat-card">
                                        <div class="stat-value" id="zoneProducersCount">0</div>
                                        <div class="stat-label">Виробників</div>
                                    </div>
                                    
                                    <div class="stat-card">
                                        <div class="stat-value" id="zoneConsumersCount">0</div>
                                        <div class="stat-label">Споживачів</div>
                                    </div>
                                </div>
                                
                                <div class="stat-details">
                                    <p><strong>Виробництво енергії:</strong> <span id="zoneProduction">0</span> МВт</p>
                                    <p><strong>Споживання енергії:</strong> <span id="zoneConsumption">0</span> МВт</p>
                                    <p><strong>Баланс:</strong> <span id="zoneBalance" class="positive-balance">0</span> МВт</p>
                                    <p><strong>Останнє оновлення:</strong> <span id="zoneLastUpdate">${new Date().toLocaleString()}</span></p>
                                </div>
                            </div>
                        </div>
                        
                        <div class="dashboard-card">
                            <h3>Виробництво/споживання енергії</h3>
                            <div class="chart-container">
                                <canvas id="energyChart"></canvas>
                            </div>
                        </div>
                        
                        <div class="dashboard-card">
                            <h3>Типи підприємств</h3>
                            <div class="chart-container">
                                <canvas id="enterpriseTypesChart"></canvas>
                            </div>
                        </div>
                        
                        <div class="dashboard-card">
                            <h3>Динаміка енергоспоживання</h3>
                            <div class="chart-container">
                                <canvas id="energyTrendChart"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div id="enterprisesTab" class="tab-pane">
                    <h2>Управління підприємствами</h2>
                    <div class="filter-container">
                        <h3>Додати нове підприємство</h3>
                        <div class="form-group">
                            <label for="newEnterpriseName">Назва:</label>
                            <input type="text" id="newEnterpriseName" required>
                        </div>
                        <div class="form-group">
                            <label for="newEnterpriseType">Тип:</label>
                            <select id="newEnterpriseType" required>
                                <option value="producer">Виробник</option>
                                <option value="consumer">Споживач</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="newEnterpriseConsumption">Споживання енергії (МВт):</label>
                            <input type="number" id="newEnterpriseConsumption" step="0.01" min="0">
                        </div>
                        <div class="form-group">
                            <label for="newEnterpriseProduction">Виробництво енергії (МВт):</label>
                            <input type="number" id="newEnterpriseProduction" step="0.01" min="0">
                        </div>
                        <button id="addEnterpriseBtn" class="btn primary-btn">Додати підприємство</button>
                    </div>
                    
                    <div class="filter-container">
                        <h3>Фільтр підприємств</h3>
                        <div class="filter-row">
                            <div class="filter-item">
                                <label for="filterEnterpriseType">Тип:</label>
                                <select id="filterEnterpriseType">
                                    <option value="">Всі типи</option>
                                    <option value="producer">Виробники</option>
                                    <option value="consumer">Споживачі</option>
                                </select>
                            </div>
                        </div>
                        <button id="applyEnterpriseFilterBtn" class="btn secondary-btn">Застосувати фільтр</button>
                    </div>
                    
                    <div id="enterprisesList">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Назва</th>
                                    <th>Тип</th>
                                    <th>Споживання (МВт)</th>
                                    <th>Виробництво (МВт)</th>
                                    <th>Дії</th>
                                </tr>
                            </thead>
                            <tbody id="specialistEnterprisesTableBody">
                                <!-- Дані будуть заповнені динамічно -->
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <div id="energy-dataTab" class="tab-pane">
                    <h2>Енергетичні дані</h2>
                    <div id="specialistEnergyDataList">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Назва</th>
                                    <th>Тип</th>
                                    <th>Дата імпорту</th>
                                    <th>Дії</th>
                                </tr>
                            </thead>
                            <tbody id="specialistEnergyDataTableBody">
                                <!-- Дані будуть заповнені динамічно -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    `;

    // Встановлення обробників для вкладок
    setupTabs();

    // Завантаження даних для енергетика
    loadSpecialistEnterprises();
    loadEnergyData();

    // Ініціалізація графіків
    initializeSpecialistCharts();

    // Додавання обробників подій
    document.getElementById('addEnterpriseBtn').addEventListener('click', addSpecialistEnterprise);
    document.getElementById('applyEnterpriseFilterBtn').addEventListener('click', () => {
        loadSpecialistEnterprises();
    });
}

// Завантаження панелі звичайного користувача
function loadUserDashboard() {
    const mainContent = document.getElementById('mainContent');

    mainContent.innerHTML = `
        <h1>Система моніторингу енергетики</h1>
        
        <div class="filter-container">
            <h3>Оберіть зону</h3>
            <div class="form-group">
                <select id="userZoneSelect">
                    <option value="">Оберіть зону</option>
                    <!-- Зони будуть додані динамічно -->
                </select>
            </div>
        </div>
        
        <div id="zoneContent" style="display: none;">
            <div class="tab-container">
                <div class="tab-buttons">
                    <button class="tab-button active" data-tab="dashboard">Дашборд</button>
                    <button class="tab-button" data-tab="enterprises">Підприємства</button>
                    <button class="tab-button" data-tab="energy-data">Енергетичні дані</button>
                </div>
                
                <div class="tab-content">
                    <div id="dashboardTab" class="tab-pane active">
                        <div class="dashboard">
                            <div class="dashboard-card">
                                <h3>Статистика зони</h3>
                                <div id="userZoneStats">
                                    <div class="stats-grid">
                                        <div class="stat-card">
                                            <div class="stat-value" id="userZoneEnterpriseCount">0</div>
                                            <div class="stat-label">Підприємств</div>
                                        </div>
                                        
                                        <div class="stat-card">
                                            <div class="stat-value" id="userZoneProducersCount">0</div>
                                            <div class="stat-label">Виробників</div>
                                        </div>
                                        
                                        <div class="stat-card">
                                            <div class="stat-value" id="userZoneConsumersCount">0</div>
                                            <div class="stat-label">Споживачів</div>
                                        </div>
                                    </div>
                                    
                                    <div class="stat-details">
                                        <p><strong>Виробництво енергії:</strong> <span id="userZoneProduction">0</span> МВт</p>
                                        <p><strong>Споживання енергії:</strong> <span id="userZoneConsumption">0</span> МВт</p>
                                        <p><strong>Баланс:</strong> <span id="userZoneBalance" class="positive-balance">0</span> МВт</p>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="dashboard-card">
                                <h3>Виробництво/споживання енергії</h3>
                                <div class="chart-container">
                                    <canvas id="userEnergyChart"></canvas>
                                </div>
                            </div>

                            <div class="dashboard-card">
                                <h3>Типи підприємств</h3>
                                <div class="chart-container">
                                    <canvas id="userEnterpriseTypesChart"></canvas>
                                </div>
                            </div>
                            
                            <div class="dashboard-card">
                                <h3>Енергетичний баланс</h3>
                                <div class="chart-container">
                                    <canvas id="userBalanceChart"></canvas>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div id="enterprisesTab" class="tab-pane">
                        <h2>Підприємства зони</h2>
                        <div class="filter-container">
                            <h3>Фільтр підприємств</h3>
                            <div class="filter-row">
                                <div class="filter-item">
                                    <label for="filterEnterpriseType">Тип:</label>
                                    <select id="filterEnterpriseType">
                                        <option value="">Всі типи</option>
                                        <option value="producer">Виробники</option>
                                        <option value="consumer">Споживачі</option>
                                    </select>
                                </div>
                            </div>
                            <button id="applyEnterpriseFilterBtn" class="btn secondary-btn">Застосувати фільтр</button>
                        </div>
                        
                        <div id="userEnterprisesList">
                            <table>
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Назва</th>
                                        <th>Тип</th>
                                        <th>Споживання (МВт)</th>
                                        <th>Виробництво (МВт)</th>
                                    </tr>
                                </thead>
                                <tbody id="userEnterprisesTableBody">
                                    <!-- Дані будуть заповнені динамічно -->
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div id="energy-dataTab" class="tab-pane">
                        <h2>Енергетичні дані</h2>
                        <div id="userEnergyDataList">
                            <table>
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Назва</th>
                                        <th>Тип</th>
                                        <th>Дата імпорту</th>
                                        <th>Дії</th>
                                    </tr>
                                </thead>
                                <tbody id="userEnergyDataTableBody">
                                    <!-- Дані будуть заповнені динамічно -->
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    // Встановлення обробників для вкладок
    setupTabs();

    // Заповнення селекту зон
    populateZoneSelect('userZoneSelect');

    // Додаємо обробник зміни зони
    document.getElementById('userZoneSelect').addEventListener('change', function () {
        const zoneId = this.value;
        if (zoneId) {
            // Показуємо контент для вибраної зони
            document.getElementById('zoneContent').style.display = 'block';

            // Завантажуємо підприємства для вибраної зони
            loadUserZoneEnterprises(zoneId);

            // Завантажуємо дані Energy Map
            loadEnergyData();

            // Ініціалізуємо графіки
            initializeUserCharts(zoneId);
        } else {
            // Приховуємо контент, якщо зона не вибрана
            document.getElementById('zoneContent').style.display = 'none';
        }
    });

    // Додаємо обробник фільтрації підприємств
    const applyFilterBtn = document.getElementById('applyEnterpriseFilterBtn');
    if (applyFilterBtn) {
        applyFilterBtn.addEventListener('click', () => {
            const zoneId = document.getElementById('userZoneSelect').value;
            if (zoneId) {
                loadUserZoneEnterprises(zoneId);
            }
        });
    }

    // Завантажуємо дані Energy Map
    loadEnergyData();
}

// Функція для входу в систему
async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    const messageElement = document.getElementById('loginMessage');

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            // Зберігаємо токен та дані користувача
            token = data.token;
            currentUser = data.user;

            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(currentUser));

            // Закриваємо модальне вікно
            document.getElementById('loginModal').style.display = 'none';

            // Оновлюємо UI
            updateAuthUI();
            loadContent();

            // Відображаємо повідомлення про успішний вхід
            showMessage('Вхід успішний!', 'success');
        } else {
            // Відображаємо повідомлення про помилку
            messageElement.textContent = data.message || 'Помилка входу';
            messageElement.className = 'form-message error-message';
        }
    } catch (error) {
        console.error('Помилка входу:', error);
        messageElement.textContent = 'Помилка з\'єднання з сервером';
        messageElement.className = 'form-message error-message';
    }
}

// Функція для реєстрації
async function handleRegister(e) {
    e.preventDefault();

    const username = document.getElementById('registerUsername').value;
    const password = document.getElementById('registerPassword').value;
    const role = document.getElementById('registerRole').value;
    const regionSelect = document.getElementById('registerRegion');
    const region_id = role === 'energy_specialist' ? regionSelect.value : null;
    const messageElement = document.getElementById('registerMessage');

    if (role === 'energy_specialist' && !region_id) {
        messageElement.textContent = 'Для енергетика необхідно обрати зону';
        messageElement.className = 'form-message error-message';
        return;
    }

    try {
        const response = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password, role, region_id })
        });

        const data = await response.json();

        if (response.ok) {
            // Закриваємо модальне вікно
            document.getElementById('registerModal').style.display = 'none';

            // Відображаємо повідомлення про успішну реєстрацію
            showMessage(data.message, 'success');

            // Якщо звичайний користувач, пропонуємо увійти
            if (role === 'user') {
                document.getElementById('loginModal').style.display = 'block';
            }
        } else {
            // Відображаємо повідомлення про помилку
            messageElement.textContent = data.message || 'Помилка реєстрації';
            messageElement.className = 'form-message error-message';
        }
    } catch (error) {
        console.error('Помилка реєстрації:', error);
        messageElement.textContent = 'Помилка з\'єднання з сервером';
        messageElement.className = 'form-message error-message';
    }
}

// Функція для виходу з системи
function logout() {
    // Видаляємо дані авторизації
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    token = null;
    currentUser = null;

    // Очищаємо дані графіків
    clearAllCharts();

    // Оновлюємо UI
    updateAuthUI();
    loadContent();

    // Відображаємо повідомлення про успішний вихід
    showMessage('Вихід виконано успішно', 'info');
}

// Функція для очищення всіх графіків
function clearAllCharts() {
    const chartInstances = [
        'energyTotalChart', 'enterprisesChart', 'balanceChart',
        'energyChart', 'enterpriseTypesChart', 'energyTrendChart',
        'userEnergyChart', 'userEnterpriseTypesChart', 'userBalanceChart'
    ];

    chartInstances.forEach(chartId => {
        const chart = window[chartId];
        if (chart && typeof chart.destroy === 'function') {
            try {
                chart.destroy();
            } catch (error) {
                console.warn(`Помилка при знищенні графіка ${chartId}:`, error);
            }
            window[chartId] = null;
        }
    });
}

// Функція для заповнення селектів зон
function populateZoneSelects() {
    const selects = [
        'newEnterpriseRegion',
        'filterEnterpriseRegion'
    ];

    selects.forEach(selectId => {
        populateZoneSelect(selectId);
    });
}

// Функція для заповнення селекту зон
function populateZoneSelect(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return;

    select.innerHTML = '<option value="">Оберіть зону</option>';

    ZONES.forEach(zone => {
        const option = document.createElement('option');
        option.value = zone.id;
        option.textContent = zone.name;
        select.appendChild(option);
    });
}

// Функція для отримання назви зони за ID
function getZoneName(zoneId) {
    const zone = ZONES.find(z => z.id === Number(zoneId));
    return zone ? zone.name : 'Невідома зона';
}

// Функція для завантаження підприємств
async function loadEnterprises() {
    try {
        if (!token) return;

        const filterRegion = document.getElementById('filterEnterpriseRegion')?.value;
        const filterType = document.getElementById('filterEnterpriseType')?.value;

        let url = `${API_URL}/enterprises`;
        const params = new URLSearchParams();

        if (filterRegion) {
            params.append('region_id', filterRegion);
        }

        if (filterType) {
            params.append('type', filterType);
        }

        if (params.toString()) {
            url += `?${params.toString()}`;
        }

        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            enterprises = await response.json();

            // Заповнюємо таблицю підприємств
            const tableBody = document.getElementById('enterprisesTableBody');
            if (tableBody) {
                updateEnterpriseTable(tableBody, enterprises);
            }

            // Оновлюємо статистику
            updateSystemStats();

            // Оновлюємо графіки
            updateAdminCharts();
        } else {
            console.error('Помилка завантаження підприємств:', await response.json());
            showMessage('Помилка завантаження підприємств', 'error');
        }
    } catch (error) {
        console.error('Помилка завантаження підприємств:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для оновлення таблиці підприємств
function updateEnterpriseTable(tableBody, enterpriseList) {
    tableBody.innerHTML = '';

    if (!enterpriseList || enterpriseList.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="7" style="text-align: center;">Немає даних</td>`;
        tableBody.appendChild(row);
        return;
    }

    enterpriseList.forEach(enterprise => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${enterprise.id}</td>
            <td>${enterprise.name}</td>
            <td>${enterprise.type === 'producer' ? 'Виробник' : 'Споживач'}</td>
            <td>${getZoneName(enterprise.region_id)}</td>
            <td>${enterprise.consumption_data || '-'}</td>
            <td>${enterprise.production_data || '-'}</td>
            <td>
                <button class="btn secondary-btn edit-enterprise" data-id="${enterprise.id}">Редагувати</button>
                <button class="btn danger-btn delete-enterprise" data-id="${enterprise.id}">Видалити</button>
            </td>
        `;
        tableBody.appendChild(row);
    });

    // Додаємо обробники для кнопок редагування та видалення
    tableBody.querySelectorAll('.edit-enterprise').forEach(button => {
        button.addEventListener('click', () => {
            const id = button.getAttribute('data-id');
            editEnterprise(Number(id));
        });
    });

    tableBody.querySelectorAll('.delete-enterprise').forEach(button => {
        button.addEventListener('click', () => {
            const id = button.getAttribute('data-id');
            deleteEnterprise(Number(id));
        });
    });
}

// Функція для завантаження підприємств для енергетика
async function loadSpecialistEnterprises() {
    try {
        if (!token || currentUser.role !== 'energy_specialist') return;

        const filterType = document.getElementById('filterEnterpriseType')?.value;

        let url = `${API_URL}/enterprises?region_id=${currentUser.region_id}`;
        if (filterType) {
            url += `&type=${filterType}`;
        }

        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            const zoneEnterprises = await response.json();

            // Заповнюємо таблицю підприємств
            const tableBody = document.getElementById('specialistEnterprisesTableBody');
            if (tableBody) {
                updateSpecialistEnterpriseTable(tableBody, zoneEnterprises);
            }

            // Оновлюємо статистику зони
            updateZoneStats(zoneEnterprises);

            // Оновлюємо графіки
            updateSpecialistCharts(zoneEnterprises);
        } else {
            console.error('Помилка завантаження підприємств:', await response.json());
            showMessage('Помилка завантаження підприємств', 'error');
        }
    } catch (error) {
        console.error('Помилка завантаження підприємств:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для оновлення таблиці підприємств для енергетика
function updateSpecialistEnterpriseTable(tableBody, enterprises) {
    tableBody.innerHTML = '';

    if (!enterprises || enterprises.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="6" style="text-align: center;">Немає даних</td>`;
        tableBody.appendChild(row);
        return;
    }

    enterprises.forEach(enterprise => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${enterprise.id}</td>
            <td>${enterprise.name}</td>
            <td>${enterprise.type === 'producer' ? 'Виробник' : 'Споживач'}</td>
            <td>${enterprise.consumption_data || '-'}</td>
            <td>${enterprise.production_data || '-'}</td>
            <td>
                <button class="btn secondary-btn edit-enterprise" data-id="${enterprise.id}">Редагувати</button>
            </td>
        `;
        tableBody.appendChild(row);
    });

    // Додаємо обробники для кнопок редагування
    tableBody.querySelectorAll('.edit-enterprise').forEach(button => {
        button.addEventListener('click', () => {
            const id = button.getAttribute('data-id');
            editEnterprise(Number(id));
        });
    });
}

// Функція для завантаження підприємств для користувача
async function loadUserZoneEnterprises(zoneId) {
    try {
        if (!token || !zoneId) return;

        const filterType = document.getElementById('filterEnterpriseType')?.value;

        let url = `${API_URL}/enterprises?region_id=${zoneId}`;
        if (filterType) {
            url += `&type=${filterType}`;
        }

        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            const userZoneEnterprises = await response.json();

            // Заповнюємо таблицю підприємств
            const tableBody = document.getElementById('userEnterprisesTableBody');
            if (tableBody) {
                updateUserEnterpriseTable(tableBody, userZoneEnterprises);
            }

            // Оновлюємо статистику зони
            updateUserZoneStats(userZoneEnterprises);

            // Оновлюємо графіки
            updateUserCharts(userZoneEnterprises);
        } else {
            console.error('Помилка завантаження підприємств:', await response.json());
            showMessage('Помилка завантаження підприємств', 'error');
        }
    } catch (error) {
        console.error('Помилка завантаження підприємств:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для оновлення таблиці підприємств для користувача
function updateUserEnterpriseTable(tableBody, enterprises) {
    tableBody.innerHTML = '';

    if (!enterprises || enterprises.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="5" style="text-align: center;">Немає даних</td>`;
        tableBody.appendChild(row);
        return;
    }

    enterprises.forEach(enterprise => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${enterprise.id}</td>
            <td>${enterprise.name}</td>
            <td>${enterprise.type === 'producer' ? 'Виробник' : 'Споживач'}</td>
            <td>${enterprise.consumption_data || '-'}</td>
            <td>${enterprise.production_data || '-'}</td>
        `;
        tableBody.appendChild(row);
    });
}

// Функція для оновлення системної статистики
function updateSystemStats() {
    if (!enterprises || currentUser.role !== 'admin') return;

    // Розрахунки статистики
    const totalProduction = enterprises.reduce((sum, e) => sum + (parseFloat(e.production_data) || 0), 0);
    const totalConsumption = enterprises.reduce((sum, e) => sum + (parseFloat(e.consumption_data) || 0), 0);
    const balance = totalProduction - totalConsumption;

    // Оновлення відображення
    document.getElementById('enterprisesCount').textContent = enterprises.length;
    document.getElementById('totalProduction').textContent = totalProduction.toFixed(2);
    document.getElementById('totalConsumption').textContent = totalConsumption.toFixed(2);

    const balanceElement = document.getElementById('energyBalance');
    balanceElement.textContent = balance.toFixed(2);
    balanceElement.className = balance >= 0 ? 'positive-balance' : 'negative-balance';

    document.getElementById('lastUpdate').textContent = new Date().toLocaleString();
}

// Функція для оновлення статистики зони
function updateZoneStats(zoneEnterprises) {
    if (!zoneEnterprises || currentUser.role !== 'energy_specialist') return;

    // Розрахунки статистики
    const producers = zoneEnterprises.filter(e => e.type === 'producer');
    const consumers = zoneEnterprises.filter(e => e.type === 'consumer');
    const totalProduction = zoneEnterprises.reduce((sum, e) => sum + (parseFloat(e.production_data) || 0), 0);
    const totalConsumption = zoneEnterprises.reduce((sum, e) => sum + (parseFloat(e.consumption_data) || 0), 0);
    const balance = totalProduction - totalConsumption;

    // Оновлення відображення
    document.getElementById('zoneEnterpriseCount').textContent = zoneEnterprises.length;
    document.getElementById('zoneProducersCount').textContent = producers.length;
    document.getElementById('zoneConsumersCount').textContent = consumers.length;
    document.getElementById('zoneProduction').textContent = totalProduction.toFixed(2);
    document.getElementById('zoneConsumption').textContent = totalConsumption.toFixed(2);

    const balanceElement = document.getElementById('zoneBalance');
    balanceElement.textContent = balance.toFixed(2);
    balanceElement.className = balance >= 0 ? 'positive-balance' : 'negative-balance';

    document.getElementById('zoneLastUpdate').textContent = new Date().toLocaleString();
}

// Функція для оновлення статистики зони для користувача
function updateUserZoneStats(userZoneEnterprises) {
    if (!userZoneEnterprises || currentUser.role !== 'user') return;

    // Розрахунки статистики
    const producers = userZoneEnterprises.filter(e => e.type === 'producer');
    const consumers = userZoneEnterprises.filter(e => e.type === 'consumer');
    const totalProduction = userZoneEnterprises.reduce((sum, e) => sum + (parseFloat(e.production_data) || 0), 0);
    const totalConsumption = userZoneEnterprises.reduce((sum, e) => sum + (parseFloat(e.consumption_data) || 0), 0);
    const balance = totalProduction - totalConsumption;

    // Оновлення відображення
    document.getElementById('userZoneEnterpriseCount').textContent = userZoneEnterprises.length;
    document.getElementById('userZoneProducersCount').textContent = producers.length;
    document.getElementById('userZoneConsumersCount').textContent = consumers.length;
    document.getElementById('userZoneProduction').textContent = totalProduction.toFixed(2);
    document.getElementById('userZoneConsumption').textContent = totalConsumption.toFixed(2);

    const balanceElement = document.getElementById('userZoneBalance');
    balanceElement.textContent = balance.toFixed(2);
    balanceElement.className = balance >= 0 ? 'positive-balance' : 'negative-balance';
}

// Функція для завантаження користувачів
async function loadUsers() {
    try {
        if (!token || currentUser.role !== 'admin') return;

        const response = await fetch(`${API_URL}/users`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            const users = await response.json();

            // Заповнюємо таблицю користувачів
            const tableBody = document.getElementById('usersTableBody');
            if (tableBody) {
                tableBody.innerHTML = '';

                if (users.length === 0) {
                    const row = document.createElement('tr');
                    row.innerHTML = `<td colspan="6" style="text-align: center;">Немає даних</td>`;
                    tableBody.appendChild(row);
                } else {
                    users.forEach(user => {
                        const row = document.createElement('tr');
                        row.innerHTML = `
                            <td>${user.id}</td>
                            <td>${user.username}</td>
                            <td>${getUserRoleUkr(user.role)}</td>
                            <td>${user.region_id ? getZoneName(user.region_id) : '-'}</td>
                            <td>${user.is_approved ? 'Підтверджений' : 'Очікує підтвердження'}</td>
                            <td>
                                ${!user.is_approved ? `<button class="btn primary-btn approve-user" data-id="${user.id}">Підтвердити</button>` : ''}
                                ${user.id !== currentUser.id ? `<button class="btn danger-btn delete-user" data-id="${user.id}">Видалити</button>` : ''}
                            </td>
                        `;
                        tableBody.appendChild(row);
                    });

                    // Додаємо обробники для кнопок
                    tableBody.querySelectorAll('.approve-user').forEach(button => {
                        button.addEventListener('click', () => {
                            const id = button.getAttribute('data-id');
                            approveUser(Number(id));
                        });
                    });

                    tableBody.querySelectorAll('.delete-user').forEach(button => {
                        button.addEventListener('click', () => {
                            const id = button.getAttribute('data-id');
                            deleteUser(Number(id));
                        });
                    });
                }
            }

            // Оновлюємо лічильник користувачів
            const usersCount = document.getElementById('usersCount');
            if (usersCount) {
                usersCount.textContent = users.length;
            }
        } else {
            console.error('Помилка завантаження користувачів:', await response.json());
            showMessage('Помилка завантаження користувачів', 'error');
        }
    } catch (error) {
        console.error('Помилка завантаження користувачів:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для завантаження даних Energy Map
async function loadEnergyData() {
    try {
        if (!token) return;

        const response = await fetch(`${API_URL}/energy-data`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            energyData = await response.json();

            // Заповнюємо таблицю даних в залежності від ролі
            let tableBody;
            if (currentUser.role === 'admin') {
                tableBody = document.getElementById('energyDataTableBody');
                const datasetCount = document.getElementById('datasetCount');
                if (datasetCount) {
                    datasetCount.textContent = energyData.length;
                }
            } else if (currentUser.role === 'energy_specialist') {
                tableBody = document.getElementById('specialistEnergyDataTableBody');
            } else if (currentUser.role === 'user') {
                tableBody = document.getElementById('userEnergyDataTableBody');
            }

            if (tableBody) {
                tableBody.innerHTML = '';

                if (energyData.length === 0) {
                    const row = document.createElement('tr');
                    row.innerHTML = `<td colspan="5" style="text-align: center;">Немає даних</td>`;
                    tableBody.appendChild(row);
                } else {
                    energyData.forEach(data => {
                        const row = document.createElement('tr');

                        let actionsHtml = `<button class="btn primary-btn view-energy-data" data-id="${data.id}">Перегляд</button>`;
                        if (currentUser.role === 'admin') {
                            actionsHtml += ` <button class="btn danger-btn delete-energy-data" data-id="${data.id}">Видалити</button>`;
                        }

                        row.innerHTML = `
                            <td>${data.id}</td>
                            <td>${data.name}</td>
                            <td>${data.type}</td>
                            <td>${new Date(data.imported_at).toLocaleString()}</td>
                            <td>${actionsHtml}</td>
                        `;
                        tableBody.appendChild(row);
                    });

                    // Додаємо обробники для кнопок
                    tableBody.querySelectorAll('.view-energy-data').forEach(button => {
                        button.addEventListener('click', () => {
                            const id = button.getAttribute('data-id');
                            viewEnergyData(Number(id));
                        });
                    });

                    if (currentUser.role === 'admin') {
                        tableBody.querySelectorAll('.delete-energy-data').forEach(button => {
                            button.addEventListener('click', () => {
                                const id = button.getAttribute('data-id');
                                deleteEnergyData(Number(id));
                            });
                        });
                    }
                }
            }
        } else {
            console.error('Помилка завантаження енергетичних даних:', await response.json());
            showMessage('Помилка завантаження енергетичних даних', 'error');
        }
    } catch (error) {
        console.error('Помилка завантаження енергетичних даних:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для ініціалізації графіків адміністратора
function initializeAdminCharts() {
    try {
        if (currentUser.role !== 'admin') return;

        // Очищаємо існуючі графіки
        clearAllCharts();

        // Графік виробництва і споживання за зонами
        const totalChartCanvas = document.getElementById('energyTotalChart');
        if (totalChartCanvas) {
            const ctx = totalChartCanvas.getContext('2d');
            window.energyTotalChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ZONES.map(zone => zone.name),
                    datasets: [
                        {
                            label: 'Виробництво (МВт)',
                            data: new Array(ZONES.length).fill(0),
                            backgroundColor: CHART_COLORS.production,
                            borderColor: CHART_COLORS.productionBorder,
                            borderWidth: 1
                        },
                        {
                            label: 'Споживання (МВт)',
                            data: new Array(ZONES.length).fill(0),
                            backgroundColor: CHART_COLORS.consumption,
                            borderColor: CHART_COLORS.consumptionBorder,
                            borderWidth: 1
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'МВт'
                            }
                        }
                    }
                }
            });
        }

        // Графік кількості підприємств за зонами
        const enterprisesChartCanvas = document.getElementById('enterprisesChart');
        if (enterprisesChartCanvas) {
            const ctx = enterprisesChartCanvas.getContext('2d');
            window.enterprisesChart = new Chart(ctx, {
                type: 'pie',
                data: {
                    labels: ZONES.map(zone => zone.name),
                    datasets: [{
                        data: new Array(ZONES.length).fill(0),
                        backgroundColor: CHART_COLORS.pieColors,
                        borderColor: CHART_COLORS.pieBorders,
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'right'
                        }
                    }
                }
            });
        }

        // Графік енергетичного балансу зон
        const balanceChartCanvas = document.getElementById('balanceChart');
        if (balanceChartCanvas) {
            const ctx = balanceChartCanvas.getContext('2d');
            window.balanceChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: ZONES.map(zone => zone.name),
                    datasets: [{
                        label: 'Енергетичний баланс (МВт)',
                        data: new Array(ZONES.length).fill(0),
                        borderColor: 'rgba(75, 192, 192, 1)',
                        backgroundColor: 'rgba(75, 192, 192, 0.2)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'МВт'
                            }
                        }
                    }
                }
            });
        }

        // Оновлюємо графіки даними
        updateAdminCharts();
    } catch (error) {
        console.error('Помилка ініціалізації графіків адміністратора:', error);
    }
}

// Функція для ініціалізації графіків енергетика
function initializeSpecialistCharts() {
    try {
        if (currentUser.role !== 'energy_specialist') return;

        // Очищаємо існуючі графіки
        clearAllCharts();

        // Графік виробництва/споживання енергії
        const energyChartCanvas = document.getElementById('energyChart');
        if (energyChartCanvas) {
            const ctx = energyChartCanvas.getContext('2d');
            window.energyChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Виробництво', 'Споживання'],
                    datasets: [{
                        label: 'Енергія (МВт)',
                        data: [0, 0],
                        backgroundColor: [
                            CHART_COLORS.production,
                            CHART_COLORS.consumption
                        ],
                        borderColor: [
                            CHART_COLORS.productionBorder,
                            CHART_COLORS.consumptionBorder
                        ],
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'МВт'
                            }
                        }
                    }
                }
            });
        }

        // Графік типів підприємств
        const typesChartCanvas = document.getElementById('enterpriseTypesChart');
        if (typesChartCanvas) {
            const ctx = typesChartCanvas.getContext('2d');
            window.enterpriseTypesChart = new Chart(ctx, {
                type: 'pie',
                data: {
                    labels: ['Виробники', 'Споживачі'],
                    datasets: [{
                        data: [0, 0],
                        backgroundColor: [
                            CHART_COLORS.production,
                            CHART_COLORS.consumption
                        ],
                        borderColor: [
                            CHART_COLORS.productionBorder,
                            CHART_COLORS.consumptionBorder
                        ],
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'right'
                        }
                    }
                }
            });
        }

        // Графік динаміки енергоспоживання (симуляція)
        const energyTrendChartCanvas = document.getElementById('energyTrendChart');
        if (energyTrendChartCanvas) {
            const ctx = energyTrendChartCanvas.getContext('2d');
            const labels = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
                'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];

            // Генеруємо приклад даних для графіка
            const generateRandomData = (base, variance) => {
                return labels.map(() => base + Math.random() * variance);
            };

            window.energyTrendChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Виробництво (МВт)',
                            data: generateRandomData(100, 50),
                            borderColor: CHART_COLORS.productionBorder,
                            backgroundColor: CHART_COLORS.production,
                            tension: 0.4,
                            fill: false,
                            borderWidth: 2
                        },
                        {
                            label: 'Споживання (МВт)',
                            data: generateRandomData(80, 40),
                            borderColor: CHART_COLORS.consumptionBorder,
                            backgroundColor: CHART_COLORS.consumption,
                            tension: 0.4,
                            fill: false,
                            borderWidth: 2
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'МВт'
                            }
                        }
                    }
                }
            });
        }

        // Завантажуємо дані для графіків
        loadSpecialistEnterprises();
    } catch (error) {
        console.error('Помилка ініціалізації графіків енергетика:', error);
    }
}

// Функція для ініціалізації графіків користувача
function initializeUserCharts(zoneId) {
    try {
        if (currentUser.role !== 'user') return;

        // Очищаємо існуючі графіки
        clearAllCharts();

        // Графік виробництва/споживання енергії
        const energyChartCanvas = document.getElementById('userEnergyChart');
        if (energyChartCanvas) {
            const ctx = energyChartCanvas.getContext('2d');
            window.userEnergyChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Виробництво', 'Споживання'],
                    datasets: [{
                        label: 'Енергія (МВт)',
                        data: [0, 0],
                        backgroundColor: [
                            CHART_COLORS.production,
                            CHART_COLORS.consumption
                        ],
                        borderColor: [
                            CHART_COLORS.productionBorder,
                            CHART_COLORS.consumptionBorder
                        ],
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'МВт'
                            }
                        }
                    }
                }
            });
        }

        // Графік типів підприємств
        const typesChartCanvas = document.getElementById('userEnterpriseTypesChart');
        if (typesChartCanvas) {
            const ctx = typesChartCanvas.getContext('2d');
            window.userEnterpriseTypesChart = new Chart(ctx, {
                type: 'pie',
                data: {
                    labels: ['Виробники', 'Споживачі'],
                    datasets: [{
                        data: [0, 0],
                        backgroundColor: [
                            CHART_COLORS.production,
                            CHART_COLORS.consumption
                        ],
                        borderColor: [
                            CHART_COLORS.productionBorder,
                            CHART_COLORS.consumptionBorder
                        ],
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'right'
                        }
                    }
                }
            });
        }

        // Графік балансу (місячний тренд)
        const balanceChartCanvas = document.getElementById('userBalanceChart');
        if (balanceChartCanvas) {
            const ctx = balanceChartCanvas.getContext('2d');
            const months = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
                'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];

            // Генеруємо приклад даних балансу
            const balanceData = months.map(() => Math.random() * 100 - 30);

            window.userBalanceChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: months,
                    datasets: [{
                        label: 'Баланс енергії (МВт)',
                        data: balanceData,
                        borderColor: 'rgba(75, 192, 192, 1)',
                        backgroundColor: 'rgba(75, 192, 192, 0.2)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'МВт'
                            }
                        }
                    }
                }
            });
        }

        // Завантажуємо дані для графіків
        loadUserZoneEnterprises(zoneId);
    } catch (error) {
        console.error('Помилка ініціалізації графіків користувача:', error);
    }
}

// Функція для оновлення графіків адміністратора
function updateAdminCharts() {
    try {
        if (!enterprises || currentUser.role !== 'admin') return;

        // Підготовка даних за зонами
        const zoneProduction = Array(ZONES.length).fill(0);
        const zoneConsumption = Array(ZONES.length).fill(0);
        const zoneEnterpriseCount = Array(ZONES.length).fill(0);
        const zoneBalance = Array(ZONES.length).fill(0);

        // Розрахунок даних за зонами
        enterprises.forEach(enterprise => {
            const zoneIndex = ZONES.findIndex(z => z.id === Number(enterprise.region_id));
            if (zoneIndex >= 0) {
                if (enterprise.production_data) {
                    zoneProduction[zoneIndex] += parseFloat(enterprise.production_data);
                }
                if (enterprise.consumption_data) {
                    zoneConsumption[zoneIndex] += parseFloat(enterprise.consumption_data);
                }
                zoneEnterpriseCount[zoneIndex]++;
            }
        });

        // Розрахунок балансу для кожної зони
        for (let i = 0; i < ZONES.length; i++) {
            zoneBalance[i] = zoneProduction[i] - zoneConsumption[i];
        }

        // Оновлення графіка виробництва і споживання за зонами
        if (window.energyTotalChart) {
            window.energyTotalChart.data.datasets[0].data = zoneProduction;
            window.energyTotalChart.data.datasets[1].data = zoneConsumption;
            window.energyTotalChart.update();
        }

        // Оновлення графіка підприємств за зонами
        if (window.enterprisesChart) {
            window.enterprisesChart.data.datasets[0].data = zoneEnterpriseCount;
            window.enterprisesChart.update();
        }

        // Оновлення графіка балансу за зонами
        if (window.balanceChart) {
            window.balanceChart.data.datasets[0].data = zoneBalance;
            window.balanceChart.update();
        }

        // Оновлення таблиці зон
        const regionsTableBody = document.getElementById('regionsTableBody');
        if (regionsTableBody) {
            regionsTableBody.innerHTML = '';

            ZONES.forEach((zone, index) => {
                const production = zoneProduction[index];
                const consumption = zoneConsumption[index];
                const balance = zoneBalance[index];

                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${zone.id}</td>
                    <td>${zone.name}</td>
                    <td>${zoneEnterpriseCount[index]}</td>
                    <td>${production.toFixed(2)}</td>
                    <td>${consumption.toFixed(2)}</td>
                    <td class="${balance >= 0 ? 'positive-balance' : 'negative-balance'}">${balance.toFixed(2)}</td>
                `;
                regionsTableBody.appendChild(row);
            });
        }
    } catch (error) {
        console.error('Помилка оновлення графіків адміністратора:', error);
    }
}

// Функція для оновлення графіків енергетика
function updateSpecialistCharts(zoneEnterprises) {
    try {
        if (!zoneEnterprises || currentUser.role !== 'energy_specialist') return;

        // Розрахунок даних
        const producers = zoneEnterprises.filter(e => e.type === 'producer');
        const consumers = zoneEnterprises.filter(e => e.type === 'consumer');
        const totalProduction = zoneEnterprises.reduce((sum, e) => sum + (parseFloat(e.production_data) || 0), 0);
        const totalConsumption = zoneEnterprises.reduce((sum, e) => sum + (parseFloat(e.consumption_data) || 0), 0);

        // Оновлення графіка виробництва/споживання
        if (window.energyChart && window.energyChart.data) {
            window.energyChart.data.datasets[0].data = [totalProduction, totalConsumption];
            window.energyChart.update();
        }

        // Оновлення графіка типів підприємств
        if (window.enterpriseTypesChart && window.enterpriseTypesChart.data) {
            window.enterpriseTypesChart.data.datasets[0].data = [producers.length, consumers.length];
            window.enterpriseTypesChart.update();
        }
    } catch (error) {
        console.error('Помилка оновлення графіків енергетика:', error);
    }
}

// Функція для оновлення графіків користувача
function updateUserCharts(userZoneEnterprises) {
    try {
        if (!userZoneEnterprises || currentUser.role !== 'user') return;

        // Розрахунок даних
        const producers = userZoneEnterprises.filter(e => e.type === 'producer');
        const consumers = userZoneEnterprises.filter(e => e.type === 'consumer');
        const totalProduction = userZoneEnterprises.reduce((sum, e) => sum + (parseFloat(e.production_data) || 0), 0);
        const totalConsumption = userZoneEnterprises.reduce((sum, e) => sum + (parseFloat(e.consumption_data) || 0), 0);

        // Оновлення графіка виробництва/споживання
        if (window.userEnergyChart && window.userEnergyChart.data) {
            window.userEnergyChart.data.datasets[0].data = [totalProduction, totalConsumption];
            window.userEnergyChart.update();
        }

        // Оновлення графіка типів підприємств
        if (window.userEnterpriseTypesChart && window.userEnterpriseTypesChart.data) {
            window.userEnterpriseTypesChart.data.datasets[0].data = [producers.length, consumers.length];
            window.userEnterpriseTypesChart.update();
        }

        // Графік балансу не оновлюємо, він є ілюстративним (симуляція тренду за минулі місяці)
    } catch (error) {
        console.error('Помилка оновлення графіків користувача:', error);
    }
}

// Функція для додавання підприємства (для адміна)
async function addEnterprise() {
    try {
        if (!token || currentUser.role !== 'admin') return;

        const name = document.getElementById('newEnterpriseName').value.trim();
        const type = document.getElementById('newEnterpriseType').value;
        const region_id = document.getElementById('newEnterpriseRegion').value;
        const consumption_data = document.getElementById('newEnterpriseConsumption').value || null;
        const production_data = document.getElementById('newEnterpriseProduction').value || null;

        if (!name) {
            showMessage('Введіть назву підприємства', 'error');
            return;
        }

        if (!region_id) {
            showMessage('Оберіть зону для підприємства', 'error');
            return;
        }

        const response = await fetch(`${API_URL}/enterprises`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                name,
                type,
                region_id,
                consumption_data,
                production_data
            })
        });

        if (response.ok) {
            // Очищаємо форму
            document.getElementById('newEnterpriseName').value = '';
            document.getElementById('newEnterpriseConsumption').value = '';
            document.getElementById('newEnterpriseProduction').value = '';

            // Оновлюємо список підприємств
            await loadEnterprises();
            showMessage('Підприємство успішно додано', 'success');
        } else {
            const error = await response.json();
            showMessage(error.message || 'Помилка додавання підприємства', 'error');
        }
    } catch (error) {
        console.error('Помилка додавання підприємства:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для додавання підприємства (для енергетика)
async function addSpecialistEnterprise() {
    try {
        if (!token || currentUser.role !== 'energy_specialist') return;

        const name = document.getElementById('newEnterpriseName').value.trim();
        const type = document.getElementById('newEnterpriseType').value;
        const consumption_data = document.getElementById('newEnterpriseConsumption').value || null;
        const production_data = document.getElementById('newEnterpriseProduction').value || null;

        if (!name) {
            showMessage('Введіть назву підприємства', 'error');
            return;
        }

        const response = await fetch(`${API_URL}/enterprises`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                name,
                type,
                region_id: currentUser.region_id,
                consumption_data,
                production_data
            })
        });

        if (response.ok) {
            // Очищаємо форму
            document.getElementById('newEnterpriseName').value = '';
            document.getElementById('newEnterpriseConsumption').value = '';
            document.getElementById('newEnterpriseProduction').value = '';

            // Оновлюємо список підприємств
            await loadSpecialistEnterprises();

            showMessage('Підприємство успішно додано', 'success');
        } else {
            const error = await response.json();
            showMessage(error.message || 'Помилка додавання підприємства', 'error');
        }
    } catch (error) {
        console.error('Помилка додавання підприємства:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для редагування підприємства
async function editEnterprise(id) {
    try {
        if (!token) return;

        // Знаходимо підприємство за ID
        const enterprise = enterprises.find(e => e.id === id);
        if (!enterprise) {
            showMessage('Підприємство не знайдено', 'error');
            return;
        }

        // Створюємо модальне вікно для редагування
        const modalHtml = `
            <div id="editEnterpriseModal" class="modal">
                <div class="modal-content">
                    <span class="close-button">&times;</span>
                    <h2>Редагування підприємства</h2>
                    
                    <form id="editEnterpriseForm">
                        <div class="form-group">
                            <label for="editEnterpriseName">Назва:</label>
                            <input type="text" id="editEnterpriseName" value="${enterprise.name}" required>
                        </div>
                        
                        <div class="form-group">
                            <label for="editEnterpriseType">Тип:</label>
                            <select id="editEnterpriseType" required>
                                <option value="producer" ${enterprise.type === 'producer' ? 'selected' : ''}>Виробник</option>
                                <option value="consumer" ${enterprise.type === 'consumer' ? 'selected' : ''}>Споживач</option>
                            </select>
                        </div>
                        
                        ${currentUser.role === 'admin' ? `
                            <div class="form-group">
                                <label for="editEnterpriseRegion">Зона:</label>
                                <select id="editEnterpriseRegion" required>
                                    ${ZONES.map(zone => `
                                        <option value="${zone.id}" ${Number(zone.id) === Number(enterprise.region_id) ? 'selected' : ''}>
                                            ${zone.name}
                                        </option>
                                    `).join('')}
                                </select>
                            </div>
                        ` : ''}
                        
                        <div class="form-group">
                            <label for="editEnterpriseConsumption">Споживання енергії (МВт):</label>
                            <input type="number" id="editEnterpriseConsumption" step="0.01" min="0" value="${enterprise.consumption_data || ''}">
                        </div>
                        
                        <div class="form-group">
                            <label for="editEnterpriseProduction">Виробництво енергії (МВт):</label>
                            <input type="number" id="editEnterpriseProduction" step="0.01" min="0" value="${enterprise.production_data || ''}">
                        </div>
                        
                        <div class="form-group">
                            <button type="submit" class="btn primary-btn">Зберегти зміни</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        // Додаємо модальне вікно на сторінку
        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHtml;
        document.body.appendChild(modalContainer.firstChild);

        // Показуємо модальне вікно
        const modal = document.getElementById('editEnterpriseModal');
        modal.style.display = 'block';

        // Додаємо обробник для закриття вікна
        const closeButton = modal.querySelector('.close-button');
        closeButton.addEventListener('click', () => {
            document.body.removeChild(modal);
        });

        // Закриття при кліку поза вікном
        window.addEventListener('click', function (event) {
            if (event.target === modal) {
                document.body.removeChild(modal);
            }
        });

        // Додаємо обробник для форми
        const form = document.getElementById('editEnterpriseForm');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const name = document.getElementById('editEnterpriseName').value;
            const type = document.getElementById('editEnterpriseType').value;
            const consumption_data = document.getElementById('editEnterpriseConsumption').value || null;
            const production_data = document.getElementById('editEnterpriseProduction').value || null;

            // Для адміна отримуємо вибрану зону
            let region_id = enterprise.region_id;
            if (currentUser.role === 'admin') {
                region_id = document.getElementById('editEnterpriseRegion').value;
            }

            try {
                const response = await fetch(`${API_URL}/enterprises/${id}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        name,
                        type,
                        region_id,
                        consumption_data,
                        production_data
                    })
                });

                if (response.ok) {
                    // Закриваємо модальне вікно
                    document.body.removeChild(modal);

                    // Оновлюємо список підприємств
                    if (currentUser.role === 'admin') {
                        await loadEnterprises();
                    } else if (currentUser.role === 'energy_specialist') {
                        await loadSpecialistEnterprises();
                    }

                    showMessage('Підприємство успішно оновлено', 'success');
                } else {
                    const error = await response.json();
                    showMessage(error.message || 'Помилка оновлення підприємства', 'error');
                }
            } catch (error) {
                console.error('Помилка оновлення підприємства:', error);
                showMessage('Помилка з\'єднання з сервером', 'error');
            }
        });
    } catch (error) {
        console.error('Помилка підготовки форми редагування:', error);
        showMessage('Помилка відображення форми редагування', 'error');
    }
}

// Функція для видалення підприємства
async function deleteEnterprise(id) {
    try {
        if (!token || currentUser.role !== 'admin') return;

        if (!confirm('Ви впевнені, що хочете видалити це підприємство?')) {
            return;
        }

        const response = await fetch(`${API_URL}/enterprises/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.ok) {
            // Оновлюємо список підприємств
            await loadEnterprises();

            showMessage('Підприємство успішно видалено', 'success');
        } else {
            const error = await response.json();
            showMessage(error.message || 'Помилка видалення підприємства', 'error');
        }
    } catch (error) {
        console.error('Помилка видалення підприємства:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для підтвердження користувача
async function approveUser(id) {
    try {
        if (!token || currentUser.role !== 'admin') return;

        const response = await fetch(`${API_URL}/users/${id}/approve`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.ok) {
            // Оновлюємо список користувачів
            await loadUsers();
            showMessage('Користувача успішно підтверджено', 'success');
        } else {
            const error = await response.json();
            showMessage(error.message || 'Помилка підтвердження користувача', 'error');
        }
    } catch (error) {
        console.error('Помилка підтвердження користувача:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для видалення користувача
async function deleteUser(id) {
    try {
        if (!token || currentUser.role !== 'admin') return;

        if (!confirm('Ви впевнені, що хочете видалити цього користувача?')) {
            return;
        }

        const response = await fetch(`${API_URL}/users/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.ok) {
            // Оновлюємо список користувачів
            await loadUsers();
            showMessage('Користувача успішно видалено', 'success');
        } else {
            const error = await response.json();
            showMessage(error.message || 'Помилка видалення користувача', 'error');
        }
    } catch (error) {
        console.error('Помилка видалення користувача:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для перегляду енергетичних даних
function viewEnergyData(id) {
    try {
        // Знаходимо дані за ID
        const data = energyData.find(d => d.id === id);
        if (!data) {
            showMessage('Дані не знайдено', 'error');
            return;
        }

        // Перевіряємо чи є вже модальне вікно
        let modal = document.getElementById('viewEnergyDataModal');
        if (modal) {
            document.body.removeChild(modal);
        }

        // Безпечний парсинг JSON даних
        let parsedData = {};
        try {
            if (typeof data.data === 'string') {
                parsedData = JSON.parse(data.data);
            } else if (typeof data.data === 'object') {
                parsedData = data.data;
            }
        } catch (jsonError) {
            console.warn('Помилка парсингу JSON:', jsonError);
            parsedData = { error: "Неможливо відобразити дані у форматі JSON" };
        }

        // Створюємо модальне вікно для перегляду даних
        const modalHtml = `
            <div id="viewEnergyDataModal" class="modal">
                <div class="modal-content" style="width: 90%; max-width: 900px;">
                    <span class="close-button">&times;</span>
                    <h2>${data.name}</h2>
                    
                    <div class="data-details">
                        <p><strong>Тип:</strong> ${data.type}</p>
                        <p><strong>Дата імпорту:</strong> ${new Date(data.imported_at).toLocaleString()}</p>
                        ${data.description ? `<p><strong>Опис:</strong> ${data.description}</p>` : ''}
                        ${data.formats ? `<p><strong>Формати:</strong> ${data.formats}</p>` : ''}
                    </div>
                    
                    <div class="data-content">
                        <h3>Дані:</h3>
                        <pre class="data-preview">${JSON.stringify(parsedData, null, 2)}</pre>
                    </div>
                </div>
            </div>
        `;

        // Додаємо модальне вікно на сторінку
        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHtml;
        document.body.appendChild(modalContainer.firstChild);

        // Показуємо модальне вікно
        modal = document.getElementById('viewEnergyDataModal');
        modal.style.display = 'block';

        // Додаємо обробник для закриття вікна
        const closeButton = modal.querySelector('.close-button');
        closeButton.addEventListener('click', () => {
            modal.style.display = 'none';
            setTimeout(() => {
                if (document.body.contains(modal)) {
                    document.body.removeChild(modal);
                }
            }, 300);
        });

        // Закриття при кліку поза вікном
        window.addEventListener('click', function (event) {
            if (event.target === modal) {
                modal.style.display = 'none';
                setTimeout(() => {
                    if (document.body.contains(modal)) {
                        document.body.removeChild(modal);
                    }
                }, 300);
            }
        });
    } catch (error) {
        console.error('Помилка відображення енергетичних даних:', error);
        showMessage('Помилка відображення даних', 'error');
    }
}

// Функція для видалення енергетичних даних
async function deleteEnergyData(id) {
    try {
        if (!token || currentUser.role !== 'admin') return;

        if (!confirm('Ви впевнені, що хочете видалити ці дані?')) {
            return;
        }

        const response = await fetch(`${API_URL}/energy-data/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.ok) {
            // Оновлюємо список даних
            await loadEnergyData();
            showMessage('Дані успішно видалено', 'success');
        } else {
            const error = await response.json();
            showMessage(error.message || 'Помилка видалення даних', 'error');
        }
    } catch (error) {
        console.error('Помилка видалення енергетичних даних:', error);
        showMessage('Помилка з\'єднання з сервером', 'error');
    }
}

// Функція для налаштування вкладок
function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');

    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tabName = button.getAttribute('data-tab');

            // Видаляємо клас active з усіх кнопок і вкладок
            document.querySelectorAll('.tab-button').forEach(btn => {
                btn.classList.remove('active');
            });

            document.querySelectorAll('.tab-pane').forEach(pane => {
                pane.classList.remove('active');
            });

            // Додаємо клас active до обраної кнопки і вкладки
            button.classList.add('active');
            document.getElementById(`${tabName}Tab`).classList.add('active');
        });
    });
}

// Функція для відображення повідомлень
function showMessage(message, type = 'info') {
    // Видаляємо попередні повідомлення з тим самим типом
    document.querySelectorAll(`.message.${type}-message`).forEach(msg => {
        document.body.removeChild(msg);
    });

    // Створюємо елемент повідомлення
    const messageElement = document.createElement('div');
    messageElement.className = `message ${type}-message`;
    messageElement.textContent = message;

    // Додаємо елемент на сторінку
    document.body.appendChild(messageElement);

    // Позиціонуємо елемент
    messageElement.style.position = 'fixed';
    messageElement.style.top = '20px';
    messageElement.style.right = '20px';
    messageElement.style.zIndex = '9999';
    messageElement.style.padding = '10px 20px';
    messageElement.style.borderRadius = '4px';
    messageElement.style.boxShadow = '0 2px 4px rgba(0,0,0,0.2)';

    // Автоматично приховуємо повідомлення через 3 секунди
    setTimeout(() => {
        messageElement.style.opacity = '0';
        messageElement.style.transition = 'opacity 0.5s';

        // Видаляємо елемент після зникнення
        setTimeout(() => {
            if (document.body.contains(messageElement)) {
                document.body.removeChild(messageElement);
            }
        }, 500);
    }, 3000);
}

// Функція для отримання української назви ролі
function getUserRoleUkr(role) {
    switch (role) {
        case 'admin':
            return 'Адміністратор';
        case 'energy_specialist':
            return 'Енергетик';
        case 'user':
            return 'Користувач';
        default:
            return role;
    }
}

// При завантаженні сторінки ініціалізуємо дані
window.addEventListener('load', () => {
    // Невелика затримка для ініціалізації даних
    setTimeout(() => {
        // Перевіряємо чи авторизований користувач
        if (token && currentUser) {
            // Завантажуємо дані відповідно до ролі користувача
            if (currentUser.role === 'admin') {
                loadEnterprises();
                loadUsers();
                loadEnergyData();
            } else if (currentUser.role === 'energy_specialist') {
                loadSpecialistEnterprises();
                loadEnergyData();
            } else if (currentUser.role === 'user') {
                loadEnergyData();

                // Для користувача дані завантажуються при виборі зони
                const userZoneSelect = document.getElementById('userZoneSelect');
                if (userZoneSelect && userZoneSelect.value) {
                    loadUserZoneEnterprises(userZoneSelect.value);
                }
            }
        }
    }, 500);
});

// Глобальний доступ до функцій
window.editEnterprise = editEnterprise;
window.deleteEnterprise = deleteEnterprise;
window.approveUser = approveUser;
window.deleteUser = deleteUser;
window.viewEnergyData = viewEnergyData;
window.deleteEnergyData = deleteEnergyData;