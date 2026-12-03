import React, { useLayoutEffect } from "react";
import ReactDOM from "react-dom/client";
import { Shell } from "./app/quireth/Shell";
import { initAppearance } from "./features/settings/model/appearance";
import "./styles/index.css";

// Theme, glass and background state are applied before the first paint so the
// window never flashes the default palette.
initAppearance();

function dismissBootSplash() {
  const splash = document.getElementById("boot-splash");
  if (!splash || splash.dataset.dismissed === "1") return;
  splash.dataset.dismissed = "1";
  // useLayoutEffect runs before paint; two frames later the app is on screen,
  // so the fade reveals UI instead of the desktop blur behind it.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      splash.classList.add("boot-splash-out");
      window.setTimeout(() => splash.remove(), 180);
    });
  });
}

function BootGate({ children }: { children: React.ReactNode }) {
  useLayoutEffect(() => {
    dismissBootSplash();
  }, []);
  return children;
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <BootGate>
      <Shell />
    </BootGate>
  </React.StrictMode>,
);
