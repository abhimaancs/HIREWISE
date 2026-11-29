'use client'
import { createContext, useContext, useEffect, useState, useCallback } from 'react'

type Theme = 'dark' | 'light'

interface ThemeContextValue {
    theme: Theme
    toggle: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
    theme: 'dark',
    toggle: () => { },
})

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    // Keep server markup and the first client render identical. Restore the
    // saved preference after hydration so the theme toggle cannot mismatch.
    const [theme, setTheme] = useState<Theme>('dark')
    const [initialized, setInitialized] = useState(false)

    useEffect(() => {
        try {
            const stored = localStorage.getItem('hw-theme')
            if (stored === 'light' || stored === 'dark') {
                setTheme(stored)
            } else {
                setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
            }
        } catch {
            setTheme('dark')
        }
        setInitialized(true)
    }, [])

    // Keep html[data-theme] and localStorage in sync after the saved theme loads.
    useEffect(() => {
        if (!initialized) return
        document.documentElement.setAttribute('data-theme', theme)
        try { localStorage.setItem('hw-theme', theme) } catch { }
    }, [theme, initialized])

    const toggle = useCallback(() => {
        setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))
    }, [])

    return (
        <ThemeContext.Provider value={{ theme, toggle }}>
            {children}
        </ThemeContext.Provider>
    )
}

export function useTheme() {
    return useContext(ThemeContext)
}
