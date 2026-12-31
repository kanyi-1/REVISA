import { api, session } from '../api.js';
import { button, el, errorState, loadingState, statusMessage } from '../ui.js';

const selectedAnswerMap = (attempt) => new Map((attempt.answers ?? []).map((answer) => [String(answer.questionId), answer.selectedIndex]));

const makeQuestion = (question, index, selectedIndex) => {
  const name = `question-${question.questionId}`;
  const options = el('div', { className: 'option-list' });
  question.options.forEach((option, optionIndex) => {
    const input = el('input', { type: 'radio', name, value: String(optionIndex), required: true, checked: selectedIndex === optionIndex });
    options.append(el('label', { className: 'option-label' }, [
      input,
      el('span', { className: 'option-marker', 'aria-hidden': 'true' }, String.fromCharCode(65 + optionIndex)),
      el('span', { className: 'option-copy' }, option),
      el('span', { className: 'option-check', 'aria-hidden': 'true' }, '✓')
    ]));
  });
  return el('fieldset', { className: 'question-card', 'data-question-id': question.questionId }, [
    el('legend', { className: 'sr-only' }, `Question ${index + 1}`),
    el('div', { className: 'question-heading' }, [
      el('span', { className: 'question-index', 'aria-hidden': 'true' }, String(index + 1)),
      el('h3', {}, question.prompt)
    ]),
    options
  ]);
};

export const renderQuiz = async ({ quizId, navigate }) => {
  window.__revisaQuizTimer && clearInterval(window.__revisaQuizTimer);
  const root = el('div');
  if (session.user?.role !== 'student') {
    root.replaceChildren(errorState('Sign in with a student account to take this quiz.', () => navigate('#/login')));
    return root;
  }
  root.append(loadingState('Opening your quiz…'));
  try {
    const quiz = await api(`/quizzes/${quizId}`, { authenticated: false });
    const attempt = await api(`/quizzes/${quizId}/attempts`, { method: 'POST' });
    const answersByQuestion = selectedAnswerMap(attempt);
    const form = el('form', { className: 'quiz-main' });
    const questionList = el('div', { className: 'question-list' }, attempt.questions.map((question, index) => makeQuestion(question, index, answersByQuestion.get(String(question.questionId)))));
    const progressLabel = el('p', { className: 'small muted', id: 'progress-label' }, `0 of ${attempt.questions.length} answered`);
    const progressBar = el('div', { className: 'quiz-progress', role: 'progressbar', 'aria-label': 'Questions answered', 'aria-valuemin': '0', 'aria-valuemax': String(attempt.questions.length), 'aria-valuenow': '0' }, el('span', { style: 'width: 0%' }));
    const saveStatus = el('p', { className: 'save-status', role: 'status' }, attempt.answers?.length ? 'Saved answers restored.' : 'Your answers save as you go.');
    const errorBox = el('div');
    const submit = button('Submit quiz', { type: 'submit' });
    let timeExpired = false;
    form.append(progressLabel, progressBar, questionList, saveStatus, errorBox, el('div', { className: 'form-actions' }, [submit, button('Leave quiz', { variant: 'quiet', onClick: () => navigate('#/subjects') })]));

    const answered = () => form.querySelectorAll('input[type="radio"]:checked').length;
    const collectAnswers = () => [...form.querySelectorAll('.question-card')].flatMap((card) => {
      const selected = card.querySelector('input[type="radio"]:checked');
      return selected ? [{ questionId: card.dataset.questionId, selectedIndex: Number(selected.value) }] : [];
    });
    const updateProgress = () => {
      const count = answered();
      progressLabel.textContent = `${count} of ${attempt.questions.length} answered`;
      progressBar.setAttribute('aria-valuenow', String(count));
      progressBar.firstElementChild.style.width = `${Math.round((count / attempt.questions.length) * 100)}%`;
    };
    let saving = Promise.resolve();
    let saveTimer;
    const saveAnswers = () => {
      clearTimeout(saveTimer);
      saveStatus.textContent = 'Saving…';
      const answers = collectAnswers();
      saving = saving.catch(() => {}).then(() => api(`/attempts/${attempt.id}/answers`, { method: 'PATCH', body: { answers } }));
      saveTimer = setTimeout(async () => {
        try {
          await saving;
          saveStatus.textContent = 'All changes saved.';
        } catch (error) {
          saveStatus.textContent = error.message;
        }
      }, 550);
      return saving;
    };
    form.addEventListener('change', () => { updateProgress(); saveAnswers(); });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      errorBox.replaceChildren();
        if (!timeExpired && !form.reportValidity()) return;
      submit.disabled = true;
      saveStatus.textContent = 'Submitting your answers…';
      try {
        clearTimeout(saveTimer);
        await saving.catch(() => {});
        if (!timeExpired) await api(`/attempts/${attempt.id}/answers`, { method: 'PATCH', body: { answers: collectAnswers() } });
        await api(`/attempts/${attempt.id}/submit`, { method: 'POST' });
        sessionStorage.setItem('revisa-last-quiz', quiz.title);
        navigate(`#/results/${attempt.id}`);
      } catch (error) {
        errorBox.replaceChildren(statusMessage(error.message));
        submit.disabled = false;
      }
    });
    updateProgress();

    const aside = el('aside', { className: 'quiz-aside', 'aria-label': 'Quiz status' });
    if (quiz.timeLimitMinutes) {
      const timerValue = el('p', { className: 'timer-value', 'aria-live': 'off' }, '00:00');
      aside.append(el('section', { className: 'timer-panel' }, [el('div', {}, [el('p', { className: 'eyebrow' }, 'Time remaining'), timerValue]), el('span', { className: 'small' }, `${quiz.timeLimitMinutes} minutes`)]));
      const startedAt = new Date(attempt.startedAt).getTime();
      const expiresAt = startedAt + quiz.timeLimitMinutes * 60 * 1000;
      window.__revisaQuizTimer = setInterval(() => {
        const remaining = Math.max(0, expiresAt - Date.now());
        const minutes = Math.floor(remaining / 60000).toString().padStart(2, '0');
        const seconds = Math.floor((remaining % 60000) / 1000).toString().padStart(2, '0');
        timerValue.textContent = `${minutes}:${seconds}`;
        if (remaining === 0) {
          timeExpired = true;
          clearInterval(window.__revisaQuizTimer);
          saveStatus.textContent = 'Time is up. Submit your saved answers.';
          form.querySelectorAll('input').forEach((input) => { input.disabled = true; });
          if (answered() === attempt.questions.length) form.requestSubmit();
        }
      }, 250);
    }
    aside.append(el('section', { className: 'surface panel' }, [el('p', { className: 'eyebrow' }, 'One topic at a time'), el('p', { className: 'small muted' }, 'Choose one answer for each question. You can review the results when you submit.') ]));
    root.replaceChildren(el('header', { className: 'page-heading' }, [
      el('div', { className: 'page-heading-copy' }, [el('p', { className: 'eyebrow' }, quiz.topic), el('h1', {}, quiz.title), el('p', { className: 'lead' }, quiz.description || 'Take a moment and work through each question.')]),
      el('span', { className: 'meta-tag' }, `${attempt.questions.length} questions`)
    ]), el('div', { className: 'quiz-layout' }, [form, aside]));
  } catch (error) {
    root.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
  }
  return root;
};
