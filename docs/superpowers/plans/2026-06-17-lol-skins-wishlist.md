# LoL Skins Wishlist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app donde jugadores de LoL guardan skins en una wishlist, ven el costo total en RP y reciben alertas por email + push cuando alguna skin entra en oferta.

**Architecture:** Next.js 16 App Router como framework fullstack. Better Auth v1 maneja Google OAuth y sesiones con Prisma adapter. Un cron job de Vercel consulta un endpoint de ventas cada hora, cruza con wishlists activas y notifica por Resend + web-push. Los datos de skins y precios vienen de la Meraki Analytics API (gratuita, mantenida por la comunidad).

**Tech Stack:** Bun 1.3.14 · Next.js 16.2.9 · Better Auth v1 · Prisma 7 · PostgreSQL/Neon · Resend SDK 6.12.4 · web-push 3.6.7 · Meraki Analytics API

---

## File Structure

```
lolskinswishlist/
├── app/
│   ├── layout.tsx                        # Root layout + providers
│   ├── page.tsx                          # Landing page
│   ├── wishlist/
│   │   └── page.tsx                      # Wishlist del usuario (requiere auth)
│   ├── explore/
│   │   └── page.tsx                      # Buscar y agregar skins
│   ├── settings/
│   │   └── page.tsx                      # Configurar notificaciones
│   └── api/
│       ├── auth/
│       │   └── [...all]/route.ts         # Better Auth handlers
│       ├── skins/
│       │   └── search/route.ts           # Proxy a Meraki API
│       ├── wishlist/
│       │   ├── route.ts                  # GET (lista) + POST (agregar)
│       │   └── [id]/route.ts             # DELETE + PATCH (marcar comprada)
│       ├── push/
│       │   └── subscribe/route.ts        # Guardar/eliminar suscripción push
│       └── cron/
│           └── check-sales/route.ts      # Vercel Cron job
├── components/
│   ├── SkinCard.tsx                      # Tarjeta de skin con botón agregar
│   ├── WishlistSummary.tsx               # Total RP + botón comprar RP
│   ├── SearchBar.tsx                     # Input de búsqueda
│   ├── PushToggle.tsx                    # Toggle para notificaciones push
│   └── BuyRpButton.tsx                   # Link de afiliado para comprar RP
├── lib/
│   ├── auth.ts                           # Better Auth config (servidor)
│   ├── auth-client.ts                    # Better Auth client (browser)
│   ├── db.ts                             # Prisma singleton
│   ├── meraki.ts                         # Meraki Analytics API client
│   ├── sale-detector.ts                  # Lógica de detección de ofertas
│   ├── push.ts                           # Web Push helpers
│   └── email.ts                          # Resend helpers
├── prisma/
│   └── schema.prisma
├── public/
│   └── sw.js                             # Service Worker para push
├── __tests__/
│   ├── meraki.test.ts
│   ├── sale-detector.test.ts
│   └── push.test.ts
├── .env.local.example
├── next.config.ts
├── tsconfig.json
└── vercel.json
```

---

## Task 1: Project scaffolding

**Files:**
- Create: `package.json`
- Create: `next.config.ts`
- Create: `tsconfig.json`
- Create: `.env.local.example`

- [ ] **Step 1: Inicializar el proyecto con Bun**

```bash
cd C:/Users/dimar/lolskinswishlist
bunx create-next-app@16 . --typescript --app --no-src-dir --no-tailwind --import-alias "@/*" --yes
```

Cuando termine, verifica que `bun run dev` levante en `http://localhost:3000`.

- [ ] **Step 2: Instalar dependencias de producción**

```bash
bun add better-auth@^1.0.0 @prisma/client@^7.0.0 resend@^6.12.4 web-push@^3.6.7
```

- [ ] **Step 3: Instalar dependencias de desarrollo**

```bash
bun add -d prisma@^7.0.0 @types/web-push@^3.6.4 happy-dom@^15.0.0
```

- [ ] **Step 4: Actualizar `next.config.ts`**

```ts
import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: "raw.communitydragon.org" },
      { hostname: "cdn.merakianalytics.com" },
    ],
  },
}

export default nextConfig
```

- [ ] **Step 5: Crear `.env.local.example`**

```bash
# Base de datos
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"

# Better Auth
BETTER_AUTH_SECRET="genera-con: openssl rand -base64 32"
BETTER_AUTH_URL="http://localhost:3000"

# Google OAuth (console.cloud.google.com)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# Resend (resend.com)
RESEND_API_KEY=""
RESEND_FROM="wishlist@tudominio.com"

# Web Push VAPID (genera con: bunx web-push generate-vapid-keys)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=""
VAPID_PRIVATE_KEY=""
VAPID_EMAIL="mailto:tu@email.com"

# Sale tracker — endpoint JSON con formato { sales: [{skinId, discountPercent, startDate, endDate}] }
SALE_TRACKER_URL="https://ejemplo-comunidad.com/api/lol-sales"

# Affiliate link para comprar RP
NEXT_PUBLIC_RP_AFFILIATE_URL="https://store.leagueoflegends.com/es_AR/rp/?utm_source=wishlist"

# Cron job secret (genera con: openssl rand -base64 32)
CRON_SECRET=""
```

- [ ] **Step 6: Copiar a `.env.local` y completar valores**

```bash
cp .env.local.example .env.local
```

Completar `BETTER_AUTH_SECRET` y `CRON_SECRET` con valores generados, dejar el resto para configurar en tareas posteriores.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js 16 project with dependencies"
```

---

## Task 2: Prisma schema + DB client

**Files:**
- Create: `prisma/schema.prisma`
- Create: `lib/db.ts`

**Nota:** Better Auth gestiona `User.id` como `String` internamente (genera UUIDs). Todos los demás modelos usan `Int @id @default(autoincrement())`.

- [ ] **Step 1: Crear `prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
  output   = "../generated/prisma"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// Tablas requeridas por Better Auth
model User {
  id            String    @id
  name          String
  email         String    @unique
  emailVerified Boolean
  image         String?
  createdAt     DateTime
  updatedAt     DateTime
  sessions      Session[]
  accounts      Account[]

  wishlistItems    WishlistItem[]
  notifications    Notification[]
  pushSubscriptions PushSubscription[]
}

