# LoL Skins Wishlist — Design Spec
**Date:** 2026-06-17

## Overview

Web app para que jugadores de League of Legends guarden una lista de deseos de skins, vean el costo estimado total en RP, y reciban notificaciones cuando alguna skin entre en oferta.

## Stack

| Tecnología | Versión |
|---|---|
| Runtime | Bun 1.3.14 |
| Framework | Next.js 16.2.9 LTS (App Router) |
| Auth | Better Auth v1 (Google OAuth) |
| ORM | Prisma 7.x |
| Base de datos | PostgreSQL vía Neon (serverless) |
| Email | Resend SDK 6.12.4 |
| Push notifications | web-push 3.6.7 |
| Deploy | Vercel (Vercel Cron para jobs periódicos) |

## Fuentes de datos

- **Skins:** CommunityDragon API — datos de skins por campeón, precios en RP, imágenes
- **Ofertas:** Polling periódico a la CommunityDragon/Meraki Community API para detectar skins en sale. Cron job en Vercel cada hora.

## Modelo de datos (Prisma)

```prisma
model User {
  id            Int               @id @default(autoincrement())
  email         String            @unique
  name          String
  createdAt     DateTime          @default(now())
  wishlistItems WishlistItem[]
  notifications Notification[]
  pushSubs      PushSubscription[]
}

model WishlistItem {
  id           Int       @id @default(autoincrement())
  userId       Int
  user         User      @relation(fields: [userId], references: [id])
  skinId       Int
  skinName     String
  championName String
  imageUrl     String
  priceRp      Int
  addedAt      DateTime  @default(now())
  purchasedAt  DateTime?
}

model SkinSale {
  id              Int            @id @default(autoincrement())
  skinId          Int
  discountPercent Int
  startDate       DateTime
  endDate         DateTime
  detectedAt      DateTime       @default(now())
  notifications   Notification[]
}

model Notification {
  id      Int      @id @default(autoincrement())
  userId  Int
  user    User     @relation(fields: [userId], references: [id])
  skinId  Int
  saleId  Int
  sale    SkinSale @relation(fields: [saleId], references: [id])
  sentAt  DateTime @default(now())
  channel String   // "EMAIL" | "PUSH" | "BOTH"
}

model PushSubscription {
  id        Int      @id @default(autoincrement())
  userId    Int
  user      User     @relation(fields: [userId], references: [id])
  endpoint  String   @unique
  p256dh    String
  auth      String
  createdAt DateTime @default(now())
}
```

## Páginas y rutas

| Ruta | Descripción |
|---|---|
| `/` | Landing page — hero + CTA de login |
| `/wishlist` | Lista de deseos del usuario (autenticado) |
| `/explore` | Buscar y agregar skins por campeón |
| `/settings` | Gestionar notificaciones push/email |
| `/api/auth/[...all]` | Better Auth handlers |
| `/api/skins/search` | Proxy a CommunityDragon |
| `/api/wishlist` | CRUD de wishlist items |
| `/api/push/subscribe` | Guardar suscripción push |
| `/api/cron/check-sales` | Job de detección de ofertas (Vercel Cron) |

## Features

### Wishlist
- Agregar/quitar skins desde `/explore`
- Marcar como comprada (ocultar del total)
- Precio total estimado = `SUM(priceRp)` de items no comprados
- Precio con descuento calculado en runtime: `priceRp * (1 - discountPercent / 100)`

### Notificaciones de oferta
- Cron job cada hora detecta skins en sale
- Cruza `SkinSale.skinId` con `WishlistItem.skinId` para encontrar usuarios afectados
- Evita duplicados verificando tabla `Notification` (mismo `userId + skinId + saleId`)
- Envía email vía Resend + push vía web-push

### Comprar RP (affiliate link)
- Botón "Comprar RP" enlaza a la tienda de Riot con parámetros UTM/referral
- URL configurable via variable de entorno `NEXT_PUBLIC_RP_AFFILIATE_URL`

## Variables de entorno

```
DATABASE_URL
BETTER_AUTH_SECRET
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
RESEND_API_KEY
NEXT_PUBLIC_VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY
VAPID_EMAIL
NEXT_PUBLIC_RP_AFFILIATE_URL
```
