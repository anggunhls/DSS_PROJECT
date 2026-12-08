require('dotenv').config();
const app = require('./backend/src/app');
const PORT = process.env.PORT || 3000;
app.listen(PORT,()=>console.log(`OpenJob-style Desa API running at http://localhost:${PORT}`));
