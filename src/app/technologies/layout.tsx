import { DivisionBar } from "@/components/navigation/division-switcher";

export default function Layout({ children }: LayoutProps<"/technologies">) {
  return (
    <>
      <DivisionBar active="technologies" />
      {children}
    </>
  );
}