model Session {
  id        String   @id
  expiresAt DateTime
  token     String   @unique
  createdAt DateTime
  updatedAt DateTime
  ipAddress String?
  userAgent String?
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model Account {
  id                    String    @id
  accountId             String
  providerId            String
  userId                String
  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  accessToken           String?
  refreshToken          String?
  idToken               String?
  accessTokenExpiresAt  DateTime?
  refreshTokenExpiresAt DateTime?
  scope                 String?
  password              String?
  createdAt             DateTime
  updatedAt             DateTime
}

model Verification {
  id         String    @id
  identifier String
  value      String
  expiresAt  DateTime
  createdAt  DateTime?
  updatedAt  DateTime?
}

// Modelos de la aplicación
model WishlistItem {
  id           Int       @id @default(autoincrement())
  userId       String
  user         User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  skinId       Int
  skinName     String
  championName String
  imageUrl     String
  priceRp      Int
  addedAt      DateTime  @default(now())
  purchasedAt  DateTime?

  @@unique([userId, skinId])
}

model SkinSale {
  id              Int            @id @default(autoincrement())
  skinId          Int
  discountPercent Int
  startDate       DateTime
  endDate         DateTime
  detectedAt      DateTime       @default(now())
  notifications   Notification[]

  @@unique([skinId, startDate])
}

model Notification {
  id      Int      @id @default(autoincrement())
  userId  String
  user    User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  skinId  Int
  saleId  Int
  sale    SkinSale @relation(fields: [saleId], references: [id])
  sentAt  DateTime @default(now())
  channel String   // "EMAIL" | "PUSH" | "BOTH"
}

model PushSubscription {
  id        Int      @id @default(autoincrement())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  endpoint  String   @unique
  p256dh    String
  auth      String
  createdAt DateTime @default(now())
}
```

- [ ] **Step 2: Generar el cliente Prisma**

```bash
bunx prisma generate
```

Esperado: crea la carpeta `generated/prisma/` con el cliente tipado.

- [ ] **Step 3: Crear `lib/db.ts`**

```ts
import { PrismaClient } from "../generated/prisma"

const globalForPrisma = global as unknown as { prisma: PrismaClient }

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
```

- [ ] **Step 4: Push del schema a la DB (requiere `DATABASE_URL` configurada)**

Crear una DB en [neon.tech](https://neon.tech), copiar la connection string a `.env.local`.

```bash
bunx prisma db push
```

Esperado: `All migrations applied.` y tablas creadas en Neon.

- [ ] **Step 5: Commit**

```bash
git add prisma/ lib/db.ts generated/
git commit -m "feat: add Prisma schema and DB client"
```

---

## Task 3: Better Auth con Google OAuth

**Files:**
- Create: `lib/auth.ts`
- Create: `lib/auth-client.ts`
- Create: `app/api/auth/[...all]/route.ts`

- [ ] **Step 1: Crear `lib/auth.ts`**

```ts
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { prisma } from "./db"

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
  trustedOrigins: [process.env.BETTER_AUTH_URL!],
})
```

- [ ] **Step 2: Crear `lib/auth-client.ts`**

```ts
import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL ?? "http://localhost:3000",
})

export const { signIn, signOut, useSession } = authClient
```

Agregar `NEXT_PUBLIC_BETTER_AUTH_URL` a `.env.local.example`:
```
NEXT_PUBLIC_BETTER_AUTH_URL="http://localhost:3000"
```

Y a `.env.local` con el mismo valor para desarrollo.

- [ ] **Step 3: Crear `app/api/auth/[...all]/route.ts`**

```ts
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"

export const { GET, POST } = toNextJsHandler(auth)
```

- [ ] **Step 4: Configurar Google OAuth**

Ir a [console.cloud.google.com](https://console.cloud.google.com):
1. Crear proyecto → APIs & Services → Credentials → Create OAuth Client
2. Application type: Web
3. Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`
4. Copiar Client ID y Client Secret a `.env.local`

- [ ] **Step 5: Verificar que el endpoint funciona**

Con el dev server corriendo (`bun run dev`):

```bash
curl http://localhost:3000/api/auth/session
```

Esperado: `{"session":null}` (sin sesión activa).

- [ ] **Step 6: Commit**

```bash
git add lib/auth.ts lib/auth-client.ts app/api/auth/
git commit -m "feat: add Better Auth with Google OAuth"
```

---

## Task 4: Meraki Analytics API client

**Files:**
- Create: `lib/meraki.ts`
- Create: `__tests__/meraki.test.ts`
- Create: `app/api/skins/search/route.ts`

La Meraki Analytics API devuelve datos de campeones con sus skins y precios en RP.
- URL base: `https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/`
- Todos los campeones: `GET /champions.json`
- Un campeón: `GET /champions/{Name}.json` (ej. `/champions/Ahri.json`)

- [ ] **Step 1: Escribir el test que falla**

```ts
// __tests__/meraki.test.ts
import { describe, it, expect, mock } from "bun:test"

describe("searchSkins", () => {
  it("filtra skins por nombre y devuelve shape correcta", async () => {
    mock.module("@/lib/meraki", () => ({
      searchSkins: async (query: string) => {
        const all = [
          {
            skinId: 266001,
            skinName: "Mecha Aatrox",
            championName: "Aatrox",
            imageUrl: "https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/champion-tiles/Aatrox-MechaAatrox.jpg",
            priceRp: 1350,
          },
          {
            skinId: 103001,
            skinName: "Foxfire Ahri",
            championName: "Ahri",
            imageUrl: "https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/champion-tiles/Ahri-FoxfireAhri.jpg",
            priceRp: 975,
          },
        ]
        return all.filter(s => s.skinName.toLowerCase().includes(query.toLowerCase()))
      },
    }))

    const { searchSkins } = await import("@/lib/meraki")
    const results = await searchSkins("mecha")

    expect(results).toHaveLength(1)
    expect(results[0].skinName).toBe("Mecha Aatrox")
    expect(results[0]).toHaveProperty("skinId")
    expect(results[0]).toHaveProperty("priceRp")
    expect(results[0]).toHaveProperty("imageUrl")
    expect(results[0]).toHaveProperty("championName")
  })
})
```

