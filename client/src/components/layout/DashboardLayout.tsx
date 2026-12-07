import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { GraduationCap, LogOut, Menu, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import "./DashboardLayout.css";

interface NavigationItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
}
interface Props<T extends string> {
  navigation: readonly NavigationItem<T>[];
  activeSection: T;
  onSectionChange: (section: T) => void;
  onLogout: () => void;
  title: string;
  description: string;
  username: string;
  role: string;
  children: ReactNode;
  chatbot: ReactNode;
}

export default function DashboardLayout<T extends string>({ navigation, activeSection, onSectionChange, onLogout, title, description, username, role, children, chatbot }: Props<T>) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) dialog.showModal();
    if (!drawerOpen && dialog.open) dialog.close();
  }, [drawerOpen]);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (query.matches) setDrawerOpen(false); };
    query.addEventListener("change", closeOnDesktop);
    return () => query.removeEventListener("change", closeOnDesktop);
  }, []);
  useEffect(() => { contentRef.current?.scrollTo({ top: 0, left: 0 }); }, [activeSection]);

  const selectSection = (section: T) => {
    onSectionChange(section);
    setDrawerOpen(false);
    contentRef.current?.scrollTo({ top: 0, left: 0 });
  };
  const sidebar = (mobile: boolean) => (
    <>
      <div className="dl-brand">
        <div className="dl-brand-icon"><GraduationCap size={29} /></div>
        <div><strong>AP MODEL SCHOOL</strong><small>{role} portal</small></div>
        {mobile && <button type="button" className="dl-close" aria-label="Close navigation" onClick={() => setDrawerOpen(false)}><X size={23} /></button>}
      </div>
      <nav className="dl-navigation" aria-label={`${role} navigation`}>
        <p className="dl-label">MAIN MENU</p>
        {navigation.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`dl-link ${activeSection === id ? "dl-active" : ""}`} aria-current={activeSection === id ? "page" : undefined} onClick={() => selectSection(id)}>
            <Icon size={20} aria-hidden="true" /><span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="dl-footer"><button type="button" className="dl-logout" onClick={onLogout}><LogOut size={19} aria-hidden="true" /> Logout</button></div>
    </>
  );
  return (
    <div className="dl-shell">
      <aside className="dl-sidebar">{sidebar(false)}</aside>
      <main className="dl-main">
        <header className="dl-header">
          <button ref={menuRef} type="button" className="dl-menu" aria-label="Open navigation" aria-expanded={drawerOpen} aria-controls="dl-mobile-drawer" onClick={() => setDrawerOpen(true)}><Menu size={24} /></button>
          <div className="dl-heading"><h1>{title}</h1><p>{description}</p></div>
          <div className="dl-profile"><div className="dl-avatar" aria-hidden="true">{username.charAt(0).toUpperCase()}</div><div className="dl-profile-text"><strong>{username}</strong><small>{role}</small></div></div>
        </header>
        <div className="dl-content" ref={contentRef} tabIndex={0} role="region" aria-label="Dashboard content">{children}</div>
      </main>
      {chatbot}
      <dialog id="dl-mobile-drawer" ref={dialogRef} className="dl-drawer" aria-label="Navigation menu" onCancel={() => setDrawerOpen(false)} onClose={() => { setDrawerOpen(false); if (menuRef.current?.getClientRects().length) menuRef.current.focus(); }} onClick={event => { if (event.target === event.currentTarget) { const r = event.currentTarget.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) setDrawerOpen(false); } }}>
        <div className="dl-drawer-inner">{sidebar(true)}</div>
      </dialog>
    </div>
  );
}
