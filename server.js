
require('dotenv').config();

const express = require('express');
const app = require('./backend/src/app');

const PORT = process.env.PORT || 3000;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`API berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
