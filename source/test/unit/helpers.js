let nextId = 1000

export function makeRepo(overrides = {}) {
  const id = overrides.id ?? nextId++
  const name = overrides.name ?? `repo-${id}`
  return {
    id,
    name,
    full_name: `owner/${name}`,
    owner: { login: 'owner', avatar_url: '' },
    html_url: `https://github.com/owner/${name}`,
    description: 'Um projeto de teste',
    stargazers_count: 1234,
    forks_count: 56,
    language: 'JavaScript',
    topics: [],
    default_branch: 'main',
    updated_at: new Date().toISOString(),
    license: { spdx_id: 'MIT' },
    ...overrides,
  }
}

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

// Fixed sequence instead of Math.random, so query plans are predictable.
export function sequence(values) {
  let i = 0
  return () => values[i++ % values.length]
}
