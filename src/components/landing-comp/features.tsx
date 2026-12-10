"use client"

import { FeaturesSectionWithHoverEffects } from "@/components/landing-comp/feature-section-with-hover-effects"

export function Features() {

  return (
    <section id="features" className="py-32 relative overflow-hidden bg-[#F8F6F2]">
      <div className="container mx-auto px-4 relative z-10">
        <div className="text-center mb-20">
          <div className="inline-block mb-4 px-4 py-2 bg-[#E8F0EC] border border-[#A8C5D4]/40 rounded-full">
            <span className="text-[#3D6B5C] text-sm font-medium">✨ Powerful Features</span>
          </div>
          <h2 className="text-5xl md:text-7xl font-bold mb-8 text-[#2C3338] leading-tight">
            Beyond Ordinary
            <br />
            <span className="text-[#3D6B5C]">
              Productivity
            </span>
          </h2>
          <p className="text-xl text-[#2C3338]/70 max-w-3xl mx-auto leading-relaxed">
            Experience the next evolution of digital workspaces with features designed to unlock your full potential.
          </p>
        </div>
        <FeaturesSectionWithHoverEffects />
      </div>
    </section>
  )
}
