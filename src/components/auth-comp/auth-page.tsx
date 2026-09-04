"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Eye, EyeOff, Mail, ArrowRight, X, Sparkles, Lock, User } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { login, register } from "@/utils/api";
import { useRouter } from "next/navigation";

interface AuthPageProps {
  onClose?: () => void
  initialMode?: "login" | "signup"
  initialEmail?: string
}

export function AuthPage({ onClose, initialMode = "login", initialEmail = "" }: AuthPageProps) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    email: initialEmail,
    password: "",
    confirmPassword: "",
    firstName: "",
    lastName: "",
  })
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [nextPath, setNextPath] = useState("/dashboard");
  const [particles, setParticles] = useState<
    { left: number; top: number; duration: number; delay: number }[]
  >([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setParticles(
      Array.from({ length: 20 }, () => ({
        left: Math.random() * 100,
        top: Math.random() * 100,
        duration: 3 + Math.random() * 2,
        delay: Math.random() * 2,
      }))
    );
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("expired") === "1") {
      setError("Your session expired. Please sign in again.");
    }
    const next = params.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) setNextPath(next);
  }, []);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      let result;
      if (mode === "login") {
        result = await login(formData.email, formData.password);
      } else {
        if (formData.password !== formData.confirmPassword) {
          setError("Passwords do not match");
          setIsLoading(false);
          return;
        }
        result = await register(
          formData.firstName + (formData.lastName ? " " + formData.lastName : ""),
          formData.email,
          formData.password
        );
      }
      if (result && result.token) {
        // login()/register() already put the token in memory and set the cookie.
        router.push(nextPath);
      } else {
        setError("Invalid response from server");
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
      setError(errorMessage);
    }
    setIsLoading(false);
  };

  const switchMode = (newMode: "login" | "signup") => {
    setMode(newMode)
    setFormData((prev) => ({
      email: prev.email,
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
    }))
  }

  return (
    <div className="fixed inset-0 z-50 flex min-h-screen bg-[#F8F6F2] overflow-y-auto">
      {/* Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        {/* Soft ambient wash */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#E8F0EC] via-[#F8F6F2] to-[#E8F0EC]" />

        {/* Animated Particles — client-only so SSR and hydration agree */}
        <div className="absolute inset-0 overflow-hidden motion-reduce:hidden">
          {particles.map((p, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 bg-[#7AB8A8]/30 rounded-full"
              style={{ left: `${p.left}%`, top: `${p.top}%` }}
              animate={{ y: [0, -100, 0], opacity: [0, 1, 0] }}
              transition={{
                duration: p.duration,
                repeat: Number.POSITIVE_INFINITY,
                delay: p.delay,
              }}
            />
          ))}
        </div>
      </div>

      {/* Close Button */}
      {onClose && (
        <button
          onClick={onClose}
          className="absolute top-6 right-6 z-30 w-10 h-10 flex items-center justify-center rounded-full bg-white border border-[#A8C5D4]/40 text-[#2C3338] hover:bg-[#E8F0EC] transition-all duration-200"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex w-full h-screen py-8 lg:py-0">
        {/* Left Side - Branding */}
        <div className="hidden lg:flex lg:w-1/2 flex-col justify-center px-12 xl:px-16">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-lg"
          >
            {/* Logo */}
            <div className="flex items-center mb-12">
              <div className="w-12 h-12 bg-[#7AB8A8] rounded-xl flex items-center justify-center mr-4">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-[#2C3338]">LUMORA</h1>
                <p className="text-[#2C3338]/60 text-sm">Digital Sanctuary</p>
              </div>
            </div>

            {/* Headline */}
            <h2 className="text-5xl font-bold text-[#2C3338] mb-6 leading-tight">
              Transform Your
              <br />
              <span className="text-[#7AB8A8]">
                Productivity
              </span>
            </h2>

            <p className="text-[#2C3338]/70 text-lg mb-12 leading-relaxed">
              Join thousands of creators who&apos;ve discovered their perfect digital workspace. Where focus meets artistry.
            </p>

            {/* Features */}
            <div className="space-y-4">
              {["⚡ Focus timer, journal & to-dos in one place", "🎧 Ambient sounds & immersive focus mode", "🤝 Shared focus rooms with friends"].map(
                (feature, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + index * 0.1 }}
                    className="flex items-center text-[#2C3338]/70"
                  >
                    <span>{feature}</span>
                  </motion.div>
                ),
              )}
            </div>
          </motion.div>
        </div>

        {/* Right Side - Auth Form */}
        <div className="w-full lg:w-1/2 h-full flex flex-col items-start lg:items-center justify-center px-6 lg:px-12 pt-8 lg:pt-16">
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full max-w-md"
          >
            {/* Mode Toggle */}
            <div className="flex mb-8 p-1 bg-[#E8F0EC] rounded-2xl border border-[#A8C5D4]/30">
              <button
                onClick={() => switchMode("login")}
                className={`flex-1 py-3 px-6 rounded-xl text-sm font-medium transition-all duration-200 ${
                  mode === "login" ? "bg-white text-[#2C3338] shadow-sm" : "text-[#2C3338]/60 hover:text-[#2C3338]"
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => switchMode("signup")}
                className={`flex-1 py-3 px-6 rounded-xl text-sm font-medium transition-all duration-200 ${
                  mode === "signup" ? "bg-white text-[#2C3338] shadow-sm" : "text-[#2C3338]/60 hover:text-[#2C3338]"
                }`}
              >
                Sign Up
              </button>
            </div>

            {/* Auth Card */}
            <div className="bg-white rounded-3xl p-8 border border-[#A8C5D4]/30 shadow-lg">
              {/* Header */}
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-[#7AB8A8] rounded-2xl flex items-center justify-center mx-auto mb-4">
                  {mode === "login" ? <Lock className="w-8 h-8 text-white" /> : <User className="w-8 h-8 text-white" />}
                </div>

                <AnimatePresence mode="wait">
                  <motion.h3
                    key={mode}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="text-2xl font-bold text-[#2C3338] mb-2"
                  >
                    {mode === "login" ? "Welcome Back" : "Create Account"}
                  </motion.h3>
                </AnimatePresence>

                <p className="text-[#2C3338]/60">
                  {mode === "login" ? "Sign in to your account" : "Join the productivity revolution"}
                </p>
              </div>



              {/* Form */}
              <AnimatePresence mode="wait">
                <motion.form
                  key={mode}
                  initial={{ opacity: 0, x: mode === "signup" ? 20 : -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: mode === "signup" ? -20 : 20 }}
                  transition={{ duration: 0.3 }}
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  {error && (
                    <div className="text-red-500 text-sm mb-2 text-center">{error}</div>
                  )}
                  {mode === "signup" && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="firstName" className="text-[#2C3338]/80 text-sm font-medium">
                          First Name
                        </Label>
                        <Input
                          id="firstName"
                          type="text"
                          value={formData.firstName}
                          onChange={(e) => handleInputChange("firstName", e.target.value)}
                          className="mt-1 h-12 bg-[#E8F0EC] border-[#A8C5D4]/40 text-[#2C3338] placeholder:text-[#2C3338]/40 rounded-xl focus:border-[#7AB8A8] focus:ring-1 focus:ring-[#7AB8A8]"
                          placeholder="John"
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="lastName" className="text-[#2C3338]/80 text-sm font-medium">
                          Last Name
                        </Label>
                        <Input
                          id="lastName"
                          type="text"
                          value={formData.lastName}
                          onChange={(e) => handleInputChange("lastName", e.target.value)}
                          className="mt-1 h-12 bg-[#E8F0EC] border-[#A8C5D4]/40 text-[#2C3338] placeholder:text-[#2C3338]/40 rounded-xl focus:border-[#7AB8A8] focus:ring-1 focus:ring-[#7AB8A8]"
                          placeholder="Doe"
                          required
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <Label htmlFor="email" className="text-[#2C3338]/80 text-sm font-medium">
                      Email
                    </Label>
                    <div className="relative mt-1">
                      <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#2C3338]/40" />
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleInputChange("email", e.target.value)}
                        className="h-12 pl-12 bg-[#E8F0EC] border-[#A8C5D4]/40 text-[#2C3338] placeholder:text-[#2C3338]/40 rounded-xl focus:border-[#7AB8A8] focus:ring-1 focus:ring-[#7AB8A8]"
                        placeholder="john@example.com"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="password" className="text-[#2C3338]/80 text-sm font-medium">
                      Password
                    </Label>
                    <div className="relative mt-1">
                      <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#2C3338]/40" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={formData.password}
                        onChange={(e) => handleInputChange("password", e.target.value)}
                        className="h-12 pl-12 pr-12 bg-[#E8F0EC] border-[#A8C5D4]/40 text-[#2C3338] placeholder:text-[#2C3338]/40 rounded-xl focus:border-[#7AB8A8] focus:ring-1 focus:ring-[#7AB8A8]"
                        placeholder="Enter your password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 transform -translate-y-1/2 text-[#2C3338]/40 hover:text-[#2C3338] transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {mode === "signup" && (
                    <div>
                      <Label htmlFor="confirmPassword" className="text-[#2C3338]/80 text-sm font-medium">
                        Confirm Password
                      </Label>
                      <div className="relative mt-1">
                        <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#2C3338]/40" />
                        <Input
                          id="confirmPassword"
                          type="password"
                          value={formData.confirmPassword}
                          onChange={(e) => handleInputChange("confirmPassword", e.target.value)}
                          className="h-12 pl-12 bg-[#E8F0EC] border-[#A8C5D4]/40 text-[#2C3338] placeholder:text-[#2C3338]/40 rounded-xl focus:border-[#7AB8A8] focus:ring-1 focus:ring-[#7AB8A8]"
                          placeholder="Confirm your password"
                          required
                        />
                      </div>
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 bg-[#8FBC8F] hover:bg-[#7AB8A8] text-white font-semibold rounded-xl transition-all duration-200 disabled:opacity-50 group"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        {mode === "login" ? "Sign In" : "Create Account"}
                        <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                      </>
                    )}
                  </Button>
                </motion.form>
              </AnimatePresence>

              {/* Footer */}
              <div className="mt-6 text-center">
                {mode === "login" ? (
                  <button className="text-[#7AB8A8] hover:text-[#2C3338] text-sm transition-colors">
                    Forgot your password?
                  </button>
                ) : (
                  <p className="text-[#2C3338]/60 text-sm">
                    By signing up, you agree to our{" "}
                    <a href="#" className="text-[#7AB8A8] hover:text-[#2C3338] transition-colors">
                      Terms
                    </a>{" "}
                    and{" "}
                    <a href="#" className="text-[#7AB8A8] hover:text-[#2C3338] transition-colors">
                      Privacy Policy
                    </a>
                  </p>
                )}
              </div>
            </div>

            {/* Mobile Logo */}
            <div className="lg:hidden mt-8 text-center">
              <div className="flex items-center justify-center">
                <div className="w-8 h-8 bg-[#7AB8A8] rounded-lg flex items-center justify-center mr-3">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <span className="text-lg font-bold text-[#2C3338]">LUMORA</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
