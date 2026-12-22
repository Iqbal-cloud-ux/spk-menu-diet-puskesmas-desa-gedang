// Menyalakan server. Perakitan aplikasi ada di app.js.
require('dotenv').config();
const { buatApp } = require('./app');

const app = buatApp({ rahasiaSesi: process.env.SESSION_SECRET });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
