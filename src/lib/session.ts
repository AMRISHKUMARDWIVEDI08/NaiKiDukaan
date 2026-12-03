/**
 * Customer identity across devices: the connected wallet signs a one-time message
 * (free, no gas, no funds) and the server issues a session cookie. Only the signature
 * is sent: never a seed phrase or private key.
 */
import { useCallback, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAccount, useSignMessage } from 'wagmi'
import { api } from '@/lib/api'
import { buildSignInMessage } from '@/shared/siwe'

interface MeResponse {
  address: string | null
  isMerchant: boolean
}

export function useSession() {
  const { address, isConnected } = useAccount()
  const { signMessageAsync } = useSignMessage()
  const qc = useQueryClient()
  const [signingIn, setSigningIn] = useState(false)

  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api<MeResponse>('/api/me'),
    staleTime: 30_000,
    retry: 1,
  })

  // The session only counts when it belongs to the wallet that is connected right now.
  const signedIn = Boolean(address && me.data?.address && me.data.address === address.toLowerCase())

  const signIn = useCallback(async () => {
    if (!address) throw new Error('Connect your wallet first.')
    setSigningIn(true)
    try {
      const { nonce } = await api<{ nonce: string }>('/api/auth/nonce')
      const message = buildSignInMessage({
        address,
        domain: window.location.host,
        uri: window.location.origin,
        nonce,
      })
      const signature = await signMessageAsync({ message })
      await api('/api/auth/verify', { method: 'POST', body: { message, signature } })
      await qc.invalidateQueries({ queryKey: ['me'] })
      await qc.invalidateQueries({ queryKey: ['bookings'] })
    } finally {
      setSigningIn(false)
    }
  }, [address, signMessageAsync, qc])

  const signOut = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' })
    qc.removeQueries({ queryKey: ['bookings'] })
    qc.removeQueries({ queryKey: ['merchant'] })
    qc.removeQueries({ queryKey: ['notifications'] })
    await qc.invalidateQueries({ queryKey: ['me'] })
  }, [qc])

  return {
    isConnected,
    signedIn,
    isMerchant: signedIn && Boolean(me.data?.isMerchant),
    loading: me.isLoading,
    /** set when the booking service itself cannot be used (not set up, database down, offline) */
    serviceError: me.isError ? (me.error).message : null,
    signingIn,
    signIn,
    signOut,
  }
}
