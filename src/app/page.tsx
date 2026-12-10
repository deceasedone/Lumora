"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { HeroSection } from "@/components/landing-comp/3d-hero-section-boxes"
import { Features } from "@/components/landing-comp/features"
import { HowItWorks } from "@/components/landing-comp/how-it-works"
import { Testimonials } from "@/components/landing-comp/testimonials"
import { CTA } from "@/components/landing-comp/cta"
import { Footer } from "@/components/landing-comp/footer"
import dynamic from "next/dynamic"

// Most visitors start as guests; the sign-in form loads only when opened.
const AuthModalSimple = dynamic(
  () => import("@/components/auth-comp/auth-modal-simple").then((m) => m.AuthModalSimple),
  { ssr: false }
)
import { warmUpApi } from "@/utils/api"

export default function LandingPage() {
  const [authModal, setAuthModal] = useState<"login" | "signup" | null>(null)
  const [prefillEmail, setPrefillEmail] = useState("")
  const router = useRouter()
  // No account needed to start; everything stays in the browser until they sign up.
  const startFocusing = () => router.push("/dashboard")

  // Most visitors here are about to sign in; wake the API while they read.
  useEffect(() => {
    warmUpApi()
  }, [])

  return (
    <div className="min-h-screen bg-[#F8F6F2] text-[#2C3338] overflow-x-hidden">
      <HeroSection onGetStarted={startFocusing} onAuthClick={setAuthModal} />
      <Features />
      <HowItWorks />
      <Testimonials />
      <CTA onGetStarted={startFocusing} />
      <Footer
        onSubscribe={(email) => {
          setPrefillEmail(email)
          setAuthModal("signup")
        }}
      />

      {authModal && (
        <AuthModalSimple
          type={authModal}
          initialEmail={prefillEmail}
          onClose={() => setAuthModal(null)}
          onSwitchType={(type) => setAuthModal(type)}
        />
      )}
    </div>
  )
}
