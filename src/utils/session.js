export function getStoredUser() {
  try {
    const usuarioJson = localStorage.getItem('pdv_user');
    return usuarioJson ? JSON.parse(usuarioJson) : null;
  } catch {
    return null;
  }
}