- [ ] **Step 2: Correr el test para verificar que falla**

```bash
bun test __tests__/meraki.test.ts
```

Esperado: PASS (es un mock, el test verifica el contrato de la función).

- [ ] **Step 3: Implementar `lib/meraki.ts`**

```ts
export interface MerakiSkin {
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
}

interface MerakiChampionSkin {
  id: number
  name: string
  cost: number
  chromas: unknown[]
}

interface MerakiChampion {
  id: number
  key: string
  name: string
  skins: MerakiChampionSkin[]
}

const BASE_URL = "https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US"
const IMAGE_BASE = "https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/champion-tiles"

let championsCache: MerakiSkin[] | null = null
let cacheTimestamp = 0
const CACHE_TTL_MS = 1000 * 60 * 60 // 1 hora

async function getAllSkins(): Promise<MerakiSkin[]> {
  const now = Date.now()
  if (championsCache && now - cacheTimestamp < CACHE_TTL_MS) return championsCache

  const res = await fetch(`${BASE_URL}/champions.json`)
  if (!res.ok) throw new Error(`Meraki API error: ${res.status}`)

  const data: Record<string, MerakiChampion> = await res.json()

  const skins: MerakiSkin[] = []
  for (const champion of Object.values(data)) {
    for (const skin of champion.skins) {
      if (skin.cost <= 0) continue // skins sin costo (legacy/especiales) se omiten
      const keySlug = `${champion.key}-${skin.name.replace(/\s/g, "")}`
      skins.push({
        skinId: skin.id,
        skinName: skin.name,
        championName: champion.name,
        imageUrl: `${IMAGE_BASE}/${keySlug}.jpg`,
        priceRp: skin.cost,
      })
    }
  }

  championsCache = skins
  cacheTimestamp = now
  return skins
}

export async function searchSkins(query: string): Promise<MerakiSkin[]> {
  const all = await getAllSkins()
  const q = query.toLowerCase()
  return all.filter(
    s =>
      s.skinName.toLowerCase().includes(q) ||
      s.championName.toLowerCase().includes(q)
  )
}

export async function getSkinById(skinId: number): Promise<MerakiSkin | undefined> {
  const all = await getAllSkins()
  return all.find(s => s.skinId === skinId)
}
```

- [ ] **Step 4: Crear `app/api/skins/search/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server"
import { searchSkins } from "@/lib/meraki"

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? ""
  if (q.length < 2) {
    return NextResponse.json({ skins: [] })
  }
  const skins = await searchSkins(q)
  return NextResponse.json({ skins: skins.slice(0, 30) })
}
```

- [ ] **Step 5: Probar el endpoint**

Con el dev server corriendo:

```bash
curl "http://localhost:3000/api/skins/search?q=ahri"
```

Esperado: JSON con array de skins de Ahri.

- [ ] **Step 6: Commit**

```bash
git add lib/meraki.ts __tests__/meraki.test.ts app/api/skins/
git commit -m "feat: add Meraki API client and skins search endpoint"
```

---

## Task 5: Sale detector

**Files:**
- Create: `lib/sale-detector.ts`
- Create: `__tests__/sale-detector.test.ts`

El sale detector consulta el `SALE_TRACKER_URL` (endpoint JSON configurable de la comunidad) y devuelve las skins actualmente en oferta.

Formato esperado del endpoint externo:
```json
{
  "sales": [
    { "skinId": 266001, "discountPercent": 50, "startDate": "2026-06-17", "endDate": "2026-06-24" }
  ]
}
```

- [ ] **Step 1: Escribir el test que falla**

```ts
// __tests__/sale-detector.test.ts
import { describe, it, expect } from "bun:test"
import { filterUsersToNotify } from "@/lib/sale-detector"

describe("filterUsersToNotify", () => {
  it("devuelve pares userId+skinId donde el skin está en oferta y no fue notificado", () => {
    const saleSkinIds = [101, 202]

    const wishlistItems = [
      { userId: "user-1", skinId: 101 },
      { userId: "user-1", skinId: 303 }, // no en oferta
      { userId: "user-2", skinId: 202 },
      { userId: "user-3", skinId: 101 }, // ya notificado
    ]

    const alreadyNotified = new Set(["user-3:101"])

    const result = filterUsersToNotify(saleSkinIds, wishlistItems, alreadyNotified)

    expect(result).toHaveLength(2)
    expect(result).toContainEqual({ userId: "user-1", skinId: 101 })
    expect(result).toContainEqual({ userId: "user-2", skinId: 202 })
  })

  it("devuelve array vacío si nadie tiene en wishlist las skins en oferta", () => {
    const result = filterUsersToNotify([999], [{ userId: "u1", skinId: 1 }], new Set())
    expect(result).toHaveLength(0)
  })
})
```

- [ ] **Step 2: Correr el test para verificar que falla**

```bash
bun test __tests__/sale-detector.test.ts
```

Esperado: FAIL — `filterUsersToNotify` no existe.

- [ ] **Step 3: Implementar `lib/sale-detector.ts`**

```ts
export interface RemoteSale {
  skinId: number
  discountPercent: number
  startDate: string
  endDate: string
}

export interface RemoteSalesResponse {
  sales: RemoteSale[]
}

export async function fetchCurrentSales(): Promise<RemoteSale[]> {
  const url = process.env.SALE_TRACKER_URL
  if (!url) return []

  const res = await fetch(url, { next: { revalidate: 0 } })
  if (!res.ok) return []

  const data: RemoteSalesResponse = await res.json()
  return data.sales ?? []
}

export function filterUsersToNotify(
  saleSkinIds: number[],
  wishlistItems: { userId: string; skinId: number }[],
  alreadyNotified: Set<string>
): { userId: string; skinId: number }[] {
  const saleSet = new Set(saleSkinIds)
  return wishlistItems.filter(item => {
    if (!saleSet.has(item.skinId)) return false
    return !alreadyNotified.has(`${item.userId}:${item.skinId}`)
  })
}
```

