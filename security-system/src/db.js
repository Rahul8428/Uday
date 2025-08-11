import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbFilePath = path.join(__dirname, '..', 'database.sqlite');

sqlite3.verbose();
export const db = new sqlite3.Database(dbFilePath);

export function initializeDatabase() {
  db.serialize(() => {
    db.run('PRAGMA foreign_keys = ON');

    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        is_admin INTEGER NOT NULL DEFAULT 0,
        alarm_on INTEGER NOT NULL DEFAULT 0
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS videos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        filename TEXT NOT NULL,
        date TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        message TEXT NOT NULL,
        date TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
  });
}

export function getUserByUsername(username) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
      if (err) return reject(err);
      resolve(row || null);
    });
  });
}

export function getUserById(userId) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, row) => {
      if (err) return reject(err);
      resolve(row || null);
    });
  });
}

export function createUser(username, passwordHash, isAdmin = 0) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, ?)',
      [username, passwordHash, isAdmin],
      function onRun(err) {
        if (err) return reject(err);
        resolve(this.lastID);
      }
    );
  });
}

export function insertVideo(userId, filename, isoDate) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO videos (user_id, filename, date) VALUES (?, ?, ?)',
      [userId, filename, isoDate],
      function onRun(err) {
        if (err) return reject(err);
        resolve(this.lastID);
      }
    );
  });
}

export function toggleAlarm(userId) {
  return new Promise((resolve, reject) => {
    db.get('SELECT alarm_on FROM users WHERE id = ?', [userId], (err, row) => {
      if (err) return reject(err);
      const current = row?.alarm_on ? 1 : 0;
      const next = current ? 0 : 1;
      db.run('UPDATE users SET alarm_on = ? WHERE id = ?', [next, userId], (updErr) => {
        if (updErr) return reject(updErr);
        resolve(Boolean(next));
      });
    });
  });
}

export function insertAlert(userId, message, isoDate) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO alerts (user_id, message, date) VALUES (?, ?, ?)',
      [userId, message, isoDate],
      function onRun(err) {
        if (err) return reject(err);
        resolve(this.lastID);
      }
    );
  });
}

export function getUserAlerts(userId) {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM alerts WHERE user_id = ? ORDER BY date DESC', [userId], (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

export function getAllUsers() {
  return new Promise((resolve, reject) => {
    db.all('SELECT id, username, is_admin, alarm_on FROM users ORDER BY id ASC', [], (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

export function getAllVideos() {
  return new Promise((resolve, reject) => {
    db.all(
      'SELECT videos.*, users.username FROM videos JOIN users ON users.id = videos.user_id ORDER BY date DESC',
      [],
      (err, rows) => {
        if (err) return reject(err);
        resolve(rows || []);
      }
    );
  });
}

export function getAllAlerts() {
  return new Promise((resolve, reject) => {
    db.all(
      'SELECT alerts.*, users.username FROM alerts JOIN users ON users.id = alerts.user_id ORDER BY date DESC',
      [],
      (err, rows) => {
        if (err) return reject(err);
        resolve(rows || []);
      }
    );
  });
}