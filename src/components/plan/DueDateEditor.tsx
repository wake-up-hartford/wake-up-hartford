type Props = {
  week: number;
  dueIsoForInput: string;
  isCustom: boolean;
  onChange: (week: number, isoDate: string | null) => void;
  onClose: () => void;
};

export function DueDateEditor({ week, dueIsoForInput, isCustom, onChange, onClose }: Props) {
  const inputId = `due-date-week-${week}`;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-card-foreground/20 bg-card-foreground/5 p-2.5">
      <label htmlFor={inputId} className="text-[12px] font-semibold text-card-foreground">Due date:</label>
      <input
        id={inputId}
        type="date"
        value={dueIsoForInput}
        onChange={(e) => onChange(week, e.target.value || null)}
        className="rounded-md border border-border bg-card px-2 py-1 text-[13px] text-card-foreground"
      />
      {isCustom && (
        <button
          type="button"
          onClick={() => onChange(week, null)}
          className="text-[12px] font-semibold text-card-foreground/75 underline hover:text-card-foreground"
        >
          Reset
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        className="ml-auto text-[12px] font-semibold text-primary-deep hover:underline"
      >
        Done
      </button>
    </div>
  );
}
