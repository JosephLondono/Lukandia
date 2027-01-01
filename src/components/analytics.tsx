"use client";

import {
  type BeforeSendEvent,
  Analytics as VercelAnalytics,
} from "@vercel/analytics/next";
import { analyticsUrl } from "@/lib/analytics-url";

const clean = (event: BeforeSendEvent) => ({
  ...event,
  url: analyticsUrl(event.url),
});

/** Cuenta visitas con Vercel. No envía parámetros ni identificadores. */
export function Analytics() {
  return (
    <VercelAnalytics
      beforeSend={clean}
      // Rutas fijas: Vercel puede generar otras en cada build, y el proxy
      // llevaría a /login las que no conoce.
      scriptSrc={
        process.env.NODE_ENV === "production"
          ? "/_vercel/insights/script.js"
          : undefined
      }
      viewEndpoint="/_vercel/insights/view"
      eventEndpoint="/_vercel/insights/event"
      sessionEndpoint="/_vercel/insights/session"
    />
  );
}
