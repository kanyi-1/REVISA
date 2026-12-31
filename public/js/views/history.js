import { api } from '../api.js';
import { button, el, emptyState, errorState, formatDate, loadingState } from '../ui.js';

export const renderHistory = async ({ navigate }) => {
  const root = el('div');
  root.append(loadingState('Loading your quiz history…'));
  try {
    const result = await api('/students/me/attempts?limit=100');
    root.replaceChildren(el('header', { className: 'page-heading' }, [
      el('div', { className: 'page-heading-copy' }, [el('p', { className: 'eyebrow' }, 'Your progress'), el('h1', {}, 'Quiz history'), el('p', { className: 'lead' }, 'Every attempt gives you a clearer next step.')]),
      button('Browse subjects', { variant: 'secondary', onClick: () => navigate('#/subjects') })
    ]));
    const attempts = result.items;
    if (!attempts.length) {
      root.append(emptyState('Your first quiz is waiting', 'Complete a short quiz and your score will appear here.', button('Explore subjects', { onClick: () => navigate('#/subjects') })));
      return root;
    }
    const cards = attempts.map((attempt) => {
      const quiz = attempt.quiz ?? {};
      const submitted = attempt.status === 'submitted';
      return el('article', { className: 'history-card' }, [
        el('div', { className: 'meta-row' }, [el('span', { className: 'meta-tag' }, quiz.topic ?? 'Quiz'), el('span', { className: `status-badge ${submitted ? '' : 'is-muted'}` }, submitted ? 'Submitted' : 'In progress')]),
        el('h3', {}, quiz.title ?? 'Quiz'),
        el('p', { className: 'small muted' }, formatDate(attempt.submittedAt ?? attempt.startedAt)),
        submitted ? el('p', { className: 'history-score' }, `${attempt.percentage}% · ${attempt.score}/${attempt.total}`) : el('p', { className: 'small muted' }, 'Continue where you left off.'),
        button(submitted ? 'Review result' : 'Continue quiz', { variant: 'secondary', onClick: () => navigate(submitted ? `#/results/${attempt.id}` : `#/quiz/${attempt.quiz?._id ?? attempt.quiz}`) })
      ]);
    });
    root.append(el('section', { className: 'history-grid', 'aria-label': 'Previous attempts' }, cards));
  } catch (error) {
    root.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
  }
  return root;
};
