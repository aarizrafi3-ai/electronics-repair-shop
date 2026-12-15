// Electronics Repair Shop — REST API server
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
// Run: node server.js   (Node.js 22.5+ — no npm packages needed)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, hashPassword, verifyPassword } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const sessions = new Map(); // token -> user
const routes = [];

function route(method, pattern, handler, open = false) {
  const re = new RegExp('^' + pattern.replace(':id', '(\\d+)') + '$');
  routes.push({ method, re, handler, open });
}
function send(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON')); } });
  });
}
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const str = v => (v === undefined || v === null || v === '' ? null : String(v).trim());
function currentUser(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  return sessions.get(token);
}

// ---------- Auth ----------
route('POST', '/api/auth/register', async (req, res) => {
  const { name, email, password } = await readBody(req);
  if (!name || !email || !password || password.length < 6) return send(res, 400, { errors: ['name, email and a 6+ character password are required'] });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return send(res, 409, { errors: ['email already registered'] });
  const r = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hashPassword(password));
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: Number(r.lastInsertRowid), name, email });
  send(res, 201, { token, user: { name, email } });
}, true);

route('POST', '/api/auth/login', async (req, res) => {
  const { email, password } = await readBody(req);
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email || '');
  if (!u || !verifyPassword(password || '', u.password_hash)) return send(res, 401, { errors: ['wrong email or password'] });
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: u.id, name: u.name, email: u.email });
  send(res, 200, { token, user: { name: u.name, email: u.email } });
}, true);

route('POST', '/api/auth/logout', (req, res) => {
  sessions.delete((req.headers.authorization || '').replace('Bearer ', ''));
  send(res, 200, { ok: true });
});

route('GET', '/api/auth/me', (req, res) => send(res, 200, currentUser(req)));

// ---------- Customers ----------
function validateCustomer(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  if (b.phone === undefined || b.phone === null || String(b.phone).trim() === '') errors.push('phone is required');
  return errors;
}

route('GET', '/api/customers', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM customers WHERE name LIKE ? OR phone LIKE ? ORDER BY id DESC').all(s, s));
});

route('GET', '/api/customers/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Customer not found' });
});

route('POST', '/api/customers', async (req, res) => {
  const b = await readBody(req);
  const errors = validateCustomer(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO customers (name, phone) VALUES (?, ?)').run(str(b.name), str(b.phone));
  send(res, 201, db.prepare('SELECT * FROM customers WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/customers/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM customers WHERE id = ?').get(id)) return send(res, 404, { error: 'Customer not found' });
  const b = await readBody(req);
  const errors = validateCustomer(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE customers SET name = ?, phone = ? WHERE id = ?').run(str(b.name), str(b.phone), id);
  send(res, 200, db.prepare('SELECT * FROM customers WHERE id = ?').get(id));
});

route('DELETE', '/api/customers/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM customers WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Customer not found' });
});

// ---------- Devices ----------
function validateDevice(b) {
  const errors = [];
  if (b.customer === undefined || b.customer === null || String(b.customer).trim() === '') errors.push('customer is required');
  if (b.customer != null && b.customer !== '' && isNaN(Number(b.customer))) errors.push('customer must be a number');
  if (b.customer && !db.prepare('SELECT id FROM customers WHERE id = ?').get(Number(b.customer))) errors.push('customer not found');
  if (b.brand === undefined || b.brand === null || String(b.brand).trim() === '') errors.push('brand is required');
  if (b.type && !["Phone", "Laptop", "TV", "Tablet"].includes(b.type)) errors.push('type must be one of: Phone, Laptop, TV, Tablet');
  return errors;
}

route('GET', '/api/devices', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM devices WHERE brand LIKE ? OR model LIKE ? ORDER BY id DESC').all(s, s));
});

route('GET', '/api/devices/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM devices WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Device not found' });
});