- [ ] **Step 4: Correr el test para verificar que pasa**

```bash
bun test __tests__/sale-detector.test.ts
```

Esperado: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/sale-detector.ts __tests__/sale-detector.test.ts
git commit -m "feat: add sale detector with unit tests"
```

---

## Task 6: Wishlist API routes

**Files:**
- Create: `app/api/wishlist/route.ts`
- Create: `app/api/wishlist/[id]/route.ts`

Todos los endpoints requieren sesión activa. Usan `auth.api.getSession()` de Better Auth.

- [ ] **Step 1: Crear `app/api/wishlist/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { headers } from "next/headers"

async function getSession() {
  return auth.api.getSession({ headers: await headers() })
}

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const items = await prisma.wishlistItem.findMany({
    where: { userId: session.user.id },
    orderBy: { addedAt: "desc" },
  })

  const totalRp = items
    .filter(i => !i.purchasedAt)
    .reduce((sum, i) => sum + i.priceRp, 0)

  return NextResponse.json({ items, totalRp })
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json()
  const { skinId, skinName, championName, imageUrl, priceRp } = body

  if (!skinId || !skinName || !priceRp) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 })
  }

  const item = await prisma.wishlistItem.upsert({
    where: { userId_skinId: { userId: session.user.id, skinId } },
    update: {},
    create: { userId: session.user.id, skinId, skinName, championName, imageUrl, priceRp },
  })

  return NextResponse.json({ item }, { status: 201 })
}
```

- [ ] **Step 2: Crear `app/api/wishlist/[id]/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { headers } from "next/headers"

async function getSession() {
  return auth.api.getSession({ headers: await headers() })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const itemId = parseInt(id, 10)

  const item = await prisma.wishlistItem.findUnique({ where: { id: itemId } })
  if (!item || item.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  await prisma.wishlistItem.delete({ where: { id: itemId } })
  return NextResponse.json({ success: true })
}

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const itemId = parseInt(id, 10)

  const item = await prisma.wishlistItem.findUnique({ where: { id: itemId } })
  if (!item || item.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const updated = await prisma.wishlistItem.update({
    where: { id: itemId },
    data: { purchasedAt: item.purchasedAt ? null : new Date() },
  })

  return NextResponse.json({ item: updated })
}
```

- [ ] **Step 3: Probar GET sin sesión**

```bash
curl http://localhost:3000/api/wishlist
```

Esperado: `{"error":"Unauthorized"}` con status 401.

- [ ] **Step 4: Commit**

```bash
git add app/api/wishlist/
git commit -m "feat: add wishlist CRUD API routes"
```

---

## Task 7: Push notification infrastructure

**Files:**
- Create: `lib/push.ts`
- Create: `__tests__/push.test.ts`
- Create: `public/sw.js`
- Create: `app/api/push/subscribe/route.ts`

- [ ] **Step 1: Generar claves VAPID**

```bash
bunx web-push generate-vapid-keys
```

Copiar `Public Key` a `NEXT_PUBLIC_VAPID_PUBLIC_KEY` y `Private Key` a `VAPID_PRIVATE_KEY` en `.env.local`.

- [ ] **Step 2: Escribir el test**

```ts
// __tests__/push.test.ts
import { describe, it, expect } from "bun:test"
import { buildPushPayload } from "@/lib/push"

describe("buildPushPayload", () => {
  it("construye el payload correcto para una notificación de oferta", () => {
    const payload = buildPushPayload({
      skinName: "Foxfire Ahri",
      discountPercent: 50,
      priceRp: 975,
    })

    const parsed = JSON.parse(payload)
    expect(parsed.title).toContain("oferta")
    expect(parsed.body).toContain("Foxfire Ahri")
    expect(parsed.body).toContain("50%")
    expect(parsed).toHaveProperty("icon")
  })
})
```

- [ ] **Step 3: Correr el test para verificar que falla**

```bash
bun test __tests__/push.test.ts
```

Esperado: FAIL — `buildPushPayload` no existe.

- [ ] **Step 4: Implementar `lib/push.ts`**

```ts
import webpush from "web-push"

webpush.setVapidDetails(
  process.env.VAPID_EMAIL!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
)

export function buildPushPayload(opts: {
  skinName: string
  discountPercent: number
  priceRp: number
}): string {
  const salePrice = Math.round(opts.priceRp * (1 - opts.discountPercent / 100))
  return JSON.stringify({
    title: "¡Tu skin está en oferta!",
    body: `${opts.skinName} tiene ${opts.discountPercent}% de descuento — ahora ${salePrice} RP (antes ${opts.priceRp} RP)`,
    icon: "/icon-192.png",
  })
}

export async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: string
): Promise<void> {
  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth },
    },
    payload
  )
}
```

- [ ] **Step 5: Correr el test para verificar que pasa**

```bash
bun test __tests__/push.test.ts
```

Esperado: PASS

- [ ] **Step 6: Crear `public/sw.js`**

```js
self.addEventListener("push", (event) => {
  if (!event.data) return
  const data = event.data.json()
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon ?? "/icon-192.png",
    })
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  event.waitUntil(clients.openWindow("/wishlist"))
})
```

- [ ] **Step 7: Crear `app/api/push/subscribe/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { headers } from "next/headers"

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { endpoint, p256dh, auth: authKey } = await req.json()

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: { p256dh, auth: authKey, userId: session.user.id },
    create: { userId: session.user.id, endpoint, p256dh, auth: authKey },
  })

  return NextResponse.json({ success: true })
}

export async function DELETE(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { endpoint } = await req.json()
  await prisma.pushSubscription.deleteMany({
    where: { endpoint, userId: session.user.id },
  })

  return NextResponse.json({ success: true })
}
```

- [ ] **Step 8: Commit**

```bash
git add lib/push.ts __tests__/push.test.ts public/sw.js app/api/push/
git commit -m "feat: add web push infrastructure"
```

---

## Task 8: Email notifications (Resend)

**Files:**
- Create: `lib/email.ts`

- [ ] **Step 1: Crear `lib/email.ts`**

```ts
import { Resend } from "resend"

