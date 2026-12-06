import { DivisionBar } from "@/components/navigation/division-switcher";

export default function Layout({ children }: LayoutProps<"/academy">) {
  return (
    <>
      <DivisionBar active="academy" />
      {children}
    </>
  );
}
