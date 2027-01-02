require('dotenv').config();
const http = require('node:http');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const reputationRoutes = require('./routes/reputationRoutes');
const academicRoutes = require('./routes/academicRoutes');
const curriculumRoutes = require('./routes/curriculumRoutes');
const scheduleRoutes = require('./routes/scheduleRoutes');
const gradesRoutes = require('./routes/gradesRoutes');
const conductRoutes = require('./routes/conductRoutes');
const enrollmentRoutes = require('./routes/enrollmentRoutes');
const tuitionRoutes = require('./routes/tuitionRoutes');
const documentRoutes = require('./routes/documentRoutes');
const postRoutes = require('./routes/postRoutes');
const friendRoutes = require('./routes/friendRoutes');
const chatRoutes = require('./routes/chatRoutes');
const marketRoutes = require('./routes/marketRoutes');
const errandRoutes = require('./routes/errandRoutes');
const secondhandRoutes = require('./routes/secondhandRoutes');
const carpoolRoutes = require('./routes/carpoolRoutes');
const walletRoutes = require('./routes/walletRoutes');
const aiTutorRoutes = require('./routes/aiTutorRoutes');
const syncRoutes = require('./routes/syncRoutes');
const quizRoutes = require('./routes/quizRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { initSocketServer } = require('./socket/socketServer');
const { initDailyReminderCron } = require('./jobs/dailyReminderCron');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/reputation', reputationRoutes);
app.use('/api/academic', academicRoutes);
app.use('/api/curriculum', curriculumRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/grades', gradesRoutes);
app.use('/api/conduct', conductRoutes);
app.use('/api/enrollment', enrollmentRoutes);
app.use('/api/tuition', tuitionRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/errands', errandRoutes);
app.use('/api/secondhand', secondhandRoutes);
app.use('/api/carpool', carpoolRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/ai', aiTutorRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'UniVerse QNU Server is running' });
});

initSocketServer(server);

if (require.main === module) {
  initDailyReminderCron();
  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
