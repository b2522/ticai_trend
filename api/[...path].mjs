// Vercel 反向代理（catch-all）：把前端的 /api/* 请求透明转发到后端服务器。
// 后端 systemd 那套抓取 + 写库 + 提供数据完全不动，这里只做转发。
// 后端地址通过环境变量 BACKEND_URL 配置（不含尾部斜杠），例如：
//   https://your-backend.example.com  或  http://1.2.3.4:3000

const BACKEND = (process.env.BACKEND_URL || '').replace(/\/+$/, '');

export default async function handler(request) {
  if (!BACKEND) {
    return jsonResponse({
      error: 'BACKEND_URL 未配置：请在 Vercel 项目 Settings > Environment Variables 添加 BACKEND_URL'
    }, 500);
  }

  // request.url 形如 https://xxx.vercel.app/api/topic-counts?date=2026-12-15
  const incoming = new URL(request.url);
  const target = BACKEND + incoming.pathname + incoming.search;

  try {
    const upstream = await fetch(target, {
      method: request.method,
      // 只透传安全头，避免 Host / Connection 等逐跳头引发后端拒绝
      headers: pickHeaders(request.headers),
      redirect: 'follow'
    });

    const headers = new Headers();
    const ct = upstream.headers.get('content-type');
    if (ct) headers.set('Content-Type', ct);
    // 代理层不缓存，保证页面拿到实时数据
    headers.set('Cache-Control', 'no-store');

    return new Response(upstream.body, {
      status: upstream.status,
      headers
    });
  } catch (err) {
    console.error('Proxy error:', err);
    return jsonResponse({ error: '后端不可达', detail: String(err && err.message || err) }, 502);
  }
}

function pickHeaders(headers) {
  const out = {};
  for (const key of ['accept', 'accept-language', 'user-agent']) {
    const value = headers.get(key);
    if (value) out[key] = value;
  }
  return out;
}

function jsonResponse(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
