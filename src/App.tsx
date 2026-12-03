/**
 * App — NaiKiDukaan
 * Tab-based routing shell. All logic lives in component files.
 * No routing library needed — single-level tab navigation with back stack.
 */

import { useState, useCallback, useEffect } from 'react'
import { useAccountEffect, useSwitchChain } from 'wagmi'
import { toast } from 'sonner'
import { Header }              from '@/components/Header'
import { TabBar }              from '@/components/TabBar'
import { HomeScreen }          from '@/components/HomeScreen'
import { ServicesScreen, type ServicesView } from '@/components/ServicesScreen'
import { ServiceDetailScreen } from '@/components/ServiceDetailScreen'
import { BookingsScreen }      from '@/components/BookingsScreen'
import { FloatingCartBar }     from '@/components/FloatingCartBar'
import { TreasuryScreen }      from '@/components/TreasuryScreen'
import { Footer }              from '@/components/Footer'
import { CartScreen }          from '@/components/CartScreen'
import { ProfileScreen }       from '@/components/ProfileScreen'
import { PaymentSheet }        from '@/components/PaymentSheet'
import { FeedbackSheet }       from '@/components/FeedbackSheet'
import type { Service, CartItem, BookingFormData } from '@/types'
import { useQueryClient } from '@tanstack/react-query'
import { MerchantScreen }      from '@/components/MerchantScreen'
import { cancelBooking, type BookingDto, type CreatedBooking } from '@/lib/bookings'
import { LanguageProvider } from '@/components/LanguageProvider'
import { useLang } from '@/lib/langContext'
import { PAYMENT_SPOKEN, speak } from '@/lib/i18n'
import { initBackgroundAudio } from '@/lib/bgAudio'

type Tab = 'home' | 'services' | 'bookings' | 'treasury' | 'cart' | 'profile' | 'merchant'

const ARC_TESTNET_CHAIN_ID = 5042002

