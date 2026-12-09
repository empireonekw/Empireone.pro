const { Schema, model } = require('mongoose');

const messageSchema = new Schema(
  {
    name: { type: String, trim: true, maxlength: 80 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    orderNumber: { type: String, trim: true, maxlength: 40 },
    topic: { type: String, trim: true, maxlength: 60 },
    body: { type: String, trim: true, maxlength: 3000 },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  },
  { timestamps: true }
);

module.exports = model('Message', messageSchema);