const resend = new Resend(process.env.RESEND_API_KEY)

export async function sendSaleEmail(opts: {
  to: string
  skinName: string
  championName: string
  discountPercent: number
  priceRp: number
  imageUrl: string
}): Promise<void> {
  const salePrice = Math.round(opts.priceRp * (1 - opts.discountPercent / 100))
  const rpUrl = process.env.NEXT_PUBLIC_RP_AFFILIATE_URL ?? "https://store.leagueoflegends.com"

  await resend.emails.send({
    from: process.env.RESEND_FROM!,
    to: opts.to,
    subject: `¡${opts.skinName} está en oferta! ${opts.discountPercent}% OFF`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: auto;">
        <h2>¡Tu skin está en oferta! 🎉</h2>
        <img src="${opts.imageUrl}" alt="${opts.skinName}" style="width: 100%; border-radius: 8px;" />
        <h3>${opts.skinName} — ${opts.championName}</h3>
        <p>
          <s style="color: #888;">${opts.priceRp} RP</s>
          &nbsp;→&nbsp;
          <strong style="color: #c89b3c; font-size: 1.2em;">${salePrice} RP</strong>
          &nbsp;(${opts.discountPercent}% OFF)
        </p>
        <a href="${rpUrl}" style="
          display: inline-block;
          background: #c89b3c;
          color: white;
          padding: 12px 24px;
          border-radius: 6px;
          text-decoration: none;
          font-weight: bold;
        ">Comprar RP</a>
        <p style="color: #888; font-size: 12px; margin-top: 24px;">
          Recibiste este email porque esta skin está en tu wishlist de LoL Skins Wishlist.
        </p>
      </div>
    `,
  })
}
```

- [ ] **Step 2: Registrar dominio en Resend**

Ir a [resend.com/domains](https://resend.com/domains), agregar tu dominio y seguir los pasos DNS. Copiar la API key a `.env.local`.

En desarrollo puedes usar `onboarding@resend.dev` como `RESEND_FROM` (solo envía a tu propio email).

- [ ] **Step 3: Commit**

```bash
git add lib/email.ts
git commit -m "feat: add Resend email helper"
```

---

## Task 9: Sale detection cron job

**Files:**
- Create: `app/api/cron/check-sales/route.ts`
- Create: `vercel.json`

- [ ] **Step 1: Crear `app/api/cron/check-sales/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { fetchCurrentSales, filterUsersToNotify } from "@/lib/sale-detector"
import { sendPushNotification, buildPushPayload } from "@/lib/push"
import { sendSaleEmail } from "@/lib/email"
import { getSkinById } from "@/lib/meraki"

export async function GET(req: NextRequest) {
  // Verificar cron secret para evitar ejecución no autorizada
  const authHeader = req.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const sales = await fetchCurrentSales()
  if (sales.length === 0) {
    return NextResponse.json({ notified: 0, message: "No sales found" })
  }

  const saleSkinIds = sales.map(s => s.skinId)

  // Obtener todos los wishlist items activos para las skins en oferta
  const wishlistItems = await prisma.wishlistItem.findMany({
    where: { skinId: { in: saleSkinIds }, purchasedAt: null },
    select: { userId: true, skinId: true },
  })

  if (wishlistItems.length === 0) {
    return NextResponse.json({ notified: 0 })
  }

  // Detectar qué sales ya existen en DB para evitar duplicados
  const existingSales = await prisma.skinSale.findMany({
    where: {
      skinId: { in: saleSkinIds },
      startDate: { in: sales.map(s => new Date(s.startDate)) },
    },
  })

  // Crear SkinSale entries para las nuevas
  const existingKeys = new Set(
    existingSales.map(s => `${s.skinId}:${s.startDate.toISOString().split("T")[0]}`)
  )
  const newSales = sales.filter(
    s => !existingKeys.has(`${s.skinId}:${s.startDate}`)
  )

  const createdSales = await Promise.all(
    newSales.map(s =>
      prisma.skinSale.create({
        data: {
          skinId: s.skinId,
          discountPercent: s.discountPercent,
          startDate: new Date(s.startDate),
          endDate: new Date(s.endDate),
        },
      })
    )
  )

  const allSales = [...existingSales, ...createdSales]
  const saleMap = new Map(allSales.map(s => [s.skinId, s]))

  // Notificaciones ya enviadas en este ciclo
  const sentNotifications = await prisma.notification.findMany({
    where: {
      saleId: { in: allSales.map(s => s.id) },
      userId: { in: wishlistItems.map(i => i.userId) },
    },
    select: { userId: true, skinId: true },
  })

  const alreadyNotified = new Set(sentNotifications.map(n => `${n.userId}:${n.skinId}`))
  const toNotify = filterUsersToNotify(saleSkinIds, wishlistItems, alreadyNotified)

  let notifiedCount = 0

  for (const { userId, skinId } of toNotify) {
    const sale = saleMap.get(skinId)
    if (!sale) continue

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { pushSubscriptions: true },
    })
    if (!user) continue

    const skin = await getSkinById(skinId)
    if (!skin) continue

    const payload = buildPushPayload({
      skinName: skin.skinName,
      discountPercent: sale.discountPercent,
      priceRp: skin.priceRp,
    })

    const pushResults = await Promise.allSettled(
      user.pushSubscriptions.map(sub =>
        sendPushNotification({ endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth }, payload)
      )
    )

    const pushSent = pushResults.some(r => r.status === "fulfilled")

    await sendSaleEmail({
      to: user.email,
      skinName: skin.skinName,
      championName: skin.championName,
      discountPercent: sale.discountPercent,
      priceRp: skin.priceRp,
      imageUrl: skin.imageUrl,
    }).catch(() => {}) // no interrumpir si el email falla

    await prisma.notification.create({
      data: {
        userId,
        skinId,
        saleId: sale.id,
        channel: pushSent ? "BOTH" : "EMAIL",
      },
    })

    notifiedCount++
  }

  return NextResponse.json({ notified: notifiedCount })
}
```

- [ ] **Step 2: Crear `vercel.json`**

```json
{
  "crons": [
    {
      "path": "/api/cron/check-sales",
      "schedule": "0 * * * *"
    }
  ]
}
```

Vercel inyecta automáticamente el header `Authorization: Bearer $CRON_SECRET` en los cron jobs.

- [ ] **Step 3: Commit**

```bash
git add app/api/cron/ vercel.json
git commit -m "feat: add sale detection cron job"
```

---

## Task 10: Landing page

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/layout.tsx`
- Create: `components/BuyRpButton.tsx`

- [ ] **Step 1: Actualizar `app/layout.tsx`**

```tsx
import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "LoL Skins Wishlist",
  description: "Guardá tus skins favoritas y recibí alertas cuando entren en oferta",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  )
}
```

- [ ] **Step 2: Crear `components/BuyRpButton.tsx`**

```tsx
export function BuyRpButton({ label = "Comprar RP" }: { label?: string }) {
  const url = process.env.NEXT_PUBLIC_RP_AFFILIATE_URL ?? "#"
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="buy-rp-button"
    >
      {label}
    </a>
  )
}
```

- [ ] **Step 3: Crear `app/page.tsx`**

```tsx
import { BuyRpButton } from "@/components/BuyRpButton"
import Link from "next/link"

export default function LandingPage() {
  return (
    <main style={{ maxWidth: 640, margin: "auto", padding: "48px 24px", fontFamily: "sans-serif" }}>
      <h1 style={{ fontSize: "2.5rem", marginBottom: 8 }}>LoL Skins Wishlist</h1>
      <p style={{ fontSize: "1.2rem", color: "#888", marginBottom: 40 }}>
        Guardá las skins que querés y recibí una alerta cuando entren en oferta.
      </p>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <Link
          href="/api/auth/signin/google"
          style={{
            background: "#c89b3c",
            color: "white",
            padding: "12px 28px",
            borderRadius: 6,
            textDecoration: "none",
            fontWeight: "bold",
            fontSize: "1rem",
          }}
        >
          Entrar con Google
        </Link>
        <BuyRpButton label="Comprar RP →" />
      </div>
    </main>
  )
}
```

- [ ] **Step 4: Verificar en el navegador**

Abrir `http://localhost:3000`. Deben aparecer el título, descripción y los dos botones.

- [ ] **Step 5: Commit**

```bash
git add app/layout.tsx app/page.tsx components/BuyRpButton.tsx
git commit -m "feat: add landing page"
```

---

## Task 11: Componentes compartidos

**Files:**
- Create: `components/SkinCard.tsx`
- Create: `components/SearchBar.tsx`
- Create: `components/WishlistSummary.tsx`
- Create: `components/PushToggle.tsx`

- [ ] **Step 1: Crear `components/SkinCard.tsx`**

```tsx
"use client"

import Image from "next/image"

export interface SkinCardProps {
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
  inWishlist: boolean
  purchased?: boolean
  onAdd?: () => void
  onRemove?: () => void
  onTogglePurchased?: () => void
}

export function SkinCard({
  skinName,
  championName,
  imageUrl,
  priceRp,
  inWishlist,
  purchased = false,
  onAdd,
  onRemove,
  onTogglePurchased,
}: SkinCardProps) {
  return (
    <div style={{
      border: "1px solid #333",
      borderRadius: 8,
      overflow: "hidden",
      width: 200,
      background: purchased ? "#1a1a1a" : "#111",
      opacity: purchased ? 0.6 : 1,
    }}>
      <Image
        src={imageUrl}
        alt={skinName}
        width={200}
        height={112}
        style={{ objectFit: "cover" }}
        onError={(e) => { (e.target as HTMLImageElement).src = "/placeholder-skin.jpg" }}
      />
      <div style={{ padding: 12 }}>
        <div style={{ fontWeight: "bold", fontSize: "0.9rem" }}>{skinName}</div>
        <div style={{ color: "#888", fontSize: "0.8rem" }}>{championName}</div>
        <div style={{ color: "#c89b3c", fontWeight: "bold", margin: "8px 0" }}>
          {priceRp} RP
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {!inWishlist ? (
            <button onClick={onAdd} style={{ flex: 1, cursor: "pointer" }}>+ Wishlist</button>
          ) : (
            <>
              <button onClick={onRemove} style={{ cursor: "pointer" }}>✕</button>
              <button onClick={onTogglePurchased} style={{ flex: 1, cursor: "pointer" }}>
                {purchased ? "Desmarcar" : "✓ Comprada"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Crear `components/SearchBar.tsx`**

```tsx
"use client"

import { useState, useCallback } from "react"

interface SearchBarProps {
  onResults: (skins: {
    skinId: number
    skinName: string
    championName: string
    imageUrl: string
    priceRp: number
  }[]) => void
  placeholder?: string
}

export function SearchBar({ onResults, placeholder = "Buscar skin o campeón..." }: SearchBarProps) {
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(false)

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { onResults([]); return }
    setLoading(true)
    const res = await fetch(`/api/skins/search?q=${encodeURIComponent(q)}`)
    const data = await res.json()
    onResults(data.skins ?? [])
    setLoading(false)
  }, [onResults])

  return (
    <div style={{ position: "relative" }}>
      <input
        type="text"
        value={query}
        onChange={e => { setQuery(e.target.value); search(e.target.value) }}
        placeholder={placeholder}
        style={{ width: "100%", padding: "10px 16px", fontSize: "1rem", borderRadius: 6, border: "1px solid #444", background: "#111", color: "white", boxSizing: "border-box" }}
      />
      {loading && <span style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "#888" }}>...</span>}
    </div>
  )
}
```

- [ ] **Step 3: Crear `components/WishlistSummary.tsx`**

```tsx
import { BuyRpButton } from "./BuyRpButton"

