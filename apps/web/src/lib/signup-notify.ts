import { after } from 'next/server'

// Tells masao.xyz, the owner's dashboard, that someone signed up on copperanalytics.com, so the
// owner's phone gets a push notification. It runs only where SIGNUP_NOTIFY_SECRET is set, which is
// the hosted service alone, so a self-hosted copy never sends anything.
const ENDPOINT = 'https://www.masao.xyz/api/signups'
const SITE = 'copperanalytics.com'
const TIMEOUT_MS = 5000

interface NewUser {
  name: string | null
  email: string | null
}

/** Never throws and gives up after five seconds: a sign-up must not depend on it. */
export async function postSignup(
  user: NewUser,
  secret: string | undefined,
  send: typeof fetch = fetch,
): Promise<void> {
  if (!secret) return
  try {
    const res = await send(ENDPOINT, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
      body: JSON.stringify({ site: SITE, name: user.name, email: user.email }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) console.error(`[signup-notify] masao.xyz answered ${res.status}`)
  } catch (error) {
    console.error('[signup-notify] failed', error)
  }
}

/**
 * Called when Better Auth creates a user, which only a first sign-in with GitHub, Google or
 * JustAuth does. The seeded demo account is written straight to the database, and an instance
 * with the demo login on is a trial, so neither is reported. The post goes out once the response
 * is sent, or straight away outside a request.
 */
export async function reportSignup(
  user: NewUser,
  config: { signupNotifySecret?: string; demoLogin: boolean },
  send: typeof fetch = fetch,
): Promise<void> {
  if (config.demoLogin || !config.signupNotifySecret) return
  const post = () => postSignup(user, config.signupNotifySecret, send)
  try {
    after(post)
  } catch {
    await post()
  }
}
