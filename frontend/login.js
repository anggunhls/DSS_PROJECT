
const API_URL = 'https://dss-backend-pink.vercel.app/api/login';

const loginForm = document.getElementById('loginForm');
const loginMessage = document.getElementById('loginMessage');

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  loginMessage.textContent = 'Memproses login...';

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Login gagal');
    }

    // Simpan token dan informasi akun
    localStorage.setItem('desa_token', result.token);
    localStorage.setItem('desa_current_user', JSON.stringify(result.data));
    localStorage.setItem('desa_user_role', result.data.role);

    // Arahkan ke dashboard
    window.location.href = 'index3.html';

  } catch (error) {
    loginMessage.textContent = error.message;
  }
});
