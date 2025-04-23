require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// База даних
let connection;

// Ініціалізація бази даних
async function initializeDatabase() {
    try {
        console.log('Початок ініціалізації бази даних...');

        // Створення з'єднання
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD
        });

        // Створення БД, якщо не існує
        await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME}`);
        await connection.query(`USE ${process.env.DB_NAME}`);

        // Створення таблиць
        await connection.query(`
      CREATE TABLE IF NOT EXISTS regions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL
      );
    `);

        await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password VARCHAR(100) NOT NULL,
        role ENUM('user', 'energy_specialist', 'admin') DEFAULT 'user',
        region_id INT NULL,
        is_approved BOOLEAN DEFAULT FALSE,
        FOREIGN KEY (region_id) REFERENCES regions(id) ON DELETE SET NULL
      );
    `);

        await connection.query(`
      CREATE TABLE IF NOT EXISTS enterprises (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        type ENUM('producer', 'consumer') NOT NULL,
        region_id INT NOT NULL,
        consumption_data FLOAT NULL,
        production_data FLOAT NULL,
        last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (region_id) REFERENCES regions(id) ON DELETE CASCADE
      );
    `);

        await connection.query(`
      CREATE TABLE IF NOT EXISTS energy_resources (
        id INT PRIMARY KEY,
        name VARCHAR(100) NOT NULL
      );
    `);

        await connection.query(`
      CREATE TABLE IF NOT EXISTS energy_data (
        id INT AUTO_INCREMENT PRIMARY KEY,
        resource_id VARCHAR(36) NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        type VARCHAR(255) NOT NULL,
        is_free BOOLEAN DEFAULT FALSE,
        formats VARCHAR(255),
        data JSON,
        imported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY (resource_id)
      );
    `);

        // Створення адміна, якщо немає користувачів
        const [users] = await connection.query('SELECT COUNT(*) as count FROM users');
        if (users[0].count === 0) {
            const hashedPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10);
            await connection.query(`
        INSERT INTO users (username, password, role, is_approved)
        VALUES ('admin', ?, 'admin', TRUE)
      `, [hashedPassword]);
            console.log('Створено адміністратора з паролем із .env або admin123');
        }

        // Додавання базових регіонів, якщо таблиця порожня
        const [regions] = await connection.query('SELECT COUNT(*) as count FROM regions');
        if (regions[0].count === 0) {
            const defaultRegions = [
                'Київська область',
                'Львівська область',
                'Харківська область',
                'Одеська область',
                'Дніпропетровська область'
            ];

            for (const region of defaultRegions) {
                await connection.query('INSERT INTO regions (name) VALUES (?)', [region]);
            }
            console.log(`Додано ${defaultRegions.length} базових регіонів`);
        }

        console.log('База даних успішно ініціалізована');
    } catch (error) {
        console.error('Помилка ініціалізації бази даних:', error);
        process.exit(1);
    }
}

// Завантаження даних з Energy Map API
async function loadEnergyMapData() {
    try {
        console.log('Початок завантаження даних з Energy Map API...');

        // Отримуємо список енергоресурсів
        const energyResources = await fetchFromEnergyMap('/api/v1/dictionaries/energy-resources/');
        console.log(`Отримано ${energyResources.length} типів енергоресурсів`);

        // Зберігаємо енергоресурси в БД
        for (const resource of energyResources) {
            await connection.query(
                'INSERT INTO energy_resources (id, name) VALUES (?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name)',
                [resource.id, resource.name]
            );
        }

        // Завантажуємо дані ресурсів
        const resourcesData = await fetchFromEnergyMap('/api/v1/resources/', { limit: 20 });

        if (resourcesData.results && resourcesData.results.length > 0) {
            console.log(`Знайдено ${resourcesData.results.length} ресурсів`);

            for (const resource of resourcesData.results) {
                try {
                    // Отримуємо детальну інформацію про ресурс
                    const resourceDetail = await fetchFromEnergyMap(`/api/v1/resources/${resource.id}/`);

                    // Формуємо список форматів як рядок
                    const formatsString = resourceDetail.formats ? resourceDetail.formats.join(', ') : '';

                    // Зберігаємо ресурс в БД
                    await connection.query(
                        `INSERT INTO energy_data 
            (resource_id, name, description, type, is_free, formats, data) 
            VALUES (?, ?, ?, ?, ?, ?, ?) 
            ON DUPLICATE KEY UPDATE 
            name = VALUES(name), 
            description = VALUES(description), 
            type = VALUES(type),
            is_free = VALUES(is_free),
            formats = VALUES(formats),
            data = VALUES(data),
            imported_at = CURRENT_TIMESTAMP`,
                        [
                            resourceDetail.id,
                            resourceDetail.name,
                            resourceDetail.description,
                            resourceDetail.energy_resources.map(r => r.name).join(', '),
                            resourceDetail.is_free ? 1 : 0,
                            formatsString,
                            JSON.stringify(resourceDetail)
                        ]
                    );
                    console.log(`Збережено ресурс: ${resourceDetail.name}`);
                } catch (error) {
                    console.error(`Помилка збереження ресурсу ${resource.id}:`, error.message);
                }
            }
        } else {
            console.log('Не знайдено доступних ресурсів');
        }

        console.log('Завантаження даних з Energy Map завершено');
    } catch (error) {
        console.error('Помилка завантаження даних з Energy Map:', error.message);
    }
}

