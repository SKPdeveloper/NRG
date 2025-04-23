/**
 * Скрипт для заповнення бази даних тестовими підприємствами
 * 20 підприємств-виробників і 20 підприємств-споживачів, розподілених по зонах
 */

// Підключення до БД
const mysql = require('mysql2/promise');
require('dotenv').config();

// Конфігурація підключення
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '1111',
    database: process.env.DB_NAME || 'energy_monitoring'
};

// Дані виробників електроенергії (реальні компанії в Україні)
const producers = [
    // Зона 1: Північ
    { name: "Київська ТЕЦ-5", type: "producer", region_id: 1, production_data: 700.0, consumption_data: 42.0 },
    { name: "Трипільська ТЕС", type: "producer", region_id: 1, production_data: 1800.0, consumption_data: 108.0 },
    { name: "Київська ТЕЦ-6", type: "producer", region_id: 1, production_data: 500.0, consumption_data: 30.0 },
    { name: "Чернігівська ТЕЦ", type: "producer", region_id: 1, production_data: 210.0, consumption_data: 12.6 },

    // Зона 2: Південь
    { name: "Південноукраїнська АЕС", type: "producer", region_id: 2, production_data: 3000.0, consumption_data: 180.0 },
    { name: "СЕС Восход Солар", type: "producer", region_id: 2, production_data: 59.0, consumption_data: 3.54 },
    { name: "Ботієвська ВЕС", type: "producer", region_id: 2, production_data: 200.0, consumption_data: 12.0 },
    { name: "Херсонська ТЕЦ", type: "producer", region_id: 2, production_data: 80.0, consumption_data: 4.8 },

    // Зона 3: Захід
    { name: "Бурштинська ТЕС", type: "producer", region_id: 3, production_data: 2400.0, consumption_data: 144.0 },
    { name: "Рівненська АЕС", type: "producer", region_id: 3, production_data: 2835.0, consumption_data: 170.1 },
    { name: "Дністровська ГЕС", type: "producer", region_id: 3, production_data: 702.0, consumption_data: 42.12 },
    { name: "Старосамбірська СЕС", type: "producer", region_id: 3, production_data: 125.0, consumption_data: 7.5 },

    // Зона 4: Схід
    { name: "Слов'янська ТЕС", type: "producer", region_id: 4, production_data: 880.0, consumption_data: 52.8 },
    { name: "Курахівська ТЕС", type: "producer", region_id: 4, production_data: 1520.0, consumption_data: 91.2 },
    { name: "Вуглегірська ТЕС", type: "producer", region_id: 4, production_data: 3600.0, consumption_data: 216.0 },
    { name: "Луганська ТЕС", type: "producer", region_id: 4, production_data: 1360.0, consumption_data: 81.6 },

    // Зона 5: Центр
    { name: "Кременчуцька ГЕС", type: "producer", region_id: 5, production_data: 625.0, consumption_data: 37.5 },
    { name: "Середньодніпровська ГЕС", type: "producer", region_id: 5, production_data: 388.0, consumption_data: 23.28 },
    { name: "Дніпровська ТЕС", type: "producer", region_id: 5, production_data: 1765.0, consumption_data: 105.9 },
    { name: "Запорізька АЕС", type: "producer", region_id: 5, production_data: 6000.0, consumption_data: 360.0 }
];

