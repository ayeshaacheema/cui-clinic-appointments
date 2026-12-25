// Socket.IO real-time layer.
// Rooms:  "user:<id>"  -> one student's own appointment updates
//         "staff"      -> staff/admin see every appointment update
//         (broadcast)  -> availability changes (slot:taken / slot:released) for everyone
const { Server } = require('socket.io');
const { verifyToken } = require('./auth');

let io = null;

function init(httpServer) {
  io = new Server(httpServer, { cors: { origin: '*' } });

  // Only authenticated users may open a socket (JWT in handshake.auth.token)
  io.use((socket, next) => {
    try {
      socket.user = verifyToken(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`);
    if (socket.user.role === 'staff' || socket.user.role === 'admin') socket.join('staff');
  });
  return io;
}

// Private: only the owning student + staff receive it
function appointmentUpdated(appointment) {
  if (io) io.to(`user:${appointment.studentId}`).to('staff').emit('appointment:updated', appointment);
}

// Public: everyone sees availability changes (no student identity in the payload)
function slotTaken(slotId) {
  if (io) io.emit('slot:taken', { slotId, available: false });
}

function slotReleased(slotId) {
  if (io) io.emit('slot:released', { slotId, available: true });
}

function slotsChanged(action, slot) {
  if (io) io.emit('slots:changed', { action, slot });
}

module.exports = { init, appointmentUpdated, slotTaken, slotReleased, slotsChanged };
