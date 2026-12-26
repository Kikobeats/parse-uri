'use strict'

const parseURI = require('..')

const test = require('ava').default

test('valid', t => {
  ;[
    'https://github.com/garycourt/uri-js',
    'magnet:?xt=urn:sha1:PDAQRAOQQRYS76MRZJ33LK4MMVZBDSCL',
    'https://🐀.ws/🐀🐀'
  ].forEach(function (url) {
    t.truthy(parseURI(url).protocol)
  })
})

test('invalid', t => {
  ;[undefined, null, false, ''].forEach(function (url) {
    t.is(parseURI(url), undefined)
  })
})

test('avoid DoS attacks', t => {
  const input = '0' + '@/@.44'.repeat(45502) + '\x00.'.repeat(45502)
  const now = new Date()
  parseURI(input)
  t.true(Date.now() - now < 100)
})

test('empty relative path', t => {
  // Test URLs that have no path/relative component
  const testCases = [
    'https://example.com',
    'http://localhost',
    'ftp://files.example.com'
  ]

  testCases.forEach(url => {
    const result = parseURI(url)
    t.truthy(result)
    t.is(result.pathname, '/') // Spec compliant: authority URLs always have '/' pathname
  })
})

test('path without directory structure', t => {
  // Test URLs/paths that have a relative path but no directory separators
  const testCases = ['filename.txt', 'document', 'index.html']

  testCases.forEach(url => {
    const result = parseURI(url, { strictMode: true })
    t.truthy(result)
    t.is(result.pathname, url)
  })
})

test('regex match failure edge cases', t => {
  // Test extreme edge cases that might cause regex to fail
  const extremeCases = [
    // Very large strings that might cause regex engine issues
    'x'.repeat(100000),
    // Strings with many nested groups that might cause backtracking
    '('.repeat(1000) + ')'.repeat(1000),
    // Unicode edge cases
    '\uD800', // lone high surrogate
    '\uDFFF', // lone low surrogate
    // Null bytes and control characters in unusual combinations
    '\0'.repeat(1000),
    // String that might trigger regex engine limits
    'a:'.repeat(10000) + '@'.repeat(10000)
  ]

  extremeCases.forEach(testCase => {
    // These should either parse successfully or return undefined
    // The point is to test the defensive null check in line 37
    const result = parseURI(testCase)
    // Should not throw an error and result should be defined or undefined
    t.true(result === undefined || typeof result === 'object')
  })
})

test('mailto:john@example.com', t => {
  const result = parseURI('mailto:john@example.com')
  t.truthy(result)
  t.is(result.protocol, 'mailto:')
  t.is(result.authority, '')
  t.is(result.pathname, 'john@example.com')
  t.is(result.search, '')
  t.true(result.searchParams instanceof URLSearchParams)
  t.is(result.searchParams.toString(), '')
})

test('mailto:test@domain.com?subject=Hello&body=World', t => {
  const result = parseURI('mailto:test@domain.com?subject=Hello&body=World')
  t.truthy(result)
  t.is(result.protocol, 'mailto:')
  t.is(result.authority, '')
  t.is(result.pathname, 'test@domain.com')
  t.is(result.search, '?subject=Hello&body=World')
  t.true(result.searchParams instanceof URLSearchParams)
  t.is(result.searchParams.get('subject'), 'Hello')
  t.is(result.searchParams.get('body'), 'World')
  t.is(result.searchParams.toString(), 'subject=Hello&body=World')
})

test('tel:+1-555-123-4567', t => {
  const result = parseURI('tel:+1-555-123-4567')
  t.truthy(result)
  t.is(result.protocol, 'tel:')
  t.is(result.pathname, '+1-555-123-4567')
})

test('tel:555-1234', t => {
  const result = parseURI('tel:555-1234')
  t.truthy(result)
  t.is(result.protocol, 'tel:')
  t.is(result.pathname, '555-1234')
})

test('ftp://ftp.example.com/path/file.txt', t => {
  const result = parseURI('ftp://ftp.example.com/path/file.txt')
  t.truthy(result)
  t.is(result.protocol, 'ftp:')
  t.is(result.authority, 'ftp.example.com')
  t.is(result.pathname, '/path/file.txt')
  t.is(result.host, 'ftp.example.com')
  t.is(result.hostname, 'ftp.example.com')
})

