import { api, session } from '../api.js';
import { button, el, emptyState, errorState, loadingState } from '../ui.js';

const iconText = (name) => name.trim().slice(0, 1).toUpperCase();

const subjectCard = (subject, quizCount, index) => el('a', {
  className: `subject-book subject-book-${index % 4}`,
  href: `#/subjects/${subject._id}`,
  'aria-label': `${subject.name}. ${quizCount} ${quizCount === 1 ? 'quiz' : 'quizzes'}. Browse subject.`
}, [
  el('span', { className: 'book-topline', 'aria-hidden': 'true' }, 'REVISA · SUBJECT'),
  el('span', { className: 'book-initial', 'aria-hidden': 'true' }, iconText(subject.name)),
  el('span', { className: 'book-rule', 'aria-hidden': 'true' }),
  el('h3', { className: 'book-name' }, subject.name),
  subject.description ? el('span', { className: 'book-description' }, subject.description) : null,
  el('span', { className: 'book-count' }, `${quizCount} ${quizCount === 1 ? 'quiz' : 'quizzes'}`),
  el('span', { className: 'book-arrow', 'aria-hidden': 'true' }, '↗')
]);

const quizRow = (quiz, index) => el('article', { className: 'quiz-row' }, [
  el('span', { className: `quiz-row-icon quiz-tone-${index % 4}`, 'aria-hidden': 'true' }, String(index + 1).padStart(2, '0')),
  el('div', { className: 'quiz-row-copy' }, [
    el('p', { className: 'eyebrow' }, quiz.topic),
    el('h3', {}, quiz.title),
    el('p', { className: 'muted' }, quiz.description || `A focused check on ${quiz.topic}.`)
  ]),
  el('div', { className: 'quiz-row-meta' }, [
    el('span', { className: 'question-count' }, `${quiz.questions.length} ${quiz.questions.length === 1 ? 'question' : 'questions'}`),
    quiz.timeLimitMinutes ? el('span', { className: 'question-count' }, `${quiz.timeLimitMinutes} min`) : null,
    el('a', { className: 'button', href: `#/quiz/${quiz._id}` }, 'Open quiz')
  ])
]);

const pageHeading = (subject = null) => el('header', { className: 'page-heading subject-heading' }, [
  el('div', { className: 'page-heading-copy' }, [
    el('p', { className: 'eyebrow' }, subject ? 'Choose one topic' : 'Your revision space'),
    el('h1', {}, subject ? subject.name : `Hi, ${session.user?.name?.split(' ')[0] ?? 'there'}.`),
    el('p', { className: 'lead' }, subject?.description || (subject ? 'Pick a short quiz and see what you want to revisit.' : 'Pick a subject and start with a short quiz. Small steps add up.'))
  ]),
  subject ? button('All subjects', { variant: 'secondary', onClick: () => { window.location.hash = '#/subjects'; } }) : null
]);

export const renderSubjects = async ({ subjectId } = {}) => {
  const root = el('div', { className: subjectId ? '' : 'subjects-home' });
  if (!subjectId) {
    const browseButton = button('Browse subjects', { className: 'hero-browse', onClick: () => {
      const target = document.querySelector('#subject-list');
      target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    } });
    const bookList = el('div', { className: 'subject-grid', 'aria-label': 'Available subjects' });
    root.append(
      el('section', { className: 'subject-hero', 'aria-labelledby': 'subject-hero-title' }, [
        el('div', { className: 'subject-hero-content' }, [
          el('p', { className: 'hero-kicker' }, 'A little progress, every day'),
          el('h1', { id: 'subject-hero-title' }, 'Choose a subject'),
          el('p', { className: 'hero-subtitle' }, 'Pick a shelf and start revising.'),
          browseButton
        ])
      ]),
      el('section', { id: 'subject-list', className: 'subject-library', 'aria-labelledby': 'subject-list-title' }, [
        el('div', { className: 'library-heading' }, [
          el('div', {}, [el('p', { className: 'eyebrow' }, 'Your revision shelf'), el('h2', { id: 'subject-list-title' }, 'Browse subjects')]),
          el('p', { className: 'muted library-note' }, 'Choose a book to see its quizzes.')
        ]),
        bookList
      ])
    );
    bookList.replaceChildren(loadingState('Finding your subjects…'));
    try {
      const result = await api('/subjects?limit=100', { authenticated: false });
      const counts = await Promise.all(result.items.map(async (subject) => {
        const quizzes = await api(`/quizzes?subject=${encodeURIComponent(subject._id)}&limit=1`, { authenticated: false });
        return quizzes.total;
      }));
      if (!result.items.length) bookList.replaceChildren(emptyState('No subjects yet', 'Your teacher has not published any subjects. Check back soon.'));
      else bookList.replaceChildren(...result.items.map((subject, index) => subjectCard(subject, counts[index], index)));
    } catch (error) {
      bookList.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
    }
    return root;
  }

  root.append(loadingState('Finding your subjects…'));
  try {
    const [subject, quizResult, tutorialResult] = await Promise.all([
      api(`/subjects/${subjectId}`, { authenticated: false }),
      api(`/quizzes?subject=${encodeURIComponent(subjectId)}&limit=100`, { authenticated: false }),
      api(`/tutorials?subject=${encodeURIComponent(subjectId)}&limit=100`, { authenticated: false })
    ]);
    root.replaceChildren(pageHeading(subject));
    root.append(el('div', { className: 'section-heading' }, [
      el('h2', {}, 'Short quizzes'),
      el('p', {}, `${quizResult.total} ${quizResult.total === 1 ? 'topic' : 'topics'} to explore`)
    ]));
    root.append(quizResult.items.length
      ? el('section', { className: 'quiz-list', 'aria-label': 'Published quizzes' }, quizResult.items.map(quizRow))
      : emptyState('Nothing published yet', 'There are no quizzes for this subject yet. Try another subject.'));
    root.append(
      el('section', { className: 'student-tutorial-section' }, [
        el('div', { className: 'section-heading' }, [
          el('h2', {}, 'Video tutorials'),
          el('p', {}, `${tutorialResult.total} ${tutorialResult.total === 1 ? 'lesson' : 'lessons'} to explore`)
        ]),
        tutorialResult.items.length
          ? el('div', { className: 'student-tutorial-grid' }, tutorialResult.items.map((tutorial) => el('a', {
            className: 'student-tutorial-card',
            href: `https://www.youtube.com/watch?v=${encodeURIComponent(tutorial.videoId)}`,
            target: '_blank',
            rel: 'noopener noreferrer',
            'aria-label': `Watch ${tutorial.title} on YouTube`
          }, [
            el('span', { className: 'student-tutorial-thumb' }, [
              el('img', { src: `https://i.ytimg.com/vi/${encodeURIComponent(tutorial.videoId)}/hqdefault.jpg`, alt: '', loading: 'lazy' }),
              el('span', { className: 'tutorial-play-icon', 'aria-hidden': 'true' }, '▶')
            ]),
            el('span', { className: 'student-tutorial-copy' }, [
              el('span', { className: 'eyebrow' }, tutorial.topic),
              el('strong', {}, tutorial.title),
              tutorial.description ? el('span', {}, tutorial.description) : null
            ])
          ])))
          : emptyState('No tutorials yet', 'Your teacher has not added any video lessons for this subject.')
      ])
    );
  } catch (error) {
    root.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
  }
  return root;
};
