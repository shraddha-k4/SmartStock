// function getCookie(name) {
//   const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
//   return match ? decodeURIComponent(match[2]) : null;
// }

// async function ensureCsrfToken() {
//   let token = getCookie('csrf_token');
//   if (!token) {
//     const res = await fetch('/api/auth/csrf', { credentials: 'include' });
//     if (res.ok) {
//       const data = await res.json();
//       token = data.csrfToken || getCookie('csrf_token');
//     }
//   }
//   return token;
// }

// export async function apiRequest(path, options = {}) {
//   const method = (options.method || 'GET').toUpperCase();
//   const headers = {
//     'Content-Type': 'application/json',
//     ...(options.headers || {}),
//   };

//   if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
//     const csrf = await ensureCsrfToken();
//     if (csrf) {
//       headers['X-CSRF-Token'] = csrf;
//     }
//   }

//   const res = await fetch(path, {
//     ...options,
//     method,
//     headers,
//     credentials: 'include',
//     body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
//   });

//   const contentType = res.headers.get('content-type') || '';
//   const data = contentType.includes('application/json') ? await res.json() : null;

//   if (!res.ok) {
//     const err = new Error(data?.error || `Request failed (${res.status})`);
//     err.status = res.status;
//     err.data = data;
//     throw err;
//   }

//   return data;
// }



function getCookie(name) {
  const match = document.cookie.match(
    new RegExp(`(^| )${name}=([^;]+)`)
  );

  return match ? decodeURIComponent(match[2]) : null;
}

// Get CSRF token from backend
async function ensureCsrfToken() {
  let token = getCookie('csrf_token');

  if (!token) {
    const res = await fetch('/api/auth/csrf', {
      method: 'GET',
      credentials: 'include',
    });

    if (!res.ok) {
      throw new Error('Unable to get CSRF token');
    }

    const data = await res.json();
    token = data.csrfToken || getCookie('csrf_token');
  }

  if (!token) {
    throw new Error('CSRF token is missing');
  }

  return token;
}

// Common API request function
export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  // Add CSRF token for POST, PUT, PATCH and DELETE
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = await ensureCsrfToken();
    headers['X-CSRF-Token'] = csrfToken;
  }

  let response;

  try {
    console.log('API Request:', path);
    console.log('Method:', method);

    response = await fetch(path, {
      ...options,
      method,
      headers,
      credentials: 'include',
      body:
        options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
    });

  } catch (error) {
    console.error('API Network Error:', error);
    throw new Error(
      'Cannot connect to server. Please check backend connection.'
    );
  }

  const contentType = response.headers.get('content-type') || '';

  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const error = new Error(
      data?.error || `Request failed (${response.status})`
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
}
