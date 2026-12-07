export function siteAllowed(url, approved = []) {
  let u
  try { u = new URL(url) } catch { return false }
  if (!['http:', 'https:'].includes(u.protocol)) return false
  const host = u.hostname.toLowerCase()
  return approved.some((s) => host === s || host.endsWith(`.${s}`))
}
