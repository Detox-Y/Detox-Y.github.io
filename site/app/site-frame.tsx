import type { ReactNode } from "react";

const navigation = [
  { href: "/", label: "首页" },
  { href: "/writing", label: "文字仓库" },
  { href: "/gallery", label: "图片作品" },
] as const;

type Section = (typeof navigation)[number]["href"];

export function SiteFrame({ current, children }: { current?: Section; children: ReactNode }) {
  const brand = (
    <>
      <span className="brand-mark" aria-hidden="true">Ey</span>
      <span>Ey奕巳杨</span>
    </>
  );

  return (
    <div id="page-top" className="site">
      <a className="skip-link" href="#main">跳到正文</a>
      <header className="masthead">
        <div className="wrap masthead-inner">
          {current === "/" ? (
            <span className="brand">{brand}</span>
          ) : (
            <a className="brand" href="/" aria-label="Ey奕巳杨 · 首页">{brand}</a>
          )}
          <nav className="navigation" aria-label="主导航">
            {navigation.map(({ href, label }) => (
              current === href
                ? <span key={href} aria-current="page">{label}</span>
                : <a key={href} href={href}>{label}</a>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="wrap main" tabIndex={-1}>{children}</main>
      <footer className="site-footer">
        <div className="wrap footer-inner">
          <span>© Ey奕巳杨</span>
          <div className="footer-links">
            <a href="/manage">管理</a>
            {current !== "/" && <a href="#page-top">回到顶部</a>}
          </div>
        </div>
      </footer>
    </div>
  );
}
