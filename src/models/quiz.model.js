import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
  prompt: { type: String, required: true, trim: true, minlength: 3, maxlength: 500 },
  options: {
    type: [{ type: String, trim: true, minlength: 1, maxlength: 200 }],
    required: true,
    validate: { validator: (items) => items.length >= 2 && items.length <= 6, message: 'Each question needs 2-6 options.' }
  },
  correctIndex: { type: Number, required: true, min: 0 }
}, { _id: true });
questionSchema.path('correctIndex').validate(function (value) { return value < this.options.length; }, 'Correct answer must match an option.');

const quizSchema = new mongoose.Schema({
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  topic: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  description: { type: String, default: '', trim: true, maxlength: 500 },
  timeLimitMinutes: { type: Number, min: 1, max: 180 },
  questions: { type: [questionSchema], required: true, validate: { validator: (items) => items.length >= 1 && items.length <= 50, message: 'A quiz needs 1-50 questions.' } },
  maxAttempts: { type: Number, default: 3, min: 1, max: 20 },
  published: { type: Boolean, default: true }
}, { timestamps: true, versionKey: false });

export const Quiz = mongoose.model('Quiz', quizSchema);
