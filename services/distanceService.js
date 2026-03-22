// Haversine formula to calculate distance between two points in km
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const d = R * c; // Distance in km
    return d;
}

const deg2rad = (deg) => {
    return deg * (Math.PI / 180);
}

// Calculate ETA based on distance and average speed (e.g., 30 km/h) + preparation time
// Enforces business rule of 2-4 hour delivery windows
const calculateETA = (distanceKm, preparationTimeMin) => {
    const averageSpeedKmH = 30; // 30 km/h for delivery
    const travelTimeHours = distanceKm / averageSpeedKmH;
    const travelTimeMinutes = travelTimeHours * 60;
    
    let totalMinutes = travelTimeMinutes + preparationTimeMin;
    if (totalMinutes < 120) totalMinutes = 120; // 2 hours minimum
    if (totalMinutes > 240) totalMinutes = 240; // 4 hours maximum (capped)
    
    return Math.ceil(totalMinutes);
}

module.exports = { calculateDistance, calculateETA };
