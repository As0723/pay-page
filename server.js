const express = require('express');
const app = express();
app.use(express.json());
app.use(express.static('public'));

app.get('/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/cashier.html', (req, res) => {
  res.send('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>辰东商贸</title></head><body style="font-family:-apple-system;padding:20px"><h2>辰东商贸</h2><p>服务已启动，页面骨架正常</p></body></html>');
});

const port = process.env.PORT || 3000;
console.log(products.charging_options);
app.listen(port, () => console.log('running on ' + port));


