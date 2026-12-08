
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      message: 'Akses ditolak. Token tidak ditemukan.'
    });
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({
      message: 'Token tidak valid atau sudah kedaluwarsa.'
    });
  }

  try {
    const { rows } = await pool.query(
      'SELECT id, role, status FROM accounts WHERE id = $1',
      [decoded.id]
    );

    if (!rows.length || rows[0].status !== 'Aktif') {
      return res.status(401).json({
        message: 'Akun tidak ditemukan atau sudah tidak aktif.'
      });
    }

    req.user = {
      id: String(rows[0].id),
      role: rows[0].role
    };

    next();
  } catch (error) {
    next(error);
  }
};

const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Anda tidak memiliki hak akses.'
      });
    }

    next();
  };
};

module.exports = {
  authenticateToken,
  authorizeRoles
};
