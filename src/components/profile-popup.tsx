"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "./ui/button"
import { useRouter } from "next/navigation"
import { ProductivityLogo } from "./ui/ProductivityLogo"
import { getMe, logout, USER_DATA_KEY } from "@/utils/api"

type ProfilePopupProps = {
  isOpen: boolean
  onClose: () => void
}

export function ProfilePopup({ isOpen, onClose }: ProfilePopupProps) {
  const router = useRouter()
  const [user, setUser] = useState<{ name: string; email: string } | null>(null)
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false

    // Show the cached value instantly, then reconcile with the server.
    try {
      const cached = localStorage.getItem(USER_DATA_KEY)
      if (cached) setUser(JSON.parse(cached))
    } catch {
      // A corrupt cache just means we wait for the fetch.
    }

    ;(async () => {
      try {
        const fresh = await getMe()
        if (cancelled) return
        setUser(fresh)
        localStorage.setItem(USER_DATA_KEY, JSON.stringify(fresh))
      } catch (error) {
        console.error("Failed to load profile:", error)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => { cancelled = true }
  }, [isOpen])
  
  const handleSignOut = async () => {
    await logout()
    router.push("/auth")
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Profile</DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col items-center space-y-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <>
              <div className="relative h-24 w-24 rounded-full overflow-hidden border-2 border-primary flex items-center justify-center">
                <ProductivityLogo size={96} />
              </div>
              
              <div className="text-center">
                <h3 className="text-xl font-semibold">{user?.name || 'Loading...'}</h3>
                <p className="text-sm text-muted-foreground">{user?.email || 'Loading...'}</p>
              </div>
              
              <Button 
                variant="outline" 
                className="w-full mt-4"
                onClick={handleSignOut}
              >
                Sign Out
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