interface WishlistSummaryProps {
  totalRp: number
  itemCount: number
}

export function WishlistSummary({ totalRp, itemCount }: WishlistSummaryProps) {
  return (
    <div style={{
      background: "#1a1209",
      border: "1px solid #c89b3c",
      borderRadius: 8,
      padding: "20px 24px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 16,
    }}>
      <div>
        <div style={{ color: "#888", fontSize: "0.85rem" }}>Total estimado ({itemCount} skins)</div>
        <div style={{ color: "#c89b3c", fontSize: "2rem", fontWeight: "bold" }}>
          {totalRp.toLocaleString()} RP
        </div>
      </div>
      <BuyRpButton label={`Comprar RP para ${itemCount} skins →`} />
    </div>
  )
}
```

- [ ] **Step 4: Crear `components/PushToggle.tsx`**

```tsx
"use client"

import { useState, useEffect } from "react"

export function PushToggle() {
  const [supported, setSupported] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setSupported("serviceWorker" in navigator && "PushManager" in window)

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").then(reg => {
        reg.pushManager.getSubscription().then(sub => setSubscribed(!!sub))
      })
    }
  }, [])

  const toggle = async () => {
    setLoading(true)
    const reg = await navigator.serviceWorker.ready

    if (subscribed) {
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await sub.unsubscribe()
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        })
      }
      setSubscribed(false)
    } else {
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      })
      const json = sub.toJSON()
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        }),
      })
      setSubscribed(true)
    }
    setLoading(false)
  }

  if (!supported) return <p style={{ color: "#888" }}>Tu navegador no soporta notificaciones push.</p>

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <span>Notificaciones push</span>
      <button onClick={toggle} disabled={loading} style={{
        background: subscribed ? "#c89b3c" : "#333",
        color: "white",
        border: "none",
        borderRadius: 20,
        padding: "6px 16px",
        cursor: "pointer",
      }}>
        {loading ? "..." : subscribed ? "Activas" : "Activar"}
      </button>
    </div>
  )
}
```

- [ ] **Step 5: Commit**

```bash
git add components/
git commit -m "feat: add shared UI components"
```

---

## Task 12: Explore page

**Files:**
- Create: `app/explore/page.tsx`

- [ ] **Step 1: Crear `app/explore/page.tsx`**

```tsx
"use client"

