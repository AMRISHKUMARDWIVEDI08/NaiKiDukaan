/**
 * USDC service catalogue — 6 fixed-price services only.
 * Prices and durations are locked per the Unisex Hub Master Blueprint.
 * Do not change without explicit owner approval.
 */
import type { Service } from '@/types'

export const USDC_SERVICES: Service[] = [
  {
    id: 'classic-haircut',
    name: 'Classic Haircut',
    price: '25.00',
    duration: '45 min',
    icon: 'scissors',
    category: 'hair',
    image: '/images/services/classic-haircut.svg',
    description: 'A modern, stylish haircut tailored to your face shape and personal style. Includes consultation, wash and finishing.',
    inclusions: ['Hair wash', 'Hair cut & styling', 'Premium products', 'Expert consultation'],
  },
  {
    id: 'skin-fade',
    name: 'Skin Fade',
    price: '30.00',
    duration: '50 min',
    icon: 'fade',
    category: 'hair',
    image: '/images/services/skin-fade.svg',
    description: 'A precision skin fade blended to perfection. Clean lines, sharp edges and a smooth gradient from skin to length.',
    inclusions: ['Consultation', 'Precision fade', 'Clean-up & edging', 'Finishing'],
  },
  {
    id: 'beard-trim',
    name: 'Beard Trim & Shape',
    price: '20.00',
    duration: '30 min',
    icon: 'beard',
    category: 'grooming',
    image: '/images/services/beard-trim.svg',
    description: 'Expert beard shaping and trimming to define your style. Includes hot towel prep and conditioning balm.',
    inclusions: ['Hot towel prep', 'Beard shaping', 'Line definition', 'Conditioning balm'],
  },
  {
    id: 'cut-beard-combo',
    name: 'Cut + Beard Combo',
    price: '45.00',
    duration: '75 min',
    icon: 'combo',
    category: 'hair',
    image: '/images/services/cut-beard-combo.svg',
    description: 'The complete grooming experience — a full haircut combined with expert beard shaping and styling.',
    inclusions: ['Hair wash', 'Full haircut', 'Beard trim & shape', 'Premium styling'],
  },
  {
    id: 'hot-towel-shave',
    name: 'Hot Towel Shave',
    price: '35.00',
    duration: '40 min',
    icon: 'towel',
    category: 'grooming',
    image: '/images/services/hot-towel-shave.svg',
    description: 'A traditional luxury wet shave with hot towel preparation, premium shaving cream and post-shave care.',
    inclusions: ['Hot towel preparation', 'Pre-shave oil', 'Straight razor shave', 'Cooling aftershave'],
  },
  {
    id: 'kids-haircut',
    name: 'Kids Haircut (Under 12)',
    price: '18.00',
    duration: '30 min',
    icon: 'kids',
    category: 'hair',
    image: '/images/services/kids-haircut.svg',
    description: 'A gentle, patient haircut experience for children under 12 in a comfortable and welcoming environment.',
    inclusions: ['Gentle consultation', 'Kid-friendly styling', 'Hair wash', 'Fun finishing touches'],
  },
]
