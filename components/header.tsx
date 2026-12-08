"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const links = [["About", "/about"], ["Experiences", "/experiences"], ["Classes", "/classes"], ["Retreats", "/retreats"], ["Contact", "/contact"]];

export function Mark() {
  return <span className="mark" aria-hidden="true"><i/><i/><i/></span>;
}

export function Header({ brand }: { brand: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);
  return <header className="header">
    <div className="wrap header-row">
      <Link className="brand" href="/" onClick={() => setOpen(false)}><Mark/><span>{brand}</span></Link>
      <button ref={button} className="menu-button" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>{open ? "Close" : "Menu"}</button>
      <nav className={open ? "navigation is-open" : "navigation"} id="navigation" aria-label="Main navigation">
        {links.map(([label, href]) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => setOpen(false)}>{label}</Link>)}
      </nav>
      <Link className="button button-small header-cta" href="/contact?interest=Private%20session">Book a session</Link>
    </div>
  </header>;
}

