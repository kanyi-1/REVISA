export const sendSuccess = (res, data, message = 'Request completed.', status = 200) =>
  res.status(status).json({ success: true, message, data });

export const userView = (user) => ({ id: String(user._id), name: user.name, email: user.email, role: user.role });

export const quizView = (quiz, { revealAnswers = false } = {}) => {
  const value = quiz.toObject ? quiz.toObject() : quiz;
  const questions = value.questions.map((question) => {
    const { correctIndex, ...publicQuestion } = question;
    return revealAnswers ? question : publicQuestion;
  });
  return { ...value, questions };
};
