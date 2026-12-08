// function getCookie(name) {
//   const match = document.cookie.match(
//     new RegExp(`(^| )${name}=([^;]+)`)
//   );

//   return match ? decodeURIComponent(match[2]) : null;
// }

// // Get CSRF token from backend
// async function ensureCsrfToken() {
//   let token = getCookie('csrf_token');

//   if (!token) {
//     const res = await fetch('/api/auth/csrf', {
//       method: 'GET',
//       credentials: 'include',
//     });

//     if (!res.ok) {
//       throw new Error('Unable to get CSRF token');
//     }

//     const data = await res.json();
//     token = data.csrfToken || getCookie('csrf_token');
//   }

//   if (!token) {
//     throw new Error('CSRF token is missing');
//   }

//   return token;
// }

// // Common API request function
// export async function apiRequest(path, options = {}) {
//   const method = (options.method || 'GET').toUpperCase();

//   const headers = {
//     'Content-Type': 'application/json',
//     ...(options.headers || {}),
//   };

//   // Add CSRF token for POST, PUT, PATCH and DELETE
//   if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
//     const csrfToken = await ensureCsrfToken();
//     headers['X-CSRF-Token'] = csrfToken;
//   }

//   let response;

//   try {
//     console.log('API Request:', path);
//     console.log('Method:', method);

//     response = await fetch(path, {
//       ...options,
//       method,
//       headers,
//       credentials: 'include',
//       body:
//         options.body !== undefined
//           ? JSON.stringify(options.body)
//           : undefined,
//     });

//   } catch (error) {
//     console.error('API Network Error:', error);
//     throw new Error(
//       'Cannot connect to server. Please check backend connection.'
//     );
//   }

//   const contentType = response.headers.get('content-type') || '';

//   const data = contentType.includes('application/json')
//     ? await response.json()
//     : null;

//   if (!response.ok) {
//     const error = new Error(
//       data?.error || `Request failed (${response.status})`
//     );

//     error.status = response.status;
//     error.data = data;

//     throw error;
//   }

//   return data;
// }



//const API_BASE_URL = 'https://smartstock-br7b.onrender.com';
const API_BASE_URL = import.meta.env.VITE_API_URL;
// Get cookie by name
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
    const res = await fetch(`${API_BASE_URL}/api/auth/csrf`, {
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
    ...(options.headers || {}),
  };

  // Set Content-Type only for JSON requests
  if (
    !(options.body instanceof FormData) &&
    !headers['Content-Type'] &&
    !headers['content-type']
  ) {
    headers['Content-Type'] = 'application/json';
  }

  // Add CSRF token for modifying requests
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = await ensureCsrfToken();
    headers['X-CSRF-Token'] = csrfToken;
  }

  let response;

  try {
    console.log('API Request:', `${API_BASE_URL}${path}`);
    console.log('Method:', method);

    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      method,
      headers,
      credentials: 'include',
      body:
        options.body !== undefined
          ? options.body instanceof FormData
            ? options.body
            : JSON.stringify(options.body)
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
