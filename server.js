const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const subscription = require('./subscription');   // Member 3 (Rubika)

const app = express();
const PORT = 3000;
const DB_FILE = path.join(__dirname, 'data.json');
const plans = subscription.plans;

app.use(express.json());
app.use(express.static('public'));

// ---------- helpers ----------
function loadDB() {

  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return { users: [], sessions: {} }; }
}
function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}
function hashPassword(pw, salt) {
  return crypto.scryptSync(pw, salt, 64).toString('hex');
}
function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const db = loadDB();
  const userId = db.sessions[token];
  const user = db.users.find(u => u.id === userId);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });
  req.db = db;

  req.user = user;
  next();
}

// ---------- Member 3: subscription routes ----------
subscription(app, { auth, saveDB });

// ---------- Member 1: signup / login ----------
app.post('/api/signup', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: 'Enter name, email and a password of at least 6 characters.' });
  }
  const db = loadDB();
  const mail = email.toLowerCase().trim();
  if (db.users.find(u => u.email === mail)) {

    return res.status(409).json({ error: 'This email is already registered. Please log in.' });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const user = {
    id: Date.now(), name: name.trim(), email: mail,
    salt, hash: hashPassword(password, salt),
    planId: null, subscribedAt: null
  };
  db.users.push(user);
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = user.id;
  saveDB(db);
  res.json({ token, name: user.name });
});

app.post('/api/login', (req, res) => {

  const { email, password } = req.body;
  const db = loadDB();
  const user = db.users.find(u => u.email === (email || '').toLowerCase().trim());
  if (!user || user.hash !== hashPassword(password || '', user.salt)) {
    return res.status(401).json({ error: 'Wrong email or password.' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = user.id;
  saveDB(db);
  res.json({ token, name: user.name });
});

app.get('/api/me', auth, (req, res) => {
  const u = req.user;
  const plan = plans.find(p => p.id === u.planId) || null;
  res.json({ name: u.name, email: u.email, plan, subscribedAt: u.subscribedAt });

});

// ---------- Member 2: movies (add Thatchu's code here) ----------

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});