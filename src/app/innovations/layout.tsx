import { DivisionBar } from "@/components/navigation/division-switcher";

export default function Layout({ children }: LayoutProps<"/innovations">) {
  return (
    <>
      <DivisionBar active="innovations" />
      {children}
    </>
  );
}