// Функція для запитів до Energy Map API
async function fetchFromEnergyMap(endpoint, params = {}) {
    try {
        const url = new URL(`${process.env.ENERGY_MAP_API_URL}${endpoint}`);

        // Додаємо параметри до URL
        Object.keys(params).forEach(key => {
            if (params[key] !== undefined) {
                url.searchParams.append(key, params[key]);
            }
        });

        const response = await axios.get(url.toString(), {
            headers: {
                'Authorization': `Token ${process.env.ENERGY_MAP_API_TOKEN}`
            }
        });

        return response.data;
    } catch (error) {
        console.error(`Помилка запиту до Energy Map API (${endpoint}):`, error.message);
        throw error;
    }
}

// Middleware для аутентифікації
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Необхідна авторизація' });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ message: 'Недійсний токен' });
        }
        req.user = user;
        next();
    });
}

// Перевірка ролей
function checkRole(roles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Необхідна авторизація' });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Немає доступу' });
        }

        next();
    };
}

// API маршрути

// Авторизація
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        const [rows] = await connection.query('SELECT * FROM users WHERE username = ?', [username]);

        if (rows.length === 0) {
            return res.status(401).json({ message: 'Неправильний логін або пароль' });
        }

        const user = rows[0];

        if (!user.is_approved && user.role !== 'admin') {
            return res.status(403).json({ message: 'Ваш обліковий запис ще не підтверджено адміністратором' });
        }

        const validPassword = await bcrypt.compare(password, user.password);

        if (!validPassword) {
            return res.status(401).json({ message: 'Неправильний логін або пароль' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role, region_id: user.region_id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                role: user.role,
                region_id: user.region_id
            }
        });
    } catch (error) {
        console.error('Помилка входу в систему:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.post('/api/register', async (req, res) => {
    try {
        const { username, password, role, region_id } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: 'Логін та пароль є обов\'язковими' });
        }

        if (role && !['user', 'energy_specialist'].includes(role)) {
            return res.status(400).json({ message: 'Недопустима роль' });
        }

        const [existingUsers] = await connection.query('SELECT id FROM users WHERE username = ?', [username]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ message: 'Користувач з таким іменем вже існує' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        if (region_id) {
            const [regions] = await connection.query('SELECT id FROM regions WHERE id = ?', [region_id]);
            if (regions.length === 0) {
                return res.status(400).json({ message: 'Вказаний регіон не існує' });
            }
        }

        const isApproved = role === 'user';

        await connection.query(
            'INSERT INTO users (username, password, role, region_id, is_approved) VALUES (?, ?, ?, ?, ?)',
            [username, hashedPassword, role || 'user', region_id || null, isApproved]
        );

        res.status(201).json({
            message: role === 'energy_specialist'
                ? 'Реєстрація успішна. Очікуйте підтвердження від адміністратора.'
                : 'Реєстрація успішна.'
        });
    } catch (error) {
        console.error('Помилка реєстрації:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

// Регіони
app.get('/api/regions', async (req, res) => {
    try {
        const [regions] = await connection.query('SELECT * FROM regions');
        res.json(regions);
    } catch (error) {
        console.error('Помилка отримання регіонів:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.post('/api/regions', authenticateToken, checkRole(['admin']), async (req, res) => {
    try {
        const { name } = req.body;

        if (!name) {
            return res.status(400).json({ message: 'Назва регіону є обов\'язковою' });
        }

        const [result] = await connection.query('INSERT INTO regions (name) VALUES (?)', [name]);

        res.status(201).json({
            id: result.insertId,
            name
        });
    } catch (error) {
        console.error('Помилка створення регіону:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.delete('/api/regions/:id', authenticateToken, checkRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;

        // Перевіряємо існування регіону
        const [regions] = await connection.query('SELECT id FROM regions WHERE id = ?', [id]);
        if (regions.length === 0) {
            return res.status(404).json({ message: 'Регіон не знайдено' });
        }

        // Видаляємо регіон (підприємства будуть видалені автоматично завдяки ON DELETE CASCADE)
        await connection.query('DELETE FROM regions WHERE id = ?', [id]);

        res.json({ message: 'Регіон успішно видалено' });
    } catch (error) {
        console.error('Помилка видалення регіону:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

// Підприємства
app.get('/api/enterprises', authenticateToken, async (req, res) => {
    try {
        const { region_id, type } = req.query;

        let query = 'SELECT * FROM enterprises';
        let conditions = [];
        let params = [];

        // Для енергетика обмежуємо за його регіоном
        if (req.user.role === 'energy_specialist') {
            conditions.push('region_id = ?');
            params.push(req.user.region_id);
        }
        // Для звичайного користувача фільтруємо за вказаним регіоном
        else if (req.user.role === 'user' && region_id) {
            conditions.push('region_id = ?');
            params.push(region_id);
        }
        // Фільтр за типом
        if (type) {
            conditions.push('type = ?');
            params.push(type);
        }

        if (conditions.length > 0) {
            query += ' WHERE ' + conditions.join(' AND ');
        }

        const [enterprises] = await connection.query(query, params);
        res.json(enterprises);
    } catch (error) {
        console.error('Помилка отримання підприємств:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.post('/api/enterprises', authenticateToken, checkRole(['energy_specialist', 'admin']), async (req, res) => {
    try {
        const { name, type, region_id, consumption_data, production_data } = req.body;

        if (!name || !type) {
            return res.status(400).json({ message: 'Назва та тип підприємства є обов\'язковими' });
        }

        if (!['producer', 'consumer'].includes(type)) {
            return res.status(400).json({ message: 'Тип підприємства має бути producer або consumer' });
        }

        // Визначення регіону
        let selectedRegionId = region_id;

        // Для енергетика використовуємо його регіон
        if (req.user.role === 'energy_specialist') {
            selectedRegionId = req.user.region_id;
        }

        if (!selectedRegionId) {
            return res.status(400).json({ message: 'Регіон є обов\'язковим' });
        }

        // Перевірка існування регіону
        const [regions] = await connection.query('SELECT id FROM regions WHERE id = ?', [selectedRegionId]);
        if (regions.length === 0) {
            return res.status(400).json({ message: 'Вказаний регіон не існує' });
        }

        const [result] = await connection.query(
            'INSERT INTO enterprises (name, type, region_id, consumption_data, production_data) VALUES (?, ?, ?, ?, ?)',
            [name, type, selectedRegionId, consumption_data || null, production_data || null]
        );

        res.status(201).json({
            id: result.insertId,
            name,
            type,
            region_id: selectedRegionId,
            consumption_data,
            production_data
        });
    } catch (error) {
        console.error('Помилка створення підприємства:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.put('/api/enterprises/:id', authenticateToken, checkRole(['energy_specialist', 'admin']), async (req, res) => {
    try {
        const { id } = req.params;
        const { name, type, region_id, consumption_data, production_data } = req.body;

        // Перевірка існування підприємства
        const [enterprises] = await connection.query('SELECT * FROM enterprises WHERE id = ?', [id]);

        if (enterprises.length === 0) {
            return res.status(404).json({ message: 'Підприємство не знайдено' });
        }

        const enterprise = enterprises[0];

        // Перевірка прав доступу для енергетика
        if (req.user.role === 'energy_specialist' && enterprise.region_id !== req.user.region_id) {
            return res.status(403).json({ message: 'Немає доступу до цього підприємства' });
        }

        // Оновлення даних
        let updateFields = [];
        let updateValues = [];

        if (name) {
            updateFields.push('name = ?');
            updateValues.push(name);
        }

        if (type && ['producer', 'consumer'].includes(type)) {
            updateFields.push('type = ?');
            updateValues.push(type);
        }

        // Тільки адмін може змінити регіон
        if (req.user.role === 'admin' && region_id) {
            const [regions] = await connection.query('SELECT id FROM regions WHERE id = ?', [region_id]);
            if (regions.length === 0) {
                return res.status(400).json({ message: 'Вказаний регіон не існує' });
            }

            updateFields.push('region_id = ?');
            updateValues.push(region_id);
        }

        if (consumption_data !== undefined) {
            updateFields.push('consumption_data = ?');
            updateValues.push(consumption_data);
        }

        if (production_data !== undefined) {
            updateFields.push('production_data = ?');
            updateValues.push(production_data);
        }

        updateFields.push('last_updated = CURRENT_TIMESTAMP');

        if (updateFields.length === 0) {
            return res.status(400).json({ message: 'Немає даних для оновлення' });
        }

        await connection.query(
            `UPDATE enterprises SET ${updateFields.join(', ')} WHERE id = ?`,
            [...updateValues, id]
        );

        // Отримання оновлених даних
        const [updatedEnterprises] = await connection.query('SELECT * FROM enterprises WHERE id = ?', [id]);

        res.json(updatedEnterprises[0]);
    } catch (error) {
        console.error('Помилка оновлення підприємства:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.delete('/api/enterprises/:id', authenticateToken, checkRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;

        // Перевірка існування підприємства
        const [enterprises] = await connection.query('SELECT id FROM enterprises WHERE id = ?', [id]);

        if (enterprises.length === 0) {
            return res.status(404).json({ message: 'Підприємство не знайдено' });
        }

        await connection.query('DELETE FROM enterprises WHERE id = ?', [id]);

        res.json({ message: 'Підприємство успішно видалено' });
    } catch (error) {
        console.error('Помилка видалення підприємства:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

// Користувачі
app.get('/api/users', authenticateToken, checkRole(['admin']), async (req, res) => {
    try {
        const [users] = await connection.query(`
      SELECT u.id, u.username, u.role, u.region_id, u.is_approved, r.name as region_name 
      FROM users u LEFT JOIN regions r ON u.region_id = r.id
    `);

        const safeUsers = users.map(user => {
            const { password, ...safeUser } = user;
            return safeUser;
        });

        res.json(safeUsers);
    } catch (error) {
        console.error('Помилка отримання користувачів:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.put('/api/users/:id/approve', authenticateToken, checkRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;

        const [users] = await connection.query('SELECT * FROM users WHERE id = ?', [id]);

        if (users.length === 0) {
            return res.status(404).json({ message: 'Користувача не знайдено' });
        }

        await connection.query('UPDATE users SET is_approved = TRUE WHERE id = ?', [id]);

        res.json({ message: 'Користувача успішно підтверджено' });
    } catch (error) {
        console.error('Помилка підтвердження користувача:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.delete('/api/users/:id', authenticateToken, checkRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;

        if (parseInt(id) === req.user.id) {
            return res.status(400).json({ message: 'Не можна видалити власний обліковий запис' });
        }

        const [users] = await connection.query('SELECT * FROM users WHERE id = ?', [id]);

        if (users.length === 0) {
            return res.status(404).json({ message: 'Користувача не знайдено' });
        }

        await connection.query('DELETE FROM users WHERE id = ?', [id]);

        res.json({ message: 'Користувача успішно видалено' });
    } catch (error) {
        console.error('Помилка видалення користувача:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

// Energy Map API
app.get('/api/energy-resources', authenticateToken, async (req, res) => {
    try {
        const [resources] = await connection.query('SELECT * FROM energy_resources');
        res.json(resources);
    } catch (error) {
        console.error('Помилка отримання енергоресурсів:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.get('/api/energy-data', authenticateToken, async (req, res) => {
    try {
        const { resource_type, limit = 20, offset = 0 } = req.query;

        let query = 'SELECT * FROM energy_data';
        let params = [];

        if (resource_type) {
            query += ' WHERE type LIKE ?';
            params.push(`%${resource_type}%`);
        }

        query += ' ORDER BY imported_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [data] = await connection.query(query, params);
        res.json(data);
    } catch (error) {
        console.error('Помилка отримання даних енергоресурсів:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.get('/api/energy-data/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        const [data] = await connection.query('SELECT * FROM energy_data WHERE id = ?', [id]);

        if (data.length === 0) {
            return res.status(404).json({ message: 'Дані не знайдено' });
        }

        res.json(data[0]);
    } catch (error) {
        console.error('Помилка отримання даних енергоресурсу:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.post('/api/energy-data/import/:resource_id', authenticateToken, checkRole(['admin']), async (req, res) => {
    try {
        const { resource_id } = req.params;

        // Перевірка чи ресурс вже імпортований
        const [existingData] = await connection.query('SELECT id FROM energy_data WHERE resource_id = ?', [resource_id]);

        if (existingData.length > 0) {
            return res.status(400).json({ message: 'Ресурс вже імпортований' });
        }

        // Отримання даних з Energy Map API
        const resourceDetail = await fetchFromEnergyMap(`/api/v1/resources/${resource_id}/`);

        // Формуємо список форматів як рядок
        const formatsString = resourceDetail.formats ? resourceDetail.formats.join(', ') : '';

        // Збереження даних в БД
        await connection.query(
            `INSERT INTO energy_data 
      (resource_id, name, description, type, is_free, formats, data) 
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                resourceDetail.id,
                resourceDetail.name,
                resourceDetail.description,
                resourceDetail.energy_resources.map(r => r.name).join(', '),
                resourceDetail.is_free ? 1 : 0,
                formatsString,
                JSON.stringify(resourceDetail)
            ]
        );

        res.status(201).json({
            message: 'Ресурс успішно імпортовано',
            resource: {
                id: resourceDetail.id,
                name: resourceDetail.name
            }
        });
    } catch (error) {
        console.error('Помилка імпорту ресурсу:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.delete('/api/energy-data/:id', authenticateToken, checkRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;

        const [data] = await connection.query('SELECT id FROM energy_data WHERE id = ?', [id]);

        if (data.length === 0) {
            return res.status(404).json({ message: 'Дані не знайдено' });
        }

        await connection.query('DELETE FROM energy_data WHERE id = ?', [id]);

        res.json({ message: 'Дані успішно видалено' });
    } catch (error) {
        console.error('Помилка видалення даних:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

// Проксі до Energy Map API
app.get('/api/energy-map/resources', authenticateToken, async (req, res) => {
    try {
        const data = await fetchFromEnergyMap('/api/v1/resources/', req.query);
        res.json(data);
    } catch (error) {
        console.error('Помилка отримання ресурсів з Energy Map:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.get('/api/energy-map/resources/:uuid', authenticateToken, async (req, res) => {
    try {
        const data = await fetchFromEnergyMap(`/api/v1/resources/${req.params.uuid}/`);
        res.json(data);
    } catch (error) {
        console.error('Помилка отримання деталей ресурсу з Energy Map:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.get('/api/energy-map/resources/:uuid/download', authenticateToken, async (req, res) => {
    try {
        const { format = 'csv', language = 'uk' } = req.query;

        const url = new URL(`${process.env.ENERGY_MAP_API_URL}/api/v1/resources/${req.params.uuid}/download/`);
        url.searchParams.append('format', format);
        url.searchParams.append('language', language);

        try {
            const response = await axios({
                method: 'get',
                url: url.toString(),
                headers: {
                    'Authorization': `Token ${process.env.ENERGY_MAP_API_TOKEN}`
                },
                responseType: 'stream'
            });

            // Передаємо заголовки і потік даних
            res.setHeader('Content-Type', response.headers['content-type'] || 'application/octet-stream');
            res.setHeader('Content-Disposition', response.headers['content-disposition'] || 'attachment');

            response.data.pipe(res);
        } catch (error) {
            console.error('Помилка завантаження ресурсу:', error);
            res.status(500).json({ message: 'Помилка завантаження ресурсу' });
        }
    } catch (error) {
        console.error('Помилка завантаження ресурсу з Energy Map:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.get('/api/energy-map/dictionaries/:type', authenticateToken, async (req, res) => {
    try {
        const validTypes = ['categories', 'energy-resources', 'organizations', 'subjects', 'update-frequencies'];
        const { type } = req.params;

        if (!validTypes.includes(type)) {
            return res.status(400).json({ message: 'Неправильний тип словника' });
        }

        const data = await fetchFromEnergyMap(`/api/v1/dictionaries/${type}/`);
        res.json(data);
    } catch (error) {
        console.error('Помилка отримання словника з Energy Map:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

// Статистика
app.get('/api/stats', authenticateToken, async (req, res) => {
    try {
        // Загальна статистика системи
        const [regionsCount] = await connection.query('SELECT COUNT(*) as count FROM regions');
        const [enterprisesCount] = await connection.query('SELECT COUNT(*) as count FROM enterprises');
        const [usersCount] = await connection.query('SELECT COUNT(*) as count FROM users');
        const [energyDataCount] = await connection.query('SELECT COUNT(*) as count FROM energy_data');

        // Статистика виробництва і споживання
        const [productionData] = await connection.query('SELECT SUM(production_data) as total FROM enterprises WHERE production_data IS NOT NULL');
        const [consumptionData] = await connection.query('SELECT SUM(consumption_data) as total FROM enterprises WHERE consumption_data IS NOT NULL');

        // Дата останнього оновлення
        const [lastUpdate] = await connection.query('SELECT MAX(last_updated) as last_update FROM enterprises');

        res.json({
            regions_count: regionsCount[0].count,
            enterprises_count: enterprisesCount[0].count,
            users_count: usersCount[0].count,
            energy_data_count: energyDataCount[0].count,
            total_production: productionData[0].total || 0,
            total_consumption: consumptionData[0].total || 0,
            last_update: lastUpdate[0].last_update || new Date()
        });
    } catch (error) {
        console.error('Помилка отримання статистики:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

app.get('/api/regions/:id/stats', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        // Перевірка існування регіону
        const [regions] = await connection.query('SELECT * FROM regions WHERE id = ?', [id]);

        if (regions.length === 0) {
            return res.status(404).json({ message: 'Регіон не знайдено' });
        }

        // Якщо енергетик, перевіряємо доступ
        if (req.user.role === 'energy_specialist' && req.user.region_id !== parseInt(id)) {
            return res.status(403).json({ message: 'Немає доступу до цього регіону' });
        }

        // Статистика підприємств
        const [enterprisesCount] = await connection.query(
            'SELECT COUNT(*) as count FROM enterprises WHERE region_id = ?',
            [id]
        );

        const [producersCount] = await connection.query(
            'SELECT COUNT(*) as count FROM enterprises WHERE region_id = ? AND type = "producer"',
            [id]
        );

        const [consumersCount] = await connection.query(
            'SELECT COUNT(*) as count FROM enterprises WHERE region_id = ? AND type = "consumer"',
            [id]
        );

        // Виробництво і споживання
        const [productionData] = await connection.query(
            'SELECT SUM(production_data) as total FROM enterprises WHERE region_id = ? AND production_data IS NOT NULL',
            [id]
        );

        const [consumptionData] = await connection.query(
            'SELECT SUM(consumption_data) as total FROM enterprises WHERE region_id = ? AND consumption_data IS NOT NULL',
            [id]
        );

        // Останнє оновлення
        const [lastUpdate] = await connection.query(
            'SELECT MAX(last_updated) as last_update FROM enterprises WHERE region_id = ?',
            [id]
        );

        const totalProduction = productionData[0].total || 0;
        const totalConsumption = consumptionData[0].total || 0;

        res.json({
            region_id: parseInt(id),
            region_name: regions[0].name,
            enterprises_count: enterprisesCount[0].count,
            producers_count: producersCount[0].count,
            consumers_count: consumersCount[0].count,
            total_production: totalProduction,
            total_consumption: totalConsumption,
            balance: totalProduction - totalConsumption,
            last_update: lastUpdate[0].last_update || new Date()
        });
    } catch (error) {
        console.error('Помилка отримання статистики регіону:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
});

// Маршрут для кореневої сторінки
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Обробка 404 помилки
app.use((req, res) => {
    res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Запуск сервера
async function startServer() {
    try {
        // Ініціалізація БД
        await initializeDatabase();

        // Завантаження даних з API
        await loadEnergyMapData();

        // Запуск сервера
        app.listen(PORT, () => {
            console.log(`Сервер запущено на порту ${PORT}`);
            console.log(`Відкрийте http://localhost:${PORT} у браузері`);
        });
    } catch (error) {
        console.error('Помилка запуску сервера:', error);
        process.exit(1);
    }
}

// Обробка помилок
process.on('uncaughtException', (error) => {
    console.error('Необроблена помилка:', error);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Необроблена відхилена обіцянка:', reason);
});

startServer();