import { beforeEach, describe, expect, it, vi } from 'vitest'

// Runs the deferred work at once and keeps it to be awaited.
const later: Promise<unknown>[] = []
const after = vi.fn((work: () => Promise<unknown>) => {
  later.push(work())
})
vi.mock('next/server', () => ({ after: (work: () => Promise<unknown>) => after(work) }))

const { postSignup, reportSignup } = await import('../src/lib/signup-notify')

const user = { name: 'Ann', email: 'ann@example.com' }
const ok = () => vi.fn(async () => new Response('{}'))

beforeEach(() => {
  later.length = 0
  after.mockClear()
})

describe('postSignup', () => {
  it('sends nothing without a secret', async () => {
    const send = ok()
    await postSignup(user, '', send)
    expect(send).not.toHaveBeenCalled()
  })

  it('posts the site and the person with the secret', async () => {
    const send = ok()
    await postSignup(user, 's3cret', send)
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://www.masao.xyz/api/signups')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer s3cret')
    expect(JSON.parse(init.body as string)).toEqual({ site: 'copperanalytics.com', ...user })
  })

  it('swallows a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const send = vi.fn(async () => Promise.reject(new Error('down')))
    await expect(postSignup(user, 's3cret', send)).resolves.toBeUndefined()
  })
})

describe('reportSignup', () => {
  it('posts after the response for a new account', async () => {
    const send = ok()
    await reportSignup(user, { signupNotifySecret: 's3cret', demoLogin: false }, send)
    await Promise.all(later)
    expect(after).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledOnce()
  })

  it('reports nothing on an instance with the demo login on', async () => {
    const send = ok()
    await reportSignup(user, { signupNotifySecret: 's3cret', demoLogin: true }, send)
    expect(after).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })

  it('posts straight away outside a request', async () => {
    after.mockImplementationOnce(() => {
      throw new Error('after() outside a request scope')
    })
    const send = ok()
    await reportSignup(user, { signupNotifySecret: 's3cret', demoLogin: false }, send)
    expect(send).toHaveBeenCalledOnce()
  })
})
