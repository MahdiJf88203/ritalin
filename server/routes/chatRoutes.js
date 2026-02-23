const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { authenticate } = require('../middleware/auth');
const { uploadSingle } = require('../middleware/chatUpload');

// Public routes (for customers)
router.get('/conversations/:id/messages', chatController.getMessages);
router.get('/conversations/:id', chatController.getConversation);
router.get('/customer/:customerId/history', chatController.getCustomerHistory);

// Protected routes (for operators/admins)
router.get('/conversations', authenticate, chatController.getConversations);
router.post('/conversations/:id/assign', authenticate, chatController.assignConversation);
router.post('/conversations/:id/transfer', authenticate, chatController.transferConversation);
router.post('/conversations/:id/close', authenticate, chatController.closeConversation);

router.get('/operators', authenticate, chatController.getOperators);

router.get('/canned-responses', authenticate, chatController.getCannedResponses);
router.post('/canned-responses', authenticate, chatController.createCannedResponse);
router.put('/canned-responses/:id', authenticate, chatController.updateCannedResponse);
router.delete('/canned-responses/:id', authenticate, chatController.deleteCannedResponse);

router.get('/tickets', authenticate, chatController.getTickets);
router.post('/tickets', chatController.createTicket);

router.get('/analytics', authenticate, chatController.getAnalytics);
router.get('/search', authenticate, chatController.searchChatHistory);
router.get('/conversations/:id/download/:format', authenticate, chatController.downloadChatHistory);

// Upload file for chat
router.post('/upload', uploadSingle, chatController.uploadFile);

module.exports = router;

