const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function createDatabase() {
  try {
    // Get database path from environment or use default
    const dbPath = process.env.DB_PATH || path.join(__dirname, '../../db/database.sqlite');
    const dbDir = path.dirname(dbPath);

    // Create directory if it doesn't exist
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
      console.log(`Created database directory: ${dbDir}`);
    }

    // Create or open database
    const db = new Database(dbPath);
    console.log(`Database opened: ${dbPath}`);

    // Enable foreign keys
    db.pragma('foreign_keys = ON');
    
    // Enable WAL mode for better concurrency
    db.pragma('journal_mode = WAL');

    // Create patients table
    db.exec(`
      CREATE TABLE IF NOT EXISTS patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id VARCHAR(50) UNIQUE NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        phone_number VARCHAR(20) NOT NULL,
        national_id VARCHAR(20) UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('Patients table created/verified');

    // Create documents table
    db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL,
        file_name TEXT NOT NULL,
        file_path TEXT NOT NULL,
        file_type TEXT,
        file_size INTEGER,
        document_type TEXT,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
      )
    `);
    console.log('Documents table created/verified');

    // Create users table (for staff)
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL COLLATE NOCASE,
        email TEXT UNIQUE NOT NULL COLLATE NOCASE,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'staff',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('Users table created/verified');

    // Create indexes
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_patients_national_id ON patients(national_id);
    `);
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_patients_patient_id ON patients(patient_id);
    `);
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_documents_patient_id ON documents(patient_id);
    `);
    console.log('Indexes created/verified');

    // Create default admin user (password: admin123)
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');

    if (!adminExists) {
      db.prepare(
        `INSERT INTO users (username, email, password, role) 
         VALUES (?, ?, ?, ?)`
      ).run('admin', 'admin@ritalin.com', hashedPassword, 'admin');
      console.log('Default admin user created: username=admin, password=admin123');
    } else {
      console.log('Admin user already exists');
    }

    db.close();
    console.log('Database setup completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Database setup error!');
    console.error('Error message:', error.message);
    console.error('Error code:', error.code);
    
    if (error.code === 'SQLITE_CANTOPEN') {
      console.error('\n⚠️  Cannot open database file.');
      console.error('Please check:');
      console.error('  1. Database directory is writable');
      console.error('  2. DB_PATH in .env file is correct');
    } else {
      console.error('\nFull error details:');
      console.error(error);
    }
    
    process.exit(1);
  }
}

createDatabase();
