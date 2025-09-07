import React, { useEffect, useLayoutEffect, useRef } from "react";
import styles from "./ScrollWithHeader.module.css";

export type ScrollWithHeaderProps = {
  /** Your header JSX; height is measured dynamically */
  header: React.ReactNode;
  /** Your list content */
  children: React.ReactNode;

  /** Optional className overrides */
  className?: string;
  listClassName?: string;
  proxyClassName?: string;
};

export const ScrollWithHeader: React.FC<ScrollWithHeaderProps> = ({
  header,
  children,
  className,
  listClassName,
  proxyClassName
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<HTMLDivElement>(null);
  const proxyRef = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);

  // Percentage we try to preserve across reflows/resizes
  const lastPctRef = useRef(0);

  // Guard to avoid feedback loops when syncing scroll positions
  const syncingRef = useRef(false);

  const getHeaderHeight = () => headerRef.current?.offsetHeight ?? 56;

  const recompute = () => {
    const h = getHeaderHeight();
    const root = rootRef.current;
    const list = listRef.current;
    const proxy = proxyRef.current;
    const spacer = spacerRef.current;

    if (root) root.style.setProperty("--header-h", `${h}px`);
    if (!list || !proxy) return;

    // Proxy represents list area below header
    if (spacer) {
      spacer.style.height = Math.max(1, list.scrollHeight - h) + "px";
    }

    const listMax = Math.max(0, list.scrollHeight - list.clientHeight);
    const proxyMax = Math.max(0, list.scrollHeight - h - proxy.clientHeight);

    // Maintain position by percentage
    const pct = Math.max(0, Math.min(1, lastPctRef.current || 0));
    proxy.scrollTop = proxyMax * pct;
    list.scrollTop = listMax * pct;

    // Refresh stored percentage from current proxy position
    lastPctRef.current = proxyMax > 0 ? proxy.scrollTop / proxyMax : 0;
  };

  useLayoutEffect(() => {
    recompute();

    // Prevent browser scroll anchoring from fighting our mapping
    if (listRef.current) {
      (listRef.current.style as any).overflowAnchor = "none";
    }

    // Observe header + list size
    const ro = new ResizeObserver(recompute);
    headerRef.current && ro.observe(headerRef.current);
    listRef.current && ro.observe(listRef.current);

    // Observe dynamic child additions/removals in items
    let mo: MutationObserver | null = null;
    if (itemsRef.current) {
      mo = new MutationObserver(() => {
        requestAnimationFrame(recompute);
      });
      mo.observe(itemsRef.current, { childList: true, subtree: false });
    }

    // Observe grid container’s own size (reflow to more/fewer columns)
    const itemsRO = new ResizeObserver(() => {
      requestAnimationFrame(recompute);
    });
    if (itemsRef.current) itemsRO.observe(itemsRef.current);

    return () => {
      if (mo) mo.disconnect();
      ro.disconnect();
      itemsRO.disconnect();
    };
  }, []);

  useEffect(() => {
    const list = listRef.current!;
    const proxy = proxyRef.current!;

    const THRESH = 0.5;

    // LIST scroll drives PROXY
    const onListScroll = () => {
      if (syncingRef.current) return;
      const listMax = Math.max(0, list.scrollHeight - list.clientHeight);
      const headerH = getHeaderHeight();
      const proxyMax = Math.max(
        0,
        list.scrollHeight - headerH - proxy.clientHeight
      );
      const pct = listMax > 0 ? list.scrollTop / listMax : 0;
      lastPctRef.current = pct;
      const target = proxyMax * pct;
      if (Math.abs(proxy.scrollTop - target) > THRESH) {
        syncingRef.current = true;
        proxy.scrollTop = target;
        syncingRef.current = false;
      }
    };

    // PROXY scroll drives LIST
    const onProxyScroll = () => {
      if (syncingRef.current) return;
      const listMax = Math.max(0, list.scrollHeight - list.clientHeight);
      const headerH = getHeaderHeight();
      const proxyMax = Math.max(
        0,
        list.scrollHeight - headerH - proxy.clientHeight
      );
      const pct = proxyMax > 0 ? proxy.scrollTop / proxyMax : 0;
      lastPctRef.current = pct;
      const target = listMax * pct;
      if (Math.abs(list.scrollTop - target) > THRESH) {
        syncingRef.current = true;
        list.scrollTop = target;
        syncingRef.current = false;
      }
    };

    list.addEventListener("scroll", onListScroll, { passive: true });
    proxy.addEventListener("scroll", onProxyScroll, { passive: true });

    // Initialize & keep aligned on window resize
    proxy.scrollTop = 0;
    list.scrollTop = 0;
    recompute();

    const onResize = () => recompute();
    window.addEventListener("resize", onResize);

    return () => {
      list.removeEventListener("scroll", onListScroll);
      proxy.removeEventListener("scroll", onProxyScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={[styles.swhRoot, className].filter(Boolean).join(" ")}
    >
      <div ref={headerRef} className={styles.swhHeader}>
        {header}
      </div>

      <div className={styles.swhViewport}>
        <div
          ref={listRef}
          className={[
            styles.swhList,
            styles.swhListGutter, // gutter-only
            listClassName
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div ref={itemsRef} className={styles.swhItems}>
            {children}
          </div>
        </div>

        <div
          ref={proxyRef}
          className={[
            styles.swhProxy,
            styles.swhProxyGutter, // gutter-only
            proxyClassName
          ]
            .filter(Boolean)
            .join(" ")}
          tabIndex={0}
          aria-controls="list"
        >
          <div ref={spacerRef} className={styles.swhSpacer} />
        </div>
      </div>
    </div>
  );
};
