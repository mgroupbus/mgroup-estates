/* Password gate for /admin, run at Vercel's edge before any file is served.
 *
 * The admin pages were being handed to anyone who asked. The data behind
 * them is safe — row level security returns nothing to the public key —
 * but the pages themselves map out the whole system: table names, function
 * names, which endpoint does what. That is a head start nobody outside
 * needs.
 *
 * Why not Vercel's own Deployment Protection: on the Hobby plan it guards
 * preview deployments, not the production domain, which is exactly the one
 * that matters here. This gate is scoped to /admin and leaves every public
 * page untouched.
 *
 * It fails OPEN when ADMIN_USER and ADMIN_PASS are not set in the project's
 * environment variables. That is deliberate: shipping a lock whose key does
 * not exist yet would shut the owner out of their own booking system with
 * no way back in. Until those two variables are set this file changes
 * nothing, and the admin pages stay exactly as public as they are today.
 */

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};

export default function middleware(request) {
  const user = process.env.ADMIN_USER;
  const pass = process.env.ADMIN_PASS;

  /* no credentials configured — do not lock anyone out */
  if (!user || !pass) return;

  const header = request.headers.get('authorization') || '';
  if (header.startsWith('Basic ')) {
    let decoded = '';
    try {
      decoded = atob(header.slice(6));
    } catch (e) {
      decoded = '';
    }
    /* split on the first colon only: a password may contain colons */
    const cut = decoded.indexOf(':');
    if (cut > -1) {
      const gotUser = decoded.slice(0, cut);
      const gotPass = decoded.slice(cut + 1);
      if (safeEqual(gotUser, user) && safeEqual(gotPass, pass)) return;
    }
  }

  return new Response('Authentication required', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="MGROUP Admin", charset="UTF-8"',
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}

/* compare in constant time, so a wrong password cannot be narrowed down by
   how long the answer took */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
