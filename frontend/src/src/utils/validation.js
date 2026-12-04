export function validateLoginCredentials({ userId, password }) {
  const trimmedId = String(userId ?? '').trim();
  if (!trimmedId || !password) {
    return {
      valid: false,
      message: 'User ID and Password are required to authenticate.',
    };
  }
  return { valid: true, message: '' };
}
