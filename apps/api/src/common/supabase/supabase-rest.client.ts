import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { assertSupabaseConfig, env } from '../../config/env';

type SupabaseErrorPayload = {
  code?: unknown;
  error?: { code?: unknown };
};

@Injectable()
export class SupabaseRestClient {
  private headers(accessToken: string, extra?: Record<string, string>) {
    try {
      assertSupabaseConfig();
    } catch {
      console.error(JSON.stringify({
        event: 'zion_supabase_config_missing',
        hasUrl: Boolean(env.supabaseUrl),
        hasPublishableKey: Boolean(env.supabasePublishableKey),
      }));
      throw new ServiceUnavailableException('O serviço de dados não está configurado corretamente.');
    }
    return {
      apikey: env.supabasePublishableKey,
      Authorization: 'Bearer ' + accessToken,
      'Content-Type': 'application/json',
      ...extra,
    };
  }

  async get<T>(table: string, accessToken: string, query = ''): Promise<T> {
    return this.request<T>('GET ' + table, env.supabaseUrl + '/rest/v1/' + table + query, {
      headers: this.headers(accessToken),
    });
  }

  async getRange<T>(table: string, accessToken: string, query: string, offset: number, limit: number): Promise<{ data: T; total: number }> {
    const start = Math.max(0, Math.floor(offset));
    const size = Math.min(Math.max(1, Math.floor(limit)), 200);
    const response = await fetch(env.supabaseUrl + '/rest/v1/' + table + query, {
      method: 'GET',
      headers: this.headers(accessToken, {
        Prefer: 'count=exact',
        Range: start + '-' + (start + size - 1),
      }),
      cache: 'no-store',
    });
    const data = await this.parse<T>(response, 'GET ' + table + ' range');
    const contentRange = response.headers.get('content-range') ?? '';
    const totalValue = contentRange.split('/').pop();
    if (!totalValue || totalValue === '*' || !/^\\d+$/.test(totalValue)) {
      throw new ServiceUnavailableException('A base de dados não devolveu a contagem exacta dos perfis.');
    }
    return { data, total: Number(totalValue) };
  }

  async count(table: string, accessToken: string, filters = '', countColumn = 'id'): Promise<number> {
    if (!/^[a-z_][a-z0-9_]*$/i.test(countColumn)) throw new BadRequestException('Invalid count column');
    const url = env.supabaseUrl + '/rest/v1/' + table + '?select=' + countColumn + filters + '&limit=1';
    const response = await fetch(url, {
      method: 'GET',
      headers: this.headers(accessToken, { Prefer: 'count=exact' }),
      cache: 'no-store',
    });
    if (!response.ok) {
      await this.parse<never>(response, 'COUNT ' + table);
      throw new ServiceUnavailableException('Não foi possível contar os registos administrativos.');
    }
    const contentRange = response.headers.get('content-range') ?? '';
    const total = contentRange.split('/').pop();
    if (!total || total === '*' || !/^\d+$/.test(total)) {
      throw new ServiceUnavailableException('A base de dados não devolveu uma contagem exacta.');
    }
    return Number(total);
  }

  async post<T>(table: string, accessToken: string, body: unknown, query = ''): Promise<T> {
    return this.request<T>('POST ' + table, env.supabaseUrl + '/rest/v1/' + table + query, {
      method: 'POST',
      headers: this.headers(accessToken, { Prefer: 'return=representation' }),
      body: JSON.stringify(body),
    });
  }

