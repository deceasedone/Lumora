"use client"
import React from "react"
import { useEffect, useRef } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Play, Volume2, Sparkles } from "lucide-react"
import { LumoraLogo } from "../lumora"

// The isometric cube field, drawn on one canvas. It used to be ~4 SVG nodes
// per cube (thousands on a large monitor, each with CSS transitions); now only
// the cubes around the pointer are repainted, and only while they move.
const IsometricHoverField = React.memo(function IsometricHoverField() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!container || !canvas || !ctx) return

    const W = 34
    const H = 17
    const D = 20
    const RADIUS = 3.8
    const PLATEAU = RADIUS * 0.4
    const MAX_LIFT = 75
    // Time constant of the ease toward each cube's target, in seconds.
    const EASE = 0.16
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    const REST = { top: [143, 192, 165], left: [131, 186, 158], right: [126, 178, 152], stroke: [185, 213, 194] }
    const HOVER = { top: [192, 218, 208], left: [122, 184, 168], right: [98, 141, 132], stroke: [248, 246, 242] }

    type Cell = { key: string; x: number; y: number; t: number; target: number }

    let cells: Cell[] = []
    const byKey = new Map<string, Cell>()
    let moving = new Set<Cell>()
    let targeted = new Set<Cell>()
    let vw = 0
    let vh = 0
    let dpr = 1
    let originX = 0
    const originY = -40
    let frame: number | null = null
    let lastTime = 0
    let resizeTimer: number | null = null

    const rgb = (a: number[], b: number[], t: number) =>
      `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`

    const face = (pts: number[], fill: string) => {
      ctx.beginPath()
      ctx.moveTo(pts[0], pts[1])
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
      ctx.stroke()
    }

    const drawCube = (c: Cell) => {
      const x = c.x
      const y = c.y - MAX_LIFT * c.t
      ctx.strokeStyle = rgb(REST.stroke, HOVER.stroke, c.t)
      ctx.lineWidth = 1 + c.t * 0.8
      face([x, y - H, x + W, y, x, y + H, x - W, y], rgb(REST.top, HOVER.top, c.t))
      face([x - W, y, x, y + H, x, y + H + D, x - W, y + D], rgb(REST.left, HOVER.left, c.t))
      face([x, y + H, x + W, y, x + W, y + D, x, y + H + D], rgb(REST.right, HOVER.right, c.t))
    }

    // A cube can paint anywhere from its lifted top to its resting base.
    const reach = (c: Cell) => [c.x - W - 2, c.y - H - MAX_LIFT - 2, c.x + W + 2, c.y + H + D + 2]

    const paint = (area?: number[]) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.save()
      if (area) {
        ctx.beginPath()
        ctx.rect(area[0], area[1], area[2] - area[0], area[3] - area[1])
        ctx.clip()
      }
      const bg = ctx.createLinearGradient(0, 0, vw, vh)
      bg.addColorStop(0, "#8FBC8F")
      bg.addColorStop(1, "#7AB8A8")
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, vw, vh)
      // Same order as before, so nearer cubes still overlap lifted ones.
      for (const c of cells) {
        if (area) {
          const r = reach(c)
          if (r[2] < area[0] || r[0] > area[2] || r[3] < area[1] || r[1] > area[3]) continue
        }
        drawCube(c)
      }
      ctx.restore()
    }

    const build = () => {
      vw = container.clientWidth || window.innerWidth
      vh = container.clientHeight || window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(vw * dpr)
      canvas.height = Math.round(vh * dpr)
      canvas.style.width = `${vw}px`
      canvas.style.height = `${vh}px`
      originX = vw / 2
      cells = []
      byKey.clear()
      moving = new Set()
      targeted = new Set()

      const N = Math.min(Math.ceil(vw / (2 * W) + vh / (2 * H)) + 6, 90)
      for (let col = -N; col <= N; col++) {
        for (let row = -N; row <= N; row++) {
          const x = originX + (col - row) * W
          const y = originY + (col + row) * H
          if (x > -W * 2 && x < vw + W * 2 && y > -H * 4 && y < vh + D * 2) {
            const cell = { key: `${col},${row}`, x, y, t: 0, target: 0 }
            cells.push(cell)
            byKey.set(cell.key, cell)
          }
        }
      }
      paint()
    }

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      const k = 1 - Math.exp(-dt / EASE)
      let area: number[] | null = null
      for (const c of moving) {
        const r = reach(c)
        area = area ? [Math.min(area[0], r[0]), Math.min(area[1], r[1]), Math.max(area[2], r[2]), Math.max(area[3], r[3])] : r
        c.t += (c.target - c.t) * k
        if (Math.abs(c.target - c.t) < 0.002) {
          c.t = c.target
          moving.delete(c)
        }
      }
      if (area) paint(area)
      frame = moving.size ? requestAnimationFrame(step) : null
    }

    const animate = () => {
      if (reduceMotion) {
        for (const c of moving) c.t = c.target
        moving.clear()
        paint()
        return
      }
      if (frame === null) {
        lastTime = performance.now()
        frame = requestAnimationFrame(step)
      }
    }

    const smoothstep = (t: number) => t * t * (3 - 2 * t)
    const groupT = (dist: number) => {
      if (dist <= PLATEAU) return 1
      if (dist >= RADIUS) return 0
      return smoothstep(1 - (dist - PLATEAU) / (RADIUS - PLATEAU))
    }

    const handleMove = (evt: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const A = (evt.clientX - rect.left - originX) / W
      const B = (evt.clientY - rect.top - originY) / H
      const col = Math.round((A + B) / 2)
      const row = Math.round((B - A) / 2)
      const bound = Math.ceil(RADIUS)
      const next = new Set<Cell>()
      for (let dc = -bound; dc <= bound; dc++) {
        for (let dr = -bound; dr <= bound; dr++) {
          const dist = Math.sqrt(dc * dc + dr * dr)
          if (dist > RADIUS) continue
          const c = byKey.get(`${col + dc},${row + dr}`)
          if (!c) continue
          next.add(c)
          c.target = groupT(dist)
          moving.add(c)
        }
      }
      for (const c of targeted) {
        if (!next.has(c)) {
          c.target = 0
          moving.add(c)
        }
      }
      targeted = next
      animate()
    }

    const handleLeave = () => {
      for (const c of targeted) {
        c.target = 0
        moving.add(c)
      }
      targeted = new Set()
      animate()
    }

    const onResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(build, 150)
    }

    canvas.addEventListener("pointermove", handleMove)
    canvas.addEventListener("pointerleave", handleLeave)
    window.addEventListener("resize", onResize)
    build()

    return () => {
      canvas.removeEventListener("pointermove", handleMove)
      canvas.removeEventListener("pointerleave", handleLeave)
      window.removeEventListener("resize", onResize)
      if (resizeTimer !== null) window.clearTimeout(resizeTimer)
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div ref={containerRef} className="absolute inset-0 z-0 pointer-events-auto" aria-hidden="true">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute left-1/2 bottom-8 -translate-x-1/2 text-[13px] tracking-[0.02em] text-white/75">
        Move your cursor slowly across the cubes
      </div>
    </div>
  )
})


