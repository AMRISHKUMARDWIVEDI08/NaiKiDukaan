/**
 * Brand-neutral INR price list — Unisex Hub Master Blueprint §5.
 *
 * Rules:
 * - All prices in INR only. Never convert to USDC.
 * - "Price to be confirmed" is used for categories where amounts are not available.
 * - No competitor brand names, salon names, product brand names or stylist names.
 * - Prices are display strings; no arithmetic should be performed on them.
 */
import type { InrMenuSection } from '@/types'

export const INR_MENU: InrMenuSection[] = [
  {
    title: 'Hair Cut & Styling',
    image: '/images/services/hair-styling.svg',
    items: [
      { name: 'Gents Haircut',             price: '₹350' },
      { name: 'Shave',                     price: '₹200–₹250' },
      { name: 'Ear Trimming',              price: '₹70' },
      { name: 'Beard Trimming',            price: '₹250' },
      { name: 'Chest Trimming',            price: '₹450' },
      { name: 'Back Trimming',             price: '₹300' },
      { name: 'Underarms Trimming',        price: '₹150' },
      { name: 'Full Arms Trimming',        price: '₹350' },
      { name: 'Full Legs Trimming',        price: '₹600' },
      { name: 'Full Body Trimming',        price: '₹1,800' },
    ],
  },
  {
    title: 'Ladies Hair Services',
    image: '/images/services/ladies-hair.svg',
    items: [
      { name: 'Haircut',                   price: '₹750' },
      { name: 'Trim',                      price: '₹600' },
      { name: 'Kids Haircut',              price: '₹350' },
      { name: 'Haircut by Stylist',        price: '₹1,000–₹1,200' },
    ],
  },
  {
    title: 'Hair Treatment & Hair Care',
    image: '/images/services/hair-treatment.svg',
    items: [
      { name: 'Hair Spa',                          price: '₹1,500–₹7,000' },
      { name: 'Nourishing Oil Spa',                price: '₹1,600–₹1,950' },
      { name: 'Repair Hair Spa',                   price: '₹750–₹1,450' },
      { name: 'Intensive Repair Treatment',        price: '₹1,300–₹1,800' },
      { name: 'Deep Conditioning',                 price: '₹750–₹900' },
      { name: 'Protein Treatment',                 price: '₹850–₹1,000' },
      { name: 'Scalp Strengthening Treatment',     price: '₹1,000–₹1,200' },
      { name: 'Hair Smoothing / Keratin Treatment',price: '₹6,000–₹30,000' },
      { name: 'Dandruff / Scalp Treatment',        price: '₹900–₹1,450' },
    ],
  },
  {
    title: 'Hands, Feet & Nails',
    image: '/images/services/nails.svg',
    items: [
      { name: 'Nail Filling',                      price: '₹90' },
      { name: 'Nail Polish',                       price: '₹120' },
      { name: 'Professional Nail Polish',          price: '₹180' },
      { name: 'French Polish',                     price: '₹300' },
      { name: 'Gel Polish',                        price: '₹450' },
      { name: 'Long-wear Gel Polish',              price: '₹1,200' },
      { name: 'Glitter / French Gel Polish',       price: '₹1,450' },
      { name: 'Chrome / Holographic Nails',        price: '₹1,800' },
      { name: 'Manicure with Scrub',               price: '₹600' },
      { name: 'Pedicure with Scrub',               price: '₹700' },
      { name: 'French Manicure',                   price: '₹800' },
      { name: 'French Pedicure',                   price: '₹900' },
      { name: 'Crystal Spa Manicure',              price: '₹950' },
      { name: 'Crystal Spa Pedicure',              price: '₹1,100' },
      { name: 'Mint Spa Manicure',                 price: '₹1,100' },
      { name: 'Mint Spa Pedicure',                 price: '₹1,200' },
      { name: 'Hands / Feet Bleach',               price: '₹250' },
      { name: 'Foot Massage',                      price: '₹500' },
      { name: 'Temporary Nails',                   price: '₹500–₹1,200' },
      { name: 'Acrylic Nails',                     price: '₹2,700' },
      { name: 'Gel Nails',                         price: '₹3,150' },
      { name: 'Acrylic with Gel',                  price: '₹3,600' },
      { name: 'French / Glitter Nail Extensions',  price: '₹3,350' },
      { name: 'Nail Art / 3D Nail Art',            price: '₹300–₹6,000' },
      { name: 'Acrylic / Gel Polish Removal',      price: '₹500' },
      { name: 'Ingrown Nail / Dead Skin / Corn Care', price: '₹300' },
    ],
  },
  {
    title: 'Makeup',
    image: '/images/services/makeup.svg',
    items: [
      { name: 'Light Occasion Makeup',     price: '₹3,000–₹5,400' },
      { name: 'Engagement Makeup',         price: '₹9,000' },
      { name: 'Bridal Makeup + Hair',      price: '₹12,000 onwards' },
    ],
  },
  {
    title: 'Waxing & Threading',
    image: '/images/services/waxing.svg',
    items: [
      { name: 'Waxing (all types)',        price: 'Price to be confirmed' },
      { name: 'Threading (all types)',     price: 'Price to be confirmed' },
    ],
  },
  {
    title: 'Facials & Skin Care',
    image: '/images/services/facial.svg',
    items: [
      { name: 'Facials (all types)',       price: 'Price to be confirmed' },
    ],
  },
  {
    title: 'Massage & Body Care',
    image: '/images/services/massage.svg',
    items: [
      { name: 'Massage (all types)',       price: 'Price to be confirmed' },
      { name: 'Body Polishing',            price: 'Price to be confirmed' },
    ],
  },
]

/**
 * Display-only USDC conversion for the price list.
 * Fixed owner-set rule: ₹20 = 1 USDC, rounded to the nearest whole USDC
 * (e.g. ₹350 -> $18.00, ₹600 -> $30.00, ₹1,800 -> $90.00).
 * This is NOT a live exchange rate, and these items are not checkout-eligible:
 * USDC checkout exists only for the six services in data/services.ts.
 * Change INR_PER_USDC to revise every converted price at once.
 */
export const INR_PER_USDC = 20

export function inrToUsdcDisplay(price: string): string {
  const amounts = [...price.matchAll(/₹\s*([\d,]+)/g)].map(m => Number(m[1].replace(/,/g, '')))
  if (amounts.length === 0) return price // e.g. "Price to be confirmed"
  const usd = amounts.map(a => `$${Math.round(a / INR_PER_USDC).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
  const base = usd.length > 1 ? `${usd[0]}–${usd[1]}` : usd[0]
  return /onwards/i.test(price) ? `${base} USDC onwards` : `${base} USDC`
}
