import * as React from "react";

export interface ShellBreadcrumbItem {
  label: string;
  to?: string;
}

export interface ShellHeaderMetadata {
  title: string;
  breadcrumbs?: ShellBreadcrumbItem[];
  actionSlot?: React.ReactNode;
}

export interface ShellContextValue {
  headerMeta: ShellHeaderMetadata;
  setHeaderMeta: React.Dispatch<React.SetStateAction<ShellHeaderMetadata>>;
  openUploadDialog?: () => void;
}

export const ShellContext = React.createContext<ShellContextValue | null>(null);

export function useShellHeader(): ShellContextValue {
  const ctx = React.useContext(ShellContext);
  if (!ctx) {
    throw new Error("useShellHeader must be used within WorkspaceShellLayout.");
  }
  return ctx;
}
