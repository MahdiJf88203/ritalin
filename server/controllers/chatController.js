const pool = require('../config/database');
const path = require('path');

// Get all conversations (for operators)
exports.getConversations = async (req, res) => {
  try {
    const { status, assignedTo, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM conversations WHERE 1=1';
    const params = [];

    if (status) {
      // Support multiple statuses separated by comma
      const statuses = status.split(',').map(s => s.trim()).filter(s => s);
      if (statuses.length > 0) {
        const placeholders = statuses.map(() => '?').join(',');
        query += ` AND status IN (${placeholders})`;
        params.push(...statuses);
      }
    }

    if (assignedTo) {
      query += ' AND assigned_operator_id = ?';
      params.push(assignedTo);
    }

    query += ' ORDER BY last_message_at DESC, created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM conversations WHERE 1=1';
    const countParams = [];
    if (status) {
      const statuses = status.split(',').map(s => s.trim()).filter(s => s);
      if (statuses.length > 0) {
        const placeholders = statuses.map(() => '?').join(',');
        countQuery += ` AND status IN (${placeholders})`;
        countParams.push(...statuses);
      }
    }
    if (assignedTo) {
      countQuery += ' AND assigned_operator_id = ?';
      countParams.push(assignedTo);
    }
    const countResult = await pool.query(countQuery, countParams);

    res.json({
      conversations: result.rows,
      total: countResult.rows[0]?.total || 0,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Error getting conversations:', error);
    res.status(500).json({ message: 'خطا در دریافت مکالمات' });
  }
};

// Get single conversation
exports.getConversation = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM conversations WHERE id = ?', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'مکالمه یافت نشد' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error getting conversation:', error);
    res.status(500).json({ message: 'خطا در دریافت مکالمه' });
  }
};

// Get customer's all conversations and messages (for customer chat history)
exports.getCustomerHistory = async (req, res) => {
  try {
    const { customerId } = req.params;
    
    // Get all conversations for this customer
    const conversations = await pool.query(
      `SELECT id, status, created_at, last_message_at, customer_name,
       (SELECT COUNT(*) FROM messages WHERE conversation_id = conversations.id) as message_count
       FROM conversations 
       WHERE customer_id = ? 
       ORDER BY created_at DESC`,
      [customerId]
    );

    // Get last 5 messages for each conversation (for preview)
    const conversationsWithMessages = await Promise.all(
      conversations.rows.map(async (conv) => {
        const messages = await pool.query(
          `SELECT * FROM messages 
           WHERE conversation_id = ? 
           ORDER BY created_at DESC 
           LIMIT 5`,
          [conv.id]
        );
        return {
          ...conv,
          recentMessages: messages.rows.reverse() // Reverse to show oldest first
        };
      })
    );

    res.json(conversationsWithMessages);
  } catch (error) {
    console.error('Error getting customer history:', error);
    res.status(500).json({ message: 'خطا در دریافت تاریخچه چت' });
  }
};

// Get messages for a conversation
exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    const messages = await pool.query(
      `SELECT m.*, 
       (SELECT json_group_array(json_object(
         'id', a.id,
         'fileName', a.file_name,
         'filePath', a.file_path,
         'fileType', a.file_type,
         'fileSize', a.file_size,
         'mimeType', a.mime_type
       )) FROM chat_attachments a WHERE a.message_id = m.id) as attachments
       FROM messages m
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC
       LIMIT ? OFFSET ?`,
      [conversationId, parseInt(limit), offset]
    );

    // Parse attachments JSON
    const parsedMessages = messages.rows.map(msg => ({
      ...msg,
      attachments: msg.attachments ? JSON.parse(msg.attachments) : []
    }));

    res.json(parsedMessages);
  } catch (error) {
    console.error('Error getting messages:', error);
    res.status(500).json({ message: 'خطا در دریافت پیام‌ها' });
  }
};

// Assign conversation to operator
exports.assignConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { operatorId } = req.body;

    await pool.query(
      'UPDATE conversations SET assigned_operator_id = ?, status = ? WHERE id = ?',
      [operatorId, 'assigned', conversationId]
    );

    res.json({ message: 'مکالمه با موفقیت اختصاص داده شد' });
  } catch (error) {
    console.error('Error assigning conversation:', error);
    res.status(500).json({ message: 'خطا در اختصاص مکالمه' });
  }
};

// Transfer conversation
exports.transferConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { newOperatorId } = req.body;

    await pool.query(
      'UPDATE conversations SET assigned_operator_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newOperatorId, conversationId]
    );

    res.json({ message: 'مکالمه با موفقیت منتقل شد' });
  } catch (error) {
    console.error('Error transferring conversation:', error);
    res.status(500).json({ message: 'خطا در انتقال مکالمه' });
  }
};

// Close conversation
exports.closeConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    await pool.query(
      'UPDATE conversations SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ['closed', conversationId]
    );

    res.json({ message: 'مکالمه بسته شد' });
  } catch (error) {
    console.error('Error closing conversation:', error);
    res.status(500).json({ message: 'خطا در بستن مکالمه' });
  }
};

