/**
 * Safe fetch helpers that validate Content-Type and HTTP status before calling response.json(),
 * logging real HTTP status and response previews when non-JSON responses occur so errors are easy to diagnose.
 */

function fallbackMessageForStatus(status: number, url: string): string {
  if (status === 400) return `Please check your input fields and try again (HTTP 400 on ${url}).`;
  if (status === 401 || status === 403)
    return `Authentication or API key permission was rejected (HTTP ${status} on ${url}).`;
  if (status === 404) return `API endpoint not found (HTTP 404 on ${url}).`;
  if (status === 413) return `The uploaded file or text payload is too large (HTTP 413).`;
  if (status === 422)
    return 'The uploaded file could not be read. Try a text-based PDF/DOCX or paste your text.';
  if (status === 429) return 'Rate limit reached (HTTP 429). Please retry in a few moments.';
  if (status === 503)
    return `AI service is not configured or temporarily unavailable (HTTP 503 on ${url}).`;
  if (status >= 500)
    return `Server error (HTTP ${status}) on ${url}. Please try again shortly.`;
  return `Request failed (HTTP ${status}) on ${url}.`;
}

function summarizeNonJsonSnippet(rawText: string): string {
  const collapsed = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return collapsed.slice(0, 140);
}

async function extractSafeErrorMessage(response: Response, url: string): Promise<string> {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    try {
      const data = (await response.json()) as { error?: unknown; message?: unknown };
      if (typeof data?.error === 'string' && data.error.trim()) return data.error.trim();
      if (typeof data?.message === 'string' && data.message.trim()) return data.message.trim();
    } catch {
      // Fall through to status message if JSON is malformed
    }
    return fallbackMessageForStatus(response.status, url);
  }

  let preview = '';
  try {
    const text = await response.text();
    preview = text.slice(0, 200);
    console.error(`[HTTP Non-JSON Error] ${response.status} ${url}`, {
      status: response.status,
      contentType: contentType || 'unknown',
      preview,
    });
  } catch {
    console.error(`[HTTP Non-JSON Error] ${response.status} ${url}`, {
      status: response.status,
      contentType: contentType || 'unknown',
      preview: '(unreadable body)',
    });
  }

  const snippet = summarizeNonJsonSnippet(preview);
  return snippet
    ? `Server error (HTTP ${response.status}) on ${url}: ${snippet}`
    : `Server error (HTTP ${response.status}) on ${url}: received ${contentType || 'non-JSON'} instead of JSON.`;
}

export async function safeFetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      `Network error: unable to reach ${url}. Please check your connection and try again.`
    );
  }

  if (!response.ok) {
    const message = await extractSafeErrorMessage(response, url);
    throw new Error(message);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    let preview = '';
    try {
      const text = await response.text();
      preview = text.slice(0, 200);
    } catch {
      preview = '(unreadable body)';
    }
    console.error(`[HTTP Unexpected Non-JSON] ${response.status} ${url}`, {
      status: response.status,
      contentType: contentType || 'unknown',
      preview,
    });
    const snippet = summarizeNonJsonSnippet(preview);
    throw new Error(
      `Server error (HTTP ${response.status}) on ${url}: expected JSON but received ${contentType || 'unknown format'}${snippet ? ` (${snippet})` : ''}.`
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new Error(
      `Server error (HTTP ${response.status}) on ${url}: could not parse JSON response. Please try again.`
    );
  }
}

export async function safeFetchBlob(url: string, init?: RequestInit): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    throw new Error('Network error while downloading file. Please check your connection and try again.');
  }

  if (!response.ok) {
    const message = await extractSafeErrorMessage(response, url);
    throw new Error(message);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    let preview = '';
    try {
      preview = (await response.text()).slice(0, 200);
    } catch {
      preview = '(unreadable body)';
    }
    console.error(`[HTTP Export Unexpected HTML] ${response.status} ${url}`, {
      status: response.status,
      contentType,
      preview,
    });
    throw new Error(
      `Server error (HTTP ${response.status}) on ${url}: expected document download but received HTML.`
    );
  }

  return response.blob();
}