route('POST', '/api/devices', async (req, res) => {
  const b = await readBody(req);
  const errors = validateDevice(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO devices (customer, brand, model, type) VALUES (?, ?, ?, ?)').run(num(b.customer), str(b.brand), str(b.model), str(b.type));
  send(res, 201, db.prepare('SELECT * FROM devices WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/devices/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM devices WHERE id = ?').get(id)) return send(res, 404, { error: 'Device not found' });
  const b = await readBody(req);
  const errors = validateDevice(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE devices SET customer = ?, brand = ?, model = ?, type = ? WHERE id = ?').run(num(b.customer), str(b.brand), str(b.model), str(b.type), id);
  send(res, 200, db.prepare('SELECT * FROM devices WHERE id = ?').get(id));
});

route('DELETE', '/api/devices/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM devices WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Device not found' });
});

// ---------- Repairs ----------
function validateRepair(b) {
  const errors = [];
  if (b.device === undefined || b.device === null || String(b.device).trim() === '') errors.push('device is required');
  if (b.device != null && b.device !== '' && isNaN(Number(b.device))) errors.push('device must be a number');
  if (b.device && !db.prepare('SELECT id FROM devices WHERE id = ?').get(Number(b.device))) errors.push('device not found');
  if (b.issue === undefined || b.issue === null || String(b.issue).trim() === '') errors.push('issue is required');
  if (b.cost != null && b.cost !== '' && isNaN(Number(b.cost))) errors.push('cost must be a number');
  if (b.status && !["Received", "Repairing", "Ready", "Collected"].includes(b.status)) errors.push('status must be one of: Received, Repairing, Ready, Collected');
  return errors;
}

route('GET', '/api/repairs', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM repairs WHERE issue LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/repairs/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM repairs WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Repair not found' });
});

route('POST', '/api/repairs', async (req, res) => {
  const b = await readBody(req);
  const errors = validateRepair(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO repairs (device, issue, cost, status) VALUES (?, ?, ?, ?)').run(num(b.device), str(b.issue), num(b.cost), str(b.status));
  send(res, 201, db.prepare('SELECT * FROM repairs WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/repairs/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM repairs WHERE id = ?').get(id)) return send(res, 404, { error: 'Repair not found' });
  const b = await readBody(req);
  const errors = validateRepair(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE repairs SET device = ?, issue = ?, cost = ?, status = ? WHERE id = ?').run(num(b.device), str(b.issue), num(b.cost), str(b.status), id);
  send(res, 200, db.prepare('SELECT * FROM repairs WHERE id = ?').get(id));
});

route('DELETE', '/api/repairs/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM repairs WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Repair not found' });
});

// ---------- Dashboard ----------
route('GET', '/api/stats', (req, res) => {
  const out = { counts: {}, totals: {}, groups: {} };
  out.counts.customers = db.prepare('SELECT COUNT(*) AS n FROM customers').get().n;
  out.counts.devices = db.prepare('SELECT COUNT(*) AS n FROM devices').get().n;
  out.groups['Devices by type'] = db.prepare('SELECT type AS label, COUNT(*) AS n FROM devices GROUP BY type').all();
  out.counts.repairs = db.prepare('SELECT COUNT(*) AS n FROM repairs').get().n;
  out.totals['Repairs · cost'] = db.prepare('SELECT COALESCE(SUM(cost), 0) AS s FROM repairs').get().s;
  out.groups['Repairs by status'] = db.prepare('SELECT status AS label, COUNT(*) AS n FROM repairs GROUP BY status').all();
  send(res, 200, out);
});

// ---------- HTTP server ----------
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    for (const r of routes) {
      const m = url.pathname.match(r.re);
      if (m && r.method === req.method) {
        if (!r.open && !currentUser(req)) return send(res, 401, { error: 'Please log in' });
        try { return await r.handler(req, res, url.searchParams, m[1] ? Number(m[1]) : undefined); }
        catch (err) { return send(res, 500, { error: err.message }); }
      }
    }
    return send(res, 404, { error: 'Not found' });
  }
  const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

if (require.main === module) server.listen(PORT, () => console.log('Electronics Repair Shop running on http://localhost:' + PORT));
module.exports = server;
