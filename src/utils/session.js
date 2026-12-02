export function getStoredUser() {
  try {
    const i = localStorage.getItem('pdv_user');
    return i ? JSON.parse(i) : null;
  } catch {
    return null;
  }
}
