import { ReactNode } from "react";

interface TabContainerProps {
  children: ReactNode;
}

export function TabContainer({ children }: TabContainerProps) {
  return (
    <div className="bg-base-secondary border border-[#29324b] rounded-2xl flex flex-col h-full w-full">
      {children}
    </div>
  );
}
