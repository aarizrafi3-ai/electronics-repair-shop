// Electronics Repair Shop — database layer
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'data.db'));
db.exec('PRAGMA foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    brand TEXT NOT NULL,
    model TEXT,
    type TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS repairs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    issue TEXT NOT NULL,
    cost REAL,
    status TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), test);
}

// Demo data on first run (demo login: demo@example.com / demo1234)
if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) {
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Demo User', 'demo@example.com', hashPassword('demo1234'));
  const insCustomer = db.prepare('INSERT INTO customers (name, phone) VALUES (?, ?)');
  insCustomer.run("Ali Khan", "0300-1234500");
  insCustomer.run("Sara Ahmed", "0300-1234511");
  insCustomer.run("Usman Tariq", "0300-1234522");
  const insDevice = db.prepare('INSERT INTO devices (customer, brand, model, type) VALUES (?, ?, ?, ?)');
  insDevice.run(1, "Brand 1", "Model 1", "Phone");
  insDevice.run(2, "Brand 2", "Model 2", "Laptop");
  insDevice.run(3, "Brand 3", "Model 3", "TV");
  const insRepair = db.prepare('INSERT INTO repairs (device, issue, cost, status) VALUES (?, ?, ?, ?)');
  insRepair.run(1, "Issue 1", 12, "Received");
  insRepair.run(2, "Issue 2", 45, "Repairing");
  insRepair.run(3, "Issue 3", 7, "Ready");
}

module.exports = { db, hashPassword, verifyPassword };
