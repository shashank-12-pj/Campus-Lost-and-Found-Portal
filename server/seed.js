require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Item } = require('./models');
const samples = [
  ['Wireless earbuds case', 'Electronics', 'White charging case with a small blue sticker.', 'Central Library - Level 2', '2026-11-27', 'found'],
  ['Student ID card', 'ID & Cards', 'Card in a clear sleeve. Contact the desk to identify it.', 'Main Cafeteria', '2026-11-28', 'found'],
  ['Black water bottle', 'Other', 'Matte black steel bottle with a silver cap.', 'Sports Complex', '2026-11-26', 'found'],
  ['Blue notebook', 'Books', 'A5 notebook with a green elastic band.', 'Academic Block A - Room 204', '2026-11-25', 'found'],
  ['House keys', 'Keys', 'Three keys on a red fabric keyring.', 'North Parking Area', '2026-11-29', 'found'],
  ['Grey hoodie', 'Clothing', 'Medium grey hoodie, left on a chair after class.', 'Lecture Hall 3', '2026-11-28', 'found'],
  ['Laptop sleeve', 'Bags', 'Navy 14-inch laptop sleeve, no visible brand.', 'Innovation Hub', '2026-11-24', 'found'],
  ['Calculator', 'Electronics', 'Scientific calculator with initials on the back.', 'Exam Block - Ground Floor', '2026-11-27', 'found'],
  ['Sports watch', 'Other', 'Digital watch with a black strap.', 'Campus Gym', '2026-11-23', 'found'],
  ['USB drive', 'Electronics', 'Small silver 32GB drive; collected near the computer lab.', 'Computing Lab 1', '2026-11-29', 'found']
];
(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campus_lost_found');
  let user = await User.findOne({ email: 'sample.student@saiuniversity.edu.in' });
  if (!user) user = await User.create({ name: 'Sample Student', email: 'sample.student@saiuniversity.edu.in', passwordHash: await bcrypt.hash('StudentDemo123!', 12) });
  const existing = await Item.countDocuments({ owner: user._id });
  if (!existing) await Item.insertMany(samples.map(([title, category, description, location, itemDate, type]) => ({ title, category, description, location, itemDate, type, owner: user._id })));
  console.log(`Seed complete: ${Math.max(existing, samples.length)} sample records are available.`);
  console.log('Demo account: sample.student@saiuniversity.edu.in / StudentDemo123!');
  await mongoose.disconnect();
})().catch(error => { console.error(error); process.exit(1); });
