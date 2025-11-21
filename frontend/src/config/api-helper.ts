export function getApiBase(): string {
  // 1) try Vite's import.meta.env (do not wrap in typeof import checks)
  try {
    // @ts-ignore - import.meta is a Vite/browser ESM feature
    const v = import.meta.env.VITE_API_BASE || (import.meta as any)?.env?.API_BASE;
    // console.log("import.meta.env API_BASE:", v);
    if (v) return String(v).replace(/\/$/, "");
  } catch {
    // ignore if import.meta isn't supported in this transform environment
  }

  // 2) try runtime-injected window.__ENV__ (optional pattern)
  try {
    // @ts-ignore
    if (typeof window !== "undefined" && (window as any).__ENV__) {
      // @ts-ignore
      const wenv = (window as any).__ENV__;
      const v = wenv.VITE_API_BASE || wenv.REACT_APP_API_BASE || wenv.NEXT_PUBLIC_API_BASE || wenv.API_BASE;
      if (v) return String(v).replace(/\/$/, "");
    }
  } catch {
    // ignore
  }

  // 3) guarded process.env (CRA / Next)
  try {
    // eslint-disable-next-line no-undef
    if (typeof process !== "undefined" && (process as any).env) {
      const p: any = (process as any).env;
      const v = p.VITE_API_BASE || p.REACT_APP_API_BASE || p.NEXT_PUBLIC_API_BASE || p.API_BASE;
      if (v) return String(v).replace(/\/$/, "");
    }
  } catch {
    // ignore
  }

  // 4) final fallback
  return "http://127.0.0.1:8000";
}

export function getGptBase(): string {
  // 1) try Vite's import.meta.env (do not wrap in typeof import checks)
  try {
    // @ts-ignore - import.meta is a Vite/browser ESM feature
    const v = import.meta.env.VITE_GPT_API_BASE || (import.meta as any)?.env?.API_BASE;
    // console.log("import.meta.env GPT_API_BASE:", v);
    if (v) return String(v).replace(/\/$/, "");
  } catch {
    // ignore if import.meta isn't supported in this transform environment
  }

  // 2) try runtime-injected window.__ENV__ (optional pattern)
  try {
    // @ts-ignore
    if (typeof window !== "undefined" && (window as any).__ENV__) {
      // @ts-ignore
      const wenv = (window as any).__ENV__;
      const v = wenv.VITE_API_BASE || wenv.REACT_APP_API_BASE || wenv.NEXT_PUBLIC_API_BASE || wenv.API_BASE;
      if (v) return String(v).replace(/\/$/, "");
    }
  } catch {
    // ignore
  }

  // 3) guarded process.env (CRA / Next)
  try {
    // eslint-disable-next-line no-undef
    if (typeof process !== "undefined" && (process as any).env) {
      const p: any = (process as any).env;
      const v = p.VITE_API_BASE || p.REACT_APP_API_BASE || p.NEXT_PUBLIC_API_BASE || p.API_BASE;
      if (v) return String(v).replace(/\/$/, "");
    }
  } catch {
    // ignore
  }

  // 4) final fallback
  return "http://127.0.0.1:8000";
}

