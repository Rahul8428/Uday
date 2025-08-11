import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import bcrypt from 'bcrypt';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  db,
  initializeDatabase,
  getUserByUsername,
  getUserById,
  createUser,
  insertVideo,
  toggleAlarm,
  insertAlert,
  getUserAlerts,
  getAllUsers,
  getAllVideos,
  getAllAlerts,
} from './db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'change_me_in_env';

initializeDatabase();

// Seed default admin if not exists (username: admin, password: Admin@123)
(async () => {
  try {
    const existing = await getUserByUsername(process.env.ADMIN_USERNAME || 'admin');
    if (!existing) {
      const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
      const hash = await bcrypt.hash(adminPassword, 12);
      await createUser(process.env.ADMIN_USERNAME || 'admin', hash, 1);
      // eslint-disable-next-line no-console
      console.log('Seeded default admin user. Change credentials in .env');
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Admin seed error:', err);
  }
})();

app.use(helmet());
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.use(
  session({
    name: 'sid',
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      maxAge: 1000 * 60 * 60 * 4, // 4 hours
    },
  })
);

app.use(express.static(path.join(__dirname, '..', 'public')));

function isValidUsername(username) {
  return /^[A-Za-z0-9_]{3,20}$/.test(username);
}

function isValidPassword(password) {
  // Min 8 chars, at least 1 letter and 1 number
  return /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-={}:;"'|<>,.?/~`]{8,}$/.test(password);
}

function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

async function requireAdmin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const user = await getUserById(req.session.userId);
  if (!user || !user.is_admin) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
}

// Limit login attempts per session
function loginRateLimit(req, res, next) {
  const now = Date.now();
  const lockUntil = req.session.lockUntil || 0;
  if (now < lockUntil) {
    const seconds = Math.ceil((lockUntil - now) / 1000);
    return res.status(429).json({ error: `Too many attempts. Try again in ${seconds}s` });
  }
  next();
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'views', 'index.html'));
});

app.get('/dashboard', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'views', 'dashboard.html'));
});

app.get('/admin', requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'views', 'admin.html'));
});

app.get('/api/me', async (req, res) => {
  if (!req.session.userId) return res.json({ authenticated: false });
  const user = await getUserById(req.session.userId);
  res.json({ authenticated: true, username: user.username, isAdmin: Boolean(user.is_admin), alarmOn: Boolean(user.alarm_on) });
});

app.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!isValidUsername(username)) {
      return res.status(400).json({ error: 'Invalid username. Use 3-20 letters, numbers, underscore.' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: 'Invalid password. Min 8 chars, include a letter and a number.' });
    }
    const exists = await getUserByUsername(username);
    if (exists) {
      return res.status(409).json({ error: 'Username already taken' });
    }
    const hash = await bcrypt.hash(password, 12);
    const userId = await createUser(username, hash, 0);
    req.session.userId = userId;
    res.json({ success: true });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/login', loginRateLimit, async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await getUserByUsername(username);
    if (!user) {
      req.session.failedLoginAttempts = (req.session.failedLoginAttempts || 0) + 1;
      if (req.session.failedLoginAttempts >= 5) {
        req.session.lockUntil = Date.now() + 15 * 60 * 1000; // 15 minutes
      }
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      req.session.failedLoginAttempts = (req.session.failedLoginAttempts || 0) + 1;
      if (req.session.failedLoginAttempts >= 5) {
        req.session.lockUntil = Date.now() + 15 * 60 * 1000;
      }
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // success
    req.session.userId = user.id;
    req.session.failedLoginAttempts = 0;
    req.session.lockUntil = 0;
    res.json({ success: true, isAdmin: Boolean(user.is_admin) });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('sid');
    res.json({ success: true });
  });
});

app.post('/record', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `recording-${timestamp}.mp4`;
    await insertVideo(userId, filename, new Date().toISOString());
    res.json({ success: true, filename });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/alarm', requireAuth, async (req, res) => {
  try {
    const state = await toggleAlarm(req.session.userId);
    res.json({ success: true, alarmOn: state });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/alerts', requireAuth, async (req, res) => {
  try {
    const alerts = await getUserAlerts(req.session.userId);
    res.json({ alerts });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/alerts/simulate', requireAuth, async (req, res) => {
  try {
    const message = 'ALERT: Motion detected!';
    await insertAlert(req.session.userId, message, new Date().toISOString());
    res.json({ success: true, message });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Admin APIs
app.get('/admin/api/overview', requireAdmin, async (req, res) => {
  try {
    const [users, videos, alerts] = await Promise.all([
      getAllUsers(),
      getAllVideos(),
      getAllAlerts(),
    ]);
    res.json({ users, videos, alerts });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on http://localhost:${PORT}`);
});