import { createHmac, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { teacherAccountId } from './teacherAccounts.js';

const resultSchema = z.object({ allowed: z.boolean(), retrySeconds: z.number().int().min(0).max(86400), reason: z.enum(['released','login','busy','minute','daily','personal','accepted']) });
export type LimitResult = z.infer<typeof resultSchema>;
export class StudioLimiterUnavailable extends Error { constructor() { super('공통 요청 제한 서버에 연결하지 못했습니다. 잠시 후 다시 시도하세요.'); } }

/** 누구의 몫으로 셀지. 로그인은 주소마다, AI는 선생님 계정마다 센다(다시 로그인해도 같은 몫). 계정이 없는 개발용 세션은 서버가 몫을 나누지 않는 공통 값으로 보낸다. */
function limitActor(kind: 'login' | 'generate' | 'release', actor: string) {
  if (kind === 'login') return 'login:' + actor;
  const account = teacherAccountId(actor);
  return account ? 'person:' + account : 'generation';
}

/** AI를 지금 쓸 수 없는 까닭. 한 사람 몫을 다 쓴 것과 모두의 한도가 찬 것을 나눠 말한다. */
export function limitMessage(reason: LimitResult['reason'], busy: string) {
  if (reason === 'personal') return '오늘 쓸 수 있는 AI 횟수를 다 썼어요. 다른 선생님도 쓸 수 있게 한 사람 몫이 정해져 있어요. 내일 다시 이용해 주세요.';
  return reason === 'daily' ? '오늘의 전체 AI 생성 한도에 도달했습니다. 내일 다시 이용해 주세요.' : busy;
}

/** True when this deployment has the shared limiter settings (same check studioLimit makes before calling it). */
export function sharedLimiterConfigured() {
  const secret = process.env.STUDIO_LIMIT_SECRET;
  return !!process.env.STUDIO_LIMIT_URL && !!process.env.STUDIO_LIMIT_KEY && !!secret && secret.length >= 32;
}

export async function studioUsage() {
  const url=process.env.STUDIO_LIMIT_URL, key=process.env.STUDIO_LIMIT_KEY, secret=process.env.STUDIO_LIMIT_SECRET;
  if(!url||!key||!secret)throw new StudioLimiterUnavailable();
  try {
    const endpoint=new URL('/rest/v1/rpc/studio_usage_status',url);
    if(endpoint.protocol!=='https:')throw new Error('HTTPS required');
    const result=await fetch(endpoint,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({server_secret:secret}),signal:AbortSignal.timeout(5000)});
    if(!result.ok)throw new Error('Usage unavailable');
    return z.object({used:z.number().int().nonnegative(),dailyLimit:z.number().int().positive(),busySeconds:z.number().int().min(0).max(130),resetAt:z.string()}).parse(await result.json());
  }catch{throw new StudioLimiterUnavailable();}
}

export async function studioLimit(kind: 'login' | 'generate' | 'release', actor: string, token: string = randomUUID()): Promise<LimitResult & { token: string }> {
  const url = process.env.STUDIO_LIMIT_URL;
  const key = process.env.STUDIO_LIMIT_KEY;
  const secret = process.env.STUDIO_LIMIT_SECRET;
  if (!url || !key || !secret || secret.length < 32) throw new StudioLimiterUnavailable();
  try {
    const endpoint = new URL('/rest/v1/rpc/studio_limit_request', url);
    if (endpoint.protocol !== 'https:') throw new Error('HTTPS required');
    const response = await fetch(endpoint, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ server_secret: secret, request_kind: kind, actor_hash: createHmac('sha256', secret).update(limitActor(kind, actor)).digest('hex'), lease_token: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Limiter rejected');
    return { ...resultSchema.parse(await response.json()), token };
  } catch { throw new StudioLimiterUnavailable(); }
}
