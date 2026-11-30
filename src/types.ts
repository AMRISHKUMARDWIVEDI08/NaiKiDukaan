/**
 * Shared types — NaiKiDukaan
 */

/** A USDC-checkout-eligible service. */
export interface Service {
  id: string
  name: string
  /** Price as a decimal string, e.g. "0.50" — always 6-decimal USDC on Arc Testnet */
  price: string
  /** Optional: only shown when the owner has confirmed a duration. */
  duration?: string
  icon: string
  category: ServiceCategory
  description: string
  inclusions: string[]
  image: string   // path under /images/services/
}

export type ServiceCategory = 'core' | 'desi' | 'combo'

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
