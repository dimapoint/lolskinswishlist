# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun run dev          # servidor de desarrollo en localhost:3000
bun run build        # build de producción
bun run lint         # ESLint
bun test             # todos los tests
bun test <archivo>   # un test específico, ej: bun test __tests__/sale-detector.test.ts
bunx prisma generate # regenerar cliente Prisma tras cambios en schema.prisma
bunx prisma db push  # aplicar schema a la DB (desarrollo)
bunx prisma studio   # explorador visual de la DB
bunx web-push generate-vapid-keys  # generar claves VAPID para push notifications
```

## Architecture

Next.js 16 App Router fullstack. No hay separación frontend/backend — todo vive en un solo proyecto. Las API routes en `app/api/` son el backend.

**Auth:** Better Auth v1 con Google OAuth. En Server Components y API routes, obtener la sesión con:
```ts
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
const session = await auth.api.getSession({ headers: await headers() })
```
En Client Components usar `useSession` de `@/lib/auth-client`. `User.id` es `String` (UUID generado por Better Auth), no Int — todos los demás modelos usan `Int @id @default(autoincrement())`.

**DB:** Prisma 7 (sin Rust, cliente generado en `generated/prisma/`). La config de conexión va en `prisma.config.ts` (no en `schema.prisma`). El cliente usa `@prisma/adapter-pg` y lee `DATABASE_URL` en runtime. El singleton está en `lib/db.ts`. Siempre importar `prisma` desde ahí, nunca instanciar `PrismaClient` directo. Tras cambios al schema correr `bunx prisma generate` y `bunx prisma db push`.

**Datos de skins:** `lib/meraki.ts` consume la Meraki Analytics API (`cdn.merakianalytics.com`). Los resultados se cachean en memoria por 1 hora. El endpoint `/api/skins/search` es un proxy que limita los resultados a 30.

**Detección de ofertas:** Cron job de Vercel (`vercel.json`, cada hora) llama a `/api/cron/check-sales`. Este endpoint:
1. Consulta `SALE_TRACKER_URL` (endpoint JSON comunitario configurable)
2. Cruza skins en oferta con `WishlistItem` activos
3. Filtra con `Notification` para evitar duplicados (clave: `userId:skinId:saleId`)
4. Envía email vía Resend + push vía web-push por cada usuario afectado

La lógica pura de filtrado vive en `lib/sale-detector.ts` (testeable sin DB).

**Push notifications:** Service worker en `public/sw.js`. El cliente registra la suscripción y la envía a `/api/push/subscribe`. Las claves VAPID van en env vars. `lib/push.ts` contiene `buildPushPayload` y `sendPushNotification`.

**Precio con descuento:** Siempre calculado en runtime: `priceRp * (1 - discountPercent / 100)`. No se almacena en DB.

**Affiliate link:** Botón "Comprar RP" usa `NEXT_PUBLIC_RP_AFFILIATE_URL` como href. Componente `BuyRpButton` en `components/`.

## Variables de entorno

Copiar `.env.local.example` a `.env.local`. Las críticas para desarrollo local:
- `DATABASE_URL` — Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET` — `openssl rand -base64 32`
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — Google Cloud Console
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` — generadas con `bunx web-push generate-vapid-keys`
- `CRON_SECRET` — protege `/api/cron/check-sales`; Vercel lo inyecta automáticamente en producción

## Plan de implementación

El plan completo con código paso a paso está en `docs/superpowers/plans/2026-06-17-lol-skins-wishlist.md`.
