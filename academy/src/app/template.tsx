/** Re-mounts on navigation, giving every page a subtle entrance transition. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
