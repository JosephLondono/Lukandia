"use client";

import { Analytics as VisitAnalytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { analyticsUrl } from "@/lib/analytics-url";

const clean = <T extends { url: string }>(event: T): T => ({
  ...event,
  url: analyticsUrl(event.url),
});

// Rutas fijas: Vercel puede generar otras en cada build, y el proxy llevaría a
// /login las que no conoce. En desarrollo cada paquete usa su script de prueba.
const script = (name: string) =>
  process.env.NODE_ENV === "production"
    ? `/_vercel/${name}/script.js`
    : undefined;

/**
 * Cuenta visitas y mide la velocidad con Vercel. No envía parámetros ni
 * identificadores.
 */
export function Analytics() {
  return (
    <>
      <VisitAnalytics
        beforeSend={clean}
        scriptSrc={script("insights")}
        viewEndpoint="/_vercel/insights/view"
        eventEndpoint="/_vercel/insights/event"
        sessionEndpoint="/_vercel/insights/session"
      />
      <SpeedInsights
        beforeSend={clean}
        scriptSrc={script("speed-insights")}
        endpoint="/_vercel/speed-insights/vitals"
      />
    </>
  );
}
