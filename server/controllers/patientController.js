const pool = require('../config/database');
const { validationResult } = require('express-validator');
const path = require('path');
const fs = require('fs');

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads');

// Generate unique patient ID based on national ID
const generatePatientId = (nationalId) => {
  return 'pat-' + nationalId;
};

// Register new patient
exports.registerPatient = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { firstName, lastName, phoneNumber, nationalId, medication } = req.body;

    // Check if patient with this national ID exists
    const existingPatient = await pool.query(
      'SELECT id, patient_id FROM patients WHERE national_id = $1',
      [nationalId]
    );

    let patientId;
    let patientRow;

    if (existingPatient.rows.length > 0) {
      // Patient exists, return existing ID
      patientRow = existingPatient.rows[0];
      patientId = patientRow.patient_id;
    } else {
      // Create new patient
      patientId = generatePatientId(nationalId);

      const result = await pool.query(
        `INSERT INTO patients (patient_id, first_name, last_name, phone_number, national_id, medication)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [patientId, firstName, lastName, phoneNumber, nationalId, medication || null]
      );

      patientRow = result.rows[0];
    }

    // Handle file uploads
    if (req.files && req.files.length > 0) {
      const documentTypes = Array.isArray(req.body.documentTypes) 
        ? req.body.documentTypes 
        : req.body.documentTypes 
          ? [req.body.documentTypes] 
          : [];
      
      // Create patient directory
      const patientDir = path.join(uploadDir, patientId);
      if (!fs.existsSync(patientDir)) {
        fs.mkdirSync(patientDir, { recursive: true });
      }

      for (let i = 0; i < req.files.length; i++) {
        const file = req.files[i];
        const documentType = documentTypes[i] || 'other';

        // Move file to patient directory
        const oldPath = file.path;
        const fileName = path.basename(file.filename);
        const newPath = path.join(patientDir, fileName);
        
        // Only move if file is in temp directory or different location
        const tempPath = path.join(uploadDir, 'temp');
        if (oldPath.includes('temp') || oldPath !== newPath) {
          if (fs.existsSync(oldPath)) {
            // Ensure target directory exists
            if (!fs.existsSync(patientDir)) {
              fs.mkdirSync(patientDir, { recursive: true });
            }
            // Move file
            if (fs.existsSync(newPath)) {
              // If file already exists, add timestamp
              const ext = path.extname(fileName);
              const name = path.basename(fileName, ext);
              const timestampedName = `${name}-${Date.now()}${ext}`;
              const finalPath = path.join(patientDir, timestampedName);
              fs.renameSync(oldPath, finalPath);
              
              // Store relative path from uploads directory
              const relativePath = path.relative(uploadDir, finalPath);
              
              await pool.query(
                `INSERT INTO documents (patient_id, file_name, file_path, file_type, file_size, document_type) 
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                  patientRow.id,
                  file.originalname,
                  relativePath,
                  file.mimetype,
                  file.size,
                  documentType
                ]
              );
            } else {
              fs.renameSync(oldPath, newPath);
              
              // Store relative path from uploads directory
              const relativePath = path.relative(uploadDir, newPath);
              
              await pool.query(
                `INSERT INTO documents (patient_id, file_name, file_path, file_type, file_size, document_type) 
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                  patientRow.id,
                  file.originalname,
                  relativePath,
                  file.mimetype,
                  file.size,
                  documentType
                ]
              );
            }
          }
        } else {
          // File is already in correct location
          // Store relative path from uploads directory
          const relativePath = path.relative(uploadDir, file.path);
          
          await pool.query(
            `INSERT INTO documents (patient_id, file_name, file_path, file_type, file_size, document_type) 
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              patientRow.id,
              file.originalname,
              relativePath,
              file.mimetype,
              file.size,
              documentType
            ]
          );
        }
      }
    }

    res.status(201).json({
      message: 'اطلاعات با موفقیت ثبت شد',
      patientId: patientId,
      patient: patientRow
    });
  } catch (error) {
    console.error('Patient registration error:', error);
    res.status(500).json({ message: 'خطای سرور در ثبت اطلاعات' });
  }
};

