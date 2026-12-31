export const el = (tag, attributes = {}, children = []) => {
  // SVG icons only draw when they are created in the SVG namespace.
  const isSvg = tag === 'svg' || tag === 'path';
  const node = isSvg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'className') node.setAttribute('class', value);
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'checked' || key === 'disabled' || key === 'required' || key === 'multiple') node[key] = Boolean(value);
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, String(value));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
};

export const button = (label, { variant = '', className = '', type = 'button', onClick, disabled = false, title } = {}) =>
  el('button', { type, className: ['button', variant && `button-${variant}`, className].filter(Boolean).join(' '), onClick, disabled, title }, label);

export const field = (labelText, name, { type = 'text', value = '', placeholder = '', required = false, min, max, hint, className = '' } = {}) => {
  const id = `field-${name}-${Math.random().toString(36).slice(2, 8)}`;
  const control = type === 'textarea'
    ? el('textarea', { id, name, className: 'textarea', placeholder, required, maxlength: max, minlength: min }, value)
    : el(type === 'select' ? 'select' : 'input', { id, name, type: type === 'select' ? undefined : type, className: type === 'select' ? 'select' : 'input', placeholder, required, min, max, maxlength: max, minlength: min, value });
  return el('div', { className: `field ${className}` }, [
    el('label', { for: id }, labelText),
    control,
    hint ? el('p', { className: 'field-hint' }, hint) : null
  ]);
};

export const statusMessage = (message, kind = 'error') => el('p', { className: kind === 'success' ? 'inline-success' : 'inline-error', role: kind === 'success' ? 'status' : 'alert' }, message);

export const loadingState = (message = 'Loading…') => el('div', { className: 'loading-block', role: 'status', 'aria-busy': 'true' }, [
  el('span', { className: 'loading-dot', 'aria-hidden': 'true' }), message
]);

export const emptyState = (title, message, action) => el('section', { className: 'empty-state', role: 'status' }, [
  el('h3', {}, title), el('p', {}, message), action ?? null
]);

export const errorState = (message, onRetry) => el('section', { className: 'error-state', role: 'alert' }, [
  el('h3', {}, 'We could not load this page'),
  el('p', {}, message),
  onRetry ? button('Try again', { variant: 'secondary', onClick: onRetry }) : null
]);

let toastTimeout;
export const toast = (message, kind = 'success') => {
  const region = document.querySelector('#toast-region');
  region.replaceChildren(el('div', { className: `toast ${kind === 'error' ? 'is-error' : 'is-success'}`, role: 'status' }, message));
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => region.replaceChildren(), 3500);
};

export const formatDate = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
export const escapeText = (value) => String(value ?? '');
