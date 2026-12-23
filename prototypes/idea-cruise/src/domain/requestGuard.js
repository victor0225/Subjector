const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

function parseUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

// 이 앱에는 로그인이 없으므로 내 컴퓨터에서 연 화면의 요청만 받는다.
export function checkRequest({ method, headers = {} }) {
  const host = parseUrl(`http://${headers.host}`);
  if (!headers.host || !host || !LOCAL_HOSTS.has(host.hostname)) {
    return { status: 403, error: 'Host not allowed' };
  }
  if (method === 'GET' || method === 'HEAD') return null;

  if (headers.origin && headers.origin !== host.origin) {
    return { status: 403, error: 'Origin not allowed' };
  }
  const contentType = String(headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    return { status: 415, error: 'Content-Type must be application/json' };
  }
  return null;
}
