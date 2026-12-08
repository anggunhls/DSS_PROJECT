const express = require('express');
const cors = require('cors');
const routes = require('./routes/apiRoutes');
const app = express();
app.use(cors());
app.use(express.json({limit:'10mb'}));
app.use('/api',routes);
// Alias untuk menjaga kompatibilitas URL yang sudah dipakai frontend admin.
app.use('/api/pengajuan',routes);
app.get('/',(_req,res)=>res.json({message:'API Sistem Administrasi Desa berhasil dijalankan'}));
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({message:'Terjadi kesalahan pada server'});});
module.exports=app;
