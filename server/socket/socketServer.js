const { Server } = require('socket.io');
const { verifyToken } = require('../utils/jwt');

let ioInstance = null;
const onlineSocketsByUser = new Map();

function addOnlineSocket(userId, socketId) {
  const uid = Number(userId);
  if (!onlineSocketsByUser.has(uid)) {
    onlineSocketsByUser.set(uid, new Set());
  }
  onlineSocketsByUser.get(uid).add(socketId);
}

function removeOnlineSocket(userId, socketId) {
  const uid = Number(userId);
  const sockets = onlineSocketsByUser.get(uid);
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    onlineSocketsByUser.delete(uid);
    return true;
  }
  return false;
}

function getOnlineUserIds() {
  return Array.from(onlineSocketsByUser.keys());
}

function isUserOnline(userId) {
  return onlineSocketsByUser.has(Number(userId));
}

function emitToUser(userId, eventName, payload) {
  if (!ioInstance) return;
  ioInstance.to(`user:${Number(userId)}`).emit(eventName, payload);
}

function initSocketServer(httpServer) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

  ioInstance = new Server(httpServer, {
    cors: {
      origin: [clientUrl, 'http://localhost:5173', 'http://localhost:5174'],
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Thiếu token xác thực Socket.IO.'));
      }
      const payload = verifyToken(token);
      socket.userId = Number(payload.sub);
      return next();
    } catch {
      return next(new Error('Token Socket.IO không hợp lệ.'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const uid = socket.userId;
    socket.join(`user:${uid}`);
    addOnlineSocket(uid, socket.id);

    ioInstance.emit('presence:update', {
      onlineUserIds: getOnlineUserIds(),
    });

    socket.on('disconnect', () => {
      const wentOffline = removeOnlineSocket(uid, socket.id);
      if (wentOffline) {
        ioInstance.emit('presence:update', {
          onlineUserIds: getOnlineUserIds(),
        });
      }
    });
  });

  return ioInstance;
}

module.exports = {
  initSocketServer,
  emitToUser,
  isUserOnline,
  getOnlineUserIds,
};