  async rpc<T>(fn: string, accessToken: string, body: Record<string, unknown>): Promise<T> {
    return this.request<T>('RPC ' + fn, env.supabaseUrl + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: this.headers(accessToken),
      body: JSON.stringify(body),
    });
  }

  async upsert<T>(table: string, accessToken: string, body: unknown, query = ''): Promise<T> {
    return this.request<T>('UPSERT ' + table, env.supabaseUrl + '/rest/v1/' + table + query, {
      method: 'POST',
      headers: this.headers(accessToken, {
        Prefer: 'return=representation,resolution=merge-duplicates',
      }),
      body: JSON.stringify(body),
    });
  }

  async patch<T>(table: string, accessToken: string, body: unknown, query: string): Promise<T> {
    return this.request<T>('PATCH ' + table, env.supabaseUrl + '/rest/v1/' + table + query, {
      method: 'PATCH',
      headers: this.headers(accessToken, { Prefer: 'return=representation' }),
      body: JSON.stringify(body),
    });
  }

  async delete<T>(table: string, accessToken: string, query: string): Promise<T> {
    return this.request<T>('DELETE ' + table, env.supabaseUrl + '/rest/v1/' + table + query, {
      method: 'DELETE',
      headers: this.headers(accessToken, { Prefer: 'return=representation' }),
    });
  }

  async createSignedStorageUrl(bucket: string, objectPath: string, accessToken: string, expiresIn = 300): Promise<string> {
    const encodedPath = objectPath.split('/').map((segment) => encodeURIComponent(segment)).join('/');
    const payload = await this.request<{ signedURL?: string }>(
      'POST storage signed URL',
      env.supabaseUrl + '/storage/v1/object/sign/' + encodeURIComponent(bucket) + '/' + encodedPath,
      {
        method: 'POST',
        headers: this.headers(accessToken),
        body: JSON.stringify({ expiresIn }),
      },
    );
    if (!payload?.signedURL || typeof payload.signedURL !== 'string') {
      throw new ServiceUnavailableException('Não foi possível gerar o acesso temporário ao ficheiro.');
    }
    let signedPath = payload.signedURL;
    if (!signedPath.startsWith('/storage/v1/')) {
      signedPath = '/storage/v1/' + (signedPath.startsWith('/') ? signedPath.slice(1) : signedPath);
    }
    const baseUrl = env.supabaseUrl.endsWith('/') ? env.supabaseUrl.slice(0, -1) : env.supabaseUrl;
    return payload.signedURL.startsWith('http')
      ? payload.signedURL
      : new URL(signedPath, baseUrl + '/').toString();
  }

  private async request<T>(operation: string, url: string, init: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch {
      console.error(JSON.stringify({
        event: 'zion_supabase_transport_failure',
        operation,
        failureKind: 'network_or_dns',
      }));
      throw new ServiceUnavailableException('O serviço de dados está temporariamente indisponível.');
    }
    return this.parse<T>(response, operation);
  }

  private async parse<T>(response: Response, operation: string): Promise<T> {
    const raw = await response.text();
    let payload: unknown = null;
    try {
      payload = raw ? JSON.parse(raw) : null;
    } catch {
      payload = raw;
    }

    if (!response.ok) {
      const errorPayload = (typeof payload === 'object' && payload ? payload : {}) as SupabaseErrorPayload;
      const codeValue = errorPayload.code ?? errorPayload.error?.code;
      const code = typeof codeValue === 'string' ? codeValue : 'unknown';
      const schemaCodes = ['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42703'];
      const failureKind =
        schemaCodes.includes(code) ? 'schema_mismatch'
        : code === '42501' ? 'database_permission'
        : response.status === 401 || response.status === 403 ? 'auth_or_rls'
        : response.status >= 500 ? 'supabase_upstream'
        : 'database_rejection';

      console.error(JSON.stringify({
        event: 'zion_supabase_rest_failure',
        operation,
        status: response.status,
        code,
        failureKind,
      }));

      if (response.status === 401) {
        throw new UnauthorizedException('A sessão já não é válida. Entre novamente.');
      }
      if (response.status === 403 || code === '42501') {
        throw new ForbiddenException('A conta não tem permissão para esta operação.');
      }
      if (schemaCodes.includes(code)) {
        throw new ServiceUnavailableException('A estrutura da base de dados precisa de ser sincronizada com a versão atual do ZION OS.');
      }
      if (response.status === 400) {
        throw new BadRequestException('A base de dados rejeitou os dados enviados. Verifique os campos e tente novamente.');
      }
      if (response.status === 409) {
        throw new ConflictException('A operação entra em conflito com dados existentes.');
      }
      if (response.status >= 500) {
        throw new BadGatewayException('O serviço de dados está temporariamente indisponível.');
      }
      throw new ServiceUnavailableException('Não foi possível concluir a operação na base de dados.');
    }

    return payload as T;
  }
}
