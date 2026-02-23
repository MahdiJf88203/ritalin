const pool = require('../config/database');
const path = require('path');
const fs = require('fs');

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads');

// Get document file
exports.getDocument = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'SELECT * FROM documents WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'سند یافت نشد' });
    }

    const document = result.rows[0];
    // File path is stored as relative path from uploads directory
    let filePath = path.isAbsolute(document.file_path) 
      ? document.file_path 
      : path.join(uploadDir, document.file_path);

    // Resolve to absolute path
    filePath = path.resolve(filePath);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'فایل یافت نشد' });
    }

    // Set appropriate headers
    res.setHeader('Content-Type', document.file_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${document.file_name}"`);
    
    res.sendFile(path.resolve(filePath));
  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

// Upload document
exports.uploadDocument = async (req, res) => {
  try {
    const { patientId } = req.body;
    const documentType = req.body.documentType || 'other';

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'هیچ فایلی آپلود نشده است' });
    }

    const patientResult = await pool.query(
      'SELECT id, patient_id FROM patients WHERE id = $1 OR patient_id = $1',
      [patientId]
    );

    if (patientResult.rows.length === 0) {
      return res.status(404).json({ message: 'بیمار یافت نشد' });
    }

    const patient = patientResult.rows[0];
    const documents = [];
    const patientDir = path.join(uploadDir, patient.patient_id);

    // Ensure patient directory exists
    if (!fs.existsSync(patientDir)) {
      fs.mkdirSync(patientDir, { recursive: true });
    }

    for (const file of req.files) {
      // Files are already in the correct directory (upload middleware handles this)
      // But we need to ensure they're in the patient's directory
      let finalPath = file.path;
      
      // If file is in temp, move it to patient directory
      if (file.path.includes('temp') || !file.path.includes(patient.patient_id)) {
        const fileName = path.basename(file.filename);
        finalPath = path.join(patientDir, fileName);
        if (fs.existsSync(file.path)) {
          // Ensure target directory exists
          if (!fs.existsSync(patientDir)) {
            fs.mkdirSync(patientDir, { recursive: true });
          }
          fs.renameSync(file.path, finalPath);
        }
      }

      // Store relative path from uploads directory
      const relativePath = path.relative(uploadDir, finalPath);
      
      const result = await pool.query(
        `INSERT INTO documents (patient_id, file_name, file_path, file_type, file_size, document_type) 
         VALUES ($1, $2, $3, $4, $5, $6) 
         RETURNING *`,
        [
          patient.id,
          file.originalname,
          relativePath,
          file.mimetype,
          file.size,
          documentType
        ]
      );
      documents.push(result.rows[0]);
    }

    res.status(201).json({
      message: 'فایل‌ها با موفقیت آپلود شدند',
      documents
    });
  } catch (error) {
    console.error('Upload document error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

// Delete document
exports.deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'SELECT file_path FROM documents WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'سند یافت نشد' });
    }

    let filePath = result.rows[0].file_path;
    
    // Handle relative paths
    if (!path.isAbsolute(filePath)) {
      filePath = path.join(uploadDir, filePath);
    }
    filePath = path.resolve(filePath);

    // Delete file
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete from database
    await pool.query('DELETE FROM documents WHERE id = $1', [id]);

    res.json({ message: 'سند با موفقیت حذف شد' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

