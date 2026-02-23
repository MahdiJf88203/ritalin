const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

async function createChatTables() {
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
    console.log('Conversations table created/verified');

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
    console.log('Messages table created/verified');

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
    console.log('Chat attachments table created/verified');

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
    console.log('Canned responses table created/verified');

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
    console.log('Tickets table created/verified');

    // Create operator_status table (for tracking online/offline status)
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
    console.log('Operator status table created/verified');

    // Create typing_indicators table (for real-time typing status)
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
    console.log('Typing indicators table created/verified');

    // Create indexes
    db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_customer_id ON conversations(customer_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_assigned_operator ON conversations(assigned_operator_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_tickets_customer_id ON tickets(customer_id);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_operator_status_operator_id ON operator_status(operator_id);`);
    console.log('Indexes created/verified');

    // Update users table to add chat-related fields if they don't exist
    try {
      db.exec(`ALTER TABLE users ADD COLUMN operator_role TEXT DEFAULT 'support' CHECK(operator_role IN ('admin', 'support', 'viewer'));`);
      console.log('Added operator_role column to users table');
    } catch (e) {
      if (!e.message.includes('duplicate column')) {
        throw e;
      }
    }

    try {
      db.exec(`ALTER TABLE users ADD COLUMN max_conversations INTEGER DEFAULT 5;`);
      console.log('Added max_conversations column to users table');
    } catch (e) {
      if (!e.message.includes('duplicate column')) {
        throw e;
      }
    }

    db.close();
    console.log('Chat tables setup completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Chat tables setup error!');
    console.error('Error message:', error.message);
    console.error('Error code:', error.code);
    console.error('Full error details:', error);
    process.exit(1);
  }
}

createChatTables();

