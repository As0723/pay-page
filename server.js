const express = require('express');
const path = require('path');
const app = express();

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'pay-page', time: new Date().toISOString() });
});

app.get('/', (req, res) => res.redirect('/skipai/'));

app.get('/cashier.html', (req, res) => {
  res.send('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>辰东商贸</title></head><body style="font-family:-apple-system;padding:20px"><h2>辰东商贸</h2><p>服务已启动，页面骨架正常</p></body></html>');
});

// Vercel detects the exported Express app as the serverless entry point.
module.exports = app;

// Keep local development support without starting a listener in serverless environments.
if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log('pay-page running on ' + port));
}
