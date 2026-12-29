import { getRuntimeConnection } from '@/app/services/runtime-connection';

/** A service runs beside the daemon, so its port is on that machine, not on the browser's. */
export function serviceUrl(
  port: number,
  runtimeUrl = getRuntimeConnection().runtimeUrl,
  pageHost = window.location.hostname,
): string {
  const host = URL.canParse(runtimeUrl) ? new URL(runtimeUrl).hostname : pageHost;
  return `http://${host}:${port}`;
}