test('ftp://user:pass@ftp.example.com:21/dir/', t => {
  const result = parseURI('ftp://user:pass@ftp.example.com:21/dir/')
  t.truthy(result)
  t.is(result.protocol, 'ftp:')
  t.is(result.authority, 'user:pass@ftp.example.com:21')
  t.is(result.host, 'ftp.example.com:21')
  t.is(result.hostname, 'ftp.example.com')
  t.is(result.port, '21')
  t.is(result.username, 'user')
  t.is(result.password, 'pass')
})

test('file:///path/to/file.txt', t => {
  const result = parseURI('file:///path/to/file.txt')
  t.truthy(result)
  t.is(result.protocol, 'file:')
  t.is(result.authority, '')
  t.is(result.pathname, '/path/to/file.txt')
})

test('file://localhost/path/to/file.txt', t => {
  const result = parseURI('file://localhost/path/to/file.txt')
  t.truthy(result)
  t.is(result.protocol, 'file:')
  t.is(result.authority, 'localhost')
  t.is(result.pathname, '/path/to/file.txt')
  t.is(result.host, 'localhost')
  t.is(result.hostname, 'localhost')
})

test('data:text/plain;base64,SGVsbG8gV29ybGQ=', t => {
  const result = parseURI('data:text/plain;base64,SGVsbG8gV29ybGQ=')
  t.truthy(result)
  t.is(result.protocol, 'data:')
  t.is(result.pathname, 'text/plain;base64,SGVsbG8gV29ybGQ=')
})

test('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...', t => {
  const result = parseURI('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...')
  t.truthy(result)
  t.is(result.protocol, 'data:')
  t.is(result.pathname, 'image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...')
})

test('javascript:alert("Hello World")', t => {
  const result = parseURI('javascript:alert("Hello World")')
  t.truthy(result)
  t.is(result.protocol, 'javascript:')
  t.is(result.pathname, 'alert("Hello World")')
})

test('myapp://action/path?param=value', t => {
  const result = parseURI('myapp://action/path?param=value')
  t.truthy(result)
  t.is(result.protocol, 'myapp:')
  t.is(result.authority, 'action')
  t.is(result.pathname, '/path')
  t.is(result.search, '?param=value')
  t.true(result.searchParams instanceof URLSearchParams)
  t.is(result.searchParams.get('param'), 'value')
})

test('steam://rungameid/12345', t => {
  const result = parseURI('steam://rungameid/12345')
  t.truthy(result)
  t.is(result.protocol, 'steam:')
  t.is(result.authority, 'rungameid')
  t.is(result.pathname, '/12345')
})

test('http2://example.com/path', t => {
  const result = parseURI('http2://example.com/path')
  t.truthy(result)
  t.is(result.protocol, 'http2:')
  t.is(result.authority, 'example.com')
  t.is(result.pathname, '/path')
})

test('mailto: (empty protocol content)', t => {
  const result = parseURI('mailto:')
  t.truthy(result)
  t.is(result.protocol, 'mailto:')
  t.is(result.pathname, '')
})

test('verylongprotocolname://example.com', t => {
  const result = parseURI('verylongprotocolname://example.com')
  t.truthy(result)
  t.is(result.protocol, 'verylongprotocolname:')
  t.is(result.authority, 'example.com')
})

test('custom:?query=value (protocol with query but no path)', t => {
  const result = parseURI('custom:?query=value')
  t.truthy(result)
  t.is(result.protocol, 'custom:')
  t.is(result.search, '?query=value')
})

test('app:#section (protocol with fragment but no path)', t => {
  const result = parseURI('app:#section')
  t.truthy(result)
  t.is(result.protocol, 'app:')
  t.is(result.hash, '#section')
})

test('HTTP://EXAMPLE.COM/PATH (case sensitivity)', t => {
  const result = parseURI('HTTP://EXAMPLE.COM/PATH')
  t.truthy(result)
  t.is(result.protocol, 'HTTP:')
  t.is(result.authority, 'EXAMPLE.COM')
  t.is(result.hostname, 'EXAMPLE.COM')
  t.is(result.host, 'EXAMPLE.COM')
})

test('spec compliance - href and origin fields', t => {
  const result = parseURI(
    'https://user:pass@example.com:8080/path?query=value#hash'
  )
  t.truthy(result)
  t.is(result.href, 'https://user:pass@example.com:8080/path?query=value#hash')
  t.is(result.origin, 'https://example.com:8080')
  t.is(result.search, '?query=value')
  t.is(result.hash, '#hash')
  t.is(result.pathname, '/path')
})

