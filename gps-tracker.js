// ============================================
// GPS ТРЕКЕР ВОДИТЕЛЯ - ОТПРАВЛЯЕТ КООРДИНАТЫ
// ============================================

class DriverGPSTracker {
    constructor(driverId) {
        this.driverId = driverId;
        this.watchId = null;
        this.isTracking = false;
        this.lastPosition = null;
        this.updateInterval = 5000; // каждые 5 секунд
    }

    // Запустить GPS трекинг
    startTracking() {
        if (!navigator.geolocation) {
            console.warn('📍 Геолокация не поддерживается — запускаем симуляцию');
            this.startSimulation();
            return false;
        }

        this.isTracking = true;
        console.log('📍 Запуск GPS трекинга для водителя #' + this.driverId);

        // Реальное отслеживание
        this.watchId = navigator.geolocation.watchPosition(
            (position) => {
                const coords = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    speed: position.coords.speed || 0,
                    heading: position.coords.heading || 0,
                    accuracy: position.coords.accuracy || 10,
                    timestamp: Date.now()
                };

                this.lastPosition = coords;
                this.savePosition(coords);
                this.updateOnMap(coords);
            },
            (error) => {
                console.error('❌ Ошибка GPS:', error.message);
                // Если ошибка — запускаем симуляцию
                if (!this.lastPosition) {
                    this.startSimulation();
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0,
                distanceFilter: 5 // обновлять каждые 5 метров
            }
        );

        return true;
    }

    // Симуляция GPS (для демо/тестов)
    startSimulation() {
        console.log('🔄 Запуск симуляции GPS');
        this.isTracking = true;

        // Точки маршрута Душанбе (реальные координаты)
        const routePoints = [
            { lat: 38.5737, lng: 68.7739, name: 'Центр Душанбе' },
            { lat: 38.5750, lng: 68.7750, name: 'Площадь Дусти' },
            { lat: 38.5780, lng: 68.7780, name: 'Проспект Рудаки' },
            { lat: 38.5800, lng: 68.7800, name: 'Центральный базар' },
            { lat: 38.5820, lng: 68.7820, name: 'Шахристан' },
            { lat: 38.5840, lng: 68.7840, name: 'Сабзавоз' },
            { lat: 38.5850, lng: 68.7860, name: 'Аэропорт' },
            { lat: 38.5830, lng: 68.7840, name: 'Вокзал' },
            { lat: 38.5800, lng: 68.7810, name: 'Городской парк' },
            { lat: 38.5770, lng: 68.7780, name: 'Улица Навруз' },
            { lat: 38.5750, lng: 68.7750, name: 'Площадь Дусти' },
            { lat: 38.5737, lng: 68.7739, name: 'Центр Душанбе' }
        ];

        let currentPoint = 0;
        let progress = 0;

        const simulateMove = () => {
            if (!this.isTracking) return;

            const point = Math.floor(progress);
            const nextPoint = Math.min(point + 1, routePoints.length - 1);
            
            const current = routePoints[point];
            const next = routePoints[nextPoint];
            
            const fraction = progress - point;
            
            const coords = {
                lat: current.lat + (next.lat - current.lat) * fraction,
                lng: current.lng + (next.lng - current.lng) * fraction,
                speed: 25 + Math.random() * 20,
                heading: Math.atan2(next.lng - current.lng, next.lat - current.lat) * 180 / Math.PI,
                accuracy: 5,
                timestamp: Date.now(),
                simLocation: routePoints[point].name
            };

            this.lastPosition = coords;
            this.savePosition(coords);
            this.updateOnMap(coords);

            // Двигаемся дальше
            progress += 0.02;
            if (progress >= routePoints.length - 1) {
                progress = 0;
            }

            setTimeout(simulateMove, 2000);
        };

        simulateMove();
    }

    // Сохранить позицию в API
    savePosition(coords) {
        // Сохраняем в localStorage
        localStorage.setItem(`driver_${this.driverId}_position`, JSON.stringify(coords));

        // Сохраняем в общее API
        if (typeof API !== 'undefined' && API.storage) {
            const driver = API.storage.drivers.find(d => d.id === this.driverId);
            if (driver) {
                driver.lastPosition = coords;
                driver.lastUpdate = new Date().toISOString();
                API.save();
            }
        }

        // Сохраняем в GPS синхронизацию
        if (typeof gpsSync !== 'undefined') {
            gpsSync.updateDriverPosition(this.driverId, coords);
        }
    }

    // Обновить маркер на карте
    updateOnMap(coords) {
        if (typeof driverMarker !== 'undefined' && driverMarker && typeof driverMap !== 'undefined' && driverMap) {
            driverMarker.setLatLng([coords.lat, coords.lng]);
        }
    }

    // Остановить трекинг
    stopTracking() {
        this.isTracking = false;
        if (this.watchId) {
            navigator.geolocation.clearWatch(this.watchId);
            this.watchId = null;
        }
        console.log('📍 GPS трекинг остановлен');
    }

    // Получить текущую позицию
    getCurrentPosition() {
        return this.lastPosition;
    }

    // Получить историю позиций
    getPositionHistory() {
        const history = localStorage.getItem(`driver_${this.driverId}_history`);
        return history ? JSON.parse(history) : [];
    }
}

// Глобальный трекер
let driverTracker = null;

// Инициализация трекера
function initGPSTracker(driverId) {
    if (!driverId) {
        console.error('❌ Не указан ID водителя');
        return null;
    }
    
    driverTracker = new DriverGPSTracker(driverId);
    console.log('✅ GPS трекер готов для водителя #' + driverId);
    return driverTracker;
}