// Get operators
exports.getOperators = async (req, res) => {
  try {
    const operators = await pool.query(
      `SELECT u.id, u.username, u.email, u.role, u.operator_role,
       COALESCE(os.is_online, 0) as is_online,
       os.last_seen,
       os.active_conversations,
       (SELECT COUNT(*) FROM conversations WHERE assigned_operator_id = u.id AND status IN ('open', 'assigned')) as assigned_conversations
       FROM users u
       LEFT JOIN operator_status os ON u.id = os.operator_id
       WHERE u.role IN ('admin', 'staff') OR u.operator_role IS NOT NULL
       ORDER BY os.is_online DESC, u.username`
    );

    res.json(operators.rows);
  } catch (error) {
    console.error('Error getting operators:', error);
    res.status(500).json({ message: 'خطا در دریافت اپراتورها' });
  }
};

// Get canned responses
exports.getCannedResponses = async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT * FROM canned_responses WHERE 1=1';
    const params = [];

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    query += ' ORDER BY category, title';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error getting canned responses:', error);
    res.status(500).json({ message: 'خطا در دریافت پاسخ‌های پیش‌فرض' });
  }
};

// Create canned response
exports.createCannedResponse = async (req, res) => {
  try {
    const { title, content, category } = req.body;
    const createdBy = req.user?.userId;

    const result = await pool.query(
      `INSERT INTO canned_responses (title, content, category, created_by)
       VALUES (?, ?, ?, ?)
       RETURNING *`,
      [title, content, category, createdBy]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating canned response:', error);
    res.status(500).json({ message: 'خطا در ایجاد پاسخ پیش‌فرض' });
  }
};

// Update canned response
exports.updateCannedResponse = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, category } = req.body;

    await pool.query(
      'UPDATE canned_responses SET title = ?, content = ?, category = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [title, content, category, id]
    );

    const result = await pool.query('SELECT * FROM canned_responses WHERE id = ?', [id]);
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating canned response:', error);
    res.status(500).json({ message: 'خطا در به‌روزرسانی پاسخ پیش‌فرض' });
  }
};

// Delete canned response
exports.deleteCannedResponse = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM canned_responses WHERE id = ?', [id]);
    res.json({ message: 'پاسخ پیش‌فرض حذف شد' });
  } catch (error) {
    console.error('Error deleting canned response:', error);
    res.status(500).json({ message: 'خطا در حذف پاسخ پیش‌فرض' });
  }
};

