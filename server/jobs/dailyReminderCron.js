const cron = require('node-cron');
const { runDailyRemindersAllUsers } = require('../services/syncService');

let cronInitialized = false;

function initDailyReminderCron() {
  if (cronInitialized) return;
  cronInitialized = true;

  // Chạy hằng ngày lúc 00:00 (giờ Việt Nam)
  cron.schedule(
    '0 0 * * *',
    () => {
      runDailyRemindersAllUsers('Cron 00:00').catch((err) => {
        console.error('Cron 00:00 failed:', err);
      });
    },
    { timezone: 'Asia/Ho_Chi_Minh' }
  );

  // Chạy hằng ngày lúc 06:00 (giờ Việt Nam)
  cron.schedule(
    '0 6 * * *',
    () => {
      runDailyRemindersAllUsers('Cron 06:00').catch((err) => {
        console.error('Cron 06:00 failed:', err);
      });
    },
    { timezone: 'Asia/Ho_Chi_Minh' }
  );
}

module.exports = {
  initDailyReminderCron,
};
