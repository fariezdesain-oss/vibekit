"use client";

import { Textarea } from "@/components/ui/textarea";

interface FeatureBoundariesFieldsProps {
  idPrefix: string;
  constraintsValue: string;
  nonGoalsValue: string;
  onConstraintsChange: (next: string) => void;
  onNonGoalsChange: (next: string) => void;
  disabled?: boolean;
}

export function FeatureBoundariesFields({
  idPrefix,
  constraintsValue,
  nonGoalsValue,
  onConstraintsChange,
  onNonGoalsChange,
  disabled = false,
}: FeatureBoundariesFieldsProps) {
  const constraintsId = `${idPrefix}-constraints`;
  const nonGoalsId = `${idPrefix}-non-goals`;

  return (
    <div className="border-t border-border pt-4 space-y-3">
      <div>
        <h3 className="text-xs font-semibold text-foreground">
          Batasan & Non-Goals (Opsional di UI)
        </h3>
        <p className="mt-0.5 text-[11px] text-muted">
          Tulis 1 butir per baris (minimal 3 karakter, maks 8 butir) agar AI tidak menebak di luar lingkup.
        </p>
      </div>

      <div>
        <label
          htmlFor={constraintsId}
          className="mb-1.5 block text-xs font-medium text-foreground"
        >
          Batasan Fitur (Constraints)
        </label>
        <Textarea
          id={constraintsId}
          value={constraintsValue}
          disabled={disabled}
          className="min-h-[68px]"
          placeholder={"Contoh:\nMaksimal 1 kupon per transaksi\nHanya berlaku untuk mata uang IDR"}
          onChange={(e) => onConstraintsChange(e.target.value)}
        />
      </div>

      <div>
        <label
          htmlFor={nonGoalsId}
          className="mb-1.5 block text-xs font-medium text-foreground"
        >
          Yang Tidak Dilakukan (Non-Goals)
        </label>
        <Textarea
          id={nonGoalsId}
          value={nonGoalsValue}
          disabled={disabled}
          className="min-h-[68px]"
          placeholder={"Contoh:\nTidak mendukung promo bertingkat\nTidak mengirim email pengingat kupon"}
          onChange={(e) => onNonGoalsChange(e.target.value)}
        />
      </div>
    </div>
  );
}