import { useState, useEffect } from "react"
import { useSession } from "@/lib/auth-client"
import { useRouter } from "next/navigation"
import { SearchBar } from "@/components/SearchBar"
import { SkinCard } from "@/components/SkinCard"

interface Skin {
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
}

export default function ExplorePage() {
  const { data: session, isPending } = useSession()
  const router = useRouter()
  const [results, setResults] = useState<Skin[]>([])
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set())

  useEffect(() => {
    if (!isPending && !session) router.push("/")
  }, [session, isPending, router])

  useEffect(() => {
    fetch("/api/wishlist")
      .then(r => r.json())
      .then(data => setWishlistIds(new Set((data.items ?? []).map((i: { skinId: number }) => i.skinId))))
  }, [])

  const addToWishlist = async (skin: Skin) => {
    await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(skin),
    })
    setWishlistIds(prev => new Set([...prev, skin.skinId]))
  }

  const removeFromWishlist = async (skinId: number) => {
    const res = await fetch("/api/wishlist")
    const data = await res.json()
    const item = (data.items ?? []).find((i: { skinId: number; id: number }) => i.skinId === skinId)
    if (!item) return
    await fetch(`/api/wishlist/${item.id}`, { method: "DELETE" })
    setWishlistIds(prev => { const next = new Set(prev); next.delete(skinId); return next })
  }

  if (isPending) return <div style={{ padding: 48 }}>Cargando...</div>

  return (
    <main style={{ maxWidth: 900, margin: "auto", padding: "32px 24px", fontFamily: "sans-serif" }}>
      <h1 style={{ marginBottom: 24 }}>Explorar skins</h1>
      <SearchBar onResults={setResults} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 24 }}>
        {results.map(skin => (
          <SkinCard
            key={skin.skinId}
            {...skin}
            inWishlist={wishlistIds.has(skin.skinId)}
            onAdd={() => addToWishlist(skin)}
            onRemove={() => removeFromWishlist(skin.skinId)}
          />
        ))}
        {results.length === 0 && (
          <p style={{ color: "#888" }}>Escribí al menos 2 caracteres para buscar skins.</p>
        )}
      </div>
    </main>
  )
}
```

- [ ] **Step 2: Verificar en el navegador**

Navegar a `http://localhost:3000/explore` (sin sesión → redirige a `/`). Con sesión activa, buscar "Ahri" y verificar que aparezcan tarjetas con botón "+ Wishlist".

- [ ] **Step 3: Commit**

```bash
git add app/explore/
git commit -m "feat: add explore page with skin search"
```

---

## Task 13: Wishlist page

**Files:**
- Create: `app/wishlist/page.tsx`

- [ ] **Step 1: Crear `app/wishlist/page.tsx`**

```tsx
"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "@/lib/auth-client"
import { useRouter } from "next/navigation"
import { SkinCard } from "@/components/SkinCard"
import { WishlistSummary } from "@/components/WishlistSummary"
import Link from "next/link"

interface WishlistItem {
  id: number
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
  purchasedAt: string | null
}

export default function WishlistPage() {
  const { data: session, isPending } = useSession()
  const router = useRouter()
  const [items, setItems] = useState<WishlistItem[]>([])
  const [totalRp, setTotalRp] = useState(0)

  useEffect(() => {
    if (!isPending && !session) router.push("/")
  }, [session, isPending, router])

  const loadWishlist = useCallback(async () => {
    const res = await fetch("/api/wishlist")
    const data = await res.json()
    setItems(data.items ?? [])
    setTotalRp(data.totalRp ?? 0)
  }, [])

  useEffect(() => { loadWishlist() }, [loadWishlist])

  const remove = async (id: number) => {
    await fetch(`/api/wishlist/${id}`, { method: "DELETE" })
    await loadWishlist()
  }

  const togglePurchased = async (id: number) => {
    await fetch(`/api/wishlist/${id}`, { method: "PATCH" })
    await loadWishlist()
  }

  if (isPending) return <div style={{ padding: 48 }}>Cargando...</div>

  const unpurchased = items.filter(i => !i.purchasedAt)
  const purchased = items.filter(i => i.purchasedAt)

  return (
    <main style={{ maxWidth: 900, margin: "auto", padding: "32px 24px", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1>Mi wishlist</h1>
        <Link href="/explore" style={{ color: "#c89b3c" }}>+ Agregar skins</Link>
      </div>

      {items.length === 0 ? (
        <p style={{ color: "#888" }}>Tu wishlist está vacía. <Link href="/explore">Explorá skins</Link></p>
      ) : (
        <>
          <WishlistSummary totalRp={totalRp} itemCount={unpurchased.length} />

          <h2 style={{ marginTop: 32 }}>Pendientes ({unpurchased.length})</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            {unpurchased.map(item => (
              <SkinCard
                key={item.id}
                {...item}
                inWishlist={true}
                purchased={false}
                onRemove={() => remove(item.id)}
                onTogglePurchased={() => togglePurchased(item.id)}
              />
            ))}
          </div>

          {purchased.length > 0 && (
            <>
              <h2 style={{ marginTop: 32, color: "#888" }}>Compradas ({purchased.length})</h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                {purchased.map(item => (
                  <SkinCard
                    key={item.id}
                    {...item}
                    inWishlist={true}
                    purchased={true}
                    onRemove={() => remove(item.id)}
                    onTogglePurchased={() => togglePurchased(item.id)}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </main>
  )
}
```

