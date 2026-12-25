// In-memory data store (stand-in for MongoDB). Data resets when the server restarts.
const bcrypt = require('bcryptjs');
const { randomUUID } = require('crypto');

const db = {
  users: [],        // { id, name, email, passwordHash, role: 'student'|'staff'|'admin' }
  slots: [],        // Resource A: { id, doctor, clinic, startTime, endTime, createdAt, updatedAt }
  appointments: [], // Resource B: { id, slotId, studentId, reason, status, createdAt, updatedAt }
};

const newId = () => randomUUID();

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

function seed() {
  const hash = (p) => bcrypt.hashSync(p, 8);
  const now = new Date().toISOString();
  db.users.push(
    { id: newId(), name: 'Admin', email: 'admin@cui.edu.pk', passwordHash: hash('admin123'), role: 'admin' },
    { id: newId(), name: 'Sir Staff', email: 'staff@cui.edu.pk', passwordHash: hash('staff123'), role: 'staff' },
    { id: newId(), name: 'Ali Student', email: 'ali@cui.edu.pk', passwordHash: hash('student123'), role: 'student' },
    { id: newId(), name: 'Sara Student', email: 'sara@cui.edu.pk', passwordHash: hash('student123'), role: 'student' },
    // Lab final test users. Fixed ids keep their tokens valid after a server restart.
    { id: 'user-student1', name: 'Student One', username: 'student1', email: 'student1@cui.edu.pk', passwordHash: hash('pass1234'), role: 'student' },
    { id: 'user-staff1', name: 'Staff One', username: 'staff1', email: 'staff1@cui.edu.pk', passwordHash: hash('pass1234'), role: 'staff' }
  );

  // 24 slots of 20 minutes: 4 doctors x 2 times x 3 days, starting tomorrow 9:00 Pakistan time.
  // Fixed ids keep links to a slot working after a server restart.
  const doctors = [
    ['Dr. Ayesha Khan', 'CUI Medical Centre - Room 1'],
    ['Dr. Bilal Ahmed', 'CUI Medical Centre - Room 2'],
    ['Dr. Sana Malik', 'Dental Clinic - Room 3'],
    ['Dr. Usman Tariq', 'Eye Clinic - Room 4'],
  ];
  const base = new Date(Date.now() + 24 * 3600 * 1000);
  base.setUTCHours(4, 0, 0, 0); // 04:00 UTC = 09:00 in Pakistan
  for (let day = 0; day < 3; day++) {
    for (let half = 0; half < 2; half++) {
      for (const [doctor, clinic] of doctors) {
        const start = new Date(base.getTime() + (day * 24 * 60 + half * 30) * 60000);
        const end = new Date(start.getTime() + 20 * 60000);
        const id = `slot-${db.slots.length + 1}`;
        db.slots.push({ id, doctor, clinic, startTime: start.toISOString(), endTime: end.toISOString(), createdAt: now, updatedAt: now });
      }
    }
  }
}

module.exports = { db, newId, seed, publicUser };