// Дані споживачів електроенергії (реальні підприємства в Україні)
const consumers = [
    // Зона 1: Північ
    { name: "Київський метрополітен", type: "consumer", region_id: 1, consumption_data: 280.0, production_data: 0.0 },
    { name: "Укрпластик", type: "consumer", region_id: 1, consumption_data: 45.0, production_data: 0.0 },
    { name: "Борщагівський ХФЗ", type: "consumer", region_id: 1, consumption_data: 38.0, production_data: 0.0 },
    { name: "Фармак", type: "consumer", region_id: 1, consumption_data: 42.0, production_data: 0.0 },

    // Зона 2: Південь
    { name: "МГЗ Миколаїв", type: "consumer", region_id: 2, consumption_data: 510.0, production_data: 0.0 },
    { name: "Одеський припортовий завод", type: "consumer", region_id: 2, consumption_data: 420.0, production_data: 0.0 },
    { name: "Порт Южний", type: "consumer", region_id: 2, consumption_data: 180.0, production_data: 0.0 },
    { name: "Миколаївський глиноземний завод", type: "consumer", region_id: 2, consumption_data: 480.0, production_data: 0.0 },

    // Зона 3: Захід
    { name: "Львівський автобусний завод", type: "consumer", region_id: 3, consumption_data: 85.0, production_data: 0.0 },
    { name: "Львівський завод РЕМА", type: "consumer", region_id: 3, consumption_data: 32.0, production_data: 0.0 },
    { name: "Волиньобленерго", type: "consumer", region_id: 3, consumption_data: 120.0, production_data: 0.0 },
    { name: "Новий Розділ 'Розділ Інвест'", type: "consumer", region_id: 3, consumption_data: 75.0, production_data: 0.0 },

    // Зона 4: Схід
    { name: "Азовсталь", type: "consumer", region_id: 4, consumption_data: 950.0, production_data: 0.0 },
    { name: "ММК ім. Ілліча", type: "consumer", region_id: 4, consumption_data: 850.0, production_data: 0.0 },
    { name: "Авдіївський коксохімічний завод", type: "consumer", region_id: 4, consumption_data: 380.0, production_data: 0.0 },
    { name: "Північний ГЗК", type: "consumer", region_id: 4, consumption_data: 520.0, production_data: 0.0 },

    // Зона 5: Центр
    { name: "АрселорМіттал Кривий Ріг", type: "consumer", region_id: 5, consumption_data: 1200.0, production_data: 0.0 },
    { name: "Дніпровський металургійний комбінат", type: "consumer", region_id: 5, consumption_data: 780.0, production_data: 0.0 },
    { name: "Південний ГЗК", type: "consumer", region_id: 5, consumption_data: 490.0, production_data: 0.0 },
    { name: "Полтавський ГЗК", type: "consumer", region_id: 5, consumption_data: 430.0, production_data: 0.0 }
];

// Комбінуємо всі підприємства
const enterprises = [...producers, ...consumers];

// Функція для додавання підприємств в БД
async function populateEnterprises() {
    let connection;

    try {
        // Підключення до БД
        connection = await mysql.createConnection(dbConfig);

        console.log('Підключення до БД успішне');
        console.log('Початок заповнення таблиці підприємств...');

        // Очищаємо таблицю перед заповненням (опціонально)
        await connection.query('TRUNCATE TABLE enterprises');
        console.log('Таблицю enterprises очищено');

        // Додаємо всі підприємства
        for (const enterprise of enterprises) {
            await connection.query(
                'INSERT INTO enterprises (name, type, region_id, production_data, consumption_data) VALUES (?, ?, ?, ?, ?)',
                [
                    enterprise.name,
                    enterprise.type,
                    enterprise.region_id,
                    enterprise.production_data,
                    enterprise.consumption_data
                ]
            );
        }

        console.log(`Успішно додано ${enterprises.length} підприємств у базу даних`);
        console.log(`  - Виробників: ${producers.length}`);
        console.log(`  - Споживачів: ${consumers.length}`);

        // Виводимо статистику по зонах
        for (let region_id = 1; region_id <= 5; region_id++) {
            const regionEnterprises = enterprises.filter(e => e.region_id === region_id);
            const regionProducers = regionEnterprises.filter(e => e.type === 'producer');
            const regionConsumers = regionEnterprises.filter(e => e.type === 'consumer');

            const totalProduction = regionEnterprises.reduce((sum, e) => sum + (e.production_data || 0), 0);
            const totalConsumption = regionEnterprises.reduce((sum, e) => sum + (e.consumption_data || 0), 0);
            const balance = totalProduction - totalConsumption;

            console.log(`Зона ${region_id}:`);
            console.log(`  - Всього підприємств: ${regionEnterprises.length}`);
            console.log(`  - Виробників: ${regionProducers.length}`);
            console.log(`  - Споживачів: ${regionConsumers.length}`);
            console.log(`  - Виробництво: ${totalProduction.toFixed(2)} МВт`);
            console.log(`  - Споживання: ${totalConsumption.toFixed(2)} МВт`);
            console.log(`  - Баланс: ${balance.toFixed(2)} МВт`);
            console.log();
        }

    } catch (error) {
        console.error('Помилка при заповненні бази даних:', error);
    } finally {
        if (connection) {
            await connection.end();
            console.log('Підключення до БД закрито');
        }
    }
}

// Виконуємо функцію
populateEnterprises()
    .then(() => console.log('Скрипт завершив роботу успішно'))
    .catch(err => console.error('Скрипт завершився з помилкою:', err));