// Get all patients (staff only)
exports.getAllPatients = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';

    // Build query with document count using subquery
    let query;
    let params = [];

    if (search) {
      query = `
        SELECT p.*, 
               (SELECT COUNT(*) FROM documents d WHERE d.patient_id = p.id) as document_count
        FROM patients p
        WHERE p.first_name LIKE $1 
           OR p.last_name LIKE $1 
           OR p.national_id LIKE $1 
           OR p.patient_id LIKE $1
        ORDER BY p.created_at DESC 
        LIMIT $2 OFFSET $3
      `;
      params = [`%${search}%`, limit, offset];
    } else {
      query = `
        SELECT p.*, 
               (SELECT COUNT(*) FROM documents d WHERE d.patient_id = p.id) as document_count
        FROM patients p
        ORDER BY p.created_at DESC 
        LIMIT $1 OFFSET $2
      `;
      params = [limit, offset];
    }

    const result = await pool.query(query, params);
    
    // Get total count
    const countQuery = search
      ? `SELECT COUNT(*) as count FROM patients WHERE first_name LIKE $1 OR last_name LIKE $1 OR national_id LIKE $1 OR patient_id LIKE $1`
      : `SELECT COUNT(*) as count FROM patients`;
    
    const countResult = await pool.query(
      countQuery,
      search ? [`%${search}%`] : []
    );

    res.json({
      patients: result.rows,
      pagination: {
        page,
        limit,
        total: parseInt(countResult.rows[0]?.count || 0),
        pages: Math.ceil((countResult.rows[0]?.count || 0) / limit)
      }
    });
  } catch (error) {
    console.error('Get patients error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

// Get patient by ID
exports.getPatientById = async (req, res) => {
  try {
    const { id } = req.params;

    const patientResult = await pool.query(
      'SELECT * FROM patients WHERE id = $1 OR patient_id = $1',
      [id]
    );

    if (patientResult.rows.length === 0) {
      return res.status(404).json({ message: 'بیمار یافت نشد' });
    }

    const patient = patientResult.rows[0];

    const documentsResult = await pool.query(
      'SELECT * FROM documents WHERE patient_id = $1 ORDER BY uploaded_at DESC',
      [patient.id]
    );

    res.json({
      patient,
      documents: documentsResult.rows
    });
  } catch (error) {
    console.error('Get patient error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

// Update patient
exports.updatePatient = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { firstName, lastName, phoneNumber, medication } = req.body;

    // First check if patient exists
    const existingPatient = await pool.query(
      'SELECT id FROM patients WHERE id = $1 OR patient_id = $1',
      [id]
    );

    if (existingPatient.rows.length === 0) {
      return res.status(404).json({ message: 'بیمار یافت نشد' });
    }

    // Update patient
    await pool.query(
      `UPDATE patients
       SET first_name = $1, last_name = $2, phone_number = $3, medication = $4, updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 OR patient_id = $5`,
      [firstName, lastName, phoneNumber, medication || null, id]
    );

    // Get updated patient
    const updatedPatient = await pool.query(
      'SELECT * FROM patients WHERE id = $1 OR patient_id = $1',
      [id]
    );

    res.json({
      message: 'اطلاعات با موفقیت به‌روزرسانی شد',
      patient: updatedPatient.rows[0]
    });
  } catch (error) {
    console.error('Update patient error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

// Delete patient
exports.deletePatient = async (req, res) => {
  try {
    const { id } = req.params;

    const patientResult = await pool.query(
      'SELECT id, patient_id FROM patients WHERE id = $1 OR patient_id = $1',
      [id]
    );

    if (patientResult.rows.length === 0) {
      return res.status(404).json({ message: 'بیمار یافت نشد' });
    }

    const patient = patientResult.rows[0];

    // Delete files
    const documentsResult = await pool.query(
      'SELECT file_path FROM documents WHERE patient_id = $1',
      [patient.id]
    );

    const patientDir = path.join(uploadDir, patient.patient_id);
    if (fs.existsSync(patientDir)) {
      fs.rmSync(patientDir, { recursive: true, force: true });
    }

    // Delete from database
    await pool.query('DELETE FROM patients WHERE id = $1', [patient.id]);

    res.json({ message: 'بیمار با موفقیت حذف شد' });
  } catch (error) {
    console.error('Delete patient error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