// Get tickets
exports.getTickets = async (req, res) => {
  try {
    const { status, assignedTo, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM tickets WHERE 1=1';
    const params = [];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    if (assignedTo) {
      query += ' AND assigned_operator_id = ?';
      params.push(assignedTo);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM tickets WHERE 1=1';
    const countParams = [];
    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }
    if (assignedTo) {
      countQuery += ' AND assigned_operator_id = ?';
      countParams.push(assignedTo);
    }
    const countResult = await pool.query(countQuery, countParams);

    res.json({
      tickets: result.rows,
      total: countResult.rows[0]?.total || 0,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Error getting tickets:', error);
    res.status(500).json({ message: 'خطا در دریافت تیکت‌ها' });
  }
};

// Create ticket
exports.createTicket = async (req, res) => {
  try {
    const { conversationId, customerId, customerName, customerPhone, customerEmail, subject, description, priority } = req.body;

    const result = await pool.query(
      `INSERT INTO tickets (conversation_id, customer_id, customer_name, customer_phone, customer_email, subject, description, priority, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')
       RETURNING *`,
      [conversationId, customerId, customerName, customerPhone, customerEmail, subject, description, priority || 'normal']
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating ticket:', error);
    res.status(500).json({ message: 'خطا در ایجاد تیکت' });
  }
};

// Get analytics/dashboard data
exports.getAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let dateFilter = '';
    const params = [];

    if (startDate && endDate) {
      dateFilter = 'WHERE created_at BETWEEN ? AND ?';
      params.push(startDate, endDate);
    }

    // Total conversations today
    const todayConversations = await pool.query(
      `SELECT COUNT(*) as total FROM conversations 
       WHERE DATE(created_at) = DATE('now')`
    );

    // Total messages today
    const todayMessages = await pool.query(
      `SELECT COUNT(*) as total FROM messages 
       WHERE DATE(created_at) = DATE('now')`
    );

    // Average response time (in minutes)
    const avgResponseTime = await pool.query(
      `SELECT AVG(
        (julianday(m2.created_at) - julianday(m1.created_at)) * 24 * 60
       ) as avg_minutes
       FROM messages m1
       JOIN messages m2 ON m1.conversation_id = m2.conversation_id
       WHERE m1.sender_type = 'customer' 
       AND m2.sender_type = 'operator'
       AND m2.created_at > m1.created_at
       AND m2.id = (
         SELECT MIN(id) FROM messages 
         WHERE conversation_id = m1.conversation_id 
         AND sender_type = 'operator' 
         AND created_at > m1.created_at
       )
       ${dateFilter}`,
      params
    );

    // Customer satisfaction (if we had a rating system)
    // For now, we'll use closed conversations as a proxy
    const closedConversations = await pool.query(
      `SELECT COUNT(*) as total FROM conversations 
       WHERE status = 'closed' ${dateFilter ? 'AND ' + dateFilter.replace('WHERE', '') : ''}`,
      params
    );

    // Operator performance
    const operatorPerformance = await pool.query(
      `SELECT 
       u.id,
       u.username,
       COUNT(DISTINCT c.id) as total_conversations,
       COUNT(DISTINCT m.id) as total_messages,
       COALESCE(os.is_online, 0) as is_online
       FROM users u
       LEFT JOIN conversations c ON c.assigned_operator_id = u.id
       LEFT JOIN messages m ON m.conversation_id = c.id AND m.sender_type = 'operator'
       LEFT JOIN operator_status os ON os.operator_id = u.id
       WHERE u.role IN ('admin', 'staff') OR u.operator_role IS NOT NULL
       GROUP BY u.id, u.username, os.is_online
       ORDER BY total_conversations DESC`
    );

    res.json({
      todayConversations: todayConversations.rows[0]?.total || 0,
      todayMessages: todayMessages.rows[0]?.total || 0,
      avgResponseTime: avgResponseTime.rows[0]?.avg_minutes || 0,
      closedConversations: closedConversations.rows[0]?.total || 0,
      operatorPerformance: operatorPerformance.rows
    });
  } catch (error) {
    console.error('Error getting analytics:', error);
    res.status(500).json({ message: 'خطا در دریافت آمار' });
  }
};

// Search chat history
exports.searchChatHistory = async (req, res) => {
  try {
    const { query, conversationId, startDate, endDate } = req.query;

    let sqlQuery = `
      SELECT m.*, c.customer_name, c.customer_id
      FROM messages m
      JOIN conversations c ON m.conversation_id = c.id
      WHERE m.message_text LIKE ?
    `;
    const params = [`%${query}%`];

    if (conversationId) {
      sqlQuery += ' AND m.conversation_id = ?';
      params.push(conversationId);
    }

    if (startDate) {
      sqlQuery += ' AND DATE(m.created_at) >= ?';
      params.push(startDate);
    }

    if (endDate) {
      sqlQuery += ' AND DATE(m.created_at) <= ?';
      params.push(endDate);
    }

    sqlQuery += ' ORDER BY m.created_at DESC LIMIT 100';

    const result = await pool.query(sqlQuery, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error searching chat history:', error);
    res.status(500).json({ message: 'خطا در جستجوی تاریخچه چت' });
  }
};

// Download chat history
exports.downloadChatHistory = async (req, res) => {
  try {
    const { conversationId, format = 'json' } = req.params;

    const messages = await pool.query(
      `SELECT m.*, c.customer_name, c.customer_id, c.customer_phone
       FROM messages m
       JOIN conversations c ON m.conversation_id = c.id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC`,
      [conversationId]
    );

    const conversation = await pool.query(
      'SELECT * FROM conversations WHERE id = ?',
      [conversationId]
    );

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=chat_history_${conversationId}.json`);
      res.json({
        conversation: conversation.rows[0],
        messages: messages.rows
      });
    } else if (format === 'txt') {
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', `attachment; filename=chat_history_${conversationId}.txt`);
      
      let text = `تاریخچه چت - مکالمه شماره ${conversationId}\n`;
      text += `مشتری: ${conversation.rows[0]?.customer_name || 'نامشخص'}\n`;
      text += `شماره تماس: ${conversation.rows[0]?.customer_phone || 'نامشخص'}\n`;
      text += `تاریخ ایجاد: ${conversation.rows[0]?.created_at}\n\n`;
      text += '='.repeat(50) + '\n\n';

      messages.rows.forEach(msg => {
        text += `[${msg.created_at}] ${msg.sender_name} (${msg.sender_type}):\n`;
        text += `${msg.message_text}\n\n`;
      });

      res.send(text);
    } else {
      res.status(400).json({ message: 'فرمت نامعتبر. فرمت‌های مجاز: json, txt' });
    }
  } catch (error) {
    console.error('Error downloading chat history:', error);
    res.status(500).json({ message: 'خطا در دانلود تاریخچه چت' });
  }
};

// Upload file for chat
exports.uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'فایلی ارسال نشده است' });
    }

    const fileInfo = {
      fileName: req.file.originalname,
      filePath: `/uploads/chat/${req.file.filename}`,
      fileType: req.file.mimetype.startsWith('image/') ? 'image' :
                req.file.mimetype.startsWith('audio/') ? 'audio' : 'file',
      fileSize: req.file.size,
      mimeType: req.file.mimetype
    };

    res.json(fileInfo);
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({ message: 'خطا در آپلود فایل' });
  }
};