// --- Memoized Sub-components ---
// These components are wrapped in React.memo to prevent re-rendering
// unless their props change.

const ScreenshotSection = React.memo(function ScreenshotSection({ screenshotRef }: { screenshotRef: React.RefObject<HTMLDivElement> }) {
  return (
    // Added a massive negative bottom margin (-mb-40 md:-mb-[400px]) to destroy the 
    // empty space left behind when the image translates upwards during scroll!
    <section className="relative z-10 container mx-auto px-4 md:px-6 lg:px-8 mt-11 md:mt-12 -mb-40 md:-mb-[400px]">
      <div
        ref={screenshotRef}
        className="bg-[#2C3338]/80 backdrop-blur-xl rounded-xl overflow-hidden shadow-2xl border border-[#A8C5D4]/30 w-full md:w-[80%] lg:w-[70%] mx-auto"
      >
        <div>
          <Image
            src="/dashboardpic.png"
            alt="Lumora Dashboard Preview"
            width={1200}
            height={800}
            className="w-full h-auto block rounded-lg mx-auto"
            priority={false} 
          />
        </div>
      </div>
    </section>
  )
})

const HeroContent = React.memo(function HeroContent({
  onGetStarted,
  onSignUp,
}: {
  onGetStarted: () => void
  onSignUp: () => void
}) {
  return (
    <div className="text-white px-4 max-w-screen-xl mx-auto w-full flex flex-col lg:flex-row justify-between items-start lg:items-center py-24 md:py-32">
      <div className="w-full lg:w-1/2 pr-0 lg:pr-8 mb-10 lg:mb-0">
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold mb-4 leading-tight tracking-wide text-[#2C3338]">
          Your Digital
          <br />
          <span className="text-[#2F5446]" style={{ WebkitTextStroke: "1px white" } as React.CSSProperties}>
            Sanctuary
          </span>
        </h1>
        <div className="text-sm text-[#2C3338]/80 mt-4 font-mono">Focus • Flow • Clarity • Lumora</div>
      </div>
      <div className="w-full lg:w-1/2 pl-0 lg:pl-8 flex flex-col items-start">
        <p className="text-base sm:text-lg mb-6 max-w-md text-[#2C3338]/90 font-bold">
          Transform your productivity with an immersive workspace that adapts to your mood. Where focus meets artistry.
        </p>        <div className="flex pointer-events-auto flex-col sm:flex-row items-start space-y-3 sm:space-y-0 sm:space-x-3 mb-8">
          {/* The main way in: open the app as a guest, no account needed. */}
          <span className="cta-glow-border inline-flex w-full rounded-2xl p-[3px] shadow-lg sm:w-auto">
            <button
              onClick={onGetStarted}
              className="flex w-full items-center justify-center rounded-[13px] bg-[#4A7A68] px-6 py-2.5 font-semibold text-white transition-colors duration-300 hover:bg-[#3D6B5C] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2C3338] sm:w-auto sm:px-8 sm:py-3.5"
            >
              <Sparkles className="mr-2 h-4 w-4 text-white sm:h-5 sm:w-5" />
              Start focusing
            </button>
          </span>
          <button
            onClick={onSignUp}
            className="text-sm font-semibold text-[#2C3338]/85 underline-offset-4 hover:text-[#2C3338] hover:underline py-2.5 sm:py-3.5 px-2"
          >
            or create an account
          </button>
        </div>
        <p className="-mt-5 mb-8 max-w-md text-sm text-[#2C3338]/90">
          No account needed. Your tasks, journal and music save in this browser, and come with you if you sign up later.
        </p>
        <div className="relative max-w-sm w-full">
          <div className="relative bg-[#2C3338]/70 backdrop-blur-xl rounded-2xl p-6 border border-[#A8C5D4]/30 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#7AB8A8] rounded-xl flex items-center justify-center">
                  <Volume2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-white font-semibold text-sm">Lofi Sanctuary</div>
                  <div className="text-[#A8C5D4] text-xs">Ambient Focus Mix</div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={onGetStarted}
                aria-label="Open Lumora and play"
                className="pointer-events-auto text-[#A8C5D4] hover:bg-white/10 hover:text-white w-10 h-10 rounded-xl"
              >
                <Play className="w-4 h-4" />
              </Button>
            </div>
            <div className="space-y-2">
              <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                <div className="bg-[#8FBC8F] h-1.5 rounded-full w-1/3"></div>
              </div>
              <div className="flex justify-between text-xs text-gray-400">
                <span>2:34</span>
                <span>8:42</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

const Navbar = React.memo(function Navbar({
  onAuthClick,
  onGuest,
}: {
  onAuthClick: (type: "login" | "signup") => void
  onGuest: () => void
}) {
  return (
    <nav
      className="fixed top-0 left-0 right-0 z-20"
      style={{
        // Dark enough that white text stays readable over the light sections too.
        backgroundColor: "rgba(44, 51, 56, 0.78)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        borderRadius: "0 0 0.75rem 0.75rem",
      }}
    >
      <div className="container mx-auto px-4 py-4 md:px-6 lg:px-8 flex items-center justify-between">
        <div className="flex items-center space-x-6 lg:space-x-8">
          <div className="flex items-center space-x-3">
            <div className="relative">
              <div className="w-13 h-13 bg-[#7AB8A8] rounded-2xl flex items-center justify-center shadow-lg">
                <LumoraLogo size={60} coreColor="#F8F6F2" orbitColor="#F8F6F2" />
              </div>
            </div>
            <div>
              <span className="text-xl font-bold text-white">LUMORA</span>
            </div>
          </div>
          <div className="hidden md:flex items-center space-x-6">
            <a href="#features" className="text-white hover:text-[#A8C5D4] text-sm transition duration-150">Features</a>
            <a href="#how-it-works" className="text-white hover:text-[#A8C5D4] text-sm transition duration-150">How It Works</a>
            <a href="#testimonials" className="text-white hover:text-[#A8C5D4] text-sm transition duration-150">Reviews</a>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <button onClick={() => onAuthClick("login")} className="text-white/90 hover:text-white px-3 py-2 text-sm transition duration-300">Login</button>
          <button onClick={() => onAuthClick("signup")} className="border border-white/50 text-white hover:bg-white/15 px-4 py-2 rounded-full text-sm transition duration-300">Sign up</button>
          <button onClick={onGuest} className="rounded-full bg-[#F8F6F2] px-4 py-2 text-sm font-semibold text-[#2C3338] shadow-sm transition duration-300 hover:bg-white">Try as guest</button>
        </div>
      </div>
    </nav>
  )
})


// --- Main HeroSection Component ---
const HeroSection = ({
  onGetStarted,
  onAuthClick,
}: { onGetStarted: () => void; onAuthClick: (type: "login" | "signup") => void }) => {
  const screenshotRef = useRef<HTMLDivElement>(null!)
  const heroContentRef = useRef<HTMLDivElement>(null!)

  // Optimized scroll handler with throttling for better Chrome performance
  useEffect(() => {
    let ticking = false
    
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          if (screenshotRef.current && heroContentRef.current) {
            const scrollPosition = window.pageYOffset
            if (screenshotRef.current) {
              screenshotRef.current.style.transform = `translateY(-${scrollPosition * 0.5}px)`
            }
            const maxScroll = 400
            const opacity = 1 - Math.min(scrollPosition / maxScroll, 1)
            if (heroContentRef.current) {
              heroContentRef.current.style.opacity = opacity.toString()
            }
          }
          ticking = false
        })
        ticking = true
      }
    }

    // Chrome-specific optimization
    const isChrome = /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor)
    const scrollOptions = isChrome ? 
      { passive: true, capture: false } : 
      { passive: true }

    window.addEventListener("scroll", handleScroll, scrollOptions)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <div className="relative">
      <Navbar onAuthClick={onAuthClick} onGuest={onGetStarted} />
        <div className="relative min-h-[110vh]">
        <IsometricHoverField />
        <div
          ref={heroContentRef}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100vh",
            display: "flex",
            justifyContent: "center",
            // Centred when it fits; never pushed up under the header when it doesn't.
            alignItems: "safe center",
            zIndex: 10,
            pointerEvents: "none",
          }}
        >
          <HeroContent onGetStarted={onGetStarted} onSignUp={() => onAuthClick("signup")} />
        </div>
      </div>
      <div className="bg-[#F8F6F2] relative z-10" style={{ marginTop: "8vh" }}>
        <ScreenshotSection screenshotRef={screenshotRef} />
      </div>
    </div>
  )
}

// Memoize the main HeroSection to reduce re-renders from parent updates
const MemoHeroSection = React.memo(HeroSection)

export { MemoHeroSection as HeroSection }