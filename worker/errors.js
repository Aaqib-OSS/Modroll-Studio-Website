// Errors can quote their input, so only an error's name and its code are logged: an Email Service error's
// `code`, or else the number a Workers AI message starts its code with.
export function errorLabel(error) {
  const code = typeof error?.code === 'string' && /^[A-Z_]+$/.test(error.code) ? error.code : null;
  return [error?.name, code ?? error?.message?.match(/\d{4,}/)?.[0]].filter(Boolean).join(' ');
}
