import React from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";

const STATUS_TONE_MAP: Record<string, BadgeTone> = {
  // Purchase Order
  Draft: "neutral",
  Approved: "indigo",
  PartiallyReceived: "amber",
  Received: "emerald",
  Cancelled: "rose",
  // Sales Order
  Confirmed: "sky",
  Fulfilled: "emerald",
  // Invoice
  Issued: "sky",
  PartiallyPaid: "amber",
  Paid: "emerald",
  Overdue: "rose",
  Void: "neutral",
  // Journal
  Posted: "emerald",
  Reversed: "neutral",
  // Account Types
  Asset: "indigo",
  Liability: "amber",
  Equity: "sky",
  Revenue: "emerald",
  Expense: "rose",
  // Stock Movement
  Inbound: "emerald",
  Outbound: "rose",
  Adjustment: "amber",
  TransferIn: "sky",
  TransferOut: "indigo",
  // HR
  Active: "emerald",
  OnLeave: "amber",
  Terminated: "rose",
  Pending: "amber",
  Rejected: "rose",
  Processed: "emerald",
  Annual: "indigo",
  Sick: "amber",
  Unpaid: "neutral",
};

const LABEL_MAP: Record<string, string> = {
  PartiallyReceived: "Partially Received",
  PartiallyPaid: "Partially Paid",
  TransferIn: "Transfer In",
  TransferOut: "Transfer Out",
  OnLeave: "On Leave",
  BankTransfer: "Bank Transfer",
};

export function StatusBadge({ status }: { status: string }) {
  const tone = STATUS_TONE_MAP[status] ?? "neutral";
  const label = LABEL_MAP[status] ?? status;
  return (
    <Badge tone={tone} dot>
      {label}
    </Badge>
  );
}

