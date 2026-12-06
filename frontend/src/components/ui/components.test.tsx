import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { PasswordInput } from "@/components/ui/password-input";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToastProvider } from "@/components/ui/toast";
import { useToast } from "@/components/ui/toast-context";

function ToastTester() {
  const { toast } = useToast();
  return (
    <Button
      type="button"
      onClick={() =>
        toast({ tone: "success", title: "Saved", description: "Line items updated." })
      }
    >
      Notify
    </Button>
  );
}

describe("Shared UI Component Foundation", () => {
  it("renders Stream Fold BrandLogo variants and Button/IconButton controls cleanly", () => {
    render(
      <div>
        <BrandLogo variant="horizontal" theme="light" />
        <BrandLogo variant="compact" theme="dark" />
        <Button variant="success" disabled>
          Approve Blocked
        </Button>
        <IconButton aria-label="Download report">+</IconButton>
      </div>,
    );

    expect(screen.getAllByLabelText("InvoiceFlow AI")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Approve Blocked" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Download report" })).toBeInTheDocument();
  });

  it("handles Input semantic states, PasswordInput visibility toggle, and Checkbox keyboard toggle", () => {
    render(
      <div>
        <Input aria-label="Tax field" state="null-missing" placeholder="Not detected (null)" />
        <PasswordInput aria-label="Password field" defaultValue="secret123" />
        <Checkbox aria-label="Acknowledge duplicate" />
      </div>,
    );

    expect(screen.getByLabelText("Tax field")).toHaveClass("border-dashed");

    const pwInput = screen.getByLabelText("Password field") as HTMLInputElement;
    expect(pwInput.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(pwInput.type).toBe("text");

    const checkbox = screen.getByRole("checkbox", { name: "Acknowledge duplicate" });
    expect(checkbox).toHaveAttribute("aria-checked", "false");
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute("aria-checked", "true");
  });

  it("opens Dialog and DropdownMenu cleanly with accessible ARIA roles", () => {
    const actionSpy = vi.fn();

    render(
      <div>
        <Dialog>
          <DialogTrigger asChild>
            <Button>Open Modal</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Review Modal</DialogTitle>
              <DialogDescription>Dialog body check</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button>Menu Trigger</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={actionSpy}>Export CSV</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open Modal" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Review Modal");
    fireEvent.keyDown(dialog, { key: "Escape" });

    const menuTrigger = screen.getByRole("button", { name: "Menu Trigger" });
    fireEvent.keyDown(menuTrigger, { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: "Export CSV" }));
    expect(actionSpy).toHaveBeenCalledTimes(1);
  });

  it("renders StatusBadge, Alert, Toast, Pagination, Table, EmptyState, and ErrorState", () => {
    const onPageChange = vi.fn();
    const onRetry = vi.fn();

    render(
      <ToastProvider>
        <StatusBadge domain="invoice" value="approved" />
        <StatusBadge domain="validation" value="failed" />
        <Alert variant="warning">
          <AlertTitle>Warning banner</AlertTitle>
          <AlertDescription>Check tax tolerance.</AlertDescription>
        </Alert>
        <ToastTester />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>INV-2026-884</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Pagination
          page={1}
          pageSize={20}
          totalItems={45}
          totalPages={3}
          onPageChange={onPageChange}
        />
        <EmptyState title="Empty Ledger" description="Upload an invoice." />
        <ErrorState errorCode="NETWORK_ERROR" message="Offline" onRetry={onRetry} />
      </ToastProvider>,
    );

    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(screen.getByText("Math Error")).toBeInTheDocument();
    expect(screen.getByText("INV-2026-884")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Notify" }));
    expect(screen.getByText("Saved")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
