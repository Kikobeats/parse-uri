'use strict'

const BACKSLASH_IS_SLASH = /^(?:(?:https?|wss?|ftp|file):|[\\/]{2})/i
const SCHEMELESS_SLASH_RUN = /^\/{3,}/
const FILE_DRIVE_LETTER_AUTHORITY = /^(file:\/\/)(?=[a-z][:|](?:[/?#]|$))/i
const TAB_NEWLINE_OR_BACKSLASH = /[\t\n\r\\]/
const TABS_AND_NEWLINES = /[\t\n\r]/g
const LAST_CONTROL_OR_SPACE = 0x20
const HOST_AND_PORT = /^(\[[^\]]*\]|[^:]*)(?::(\d*))?$/
const LEADING_ZEROS = /^0+(?=\d)/

const trimControlAndSpace = str => {
  let start = 0
  let end = str.length
  while (start < end && str.charCodeAt(start) <= LAST_CONTROL_OR_SPACE) start++
  while (end > start && str.charCodeAt(end - 1) <= LAST_CONTROL_OR_SPACE) end--
  return str.slice(start, end)
}

const backslashesToSlashes = str => {
  const queryOrHash = str.search(/[?#]/)
  const end = queryOrHash === -1 ? str.length : queryOrHash
  return str.slice(0, end).replace(/\\/g, '/') + str.slice(end)
}

const unifySeparators = str => {
  if (!TAB_NEWLINE_OR_BACKSLASH.test(str)) return str
  const stripped = str.replace(TABS_AND_NEWLINES, '')
  return BACKSLASH_IS_SLASH.test(stripped)
    ? backslashesToSlashes(stripped)
    : stripped
}

const replaceIfMatches = (str, pattern, replacement) =>
  pattern.test(str) ? str.replace(pattern, replacement) : str

const normalize = input => {
  const unified = unifySeparators(trimControlAndSpace(String(input)))
  const collapsed = replaceIfMatches(unified, SCHEMELESS_SLASH_RUN, '//')
  return replaceIfMatches(collapsed, FILE_DRIVE_LETTER_AUTHORITY, '$1/')
}

const parseUserInfo = userInfo => {
  const colon = userInfo.indexOf(':')
  return colon === -1
    ? { userInfo, username: userInfo, password: '' }
    : {
        userInfo,
        username: userInfo.slice(0, colon),
        password: userInfo.slice(colon + 1)
      }
}

const parseHostAndPort = hostAndPort => {
  const matches = hostAndPort.includes(':') && HOST_AND_PORT.exec(hostAndPort)
  if (!matches) return { hostname: hostAndPort, rawPort: '' }
  const [, hostname, port = ''] = matches
  return { hostname, rawPort: port.replace(LEADING_ZEROS, '') }
}

const NO_USER_INFO = parseUserInfo('')

module.exports = (str, opts = {}) => {
  if (!str) return undefined

  // Single regex pattern - handles both strict and loose modes
  const pattern = opts.strictMode
    ? /^(?:([^:/?#]+):)?(?:\/\/([^/?#]*)|([^?#]*?))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?/
    : /^(?:([^:/?#.]+):)?(?:\/\/([^/?#]*)|([^?#]*?))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?/

  const matches = pattern.exec(normalize(str))
  if (!matches) return undefined

  const [
    ,
    protocol = '',
    authority = '',
    schemePart = '',
    path = '',
    query = '',
    anchor = ''
  ] = matches

  const actualPath = authority ? path : schemePart + path
  const pathname = authority
    ? actualPath.startsWith('/')
      ? actualPath
      : actualPath
        ? `/${actualPath}`
        : '/'
    : actualPath

  const at = authority.lastIndexOf('@')
  const { userInfo, username, password } =
    at === -1 ? NO_USER_INFO : parseUserInfo(authority.slice(0, at))
  const { hostname, rawPort } = parseHostAndPort(authority.slice(at + 1))

  const scheme = protocol.toLowerCase()
  const port =
    (rawPort === '80' && scheme === 'http') ||
    (rawPort === '443' && scheme === 'https')
      ? ''
      : rawPort
  const host = port ? `${hostname}:${port}` : hostname
  const origin =
    scheme === 'http' || scheme === 'https' ? `${scheme}://${host}` : ''

  return {
    href: str,
    protocol: protocol ? `${protocol}:` : '',
    authority,
    search: query ? `?${query}` : '',
    hash: anchor ? `#${anchor}` : '',
    userInfo,
    username,
    password,
    host,
    hostname,
    port,
    pathname,
    searchParams: new URLSearchParams(query),
    origin
  }
}
