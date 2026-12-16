'use strict';
// Serves public/ on port 3000 and tells the page where the backend is.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const API = process.env.API_URL || 'http://localhost:4000';

http.createServer((req, res) => {
  if (req.url === '/config.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    return res.end('window.API_URL = ' + JSON.stringify(API) + ';');
  }
  const file = path.join(__dirname, '..', 'public', req.url === '/' ? 'index.html' : req.url);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200); res.end(data);
  });
}).listen(PORT, () => console.log('frontend on ' + PORT));
