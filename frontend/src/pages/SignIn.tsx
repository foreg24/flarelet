import { LangSelect } from "../components/LangSelect";
import { AuthCard } from "../components/AuthCard";
import { href, useApp } from "../state";

/** Standalone sign-in / sign-up page (also where protected pages send you, with ?next=). */
export default function SignIn({ mode }: { mode: "signin" | "signup" }) {
  const { theme } = useApp();
  return (
    <div className="ld">
      <header className="ld-nav">
        <a href={href("home")} aria-label="Flarelet home">
          <img src={theme === "dark" ? "/brand/logo_compuesto_oscuro.svg" : "/brand/logo_compuesto_claro.svg"} alt="Flarelet" height={30} />
        </a>
        <span className="spacer" />
        <LangSelect compact />
        <a className="btn ghost" href={href("home")}>Back to home</a>
      </header>
      <main style={{ display: "grid", placeItems: "center", padding: "40px 16px 80px" }}>
        <div style={{ width: "min(420px, 100%)" }}><AuthCard key={mode} initial={mode} /></div>
      </main>
    </div>
  );
}
