const express = require('express');
const router = express.Router();
const {
  getDocument,
  uploadDocument,
  deleteDocument
} = require('../controllers/documentController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Get document file (staff only)
router.get('/:id',
  authenticate,
  authorize('admin', 'staff'),
  getDocument
);

// Upload document (staff only)
router.post('/upload',
  authenticate,
  authorize('admin', 'staff'),
  upload.array('documents', 10),
  uploadDocument
);

// Delete document (admin only)
router.delete('/:id',
  authenticate,
  authorize('admin'),
  deleteDocument
);

module.exports = router;

