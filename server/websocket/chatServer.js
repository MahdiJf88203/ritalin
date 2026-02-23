const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');

class ChatServer {
  constructor(httpServer) {
    this.io = new Server(httpServer, {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        credentials: true,
        methods: ['GET', 'POST']
      },
      transports: ['websocket', 'polling']
    });

    this.connectedUsers = new Map(); // Map<userId, socketId>
    this.operatorSockets = new Map(); // Map<operatorId, socketId>
    this.customerSockets = new Map(); // Map<customerId, socketId>
    this.conversationRooms = new Map(); // Map<conversationId, Set<socketId>>

    this.setupMiddleware();
    this.setupEventHandlers();
  }

  setupMiddleware() {
    // Authentication middleware
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        if (!token) {
          // Allow customers without token (they'll be identified by customer_id)
          socket.userType = 'customer';
          return next();
        }

        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret-key-change-in-production');
          socket.userId = decoded.userId;
          socket.userType = 'operator';
          socket.userRole = decoded.role;
          return next();
        } catch (err) {
          // If token is invalid, treat as customer
          socket.userType = 'customer';
          return next();
        }
      } catch (error) {
        return next(new Error('Authentication error'));
      }
    });
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      console.log(`Client connected: ${socket.id}`);

      // Handle customer connection
      socket.on('customer:connect', async (data) => {
        const { customerId, customerName, customerPhone, customerEmail } = data;
        
        if (!customerId) {
          socket.emit('error', { message: 'Customer ID is required' });
          return;
        }

        socket.customerId = customerId;
        socket.customerName = customerName;
        socket.customerPhone = customerPhone;
        socket.customerEmail = customerEmail;
        socket.userType = 'customer';

        this.customerSockets.set(customerId, socket.id);
        this.connectedUsers.set(socket.id, { type: 'customer', id: customerId });

        // Find or create conversation
        const conversation = await this.findOrCreateConversation({
          customerId,
          customerName,
          customerPhone,
          customerEmail
        });

        socket.conversationId = conversation.id;
        socket.join(`conversation:${conversation.id}`);
        this.addToConversationRoom(conversation.id, socket.id);

        // Load all previous conversations for this customer
        const previousConversations = await pool.query(
          `SELECT id, status, created_at, last_message_at,
           (SELECT COUNT(*) FROM messages WHERE conversation_id = conversations.id) as message_count
           FROM conversations 
           WHERE customer_id = ? 
           ORDER BY created_at DESC`,
          [customerId]
        );

        socket.emit('customer:connected', {
          conversationId: conversation.id,
          status: conversation.status,
          previousConversations: previousConversations.rows
        });

        // Notify operators about new customer
        this.io.to('operators').emit('customer:online', {
          customerId,
          customerName,
          conversationId: conversation.id
        });
      });

      // Handle operator connection
      socket.on('operator:connect', async () => {
        if (socket.userType !== 'operator' || !socket.userId) {
          socket.emit('error', { message: 'Unauthorized' });
          return;
        }

        socket.join('operators');
        this.operatorSockets.set(socket.userId, socket.id);
        this.connectedUsers.set(socket.id, { type: 'operator', id: socket.userId });

        // Update operator status
        await this.updateOperatorStatus(socket.userId, true);

        // Get operator info
        const operatorInfo = await pool.query(
          'SELECT id, username, email, role, operator_role FROM users WHERE id = ?',
          [socket.userId]
        );

        socket.emit('operator:connected', {
          operatorId: socket.userId,
          operatorInfo: operatorInfo.rows[0]
        });

        // Notify about operator online
        this.io.emit('operator:online', {
          operatorId: socket.userId,
          operatorName: operatorInfo.rows[0]?.username
        });
      });

      // Handle sending message
      socket.on('message:send', async (data) => {
        try {
          const { conversationId, messageText, messageType = 'text', attachments } = data;
          const convId = conversationId || socket.conversationId;

          if (!convId) {
            socket.emit('error', { message: 'Conversation ID is required' });
            return;
          }

          let senderId = null;
          let senderName = null;
          let senderType = 'customer';

          if (socket.userType === 'operator') {
            senderId = socket.userId;
            senderType = 'operator';
            const operatorInfo = await pool.query(
              'SELECT username FROM users WHERE id = ?',
              [socket.userId]
            );
            senderName = operatorInfo.rows[0]?.username || 'اپراتور';
          } else {
            senderType = 'customer';
            senderName = socket.customerName || 'مشتری';
          }

          // Insert message into database
          const messageResult = await pool.query(
            `INSERT INTO messages (conversation_id, sender_type, sender_id, sender_name, message_text, message_type, status)
             VALUES (?, ?, ?, ?, ?, ?, 'sent')
             RETURNING *`,
            [convId, senderType, senderId, senderName, messageText, messageType]
          );

          const message = messageResult.rows[0];

          // Handle attachments if any
          if (attachments && attachments.length > 0) {
            for (const attachment of attachments) {
              await pool.query(
                `INSERT INTO chat_attachments (message_id, file_name, file_path, file_type, file_size, mime_type)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [message.id, attachment.fileName, attachment.filePath, attachment.fileType, attachment.fileSize, attachment.mimeType]
              );
            }
          }

          // Update conversation last_message_at
          await pool.query(
            'UPDATE conversations SET last_message_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [convId]
          );

          // Broadcast message to conversation room
          this.io.to(`conversation:${convId}`).emit('message:new', {
            ...message,
            attachments: attachments || []
          });

          // If customer sent message and no operator assigned, notify operators
          if (senderType === 'customer') {
            const conversation = await pool.query(
              'SELECT assigned_operator_id, status FROM conversations WHERE id = ?',
              [convId]
            );
            
            if (!conversation.rows[0]?.assigned_operator_id) {
              // Notify operators about new message
              this.io.to('operators').emit('conversation:new_message', {
                conversationId: convId,
                customerId: socket.customerId,
                customerName: socket.customerName,
                message: messageText
              });
            }
          }
        } catch (error) {
          console.error('Error sending message:', error);
          socket.emit('error', { message: 'Failed to send message' });
        }
      });

      // Handle typing indicator
      socket.on('typing:start', async (data) => {
        const { conversationId } = data;
        const convId = conversationId || socket.conversationId;

        if (!convId) return;

        const typingData = {
          conversationId: convId,
          userId: socket.userId || socket.customerId,
          userType: socket.userType,
          isTyping: true
        };

        // Update typing indicator in database
        await this.updateTypingIndicator(convId, typingData.userId, typingData.userType, true);

        // Broadcast to conversation room (except sender)
        socket.to(`conversation:${convId}`).emit('typing:status', typingData);
      });

      socket.on('typing:stop', async (data) => {
        const { conversationId } = data;
        const convId = conversationId || socket.conversationId;

        if (!convId) return;

        const typingData = {
          conversationId: convId,
          userId: socket.userId || socket.customerId,
          userType: socket.userType,
          isTyping: false
        };

        await this.updateTypingIndicator(convId, typingData.userId, typingData.userType, false);
        socket.to(`conversation:${convId}`).emit('typing:status', typingData);
      });

      // Handle message read status
      socket.on('message:read', async (data) => {
        const { messageIds, conversationId } = data;
        const convId = conversationId || socket.conversationId;

        if (!convId || !messageIds || messageIds.length === 0) return;

        // Update messages as read
        const placeholders = messageIds.map(() => '?').join(',');
        await pool.query(
          `UPDATE messages SET is_read = 1, read_at = CURRENT_TIMESTAMP, status = 'seen'
           WHERE id IN (${placeholders}) AND conversation_id = ?`,
          [...messageIds, convId]
        );

        // Notify sender
        this.io.to(`conversation:${convId}`).emit('message:read_status', {
          messageIds,
          readBy: socket.userId || socket.customerId,
          readAt: new Date().toISOString()
        });
      });

      // Handle operator assigning conversation
      socket.on('conversation:assign', async (data) => {
        if (socket.userType !== 'operator') {
          socket.emit('error', { message: 'Unauthorized' });
          return;
        }

        const { conversationId, operatorId } = data;
        const assignToOperatorId = operatorId || socket.userId;

        await pool.query(
          'UPDATE conversations SET assigned_operator_id = ?, status = ? WHERE id = ?',
          [assignToOperatorId, 'assigned', conversationId]
        );

        // Join operator to conversation room
        const operatorSocketId = this.operatorSockets.get(assignToOperatorId);
        if (operatorSocketId) {
          const operatorSocket = this.io.sockets.sockets.get(operatorSocketId);
          if (operatorSocket) {
            operatorSocket.join(`conversation:${conversationId}`);
            this.addToConversationRoom(conversationId, operatorSocketId);
          }
        }

        this.io.to(`conversation:${conversationId}`).emit('conversation:assigned', {
          conversationId,
          operatorId: assignToOperatorId
        });
      });

      // Handle disconnect
      socket.on('disconnect', async () => {
        console.log(`Client disconnected: ${socket.id}`);

        if (socket.userType === 'operator' && socket.userId) {
          this.operatorSockets.delete(socket.userId);
          await this.updateOperatorStatus(socket.userId, false);
          this.io.emit('operator:offline', { operatorId: socket.userId });
        } else if (socket.customerId) {
          this.customerSockets.delete(socket.customerId);
          this.io.to('operators').emit('customer:offline', {
            customerId: socket.customerId
          });
        }

        if (socket.conversationId) {
          this.removeFromConversationRoom(socket.conversationId, socket.id);
        }

        this.connectedUsers.delete(socket.id);
      });
    });
  }

  async findOrCreateConversation({ customerId, customerName, customerPhone, customerEmail }) {
    // Use phone number as the primary customer identifier
    const customerIdentifier = customerPhone || customerId;
    
    // Try to find existing open conversation
    const existing = await pool.query(
      `SELECT * FROM conversations 
       WHERE customer_id = ? AND status IN ('open', 'assigned', 'waiting')
       ORDER BY created_at DESC LIMIT 1`,
      [customerIdentifier]
    );

    if (existing.rows.length > 0) {
      return existing.rows[0];
    }

    // Create new conversation
    const result = await pool.query(
      `INSERT INTO conversations (customer_id, customer_name, customer_phone, customer_email, status)
       VALUES (?, ?, ?, ?, 'open')
       RETURNING *`,
      [customerIdentifier, customerName, customerPhone, customerEmail]
    );

    return result.rows[0];
  }

  async updateOperatorStatus(operatorId, isOnline) {
    const existing = await pool.query(
      'SELECT id FROM operator_status WHERE operator_id = ?',
      [operatorId]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        'UPDATE operator_status SET is_online = ?, last_seen = CURRENT_TIMESTAMP WHERE operator_id = ?',
        [isOnline ? 1 : 0, operatorId]
      );
    } else {
      await pool.query(
        'INSERT INTO operator_status (operator_id, is_online, last_seen) VALUES (?, ?, CURRENT_TIMESTAMP)',
        [operatorId, isOnline ? 1 : 0]
      );
    }
  }

  async updateTypingIndicator(conversationId, userId, userType, isTyping) {
    const existing = await pool.query(
      'SELECT id FROM typing_indicators WHERE conversation_id = ? AND user_id = ? AND user_type = ?',
      [conversationId, userId, userType]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        'UPDATE typing_indicators SET is_typing = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [isTyping ? 1 : 0, existing.rows[0].id]
      );
    } else {
      await pool.query(
        'INSERT INTO typing_indicators (conversation_id, user_id, user_type, is_typing) VALUES (?, ?, ?, ?)',
        [conversationId, userId, userType, isTyping ? 1 : 0]
      );
    }
  }

  addToConversationRoom(conversationId, socketId) {
    if (!this.conversationRooms.has(conversationId)) {
      this.conversationRooms.set(conversationId, new Set());
    }
    this.conversationRooms.get(conversationId).add(socketId);
  }

  removeFromConversationRoom(conversationId, socketId) {
    if (this.conversationRooms.has(conversationId)) {
      this.conversationRooms.get(conversationId).delete(socketId);
      if (this.conversationRooms.get(conversationId).size === 0) {
        this.conversationRooms.delete(conversationId);
      }
    }
  }

  getIO() {
    return this.io;
  }
}

module.exports = ChatServer;

