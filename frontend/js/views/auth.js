import { api, session } from '../api.js';
import { button, el, field, statusMessage, toast } from '../ui.js';

const makeAuthForm = ({ registering, navigate }) => {
  const error = el('div');
  const form = el('form', { className: 'form-stack auth-form', novalidate: true });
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
    submit.textContent = registering ? 'Creating account…' : 'Logging in…';
    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      const result = await api(registering ? '/auth/register' : '/auth/login', { method: 'POST', body: payload, authenticated: false });
      session.save(result);
      toast(registering ? 'Your account is ready.' : `Welcome back, ${result.user.name}.`);
      navigate(result.user.role === 'admin' ? '#/admin/dashboard' : '#/subjects');
    } catch (requestError) {
      error.replaceChildren(statusMessage(requestError.message));
    } finally {
      submit.disabled = false;
      submit.textContent = registering ? 'Create account' : 'Log in';
    }
  });
  return form;
};

const authView = ({ registering, navigate }) => el('section', { className: 'auth-page', 'aria-labelledby': 'auth-heading' }, [
  el('div', { className: 'auth-heading' }, [
    el('span', { className: 'auth-emblem', 'aria-hidden': 'true' }, 'R'),
    el('p', { className: 'eyebrow' }, registering ? 'Start where you are' : 'Welcome back'),
    el('h1', { id: 'auth-heading' }, registering ? 'Create your account' : 'Log in to Revisa'),
    el('p', { className: 'muted' }, registering ? 'A few short quizzes can make revision feel manageable.' : 'A short quiz is a good place to begin.')
  ]),
  el('section', { className: 'auth-panel surface' }, [
    makeAuthForm({ registering, navigate }),
    el('p', { className: 'auth-switch' }, registering
      ? ['Already have an account? ', el('a', { href: '#/login' }, 'Log in')]
      : ['New to Revisa? ', el('a', { href: '#/register' }, 'Create a student account')])
  ])
]);

export const renderLogin = ({ navigate }) => authView({ registering: false, navigate });
export const renderRegister = ({ navigate }) => authView({ registering: true, navigate });
