import { sendPushNotification } from "@mmmike/web-push/send";

export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };
export type PushPayload = {
  title: string;
  body?: string;
  url?: string;
  tag?: string;
  icon?: string;
  entity?: string;
  entityId?: string;
};

export type WebPushResult = {
  status: number;
  ok: boolean;
  gone: boolean;
  endpointHost: string;
  statusText?: string;
  text?: string;
  error?: string;
};

type ProviderDebug = {
  status?: number;
  statusText?: string;
  body?: string;
};

function getVapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const rawSubject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !rawSubject) {
    throw new Error("vapid_missing_env");
  }
  // Apple Push (web.push.apple.com) responde 403 BadJwtToken si el claim
  // `sub` no es un mailto: o https:// válido. Normalizamos para tolerar
  // que el secret se haya guardado como un email pelado ("alguien@dom.com")
  // o como un dominio sin esquema ("dom.com").
  const s = rawSubject.trim();
  let subject = s;
  // Tolerar valores mal pegados como "mailto: <foo@bar.com>" o
  // "<foo@bar.com>" o "mailto:  foo@bar.com". Quitamos < > y espacios
  // internos antes de validar.
  subject = subject.replace(/[<>]/g, "").replace(/\s+/g, "");
  if (!/^mailto:/i.test(subject) && !/^https?:\/\//i.test(subject)) {
    subject = subject.includes("@") ? `mailto:${subject}` : `https://${subject}`;
  }
  // Validación dura: si tras normalizar sigue sin matchear, abortamos con
  // un error claro que el panel de diagnóstico puede mostrar tal cual.
  const valid = /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(subject) || /^https?:\/\/[^\s]+$/i.test(subject);
  if (!valid) {
    throw new Error(`vapid_subject_invalid: "${subject}" (configurá VAPID_SUBJECT como mailto:tu@dominio o https://tu.dominio)`);
  }
  return { publicKey, privateKey, subject };
}

export async function sendWebPush(
  sub: StoredSubscription,
  payload: PushPayload,
  opts?: { ttl?: number; urgency?: "very-low" | "low" | "normal" | "high" },
): Promise<WebPushResult> {
  const endpointHost = new URL(sub.endpoint).host;
  const provider: { current: ProviderDebug | null } = { current: null };
  try {
    const ok = await sendPushNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      { ...payload, body: payload.body ?? "" },
      getVapidConfig(),
      {
        // La librería usa `ttl` tanto para el header TTL como para el `exp`
        // del JWT VAPID. Apple/FCM rechazan tokens con exp > 24h, así que
        // lo mantenemos bien por debajo (12h) y siempre absoluto.
        ttl: opts?.ttl ?? 60 * 60 * 12,
        logger: {
          debug: (_message, data) => {
            provider.current = data ?? null;
          },
        },
      },
    );
    const status = typeof provider.current?.status === "number" ? provider.current.status : ok ? 201 : 410;
    return {
      status,
      ok,
      gone: !ok && (status === 404 || status === 410),
      endpointHost,
      statusText: provider.current?.statusText,
      text: provider.current?.body,
    };
  } catch (err: any) {
    const message = err?.message ?? String(err);
    const match = message.match(/Push service error: (\d{3})\s*(.*)?$/);
    const status = match ? Number(match[1]) : typeof provider.current?.status === "number" ? provider.current.status : 0;
    return {
      status,
      ok: false,
      gone: status === 404 || status === 410,
      endpointHost,
      statusText: match?.[2] || provider.current?.statusText,
      text: provider.current?.body,
      error: message,
    };
  }
}