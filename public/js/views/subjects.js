import { api, session } from '../api.js';
import { button, el, emptyState, errorState, loadingState } from '../ui.js';

const introHeader = (subject = null) => el('header', { className: 'page-heading' }, [
  el('div', { className: 'page-heading-copy' }, [
    el('p', { className: 'eyebrow' }, subject ? 'Pick up a topic' : 'Your revision space'),
    el('h1', {}, subject ? subject.name : `Hi, ${session.user?.name?.split(' ')[0] ?? 'there'}.`),
    el('p', { className: 'lead' }, subject?.description || (subject ? 'Choose a short quiz to see what you know and what to revisit.' : 'Choose a subject and start with a short quiz. No long study session needed.'))
  ]),
  subject ? button('View all subjects', { variant: 'secondary', onClick: () => { window.location.hash = '#/subjects'; } }) : null
]);

const subjectCard = (subject, index) => el('article', { className: 'subject-card' }, [
  el('span', { className: 'subject-number' }, `Subject ${String(index + 1).padStart(2, '0')}`),
  el('h3', {}, subject.name),
  el('p', {}, subject.description || 'A collection of short revision quizzes.'),
  el('a', { className: 'card-link', href: `#/subjects/${subject._id}` }, 'Explore quizzes →')
]);

const quizCard = (quiz) => el('article', { className: 'quiz-card' }, [
  el('div', { className: 'meta-row' }, [el('span', { className: 'meta-tag' }, quiz.topic), el('span', { className: 'meta-tag' }, `${quiz.questions.length} questions`), quiz.timeLimitMinutes ? el('span', { className: 'meta-tag' }, `${quiz.timeLimitMinutes} min`) : null]),
  el('h3', {}, quiz.title),
  el('p', {}, quiz.description || `A quick check on ${quiz.topic.toLowerCase()}.`),
  el('a', { className: 'button card-link', href: `#/quiz/${quiz._id}` }, 'Start quiz')
]);

export const renderSubjects = async ({ subjectId } = {}) => {
  const root = el('div');
  root.append(loadingState('Finding your subjects…'));
  try {
    if (!subjectId) {
      const result = await api('/subjects?limit=100', { authenticated: false });
      root.replaceChildren(introHeader());
      if (!result.items.length) root.append(emptyState('No subjects yet', 'Your teacher has not published any subjects. Check back soon.'));
      else root.append(el('section', { className: 'subject-grid', 'aria-label': 'Available subjects' }, result.items.map(subjectCard)));
      return root;
    }
    const [subject, quizResult] = await Promise.all([
      api(`/subjects/${subjectId}`, { authenticated: false }),
      api(`/quizzes?subject=${encodeURIComponent(subjectId)}&limit=100`, { authenticated: false })
    ]);
    root.replaceChildren(introHeader(subject));
    const heading = el('div', { className: 'section-heading' }, [el('h2', {}, 'Short quizzes'), el('p', {}, 'Answer at your own pace.')]);
    root.append(heading);
    root.append(quizResult.items.length
      ? el('section', { className: 'quiz-grid', 'aria-label': 'Published quizzes' }, quizResult.items.map(quizCard))
      : emptyState('Nothing published yet', 'There are no quizzes for this subject yet. Try another subject.'));
  } catch (error) {
    root.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
  }
  return root;
};
