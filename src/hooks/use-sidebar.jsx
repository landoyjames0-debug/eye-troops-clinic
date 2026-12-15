import { useCallback, useEffect, useState } from 'react'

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
 * Desktop keeps a fixed icon rail that never expands, so the page beside it
 * never moves; hovering an icon pops out just that page's name. Phones and
 * tablets open the full, labelled list as a drawer from the header's menu
 * button.
 */
export function useSidebar() {
  const [screenMode, setScreenMode] = useState(getScreenMode)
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
    if (!screenMode.isDesktop) setDrawerOpen((open) => !open)
  }, [screenMode.isDesktop])

  const close = useCallback(() => setDrawerOpen(false), [])

  return {
    expanded: !screenMode.isDesktop && drawerOpen,
    isMobile: screenMode.isMobile,
    isTablet: screenMode.isTablet,
    isDesktop: screenMode.isDesktop,
    toggle,
    close,
  }
}

export default useSidebar
