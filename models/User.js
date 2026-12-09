const { Schema, model } = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['buyer', 'seller', 'admin'], default: 'buyer', index: true },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    marketingOptIn: { type: Boolean, default: false },
    seller: {
      status: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },
      storeName: { type: String, trim: true, maxlength: 80 },
      legalName: { type: String, trim: true, maxlength: 120 },
      phone: { type: String, trim: true, maxlength: 40 },
      website: { type: String, trim: true, maxlength: 200 },
      bio: { type: String, trim: true, maxlength: 600 },
      appliedAt: Date,
      decidedAt: Date,
    },
  },
  { timestamps: true }
);

userSchema.methods.checkPassword = function (pw) {
  return bcrypt.compare(pw, this.passwordHash);
};
userSchema.statics.hash = (pw) => bcrypt.hash(pw, 12);

module.exports = model('User', userSchema);
