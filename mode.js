// Runs before first paint so the page never flashes the wrong mode.
try {
  const saved = localStorage.getItem("mode");
  document.documentElement.dataset.mode =
    saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "day");
} catch {
  document.documentElement.dataset.mode = "day";
}
