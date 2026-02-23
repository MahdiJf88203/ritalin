const fs = require('fs');
const path = require('path');

// Backup SQLite database
async function backupDatabase() {
  return new Promise((resolve, reject) => {
    try {
      const backupDir = path.join(__dirname, '../../backups');
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const dbPath = process.env.DB_PATH || path.join(__dirname, '../../db/database.sqlite');
      const backupFile = path.join(backupDir, `db_backup_${timestamp}.sqlite`);

      // Copy database file
      if (fs.existsSync(dbPath)) {
        fs.copyFileSync(dbPath, backupFile);
        console.log(`Database backup created: ${backupFile}`);
        resolve(backupFile);
      } else {
        console.log('Database file does not exist');
        resolve(null);
      }
    } catch (error) {
      console.error('Database backup error:', error);
      reject(error);
    }
  });
}

// Backup uploads directory
function backupUploads() {
  return new Promise((resolve, reject) => {
    try {
      const backupDir = path.join(__dirname, '../../backups');
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const uploadsBackupDir = path.join(backupDir, `uploads_backup_${timestamp}`);

      const uploadsDir = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads');

      if (!fs.existsSync(uploadsDir)) {
        console.log('Uploads directory does not exist');
        resolve(null);
        return;
      }

      // Copy directory recursively
      function copyRecursiveSync(src, dest) {
        const exists = fs.existsSync(src);
        const stats = exists && fs.statSync(src);
        const isDirectory = exists && stats.isDirectory();
        
        if (isDirectory) {
          if (!fs.existsSync(dest)) {
            fs.mkdirSync(dest, { recursive: true });
          }
          fs.readdirSync(src).forEach(childItemName => {
            copyRecursiveSync(
              path.join(src, childItemName),
              path.join(dest, childItemName)
            );
          });
        } else {
          fs.copyFileSync(src, dest);
        }
      }

      copyRecursiveSync(uploadsDir, uploadsBackupDir);
      console.log(`Uploads backup created: ${uploadsBackupDir}`);
      resolve(uploadsBackupDir);
    } catch (error) {
      console.error('Uploads backup error:', error);
      reject(error);
    }
  });
}

// Run full backup
async function runBackup() {
  try {
    console.log('Starting backup...');
    await backupDatabase();
    await backupUploads();
    console.log('Backup completed successfully');
  } catch (error) {
    console.error('Backup failed:', error);
  }
}

module.exports = {
  backupDatabase,
  backupUploads,
  runBackup
};
