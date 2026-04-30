/// <reference types="vite/client" />

declare global {
  function setTimeout(cb: (...args: any[]) => void, delay: number, ...args: any[]): number
  function clearTimeout(id: number | undefined): void
  function setInterval(cb: (...args: any[]) => void, delay: number, ...args: any[]): number
  function clearInterval(id: number | undefined): void
}
