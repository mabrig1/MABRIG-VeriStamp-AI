// Runs before first paint so a saved theme does not flash.
try { const t = localStorage.getItem("veristamp-theme"); if (t === "dark" || t === "light") document.documentElement.dataset.theme = t; } catch { /* storage may be blocked */ }
