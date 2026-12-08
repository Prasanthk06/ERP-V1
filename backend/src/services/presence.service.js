// ==================== EMPLOYEE PRESENCE ====================

const connectedEmployees = new Map();

const lastSeenEmployees = new Map();

const disconnectTimers = new Map();

const DISCONNECT_GRACE_MS = 5000;

// ==================== EMPLOYEE CONNECTED ====================

export function registerEmployeeConnection(
    userId,
    socketId,
    expiresAt
) {

    const pendingTimer =
        disconnectTimers.get(userId);

    if (pendingTimer) {

        clearTimeout(pendingTimer);

        disconnectTimers.delete(userId);

    }

    if (!connectedEmployees.has(userId)) {

        connectedEmployees.set(
            userId,
            new Map()
        );

    }

    connectedEmployees.get(userId).set(
        socketId,
        expiresAt
    );

    lastSeenEmployees.set(
        userId,
        new Date()
    );

}

// ==================== EMPLOYEE DISCONNECTED ====================

export function unregisterEmployeeConnection(
    userId,
    socketId
) {

    const connections =
        connectedEmployees.get(userId);

    if (!connections) return;

    connections.delete(socketId);

    // Another browser tab is still connected.

    if (connections.size > 0) return;

    const existingTimer =
        disconnectTimers.get(userId);

    if (existingTimer) {
        clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {

        const current =
            connectedEmployees.get(userId);

        if (!current || current.size === 0) {

            connectedEmployees.delete(userId);

            lastSeenEmployees.set(
                userId,
                new Date()
            );

        }

        disconnectTimers.delete(userId);

    }, DISCONNECT_GRACE_MS);

    disconnectTimers.set(
        userId,
        timer
    );

}

// ==================== CHECK EMPLOYEE STATUS ====================

export function isEmployeeOnline(userId) {

    const connections =
        connectedEmployees.get(userId);

    if (!connections) return false;

    const now = Date.now();

    for (const expiresAt of connections.values()) {

        if (expiresAt > now) {
            return true;
        }

    }

    return false;

}

// ==================== GET LAST SEEN ====================

export function getEmployeeLastSeen(userId) {

    return lastSeenEmployees.get(userId) ?? null;

}

// ==================== GET PRESENCE DETAILS ====================

export function getEmployeePresence(userId) {

    const online = isEmployeeOnline(userId);

    return {

        online,

        lastSeenAt: online
            ? new Date()
            : getEmployeeLastSeen(userId)

    };

}

// ==================== GET ONLINE EMPLOYEES ====================

export function getOnlineEmployeeIds() {

    return Array.from(
        connectedEmployees.keys()
    ).filter(isEmployeeOnline);

}