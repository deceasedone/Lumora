"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

export interface GradientNavButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode
  title: string
  gradientFrom: string
  gradientTo: string
  /**
   * Holds the button open while the thing it controls is showing. Radix
   * triggers set data-state="open" themselves, so those need nothing here.
   */
  active?: boolean
}

export const GradientNavButton = React.forwardRef<HTMLButtonElement, GradientNavButtonProps>(
  ({ children, title, gradientFrom, gradientTo, className, disabled, active, ...props }, ref) => {
    return (
      <button
        ref={ref}
        {...props}
        data-active={active ? "true" : undefined}
        style={
          {
            "--gradient-from": gradientFrom,
            "--gradient-to": gradientTo,
          } as React.CSSProperties
        }
        disabled={disabled}
        className={cn(
          "group relative flex h-[40px] w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] shadow-sm transition-all duration-500",
          "hover:w-[120px] hover:shadow-lg",
          "data-[active=true]:w-[120px] data-[active=true]:shadow-lg",
          "data-[state=open]:w-[120px] data-[state=open]:shadow-lg",
          "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:w-[40px]",
          className
        )}
      >
        <span className="absolute inset-0 rounded-full bg-[linear-gradient(45deg,var(--gradient-from),var(--gradient-to))] opacity-0 transition-all duration-500 group-hover:opacity-100 group-disabled:opacity-0 group-data-[active=true]:opacity-100 group-data-[state=open]:opacity-100" />
        <span className="absolute inset-x-0 top-[5px] -z-10 h-full rounded-full bg-[linear-gradient(45deg,var(--gradient-from),var(--gradient-to))] opacity-0 blur-[10px] transition-all duration-500 group-hover:opacity-30 group-disabled:opacity-0 group-data-[active=true]:opacity-30 group-data-[state=open]:opacity-30" />
        <span className="relative z-10 transition-all delay-0 duration-500 group-hover:scale-0 group-data-[active=true]:scale-0 group-data-[state=open]:scale-0">
          <span className="text-[var(--foreground)] transition-colors duration-300 group-hover:text-white">
            {children}
          </span>
        </span>
        <span className="absolute scale-0 text-xs font-medium tracking-wide whitespace-nowrap text-white uppercase transition-all delay-150 duration-500 group-hover:scale-100 group-data-[active=true]:scale-100 group-data-[state=open]:scale-100">
          {title}
        </span>
      </button>
    )
  }
)
GradientNavButton.displayName = "GradientNavButton"
