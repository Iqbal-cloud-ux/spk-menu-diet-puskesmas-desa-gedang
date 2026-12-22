// Route autentikasi, dipasang di /api/autentikasi.
const express = require('express');
const { masuk, keluar, saya } = require('../controllers/autentikasiController');
const { wajibMasuk } = require('../middleware/autentikasi');

const router = express.Router();

router.post('/masuk', masuk);
router.post('/keluar', keluar);
router.get('/saya', wajibMasuk, saya);

module.exports = router;
