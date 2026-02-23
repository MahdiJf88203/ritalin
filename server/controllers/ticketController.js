const pool = require('../config/database');

// Create ticket from offline conversation
exports.createTicketFromConversation = async (conversationId) => {
  try {
    const conversation = await pool.query(
      'SELECT * FROM conversations WHERE id = ?',
      [conversationId]
    );

    if (conversation.rows.length === 0) {
      throw new Error('Conversation not found');
    }

    const conv = conversation.rows[0];

    // Get last message as description
    const lastMessage = await pool.query(
      'SELECT message_text FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1',
      [conversationId]
    );

    const description = lastMessage.rows[0]?.message_text || 'مکالمه بدون پیام';

    // Create ticket
    const result = await pool.query(
      `INSERT INTO tickets (conversation_id, customer_id, customer_name, customer_phone, customer_email, subject, description, priority, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')
       RETURNING *`,
      [
        conversationId,
        conv.customer_id,
        conv.customer_name,
        conv.customer_phone,
        conv.customer_email,
        `تیکت از مکالمه ${conversationId}`,
        description,
        'normal'
      ]
    );

    // Update conversation status
    await pool.query(
      'UPDATE conversations SET status = ? WHERE id = ?',
      ['waiting', conversationId]
    );

    return result.rows[0];
  } catch (error) {
    console.error('Error creating ticket from conversation:', error);
    throw error;
  }
};

// Auto-create tickets for offline customers
exports.autoCreateTicketsForOffline = async () => {
  try {
    // Find conversations with no operator assigned and last message from customer more than 5 minutes ago
    const conversations = await pool.query(
      `SELECT c.*, 
       (SELECT MAX(created_at) FROM messages WHERE conversation_id = c.id AND sender_type = 'customer') as last_customer_message
       FROM conversations c
       WHERE c.status = 'open'
       AND c.assigned_operator_id IS NULL
       AND (SELECT MAX(created_at) FROM messages WHERE conversation_id = c.id AND sender_type = 'customer') < datetime('now', '-5 minutes')
       AND NOT EXISTS (SELECT 1 FROM tickets WHERE conversation_id = c.id)`
    );

    const createdTickets = [];

    for (const conv of conversations.rows) {
      try {
        const ticket = await this.createTicketFromConversation(conv.id);
        createdTickets.push(ticket);
      } catch (error) {
        console.error(`Error creating ticket for conversation ${conv.id}:`, error);
      }
    }

    return createdTickets;
  } catch (error) {
    console.error('Error auto-creating tickets:', error);
    throw error;
  }
};

module.exports = exports;

