// This file is kept for backward compatibility
// Use createDatabase.js instead for SQLite setup
console.log('Note: For SQLite, use "npm run setup-db" instead of "npm run migrate"');
console.log('Running setup-db...');
require('./createDatabase');
