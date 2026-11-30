/**
 * Shared types — Unisex Hub
 */

/** A USDC-checkout-eligible service (6 fixed services only). */
export interface Service {
  id: string
  name: string
  /** Price as a decimal string, e.g. "25.00" — always 6-decimal USDC on Arc Testnet */
  price: string
  duration: string
  icon: string
  category: ServiceCategory
  description: string
  inclusions: string[]
  image: string   // path under /images/services/
}

export type ServiceCategory = 'hair' | 'grooming' | 'beauty' | 'care'

/** An INR-only menu item — never eligible for USDC checkout. */
export interface InrMenuItem {
  name: string
  /** Display string, e.g. "₹350" or "₹1,000–₹1,200" or "Price to be confirmed" */
  price: string
}

export interface InrMenuSection {
  title: string
  image: string   // path under /images/services/
  items: InrMenuItem[]
}

/** Cart item (USDC services only) */
export interface CartItem {
  service: Service
  qty: number
}

/** Booking form data collected at checkout */
export interface BookingFormData {
  customerName: string
  appointmentDate: string   // "YYYY-MM-DD"
  appointmentTime: string   // "HH:MM"
}
