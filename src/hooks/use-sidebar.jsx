import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'sidebar'

function readOpenPreference() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'expanded'
  } catch {
    return false
  }
}

function saveOpenPreference(open) {
  try {
    window.localStorage.setItem(STORAGE_KEY, open ? 'expanded' : 'collapsed')
  } catch {
    // Keep the in-memory preference usable if storage is unavailable.
  }
}

function getScreenMode() {
  if (typeof window === 'undefined') {
    return { isMobile: false, isTablet: false, isDesktop: true }
  }
  const width = window.innerWidth
  return {
    isMobile: width < 768,
    isTablet: width >= 768 && width < 1024,
    isDesktop: width >= 1024,
  }
}

/**
 * Desktop: an icon rail with an open/close button. Closed, it never changes
 * size (hovering pops out the page names over the page instead), so the page
 * only moves when the user opens or closes it. The choice is remembered.
 * Phones and tablets open the full, labelled list as a drawer.
 */
export function useSidebar() {
  const [screenMode, setScreenMode] = useState(getScreenMode)
  const [desktopOpen, setDesktopOpen] = useState(readOpenPreference)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    const handleResize = () => {
      const mode = getScreenMode()
      setScreenMode(mode)
      if (mode.isDesktop) setDrawerOpen(false)
    }
    window.addEventListener('resize', handleResize, { passive: true })
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const toggle = useCallback(() => {
    if (screenMode.isDesktop) {
      setDesktopOpen((open) => {
        saveOpenPreference(!open)
        return !open
      })
    } else {
      setDrawerOpen((open) => !open)
    }
  }, [screenMode.isDesktop])

  // Closes the phone/tablet drawer; the desktop rail only closes from its button.
  const close = useCallback(() => setDrawerOpen(false), [])

  return {
    expanded: screenMode.isDesktop ? desktopOpen : drawerOpen,
    desktopOpen: screenMode.isDesktop && desktopOpen,
    isMobile: screenMode.isMobile,
    isTablet: screenMode.isTablet,
    isDesktop: screenMode.isDesktop,
    toggle,
    close,
  }
}

export default useSidebar
