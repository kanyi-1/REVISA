import { api, session } from '../api.js';
import { button, el, field, statusMessage, toast } from '../ui.js';

const intro = (registering = false) => el('section', { className: 'auth-intro' }, [
  el('p', { className: 'eyebrow' }, 'A little progress, every day'),
  el('h1', {}, registering ? 'Make revision feel doable.' : 'Ready for a quick win?'),
  el('p', { className: 'lead' }, registering
    ? 'Create your student account and turn spare minutes into solid understanding.'
    : 'Choose a topic, take a short quiz, and see what to review next.'),
  el('div', { className: 'auth-markers' }, [
    el('span', { className: 'pill' }, 'Short quizzes'),
    el('span', { className: 'pill' }, 'Clear results'),
    el('span', { className: 'pill' }, 'Lessons to revisit')
  ])
]);

const makeAuthForm = ({ registering, navigate }) => {
  const error = el('div');
  const form = el('form', { className: 'form-stack', novalidate: true });
  if (registering) form.append(field('Your name', 'name', { autocomplete: 'name', min: 2, max: 80, required: true }));
  form.append(
    field('Email address', 'email', { type: 'email', autocomplete: 'email', max: 254, required: true }),
    field('Password', 'password', { type: 'password', autocomplete: registering ? 'new-password' : 'current-password', min: 10, required: true, hint: registering ? 'Use at least 10 characters.' : undefined }),
    error,
    button(registering ? 'Create account' : 'Log in', { type: 'submit', className: 'submit-button' })
  );
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.replaceChildren();
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());
    try {
      const result = await api(registering ? '/auth/register' : '/auth/login', { method: 'POST', body: payload, authenticated: false });
      session.save(result);
      toast(registering ? 'Your account is ready.' : `Welcome back, ${result.user.name}.`);
      navigate('#/subjects');
    } catch (requestError) {
      error.replaceChildren(statusMessage(requestError.message));
    } finally {
      submit.disabled = false;
    }
  });
  return form;
};

export const renderLogin = ({ navigate }) => {
  return el('div', { className: 'auth-layout' }, [
    intro(false),
    el('section', { className: 'auth-panel surface' }, [
      el('div', { className: 'panel-header' }, [el('p', { className: 'eyebrow' }, 'Welcome back'), el('h2', {}, 'Log in to Revisa'), el('p', {}, 'Your next small step is waiting.')]),
      makeAuthForm({ registering: false, navigate }),
      el('p', { className: 'auth-switch' }, ['New here? ', el('a', { href: '#/register' }, 'Create a student account')])
    ])
  ]);
};

export const renderRegister = ({ navigate }) => {
  return el('div', { className: 'auth-layout' }, [
    intro(true),
    el('section', { className: 'auth-panel surface' }, [
      el('div', { className: 'panel-header' }, [el('p', { className: 'eyebrow' }, 'Start where you are'), el('h2', {}, 'Create your account'), el('p', {}, 'It takes a minute to get set up.')]),
      makeAuthForm({ registering: true, navigate }),
      el('p', { className: 'auth-switch' }, ['Already have an account? ', el('a', { href: '#/login' }, 'Log in')])
    ])
  ]);
};
