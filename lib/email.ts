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
      <div style="font-family: sans-serif; max-width: 480px; margin: auto; background: #0a0a0a; color: #e5e5e5; padding: 32px; border-radius: 8px;">
        <h2 style="color: #c89b3c;">¡Tu skin está en oferta! 🎉</h2>
        <img src="${opts.imageUrl}" alt="${opts.skinName}" style="width: 100%; border-radius: 8px; margin-bottom: 16px;" />
        <h3 style="margin: 0 0 4px;">${opts.skinName}</h3>
        <p style="color: #888; margin: 0 0 12px;">${opts.championName}</p>
        <p style="margin: 0 0 20px;">
          <s style="color: #666;">${opts.priceRp} RP</s>
          &nbsp;→&nbsp;
          <strong style="color: #c89b3c; font-size: 1.3em;">${salePrice} RP</strong>
          &nbsp;<span style="background: #c89b3c; color: #0a0a0a; padding: 2px 8px; border-radius: 4px; font-size: 0.85em; font-weight: bold;">${opts.discountPercent}% OFF</span>
        </p>
        <a href="${rpUrl}" style="display: inline-block; background: #c89b3c; color: #0a0a0a; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">
          Comprar RP
        </a>
        <p style="color: #555; font-size: 12px; margin-top: 32px;">
          Recibiste este email porque esta skin está en tu wishlist de LoL Skins Wishlist.
        </p>
      </div>
    `,
  })
}
