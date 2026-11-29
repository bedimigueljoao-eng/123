export function apiUrl(path: string): string {
  const base = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

const MISSING_BACKEND_MSG =
  'Servidor de IA não encontrado nesta hospedagem (404). Se estiver usando o APK Android ou um site estático (como GitHub Pages), o app precisa apontar para um servidor Node publicado com a variável VITE_API_BASE_URL.';

const AUTH_GATE_MSG =
  'O endereço do servidor exigiu login ou palavra-passe para responder. Se você conectou um link privado do AI Studio, publique o servidor em uma hospedagem pública (como Render ou Railway) para usar no celular/APK sem login.';

function looksLikeHtml(text: string): boolean {
  const lower = text.trim().toLowerCase();
  return lower.startsWith('<!doctype') || lower.startsWith('<html');
}

export async function postJsonSafe<T>(path: string, body: unknown): Promise<T> {
  const base = (import.meta.env.VITE_API_BASE_URL || '').trim();
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      'Não foi possível alcançar o servidor de IA. Verifique sua conexão ou se o endereço do servidor está ativo.'
    );
  }

  const rawText = await response.text();
  const contentType = response.headers.get('content-type') || '';

  if (response.redirected && response.url.includes('accounts.google.com')) {
    throw new Error(AUTH_GATE_MSG);
  }

  if (!contentType.includes('application/json') && looksLikeHtml(rawText)) {
    const lower = rawText.toLowerCase();
    if (lower.includes('accounts.google.com') || lower.includes('sign in') || lower.includes('iniciar sessão')) {
      throw new Error(AUTH_GATE_MSG);
    }
    throw new Error(MISSING_BACKEND_MSG);
  }

  let data: (T & { error?: string }) | null = null;
  try {
    data = JSON.parse(rawText) as T & { error?: string };
  } catch {
    if ((response.status === 404 || response.status === 405) && !base) {
      throw new Error(MISSING_BACKEND_MSG);
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(AUTH_GATE_MSG);
    }
    if (response.status === 502 || response.status === 504) {
      throw new Error(
        'O servidor demorou para responder (tempo esgotado). Tente novamente em instantes.'
      );
    }
    if (!response.ok) {
      throw new Error(`Erro no servidor (${response.status}). Tente novamente em instantes.`);
    }
    throw new Error('Resposta inválida recebida do servidor.');
  }

  if (!response.ok) {
    throw new Error(data?.error || `Falha na requisição (${response.status}).`);
  }

  return data;
}
