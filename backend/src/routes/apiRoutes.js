
const router = require('express').Router();
const c = require('../controllers/apiController');

const {
  authenticateToken,
  authorizeRoles
} = require('../middleware/authMiddleware');

const admin = [authenticateToken, authorizeRoles('Admin')];
const staff = [authenticateToken, authorizeRoles('Admin', 'Pegawai')];

// Login
router.post('/login', c.login);

// Profil pengguna yang sedang login
router.get('/profile', ...staff, c.getMyProfile);

// Pengajuan surat
router.post('/', c.createApplication);
router.get('/', ...staff, c.getApplications);

router.post('/pengajuan', c.createApplication);
router.get('/pengajuan', ...staff, c.getApplications);
router.get('/pengajuan/lacak/:nomor', c.trackApplication);

router.get('/pengajuan/admin/:nomor', ...staff, c.getApplication);
router.patch('/pengajuan/admin/:nomor/status', ...admin, c.updateApplicationStatus);
router.get('/admin/:nomor', ...staff, c.getApplication);
router.patch('/admin/:nomor/status', ...admin, c.updateApplicationStatus);

// Arsip
router.get('/arsip', ...staff, c.getArchives);

// Jenis surat yang boleh diajukan warga (publik, untuk Portal Layanan Warga)
router.get('/jenis-surat', c.getPublicClassifications);

// Klasifikasi surat
router.get('/klasifikasi', ...staff, c.getClassifications);
router.post('/klasifikasi', ...admin, c.createClassification);
router.patch('/klasifikasi/:kode', ...admin, c.updateClassification);
router.put('/klasifikasi/:kode', ...admin, c.updateClassification);
router.delete('/klasifikasi/:kode', ...admin, c.deleteClassification);

// Surat masuk
router.get('/surat-masuk', ...staff, c.getIncoming);
router.post('/surat-masuk', ...admin, c.createIncoming);
router.put('/surat-masuk/:id', ...admin, c.updateIncoming);
router.delete('/surat-masuk/:id', ...admin, c.deleteIncoming);

// Surat keluar
router.get('/surat-keluar', ...staff, c.getOutgoing);
router.post('/surat-keluar', ...admin, c.createOutgoing);
router.put('/surat-keluar/:id', ...admin, c.updateOutgoing);
router.delete('/surat-keluar/:id', ...admin, c.deleteOutgoing);

// Nomor surat
router.get('/nomor-surat', ...staff, c.getNumbers);

// Data pegawai dan pengguna lainnya: hanya Admin
router.get('/people/:kind', ...admin, c.listPeople);
router.post('/people/:kind', ...admin, c.createPerson);
router.put('/people/:kind/:id', ...admin, c.updatePerson);
router.patch('/people/:kind/:id/status', ...admin, c.setPersonStatus);

// Kelola pengguna: hanya Admin
router.get('/accounts', ...admin, c.listAccounts);
router.post('/accounts', ...admin, c.createAccount);
router.put('/accounts/:id', ...admin, c.updateAccount);
router.patch('/accounts/:id/status', ...admin, c.setAccountStatus);
router.patch('/accounts/:id/password', ...admin, c.resetAccountPassword);

module.exports = router;
