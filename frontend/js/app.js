import { api, session } from './api.js';
import { button, el, loadingState, toast } from './ui.js';
import { renderLogin, renderRegister } from './views/auth.js';
import { renderSubjects } from './views/subjects.js';
import { renderQuiz } from './views/quiz.js';
import { renderResults } from './views/results.js';
import { renderHistory } from './views/history.js';
import { renderAdmin } from './views/admin.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#primary-nav');
const accountNav = document.querySelector('#account-nav');
document.querySelector('#year').textContent = String(new Date().getFullYear());
let renderVersion = 0;

const navigate = (destination) => { window.location.hash = destination; };

const link = (label, href, current) => el('a', {
  className: 'nav-link',
  href,
  ...(current ? { 'aria-current': 'page' } : {})
}, label);

const updateNavigation = (route) => {
  const user = session.user;
  const current = route[0] ?? 'subjects';
  nav.replaceChildren(
    link('Subjects', '#/subjects', current === 'subjects' || current === 'quiz' || current === 'results'),
    ...(user && user.role !== 'admin' ? [link('My history', '#/history', current === 'history')] : []),
    ...(user?.role === 'admin' ? [link('Manage content', '#/admin', current === 'admin')] : [])
  );
  accountNav.replaceChildren();
  if (!user) {
    accountNav.append(el('a', { className: 'button button-quiet', href: '#/login' }, 'Log in'));
    accountNav.append(el('a', { className: 'button button-small', href: '#/register' }, 'Sign up'));
    return;
  }
  accountNav.append(el('span', { className: 'user-label', title: user.email }, user.name));
  accountNav.append(button('Log out', { variant: 'secondary', className: 'button-small', onClick: async () => {
    try { await api('/auth/logout', { method: 'POST' }); }
    catch { /* Client session still needs to end if the network is unavailable. */ }
    session.clear();
    toast('You are logged out.');
    navigate('#/login');
  } }));
};

const parseRoute = () => {
  const raw = window.location.hash.replace(/^#\/?/, '');
  return raw.split('/').filter(Boolean);
};

const render = async () => {
  const version = ++renderVersion;
  if (window.__revisaQuizTimer) clearInterval(window.__revisaQuizTimer);
  const route = parseRoute();
  const [page = 'subjects', id] = route;
  updateNavigation(route);
  app.setAttribute('aria-busy', 'true');
  app.replaceChildren(loadingState('Opening your revision space…'));
  let view;
  try {
    if ((page === 'login' || page === 'register') && session.token) { navigate(session.user?.role === 'admin' ? '#/admin/dashboard' : '#/subjects'); return; }
    if (page === 'login') view = renderLogin({ navigate });
    else if (page === 'register') view = renderRegister({ navigate });
    else if (page === 'subjects') view = await renderSubjects({ subjectId: id });
    else if (session.user?.role === 'admin' && (page === 'history' || page === 'results')) {
      // Quiz history and results belong to students; teachers review them in the workspace.
      navigate('#/admin/results');
      return;
    } else if (session.user?.role === 'admin' && page === 'quiz') {
      view = el('section', { className: 'error-state' }, [el('h3', {}, 'Quizzes are for students'), el('p', {}, 'Log in with a student account to take this quiz.'), el('a', { className: 'button', href: '#/admin/quizzes' }, 'Manage quizzes')]);
    } else if (page === 'quiz') {
      if (!session.token) { navigate('#/login'); return; }
      view = await renderQuiz({ quizId: id, navigate });
    } else if (page === 'results') {
      if (!session.token) { navigate('#/login'); return; }
      view = await renderResults({ attemptId: id, navigate });
    } else if (page === 'history') {
      if (!session.token) { navigate('#/login'); return; }
      view = await renderHistory({ navigate });
    } else if (page === 'admin') {
      if (!session.token) { navigate('#/login'); return; }
      if (session.user?.role !== 'admin') view = el('section', { className: 'error-state', role: 'alert' }, [el('h3', {}, 'Teacher access only'), el('p', {}, 'Your account does not have permission to manage subjects and quizzes.'), el('a', { className: 'button', href: '#/subjects' }, 'Back to subjects')]);
      else view = await renderAdmin({ navigate, section: id ?? 'dashboard' });
    } else view = el('section', { className: 'error-state', role: 'alert' }, [el('h3', {}, 'Page not found'), el('p', {}, 'That page is not available.'), el('a', { className: 'button', href: '#/subjects' }, 'Go to subjects')]);
    if (version !== renderVersion) return;
    app.replaceChildren(view);
    app.setAttribute('aria-busy', 'false');
    const heading = app.querySelector('h1');
    if (heading && route.length) {
      heading.tabIndex = -1;
      if (page !== 'subjects' || id) heading.focus({ preventScroll: true });
    }
  } catch (error) {
    if (version !== renderVersion) return;
    app.replaceChildren(el('section', { className: 'error-state', role: 'alert' }, [el('h3', {}, 'Page unavailable'), el('p', {}, error.message), el('a', { className: 'button', href: '#/subjects' }, 'Go to subjects')]));
    app.setAttribute('aria-busy', 'false');
  }
};

window.addEventListener('hashchange', render);
window.addEventListener('revisa:session-expired', () => {
  toast('Your login expired. Log in to continue.', 'error');
  navigate('#/login');
});
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', render, { once: true });
else render();
