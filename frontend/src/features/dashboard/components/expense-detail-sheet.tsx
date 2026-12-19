import { useState } from "react";
import { CalendarDays, Pencil, Trash2 } from "lucide-react";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCurrency, formatExpenseDate } from "@/lib/format";
import type { Expense } from "@/features/expenses/types";

type ExpenseDetailSheetProps = {
  expense: Expense | null;
  open: boolean;
  isDeleting: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
};

export function ExpenseDetailSheet({ expense, open, isDeleting, onOpenChange, onEdit, onDelete }: ExpenseDetailSheetProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          {expense && <>
            <SheetHeader className="sheet-heading"><span className="sheet-kicker">Expense #{expense.id}</span><SheetTitle>{expense.description || expense.category}</SheetTitle><SheetDescription>Details loaded from your FastAPI account.</SheetDescription></SheetHeader>
            <div className="expense-detail-content"><strong className="expense-detail-amount">−{formatCurrency(Number(expense.amount))}</strong><div className="expense-detail-row"><span>Category</span><strong>{expense.category}</strong></div><div className="expense-detail-row"><span>Date</span><strong><CalendarDays aria-hidden="true" />{formatExpenseDate(expense.date)}</strong></div><div className="expense-detail-row"><span>Created</span><strong>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(expense.created_at))}</strong></div><div className="expense-detail-row"><span>Last updated</span><strong>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(expense.updated_at))}</strong></div></div>
            <SheetFooter className="detail-actions"><Button variant="outline" onClick={onEdit}><Pencil data-icon="inline-start" />Edit</Button><Button variant="destructive" onClick={() => setConfirmDelete(true)}><Trash2 data-icon="inline-start" />Delete</Button></SheetFooter>
          </>}
        </SheetContent>
      </Sheet>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete this expense?</AlertDialogTitle><AlertDialogDescription>This removes the expense from your account. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={isDeleting} onClick={(event) => { event.preventDefault(); void onDelete().then(() => setConfirmDelete(false)).catch(() => undefined); }}>{isDeleting ? "Deleting..." : "Delete expense"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>
  );
}
