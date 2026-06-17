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
