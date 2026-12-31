import mongoose from 'mongoose';

const snapshotQuestionSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  prompt: { type: String, required: true },
  options: { type: [String], required: true },
  correctIndex: { type: Number, required: true }
}, { _id: false });

const answerSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  selectedIndex: { type: Number, required: true, min: -1 },
  correct: { type: Boolean, default: false }
}, { _id: false });

const attemptSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true, index: true },
  questionSnapshot: { type: [snapshotQuestionSchema], required: true },
  answers: { type: [answerSchema], default: [] },
  status: { type: String, enum: ['in_progress', 'submitted'], default: 'in_progress' },
  score: { type: Number, min: 0, default: 0 },
  total: { type: Number, required: true, min: 1 },
  timeLimitMinutes: { type: Number, min: 1, max: 180 },
  percentage: { type: Number, min: 0, max: 100, default: 0 },
  startedAt: { type: Date, required: true, default: Date.now },
  submittedAt: { type: Date }
}, { timestamps: true, versionKey: false });

attemptSchema.index({ student: 1, quiz: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'in_progress' } });
export const Attempt = mongoose.model('Attempt', attemptSchema);
