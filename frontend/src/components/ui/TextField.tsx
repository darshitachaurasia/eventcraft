import { useId, type ComponentPropsWithRef } from "react";

type TextFieldProps = ComponentPropsWithRef<"input"> & {
  label: string;
  hint?: string;
  error?: string;
};

export function TextField({
  id,
  label,
  hint,
  error,
  "aria-describedby": describedBy,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const descriptionIds = [
    describedBy,
    hint && `${fieldId}-hint`,
    error && `${fieldId}-error`,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="ec-field">
      <label htmlFor={fieldId}>{label}</label>
      <input
        {...props}
        id={fieldId}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={descriptionIds || undefined}
      />
      {hint && <small id={`${fieldId}-hint`}>{hint}</small>}
      {error && (
        <small className="ec-field-error" id={`${fieldId}-error`} role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
