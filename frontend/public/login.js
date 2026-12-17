(() => {
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  let signup = false;
  let busy = false;
  function setMode(value) {
    if (busy) return;
    signup = value;
    $('title').textContent = signup ? 'Create your account' : 'Welcome back';
    $('subtitle').textContent = signup ? 'Join the Explore Ara community.' : 'Sign in to your Explore Ara account.';
    document.title = (signup ? 'Sign up' : 'Login') + ' | Explore Ara';
    $('nameField').hidden = !signup;
    $('name').required = signup;
    $('passwordHint').hidden = !signup;
    $('password').minLength = signup ? 8 : 1;
    $('password').autocomplete = signup ? 'new-password' : 'current-password';
    $('loginTab').setAttribute('aria-pressed', String(!signup));
    $('signupTab').setAttribute('aria-pressed', String(signup));
    $('submitBtn').textContent = signup ? 'Create account' : 'Login';
    $('message').textContent = '';
    $('message').className = 'message';
    $('password').value = '';
    $('password').type = 'password';
    $('showPassword').textContent = 'Show';
    $('showPassword').setAttribute('aria-pressed','false');
  }
  function destination(user) {
    const allowed = new Set(['/','/index.html','/places.html','/place-details.html','/admin.html','/my-places.html','/approvals.html','/users.html']);
    try {
      const url = new URL(params.get('next') || '/index.html', location.origin);
      if (url.origin === location.origin && allowed.has(url.pathname)) {
        if (['/admin.html','/approvals.html','/users.html'].includes(url.pathname) && !['admin','super_admin'].includes(user.role)) return '/index.html';
        return url.pathname + url.search + url.hash;
      }
    } catch {}
    return '/index.html';
  }
  $('loginTab').addEventListener('click', () => setMode(false));
  $('signupTab').addEventListener('click', () => setMode(true));
  $('showPassword').addEventListener('click', () => {
    const visible = $('password').type === 'password';
    $('password').type = visible ? 'text' : 'password';
    $('showPassword').textContent = visible ? 'Hide' : 'Show';
    $('showPassword').setAttribute('aria-pressed', String(visible));
  });
  $('authForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    $('submitBtn').disabled = true;
    $('message').className = 'message';
    $('message').textContent = '';
    try {
      const payload = {email:$('email').value.trim(),password:$('password').value};
      if (signup) payload.name = $('name').value.trim();
      const response = await fetch('/api/auth/' + (signup ? 'signup' : 'login'), {
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.user) throw new Error(data.message || 'Unable to connect to the account service.');
      $('message').className = 'message ok';
      $('message').textContent = signup ? 'Account created! Redirecting…' : 'Login successful! Redirecting…';
      location.replace(destination(data.user));
    } catch (error) { $('message').textContent = error.message === 'Failed to fetch' ? 'Server unavailable. Start the backend and try again.' : error.message; }
    finally { busy = false; $('submitBtn').disabled = false; }
  });
  setMode(params.get('mode') === 'signup');
  fetch('/api/auth/me',{cache:'no-store'}).then(r => r.ok ? r.json() : null).then(data => {if(data?.user && !busy) location.replace(destination(data.user));}).catch(() => {});
})();