test('spec compliance - default ports omitted', t => {
  const httpsResult = parseURI('https://example.com:443/path')
  const httpResult = parseURI('http://example.com:80/path')

  t.is(httpsResult.port, '')
  t.is(httpsResult.host, 'example.com')
  t.is(httpsResult.origin, 'https://example.com')

  t.is(httpResult.port, '')
  t.is(httpResult.host, 'example.com')
  t.is(httpResult.origin, 'http://example.com')
})

test('spec compliance - pathname always starts with / for authority URLs', t => {
  const result = parseURI('https://example.com')
  t.is(result.pathname, '/')
  t.is(result.origin, 'https://example.com')
})

test('spec compliance - searchParams is URLSearchParams instance', t => {
  const result = parseURI(
    'https://example.com/path?foo=bar&baz=qux&foo=another'
  )
  t.true(result.searchParams instanceof URLSearchParams)
  t.is(result.searchParams.get('foo'), 'bar') // Gets first value
  t.is(result.searchParams.get('baz'), 'qux')
  t.deepEqual(result.searchParams.getAll('foo'), ['bar', 'another']) // Gets all values
  t.is(result.searchParams.toString(), 'foo=bar&baz=qux&foo=another')
  t.is(result.search, '?foo=bar&baz=qux&foo=another')
})

test('backslash ends the authority on special schemes', t => {
  ;['http', 'https', 'ws', 'wss', 'ftp', 'file', 'HTTPS'].forEach(scheme => {
    const url = `${scheme}://evil.com\\@example.com/`
    const result = parseURI(url)
    t.is(result.hostname, 'evil.com')
    t.is(result.hostname, new URL(url).hostname)
    t.is(result.authority, 'evil.com')
    t.is(result.userInfo, '')
    t.is(result.pathname, '/@example.com/')
    t.is(result.href, url)
  })
})

test('backslashes work as slashes before the authority', t => {
  ;['http:\\\\evil.com/', 'http:/\\evil.com/', 'http:\\/evil.com/'].forEach(
    url => {
      t.is(parseURI(url).hostname, 'evil.com')
      t.is(parseURI(url).hostname, new URL(url).hostname)
    }
  )
})

test('backslash is kept in query, hash and non-special schemes', t => {
  const result = parseURI('https://example.com/a\\b?c=\\d#\\e')
  t.is(result.pathname, '/a/b')
  t.is(result.search, '?c=\\d')
  t.is(result.hash, '#\\e')
  t.is(parseURI('myapp://action/a\\b').pathname, '/a\\b')
  t.is(parseURI('https://example.com/#\\e').hash, '#\\e')
})

test('password can contain colons', t => {
  const result = parseURI('https://example.com:pass:extra@evil.com:8080/')
  t.is(result.hostname, 'evil.com')
  t.is(result.port, '8080')
  t.is(result.userInfo, 'example.com:pass:extra')
  t.is(result.username, 'example.com')
  t.is(result.password, 'pass:extra')
})

test('user info ends at the last @', t => {
  const result = parseURI('https://example.com@user:p@ss@evil.com/')
  t.is(result.hostname, 'evil.com')
  t.is(result.username, 'example.com@user')
  t.is(result.password, 'p@ss')
})

test('IPv6 hosts keep their brackets', t => {
  const result = parseURI('http://user:pass@[::1]:8080/path')
  t.is(result.hostname, '[::1]')
  t.is(result.port, '8080')
  t.is(result.host, '[::1]:8080')
  t.is(result.origin, 'http://[::1]:8080')
})

test('text that is not a port stays in the hostname', t => {
  ;[
    '[::1]evil.com',
    '[::1]:80evil.com',
    'good.com:80evil.com',
    'good.com:x.evil.com',
    '[::1',
    'a:b:c'
  ].forEach(hostAndPort => {
    const url = `http://${hostAndPort}/`
    const result = parseURI(url)
    t.is(result.hostname, hostAndPort)
    t.is(result.port, '')
    t.false(URL.canParse(url))
  })
})

test('scheme is compared case-insensitively for port and origin', t => {
  const http = parseURI('HTTP://example.com:80/x')
  t.is(http.protocol, 'HTTP:')
  t.is(http.port, '')
  t.is(http.origin, 'http://example.com')
  t.is(parseURI('Https://example.com:443').origin, 'https://example.com')
})

