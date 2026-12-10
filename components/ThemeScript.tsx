/**
 * Runs before first paint so the saved theme applies without a flash.
 * Reads `pollcall:theme` ("light" | "dark"); falls back to prefers-color-scheme.
 */
export function ThemeScript() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `(function(){try{var t=localStorage.getItem("pollcall:theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)){document.documentElement.classList.add("dark");}}catch(e){}})();`,
      }}
    />
  );
}
