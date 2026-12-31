import { useSession, type Session } from "@/store/session";
let initialized = false;
// These classic scripts share lexical state. Mount them once, in dependency order.
export function connect(onError: (message: string) => void) {
  if (initialized) return;
  initialized = true;
  window.addEventListener("atlas:state", (event) =>
    useSession.setState((event as CustomEvent<Session>).detail),
  );
  for (const file of [
    "data/index",
    "pipeline",
    "base",
    "points",
    "dense",
    "routes",
    "journey",
    "app",
    "inspect",
    "bridge",
  ]) {
    const script = document.createElement("script");
    script.async = false;
    script.src = "/" + file + ".js";
    script.onerror = () => onError("Không tải được " + file + ".js");
    document.head.append(script);
  }
}
