import mongoose from 'mongoose';

const tutorialSchema = new mongoose.Schema({
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  url: { type: String, required: true, trim: true, maxlength: 2048 },
  videoId: { type: String, required: true, match: /^[\w-]{11}$/ },
  topic: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  description: { type: String, default: '', trim: true, maxlength: 500 },
  active: { type: Boolean, default: true }
}, { timestamps: true, versionKey: false });

export const Tutorial = mongoose.model('Tutorial', tutorialSchema);
