require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { User, Item, Claim } = require('./models');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'development-only-secret-change-me';
const upload = multer({ dest: path.join(__dirname, '..', 'public', 'uploads'), limits: { fileSize: 3 * 1024 * 1024 }, fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)) });

app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'public', 'uploads')));
app.use(express.static(path.join(__dirname, '..', 'public')));

function tokenFor(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}
function auth(required = true) {
  return (req, res, next) => {
    const value = req.headers.authorization || '';
    if (!value.startsWith('Bearer ')) return required ? res.status(401).json({ error: 'Sign in to continue.' }) : next();
    try {
      const payload = jwt.verify(value.slice(7), JWT_SECRET);
      User.findById(payload.id).then(user => {
        if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
        req.user = user; next();
      }).catch(next);
    } catch (_error) { return res.status(401).json({ error: 'Session expired. Please sign in again.' }); }
  };
}
function admin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
  next();
}
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ error: 'Name, email, and password are required.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), passwordHash });
  res.status(201).json({ token: tokenFor(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}));
app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
  res.json({ token: tokenFor(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}));
app.get('/api/auth/me', auth(), (req, res) => res.json({ id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role }));
app.post('/api/auth/logout', auth(), (_req, res) => res.json({ message: 'Signed out. Remove the saved session token on this device.' }));

app.get('/api/items', asyncRoute(async (req, res) => {
  const { q, category, location, type, status, sort } = req.query;
  const filter = {};
  if (category) filter.category = category;
  if (location) filter.location = { $regex: String(location).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (type) filter.type = type;
  if (status) filter.status = status;
  if (q) filter.$or = ['title', 'description', 'location'].map(key => ({ [key]: { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }));
  const order = sort === 'oldest' ? 1 : -1;
  const items = await Item.find(filter).sort({ itemDate: order, createdAt: -1 }).limit(100).populate('owner', 'name');
  res.json(items);
}));
app.post('/api/items', auth(), asyncRoute(async (req, res) => {
  const { title, category, description, location, itemDate, type, imageUrl } = req.body || {};
  if (!title || !category || !description || !location || !itemDate || !type) return res.status(400).json({ error: 'Complete all required item fields.' });
  const item = await Item.create({ title, category, description, location, itemDate, type, imageUrl: imageUrl || '', owner: req.user._id });
  res.status(201).json(await item.populate('owner', 'name'));
}));
app.post('/api/items/:id/image', auth(), upload.single('image'), asyncRoute(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  if (String(item.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'You cannot edit this listing.' });
  if (!req.file) return res.status(400).json({ error: 'Choose a PNG, JPG, or WebP image up to 3 MB.' });
  item.imageUrl = `/uploads/${req.file.filename}`; await item.save(); res.json(item);
}));
app.patch('/api/items/:id', auth(), asyncRoute(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  if (String(item.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'You cannot edit this listing.' });
  const allowed = ['title', 'category', 'description', 'location', 'itemDate', 'type', 'status'];
  allowed.forEach(key => { if (req.body[key] !== undefined) item[key] = req.body[key]; });
  await item.save(); res.json(item);
}));
app.delete('/api/items/:id', auth(), asyncRoute(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  if (String(item.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'You cannot delete this listing.' });
  await Claim.deleteMany({ item: item._id }); await item.deleteOne(); res.json({ message: 'Listing deleted.' });
}));

app.post('/api/items/:id/claims', auth(), asyncRoute(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  if (String(item.owner) === String(req.user._id)) return res.status(400).json({ error: 'You cannot claim your own listing.' });
  if (item.status !== 'open') return res.status(400).json({ error: 'This listing is no longer open for claims.' });
  if (!req.body.message?.trim()) return res.status(400).json({ error: 'Add a short message describing why this is your item.' });
  const claim = await Claim.create({ item: item._id, claimant: req.user._id, message: req.body.message.trim() });
  res.status(201).json(await claim.populate([{ path: 'item', select: 'title owner' }, { path: 'claimant', select: 'name email' }]));
}));
app.get('/api/claims/mine', auth(), asyncRoute(async (req, res) => {
  const claims = await Claim.find({ claimant: req.user._id }).sort({ createdAt: -1 }).populate('item', 'title type location status owner');
  res.json(claims);
}));
app.get('/api/items/:id/claims', auth(), asyncRoute(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  if (String(item.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'Only the listing owner can review its claims.' });
  res.json(await Claim.find({ item: item._id }).sort({ createdAt: -1 }).populate('claimant', 'name email'));
}));
app.patch('/api/claims/:id', auth(), asyncRoute(async (req, res) => {
  const claim = await Claim.findById(req.params.id).populate('item');
  if (!claim) return res.status(404).json({ error: 'Claim not found.' });
  if (String(claim.item.owner) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ error: 'Only the listing owner can review this claim.' });
  if (!['approved', 'rejected'].includes(req.body.status)) return res.status(400).json({ error: 'Status must be approved or rejected.' });
  if (req.body.status === 'approved' && claim.item.status !== 'open') return res.status(409).json({ error: 'This item is no longer open for claims.' });
  claim.status = req.body.status;
  if (claim.status === 'approved') {
    claim.item.status = 'claimed';
    await Promise.all([claim.item.save(), Claim.updateMany({ item: claim.item._id, _id: { $ne: claim._id }, status: 'pending' }, { status: 'rejected' })]);
  }
  await claim.save(); res.json(claim);
}));

app.get('/api/dashboard', auth(), asyncRoute(async (req, res) => {
  const [items, claims] = await Promise.all([
    Item.find({ owner: req.user._id }).sort({ createdAt: -1 }),
    Claim.find({ claimant: req.user._id }).sort({ createdAt: -1 }).populate('item', 'title type status')
  ]);
  res.json({ items, claims });
}));
app.get('/api/admin/summary', auth(), admin, asyncRoute(async (_req, res) => {
  const [items, claims, users, openItems, pendingClaims, returnedItems] = await Promise.all([
    Item.countDocuments(), Claim.countDocuments(), User.countDocuments(), Item.countDocuments({ status: 'open' }),
    Claim.countDocuments({ status: 'pending' }), Item.countDocuments({ status: 'returned' })
  ]);
  res.json({ items, claims, users, openItems, pendingClaims, returnedItems });
}));
app.get('/api/admin/claims', auth(), admin, asyncRoute(async (_req, res) => res.json(await Claim.find().sort({ createdAt: -1 }).populate('item', 'title type status owner').populate('claimant', 'name email'))));
app.patch('/api/admin/items/:id/status', auth(), admin, asyncRoute(async (req, res) => {
  if (!['open', 'claimed', 'returned'].includes(req.body.status)) return res.status(400).json({ error: 'Status must be open, claimed, or returned.' });
  const item = await Item.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  res.json(item);
}));

app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 11000) return res.status(409).json({ error: 'An account or claim with these details already exists.' });
  if (err.name === 'ValidationError' || err.name === 'CastError' || err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

async function start() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campus_lost_found');
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword && !(await User.exists({ email: adminEmail.toLowerCase() }))) {
    await User.create({ name: 'Portal Admin', email: adminEmail.toLowerCase(), passwordHash: await bcrypt.hash(adminPassword, 12), role: 'admin' });
    console.log(`Admin account created for ${adminEmail}; change the initial password before deployment.`);
  }
  app.listen(PORT, () => console.log(`Campus Lost & Found is running at http://localhost:${PORT}`));
}
start().catch(error => { console.error('Could not connect to MongoDB:', error.message); process.exit(1); });
