import mongoose from 'mongoose';

const videoLinkSchema = new mongoose.Schema({
  quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true, unique: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  url: { type: String, required: true, trim: true, maxlength: 2048 },
  published: { type: Boolean, default: true }
}, { timestamps: true, versionKey: false });

export const VideoLink = mongoose.model('VideoLink', videoLinkSchema);