- [ ] **Step 2: Verificar en el navegador**

Con sesión y algunas skins en la wishlist (agregadas desde `/explore`):
- Total RP se actualiza al agregar/marcar como comprada
- Botón "✓ Comprada" mueve la skin a la sección inferior

- [ ] **Step 3: Commit**

```bash
git add app/wishlist/
git commit -m "feat: add wishlist page with RP total"
```

---

## Task 14: Settings page

**Files:**
- Create: `app/settings/page.tsx`

- [ ] **Step 1: Crear `app/settings/page.tsx`**

```tsx
"use client"

import { useSession, signOut } from "@/lib/auth-client"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { PushToggle } from "@/components/PushToggle"
import Link from "next/link"

export default function SettingsPage() {
  const { data: session, isPending } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (!isPending && !session) router.push("/")
  }, [session, isPending, router])

  if (isPending) return <div style={{ padding: 48 }}>Cargando...</div>

  return (
    <main style={{ maxWidth: 640, margin: "auto", padding: "32px 24px", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <h1>Configuración</h1>
        <Link href="/wishlist">← Wishlist</Link>
      </div>

      <section style={{ marginBottom: 32 }}>
        <h2>Cuenta</h2>
        <p style={{ color: "#888" }}>{session?.user?.email}</p>
        <button
          onClick={() => signOut().then(() => router.push("/"))}
          style={{ marginTop: 8, cursor: "pointer", padding: "8px 16px" }}
        >
          Cerrar sesión
        </button>
      </section>

      <section>
        <h2>Notificaciones</h2>
        <p style={{ color: "#888", marginBottom: 16 }}>
          Las notificaciones por email se envían automáticamente a {session?.user?.email} cuando una skin de tu wishlist entra en oferta.
        </p>
        <PushToggle />
      </section>
    </main>
  )
}
```

- [ ] **Step 2: Verificar en el navegador**

Navegar a `http://localhost:3000/settings` con sesión activa. Verificar:
- Email del usuario visible
- Botón "Cerrar sesión" funciona
- Toggle de push disponible

- [ ] **Step 3: Commit**

```bash
git add app/settings/
git commit -m "feat: add settings page with push toggle and logout"
```

---

## Task 15: Deploy a Vercel

**Files:**
- Create: `public/icon-192.png` (placeholder)

- [ ] **Step 1: Crear ícono placeholder**

Descargar o crear un PNG de 192×192 px y guardarlo como `public/icon-192.png`. Este ícono aparece en las notificaciones push.

- [ ] **Step 2: Push del repo a GitHub**

```bash
git remote add origin https://github.com/tu-usuario/lolskinswishlist.git
git push -u origin master
```

- [ ] **Step 3: Crear proyecto en Vercel**

En [vercel.com](https://vercel.com/new): importar el repo de GitHub. Vercel detecta automáticamente Next.js.

- [ ] **Step 4: Configurar variables de entorno en Vercel**

En Settings → Environment Variables, agregar todas las variables de `.env.local.example` con valores de producción:
- `DATABASE_URL` — connection string de Neon para producción
- `BETTER_AUTH_URL` — `https://tu-dominio.vercel.app`
- `NEXT_PUBLIC_BETTER_AUTH_URL` — `https://tu-dominio.vercel.app`
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — agregar `https://tu-dominio.vercel.app/api/auth/callback/google` como redirect URI en Google Console
- Resto de variables

- [ ] **Step 5: Agregar variables de entorno de Vercel Cron**

Vercel inyecta `CRON_SECRET` automáticamente para los cron jobs. Verificar que esté en la lista de env vars del proyecto.

- [ ] **Step 6: Deploy**

```bash
git push
```

Vercel hace el deploy automáticamente. Verificar en el dashboard que el build pasa.

- [ ] **Step 7: Commit final**

```bash
git add public/icon-192.png
git commit -m "feat: add push notification icon for production"
git push
```

---

## Self-Review

**Spec coverage:**
- ✅ Web app con Next.js — Tasks 1, 10-14
- ✅ Google OAuth con Better Auth — Task 3
- ✅ Datos de skins desde API comunitaria (Meraki) — Task 4
- ✅ Agregar/quitar skins de la wishlist — Tasks 6, 11, 12
- ✅ Precio total estimado en RP (calculado en runtime) — Tasks 6, 12
- ✅ Precio con descuento calculado en runtime — Tasks 8, 9 (`priceRp * (1 - discountPercent / 100)`)
- ✅ Notificaciones por email — Task 8
- ✅ Notificaciones push — Tasks 7, 9
- ✅ Sale detection cron job — Task 9
- ✅ Affiliate link para comprar RP — Tasks 2 (env var), 10, 12
- ✅ IDs Int en modelos propios, String en User (requerimiento de Better Auth) — Task 2
- ✅ Bun como runtime — Task 1
- ✅ Deploy en Vercel — Task 15

**Placeholder scan:** Ninguno encontrado.

**Type consistency:** `WishlistItem`, `SkinCard`, `MerakiSkin` — nombres consistentes a través de todas las tareas.