function AppInner() {
  const { switchChain } = useSwitchChain()
  const { lang } = useLang()
  const queryClient = useQueryClient()

  // Background music: try to autoplay; if the browser blocks it, start on the first tap.
  useEffect(() => { initBackgroundAudio() }, [])

  // After the user connects a wallet, ask it to switch to Arc Testnet. The wallet
  // shows its own approve prompt. Restored sessions (isReconnected) are skipped so
  // nothing pops up when the page loads; payments still check the network again.
  useAccountEffect({
    onConnect({ chainId: connectedChainId, isReconnected }) {
      if (isReconnected || connectedChainId === ARC_TESTNET_CHAIN_ID) return
      switchChain(
        { chainId: ARC_TESTNET_CHAIN_ID },
        { onError: () => toast.info('Please switch your wallet to Arc Testnet (chain 5042002) to pay.') },
      )
    },
  })
  const [activeTab, setActiveTab]               = useState<Tab>('home')
  const [servicesCategory, setServicesCategory] = useState<string>('all')
  const [servicesView, setServicesView]         = useState<ServicesView>('cards')
  const [detailService, setDetailService]       = useState<Service | null>(null)
  const [cartItems, setCartItems]               = useState<CartItem[]>([])
  const [checkoutItems, setCheckoutItems]       = useState<CartItem[]>([])
  const [checkoutTotal, setCheckoutTotal]       = useState<string>('')
  const [checkoutBooking, setCheckoutBooking]   = useState<BookingFormData | null>(null)
  const [activeBooking, setActiveBooking]       = useState<CreatedBooking | null>(null)
  const [showPayment, setShowPayment]           = useState(false)

  // Cart helpers
  const addToCart = useCallback((service: Service) => {
    setCartItems(prev => {
      const existing = prev.find(i => i.service.id === service.id)
      if (existing) return prev.map(i => i.service.id === service.id ? { ...i, qty: i.qty + 1 } : i)
      return [...prev, { service, qty: 1 }]
    })
    setDetailService(null)
    setActiveTab('cart')
  }, [])

  const updateQty = useCallback((id: string, delta: number) => {
    setCartItems(prev => {
      const updated = prev.map(i => i.service.id === id ? { ...i, qty: i.qty + delta } : i)
      return updated.filter(i => i.qty > 0)
    })
  }, [])

  const clearCart = useCallback(() => setCartItems([]), [])

  // Quick add from a card: stays on the current screen (the floating bar offers the cart)
  const quickAdd = useCallback((service: Service) => {
    setCartItems(prev => {
      const existing = prev.find(i => i.service.id === service.id)
      if (existing) return prev.map(i => i.service.id === service.id ? { ...i, qty: i.qty + 1 } : i)
      return [...prev, { service, qty: 1 }]
    })
  }, [])

  // The server has already held the slot (CartScreen created the booking); payment comes next.
  const handleCheckout = useCallback((created: CreatedBooking, bookingForm: BookingFormData) => {
    setCheckoutItems([...cartItems])
    setCheckoutTotal(created.booking.totalUsdc)
    setCheckoutBooking(bookingForm)
    setActiveBooking(created)
    setShowPayment(true)
  }, [cartItems])

  const handlePaymentClose = useCallback((paymentSubmitted: boolean) => {
    // Release the held slot right away if no payment was ever sent. If a payment was sent,
    // the booking stays so the server can still verify it (see My Bookings).
    if (activeBooking && !paymentSubmitted) {
      void cancelBooking(activeBooking.booking.id).catch(() => undefined)
    }
    void queryClient.invalidateQueries({ queryKey: ['bookings'] })
    setShowPayment(false)
    setCheckoutItems([])
    setCheckoutTotal('')
    setCheckoutBooking(null)
    setActiveBooking(null)
  }, [activeBooking, queryClient])

  // Only reached after the SERVER verified the Arc Testnet transaction and USDC Transfer.
  const handlePaymentSuccess = useCallback((_booking: BookingDto) => {
    void queryClient.invalidateQueries({ queryKey: ['bookings'] })
    void queryClient.invalidateQueries({ queryKey: ['notifications'] })
    speak(lang, PAYMENT_SPOKEN[lang])
  }, [lang, queryClient])

  const handleSelectService = useCallback((service: Service) => {
    setDetailService(service)
    setActiveTab('services')
  }, [])

  const handleTabChange = useCallback((tab: string) => {
    // Support "services:hair" style to pre-select a category
    const [tabName, category] = tab.split(':')
    if (tabName !== 'services') setDetailService(null)
    if (tabName === 'services') {
      // "services:rates" opens the Rate List view; "services:<cat>" pre-selects a category
      setServicesView(category === 'rates' ? 'rates' : 'cards')
      setServicesCategory(category && category !== 'rates' ? category : 'all')
    }
    setActiveTab(tabName as Tab)
  }, [])

  const cartCount = cartItems.reduce((a, i) => a + i.qty, 0)
  const cartQty: Record<string, number> = Object.fromEntries(cartItems.map(i => [i.service.id, i.qty]))
  // Sum in integer cents to avoid float drift (same rule as the cart screen)
  const cartTotalUsdc = (cartItems.reduce((acc, i) => acc + Math.round(parseFloat(i.service.price) * 100) * i.qty, 0) / 100).toFixed(2)
  const showCartBar = cartCount > 0 && (activeTab === 'home' || (activeTab === 'services' && !detailService))

  // Render current view
  const renderContent = () => {
    if (activeTab === 'home') {
      return (
        <HomeScreen
          onTabChange={handleTabChange}
          onSelectService={handleSelectService}
          cartQty={cartQty}
          onAdd={quickAdd}
          onChangeQty={updateQty}
        />
      )
    }

    if (activeTab === 'services') {
      if (detailService) {
        return (
          <ServiceDetailScreen
            service={detailService}
            onBack={() => setDetailService(null)}
            onAddToCart={addToCart}
          />
        )
      }
      return (
        <ServicesScreen
          key={`${servicesView}-${servicesCategory}`}
          initialCategory={servicesCategory}
          initialView={servicesView}
          onSelectService={s => setDetailService(s)}
          onBack={() => setActiveTab('home')}
          cartQty={cartQty}
          onAdd={quickAdd}
          onChangeQty={updateQty}
        />
      )
    }

    if (activeTab === 'bookings') {
      return <BookingsScreen />
    }

    if (activeTab === 'treasury') {
      return <TreasuryScreen />
    }

    if (activeTab === 'cart') {
      return (
        <CartScreen
          items={cartItems}
          onUpdateQty={updateQty}
          onClearCart={clearCart}
          onBack={() => setActiveTab('services')}
          onCheckout={handleCheckout}
        />
      )
    }

    if (activeTab === 'merchant') {
      return <MerchantScreen />
    }

    if (activeTab === 'profile') {
      return <ProfileScreen onTabChange={handleTabChange} />
    }

    return null
  }

  return (
    <div className="min-h-dvh" style={{ background: 'var(--bg-gradient)' }}>
      <Header activeTab={activeTab} onTabChange={handleTabChange} />

      <main className={`app-container ${showCartBar ? 'pb-48' : 'pb-32'}`}>
        {renderContent()}
        <Footer />
      </main>

      {showCartBar && (
        <FloatingCartBar count={cartCount} totalUsdc={cartTotalUsdc} onGoToCart={() => setActiveTab('cart')} />
      )}

      <TabBar activeTab={activeTab} cartCount={cartCount} onTabChange={handleTabChange} />

      {/* Help & Feedback form: opened from the Profile card or the footer link */}
      <FeedbackSheet page={activeTab} />

      {/* Payment sheet — only shown when checkout is triggered */}
      {showPayment && checkoutItems.length > 0 && checkoutBooking && (
        <PaymentSheet
          items={checkoutItems}
          totalUsdc={checkoutTotal}
          bookingId={activeBooking?.booking.id}
          payTo={activeBooking?.payTo}
          bookingForm={checkoutBooking}
          onClose={handlePaymentClose}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  )
}

export default function App() {
  return (
    <LanguageProvider>
      <AppInner />
    </LanguageProvider>
  )
}
