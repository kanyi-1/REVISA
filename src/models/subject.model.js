import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80, unique: true },
  description: { type: String, default: '', trim: true, maxlength: 500 },
  active: { type: Boolean, default: true }
}, { timestamps: true, versionKey: false });

export const Subject = mongoose.model('Subject', subjectSchema);
