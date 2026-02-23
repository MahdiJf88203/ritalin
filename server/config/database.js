const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Get database path from environment or use default
const dbPath = process.env.DB_PATH || path.join(__dirname, '../../db/database.sqlite');
const dbDir = path.dirname(dbPath);

// Create directory if it doesn't exist
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Create database connection
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Enable WAL mode for better concurrency
db.pragma('journal_mode = WAL');

function ensureSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id VARCHAR(50) UNIQUE NOT NULL,
      first_name VARCHAR(100) NOT NULL,
      last_name VARCHAR(100) NOT NULL,
      phone_number VARCHAR(20) NOT NULL,
      national_id VARCHAR(20) UNIQUE NOT NULL,
      medication TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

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
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL COLLATE NOCASE,
      email TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'staff',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Create customers table for chat authentication
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone_number VARCHAR(20) UNIQUE NOT NULL,
      email TEXT UNIQUE COLLATE NOCASE,
      password TEXT NOT NULL,
      first_name VARCHAR(100),
      last_name VARCHAR(100),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone_number);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);`);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_patients_national_id ON patients(national_id);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_patients_patient_id ON patients(patient_id);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_documents_patient_id ON documents(patient_id);`);

  // Create conversations table
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id VARCHAR(100) NOT NULL,
      customer_name VARCHAR(200),
      customer_phone VARCHAR(20),
      customer_email VARCHAR(200),
      assigned_operator_id INTEGER,
      status TEXT DEFAULT 'open' CHECK(status IN ('open', 'assigned', 'closed', 'waiting')),
      priority TEXT DEFAULT 'normal' CHECK(priority IN ('low', 'normal', 'high', 'urgent')),
      last_message_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assigned_operator_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // Create messages table
  db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      sender_type TEXT NOT NULL CHECK(sender_type IN ('customer', 'operator', 'bot')),
      sender_id INTEGER,
      sender_name VARCHAR(200),
      message_text TEXT,
      message_type TEXT DEFAULT 'text' CHECK(message_type IN ('text', 'image', 'file', 'audio', 'system')),
      status TEXT DEFAULT 'sent' CHECK(status IN ('sent', 'delivered', 'seen')),
      is_read BOOLEAN DEFAULT 0,
      read_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // Create chat_attachments table
  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT,
      file_size INTEGER,
      mime_type TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
    )
  `);

  // Create canned_responses table
  db.exec(`
    CREATE TABLE IF NOT EXISTS canned_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title VARCHAR(200) NOT NULL,
      content TEXT NOT NULL,
      category VARCHAR(100),
      created_by INTEGER,
      usage_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // Create tickets table
  db.exec(`
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER,
      customer_id VARCHAR(100) NOT NULL,
      customer_name VARCHAR(200),
      customer_phone VARCHAR(20),
      customer_email VARCHAR(200),
      subject VARCHAR(500) NOT NULL,
      description TEXT NOT NULL,
      status TEXT DEFAULT 'open' CHECK(status IN ('open', 'in_progress', 'resolved', 'closed')),
      priority TEXT DEFAULT 'normal' CHECK(priority IN ('low', 'normal', 'high', 'urgent')),
      assigned_operator_id INTEGER,
      resolved_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
      FOREIGN KEY (assigned_operator_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // Create operator_status table
  db.exec(`
    CREATE TABLE IF NOT EXISTS operator_status (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operator_id INTEGER NOT NULL UNIQUE,
      is_online BOOLEAN DEFAULT 0,
      last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
      active_conversations INTEGER DEFAULT 0,
      FOREIGN KEY (operator_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create typing_indicators table
  db.exec(`
    CREATE TABLE IF NOT EXISTS typing_indicators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      user_id INTEGER,
      user_type TEXT NOT NULL CHECK(user_type IN ('customer', 'operator')),
      is_typing BOOLEAN DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create indexes for chat tables
  db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_customer_id ON conversations(customer_id);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_assigned_operator ON conversations(assigned_operator_id);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tickets_customer_id ON tickets(customer_id);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_operator_status_operator_id ON operator_status(operator_id);`);

  // Update users table to add chat-related fields if they don't exist
  try {
    db.exec(`ALTER TABLE users ADD COLUMN operator_role TEXT DEFAULT 'support' CHECK(operator_role IN ('admin', 'support', 'viewer'));`);
  } catch (e) {
    if (!e.message.includes('duplicate column') && !e.message.includes('no such column')) {
      // Ignore if column already exists
    }
  }

  try {
    db.exec(`ALTER TABLE users ADD COLUMN max_conversations INTEGER DEFAULT 5;`);
  } catch (e) {
    if (!e.message.includes('duplicate column') && !e.message.includes('no such column')) {
      // Ignore if column already exists
    }
  }

  // Update patients table to add medication field if it doesn't exist
  try {
    db.exec(`ALTER TABLE patients ADD COLUMN medication TEXT;`);
  } catch (e) {
    if (!e.message.includes('duplicate column') && !e.message.includes('no such column')) {
      // Ignore if column already exists
    }
  }

  const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!adminExists) {
    const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
    const hashedPassword = bcrypt.hashSync(defaultPassword, 10);
    db.prepare(
      `INSERT INTO users (username, email, password, role)
       VALUES (?, ?, ?, ?)`
    ).run('admin', 'admin@ritalin.com', hashedPassword, 'admin');
    console.log('Default admin user ensured (username=admin).');
  }
}

ensureSchema();

// Convert PostgreSQL syntax to SQLite
function convertSQL(sql) {
  // Convert ILIKE to LIKE (SQLite doesn't support ILIKE, but LIKE is case-insensitive with COLLATE NOCASE)
  let converted = sql.replace(/ILIKE/gi, 'LIKE');
  
  // Convert PostgreSQL parameter syntax ($1, $2, ...) to SQLite (?)
  // We need to map parameters correctly
  const paramMatches = [];
  converted = converted.replace(/\$(\d+)/g, (match, num) => {
    paramMatches.push(parseInt(num));
    return '?';
  });
  
  return { sql: converted, paramOrder: paramMatches };
}

// Reorder params based on parameter order
function reorderParams(paramOrder, params) {
  if (paramOrder.length === 0) return params;
  return paramOrder.map(index => params[index - 1]);
}

// Async wrapper for queries (for compatibility with existing code)
async function query(sql, params = []) {
  try {
    const { sql: convertedSQL, paramOrder } = convertSQL(sql);
    const reorderedParams = reorderParams(paramOrder, params);
    const stmt = db.prepare(convertedSQL);
    
    const upperSQL = sql.trim().toUpperCase();
    
    if (upperSQL.startsWith('SELECT') || upperSQL.startsWith('WITH')) {
      const rows = stmt.all(reorderedParams);
      return { rows };
    } else if (upperSQL.includes('RETURNING')) {
      // Handle RETURNING clause - SQLite only supports RETURNING on INSERT (SQLite 3.35+)
      // For UPDATE with RETURNING, we execute update but can't return rows directly
      if (upperSQL.startsWith('UPDATE')) {
        // For UPDATE with RETURNING, just execute the update
        // Caller should SELECT separately to get updated row
        const result = stmt.run(reorderedParams);
        return { rows: [], rowCount: result.changes };
      } else {
        // For INSERT with RETURNING
        const result = stmt.run(reorderedParams);
        if (result.lastInsertRowid) {
          // Extract table name from INSERT statement
          const tableMatch = sql.match(/INSERT\s+INTO\s+(\w+)/i);
          if (tableMatch) {
            const tableName = tableMatch[1];
            const selectStmt = db.prepare(`SELECT * FROM ${tableName} WHERE id = ?`);
            const row = selectStmt.get(result.lastInsertRowid);
            return { rows: row ? [row] : [], rowCount: result.changes };
          }
          return { rows: [{ id: result.lastInsertRowid }], rowCount: result.changes };
        }
        return { rows: [], rowCount: result.changes };
      }
    } else {
      // INSERT, UPDATE, DELETE
      const result = stmt.run(reorderedParams);
      return { 
        rows: result.lastInsertRowid ? [{ id: result.lastInsertRowid, changes: result.changes }] : [],
        rowCount: result.changes 
      };
    }
  } catch (error) {
    throw error;
  }
}

// Transaction wrapper - better-sqlite3 transactions are synchronous
function transaction(callback) {
  // Create a transaction function
  const txFunc = db.transaction((txDb) => {
    // Create query function that uses the transaction database
    const txQuery = (sql, params = []) => {
      try {
        const { sql: convertedSQL, paramOrder } = convertSQL(sql);
        const reorderedParams = reorderParams(paramOrder, params);
        const stmt = txDb.prepare(convertedSQL);
        
        const upperSQL = sql.trim().toUpperCase();
        
        if (upperSQL.startsWith('SELECT') || upperSQL.startsWith('WITH')) {
          const rows = stmt.all(reorderedParams);
          return { rows };
        } else if (upperSQL.includes('RETURNING')) {
          if (upperSQL.startsWith('UPDATE')) {
            const result = stmt.run(reorderedParams);
            return { rows: [], rowCount: result.changes };
          } else {
            const result = stmt.run(reorderedParams);
            if (result.lastInsertRowid) {
              const tableMatch = sql.match(/INSERT\s+INTO\s+(\w+)/i);
              if (tableMatch) {
                const tableName = tableMatch[1];
                const selectStmt = txDb.prepare(`SELECT * FROM ${tableName} WHERE id = ?`);
                const row = selectStmt.get(result.lastInsertRowid);
                return { rows: row ? [row] : [], rowCount: result.changes };
              }
              return { rows: [{ id: result.lastInsertRowid }], rowCount: result.changes };
            }
            return { rows: [], rowCount: result.changes };
          }
        } else {
          const result = stmt.run(reorderedParams);
          return { 
            rows: result.lastInsertRowid ? [{ id: result.lastInsertRowid }] : [],
            rowCount: result.changes 
          };
        }
      } catch (error) {
        throw error;
      }
    };
    
    // Call the user's callback with the transaction query function
    return callback({ query: txQuery });
  });
  
  // Execute the transaction and return a promise
  try {
    const result = txFunc();
    return Promise.resolve(result);
  } catch (error) {
    return Promise.reject(error);
  }
}

// Create pool-like interface
const pool = {
  query,
  transaction,
  connect: async () => {
    return {
      query,
      release: () => {}
    };
  }
};

module.exports = pool;