test('the default port of the other scheme is kept', t => {
  t.is(parseURI('https://example.com:80').port, '80')
  t.is(parseURI('http://example.com:443').port, '443')
})

test('port leading zeros are removed', t => {
  t.is(parseURI('https://example.com:0443/').origin, 'https://example.com')
  t.is(parseURI('https://example.com:08080/').port, '8080')
  t.is(parseURI('https://example.com:000/').port, '0')
  t.is(parseURI('https://example.com:99999/').port, '99999')
})

test('tabs, newlines and surrounding control characters are ignored', t => {
  ;[
    'https://exa\tmple.com/',
    'https://exa\r\nmple.com/',
    'https://exa\rmple.com/',
    'ht\ntps://example.com/',
    'https:/\t/example.com/',
    ' \0https://example.com/\x1f '
  ].forEach(url => {
    const result = parseURI(url)
    t.is(result.protocol, 'https:')
    t.is(result.hostname, 'example.com')
    t.is(result.pathname, '/')
    t.is(result.href, url)
  })
})

test('hostname and port agree with WHATWG URL', t => {
  const tokens = ['a', 'b', '@', ':', ':81', '\\', '/', '?', '#', '\t', '[::1]']
  const mismatches = []
  let compared = 0

  const visit = (input, depth) => {
    const url = `http://${input}`
    if (URL.canParse(url)) {
      const actual = parseURI(url)
      const expected = new URL(url)
      if (actual.authority) {
        compared++
        if (
          actual.hostname !== expected.hostname ||
          actual.port !== expected.port
        ) {
          mismatches.push(url)
        }
      }
    }
    if (depth > 0) tokens.forEach(token => visit(input + token, depth - 1))
  }

  visit('', 4)
  t.true(compared > 1000)
  t.deepEqual(mismatches, [])
})

test('avoid DoS attacks on whitespace, @ and brackets', t => {
  ;[' ', '\t', '@', ':', '[', '\\', '/', '0'].forEach(char => {
    const run = char.repeat(200000)
    const now = Date.now()
    parseURI(`http://a${run}b`)
    parseURI(`http://a:${run}b`)
    t.true(Date.now() - now < 100)
  })
})

test('backslashes work as slashes without a scheme', t => {
  ;[
    '\\\\evil.com/',
    '/\\evil.com/',
    '\\/evil.com/',
    '//evil.com\\@example.com/',
    '/\t\\evil.com/'
  ].forEach(url => {
    const result = parseURI(url)
    t.is(result.hostname, 'evil.com')
    t.is(result.hostname, new URL(url, 'https://base.test').hostname)
    t.is(result.href, url)
  })
  t.is(parseURI('a\\b').pathname, 'a\\b')
  t.is(parseURI('\\a').pathname, '\\a')
})

test('extra slashes before the host are skipped without a scheme', t => {
  ;['///evil.com/x', '////evil.com/x', '\\\\\\evil.com/x'].forEach(url => {
    const result = parseURI(url)
    t.is(result.hostname, 'evil.com')
    t.is(result.hostname, new URL(url, 'https://base.test').hostname)
    t.is(result.pathname, '/x')
  })
  t.is(parseURI('a///b').pathname, 'a///b')
})

test('extra slashes after a scheme leave the authority empty', t => {
  ;['http', 'https', 'ws', 'wss', 'ftp', 'file', 'myapp'].forEach(scheme => {
    const result = parseURI(`${scheme}:////foo.html`)
    t.is(result.authority, '')
    t.is(result.pathname, '//foo.html')
  })
})

test('a file drive letter is part of the path', t => {
  ;[
    'file://C:',
    'file://c:/x',
    'FILE://C|/x',
    'file://C:?q',
    'file://C:#h',
    'file:\\\\C:\\x'
  ].forEach(url => {
    const result = parseURI(url)
    t.is(result.hostname, '')
    t.is(result.hostname, new URL(url).hostname)
    t.regex(result.pathname, /^\/c[:|]/i)
  })
  t.is(parseURI('file://cc:/x').hostname, 'cc')
  t.is(parseURI('file://c:80/x').hostname, 'c')
  t.is(parseURI('file://c/x').hostname, 'c')
  t.is(parseURI('http://c:/x').hostname, 'c')
  t.is(parseURI('file://server/c:/x').hostname, 'server')
  t.is(parseURI('http://a/?u=file://c:').search, '?u=file://c:')
})
