// ============================================
// КАРТА ДЛЯ ВОДИТЕЛЯ
// ============================================

let driverMap = null;
let driverMarker = null;
let routeLine = null;
let stopMarkers = [];

// Координаты Душанбе (центр)
const DEFAULT_CENTER = [38.5737, 68.7739];

// Конфигурация карты
const mapConfig = {
    zoom: 14,
    minZoom: 12,
    maxZoom: 18,
    tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors'
};

// Инициализация карты
function initDriverMap() {
    const mapContainer = document.getElementById('driverMapContainer');
    if (!mapContainer) {
        console.log('🗺️ Контейнер карты не найден');
        return;
    }
    
    // Удаляем старую карту если есть
    if (driverMap) {
        driverMap.remove();
        driverMap = null;
    }
    
    // Создаём карту
    driverMap = L.map('driverMapContainer', {
        center: DEFAULT_CENTER,
        zoom: mapConfig.zoom,
        minZoom: mapConfig.minZoom,
        maxZoom: mapConfig.maxZoom,
        zoomControl: true
    });
    
    // Добавляем слой карты
    L.tileLayer(mapConfig.tileUrl, {
        attribution: mapConfig.attribution,
        maxZoom: mapConfig.maxZoom
    }).addTo(driverMap);
    
    console.log('🗺️ Карта водителя инициализирована');
    
    // Если есть маршрут - рисуем
    if (currentDriver && currentDriver.route) {
        drawDriverRoute();
    }
}

// Отрисовка маршрута водителя
function drawDriverRoute() {
    if (!driverMap || !currentDriver) return;
    
    // Очищаем старые элементы
    clearMapElements();
    
    // Находим маршрут
    const routeName = currentDriver.route;
    const route = API.storage.routes.find(r => `Маршрут ${r.number}` === routeName);
    
    if (!route || !route.stops || route.stops.length === 0) {
        console.log('🗺️ Маршрут не найден или нет остановок');
        return;
    }
    
    // Создаём точки маршрута (симуляция координат)
    const baseLat = 38.57;
    const baseLng = 68.77;
    
    const routePoints = route.stops.map((stop, index) => {
        return [
            baseLat + (Math.random() - 0.5) * 0.03,
            baseLng + (Math.random() - 0.5) * 0.03
        ];
    });
    
    // Добавляем начальную и конечную точки
    routePoints.unshift([baseLat, baseLng]);
    routePoints.push([baseLat - 0.02, baseLng + 0.01]);
    
    // Рисуем линию маршрута
    routeLine = L.polyline(routePoints, {
        color: '#3498db',
        weight: 5,
        opacity: 0.7,
        dashArray: '10, 10',
        lineCap: 'round'
    }).addTo(driverMap);
    
    // Добавляем маркеры остановок
    stopMarkers = routePoints.map((point, index) => {
        const isStart = index === 0;
        const isEnd = index === routePoints.length - 1;
        const isStop = !isStart && !isEnd;
        
        let color = '#3498db';
        let icon = '📍';
        
        if (isStart) { color = '#27ae60'; icon = '🚩'; }
        if (isEnd) { color = '#e74c3c'; icon = '🏁'; }
        if (isStop) { color = '#3498db'; icon = '🅿️'; }
        
        const marker = L.marker(point, {
            icon: L.divIcon({
                className: 'custom-div-icon',
                html: `<div style="
                    background: ${color};
                    width: 30px;
                    height: 30px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.3);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 14px;
                ">${icon}</div>`,
                iconSize: [30, 30],
                iconAnchor: [15, 15]
            })
        }).addTo(driverMap);
        
        const stopName = isStart ? 'Начало: ' + route.from :
                        isEnd ? 'Конец: ' + route.to :
                        'Остановка: ' + route.stops[index - 1];
        
        marker.bindPopup(`<b>${stopName}</b>`);
        
        return marker;
    });
    
    // Центрируем карту на маршруте
    const bounds = L.latLngBounds(routePoints);
    driverMap.fitBounds(bounds, { padding: [30, 30] });
    
    // Добавляем маркер водителя
    driverMarker = L.marker(routePoints[0], {
        icon: L.divIcon({
            className: 'custom-div-icon',
            html: `<div style="
                background: #27ae60;
                width: 40px;
                height: 40px;
                border-radius: 50%;
                border: 4px solid white;
                box-shadow: 0 4px 15px rgba(39, 174, 96, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 18px;
                animation: pulse 2s infinite;
            ">🚐</div>`,
            iconSize: [40, 40],
            iconAnchor: [20, 20]
        })
    }).addTo(driverMap);
    
    driverMarker.bindPopup('<b>Вы здесь</b>').openPopup();
}

// Очистка карты
function clearMapElements() {
    if (routeLine) {
        driverMap.removeLayer(routeLine);
        routeLine = null;
    }
    
    stopMarkers.forEach(marker => driverMap.removeLayer(marker));
    stopMarkers = [];
    
    if (driverMarker) {
        driverMap.removeLayer(driverMarker);
        driverMarker = null;
    }
}

// Показать моё местоположение
function showMyLocation() {
    if (!driverMap) {
        showToast('🗺️ Карта не инициализирована', 'error');
        return;
    }
    
    if (navigator.geolocation) {
        showToast('📍 Определяем местоположение...', 'info');
        
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                
                driverMap.setView([lat, lng], 16);
                
                if (driverMarker) {
                    driverMarker.setLatLng([lat, lng]);
                    driverMarker.bindPopup('<b>Ваше местоположение</b>').openPopup();
                }
                
                showToast('✅ Местоположение определено!', 'success');
            },
            (error) => {
                console.error('Ошибка геолокации:', error);
                
                // Симуляция
                const simLat = DEFAULT_CENTER[0] + (Math.random() - 0.5) * 0.02;
                const simLng = DEFAULT_CENTER[1] + (Math.random() - 0.5) * 0.02;
                
                driverMap.setView([simLat, simLng], 15);
                
                if (driverMarker) {
                    driverMarker.setLatLng([simLat, simLng]);
                }
                
                showToast('⚠️ Используется примерное местоположение', 'warning');
            },
            {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0
            }
        );
    } else {
        showToast('❌ Геолокация не поддерживается', 'error');
    }
}

// Приблизить карту
function zoomIn() {
    if (driverMap) driverMap.zoomIn();
}

// Отдалить карту
function zoomOut() {
    if (driverMap) driverMap.zoomOut();
}

// Сбросить вид карты
function resetMapView() {
    if (driverMap) {
        driverMap.setView(DEFAULT_CENTER, mapConfig.zoom);
        drawDriverRoute();
    }
}

// Обновить карту при изменении размера
window.addEventListener('resize', function() {
    if (driverMap) {
        driverMap.invalidateSize();
    }
});

console.log('🗺️ Модуль карты водителя загружен');