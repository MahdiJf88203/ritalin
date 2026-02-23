const express = require('express');
const router = express.Router();
const {
  registerPatient,
  getAllPatients,
  getPatientById,
  updatePatient,
  deletePatient
} = require('../controllers/patientController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { body } = require('express-validator');

// Register patient (public)
router.post('/register',
  upload.array('documents', 10),
  [
    body('firstName').notEmpty().withMessage('نام الزامی است'),
    body('lastName').notEmpty().withMessage('نام خانوادگی الزامی است'),
    body('phoneNumber').notEmpty().withMessage('شماره همراه الزامی است'),
    body('nationalId').notEmpty().withMessage('کد ملی الزامی است')
  ],
  registerPatient
);

// Get all patients (staff only)
router.get('/',
  authenticate,
  authorize('admin', 'staff'),
  getAllPatients
);

// Get patient by ID (staff only)
router.get('/:id',
  authenticate,
  authorize('admin', 'staff'),
  getPatientById
);

// Update patient (staff only)
router.put('/:id',
  authenticate,
  authorize('admin', 'staff'),
  [
    body('firstName').optional().notEmpty().withMessage('نام الزامی است'),
    body('lastName').optional().notEmpty().withMessage('نام خانوادگی الزامی است'),
    body('phoneNumber').optional().notEmpty().withMessage('شماره همراه الزامی است')
  ],
  updatePatient
);

// Delete patient (admin only)
router.delete('/:id',
  authenticate,
  authorize('admin'),
  deletePatient
);

module.exports = router;

