import type { ReactNode } from "react";

export function LegalPage({
  title,
  updatedAt = "Terakhir diperbarui: Desember 2026",
  children,
}: {
  title: string;
  updatedAt?: string;
  children: ReactNode;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-text-primary">{title}</h1>
      <p className="text-text-secondary text-sm">{updatedAt}</p>
      <div className="space-y-4 text-text-secondary leading-relaxed">{children}</div>
    </div>
  );
}
