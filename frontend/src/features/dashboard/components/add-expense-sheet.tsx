import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Expense, ExpenseCreate } from "@/features/expenses/types";

type AddExpenseSheetProps = {
  open: boolean;
  expense?: Expense | null;
  onOpenChange: (open: boolean) => void;
  onSave: (expense: ExpenseCreate) => Promise<void>;
};

function todayString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function AddExpenseSheet({ open, expense, onOpenChange, onSave }: AddExpenseSheetProps) {
  const [amount, setAmount] = useState(expense?.amount ?? "");
  const [category, setCategory] = useState(expense?.category ?? "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [date, setDate] = useState(expense?.date ?? todayString);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      await onSave({ amount, category: category.trim(), description: description.trim(), date });
      toast.success(expense ? "Expense updated." : "Expense saved to your account.");
      onOpenChange(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this expense.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="sheet-heading"><span className="sheet-kicker">Expense record</span><SheetTitle>{expense ? "Edit expense" : "Add an expense"}</SheetTitle><SheetDescription>{expense ? "Changes will be saved to your account." : "This expense will be sent to your FastAPI account."}</SheetDescription></SheetHeader>
        <form className="expense-form" onSubmit={handleSubmit}>
          <FieldGroup>
            <Field><FieldLabel htmlFor="expense-description">Description</FieldLabel><Input id="expense-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="e.g. Lunch with the team" maxLength={2000} /></Field>
            <Field><FieldLabel htmlFor="expense-amount">Amount</FieldLabel><div className="amount-input-wrap"><span aria-hidden="true">₹</span><Input id="expense-amount" type="number" inputMode="decimal" min="0.01" max="99999999.99" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" required /></div><FieldDescription>Enter a positive amount in Indian rupees.</FieldDescription></Field>
            <Field><FieldLabel htmlFor="expense-category">Category</FieldLabel><Input id="expense-category" value={category} onChange={(event) => setCategory(event.target.value)} placeholder="e.g. Food, Travel, Bills" minLength={1} maxLength={100} required /></Field>
            <Field><FieldLabel htmlFor="expense-date">Date</FieldLabel><Input id="expense-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></Field>
          </FieldGroup>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <SheetFooter className="expense-form-actions"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={isSaving || !category.trim()}>{isSaving ? "Saving..." : expense ? "Save changes" : "Save expense"}</Button></SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
